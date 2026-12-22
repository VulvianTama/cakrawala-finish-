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
import { useEffect, useState } from "react";
import { PageHeader } from "../../../components/page-header";
import { apiFetch } from "../../../lib/api-client";

export default function AdminSettingsPage() {
  const [minMembers, setMinMembers] = useState("1");
  const [maxMembers, setMaxMembers] = useState("4");

  const [header, setHeader] = useState("SURAT PENGANTAR PRAKTEK KERJA LAPANGAN");
  const [schoolName, setSchoolName] = useState("SMK NEGERI");
  const [address, setAddress] = useState("");
  const [contact, setContact] = useState("");

  const [loading, setLoading] = useState(true);
  const [savingRules, setSavingRules] = useState(false);
  const [savingLetter, setSavingLetter] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await apiFetch("/api/settings");
        if (!active) return;
        const map = res?.settings || {};
        if (map["group.rules"]) {
          setMinMembers(String(map["group.rules"].min_members ?? 1));
          setMaxMembers(String(map["group.rules"].max_members ?? 4));
        }
        if (map["letter.template"]) {
          setHeader(map["letter.template"].header || "");
          setSchoolName(map["letter.template"].school_name || "");
          setAddress(map["letter.template"].address || "");
          setContact(map["letter.template"].contact || "");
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
  }, []);

  async function saveGroupRules(e) {
    e.preventDefault();
    setSavingRules(true);
    setError("");
    setSuccess("");
    try {
      await apiFetch("/api/settings/group.rules", {
        method: "PUT",
        body: {
          min_members: Number.parseInt(minMembers, 10),
          max_members: Number.parseInt(maxMembers, 10),
        },
      });
      setSuccess("Aturan jumlah anggota grup berhasil disimpan.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingRules(false);
    }
  }

  async function saveLetterTemplate(e) {
    e.preventDefault();
    setSavingLetter(true);
    setError("");
    setSuccess("");
    try {
      await apiFetch("/api/settings/letter.template", {
        method: "PUT",
        body: {
          header,
          school_name: schoolName,
          address,
          contact,
        },
      });
      setSuccess("Pengaturan kop surat pengajuan berhasil disimpan.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingLetter(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Pengaturan"
        subtitle="Konfigurasi aturan grup PKL dan template surat pengantar"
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
          <span>Memuat pengaturan…</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6">
            <Card.Header className="pb-4">
              <Card.Title className="text-base font-semibold">
                Aturan Grup (group.rules)
              </Card.Title>
              <Card.Description className="text-xs">
                Batas minimum dan maksimum anggota dalam satu grup PKL
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <Form onSubmit={saveGroupRules} className="flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-3">
                  <TextField isRequired value={minMembers} onChange={setMinMembers}>
                    <Label>Min Anggota</Label>
                    <Input type="number" min={1} />
                  </TextField>
                  <TextField isRequired value={maxMembers} onChange={setMaxMembers}>
                    <Label>Max Anggota</Label>
                    <Input type="number" min={1} />
                  </TextField>
                </div>
                <Button type="submit" variant="primary" isDisabled={savingRules}>
                  {savingRules ? "Menyimpan…" : "Simpan Aturan Grup"}
                </Button>
              </Form>
            </Card.Content>
          </Card>

          <Card className="p-6">
            <Card.Header className="pb-4">
              <Card.Title className="text-base font-semibold">
                Template Surat (letter.template)
              </Card.Title>
              <Card.Description className="text-xs">
                Identitas sekolah untuk surat pengantar PKL
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <Form
                onSubmit={saveLetterTemplate}
                className="flex flex-col gap-4"
              >
                <TextField isRequired value={header} onChange={setHeader}>
                  <Label>Judul Header Surat</Label>
                  <Input />
                </TextField>
                <TextField isRequired value={schoolName} onChange={setSchoolName}>
                  <Label>Nama Sekolah</Label>
                  <Input />
                </TextField>
                <TextField value={address} onChange={setAddress}>
                  <Label>Alamat Sekolah</Label>
                  <Input />
                </TextField>
                <TextField value={contact} onChange={setContact}>
                  <Label>Kontak Sekolah</Label>
                  <Input />
                </TextField>
                <Button type="submit" variant="primary" isDisabled={savingLetter}>
                  {savingLetter ? "Menyimpan…" : "Simpan Template Surat"}
                </Button>
              </Form>
            </Card.Content>
          </Card>
        </div>
      )}
    </div>
  );
}
