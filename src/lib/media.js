import { HeadFile, ReadFile } from "./s3.js";

const MB = 1024 * 1024;

export function extOf(key) {
  const match = String(key || "")
    .toLowerCase()
    .match(/(\.[a-z0-9]+)$/);
  return match ? match[1] : "";
}

/**
 * Validate a previously uploaded object before a domain action references it.
 * Checks prefix (purpose), extension, existence, and byte size from S3 metadata.
 */
export async function validateStoredFile(
  key,
  { prefixes = [], exts = [], maxBytes = Number.POSITIVE_INFINITY } = {},
) {
  if (!key || typeof key !== "string") {
    return { ok: false, message: "file_key is required" };
  }
  if (prefixes.length > 0 && !prefixes.some((p) => key.startsWith(p))) {
    return {
      ok: false,
      message: `File must be stored under ${prefixes.join(" or ")}`,
    };
  }
  const ext = extOf(key);
  if (exts.length > 0 && !exts.includes(ext)) {
    return {
      ok: false,
      message: `Unsupported file type ${ext || "(none)"}. Allowed: ${exts.join(", ")}`,
    };
  }
  const head = await HeadFile(key);
  if (!head) {
    return { ok: false, message: "File not found in storage" };
  }
  if (head.error) {
    return { ok: false, message: "File could not be verified in storage" };
  }
  if (head.size > maxBytes) {
    return {
      ok: false,
      message: `File exceeds maximum size of ${Math.round(maxBytes / MB)} MB`,
    };
  }
  return { ok: true, size: head.size, ext };
}

/** Parse MP4/MOV duration (seconds) from the mvhd atom, or null if not found. */
export function parseMp4DurationSeconds(buffer) {
  if (!buffer || typeof buffer.indexOf !== "function") return null;
  const idx = buffer.indexOf("mvhd");
  if (idx < 0) return null;
  try {
    const start = idx + 4; // skip atom type, points at version/flags
    const version = buffer[start];
    if (version === 1) {
      const timescale = buffer.readUInt32BE(start + 20);
      const duration = Number(buffer.readBigUInt64BE(start + 24));
      return timescale ? duration / timescale : null;
    }
    const timescale = buffer.readUInt32BE(start + 12);
    const duration = buffer.readUInt32BE(start + 16);
    return timescale ? duration / timescale : null;
  } catch {
    return null;
  }
}

/** Attendance evidence: photo PNG/JPG <= 10 MB, or MP4 <= 35 MB and <= 10 s. */
export async function validateAttendanceMedia(key) {
  const ext = extOf(key);
  if (ext === ".mp4") {
    const video = await validateStoredFile(key, {
      prefixes: ["attendances/"],
      exts: [".mp4"],
      maxBytes: 35 * MB,
    });
    if (!video.ok) return video;
    const buffer = await ReadFile(key);
    if (!buffer || buffer.error) {
      return {
        ok: false,
        message: "Video file could not be read for verification",
      };
    }
    const duration = parseMp4DurationSeconds(buffer);
    if (duration === null || duration > 10) {
      return {
        ok: false,
        message: "Video duration must be at most 10 seconds",
      };
    }
    return { ok: true, size: video.size, ext, durationSeconds: duration };
  }
  return validateStoredFile(key, {
    prefixes: ["attendances/"],
    exts: [".png", ".jpg", ".jpeg"],
    maxBytes: 10 * MB,
  });
}

/** Absence evidence: DOCX/PDF/PNG/JPG <= 18 MB under absences/. */
export async function validateEvidenceFile(key) {
  return validateStoredFile(key, {
    prefixes: ["absences/"],
    exts: [".docx", ".pdf", ".png", ".jpg", ".jpeg"],
    maxBytes: 18 * MB,
  });
}

/** Company acceptance proof (interim policy aligned with absence evidence). */
export async function validateAcceptanceFile(key) {
  return validateStoredFile(key, {
    prefixes: ["acceptance/"],
    exts: [".pdf", ".png", ".jpg", ".jpeg", ".docx"],
    maxBytes: 18 * MB,
  });
}
