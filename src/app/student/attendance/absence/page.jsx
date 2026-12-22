"use client";

import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Label,
  Spinner,
  TextArea,
  TextField,
} from "@heroui/react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "../../../../components/page-header";
import { AttendanceStatusChip } from "../../../../components/status-chip";
import { apiFetch, uploadStorageFile } from "../../../../lib/api-client";

export default function StudentAbsencePage() {
  const [reasonType, setReasonType] = useState("permission");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [file, setFile] = useState(null);

  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/attendances?page=1&limit=50");
      const all = res?.items || res?.attendances || [];
      setHistory(all.filter((x) => x.status === "sick" || x.status === "permission"));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (reason.trim().length < 30) {
      setError("Alasan izin/sakit minimal 30 karakter.");
      return;
    }
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      let fileKey;
      if (file) {
        const uploaded = await uploadStorageFile(file, "absences");
        fileKey = uploaded?.key || uploaded?.file_key;
      }
      await apiFetch("/api/attendances/absence", {
        method: "POST",
        body: {
          reason_type: reasonType,
          reason: reason.trim(),
          end_date: endDate || undefined,
          file_key: fileKey,
        },
      });
      setSuccess("Pengajuan izin/sakit berhasil dikirim.");
      setReason("");
      setEndDate("");
      setFile(null);
      await loadHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Izin & Sakit"
        subtitle="Ajukan permohonan izin atau keterangan sakit selama PKL"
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-6">
          <Card.Header className="pb-4">
            <Card.Title className="text-base font-semibold">
              Form Pengajuan
            </Card.Title>
            <Card.Description className="text-xs">
              Jelaskan alasan ketidakhadiran minimal 30 karakter
            </Card.Description>
          </Card.Header>
          <Card.Content>
            <Form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <Label>Jenis Pengajuan</Label>
                <select
                  value={reasonType}
                  onChange={(e) => setReasonType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-field text-field-foreground text-sm"
                >
                  <option value="permission">Izin</option>
                  <option value="sick">Sakit</option>
                </select>
              </div>

              <TextField value={endDate} onChange={setEndDate}>
                <Label>Sampai Tanggal (opsional)</Label>
                <Input type="date" />
              </TextField>

              <TextField isRequired minLength={30} value={reason} onChange={setReason}>
                <Label>Alasan ({reason.trim().length}/30)</Label>
                <TextArea
                  rows={4}
                  placeholder="Tuliskan alasan lengkap izin atau sakit…"
                />
              </TextField>

              <div className="flex flex-col gap-1.5">
                <Label>Lampiran Surat / Bukti (opsional)</Label>
                <Input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                fullWidth
                isDisabled={submitting}
              >
                {submitting ? "Mengirim…" : "Kirim Pengajuan"}
              </Button>
            </Form>
          </Card.Content>
        </Card>

        <Card className="p-6 lg:col-span-2">
          <Card.Header className="pb-3">
            <Card.Title className="text-base font-semibold">
              Riwayat Izin &amp; Sakit
            </Card.Title>
          </Card.Header>
          <Card.Content>
            {loading ? (
              <div className="flex items-center gap-2 py-8 justify-center text-muted text-sm">
                <Spinner size="sm" />
                <span>Memuat riwayat…</span>
              </div>
            ) : history.length === 0 ? (
              <p className="text-xs text-muted py-6 text-center">
                Belum ada riwayat pengajuan izin atau sakit.
              </p>
            ) : (
              <div className="flex flex-col divide-y divide-separator">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between py-3 gap-2"
                  >
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">{item.date}</span>
                      <span className="text-xs text-muted">
                        {item.notes || "-"}
                      </span>
                    </div>
                    <AttendanceStatusChip status={item.status} />
                  </div>
                ))}
              </div>
            )}
          </Card.Content>
        </Card>
      </div>
    </div>
  );
}
