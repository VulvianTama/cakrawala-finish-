import { Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import {
  AUTH_COOKIE_NAME,
  authMiddleware,
  generateToken,
  requireStudent,
  requireTeacher,
} from "./auth.js";

export function isDemoMode() {
  return process.env.DEMO_MODE === "true";
}

function getTodayDateString() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: process.env.APP_TIMEZONE || "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const map = {};
  for (const p of parts) map[p.type] = p.value;
  return `${map.year}-${map.month}-${map.day}`;
}

function shiftDateString(dateStr, deltaDays) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function createInitialStore() {
  const today = getTodayDateString();
  const office1Id = "01940000-0000-7000-8000-000000000101";
  const office2Id = "01940000-0000-7000-8000-000000000102";
  const group1Id = "01940000-0000-7000-8000-000000000201";
  const group2Id = "01940000-0000-7000-8000-000000000202";

  const teacher1Id = "01940000-0000-7000-8000-000000000001";
  const admin2Id = "01940000-0000-7000-8000-000000000002";
  const student1Id = "01940000-0000-7000-8000-000000000011";
  const student2Id = "01940000-0000-7000-8000-000000000012";
  const student3Id = "01940000-0000-7000-8000-000000000013";

  const users = [
    {
      id: teacher1Id,
      username: "guru_admin",
      password: "password123",
      full_name: "Drs. Budi Setiawan, M.Kom",
      role: "teacher",
      class_name: null,
      nis_nip: "198001012005011001",
      group_id: null,
      auth_id: "demo-auth-1",
    },
    {
      id: admin2Id,
      username: "admin",
      password: "admin123",
      full_name: "Admin PKL Demo",
      role: "teacher",
      class_name: null,
      nis_nip: "198505052010011002",
      group_id: null,
      auth_id: "demo-auth-2",
    },
    {
      id: student1Id,
      username: "siswa1",
      password: "password123",
      full_name: "Andi Pratama",
      role: "student",
      class_name: "XII RPL 1",
      nis_nip: "2024001",
      group_id: group1Id,
      auth_id: "demo-auth-11",
    },
    {
      id: student2Id,
      username: "siswa2",
      password: "password123",
      full_name: "Siti Rahma",
      role: "student",
      class_name: "XII RPL 1",
      nis_nip: "2024002",
      group_id: group1Id,
      auth_id: "demo-auth-12",
    },
    {
      id: student3Id,
      username: "siswa3",
      password: "password123",
      full_name: "Bima Nugraha",
      role: "student",
      class_name: "XII TKJ 2",
      nis_nip: "2024003",
      group_id: group2Id,
      auth_id: "demo-auth-13",
    },
  ];

  const offices = [
    {
      id: office1Id,
      name: "PT Nusantara Digital Solusi",
      address: "Jl. Merdeka No. 45, Bandung",
      field: "Software Engineering",
      phone: "022-5551234",
      quota: 4,
      is_verified: true,
      created_at: new Date().toISOString(),
    },
    {
      id: office2Id,
      name: "CV Kreatif Media Teknologi",
      address: "Jl. Sudirman No. 12, Bandung",
      field: "Jaringan & Multimedia",
      phone: "022-5555678",
      quota: 3,
      is_verified: false,
      created_at: new Date().toISOString(),
    },
  ];

  const groups = [
    {
      id: group1Id,
      name: "Kelompok RPL 01",
      status: "accept",
      office_id: office1Id,
      leader_id: student1Id,
      supervisor_id: teacher1Id,
      start_date: shiftDateString(today, -10),
      end_date: shiftDateString(today, 80),
      letter_url: null,
      acceptance_proof_url: null,
      created_at: new Date().toISOString(),
    },
    {
      id: group2Id,
      name: "Kelompok TKJ 01",
      status: "requesting",
      office_id: office2Id,
      leader_id: student3Id,
      supervisor_id: null,
      start_date: today,
      end_date: shiftDateString(today, 90),
      letter_url: null,
      acceptance_proof_url: null,
      created_at: new Date().toISOString(),
    },
  ];

  const attendances = [
    {
      id: "01940000-0000-7000-8000-000000000301",
      user_id: student1Id,
      group_id: group1Id,
      date: today,
      status: "present",
      activity: "Membuat API autentikasi dan integrasi dashboard admin.",
      check_in_time: new Date().toISOString(),
      proof_url: null,
    },
    {
      id: "01940000-0000-7000-8000-000000000302",
      user_id: student2Id,
      group_id: group1Id,
      date: today,
      status: "sick",
      activity: "Demam, istirahat di rumah.",
      check_in_time: null,
      proof_url: null,
    },
  ];

  const settings = {
    "group.rules": { min_members: 1, max_members: 4 },
    "letter.template": {
      header: "SURAT PENGANTAR PRAKTEK KERJA LAPANGAN",
      school_name: "SMK NEGERI 1 CAKRAWALA",
      address: "Jl. Pendidikan No. 1, Bandung",
      contact: "(022) 1234567",
    },
  };

  return { users, offices, groups, attendances, settings };
}

function getStore() {
  if (!globalThis.__cakrawalaDemoStore) {
    globalThis.__cakrawalaDemoStore = createInitialStore();
  }
  return globalThis.__cakrawalaDemoStore;
}

function sanitizeUser(u) {
  return {
    id: u.id,
    username: u.username,
    full_name: u.full_name,
    role: u.role,
    has_group: Boolean(u.group_id),
    group_id: u.group_id,
    class_name: u.class_name,
    nis_nip: u.nis_nip,
    auth_id: u.auth_id,
  };
}

export function getDemoUserById(id) {
  const store = getStore();
  const user = store.users.find((u) => u.id === id);
  return user ? sanitizeUser(user) : null;
}

function enrichGroup(g, store) {
  const office = store.offices.find((o) => o.id === g.office_id) || null;
  const leader = store.users.find((u) => u.id === g.leader_id);
  const supervisor = store.users.find((u) => u.id === g.supervisor_id);
  const members = store.users
    .filter((u) => u.group_id === g.id)
    .map(sanitizeUser);
  return {
    ...g,
    office,
    leader: leader ? sanitizeUser(leader) : null,
    supervisor: supervisor ? sanitizeUser(supervisor) : null,
    members,
  };
}

function enrichAttendance(a, store) {
  const user = store.users.find((u) => u.id === a.user_id);
  const group = store.groups.find((g) => g.id === a.group_id);
  return {
    ...a,
    user: user ? sanitizeUser(user) : null,
    group: group ? { id: group.id, name: group.name, status: group.status } : null,
  };
}

export function createDemoApp() {
  const app = new Hono().basePath("/api");

  app.notFound((c) =>
    c.json({ error: { status: 404, message: "Endpoint not found" } }, 404),
  );

  // Auth
  app.post("/auth/login", async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const { username, password } = body;
    const store = getStore();
    const user = store.users.find(
      (u) => u.username === username && u.password === password,
    );
    if (!user) {
      return c.json(
        { error: { status: 401, message: "Invalid username or password" } },
        401,
      );
    }
    const token = generateToken({
      id: user.id,
      username: user.username,
      role: user.role,
      auth_id: user.auth_id,
    });
    setCookie(c, AUTH_COOKIE_NAME, token, {
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
      maxAge: 7 * 24 * 60 * 60,
    });
    return c.json({ data: { token, user: sanitizeUser(user) } });
  });

  app.post("/auth/logout", authMiddleware, (c) => {
    deleteCookie(c, AUTH_COOKIE_NAME, { path: "/" });
    return c.json({ data: { success: true, message: "Logged out" } });
  });

  app.post("/auth/logout-all", authMiddleware, (c) => {
    deleteCookie(c, AUTH_COOKIE_NAME, { path: "/" });
    return c.json({ data: { success: true, message: "Logged out all" } });
  });

  app.get("/auth/me", authMiddleware, (c) => {
    return c.json({ data: c.get("user") });
  });

  // Dashboard
  app.get("/dashboard/stats", authMiddleware, requireTeacher, (c) => {
    const store = getStore();
    const today = getTodayDateString();
    const groupsByStatus = { requesting: 0, applying: 0, accept: 0, ended: 0 };
    for (const g of store.groups) {
      if (g.status in groupsByStatus) groupsByStatus[g.status] += 1;
    }
    const acceptIds = new Set(
      store.groups.filter((g) => g.status === "accept").map((g) => g.id),
    );
    const studentsInAccept = store.users.filter(
      (u) => u.role === "student" && acceptIds.has(u.group_id),
    ).length;
    const presentToday = store.attendances.filter(
      (a) => a.date === today && a.status === "present",
    ).length;
    const dailySeries = Array.from({ length: 14 }, (_, idx) => {
      const date = shiftDateString(today, idx - 13);
      return {
        date,
        present: date === today ? presentToday : idx % 3 === 0 ? 2 : 1,
        absent: date === today ? 1 : 0,
      };
    });

    return c.json({
      data: {
        total_groups: store.groups.length,
        groups_by_status: groupsByStatus,
        students_in_accept_groups: studentsInAccept,
        present_today: presentToday,
        unverified_offices: store.offices.filter((o) => !o.is_verified).length,
        total_students: store.users.filter((u) => u.role === "student").length,
        daily_series: dailySeries,
      },
    });
  });

  // Students & Teachers
  app.get("/students", authMiddleware, (c) => {
    const store = getStore();
    const items = store.users
      .filter((u) => u.role === "student")
      .map(sanitizeUser);
    return c.json({ data: { items, total: items.length } });
  });

  app.post("/students", authMiddleware, requireTeacher, async (c) => {
    const body = await c.req.json();
    const store = getStore();
    const created = {
      id: crypto.randomUUID(),
      username: body.username,
      password: body.password || "password123",
      full_name: body.full_name,
      role: "student",
      class_name: body.class_name || null,
      nis_nip: body.nis_nip || null,
      group_id: null,
      auth_id: crypto.randomUUID(),
    };
    store.users.push(created);
    return c.json({ data: sanitizeUser(created) }, 201);
  });

  app.delete("/students/:id", authMiddleware, requireTeacher, (c) => {
    const store = getStore();
    store.users = store.users.filter((u) => u.id !== c.req.param("id"));
    return c.json({ data: { success: true } });
  });

  app.get("/teachers", authMiddleware, requireTeacher, (c) => {
    const store = getStore();
    const items = store.users
      .filter((u) => u.role === "teacher")
      .map(sanitizeUser);
    return c.json({ data: { items, total: items.length } });
  });

  app.post("/teachers", authMiddleware, requireTeacher, async (c) => {
    const body = await c.req.json();
    const store = getStore();
    const created = {
      id: crypto.randomUUID(),
      username: body.username,
      password: body.password || "password123",
      full_name: body.full_name,
      role: "teacher",
      class_name: null,
      nis_nip: body.nis_nip || null,
      group_id: null,
      auth_id: crypto.randomUUID(),
    };
    store.users.push(created);
    return c.json({ data: sanitizeUser(created) }, 201);
  });

  app.delete("/teachers/:id", authMiddleware, requireTeacher, (c) => {
    const store = getStore();
    store.users = store.users.filter((u) => u.id !== c.req.param("id"));
    return c.json({ data: { success: true } });
  });

  // Offices
  app.get("/offices", authMiddleware, (c) => {
    const store = getStore();
    return c.json({ data: { items: store.offices, total: store.offices.length } });
  });

  app.post("/offices", authMiddleware, async (c) => {
    const body = await c.req.json();
    const store = getStore();
    const user = c.get("user");
    const created = {
      id: crypto.randomUUID(),
      name: body.name,
      address: body.address || "",
      field: body.field || "",
      phone: body.phone || "",
      quota: Number(body.quota) || 4,
      is_verified: user.role === "teacher",
      created_at: new Date().toISOString(),
    };
    store.offices.push(created);
    return c.json({ data: created }, 201);
  });

  app.patch("/offices/:id/verify", authMiddleware, requireTeacher, async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const store = getStore();
    const office = store.offices.find((o) => o.id === c.req.param("id"));
    if (!office) {
      return c.json({ error: { status: 404, message: "Office not found" } }, 404);
    }
    office.is_verified =
      typeof body.is_verified === "boolean" ? body.is_verified : !office.is_verified;
    return c.json({ data: office });
  });

  // Groups
  app.get("/groups", authMiddleware, (c) => {
    const store = getStore();
    const items = store.groups.map((g) => enrichGroup(g, store));
    return c.json({ data: { items, total: items.length } });
  });

  app.get("/groups/:id", authMiddleware, (c) => {
    const store = getStore();
    const group = store.groups.find((g) => g.id === c.req.param("id"));
    if (!group) {
      return c.json({ error: { status: 404, message: "Group not found" } }, 404);
    }
    return c.json({ data: enrichGroup(group, store) });
  });

  app.post("/groups", authMiddleware, requireStudent, async (c) => {
    const body = await c.req.json();
    const store = getStore();
    const me = c.get("user");
    const newGroup = {
      id: crypto.randomUUID(),
      name: body.name || `Kelompok ${me.full_name}`,
      status: "requesting",
      office_id: body.office_id,
      leader_id: me.id,
      supervisor_id: null,
      start_date: body.start_date || getTodayDateString(),
      end_date: body.end_date || shiftDateString(getTodayDateString(), 90),
      letter_url: null,
      acceptance_proof_url: null,
      created_at: new Date().toISOString(),
    };
    store.groups.push(newGroup);
    const memberIds = new Set([me.id, ...(body.member_ids || [])]);
    for (const u of store.users) {
      if (memberIds.has(u.id)) u.group_id = newGroup.id;
    }
    return c.json({ data: enrichGroup(newGroup, store) }, 201);
  });

  app.post("/groups/:id/mentor", authMiddleware, requireTeacher, async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const store = getStore();
    const group = store.groups.find((g) => g.id === c.req.param("id"));
    if (!group) {
      return c.json({ error: { status: 404, message: "Group not found" } }, 404);
    }
    const me = c.get("user");
    group.supervisor_id = body.action === "leave" ? null : me.id;
    return c.json({ data: enrichGroup(group, store) });
  });

  app.post("/groups/:id/letters/generate", authMiddleware, requireTeacher, (c) => {
    const store = getStore();
    const group = store.groups.find((g) => g.id === c.req.param("id"));
    if (!group) {
      return c.json({ error: { status: 404, message: "Group not found" } }, 404);
    }
    group.status = "applying";
    group.letter_url = "/demo-surat-pengantar.pdf";
    return c.json({ data: enrichGroup(group, store) });
  });

  app.post("/groups/:id/documents/acceptance", authMiddleware, requireStudent, (c) => {
    const store = getStore();
    const group = store.groups.find((g) => g.id === c.req.param("id"));
    if (!group) {
      return c.json({ error: { status: 404, message: "Group not found" } }, 404);
    }
    group.status = "accept";
    return c.json({ data: enrichGroup(group, store) });
  });

  app.post("/groups/:id/end", authMiddleware, requireTeacher, (c) => {
    const store = getStore();
    const group = store.groups.find((g) => g.id === c.req.param("id"));
    if (!group) {
      return c.json({ error: { status: 404, message: "Group not found" } }, 404);
    }
    group.status = "ended";
    return c.json({ data: enrichGroup(group, store) });
  });

  app.delete("/groups/:id", authMiddleware, (c) => {
    const store = getStore();
    const id = c.req.param("id");
    store.groups = store.groups.filter((g) => g.id !== id);
    for (const u of store.users) {
      if (u.group_id === id) u.group_id = null;
    }
    return c.json({ data: { success: true } });
  });

  // Attendances
  app.get("/attendances/today", authMiddleware, (c) => {
    const store = getStore();
    const me = c.get("user");
    const today = getTodayDateString();
    const item = store.attendances.find(
      (a) => a.user_id === me.id && a.date === today,
    );
    return c.json({ data: item ? enrichAttendance(item, store) : null });
  });

  app.get("/attendances", authMiddleware, (c) => {
    const store = getStore();
    const me = c.get("user");
    const list =
      me.role === "teacher"
        ? store.attendances
        : store.attendances.filter((a) => a.user_id === me.id);
    const items = list.map((a) => enrichAttendance(a, store));
    return c.json({ data: { items, total: items.length } });
  });

  app.post("/attendances", authMiddleware, requireStudent, async (c) => {
    const body = await c.req.json();
    const store = getStore();
    const me = c.get("user");
    const created = {
      id: crypto.randomUUID(),
      user_id: me.id,
      group_id: me.group_id,
      date: getTodayDateString(),
      status: "present",
      activity: body.activity || "",
      check_in_time: new Date().toISOString(),
      proof_url: body.proof_url || null,
    };
    store.attendances.unshift(created);
    return c.json({ data: enrichAttendance(created, store) }, 201);
  });

  app.post("/attendances/absence", authMiddleware, requireStudent, async (c) => {
    const body = await c.req.json();
    const store = getStore();
    const me = c.get("user");
    const created = {
      id: crypto.randomUUID(),
      user_id: me.id,
      group_id: me.group_id,
      date: body.date || getTodayDateString(),
      status: body.status || "permission",
      activity: body.reason || body.activity || "",
      check_in_time: null,
      proof_url: body.proof_url || null,
    };
    store.attendances.unshift(created);
    return c.json({ data: enrichAttendance(created, store) }, 201);
  });

  // Settings
  app.get("/settings", authMiddleware, (c) => {
    const store = getStore();
    return c.json({ data: { settings: store.settings } });
  });

  app.put("/settings/:type", authMiddleware, requireTeacher, async (c) => {
    const body = await c.req.json();
    const store = getStore();
    const type = c.req.param("type");
    store.settings[type] = body.value ?? body;
    return c.json({ data: { type, value: store.settings[type] } });
  });

  // Notifications & Storage stubs
  app.get("/notifications/capability", authMiddleware, (c) => {
    return c.json({ data: { supported: false, publicKey: null } });
  });

  app.post("/storage/upload", authMiddleware, (c) => {
    return c.json({
      data: { key: `demo/${Date.now()}.png`, url: "/favicon.ico" },
    });
  });

  return app;
}
