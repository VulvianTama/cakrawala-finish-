"use client";

import {
  Alert,
  Avatar,
  Button,
  Card,
  Chip,
  Form,
  Input,
  Label,
  Spinner,
  TextArea,
  TextField,
} from "@heroui/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAppStore } from "../../zustand";
import { PageHeader } from "../../../components/page-header";
import { GroupStatusChip } from "../../../components/status-chip";
import { apiFetch, uploadStorageFile } from "../../../lib/api-client";

export default function StudentGroupPage() {
  const router = useRouter();
  const user = useAppStore((state) => state.user);
  const fetchMe = useAppStore((state) => state.fetchMe);

  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);

  const [proofFile, setProofFile] = useState(null);
  const [nonAcceptReason, setNonAcceptReason] = useState("");

  const loadGroup = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const me = user || (await fetchMe());
      if (me?.group_id) {
        const res = await apiFetch(`/api/groups/${me.group_id}`);
        setGroup(res?.group || res);
      } else {
        setGroup(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user, fetchMe]);

  useEffect(() => {
    loadGroup();
  }, [loadGroup]);

  async function handleUploadAcceptance(e) {
    e.preventDefault();
    if (!proofFile || !group) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const uploaded = await uploadStorageFile(proofFile, "acceptance");
      const fileKey = uploaded?.key || uploaded?.file_key;
      await apiFetch(`/api/groups/${group.id}/documents/acceptance`, {
        method: "POST",
        body: { file_key: fileKey },
      });
      setSuccess("Bukti penerimaan berhasil diunggah! Status grup menjadi Accept.");
      await loadGroup();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleReportNonAcceptance(e) {
    e.preventDefault();
    if (!group) return;
    setBusy(true);
    setError("");
    try {
      await apiFetch(`/api/groups/${group.id}/report-non-acceptance`, {
        method: "POST",
        body: { confirmation: true, reason: nonAcceptReason },
      });
      await fetchMe();
      router.push("/student");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteOrLeaveGroup() {
    if (!group) return;
    setBusy(true);
    setError("");
    try {
      await apiFetch(`/api/groups/${group.id}`, { method: "DELETE" });
      await fetchMe();
      router.push("/student");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Grupku"
        subtitle={group ? `${group.name} · ${group.office?.name || ""}` : "Informasi grup PKL"}
        actions={
          group ? (
            <GroupStatusChip status={group.status} />
          ) : (
            <Link href="/student/group/create">
              <Button variant="primary" size="sm">
                Buat Grup
              </Button>
            </Link>
          )
        }
      />

      {error ? (
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>{error}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}

      {success ? (
        <Alert status="success">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>{success}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 py-12 justify-center text-muted text-sm">
          <Spinner size="sm" />
          <span>Memuat data grup…</span>
        </div>
      ) : !group ? (
        <Card className="p-8 text-center flex flex-col items-center gap-3">
          <p className="text-sm text-muted">Anda belum memiliki grup PKL.</p>
          <Link href="/student/group/create">
            <Button variant="primary" size="sm">
              Buat Pengajuan Grup
            </Button>
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="p-5 lg:col-span-2 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <Card.Title className="text-base font-semibold">
                Daftar Anggota ({group.members?.length ?? 0})
              </Card.Title>
              {group.status === "requesting" ? (
                <Button
                  size="sm"
                  variant="danger-soft"
                  isDisabled={busy}
                  onPress={handleDeleteOrLeaveGroup}
                >
                  Keluar / Hapus Grup
                </Button>
              ) : null}
            </div>
            <div className="flex flex-col divide-y divide-separator">
              {(group.members || []).map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between py-2.5 gap-3"
                >
                  <div className="flex items-center gap-3">
                    <Avatar size="sm">
                      <Avatar.Fallback>
                        {(m.full_name || "S").slice(0, 2).toUpperCase()}
                      </Avatar.Fallback>
                    </Avatar>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">{m.full_name}</span>
                      <span className="text-xs text-muted">
                        {m.class_name || "-"} · NIS {m.nis_nip || m.username}
                      </span>
                    </div>
                  </div>
                  {group.leader_id === m.id ? (
                    <Chip size="sm" variant="soft" color="accent">
                      <Chip.Label>Leader</Chip.Label>
                    </Chip>
                  ) : null}
                </div>
              ))}
            </div>
          </Card>

          <div className="flex flex-col gap-4">
            <Card className="p-5 flex flex-col gap-2">
              <Card.Title className="text-base font-semibold">
                Kantor Tujuan
              </Card.Title>
              <span className="text-sm font-medium">
                {group.office?.name || "-"}
              </span>
              <span className="text-xs text-muted">
                {group.office?.address || "-"}
              </span>
            </Card>

            {group.status === "applying" ? (
              <>
                <Card className="p-5 flex flex-col gap-3">
                  <Card.Title className="text-base font-semibold">
                    Unggah Bukti Penerimaan
                  </Card.Title>
                  <Form
                    onSubmit={handleUploadAcceptance}
                    className="flex flex-col gap-3"
                  >
                    <Label>File Bukti (PDF / Gambar)</Label>
                    <Input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={(e) =>
                        setProofFile(e.target.files?.[0] || null)
                      }
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      fullWidth
                      isDisabled={busy || !proofFile}
                    >
                      Kirim Bukti Penerimaan
                    </Button>
                  </Form>
                </Card>

                <Card className="p-5 flex flex-col gap-3">
                  <Card.Title className="text-base font-semibold">
                    Lapor Tidak Diterima
                  </Card.Title>
                  <Form
                    onSubmit={handleReportNonAcceptance}
                    className="flex flex-col gap-3"
                  >
                    <TextField
                      value={nonAcceptReason}
                      onChange={setNonAcceptReason}
                    >
                      <Label>Alasan Penolakan (opsional)</Label>
                      <TextArea placeholder="Keterangan dari kantor…" />
                    </TextField>
                    <Button
                      type="submit"
                      variant="danger-soft"
                      size="sm"
                      fullWidth
                      isDisabled={busy}
                    >
                      Lapor Tidak Diterima &amp; Bubarkan Grup
                    </Button>
                  </Form>
                </Card>
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
