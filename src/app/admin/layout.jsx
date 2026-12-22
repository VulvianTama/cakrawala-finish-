"use client";

import {
  Briefcase,
  Calendar,
  Gear,
  GraduationCap,
  House,
  Person,
  Persons,
} from "@gravity-ui/icons";
import { AppShell } from "../../components/app-shell";

const ADMIN_NAV_SECTIONS = [
  {
    title: "Platform",
    items: [
      { label: "Dashboard", href: "/admin", icon: House, exact: true },
      { label: "Grup PKL", href: "/admin/groups", icon: Persons },
      { label: "Absensi", href: "/admin/attendances", icon: Calendar },
      { label: "Kantor", href: "/admin/offices", icon: Briefcase },
      { label: "Siswa", href: "/admin/students", icon: GraduationCap },
      { label: "Guru", href: "/admin/teachers", icon: Person },
    ],
  },
  {
    title: "Sistem",
    items: [{ label: "Pengaturan", href: "/admin/settings", icon: Gear }],
  },
];

export default function AdminLayout({ children }) {
  return (
    <AppShell
      navSections={ADMIN_NAV_SECTIONS}
      infoCard={{
        title: "Template Surat",
        subtitle: "Kelola template DOCX pengajuan",
        caption: "letter.template",
      }}
      fallbackUser={{
        full_name: "Admin Sekolah",
        subtitle: "Teacher · Admin",
      }}
    >
      {children}
    </AppShell>
  );
}
