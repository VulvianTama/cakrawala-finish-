"use client";

import {
  Alert,
  Button,
  Card,
  Chip,
  Form,
  Input,
  Label,
  Modal,
  Spinner,
  Tabs,
  TextField,
} from "@heroui/react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "../../../components/page-header";
import { apiFetch } from "../../../lib/api-client";

export default function AdminOfficesPage() {
  const [offices, setOffices] = useState([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [field, setField] = useState("");
  const [phone, setPhone] = useState("");
  const [quota, setQuota] = useState("4");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const loadOffices = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch("/api/offices?page=1&limit=100");
      setOffices(res?.items || res?.offices || (Array.isArray(res) ? res : []));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOffices();
  }, [loadOffices]);

  async function handleCreate(e) {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      await apiFetch("/api/offices", {
        method: "POST",
        body: {
          name: name.trim(),
          address: address.trim(),
          field: field.trim() || undefined,
          phone: phone.trim() || undefined,
          quota: quota ? Number.parseInt(quota, 10) : undefined,
        },
      });
      setModalOpen(false);
      setName("");
      setAddress("");
      setField("");
      setPhone("");
      await loadOffices();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleVerify(office, isVerified) {
    try {
      await apiFetch(`/api/offices/${office.id}/verify`, {
        method: "PATCH",
        body: { is_verified: isVerified },
      });
      await loadOffices();
    } catch (err) {
      setError(err.message);
    }
  }

  const filtered = offices.filter((o) => {
    const matchFilter =
      filter === "all" ||
      (filter === "verified" && o.is_verified) ||
      (filter === "unverified" && !o.is_verified);
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      o.name?.toLowerCase().includes(q) ||
      o.address?.toLowerCase().includes(q) ||
      o.field?.toLowerCase().includes(q);
    return matchFilter && matchSearch;
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Kantor"
        subtitle="Daftar tempat PKL / DU-DI dan verifikasi usulan siswa"
        actions={
          <Button variant="primary" size="sm" onPress={() => setModalOpen(true)}>
            + Tambah Kantor
          </Button>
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
          selectedKey={filter}
          onSelectionChange={(key) => setFilter(String(key))}
        >
          <Tabs.ListContainer>
            <Tabs.List aria-label="Filter verifikasi kantor">
              <Tabs.Tab id="all">
                Semua
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="unverified">
                Menunggu Verifikasi
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="verified">
                Terverifikasi
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>
        </Tabs>

        <Input
          placeholder="Cari nama atau alamat kantor…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:w-64"
        />
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-12 justify-center text-muted text-sm">
          <Spinner size="sm" />
          <span>Memuat daftar kantor…</span>
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-sm text-muted">Belum ada data kantor.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((o) => (
            <Card key={o.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <Card.Title className="text-base font-semibold">
                    {o.name}
                  </Card.Title>
                  <Chip
                    size="sm"
                    variant="soft"
                    color={o.is_verified ? "success" : "warning"}
                  >
                    <Chip.Label>
                      {o.is_verified ? "Terverifikasi" : "Menunggu"}
                    </Chip.Label>
                  </Chip>
                </div>
                {o.field ? (
                  <span className="text-xs text-accent font-medium">
                    {o.field}
                  </span>
                ) : null}
                <Card.Description className="text-xs">
                  {o.address}
                </Card.Description>
                <span className="text-xs text-muted">
                  Kuota: {o.quota ?? "-"} · Telp: {o.phone || "-"}
                </span>
              </div>
              <div className="flex gap-2">
                {o.is_verified ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    fullWidth
                    onPress={() => handleVerify(o, false)}
                  >
                    Batalkan Verifikasi
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="primary"
                    fullWidth
                    onPress={() => handleVerify(o, true)}
                  >
                    Verifikasi Kantor
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal isOpen={modalOpen} onOpenChange={setModalOpen}>
        <Modal.Backdrop>
          <Modal.Container size="md">
            <Modal.Dialog>
              <Modal.Header>
                <Modal.Heading>Tambah Kantor PKL</Modal.Heading>
                <Modal.CloseTrigger />
              </Modal.Header>
              <Modal.Body className="pb-5">
                <Form onSubmit={handleCreate} className="flex flex-col gap-3.5">
                  {formError ? (
                    <Alert status="danger">
                      <Alert.Indicator />
                      <Alert.Content>
                        <Alert.Description>{formError}</Alert.Description>
                      </Alert.Content>
                    </Alert>
                  ) : null}

                  <TextField isRequired minLength={3} value={name} onChange={setName}>
                    <Label>Nama Kantor / Instansi</Label>
                    <Input placeholder="cth. PT Nusantara Digital" />
                  </TextField>

                  <TextField
                    isRequired
                    minLength={5}
                    value={address}
                    onChange={setAddress}
                  >
                    <Label>Alamat Lengkap</Label>
                    <Input placeholder="Jl. Sudirman No. 10" />
                  </TextField>

                  <TextField value={field} onChange={setField}>
                    <Label>Bidang Usaha</Label>
                    <Input placeholder="cth. Teknologi Informasi" />
                  </TextField>

                  <div className="grid grid-cols-2 gap-3">
                    <TextField value={phone} onChange={setPhone}>
                      <Label>Telepon</Label>
                      <Input placeholder="021-xxxxxx" />
                    </TextField>
                    <TextField value={quota} onChange={setQuota}>
                      <Label>Kuota Siswa</Label>
                      <Input type="number" min={1} />
                    </TextField>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      variant="ghost"
                      type="button"
                      onPress={() => setModalOpen(false)}
                    >
                      Batal
                    </Button>
                    <Button variant="primary" type="submit" isDisabled={saving}>
                      {saving ? "Menyimpan…" : "Simpan"}
                    </Button>
                  </div>
                </Form>
              </Modal.Body>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </div>
  );
}
