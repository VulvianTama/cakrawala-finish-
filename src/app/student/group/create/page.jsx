"use client";

import {
  Alert,
  Button,
  Card,
  Checkbox,
  Form,
  Input,
  Label,
  Modal,
  Spinner,
  TextField,
} from "@heroui/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAppStore } from "../../../zustand";
import { PageHeader } from "../../../../components/page-header";
import { apiFetch } from "../../../../lib/api-client";

export default function StudentCreateGroupPage() {
  const router = useRouter();
  const user = useAppStore((state) => state.user);
  const fetchMe = useAppStore((state) => state.fetchMe);

  const [name, setName] = useState("");
  const [officeId, setOfficeId] = useState("");
  const [memberIds, setMemberIds] = useState([]);

  const [offices, setOffices] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Modal usulkan kantor baru
  const [officeModal, setOfficeModal] = useState(false);
  const [newOfficeName, setNewOfficeName] = useState("");
  const [newOfficeAddr, setNewOfficeAddr] = useState("");
  const [newOfficeField, setNewOfficeField] = useState("");
  const [savingOffice, setSavingOffice] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const me = user || (await fetchMe());
      if (me?.id) {
        setMemberIds((prev) => (prev.includes(me.id) ? prev : [me.id, ...prev]));
      }
      const [offRes, stuRes] = await Promise.all([
        apiFetch("/api/offices?page=1&limit=100"),
        apiFetch("/api/students?page=1&limit=100"),
      ]);
      setOffices(offRes?.items || offRes?.offices || []);
      setStudents(stuRes?.items || stuRes?.users || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user, fetchMe]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function toggleMember(id) {
    if (user?.id === id) return;
    setMemberIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function handleProposeOffice(e) {
    e.preventDefault();
    setSavingOffice(true);
    setError("");
    try {
      const created = await apiFetch("/api/offices", {
        method: "POST",
        body: {
          name: newOfficeName.trim(),
          address: newOfficeAddr.trim(),
          field: newOfficeField.trim() || undefined,
        },
      });
      const officeObj = created?.office || created;
      setOfficeModal(false);
      setNewOfficeName("");
      setNewOfficeAddr("");
      setNewOfficeField("");
      await loadData();
      if (officeObj?.id) setOfficeId(officeObj.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingOffice(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!officeId) {
      setError("Silakan pilih kantor tujuan terlebih dahulu.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await apiFetch("/api/groups", {
        method: "POST",
        body: {
          name: name.trim(),
          office_id: officeId,
          member_ids: memberIds,
        },
      });
      await fetchMe();
      router.push("/student");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Buat Pengajuan Grup"
        subtitle="Pilih kantor tujuan dan anggota kelompok PKL Anda"
        actions={
          <Link href="/student">
            <Button variant="outline" size="sm">
              Kembali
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

      {loading ? (
        <div className="flex items-center gap-2 py-12 justify-center text-muted text-sm">
          <Spinner size="sm" />
          <span>Memuat daftar kantor dan siswa…</span>
        </div>
      ) : (
        <Card className="p-6 max-w-2xl">
          <Form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <TextField isRequired minLength={3} value={name} onChange={setName}>
              <Label>Nama Grup</Label>
              <Input placeholder="cth. Tim Cakra Tech XII RPL 1" />
            </TextField>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <Label>Kantor Tujuan</Label>
                <Button
                  size="sm"
                  variant="ghost"
                  type="button"
                  onPress={() => setOfficeModal(true)}
                >
                  + Usulkan Kantor Baru
                </Button>
              </div>
              <select
                value={officeId}
                onChange={(e) => setOfficeId(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl border border-border bg-field text-field-foreground text-sm"
              >
                <option value="">-- Pilih Kantor --</option>
                {offices.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} {o.is_verified ? "(Terverifikasi)" : "(Menunggu Verifikasi)"}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-2">
              <Label>Pilih Anggota ({memberIds.length} dipilih)</Label>
              <div className="max-h-60 overflow-y-auto border border-border rounded-xl p-3 flex flex-col gap-2">
                {students
                  .filter((s) => !s.group_id || s.id === user?.id)
                  .map((s) => {
                    const isSelf = s.id === user?.id;
                    const checked = memberIds.includes(s.id);
                    return (
                      <Checkbox
                        key={s.id}
                        isSelected={checked}
                        isDisabled={isSelf}
                        onChange={() => toggleMember(s.id)}
                      >
                        <Checkbox.Control>
                          <Checkbox.Indicator />
                        </Checkbox.Control>
                        <Checkbox.Content>
                          <span className="text-sm">
                            {s.full_name}{" "}
                            <span className="text-xs text-muted">
                              ({s.class_name || "-"} · {s.nis_nip || s.username})
                              {isSelf ? " · Anda (Leader)" : ""}
                            </span>
                          </span>
                        </Checkbox.Content>
                      </Checkbox>
                    );
                  })}
              </div>
            </div>

            <Button type="submit" variant="primary" isDisabled={saving}>
              {saving ? "Mengajukan…" : "Ajukan Grup PKL"}
            </Button>
          </Form>
        </Card>
      )}

      <Modal isOpen={officeModal} onOpenChange={setOfficeModal}>
        <Modal.Backdrop>
          <Modal.Container size="md">
            <Modal.Dialog>
              <Modal.Header>
                <Modal.Heading>Usulkan Kantor Baru</Modal.Heading>
                <Modal.CloseTrigger />
              </Modal.Header>
              <Modal.Body className="pb-5">
                <Form
                  onSubmit={handleProposeOffice}
                  className="flex flex-col gap-3.5"
                >
                  <TextField
                    isRequired
                    minLength={3}
                    value={newOfficeName}
                    onChange={setNewOfficeName}
                  >
                    <Label>Nama Kantor</Label>
                    <Input placeholder="Nama perusahaan / instansi" />
                  </TextField>
                  <TextField
                    isRequired
                    minLength={5}
                    value={newOfficeAddr}
                    onChange={setNewOfficeAddr}
                  >
                    <Label>Alamat</Label>
                    <Input placeholder="Alamat lengkap kantor" />
                  </TextField>
                  <TextField value={newOfficeField} onChange={setNewOfficeField}>
                    <Label>Bidang</Label>
                    <Input placeholder="cth. Teknologi Informasi" />
                  </TextField>
                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      variant="ghost"
                      type="button"
                      onPress={() => setOfficeModal(false)}
                    >
                      Batal
                    </Button>
                    <Button
                      variant="primary"
                      type="submit"
                      isDisabled={savingOffice}
                    >
                      {savingOffice ? "Menyimpan…" : "Simpan Usulan"}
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
