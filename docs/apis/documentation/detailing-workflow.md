# E-PKL Cakrawala: Product and API Workflow

This document is the product-facing workflow specification. Status changes are consequences of domain actions; there is no generic status editor. Implementation requirements are in [backend-rules.md](backend-rules.md), and UI guidance is in [design-system.md](design-system.md) and [design-rules.md](design-rules.md).

## 1. Core vocabulary

| Term                        | Meaning                                                                                                           |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Student                     | A student account participating in PKL.                                                                           |
| Group creator / group admin | The student who creates the group. This is the only student allowed to rename the group or manage its membership. |
| Group member                | A student added by the creator. Membership starts immediately, without invite acceptance.                         |
| Teacher                     | Any teacher account. Teachers may monitor and perform state-permitted group actions.                              |
| Assigned mentor             | The teacher currently associated with a group. Only this teacher can end an accepted PKL.                         |
| Office                      | A PKL company/site. Verified and unverified offices are both selectable; unverified entries appear last.          |
| Request letter              | Generated from a DOCX template and signed by a teacher, then delivered by students to the office.                 |
| Acceptance proof            | The office's approval document, uploaded only by the group creator.                                               |

## 2. Group state model

```mermaid
stateDiagram-v2
    [*] --> requesting: Creator submits group
    requesting --> applying: Teacher sends signed request letter
    applying --> accept: Creator uploads office acceptance proof
    applying --> [*]: Creator confirms office did not accept; group deleted
    requesting --> [*]: Creator leaves/deletes or teacher dissolves
    accept --> ended: Assigned mentor ends PKL
    ended --> [*]
```

### `requesting`

The group exists and is waiting for a teacher to prepare and send the signed request letter. The creator may edit the group name, add members, remove members, or delete the group. The office selected during creation is fixed and cannot be changed. Any teacher may prepare/send the letter or dissolve the group. If the creator leaves, the whole group is deleted and all members are released.

### `applying`

The signed letter has been attached/sent and the students are asking the company for a PKL place. This is the “pending letters” phase, not a separate status. Teachers do not change group status in this phase. Students wait for the office response. Only the creator may upload the company's acceptance proof or report that the company did not accept them. Other members can view/download the generated letter and uploaded documents.

If the company accepts, the creator uploads the acceptance document. The successful upload itself changes the group to `accept`; there is no teacher approval step. If the company does not accept, the creator selects “My friends in the group and I weren't accepted”, confirms the destructive action, and the group is deleted. All members are released to create or join another group.

### `accept`

PKL is active. Students cannot change the group name, office, or membership, and cannot leave. Attendance and absence submission are available. All teachers can monitor attendance/absence, view evidence, correct or delete attendance/absence records, and perform permitted moderation. The group cannot be dissolved in this state. Only its assigned mentor can end PKL.

### `ended`

The assigned mentor has ended the PKL. The group, mentor assignment, members, documents, and records remain stored. Students, including the creator, retain read-only access to group and historical records. No student or teacher can move the group back to `accept`. The assigned mentor's end action is terminal.

### Deletion versus `ended`

Deletion applies to a group in `requesting`, or to a group in `applying` after the creator confirms that the company did not accept them. Deletion releases all group members and removes the group from active group views. `ended` is different: it preserves the group and its history, and is only available after `accept`.

## 3. Roles and permissions

| Action                                 | Creator                               | Other member              | Any teacher                                   | Assigned mentor |
| -------------------------------------- | ------------------------------------- | ------------------------- | --------------------------------------------- | --------------- |
| Create group                           | Yes                                   | No                        | No                                            | No              |
| Rename group                           | Yes, before `accept`                  | No                        | No                                            | No              |
| Add/remove members                     | Yes, only `requesting`                | No                        | Permitted moderation; obey state restrictions | Same as teacher |
| Leave group                            | Only in `requesting`; deletes group   | No self-leave             | N/A                                           | N/A             |
| Choose/fix office                      | At creation only                      | No                        | No                                            | No              |
| Select template and send signed letter | No                                    | No                        | Yes, in `requesting`                          | Yes             |
| Download generated letter              | Yes                                   | Yes                       | Yes                                           | Yes             |
| Upload company acceptance proof        | Yes, in `applying`                    | No                        | No                                            | No              |
| Report non-acceptance and delete group | Yes, in `applying`, with confirmation | No                        | No                                            | No              |
| End accepted PKL                       | No                                    | No                        | No                                            | Yes             |
| View attendance/absence                | Own records                           | Own records               | All records                                   | All records     |
| Correct/delete attendance/absence      | Own absence within 1 hour             | Own absence within 1 hour | Yes                                           | Yes             |
| Read ended group/history               | Yes, read-only                        | Yes, read-only            | Yes                                           | Yes             |

Teachers may join or leave as mentor at any time before the group reaches `accept`. Once accepted, mentor assignment is the authority for the `ended` action.

## 4. Login and student routing

1. Authenticate the user and return a verified role.
2. Load the user's group membership and group state.
3. A student with no group sees the options to create a group or wait to be added by another student.
4. Adding a student by the creator is immediate. Do not create invitation acceptance, invitation-pending, or self-join UI states.
5. A student in `requesting` sees group details and waits for the signed letter.
6. A student in `applying` sees the letter and company-response instructions. The creator sees upload and non-acceptance actions; other members only see document view/download actions.
7. A student in `accept` is routed to attendance on login or refresh.
8. A student in `ended` can view the group and history but cannot mutate them.

## 5. Group creation and settings

`group.rules` must contain valid integer values `min_members` and `max_members`. If either is absent, invalid, or inconsistent (`min_members > max_members`), group creation fails. Do not apply a hidden default when the setting is missing. The frontend must display a blocking explanation that a teacher needs to repair group settings.

When configuring the rules, the initial values are minimum **2** and maximum **4** total students. These counts include the creator. A valid configuration can later be changed by a teacher; the configured values govern new group creation and member changes.

Creation flow:

1. Enter a group name.
2. Select additional students. They become members immediately when the group is created.
3. Show the total count, including creator, and remaining capacity before submission.
4. Select one office. Verified offices appear first; unverified offices appear last with an “Awaiting verification” label.
5. If needed, create a new office proposal with name, address, business field, and available contact details.
6. Review the group name, complete member list, and fixed office.
7. Submit. The backend validates the settings and all student eligibility in the same transaction, then creates the group in `requesting`.

The chosen office cannot be changed after group creation, even while `requesting`. A student-proposed office can be used before teacher verification. Verification is a directory trust/review operation, not a prerequisite to create the group.

## 6. Letter generation and company decision

### Teacher sends the request letter

1. Any teacher opens a `requesting` group.
2. The teacher selects a DOCX template from the available settings template list.
3. The teacher either draws a signature in the UI or uploads a signed QR/signature image in PNG format.
4. The interface previews the generated letter and makes the group name, office, member names, class, and identifiers legible for review.
5. The teacher confirms sending/attaching the letter.
6. The successful domain action stores the generated document reference, changes status to `applying`, and emits group status notifications.
7. Students can download or print the generated letter and deliver it to the company.

If no valid DOCX template is configured, the action is blocked and the UI directs an authorized teacher to settings. The template must not be guessed or silently substituted.

### Company accepts

Only the creator uploads the acceptance document. The document may be a photograph or a digital copy of the company's approval. The upload action validates that the group is `applying`, stores the evidence, changes status to `accept`, and notifies group members. Teachers can view/download the evidence but do not approve this transition.

### Company does not accept

Only the creator can choose “My friends in the group and I weren't accepted.” Show a confirmation dialog explaining that the action permanently deletes the group and releases all members. After confirmation, notify members, record an audit event if audit retention is configured, remove the group, and clear every member's active group reference atomically. Other members cannot invoke this action.

## 7. Office directory

- Both verified and unverified offices may be selected.
- Sort verified offices first and unverified offices at the bottom.
- Label verification state in text, not color alone.
- A student-created office includes a name, address, business field, and available phone/email/website contact data.
- Teachers can review and verify offices.
- Selecting an office fixes it to the group. Group office replacement is not allowed after creation.
- Office verification does not automatically change a group's status.

## 8. Notifications

Notifications are event-specific. Do not send a group notification for every attendance or absence submission.

| Event                                              | Recipients               | Required behavior                                                                     |
| -------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------- |
| Signed letter attached; company approval requested | All group members        | State that the letter is ready and PKL request is awaiting the company's response.    |
| Acceptance proof uploaded; group becomes `accept`  | All group members        | State that the company approval proof was submitted and attendance is now available.  |
| Creator reports non-acceptance and deletes group   | All former group members | State that the company did not accept the group and that the group was deleted.       |
| Group changes to `ended`                           | All group members        | State that PKL has ended and records are now read-only.                               |
| Other status change, if any is introduced          | All affected members     | Include old/new state, actor, and next action without exposing private file contents. |

When browser notification permission or subscription is unavailable, an authenticated API response must expose enough state for the frontend to explain this. The frontend displays a persistent, actionable warning to enable notifications. The API must not claim push is enabled just because the user dismissed the warning. Group membership and workflow actions must still work without push permission.

## 9. Attendance

### Submission flow

1. Attendance is available only to a student in a group with status `accept`.
2. The student chooses photo or video evidence. Video is recommended.
3. The student presses the final “Ready to submit” action.
4. Only then does the frontend request/read GPS. Do not request GPS on initial page load.
5. Submit GPS coordinates and a media storage key. Do not submit a client timestamp or date.
6. The backend uses `APP_TIMEZONE="Asia/Jakarta"` to establish business date/time, checks eligibility and daily uniqueness, and stores the record.
7. A student can submit at most one attendance record per business date.

### Attendance media limits

| Media | Formats        | Maximum size |                       Maximum duration |
| ----- | -------------- | -----------: | -------------------------------------: |
| Photo | `.png`, `.jpg` |        10 MB |                                    N/A |
| Video | `.mp4` only    |        35 MB | 10 seconds; shorter videos are allowed |

Teachers can play videos in the monitoring UI and download them. Validate actual file content, size, and video duration, not only the extension or browser-provided MIME type. Attendance submissions do not notify the mentor or group.

## 10. Absence

Absence is a daily record with a reason type and reason text. Supporting evidence is optional. The client submits no GPS and no timestamp for absence.

```json
{
  "reason_type": "sick",
  "reason": "Doctor advised rest while recovering from an illness.",
  "file_key": "absences/example-note.pdf",
  "end_date": "2026-11-28"
}
```

- A student may submit at most one absence record per business date.
- Start date/time is generated by the backend and stored as `created_at`.
- `end_date` is omitted for a one-day absence.
- For a multi-day absence, `end_date` is the last covered business date.
- Reject a request if `end_date` is before the start date or more than 40 calendar days after the current business date.
- An absence covers the start business date through `end_date`, inclusive.
- Attendance cannot be submitted on a date covered by an absence.
- Student edits/deletes are allowed only within one hour of backend `created_at`. Teachers may correct/delete records at any time.
- Absence evidence accepts `.docx`, `.pdf`, `.png`, `.jpg` and is limited to 18 MB.
- Absence submission does not notify the group or mentor.

## 11. Ended groups and historical access

`ended` is a persistent group state, not deletion. The assigned mentor alone initiates the end action. Backend records the ending actor and server timestamp. Students retain read-only access to group details, office, members, generated letter, acceptance proof, attendance, and absence history. Mutations by students are blocked. The mentor cannot reopen the group to `accept`.

## 12. Teacher monitoring scope

Teachers need list/detail access to groups, attendance, absences, DOCX letter templates, settings, teacher records, and student records. All teachers can monitor and manage attendance/absence records. Any teacher may mentor a group before it reaches `accept`; assigned mentor identity is retained for the active PKL and ending operation. Teacher entry/exit as mentor must not mutate student membership.

## 13. API response conventions

Single-resource operations return `{ "data": resource }`. Lists return `{ "list": [], "id_next": null }`. Failures return `{ "error": { "status": number, "message": string } }`. Status and timestamps are backend-owned fields. Return explicit conflict responses for stale-state actions and validation errors for invalid files, dates, membership, or settings.

## 14. Storage policy

| Prefix               | Content                   | Retention                                                    |
| -------------------- | ------------------------- | ------------------------------------------------------------ |
| `template_letters/*` | Admin DOCX templates      | Retained; excluded from automatic cleanup                    |
| `request_letters/*`  | Generated signed letters  | Per-object cleanup after 60 days                             |
| `attendances/*`      | Student photos/videos     | Per-object cleanup after 240 days                            |
| `absences/*`         | Optional absence evidence | Per-object cleanup after 240 days                            |
| `acceptance/*`       | Company acceptance proof  | Retention period requires confirmation before implementation |

Cleanup is evaluated per object using its own upload time. Preserve templates. Audit each deletion with object key, decision time, and outcome; do not log document contents.

## 15. Product decisions still open

1. What retention period applies to company acceptance documents?
2. What are the maximum file size and format rules for company acceptance documents and generated PDFs?
3. Must a requesting-stage teacher dissolution include a reason, and is it notified to all members before deletion?
4. What exact API response fields describe browser permission versus push subscription state?
5. What is the supported list of `reason_type` values for absence, beyond the examples `sick` and `permission`?
6. Does an absence on the current date count as one calendar day when an `end_date` is omitted? This spec assumes yes.

## 16. Mandatory implementation contract

This section is binding for implementation agents. These requirements come from the product owner's explicit decisions. Do not replace them with conventional invitation, approval, rejection-status, or attendance-notification patterns.

| Requirement                 | Required implementation                                                               | Why this is required                                                                       | Acceptance condition                                            |
| --------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Status derives from actions | No generic status field; each domain action performs one allowed transition           | Prevents users from skipping business steps or creating impossible states                  | UI and request schemas contain no arbitrary group status setter |
| `requesting` initial state  | Create group with server-owned `requesting`                                           | Every group starts at the same predictable point                                           | New group always returns `requesting`                           |
| Letter send transition      | Successful teacher letter send attaches letter and changes `requesting` to `applying` | `applying` means students are awaiting company response                                    | Failed generation/send leaves group in `requesting`             |
| Company approval transition | Creator uploads proof; successful action changes `applying` to `accept`               | Teacher does not decide whether the company accepted the students                          | Proof upload response returns `accept`                          |
| Non-acceptance              | Creator confirms named action; delete group and release everyone                      | Rejected groups are not retained as active records                                         | No persistent `rejected` status remains                         |
| Ended PKL                   | Assigned mentor changes `accept` to terminal `ended`                                  | Preserve history while preventing further student changes                                  | Students can read, cannot mutate, and no transition back exists |
| Immediate membership        | Creator-added students become members immediately                                     | Product explicitly has no invitation acceptance step                                       | No pending invitation row/state/UI is required                  |
| Fixed office                | Office selected at group creation cannot change                                       | Request letter and company decision are tied to one destination                            | No office-edit action exists after creation                     |
| Settings required           | Missing/invalid `group.rules` blocks group creation                                   | Silent fallback could bypass teacher-defined capacity policy                               | API rejects; frontend explains settings need teacher repair     |
| Attendance evidence         | Photo 10 MB or MP4 35 MB/10 seconds; GPS after explicit ready action                  | Evidence and location are required while avoiding unnecessary location prompt on page load | Server enforces limits and client sends no timestamp            |
| Absence                     | Reason type/text; optional evidence up to 18 MB; optional end date <=40 days          | Absence is a reason record, not a location check-in                                        | No GPS field; backend supplies creation time                    |
| Notifications               | Group lifecycle, letter, acceptance proof, ended; no per-attendance/absence push      | Notification volume and meaning remain aligned with requested workflow                     | Tests assert event recipients and absence of excluded events    |

### 16.1 Required behavior by request outcome

For every mutation, document and implement four outcomes:

1. **Success:** state persisted, response contains canonical resulting data, and required notification event is durable.
2. **Validation failure:** no partial state or orphan membership/document reference; return actionable field error.
3. **Authorization failure:** no state change, no notification, no document access.
4. **Concurrency conflict:** one request wins; stale concurrent requests receive a conflict and do not duplicate side effects.

Never report success before the authoritative database mutation commits. External delivery may occur after commit through a retryable outbox.

### 16.2 Status language must remain unambiguous

- `requesting`: group created; teacher has not yet sent signed letter.
- `applying`: signed letter is attached/sent; students are waiting for company response. “Pending letters” is explanatory wording only, not a status code.
- `accept`: creator uploaded the company's acceptance proof; attendance is enabled.
- `ended`: assigned mentor ended PKL; record remains and student view is read-only.
- Company refusal: group deletion action, not a status.

Do not use “teacher approves acceptance” or “teacher rejects group” in UI, API docs, or test names. Those phrases contradict this contract.

### 16.3 Member and office invariants

- Creator counts toward the min/max total.
- Creator must review the entire member list before submit because additions take effect immediately.
- Other members cannot self-remove or self-leave.
- Creator may remove members only in `requesting`.
- Creator leaving `requesting` deletes the whole group.
- No member or office mutation is available in `applying`, `accept`, or `ended`.
- Unverified office is allowed, sorted last, and labelled. Verification does not block group creation.

### 16.4 Date and media boundary definitions

- Attendance business day comes from backend `APP_TIMEZONE`, never browser local time.
- “One per day” means one record per student and business date.
- GPS acquisition starts only after the student invokes the explicit final readiness action.
- Video duration is **at most** 10 seconds; a shorter clip is valid.
- Attendance photos accept PNG/JPG up to 10 MB. Attendance video accepts MP4 only up to 35 MB.
- Absence evidence accepts DOCX/PDF/PNG/JPG up to 18 MB and is optional.
- Absence end date is inclusive. It is omitted for a single-day absence. The maximum is 40 calendar days from the current business date, as specified by the product owner.

### 16.5 Implementation agent completion report

An implementation agent should report:

- Changed routes, validators, schemas/migrations, services, and frontend screens.
- Which lifecycle invariants are enforced in SQL/database constraints versus application validation.
- How uploads are checked for file type, size, duration, ownership, and access.
- How notifications are persisted, delivered, retried, and deduplicated.
- Tests executed and their results.
- Any product decision that remains unresolved. The agent must not silently invent a rule for unresolved acceptance-document retention, acceptance file limits, requesting-stage dissolution reason, notification response shape, or reason-type enum.

---

## 17. Aturan Wajib Validasi Backend & Development Workflow

> [!IMPORTANT]
> **PANDUAN WAJIB BAGI DEVELOPER & AGENT SEBELUM PUSH GIT / LANJUT TUGAS BERIKUTNYA:**
>
> Seluruh developer dan agen AI yang melanjutkan pengerjaan backend diwajibkan untuk mematuhi workflow berikut secara ketat sebelum melakukan commit/push ke Git repository atau berpindah ke modul berikutnya:
>
> 1. **Eksekusi Menggunakan Bun sebagai Runner Utama**:
>    - Gunakan runtime **Bun** sebagai tool eksekusi utama (`bun run ...`, `bun test`, `bun ./src/database/migrate.js`).
>    - Jika lingkungan host tidak memiliki binary bun, fallback sekunder menggunakan `npm` diperbolehkan, namun Bun tetap standar primer container dan build.
>
> 2. **Wajib Menjalankan Linting**:
>    - Perintah: `bun run lint` (atau `npm run lint`).
>    - **Syarat Kelulusan**: 0 error, 0 warning dari Biome. Tidak boleh ada unused imports, syntax issues, atau loose typings.
>
> 3. **Wajib Menjalankan Code Formatter**:
>    - Perintah: `bun run format` (atau `npm run format`).
>    - Memastikan seluruh codebase terformat rapi sesuai konfigurasi Biome.
>
> 4. **Wajib Menjalankan Pemeriksaan Biome Check**:
>    - Perintah: `bun run check` (atau `npm run check`).
>
> 5. **Pengujian Validasi Multi-Kasus (Multi-invalidation & Boundary Cases)**:
>    Setiap controller dan endpoint baru atau yang dimodifikasi wajib diuji mencakup kasus:
>    - **Role Matrix**: Uji akses sebagai `teacher` vs `student` vs `unauthenticated`.
>    - **Empty / Missing Fields**: Uji payload `{}` atau field-field wajib yang sengaja dikosongkan.
>    - **Partial / Bolong-bolong Fields**: Uji payload dengan sebagian field terisi dan sebagian hilang/null.
>    - **Format & Type Mismatch**: Uji tipe data salah (string di angka, angka di UUID, format email/url tidak valid).
>    - **Incorrect HTTP Methods**: Uji method yang tidak sesuai (misal: `GET` pada endpoint `POST`, `POST` pada endpoint `PATCH`) dan pastikan menghasilkan error standar.
>    - **Business Rule Invariants**: Uji transisi status (state machine), batas kapasitas kuota, rentang tanggal absensi maksimal 40 hari, dan izin edit/delete dalam masa 1 jam (grace period).
