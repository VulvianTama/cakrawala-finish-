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
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "../../../../components/page-header";
import { GroupStatusChip } from "../../../../components/status-chip";
import { apiFetch, formatDateID } from "../../../../lib/api-client";

export default function AdminGroupDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMsg, setActionMsg] = useState("");
  const [signatureData, setSignatureData] = useState(
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  );
  const [endNotes, setEndNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const loadGroup = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch(`/api/groups/${id}`);
      setGroup(res?.group || res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadGroup();
  }, [loadGroup]);

  async function handleMentorAction(action) {
    setBusy(true);
    setActionMsg("");
    setError("");
    try {
      await apiFetch(`/api/groups/${id}/mentor`, {
        method: "POST",
        body: { action },
      });
      setActionMsg(
        action === "join"
          ? "Anda bergabung sebagai guru pembimbing."
          : "Anda keluar dari pembimbing grup.",
      );
      await loadGroup();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateLetter(e) {
    e.preventDefault();
    setBusy(true);
    setActionMsg("");
    setError("");
    try {
      await apiFetch(`/api/groups/${id}/letters/generate`, {
        method: "POST",
        body: {
          template_type: "letter.template",
          signature_type: "qr_code",
          signature_data: signatureData,
        },
      });
      setActionMsg("Surat pengajuan berhasil dibuat dan status grup menjadi Applying.");
      await loadGroup();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleEndPkl(e) {
    e.preventDefault();
    setBusy(true);
    setActionMsg("");
    setError("");
    try {
      await apiFetch(`/api/groups/${id}/end`, {
        method: "POST",
        body: { notes: endNotes },
      });
      setActionMsg("PKL untuk grup ini telah diakhiri (Ended).");
      await loadGroup();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={group?.name || "Detail Grup PKL"}
        subtitle={group?.office?.name || "Informasi lengkap pengajuan PKL"}
        actions={
          <Link href="/admin/groups">
            <Button variant="outline" size="sm">
              Kembali ke Daftar
            </Button>
          </Link>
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

      {actionMsg ? (
        <Alert status="success">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>{actionMsg}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 py-12 justify-center text-muted text-sm">
          <Spinner size="sm" />
          <span>Memuat detail grup…</span>
        </div>
      ) : !group ? null : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="p-5 lg:col-span-2 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <Card.Title className="text-base font-semibold">
                Anggota Grup
              </Card.Title>
              <GroupStatusChip status={group.status} />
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
            <Card className="p-5 flex flex-col gap-3">
              <Card.Title className="text-base font-semibold">
                Kantor & Pembimbing
              </Card.Title>
              <div className="text-xs flex flex-col gap-1">
                <span className="font-medium text-sm">
                  {group.office?.name || "-"}
                </span>
                <span className="text-muted">
                  {group.office?.address || "-"}
                </span>
                <span className="text-muted pt-1">
                  Dibuat: {formatDateID(group.created_at)}
                </span>
              </div>
              <div className="flex gap-2 pt-2">
                <Button
                  size="sm"
                  variant="outline"
                  isDisabled={busy}
                  onPress={() => handleMentorAction("join")}
                >
                  Gabung Pembimbing
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  isDisabled={busy}
                  onPress={() => handleMentorAction("leave")}
                >
                  Keluar
                </Button>
              </div>
            </Card>

            {group.status === "requesting" ? (
              <Card className="p-5 flex flex-col gap-3">
                <Card.Title className="text-base font-semibold">
                  Buat Surat Pengajuan
                </Card.Title>
                <Form onSubmit={handleGenerateLetter} className="flex flex-col gap-3">
                  <TextField
                    value={signatureData}
                    onChange={setSignatureData}
                    isRequired
                  >
                    <Label>Data Tanda Tangan / QR</Label>
                    <Input placeholder="Base64 / QR payload" />
                  </TextField>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    fullWidth
                    isDisabled={busy}
                  >
                    Generate Surat & Kirim
                  </Button>
                </Form>
              </Card>
            ) : null}

            {group.status === "accept" ? (
              <Card className="p-5 flex flex-col gap-3">
                <Card.Title className="text-base font-semibold">
                  Akhiri Masa PKL
                </Card.Title>
                <Form onSubmit={handleEndPkl} className="flex flex-col gap-3">
                  <TextField value={endNotes} onChange={setEndNotes}>
                    <Label>Catatan Penyelesaian</Label>
                    <TextArea placeholder="Opsional: catatan evaluasi akhir PKL…" />
                  </TextField>
                  <Button
                    type="submit"
                    variant="danger-soft"
                    size="sm"
                    fullWidth
                    isDisabled={busy}
                  >
                    Akhiri PKL
                  </Button>
                </Form>
              </Card>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
