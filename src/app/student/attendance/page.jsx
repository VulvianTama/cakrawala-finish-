"use client";

import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Label,
  Spinner,
  TextField,
} from "@heroui/react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "../../../components/page-header";
import { AttendanceStatusChip } from "../../../components/status-chip";
import { apiFetch, uploadStorageFile } from "../../../lib/api-client";

export default function StudentAttendancePage() {
  const [todayRecord, setTodayRecord] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [photo, setPhoto] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [todayRes, listRes] = await Promise.all([
        apiFetch("/api/attendances/today").catch(() => null),
        apiFetch("/api/attendances?page=1&limit=30"),
      ]);
      setTodayRecord(todayRes?.attendance || todayRes || null);
      setHistory(listRes?.items || listRes?.attendances || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function detectLocation() {
    if (!navigator.geolocation) {
      setError("Browser tidak mendukung geolokasi.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(String(pos.coords.latitude));
        setLongitude(String(pos.coords.longitude));
      },
      () => {
        setError("Gagal mengambil lokasi GPS. Pastikan izin lokasi aktif.");
      },
    );
  }

  async function handleCheckIn(e) {
    e.preventDefault();
    if (!photo) {
      setError("Foto bukti kehadiran wajib diunggah.");
      return;
    }
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      const uploaded = await uploadStorageFile(photo, "attendances");
      const fileKey = uploaded?.key || uploaded?.file_key;
      await apiFetch("/api/attendances", {
        method: "POST",
        body: {
          latitude: Number.parseFloat(latitude),
          longitude: Number.parseFloat(longitude),
          file_key: fileKey,
        },
      });
      setSuccess("Absensi hari ini berhasil dicatat!");
      setPhoto(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Absensi Harian"
        subtitle="Catat kehadiran harian Anda di tempat PKL"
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
          <span>Memuat data absensi…</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-6">
            <Card.Header className="pb-4">
              <Card.Title className="text-base font-semibold">
                Absensi Hari Ini
              </Card.Title>
              <Card.Description className="text-xs">
                Unggah foto lokasi dan koordinat GPS Anda
              </Card.Description>
            </Card.Header>
            <Card.Content>
              {todayRecord?.id ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Status</span>
                    <AttendanceStatusChip status={todayRecord.status} />
                  </div>
                  <span className="text-xs text-muted">
                    Tanggal: {todayRecord.date}
                  </span>
                </div>
              ) : (
                <Form onSubmit={handleCheckIn} className="flex flex-col gap-3.5">
                  <div className="flex items-center justify-between">
                    <Label>Koordinat Lokasi</Label>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onPress={detectLocation}
                    >
                      Ambil GPS
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <TextField isRequired value={latitude} onChange={setLatitude}>
                      <Input placeholder="Latitude" />
                    </TextField>
                    <TextField isRequired value={longitude} onChange={setLongitude}>
                      <Input placeholder="Longitude" />
                    </TextField>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label>Foto Bukti Kehadiran</Label>
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    isDisabled={submitting}
                  >
                    {submitting ? "Mengirim…" : "Kirim Absensi Hadir"}
                  </Button>
                </Form>
              )}
            </Card.Content>
          </Card>

          <Card className="p-6 lg:col-span-2">
            <Card.Header className="pb-3">
              <Card.Title className="text-base font-semibold">
                Riwayat Absensi
              </Card.Title>
            </Card.Header>
            <Card.Content>
              {history.length === 0 ? (
                <p className="text-xs text-muted py-6 text-center">
                  Belum ada riwayat absensi.
                </p>
              ) : (
                <div className="flex flex-col divide-y divide-separator">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between py-2.5 gap-3"
                    >
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">{item.date}</span>
                        {item.notes ? (
                          <span className="text-xs text-muted">{item.notes}</span>
                        ) : null}
                      </div>
                      <AttendanceStatusChip status={item.status} />
                    </div>
                  ))}
                </div>
              )}
            </Card.Content>
          </Card>
        </div>
      )}
    </div>
  );
}
