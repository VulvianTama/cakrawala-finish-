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
  Modal,
  Spinner,
  TextField,
} from "@heroui/react";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../lib/api-client";
import { PageHeader } from "./page-header";

export function UserManagementView({
  title,
  subtitle,
  endpoint,
  idLabel = "NIS",
  showClassField = true,
}) {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [nisNip, setNisNip] = useState("");
  const [className, setClassName] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch(`${endpoint}?page=1&limit=100`);
      setUsers(res?.items || res?.users || (Array.isArray(res) ? res : []));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleCreate(e) {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      await apiFetch(endpoint, {
        method: "POST",
        body: {
          full_name: fullName.trim(),
          username: username.trim() || undefined,
          nis_nip: nisNip.trim() || undefined,
          class_name: showClassField ? className.trim() || undefined : undefined,
          password,
        },
      });
      setModalOpen(false);
      setFullName("");
      setUsername("");
      setNisNip("");
      setClassName("");
      setPassword("");
      await loadUsers();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    try {
      await apiFetch(`${endpoint}/${id}`, { method: "DELETE" });
      await loadUsers();
    } catch (err) {
      setError(err.message);
    }
  }

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.full_name?.toLowerCase().includes(q) ||
      u.username?.toLowerCase().includes(q) ||
      u.nis_nip?.toLowerCase().includes(q) ||
      u.class_name?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          <Button
            variant="primary"
            size="sm"
            onPress={() => setModalOpen(true)}
          >
            + Tambah {title}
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

      <div className="flex justify-between items-center gap-3">
        <Input
          placeholder={`Cari nama, username, atau ${idLabel}…`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:w-80"
        />
        <span className="text-xs text-muted tabular-nums">
          Total: {filtered.length}
        </span>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-12 justify-center text-muted text-sm">
          <Spinner size="sm" />
          <span>Memuat data {title.toLowerCase()}…</span>
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-sm text-muted">Belum ada data {title.toLowerCase()}.</p>
        </Card>
      ) : (
        <Card className="p-4">
          <div className="flex flex-col divide-y divide-separator">
            {filtered.map((u) => (
              <div
                key={u.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between py-3 gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar size="sm">
                    <Avatar.Fallback>
                      {(u.full_name || "U").slice(0, 2).toUpperCase()}
                    </Avatar.Fallback>
                  </Avatar>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-medium truncate">
                      {u.full_name}
                    </span>
                    <span className="text-xs text-muted truncate">
                      @{u.username}
                      {u.nis_nip ? ` · ${idLabel} ${u.nis_nip}` : ""}
                      {u.class_name ? ` · ${u.class_name}` : ""}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {showClassField ? (
                    <Chip
                      size="sm"
                      variant="soft"
                      color={u.group_id ? "success" : "default"}
                    >
                      <Chip.Label>
                        {u.group_id ? "Punya Grup" : "Belum Ada Grup"}
                      </Chip.Label>
                    </Chip>
                  ) : null}
                  <Button
                    size="sm"
                    variant="danger-soft"
                    onPress={() => handleDelete(u.id)}
                  >
                    Hapus
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Modal isOpen={modalOpen} onOpenChange={setModalOpen}>
        <Modal.Backdrop>
          <Modal.Container size="md">
            <Modal.Dialog>
              <Modal.Header>
                <Modal.Heading>Tambah {title}</Modal.Heading>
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

                  <TextField
                    isRequired
                    minLength={3}
                    value={fullName}
                    onChange={setFullName}
                  >
                    <Label>Nama Lengkap</Label>
                    <Input placeholder="Nama lengkap" />
                  </TextField>

                  <TextField
                    isRequired
                    value={nisNip}
                    onChange={setNisNip}
                  >
                    <Label>{idLabel}</Label>
                    <Input placeholder={`Nomor ${idLabel}`} />
                  </TextField>

                  <TextField value={username} onChange={setUsername}>
                    <Label>Username (opsional)</Label>
                    <Input placeholder={`Kosongkan untuk pakai ${idLabel}`} />
                  </TextField>

                  {showClassField ? (
                    <TextField value={className} onChange={setClassName}>
                      <Label>Kelas</Label>
                      <Input placeholder="cth. XII RPL 1" />
                    </TextField>
                  ) : null}

                  <TextField
                    isRequired
                    minLength={6}
                    value={password}
                    onChange={setPassword}
                  >
                    <Label>Kata Sandi</Label>
                    <Input type="password" placeholder="Minimal 6 karakter" />
                  </TextField>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      variant="ghost"
                      type="button"
                      onPress={() => setModalOpen(false)}
                    >
                      Batal
                    </Button>
                    <Button
                      variant="primary"
                      type="submit"
                      isDisabled={saving}
                    >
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
