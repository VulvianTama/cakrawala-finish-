"use client";

import { Chip } from "@heroui/react";

const GROUP_STATUS_MAP = {
  requesting: { label: "Requesting", color: "warning" },
  applying: { label: "Applying", color: "accent" },
  accept: { label: "Accept", color: "success" },
  ended: { label: "Ended", color: "default" },
};

const ATTENDANCE_STATUS_MAP = {
  present: { label: "Hadir", color: "success" },
  sick: { label: "Sakit", color: "warning" },
  permission: { label: "Izin", color: "accent" },
};

export function GroupStatusChip({ status }) {
  const cfg = GROUP_STATUS_MAP[status] || {
    label: status || "-",
    color: "default",
  };
  return (
    <Chip size="sm" variant="soft" color={cfg.color}>
      <Chip.Label>{cfg.label}</Chip.Label>
    </Chip>
  );
}

export function AttendanceStatusChip({ status }) {
  const cfg = ATTENDANCE_STATUS_MAP[status] || {
    label: status || "-",
    color: "default",
  };
  return (
    <Chip size="sm" variant="soft" color={cfg.color}>
      <Chip.Label>{cfg.label}</Chip.Label>
    </Chip>
  );
}
