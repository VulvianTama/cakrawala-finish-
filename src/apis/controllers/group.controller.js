import { and, desc, eq, ilike, inArray, lt, or } from "drizzle-orm";
import db from "../../database/db.js";
import { groups } from "../../database/schema/groups.js";
import { notificationEvents } from "../../database/schema/notifications.js";
import { offices } from "../../database/schema/offices.js";
import { settings } from "../../database/schema/settings.js";
import { users } from "../../database/schema/users.js";
import {
  generateOfficialLetterPdf,
  populateDocxTemplate,
} from "../../lib/letter-generator.js";
import { validateAcceptanceFile } from "../../lib/media.js";
import { ReadFile, UploadFile } from "../../lib/s3.js";

async function getGroupRules() {
  const [rule] = await db
    .select()
    .from(settings)
    .where(eq(settings.type_content, "group.rules"))
    .limit(1);

  if (!rule?.content) {
    throw new Error(
      "CONFIGURATION_ERROR: Setting 'group.rules' is missing. A teacher must configure group rules in settings first.",
    );
  }

  const min = rule.content.min_members;
  const max = rule.content.max_members;

  if (
    typeof min !== "number" ||
    typeof max !== "number" ||
    min < 1 ||
    max < 1 ||
    min > max
  ) {
    throw new Error(
      "CONFIGURATION_ERROR: Setting 'group.rules' contains invalid values (min_members and max_members must be positive integers where min <= max). A teacher must repair group rules in settings.",
    );
  }

  return { min, max };
}

export async function listGroups(c) {
  try {
    const query = c.req.query();
    const limit = Math.min(
      Math.max(Number.parseInt(query.limit, 10) || 30, 1),
      100,
    );
    const id_next = query.id_next || null;
    const search = query.search?.trim();
    const status = query.status?.trim();

    const filters = [];

    if (id_next) {
      filters.push(lt(groups.id, id_next));
    }

    if (search) {
      const pattern = `%${search}%`;
      const [userHits, officeHits] = await Promise.all([
        db
          .select({ id: users.id })
          .from(users)
          .where(
            or(ilike(users.full_name, pattern), ilike(users.username, pattern)),
          )
          .limit(100),
        db
          .select({ id: offices.id })
          .from(offices)
          .where(ilike(offices.name, pattern))
          .limit(100),
      ]);
      const hitUserIds = userHits.map((r) => r.id);
      const hitOfficeIds = officeHits.map((r) => r.id);
      const nameOr = [ilike(groups.name, pattern)];
      if (hitUserIds.length > 0) {
        nameOr.push(
          inArray(groups.leader_id, hitUserIds),
          inArray(groups.teacher_id, hitUserIds),
        );
      }
      if (hitOfficeIds.length > 0) {
        nameOr.push(inArray(groups.office_id, hitOfficeIds));
      }
      filters.push(or(...nameOr));
    }

    if (status) {
      filters.push(eq(groups.status, status));
    }

    const items = await db.query.groups.findMany({
      where: filters.length > 0 ? and(...filters) : undefined,
      orderBy: [desc(groups.id)],
      limit: limit + 1,
      with: {
        leader: {
          columns: {
            id: true,
            username: true,
            full_name: true,
            class_name: true,
            nis_nip: true,
          },
        },
        teacher: {
          columns: {
            id: true,
            username: true,
            full_name: true,
            nis_nip: true,
          },
        },
        office: true,
        members: {
          columns: {
            id: true,
            username: true,
            full_name: true,
            class_name: true,
            nis_nip: true,
          },
        },
      },
    });

    let nextCursor = null;
    if (items.length > limit) {
      const nextItem = items.pop();
      nextCursor = nextItem.id;
    }

    return c.json({
      list: items,
      id_next: nextCursor,
    });
  } catch (err) {
    console.error("listGroups error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}

export async function getGroupById(c) {
  try {
    const id = c.req.param("id");
    if (!id) {
      return c.json(
        {
          error: {
            status: 400,
            message: "Group ID is required",
          },
        },
        400,
      );
    }

    const group = await db.query.groups.findFirst({
      where: eq(groups.id, id),
      with: {
        leader: {
          columns: {
            id: true,
            username: true,
            full_name: true,
            class_name: true,
            nis_nip: true,
          },
        },
        teacher: {
          columns: {
            id: true,
            username: true,
            full_name: true,
            nis_nip: true,
          },
        },
        office: true,
        members: {
          columns: {
            id: true,
            username: true,
            full_name: true,
            class_name: true,
            nis_nip: true,
          },
        },
      },
    });

    if (!group) {
      return c.json(
        {
          error: {
            status: 404,
            message: "Group not found",
          },
        },
        404,
      );
    }

    return c.json({
      data: group,
    });
  } catch (err) {
    console.error("getGroupById error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}

export async function createGroup(c) {
  try {
    const user = c.get("user");
    if (user?.role !== "student") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only students can create a group",
          },
        },
        403,
      );
    }

    // Check if creator already has group_id
    const [freshUser] = await db
      .select({ group_id: users.group_id })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);

    if (freshUser?.group_id) {
      return c.json(
        {
          error: {
            status: 400,
            message: "User already belongs to a group",
          },
        },
        400,
      );
    }

    const body = await c.req.json();
    const { name, office_id, member_ids = [] } = body;

    if (!name) {
      return c.json(
        {
          error: {
            status: 400,
            message: "Group name is required",
          },
        },
        400,
      );
    }

    // Exclude leader from member_ids if present in list
    const cleanMemberIds = [
      ...new Set(member_ids.filter((id) => id && id !== user.id)),
    ];
    const totalMembers = cleanMemberIds.length + 1; // + 1 for leader

    const { min, max } = await getGroupRules();
    if (totalMembers < min || totalMembers > max) {
      return c.json(
        {
          error: {
            status: 400,
            message: `Group size must be between ${min} and ${max} members (including leader). Current total: ${totalMembers}`,
          },
        },
        400,
      );
    }

    // Validate cleanMemberIds
    if (cleanMemberIds.length > 0) {
      const candidates = await db
        .select({
          id: users.id,
          role: users.role,
          group_id: users.group_id,
        })
        .from(users)
        .where(inArray(users.id, cleanMemberIds));

      if (candidates.length !== cleanMemberIds.length) {
        return c.json(
          {
            error: {
              status: 400,
              message: "One or more selected members do not exist",
            },
          },
          400,
        );
      }

      for (const cand of candidates) {
        if (cand.role !== "student") {
          return c.json(
            {
              error: {
                status: 400,
                message: `User ${cand.id} is not a student`,
              },
            },
            400,
          );
        }
        if (cand.group_id) {
          return c.json(
            {
              error: {
                status: 400,
                message: `User ${cand.id} already belongs to a group`,
              },
            },
            400,
          );
        }
      }
    }

    // Run transaction
    const newGroup = await db.transaction(async (tx) => {
      const [insertedGroup] = await tx
        .insert(groups)
        .values({
          name,
          leader_id: user.id,
          office_id: office_id || null,
          status: "requesting",
        })
        .returning();

      // Update leader & members
      const allMemberIds = [user.id, ...cleanMemberIds];
      await tx
        .update(users)
        .set({
          group_id: insertedGroup.id,
          updated_at: new Date(),
        })
        .where(inArray(users.id, allMemberIds));

      return insertedGroup;
    });

    return c.json(
      {
        data: newGroup,
      },
      201,
    );
  } catch (err) {
    console.error("createGroup error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}

export async function updateGroup(c) {
  try {
    const user = c.get("user");
    const id = c.req.param("id");
    const body = await c.req.json();
    const { name, member_ids, office_id } = body;

    const [group] = await db
      .select()
      .from(groups)
      .where(eq(groups.id, id))
      .limit(1);

    if (!group) {
      return c.json(
        {
          error: {
            status: 404,
            message: "Group not found",
          },
        },
        404,
      );
    }

    // Only leader can update
    if (group.leader_id !== user?.id) {
      return c.json(
        {
          error: {
            status: 403,
            message:
              "Forbidden: Only group leader can update group information",
          },
        },
        403,
      );
    }

    if (office_id !== undefined && office_id !== group.office_id) {
      return c.json(
        {
          error: {
            status: 400,
            message:
              "Office cannot be modified after group creation. The selected office is fixed.",
          },
        },
        400,
      );
    }

    // Name can only be updated before accept (i.e. in requesting or applying)
    if (name && (group.status === "accept" || group.status === "ended")) {
      return c.json(
        {
          error: {
            status: 400,
            message: `Group name cannot be modified when group is in '${group.status}' status.`,
          },
        },
        400,
      );
    }

    const updatePayload = {
      updated_at: new Date(),
    };

    if (name) updatePayload.name = name;

    if (member_ids !== undefined) {
      if (group.status !== "requesting") {
        return c.json(
          {
            error: {
              status: 400,
              message:
                "Members can only be modified when group status is 'requesting'",
            },
          },
          400,
        );
      }

      const cleanMemberIds = [
        ...new Set(member_ids.filter((mId) => mId && mId !== group.leader_id)),
      ];
      const totalMembers = cleanMemberIds.length + 1; // leader

      const { min, max } = await getGroupRules();
      if (totalMembers < min || totalMembers > max) {
        return c.json(
          {
            error: {
              status: 400,
              message: `Group size must be between ${min} and ${max} members (including leader). Current total: ${totalMembers}`,
            },
          },
          400,
        );
      }

      // Fetch current group members
      const currentMembers = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.group_id, group.id));

      const currentMemberIds = currentMembers.map((m) => m.id);

      // Members to add
      const membersToAdd = cleanMemberIds.filter(
        (mId) => !currentMemberIds.includes(mId),
      );

      if (membersToAdd.length > 0) {
        const candidates = await db
          .select({
            id: users.id,
            role: users.role,
            group_id: users.group_id,
          })
          .from(users)
          .where(inArray(users.id, membersToAdd));

        if (candidates.length !== membersToAdd.length) {
          return c.json(
            {
              error: {
                status: 400,
                message: "One or more new members do not exist",
              },
            },
            400,
          );
        }

        for (const cand of candidates) {
          if (cand.role !== "student") {
            return c.json(
              {
                error: {
                  status: 400,
                  message: `User ${cand.id} is not a student`,
                },
              },
              400,
            );
          }
          if (cand.group_id && cand.group_id !== group.id) {
            return c.json(
              {
                error: {
                  status: 400,
                  message: `User ${cand.id} already belongs to another group`,
                },
              },
              400,
            );
          }
        }
      }

      // Members to remove: current members except leader and not in cleanMemberIds
      const membersToRemove = currentMemberIds.filter(
        (mId) => mId !== group.leader_id && !cleanMemberIds.includes(mId),
      );

      const updated = await db.transaction(async (tx) => {
        if (membersToRemove.length > 0) {
          await tx
            .update(users)
            .set({ group_id: null, updated_at: new Date() })
            .where(inArray(users.id, membersToRemove));
        }

        if (cleanMemberIds.length > 0) {
          await tx
            .update(users)
            .set({ group_id: group.id, updated_at: new Date() })
            .where(inArray(users.id, cleanMemberIds));
        }

        const [res] = await tx
          .update(groups)
          .set(updatePayload)
          .where(eq(groups.id, id))
          .returning();

        return res;
      });

      return c.json({
        data: updated,
      });
    }

    const [updated] = await db
      .update(groups)
      .set(updatePayload)
      .where(eq(groups.id, id))
      .returning();

    return c.json({
      data: updated,
    });
  } catch (err) {
    console.error("updateGroup error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}

export async function deleteGroup(c) {
  try {
    const user = c.get("user");
    const id = c.req.param("id");

    const [group] = await db
      .select()
      .from(groups)
      .where(eq(groups.id, id))
      .limit(1);

    if (!group) {
      return c.json(
        {
          error: {
            status: 404,
            message: "Group not found",
          },
        },
        404,
      );
    }

    const isTeacher = user?.role === "teacher";
    const isLeader = group.leader_id === user?.id;

    if (!isTeacher && !isLeader) {
      return c.json(
        {
          error: {
            status: 403,
            message:
              "Forbidden: Only leader or teacher can delete/dissolve this group",
          },
        },
        403,
      );
    }

    // Both Leader and Teacher can only dissolve/delete when status is 'requesting'
    // In applying, only creator can report non-acceptance. In accept/ended, deletion is forbidden.
    if (group.status !== "requesting") {
      return c.json(
        {
          error: {
            status: 409,
            message: `Group cannot be dissolved/deleted in '${group.status}' status. Groups can only be dissolved while in 'requesting' status.`,
          },
        },
        409,
      );
    }

    // Capture members for potential notification/audit before deletion
    const members = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.group_id, group.id));
    const memberIds = members.map((m) => m.id);

    await db.transaction(async (tx) => {
      // Outbox event if dissolved by teacher or creator
      await tx.insert(notificationEvents).values({
        event_type: "group_dissolved",
        title: "Kelompok PKL Dibubarkan",
        message: `Kelompok '${group.name}' telah dibubarkan. Anggota kini dibebaskan untuk bergabung ke kelompok lain.`,
        recipients: memberIds,
        data: {
          group_id: group.id,
          group_name: group.name,
        },
      });

      // Unlink all members
      await tx
        .update(users)
        .set({ group_id: null, updated_at: new Date() })
        .where(eq(users.group_id, group.id));

      // Delete group
      await tx.delete(groups).where(eq(groups.id, group.id));
    });

    return c.json({
      data: {
        success: true,
        message: "Group deleted successfully",
      },
    });
  } catch (err) {
    console.error("deleteGroup error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}

export async function joinLeaveMentor(c) {
  try {
    const user = c.get("user");
    if (user?.role !== "teacher") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only teachers can mentor groups",
          },
        },
        403,
      );
    }

    const id = c.req.param("id");
    const body = await c.req.json();
    const { action } = body;

    if (!action || !["join", "leave"].includes(action)) {
      return c.json(
        {
          error: {
            status: 400,
            message: "Action must be 'join' or 'leave'",
          },
        },
        400,
      );
    }

    const [updated] = await db
      .update(groups)
      .set({
        teacher_id: action === "join" ? user.id : null,
        updated_at: new Date(),
      })
      .where(eq(groups.id, id))
      .returning();

    if (!updated) {
      return c.json(
        {
          error: {
            status: 404,
            message: "Group not found",
          },
        },
        404,
      );
    }

    return c.json({
      data: updated,
    });
  } catch (err) {
    console.error("joinLeaveMentor error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}

export async function generateLetter(c) {
  try {
    const user = c.get("user");
    if (user?.role !== "teacher") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only teachers can generate letters",
          },
        },
        403,
      );
    }

    const id = c.req.param("id");
    const body = await c.req.json();
    const {
      signature_type,
      signature_data,
      template_type = "letter.template",
    } = body;

    // Periksa apakah template surat tersedia di settings
    const [letterTemplateSetting] = await db
      .select()
      .from(settings)
      .where(eq(settings.type_content, template_type))
      .limit(1);

    if (!letterTemplateSetting) {
      return c.json(
        {
          error: {
            status: 400,
            message: `Template surat '${template_type}' tidak ditemukan di pengaturan sistem. Harap konfigurasi template di settings terlebih dahulu.`,
          },
        },
        400,
      );
    }

    const [group] = await db
      .select()
      .from(groups)
      .where(eq(groups.id, id))
      .limit(1);

    if (!group) {
      return c.json(
        {
          error: {
            status: 404,
            message: "Group not found",
          },
        },
        404,
      );
    }

    // Periksa status grup harus requesting
    if (group.status !== "requesting") {
      return c.json(
        {
          error: {
            status: 409,
            message: `Group is in '${group.status}' status. Letters can only be sent when status is 'requesting'.`,
          },
        },
        409,
      );
    }

    // Ambil data kantor
    let office = null;
    if (group.office_id) {
      const [foundOffice] = await db
        .select()
        .from(offices)
        .where(eq(offices.id, group.office_id))
        .limit(1);
      office = foundOffice;
    }

    // Ambil anggota kelompok siswa
    const members = await db
      .select({
        id: users.id,
        full_name: users.full_name,
        nis_nip: users.nis_nip,
        class_name: users.class_name,
      })
      .from(users)
      .where(eq(users.group_id, group.id));

    // Generate surat: prefer a configured DOCX template (settings
    // letter.template.content.file_key under template_letters/), rendered
    // with docxtemplater. Fall back to the built-in PDF layout when the
    // configured template has no file_key (backwards compatible).
    const templateContent = letterTemplateSetting.content || {};
    const templateFileKey =
      templateContent.file_key || templateContent.docx_key;
    let s3Key;
    if (templateFileKey) {
      const templateBuffer = await ReadFile(templateFileKey);
      if (!templateBuffer || templateBuffer.error) {
        return c.json(
          {
            error: {
              status: 400,
              message:
                "Template DOCX tidak dapat dimuat dari storage. Periksa kembali file_key di pengaturan template surat.",
            },
          },
          400,
        );
      }
      const sortedMembers = [...members].sort((a, b) =>
        (a.full_name || "").localeCompare(b.full_name || ""),
      );
      const leader =
        sortedMembers.find((m) => m.id === group.leader_id) ||
        members.find((m) => m.id === group.leader_id);
      const docxBuffer = populateDocxTemplate(Buffer.from(templateBuffer), {
        school_name: templateContent.school_name || "",
        group_name: group.name,
        office_name: office?.name || "",
        office_address: office?.address || "",
        leader_name: leader?.full_name || "",
        leader_nis: leader?.nis_nip || "",
        teacher_name: user.full_name || "",
        teacher_nip: user.nis_nip || "",
        date_str: new Date().toLocaleDateString("id-ID", {
          day: "numeric",
          month: "long",
          year: "numeric",
        }),
        members: sortedMembers.map((m, i) => ({
          no: i + 1,
          full_name: m.full_name,
          nis_nip: m.nis_nip || "",
          class_name: m.class_name || "",
        })),
      });
      const uploadRes = await UploadFile(
        docxBuffer,
        `request_letters/${group.id}-${crypto.randomUUID()}.docx`,
        { ext: ".docx", original_name: `surat-${group.id}.docx` },
      );
      if (uploadRes.error) {
        return c.json(
          {
            error: {
              status: 500,
              message: "Gagal menyimpan surat ke storage",
            },
          },
          500,
        );
      }
      s3Key = uploadRes.id;
    } else {
      ({ s3Key } = await generateOfficialLetterPdf({
        group,
        office,
        teacher: user,
        members,
        signature_type,
        signature_data,
      }));
    }

    // In a transaction, update group status to 'applying' and attach letter, emit notification event
    const memberIds = members.map((m) => m.id);
    await db.transaction(async (tx) => {
      await tx
        .update(groups)
        .set({
          request_letter_key: s3Key,
          status: "applying", // Transisi requesting -> applying
          updated_at: new Date(),
        })
        .where(and(eq(groups.id, group.id), eq(groups.status, "requesting")));

      // Outbox notification
      await tx.insert(notificationEvents).values({
        event_type: "letter_sent",
        title: "Surat Pengajuan PKL Siap",
        message: `Surat pengantar PKL untuk kelompok '${group.name}' telah ditandatangani oleh guru. Silakan unduh dan bawa ke instansi mitra.`,
        recipients: memberIds,
        data: {
          group_id: group.id,
          request_letter_key: s3Key,
        },
      });
    });

    return c.json({
      data: {
        group_id: group.id,
        request_letter_key: s3Key,
        status: "applying",
        message:
          "Letter generated, signed, and group transitioned to 'applying' successfully",
      },
    });
  } catch (err) {
    console.error("generateLetter error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}

export async function uploadAcceptanceProof(c) {
  try {
    const user = c.get("user");
    const id = c.req.param("id");
    const body = await c.req.json();
    const { file_key } = body;

    if (!file_key) {
      return c.json(
        {
          error: {
            status: 400,
            message: "file_key is required",
          },
        },
        400,
      );
    }

    const [group] = await db
      .select()
      .from(groups)
      .where(eq(groups.id, id))
      .limit(1);

    if (!group) {
      return c.json(
        {
          error: {
            status: 404,
            message: "Group not found",
          },
        },
        404,
      );
    }

    // Only creator / leader can upload acceptance proof
    if (group.leader_id !== user?.id) {
      return c.json(
        {
          error: {
            status: 403,
            message:
              "Forbidden: Only the group creator can upload company acceptance proof",
          },
        },
        403,
      );
    }

    // Must be in applying status
    if (group.status !== "applying") {
      return c.json(
        {
          error: {
            status: 409,
            message:
              "Group status must be 'applying' to upload acceptance proof",
          },
        },
        409,
      );
    }

    const fileCheck = await validateAcceptanceFile(file_key);
    if (!fileCheck.ok) {
      return c.json(
        {
          error: {
            status: 400,
            message: fileCheck.message,
          },
        },
        400,
      );
    }

    // Fetch members for notification
    const members = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.group_id, group.id));
    const memberIds = members.map((m) => m.id);

    // Atomically transition applying -> accept and write notification event
    const [updated] = await db.transaction(async (tx) => {
      const [res] = await tx
        .update(groups)
        .set({
          status: "accept",
          acceptance_document_key: file_key,
          updated_at: new Date(),
        })
        .where(and(eq(groups.id, group.id), eq(groups.status, "applying")))
        .returning();

      if (!res) {
        throw new Error("CONFLICT: Group status changed concurrently");
      }

      await tx.insert(notificationEvents).values({
        event_type: "accepted",
        title: "Penerimaan PKL Disetujui!",
        message: `Bukti penerimaan instansi untuk kelompok '${group.name}' telah diunggah. Kelompok resmi diterima dan fitur presensi telah dibuka!`,
        recipients: memberIds,
        data: {
          group_id: group.id,
          acceptance_document_key: file_key,
        },
      });

      return [res];
    });

    return c.json({
      data: {
        id: updated.id,
        status: updated.status,
        acceptance_document_key: updated.acceptance_document_key,
      },
    });
  } catch (err) {
    console.error("uploadAcceptanceProof error:", err);
    if (err.message?.includes("CONFLICT")) {
      return c.json(
        {
          error: {
            status: 409,
            message: err.message,
          },
        },
        409,
      );
    }
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}

export async function reportNonAcceptance(c) {
  try {
    const user = c.get("user");
    const id = c.req.param("id");
    const body = await c.req.json();
    const { confirmation, reason } = body;

    if (confirmation !== true) {
      return c.json(
        {
          error: {
            status: 400,
            message:
              "Explicit confirmation (true) is required to report non-acceptance and dissolve the group.",
          },
        },
        400,
      );
    }

    const [group] = await db
      .select()
      .from(groups)
      .where(eq(groups.id, id))
      .limit(1);

    if (!group) {
      return c.json(
        {
          error: {
            status: 404,
            message: "Group not found",
          },
        },
        404,
      );
    }

    // Only creator can report non-acceptance
    if (group.leader_id !== user?.id) {
      return c.json(
        {
          error: {
            status: 403,
            message:
              "Forbidden: Only the group creator can report non-acceptance",
          },
        },
        403,
      );
    }

    // Can only report when applying
    if (group.status !== "applying") {
      return c.json(
        {
          error: {
            status: 409,
            message:
              "Non-acceptance can only be reported while group is in 'applying' status.",
          },
        },
        409,
      );
    }

    // Fetch members before deleting group
    const members = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.group_id, group.id));
    const memberIds = members.map((m) => m.id);

    // Atomically unlink members, emit notification event, delete group
    await db.transaction(async (tx) => {
      // 1. Emit notification event
      await tx.insert(notificationEvents).values({
        event_type: "non_acceptance_deleted",
        title: "Pengajuan PKL Belum Diterima Perusahaan",
        message: `Kelompok '${group.name}' telah dibubarkan karena instansi/perusahaan belum dapat menerima permohonan PKL. Seluruh anggota kini dibebaskan untuk membuat atau bergabung ke kelompok lain.`,
        recipients: memberIds,
        data: {
          group_id: group.id,
          group_name: group.name,
          reason: reason || null,
        },
      });

      // 2. Unlink members
      await tx
        .update(users)
        .set({ group_id: null, updated_at: new Date() })
        .where(eq(users.group_id, group.id));

      // 3. Delete group
      await tx.delete(groups).where(eq(groups.id, group.id));
    });

    return c.json({
      data: {
        success: true,
        message:
          "Group dissolved and all members released successfully due to company non-acceptance.",
      },
    });
  } catch (err) {
    console.error("reportNonAcceptance error:", err);
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}

export async function endPkl(c) {
  try {
    const user = c.get("user");
    if (user?.role !== "teacher") {
      return c.json(
        {
          error: {
            status: 403,
            message: "Forbidden: Only teachers can end PKL",
          },
        },
        403,
      );
    }

    const id = c.req.param("id");
    const [group] = await db
      .select()
      .from(groups)
      .where(eq(groups.id, id))
      .limit(1);

    if (!group) {
      return c.json(
        {
          error: {
            status: 404,
            message: "Group not found",
          },
        },
        404,
      );
    }

    // Must be assigned mentor
    if (group.teacher_id !== user.id) {
      return c.json(
        {
          error: {
            status: 403,
            message:
              "Forbidden: Only the assigned supervising mentor can end this PKL group",
          },
        },
        403,
      );
    }

    // Must be in accept status
    if (group.status !== "accept") {
      return c.json(
        {
          error: {
            status: 409,
            message: `Group is in '${group.status}' status. Only active PKL groups with 'accept' status can be ended.`,
          },
        },
        409,
      );
    }

    // Fetch members for notification
    const members = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.group_id, group.id));
    const memberIds = members.map((m) => m.id);

    // Atomically transition accept -> ended
    const [updated] = await db.transaction(async (tx) => {
      const [res] = await tx
        .update(groups)
        .set({
          status: "ended",
          ended_by: user.id,
          ended_at: new Date(),
          updated_at: new Date(),
        })
        .where(and(eq(groups.id, group.id), eq(groups.status, "accept")))
        .returning();

      if (!res) {
        throw new Error("CONFLICT: Group status was modified concurrently");
      }

      await tx.insert(notificationEvents).values({
        event_type: "ended",
        title: "Praktik Kerja Lapangan (PKL) Telah Selesai",
        message: `Guru pembimbing telah resmi mengakhiri masa PKL untuk kelompok '${group.name}'. Data kelompok, kehadiran, dan riwayat kini bersifat read-only.`,
        recipients: memberIds,
        data: {
          group_id: group.id,
          ended_by: user.id,
        },
      });

      return [res];
    });

    return c.json({
      data: updated,
    });
  } catch (err) {
    console.error("endPkl error:", err);
    if (err.message?.includes("CONFLICT")) {
      return c.json(
        {
          error: {
            status: 409,
            message: err.message,
          },
        },
        409,
      );
    }
    return c.json(
      {
        error: {
          status: 500,
          message: err.message || "Internal server error",
        },
      },
      500,
    );
  }
}
