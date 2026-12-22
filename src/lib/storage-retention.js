import { DeleteFile, ListFiles } from "./s3.js";

/**
 * Evaluates individual files for scheduled retention policies.
 *
 * Rules:
 * - template_letters/*: Excluded from auto-cleanup (permanent master templates)
 * - request_letters/*: Auto-deleted if file age > 60 days
 * - attendances/*: Auto-deleted if file age > 240 days
 * - absences/*: Auto-deleted if file age > 240 days
 * - acceptance/*: Retention period pending explicit decision (not purged automatically)
 *
 * Evaluated file-by-file based on individual LastModified / date-upload metadata.
 */
export async function runStorageRetentionCleanup() {
  const now = Date.now();
  const DAY_MS = 24 * 60 * 60 * 1000;
  const REQUEST_LETTERS_MAX_AGE_MS = 60 * DAY_MS;
  const ATTENDANCE_ABSENCE_MAX_AGE_MS = 240 * DAY_MS;

  const results = {
    evaluated: 0,
    deleted: 0,
    skipped: 0,
    errors: [],
  };

  let token;
  do {
    const listRes = await ListFiles(token);
    if (!listRes || listRes.error || !listRes.list) {
      console.error("Storage cleanup failed to list objects:", listRes?.error);
      break;
    }

    for (const item of listRes.list) {
      results.evaluated++;
      const key = item.Key;
      if (!key) continue;

      // Exclude template letters permanently
      if (key.startsWith("template_letters/")) {
        results.skipped++;
        continue;
      }

      // Acceptance proof has no confirmed retention policy yet (do not delete blindly)
      if (key.startsWith("acceptance/")) {
        results.skipped++;
        continue;
      }

      let thresholdMs = null;
      if (key.startsWith("request_letters/")) {
        thresholdMs = REQUEST_LETTERS_MAX_AGE_MS;
      } else if (
        key.startsWith("attendances/") ||
        key.startsWith("absences/")
      ) {
        thresholdMs = ATTENDANCE_ABSENCE_MAX_AGE_MS;
      }

      if (!thresholdMs) {
        results.skipped++;
        continue;
      }

      const fileDate = item.LastModified
        ? new Date(item.LastModified).getTime()
        : now;
      const fileAgeMs = now - fileDate;

      if (fileAgeMs > thresholdMs) {
        try {
          await DeleteFile(key);
          results.deleted++;
          console.info(
            `[Storage Retention Cleanup] Purged expired file: ${key} (Age: ${(fileAgeMs / DAY_MS).toFixed(1)} days)`,
          );
        } catch (err) {
          results.errors.push({ key, error: err.message });
          console.error(
            `[Storage Retention Cleanup] Failed to delete: ${key}`,
            err,
          );
        }
      } else {
        results.skipped++;
      }
    }

    token = listRes.next_token;
  } while (token);

  return results;
}
