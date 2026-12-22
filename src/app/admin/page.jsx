"use client";

import {
  Alert,
  Avatar,
  Button,
  Card,
  Chip,
  ProgressBar,
  Spinner,
  Surface,
} from "@heroui/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "../../components/page-header";
import {
  AttendanceStatusChip,
  GroupStatusChip,
} from "../../components/status-chip";
import { apiFetch } from "../../lib/api-client";

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [recentAttendances, setRecentAttendances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [statsRes, attRes] = await Promise.all([
          apiFetch("/api/dashboard/stats"),
          apiFetch("/api/attendances?page=1&limit=5"),
        ]);
        if (!active) return;
        setStats(statsRes);
        setRecentAttendances(attRes?.items || attRes?.attendances || []);
      } catch (err) {
        if (!active) return;
        setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const groupsByStatus = stats?.groups_by_status || {
    requesting: 0,
    applying: 0,
    accept: 0,
    ended: 0,
  };
  const totalGroups = stats?.total_groups ?? 0;
  const studentsInAccept = stats?.students_in_accept_groups ?? 0;
  const presentToday = stats?.present_today ?? 0;
  const attendancePct =
    studentsInAccept > 0
      ? Math.round((presentToday / studentsInAccept) * 100)
      : 0;
  const unverifiedOffices = stats?.unverified_offices ?? 0;
  const series = stats?.daily_series || [];

  const todayLabel = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        subtitle={`Ringkasan PKL · ${todayLabel}`}
        actions={
          <>
            <Link href="/admin/groups">
              <Button variant="outline" size="sm">
                Lihat Grup
              </Button>
            </Link>
            <Link href="/admin/attendances">
              <Button variant="primary" size="sm">
                Rekap Absensi
              </Button>
            </Link>
          </>
        }
      />

      {error ? (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Data belum dapat dimuat</Alert.Title>
            <Alert.Description>
              {error} — pastikan sudah login sebagai guru dan database berjalan.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 py-12 justify-center text-muted text-sm">
          <Spinner size="sm" />
          <span>Memuat ringkasan dashboard…</span>
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Card className="p-5">
              <Card.Header className="flex flex-row items-center justify-between pb-2">
                <Card.Description className="text-xs font-medium">
                  Grup Aktif
                </Card.Description>
                <Chip size="sm" variant="soft" color="success">
                  <Chip.Label>{groupsByStatus.accept} accept</Chip.Label>
                </Chip>
              </Card.Header>
              <Card.Content className="flex flex-col gap-1">
                <span className="text-3xl font-semibold tabular-nums">
                  {totalGroups}
                </span>
                <span className="text-xs text-muted">
                  {groupsByStatus.requesting} menunggu surat ·{" "}
                  {groupsByStatus.applying} applying
                </span>
              </Card.Content>
            </Card>

            <Card className="p-5">
              <Card.Header className="flex flex-row items-center justify-between pb-2">
                <Card.Description className="text-xs font-medium">
                  Siswa PKL
                </Card.Description>
                <Chip size="sm" variant="soft" color="accent">
                  <Chip.Label>{studentsInAccept} aktif</Chip.Label>
                </Chip>
              </Card.Header>
              <Card.Content className="flex flex-col gap-1">
                <span className="text-3xl font-semibold tabular-nums">
                  {stats?.total_students ?? 0}
                </span>
                <span className="text-xs text-muted">
                  Total siswa terdaftar di sistem
                </span>
              </Card.Content>
            </Card>

            <Card className="p-5 sm:col-span-2 lg:col-span-1">
              <Card.Header className="flex flex-row items-center justify-between pb-2">
                <Card.Description className="text-xs font-medium">
                  Hadir Hari Ini
                </Card.Description>
                <Chip size="sm" variant="soft" color="success">
                  <Chip.Label>{attendancePct}%</Chip.Label>
                </Chip>
              </Card.Header>
              <Card.Content className="flex flex-col gap-2">
                <span className="text-3xl font-semibold tabular-nums">
                  {presentToday} / {studentsInAccept}
                </span>
                <ProgressBar
                  aria-label="Persentase hadir hari ini"
                  value={attendancePct}
                  color="success"
                />
              </Card.Content>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* 14-day Attendance Series */}
            <Card className="p-5 lg:col-span-2">
              <Card.Header className="flex flex-row items-start justify-between pb-4">
                <div>
                  <Card.Title className="text-base font-semibold">
                    Kehadiran 14 Hari Terakhir
                  </Card.Title>
                  <Card.Description className="text-xs">
                    Jumlah absensi hadir, sakit, dan izin per hari
                  </Card.Description>
                </div>
              </Card.Header>
              <Card.Content>
                {series.length === 0 ? (
                  <p className="text-xs text-muted py-6 text-center">
                    Belum ada data kehadiran 14 hari terakhir.
                  </p>
                ) : (
                  <div className="flex items-end gap-2 h-40 pt-4">
                    {series.slice(-7).map((item) => {
                      const maxVal = Math.max(
                        1,
                        ...series.slice(-7).map((d) => d.total || 1),
                      );
                      const heightPct = Math.max(
                        8,
                        Math.round(((item.total || 0) / maxVal) * 100),
                      );
                      return (
                        <div
                          key={item.date}
                          className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
                        >
                          <span className="text-[11px] text-muted tabular-nums">
                            {item.total || 0}
                          </span>
                          <div
                            className="w-full max-w-10 rounded-t-md bg-accent/80 transition-all"
                            style={{ height: `${heightPct}%` }}
                            title={`${item.date}: ${item.present} hadir, ${item.sick} sakit, ${item.permission} izin`}
                          />
                          <span className="text-[11px] text-muted">
                            {item.date.slice(5)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card.Content>
            </Card>

            {/* Group Status Summary */}
            <Card className="p-5">
              <Card.Header className="pb-3">
                <Card.Title className="text-base font-semibold">
                  Status Grup
                </Card.Title>
                <Card.Description className="text-xs">
                  Status berubah dari aksi domain
                </Card.Description>
              </Card.Header>
              <Card.Content className="flex flex-col gap-2.5">
                {["requesting", "applying", "accept", "ended"].map((st) => (
                  <div
                    key={st}
                    className="flex items-center justify-between py-1.5 border-b border-separator last:border-none"
                  >
                    <GroupStatusChip status={st} />
                    <span className="text-sm font-medium tabular-nums">
                      {groupsByStatus[st] ?? 0} grup
                    </span>
                  </div>
                ))}
              </Card.Content>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Recent Attendances */}
            <Card className="p-5 lg:col-span-2">
              <Card.Header className="flex flex-row items-center justify-between pb-3">
                <div>
                  <Card.Title className="text-base font-semibold">
                    Absensi Terbaru
                  </Card.Title>
                  <Card.Description className="text-xs">
                    Catatan absensi terbaru dari grup aktif
                  </Card.Description>
                </div>
                <Link href="/admin/attendances">
                  <Button size="sm" variant="ghost">
                    Lihat Semua
                  </Button>
                </Link>
              </Card.Header>
              <Card.Content>
                {recentAttendances.length === 0 ? (
                  <p className="text-xs text-muted py-4 text-center">
                    Belum ada catatan absensi terbaru.
                  </p>
                ) : (
                  <div className="flex flex-col divide-y divide-separator">
                    {recentAttendances.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between py-2.5 gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar size="sm">
                            <Avatar.Fallback>
                              {(item.student?.full_name || "S")
                                .slice(0, 2)
                                .toUpperCase()}
                            </Avatar.Fallback>
                          </Avatar>
                          <div className="flex flex-col min-w-0">
                            <span className="text-sm font-medium truncate">
                              {item.student?.full_name ||
                                item.user_id ||
                                "Siswa"}
                            </span>
                            <span className="text-xs text-muted truncate">
                              {item.date || "-"}
                            </span>
                          </div>
                        </div>
                        <AttendanceStatusChip status={item.status} />
                      </div>
                    ))}
                  </div>
                )}
              </Card.Content>
            </Card>

            {/* Unverified Offices */}
            <Card className="p-5">
              <Card.Header className="pb-3">
                <Card.Title className="text-base font-semibold">
                  Menunggu Verifikasi
                </Card.Title>
                <Card.Description className="text-xs">
                  Kantor usulan siswa
                </Card.Description>
              </Card.Header>
              <Card.Content className="flex flex-col gap-3">
                <Surface
                  variant="secondary"
                  className="p-3.5 rounded-xl border border-border flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold tabular-nums">
                      {unverifiedOffices} kantor baru
                    </span>
                    <Chip
                      size="sm"
                      variant="soft"
                      color={unverifiedOffices > 0 ? "warning" : "success"}
                    >
                      <Chip.Label>
                        {unverifiedOffices > 0 ? "Perlu Tinjauan" : "Semua Aman"}
                      </Chip.Label>
                    </Chip>
                  </div>
                  <p className="text-xs text-muted">
                    Kantor usulan siswa tetap bisa dipilih grup sambil menunggu
                    verifikasi guru.
                  </p>
                </Surface>
                <Link href="/admin/offices">
                  <Button variant="outline" fullWidth size="sm">
                    Tinjau di Kantor
                  </Button>
                </Link>
              </Card.Content>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
