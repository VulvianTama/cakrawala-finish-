"use client";

import {
  Alert,
  Avatar,
  Button,
  Card,
  Chip,
  Spinner,
  Surface,
} from "@heroui/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAppStore } from "../zustand";
import { PageHeader } from "../../components/page-header";
import { GroupStatusChip } from "../../components/status-chip";
import { apiFetch } from "../../lib/api-client";

const STEPS = [
  { key: "requesting", num: 1, label: "Requesting" },
  { key: "applying", num: 2, label: "Applying" },
  { key: "accept", num: 3, label: "Accept" },
  { key: "ended", num: 4, label: "Ended" },
];

export default function StudentDashboardPage() {
  const user = useAppStore((state) => state.user);
  const fetchMe = useAppStore((state) => state.fetchMe);
  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const me = user || (await fetchMe());
        if (!active) return;
        if (me?.group_id) {
          const res = await apiFetch(`/api/groups/${me.group_id}`);
          if (!active) return;
          setGroup(res?.group || res);
        } else {
          setGroup(null);
        }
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
  }, [user, fetchMe]);

  const currentStepIdx = group
    ? Math.max(
        0,
        STEPS.findIndex((s) => s.key === group.status),
      )
    : -1;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Beranda"
        subtitle={
          group
            ? `Pengajuan PKL · ${group.name}`
            : "Ringkasan status Praktik Kerja Lapangan Anda"
        }
        actions={
          group ? (
            <GroupStatusChip status={group.status} />
          ) : (
            <Link href="/student/group/create">
              <Button variant="primary" size="sm">
                + Buat Grup PKL
              </Button>
            </Link>
          )
        }
      />

      {error ? (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>{error}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 py-12 justify-center text-muted text-sm">
          <Spinner size="sm" />
          <span>Memuat beranda siswa…</span>
        </div>
      ) : !group ? (
        <Card className="p-8 flex flex-col items-start gap-4">
          <div className="flex flex-col gap-1">
            <Card.Title className="text-lg font-semibold">
              Anda Belum Tergabung dalam Grup PKL
            </Card.Title>
            <Card.Description className="text-sm">
              1 siswa maksimal tergabung dalam 1 grup. Buat pengajuan grup baru
              atau minta ketua grup menambahkan Anda sebagai anggota.
            </Card.Description>
          </div>
          <Link href="/student/group/create">
            <Button variant="primary">Buat Pengajuan Grup PKL</Button>
          </Link>
        </Card>
      ) : (
        <>
          {group.status === "requesting" ? (
            <Alert status="accent">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Description>
                  Mode pengajuan — menunggu guru membuat &amp; mengirim surat
                  pengajuan. Tab Grup &amp; Absensi penuh aktif setelah diterima.
                </Alert.Description>
              </Alert.Content>
            </Alert>
          ) : null}

          {/* Progres Pengajuan */}
          <Card className="p-5 flex flex-col gap-4">
            <div>
              <Card.Title className="text-base font-semibold">
                Progres Pengajuan
              </Card.Title>
              <Card.Description className="text-xs">
                Status berubah dari aksi domain, bukan pilihan manual
              </Card.Description>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {STEPS.map((st, idx) => {
                const done = idx <= currentStepIdx;
                return (
                  <Surface
                    key={st.key}
                    variant="secondary"
                    className={`p-3 rounded-xl border ${
                      done
                        ? "border-accent bg-accent-soft/40"
                        : "border-border opacity-60"
                    } flex items-center gap-2.5`}
                  >
                    <div
                      className={`size-6 rounded-full text-xs font-semibold flex items-center justify-center shrink-0 ${
                        done
                          ? "bg-accent text-accent-foreground"
                          : "bg-default text-default-foreground"
                      }`}
                    >
                      {st.num}
                    </div>
                    <span className="text-xs font-medium">{st.label}</span>
                  </Surface>
                );
              })}
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Anggota */}
            <Card className="p-5 lg:col-span-2 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <Card.Title className="text-base font-semibold">
                    Anggota Pengajuan
                  </Card.Title>
                  <Card.Description className="text-xs">
                    Daftar anggota dalam grup {group.name}
                  </Card.Description>
                </div>
                <Link href="/student/group">
                  <Button size="sm" variant="outline">
                    Kelola Grup
                  </Button>
                </Link>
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
                        <span className="text-sm font-medium">
                          {m.full_name}
                        </span>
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

            {/* Kantor & Aksi Berikutnya */}
            <div className="flex flex-col gap-4">
              <Card className="p-5 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <Card.Title className="text-base font-semibold">
                    Kantor Tujuan
                  </Card.Title>
                  <Chip
                    size="sm"
                    variant="soft"
                    color={group.office?.is_verified ? "success" : "warning"}
                  >
                    <Chip.Label>
                      {group.office?.is_verified
                        ? "Terverifikasi"
                        : "Menunggu Verifikasi"}
                    </Chip.Label>
                  </Chip>
                </div>
                <span className="text-sm font-medium">
                  {group.office?.name || "-"}
                </span>
                <span className="text-xs text-muted">
                  {group.office?.field ? `${group.office.field} · ` : ""}
                  {group.office?.address || "-"}
                </span>
              </Card>

              <Card className="p-5 flex flex-col gap-3">
                <Card.Title className="text-base font-semibold">
                  Langkah Berikutnya
                </Card.Title>
                {group.status === "requesting" ? (
                  <p className="text-xs text-muted">
                    Guru membuat surat pengajuan dari template dan
                    melampirkannya ke grupmu. Setelah itu status menjadi Applying.
                  </p>
                ) : group.status === "applying" ? (
                  <>
                    <p className="text-xs text-muted">
                      Antar surat pengajuan ke kantor, lalu leader mengunggah
                      bukti penerimaan di halaman Grupku.
                    </p>
                    <Link href="/student/group">
                      <Button size="sm" variant="primary" fullWidth>
                        Unggah Bukti Penerimaan
                      </Button>
                    </Link>
                  </>
                ) : group.status === "accept" ? (
                  <>
                    <p className="text-xs text-muted">
                      Grup Anda sudah aktif PKL. Lakukan absensi harian atau
                      ajukan izin/sakit jika berhalangan.
                    </p>
                    <div className="flex gap-2">
                      <Link href="/student/attendance" className="flex-1">
                        <Button size="sm" variant="primary" fullWidth>
                          Absensi
                        </Button>
                      </Link>
                      <Link
                        href="/student/attendance/absence"
                        className="flex-1"
                      >
                        <Button size="sm" variant="outline" fullWidth>
                          Izin &amp; Sakit
                        </Button>
                      </Link>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-muted">
                    Masa PKL untuk grup ini telah selesai (Ended).
                  </p>
                )}
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
