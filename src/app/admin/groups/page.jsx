"use client";

import {
  Alert,
  Button,
  Card,
  Input,
  Spinner,
  Tabs,
} from "@heroui/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "../../../components/page-header";
import { GroupStatusChip } from "../../../components/status-chip";
import { apiFetch, formatDateID } from "../../../lib/api-client";

const STATUS_TABS = [
  { id: "all", label: "Semua" },
  { id: "requesting", label: "Requesting" },
  { id: "applying", label: "Applying" },
  { id: "accept", label: "Accept" },
  { id: "ended", label: "Ended" },
];

export default function AdminGroupsPage() {
  const [groups, setGroups] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await apiFetch("/api/groups?page=1&limit=100");
        if (!active) return;
        setGroups(res?.items || res?.groups || (Array.isArray(res) ? res : []));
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

  const filtered = groups.filter((g) => {
    const matchStatus = statusFilter === "all" || g.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      g.name?.toLowerCase().includes(q) ||
      g.office?.name?.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Grup PKL"
        subtitle="Kelola pengajuan grup, surat pengantar, dan status PKL siswa"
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
            <Tabs.List aria-label="Filter status grup">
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
          placeholder="Cari nama grup atau kantor…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:w-64"
        />
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-12 justify-center text-muted text-sm">
          <Spinner size="sm" />
          <span>Memuat daftar grup…</span>
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-sm text-muted">
            Tidak ada grup PKL yang sesuai filter.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((g) => (
            <Card key={g.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <Card.Title className="text-base font-semibold">
                    {g.name}
                  </Card.Title>
                  <GroupStatusChip status={g.status} />
                </div>
                <Card.Description className="text-xs">
                  {g.office?.name || "Kantor belum terhubung"}
                </Card.Description>
                <div className="text-xs text-muted flex flex-col gap-1 pt-2">
                  <span>Anggota: {g.members?.length ?? g.member_count ?? "-"} siswa</span>
                  <span>Dibuat: {formatDateID(g.created_at)}</span>
                </div>
              </div>
              <Link href={`/admin/groups/${g.id}`}>
                <Button variant="outline" size="sm" fullWidth>
                  Kelola Grup
                </Button>
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
