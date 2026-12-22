"use client";

import {
  Alert,
  Avatar,
  Button,
  Card,
  Input,
  Spinner,
  Tabs,
} from "@heroui/react";
import { useEffect, useState } from "react";
import { PageHeader } from "../../../components/page-header";
import { AttendanceStatusChip } from "../../../components/status-chip";
import { apiFetch } from "../../../lib/api-client";

const STATUS_TABS = [
  { id: "all", label: "Semua" },
  { id: "present", label: "Hadir" },
  { id: "sick", label: "Sakit" },
  { id: "permission", label: "Izin" },
];

export default function AdminAttendancesPage() {
  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await apiFetch("/api/attendances?page=1&limit=100");
        if (!active) return;
        setItems(
          res?.items || res?.attendances || (Array.isArray(res) ? res : []),
        );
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

  const filtered = items.filter((item) => {
    const matchStatus = statusFilter === "all" || item.status === statusFilter;
    const matchDate = !dateFilter || item.date === dateFilter;
    return matchStatus && matchDate;
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Absensi"
        subtitle="Pantau kehadiran, izin, dan sakit siswa PKL"
        actions={
          dateFilter ? (
            <Button size="sm" variant="ghost" onPress={() => setDateFilter("")}>
              Reset Tanggal
            </Button>
          ) : null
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

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Tabs
          selectedKey={statusFilter}
          onSelectionChange={(key) => setStatusFilter(String(key))}
        >
          <Tabs.ListContainer>
            <Tabs.List aria-label="Filter status absensi">
              {STATUS_TABS.map((t) => (
                <Tabs.Tab key={t.id} id={t.id}>
                  {t.label}
                  <Tabs.Indicator />
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </Tabs.ListContainer>
        </Tabs>

        <Input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="sm:w-48"
        />
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-12 justify-center text-muted text-sm">
          <Spinner size="sm" />
          <span>Memuat data absensi…</span>
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-sm text-muted">
            Belum ada catatan absensi yang sesuai.
          </p>
        </Card>
      ) : (
        <Card className="p-4">
          <div className="flex flex-col divide-y divide-separator">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between py-3 gap-2"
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
                      {item.student?.full_name || item.user_id || "Siswa"}
                    </span>
                    <span className="text-xs text-muted truncate">
                      {item.date}
                      {item.notes ? ` · ${item.notes}` : ""}
                    </span>
                  </div>
                </div>
                <AttendanceStatusChip status={item.status} />
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
