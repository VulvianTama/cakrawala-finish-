"use client";

import { Calendar, FileText, House, Persons } from "@gravity-ui/icons";
import { AppShell } from "../../components/app-shell";
import { useAppStore } from "../zustand";

export default function StudentLayout({ children }) {
  const user = useAppStore((state) => state.user);
  const hasGroup = user ? Boolean(user.has_group ?? user.group_id) : true;

  const navSections = [
    {
      title: "Menu",
      items: [
        { label: "Beranda", href: "/student", icon: House, exact: true },
        {
          label: "Grupku",
          href: "/student/group",
          icon: Persons,
          locked: !hasGroup,
        },
        {
          label: "Absensi",
          href: "/student/attendance",
          icon: Calendar,
          exact: true,
        },
        {
          label: "Izin & Sakit",
          href: "/student/attendance/absence",
          icon: FileText,
        },
      ],
    },
  ];

  return (
    <AppShell
      navSections={navSections}
      infoCard={{
        title: "Pengajuan PKL",
        subtitle: "1 siswa = maks 1 grup",
        caption: hasGroup ? "Tergabung dalam grup" : "Belum memiliki grup",
      }}
      fallbackUser={{
        full_name: "Siswa PKL",
        subtitle: "Siswa",
      }}
    >
      {children}
    </AppShell>
  );
}
