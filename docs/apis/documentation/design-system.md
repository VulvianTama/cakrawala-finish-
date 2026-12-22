# Cakrawala UI Design System

This is the product UI specification for pages in `src/app/*`. It defines page purpose, layout, workflow states, content hierarchy, responsive behavior, and accessibility. For HeroUI component APIs and consistency checks, use [design-rules.md](design-rules.md). The application uses HeroUI React v3; local guides under `.heroui-docs/react` are authoritative.

## 1. Product and user context

Cakrawala supports vocational students completing PKL and teachers managing the process. Students primarily use the application to form a group, obtain and deliver a signed request letter, report company acceptance, and submit attendance or absence. Teachers monitor operational records, prepare letters, manage settings and data, and mentor groups.

Design every page around these questions:

1. Who is the current user and what role do they have?
2. What is the group's current state?
3. What action is permitted now?
4. What information or file is required before that action?
5. What happens after the action succeeds or fails?

Use familiar Indonesian product language for student-facing labels where the application language is Indonesian. Keep status codes and field names stable in code and API contracts.

## 2. Information architecture

### Student areas

- Overview: group membership and next action.
- Group: creator, members, fixed office, status, letter and acceptance documents.
- Attendance: daily record, evidence submission, and history.
- Absence: reason, optional evidence, date range, and history.
- Phase-gated areas: during pengajuan (`requesting`/`applying`) only Beranda (progress + member submission) is enabled; Grup/Absensi/Izin unlock after `accept`. Notifications are Web Push only — there is no notifications page or tab; enablement guidance appears in-context (see §7).

### Teacher areas

- Group monitoring: group list, group detail, letter preparation, evidence review, mentor assignment, and end-PKL action.
- Attendance monitoring: filters, records, evidence playback/download, correction and deletion.
- Absence monitoring: filters, reason/date range, optional evidence, correction and deletion.
- Office directory: office list, verification state, proposed office review.
- Letter templates: DOCX templates and availability state.
- Settings: group minimum/maximum and other system configuration.
- Teacher/student lists: searchable and paginated account administration.

## 3. Shared application shell

### Root layout

The root layout owns document language, title metadata, global CSS, font setup, shared providers, and global notifications. Keep page-specific fetching and role decisions out of the root layout unless they are needed by every route.

### Student shell

- Use a compact navigation pattern suited to phone use.
- Keep a visible route title and a clear way to navigate between overview, group, attendance, and absence.
- Show the current group status in the page content, not only in navigation.
- On small screens, place the primary action where it can be reached without horizontal scrolling.
- When a student has no group, make “Create group” and “Wait to be added” distinct choices.

### Teacher shell

- Use persistent navigation on wide screens and a compact menu on narrow screens.
- Keep the page title, active filters/context, and primary action together in a stable page header.
- Use a consistent list/detail pattern for groups, attendance, absence, offices, templates, students, and teachers.
- Make current mentor identity and group status visible in the group detail header.

## 4. Layout and spacing

- Use a 4 px base spacing rhythm. Common values are 4, 8, 12, 16, 24, 32, and 48 px.
- Keep labels close to their controls; separate form sections with larger spacing.
- Use a readable content width for forms and document review. Tables and monitoring views may use a wider content region.
- Align page titles, content columns, tables, and primary actions to the same page grid.
- Use one dominant primary action per view. Destructive actions must not visually compete with the primary workflow action.
- On desktop, use two columns only when the content benefits from simultaneous comparison, such as document preview beside metadata.
- On mobile, stack those columns and preserve action order.
- Keep scrolling within a table or document preview region when needed; avoid whole-page horizontal overflow.

## 5. Typography and content hierarchy

- Use the existing project font and type scale. Do not add a page-specific font without a product reason.
- Each page has one clear page heading. Sections use descending heading levels in semantic order.
- Status and decision text should be short and concrete. Use supporting text to explain next steps and requirements.
- Form descriptions explain why information is needed or how it will be used.
- Error text states what failed and how the user can recover.
- Avoid placing critical rules only in tooltips or transient toasts.
- Use consistent terms: group creator/admin, member, office, request letter, acceptance proof, attendance, absence, mentor.

## 6. Color and status language

Use HeroUI theme tokens from the existing theme. Do not invent per-page status colors or hard-code state colors in each component.

| State                           | Visual intent             | Required text                                                |
| ------------------------------- | ------------------------- | ------------------------------------------------------------ |
| `requesting`                    | Neutral/in progress       | Waiting for teacher to send the signed request letter        |
| `applying`                      | Informational/in progress | Letter sent; students are waiting for the company's response |
| `accept`                        | Success/active            | Company accepted; attendance is available                    |
| `ended`                         | Muted/closed              | PKL ended; student access is read-only                       |
| Unverified office               | Caution                   | Awaiting teacher verification                                |
| Missing notification permission | Attention                 | Enable notifications to receive group updates                |

Pair color with readable text and, where useful, an icon. Never communicate state by color alone. `rejected` is not a persistent group status: company non-acceptance deletes the group after creator confirmation.

## 7. Shared interaction patterns

### Forms

- Use a visible label for every input.
- Mark required and optional fields explicitly.
- Put constraints near the relevant field, especially member limits, file type, size, duration, and end-date limits.
- Preserve valid values after recoverable server errors.
- Disable duplicate submission while a request is pending and show a pending label or spinner with accessible status text.
- After success, show a confirmation and update the visible data from the server response.

### Dialogs

Use a dialog for teacher letter preparation and irreversible creator actions. Include a descriptive heading, short explanation, cancel action, primary action, pending state, validation feedback, and keyboard dismissal when safe.

The non-acceptance confirmation must state that the group will be deleted and all members released. The requesting-stage creator-leave confirmation must state the same consequence. Do not use a generic “Are you sure?” without naming the effect.

### Tables and lists

- Use semantic table headers for tabular data.
- Provide search, pagination, and filter context where available.
- Keep row actions consistently positioned and named.
- For mobile, provide a responsive row/card presentation or a labelled, bounded horizontal scroll area.
- Include a clear empty state and a way to create/import when the user has permission.

### Notifications

- The API supplies permission/subscription state; the frontend displays guidance based on that state.
- Show a persistent, actionable warning if the user has not enabled browser notifications.
- Explain that core workflows still function without push.
- Do not say “subscribed” until the subscription has been accepted and stored successfully.
- Show in-app confirmation for important actions even when push is enabled.

## 8. Student page specifications

### `/`

Purpose: route visitors to login or an authenticated area. Keep the primary route obvious. Do not show mock dashboard numbers or fabricated account information.

States: signed out, signed in student, signed in teacher, loading session, session error.

### `/login`

Purpose: authenticate with username and password.

Layout: narrow centered form; username before password; submit button; password visibility control if implemented; concise help/error region.

States: idle, invalid fields, submitting, invalid credentials, server/network error, success redirect. Preserve username on failure; never expose password in an error or log.

### `/student`

Purpose: student landing and next-action dashboard.

No-group state: explain that the student may create a group or wait for another creator to add them. Do not imply invitations need acceptance.

Grouped states: show group name, office, status, member count, and the one most relevant next action. `requesting` waits for a letter. `applying` directs students to download/deliver the letter and wait for the company. `accept` directs to attendance. `ended` offers read-only history.

### `/student/group`

Show group summary, creator, office and office verification label, member roster, current lifecycle state, letter, and acceptance document when present.

Creator controls in `requesting`: rename, add members, remove members, and delete/leave with confirmation. The office is immutable. Other members have no membership controls. Students cannot leave independently.

In `applying`: only creator can upload acceptance proof or report non-acceptance. Other members can download/view documents. In `accept`, all student group fields are read-only. In `ended`, all group and historical information is read-only.

### `/student/group/create`

Use a guided form with clear steps: group identity, member selection, office selection, review.

- Display configured min/max as a total that includes the creator.
- Show current selected count and remaining slots.
- Added students join immediately after successful creation. Before submit, show the complete selected roster for review.
- Do not offer member invitations or an acceptance-pending workflow.
- Sort verified offices first and unverified offices last. Text-label unverified offices.
- Allow a new office proposal using name, address, business field, and available contacts.
- Lock the selected office after creation; explain this before final submission.
- If `group.rules` is absent/invalid, block submit and explain that a teacher must fix settings. Do not show guessed min/max values.
- On create failure, retain the form and show field-level or page-level recovery guidance.

### `/student/attendance`

Show today's business date as supplied by the backend, today's record if submitted, recent history, and attendance/absence actions.

Attendance submit flow:

1. Select/record a photo or video.
2. Show media preview, format, size, and video duration.
3. Show the final “Ready to submit” action.
4. Request GPS only after that action. Explain why location is required.
5. Show GPS loading, permission-denied, unavailable, and success states.
6. Submit media key and coordinates. Do not ask for a timestamp.

Media rules: photo `.png/.jpg` up to 10 MB; video `.mp4` only up to 35 MB and 10 seconds. Recommend video. Show playback preview before submit. Once saved, teacher can play or download it.

Prevent repeat submit in the UI after today's attendance succeeds, but trust the backend as authority. Attendance is unavailable outside `accept` or when an absence covers that date.

### `/student/attendance/absence`

Fields: reason type, reason text, optional evidence, optional end date. No GPS or timestamp field.

- For one-day absence, omit end date.
- For multi-day absence, show the inclusive date range and 40-day maximum from today.
- Evidence accepts `.docx/.pdf/.png/.jpg`, maximum 18 MB.
- Explain one record per business day and the one-hour edit/delete window.
- Show whether today is already covered by an absence or attendance record.
- Validate end date after start/current business date and display overlap errors clearly.

## 9. Teacher page specifications

### Group monitoring and detail

Show groups with search/filter by status, office, creator, and mentor where supported. On detail, show the member roster, fixed office, generated letter, acceptance document, mentor, status timeline, and permitted actions.

Any teacher can mentor, send a signed letter, and perform state-permitted moderation before `accept`. The assigned mentor alone can end an accepted PKL. Do not display a status dropdown.

`requesting` letter dialog: select an available DOCX template, draw or upload PNG signature, preview, confirm send. Empty template list blocks send and links to settings for authorized users.

`applying`: teachers can monitor and view/download documents; they cannot accept/reject or change status. The creator handles acceptance upload/non-acceptance.

`accept`: teachers can monitor/correct attendance and absence records. Only assigned mentor sees “End PKL”. Confirmation explains students will become read-only and group will remain.

### Attendance monitoring

Filters: date/range, group, student, record type, status. Display server date/time, member, group, GPS coordinates/map link where available, media preview, and record metadata.

Video `.mp4` must be playable and downloadable by authorized teachers. Photos should have an accessible preview and download action. Any correction/delete requires clear confirmation and visible success/error feedback.

### Absence monitoring

Show reason type/text, server creation time, inclusive end date, evidence link/preview, student, group, and edit/delete actions. Teachers can correct/delete at any time. Do not render a missing optional document as an error.

### Templates and settings

Template list displays name, update time, and availability. Only `.docx` templates can be uploaded. Empty list explains that signed-letter sending is unavailable until a template is configured.

Settings form requires valid integer min/max, with `min <= max`. Initial configured values are 2 and 4 total students. Settings changes need a pending state, server validation, and success confirmation.

### Teacher and student lists

Use a consistent searchable, paginated list/detail pattern. Clearly label role and account status. Import/create/edit/delete controls should be permission-aware and have explicit confirmation where destructive.

## 10. Global state design

Every data-driven page defines:

- Loading state with stable layout dimensions.
- Empty state with a meaningful next action.
- Error state with retry when safe.
- Success state after mutation.
- Permission-denied state with a clear explanation.
- Pending state that prevents accidental duplicate actions.
- Stale-state/conflict state when the server says the record changed elsewhere.

Never replace a whole page with a spinner if the shell and useful context can remain visible. Reserve space for asynchronous content to prevent layout shifts.

## 11. Responsive behavior

- Support narrow mobile widths through wide desktop layouts.
- Reflow form columns and detail panels into one column on phones.
- Keep primary actions visible and reachable; avoid sticky footers that obscure form errors or content.
- Use bounded scroll containers for wide tables and document previews.
- Ensure dialogs fit the viewport and scroll internally when content is long.
- Keep touch targets comfortably usable and avoid hover-only actions.
- Verify long names, long office addresses, and validation messages wrap without overflow.

## 12. Accessibility and motion

- Use semantic landmarks, ordered headings, native form semantics, and table headers.
- Every input has a visible label, description as needed, and programmatically associated error text.
- Every icon-only action has an accessible name and tooltip where helpful.
- Keyboard users can reach, operate, and leave every control. Show a visible focus indicator.
- Dialogs manage focus and return focus to the trigger after closing.
- Meet WCAG AA contrast for text and controls. Do not rely on color alone.
- Respect reduced-motion preferences. Motion must not delay confirmation or hide a status change.
- Provide meaningful alternative text for informative images; decorative images use empty alt text.

## 13. Visual review checklist

- Does the page make current role, group state, and next action clear?
- Does each status show the correct action set?
- Is the office immutable after group creation in both display and interaction?
- Are immediate membership effects explained before creation?
- Are upload formats and exact limits visible before selection?
- Is GPS requested only after explicit readiness to submit attendance?
- Does `ended` remain readable but immutable for students?
- Are all async states present and visually consistent?
- Does the layout work at mobile, tablet, and desktop widths?
- Are focus, labels, errors, contrast, and reduced motion handled?

## 14. Binding page contracts and rationale

This document is a required product specification for every route under `src/app/*`. A page implementation must satisfy its route contract and the shared rules in `design-rules.md`. The rules below are not optional UX suggestions: they prevent the interface from promising actions the API must reject or from misrepresenting who owns a decision.

| Page or flow            | Required interface behavior                                                                                                                                                                                                                                                               | Why this is required                                                                                                                                                                       | Acceptance condition                                                                                                                      |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Student home            | Resolve the authenticated student's group and route by the server-provided state: group setup/`requesting`, company-response/`applying`, attendance/`accept`, or read-only history/`ended`.                                                                                               | The student returns to the active workflow, not a stale screen or a client-inferred state.                                                                                                 | Refreshing or opening a second device shows the same state and permitted actions as the API.                                              |
| Group creation          | Load `group.rules` before enabling submission. Display the configured minimum and maximum, count the creator, show selected members, and say that additions take effect immediately. If settings are absent or invalid, block submission and explain that a teacher must repair settings. | Silent defaults can violate school policy, and students must understand that selecting someone adds them immediately.                                                                      | Missing settings cannot produce an enabled submit action; both UI and API reject creation.                                                |
| Member selection        | Let only the creator add or remove members while `requesting`; provide no self-leave control to other students. Explain that the creator leaving in `requesting` deletes the group and releases its members.                                                                              | Membership changes affect the entire PKL application and do not have an invitation-acceptance phase.                                                                                       | A non-creator cannot find or invoke a leave/remove action; the creator sees a destructive confirmation before leaving.                    |
| Office selector/detail  | Show verified offices first; place unverified offices last and label them in text. Once selected and the group is created, render office as immutable in every group state.                                                                                                               | The company destination is part of the request letter and cannot drift after the group is formed. Unverified offices remain usable by explicit product decision.                           | Unverified offices remain selectable; no later edit control or API-backed UI affordance is shown.                                         |
| Teacher letter sending  | Make the teacher choose an existing `.docx` template, then choose/draw a signature or upload a `.png` signature. Show a review/preview step before sending. A successful send displays `applying` and company-response instructions.                                                      | The teacher prepares the request letter; the teacher does not decide whether the company accepts the group. Preview catches wrong office/member/template data before the external request. | No template or signature means no send; success is shown only after the API returns `applying`.                                           |
| `applying` group detail | Show generated letter and available downloads to all members. Only the creator sees acceptance-proof upload and the named non-acceptance action. Other members have read/download access only.                                                                                            | This state represents students waiting for the company, and only the creator owns the next student action.                                                                                 | No teacher accept/reject control; non-creators have no upload/delete/report controls.                                                     |
| Company outcome         | Uploading acceptance proof by the creator changes the visible state to `accept` after server confirmation. The non-acceptance action opens a confirmation that says the group and all memberships will be deleted.                                                                        | Acceptance is evidenced by the student's upload; refusal releases the students to make another group. A deleted group must not look like a retained rejected application.                  | No optimistic transition; cancel preserves the group; confirm removes it and the page navigates to the appropriate empty/new-group state. |
| Accepted group          | Show attendance and absence workflows. All teachers can monitor and manage those records. Only the assigned mentor sees the action to end PKL.                                                                                                                                            | Monitoring is broad, while ending the PKL belongs to the assigned mentor.                                                                                                                  | A non-mentor teacher cannot end; students cannot dissolve an accepted group.                                                              |
| Ended group             | Keep group, mentor, office, documents, attendance, and absences readable. Remove student mutation controls and explain that the group has ended.                                                                                                                                          | `ended` preserves the historical record while closing student activity.                                                                                                                    | Student routes are read-only after reload; there is no reopen or return-to-`accept` control.                                              |
| Attendance submission   | Show the exact evidence choices/limits and require media. Do not request GPS during page load. The student chooses an explicit final “Ready to submit” action; only then ask for location and submit media plus GPS.                                                                      | Location should be requested only at the moment it is needed, and a check-in needs both evidence and location.                                                                             | Denied/unavailable GPS leaves the form actionable with a clear explanation; the client never sends a timestamp.                           |
| Absence submission      | Require reason type and text; make evidence and `end_date` optional. Explain single-day versus multi-day selection and the 40-calendar-day maximum. Do not ask for GPS.                                                                                                                   | Absence is a reason record. Optional supporting evidence should not block an otherwise valid request.                                                                                      | One-day selection omits `end_date`; dates beyond 40 days are blocked and also rejected by the API.                                        |
| Notification settings   | Display subscription/permission status from the API. If push notifications are unavailable, show a persistent actionable warning with browser-specific enable instructions; keep core group flows usable.                                                                                 | The user needs to know that push is not active, while lack of permission must not strand the workflow.                                                                                     | Dismissing the warning does not change server permission state or claim that push is enabled.                                             |

### 14.1 Page state completeness

Each route that loads or mutates server data must specify and implement these states in the same visual hierarchy:

1. **Initial loading:** keep the page shell and section headings stable; use skeletons matching the content shape. Do not display a stale actionable control before permissions and state load.
2. **Empty:** explain why the list is empty and provide only an action the current actor may take. An empty student group list must not imply that a deleted/rejected group remains recoverable.
3. **Loaded:** display authoritative state, actor role where relevant, last-updated/created time where useful, and actions permitted by both role and state.
4. **Submitting:** disable only the affected mutation, show progress, prevent duplicate submits, and preserve entered values if the request fails.
5. **Validation error:** attach the API error to the relevant field or file and explain a concrete correction; preserve the file/form selection where browser security permits.
6. **Permission error:** remove or disable the invalid action and explain who can perform it. Never reveal a hidden file URL or protected details in the error state.
7. **Conflict/stale state:** explain that the group changed elsewhere, refresh its canonical state, and do not replay a destructive action automatically.
8. **Success:** show the server-returned state and resulting next step. A toast alone is insufficient for a transition that changes the whole page workflow.

### 14.2 Confirmation dialog content contract

Destructive confirmations must state the object affected, whether the change can be undone, and the membership/document/history effect. The requesting-stage creator-leave and company non-acceptance dialogs must say that the whole group is deleted and every member is released. The user must explicitly confirm; Escape, cancel, backdrop dismissal, or navigation must leave server data unchanged. Use the HeroUI v3 alert-dialog pattern documented in `design-rules.md`, with a clear cancel action and a destructive confirmation label that describes the consequence.

Do not use a generic “Are you sure?” as the only explanation. The product's specified non-acceptance action label remains “My friends in the group and I weren't accepted”; the dialog then explains deletion. Do not invent teacher approval or rejection dialogs.

### 14.3 Route-level completion record

For every implemented route under `src/app/*`, the implementation review must be able to answer:

- Which roles can reach it, and what resource scope is visible?
- Which server statuses are supported, and which actions are possible in each?
- What exact empty, loading, error, success, permission, and conflict states appear?
- What fields/files are submitted, which are server-generated, and which limits are visible before selection?
- How does the page behave on refresh, a stale session, lost connectivity, or a duplicate click?
- Which HeroUI v3 components are used, and which local documentation pages justify their anatomy and behavior?

If an answer is missing, the route contract is incomplete and implementation must not treat the omission as permission to invent a product rule. Escalate only the unresolved product decisions listed in `detailing-workflow.md`.

## 15. Implemented FigCraft specification (source of truth for `src/app`)

The screens in `Cakrawala-E-PKL-UI.figcraft` (every route in desktop + mobile, light + dark) are the visual implementation contract for `src/app/*`. Where earlier sections describe intent, this section records the exact agreed layout, shell behavior, and API each page consumes. Binding component rules are in `design-rules.md` §14.

### 15.1 Shells

**Desktop (1440×900 mock; implementation is fluid ≥1024px)**

- Admin sidebar (264px): logo + “Cakrawala / E-PKL · SMK”, sun/moon theme icon button at the top-right of the header, search pill with `Ctrl K`, sections **Platform** (Dashboard, Grup PKL, Absensi, Kantor, Siswa, Guru) and **Sistem** (Pengaturan), template info card, Pusat Bantuan, profile row pinned at the bottom. Active item is a filled pill.
- Student sidebar: same chrome with Menu (Beranda, Grupku, Absensi, Izin & Sakit). During pengajuan, Grupku/Absensi/Izin & Sakit render locked (dimmed + “Terkunci” pill, non-interactive) and the info card shows “Pengajuan PKL — 1 siswa = maks 1 grup”. After `accept`, all items unlock and the info card shows the student's group.
- Content column starts 32px after the sidebar; page header = title + subtitle left, primary/secondary actions right; cards stack on a 16px rhythm with bottom-anchored actions (see `design-rules.md` §14.4).

**Mobile (390×844 mock)**

- Top bar: logo mark, page title + “Cakrawala E-PKL” subtitle, and a **single** circular sun/moon theme button at the right. No avatar circle, no bell (no uploaded profile photos; notifications are Web Push only).
- Student: bottom tab bar is phase-dependent — one Beranda tab during pengajuan; Beranda/Grup/Absensi/Izin after acceptance.
- Admin: no tab bar. A floating circular **Menu** button at the bottom-left (with visible “Menu” label) opens the left drawer (scrim + 272px panel: logo, close ×, search, grouped nav with active state, template info card, profile row). Primary actions stay clear of the floating button's zone.

### 15.2 Page inventory → contents → API

| Route                         | Desktop + mobile contents                                                                                                                                                                                              | API consumed                                                                                                                                                                          |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                           | Splash redirect (“Memeriksa sesi…”)                                                                                                                                                                                    | `GET /auth/me` (session destination)                                                                                                                                                  |
| `/login`                      | Centered card: username, password, primary Masuk; theme button top-right                                                                                                                                               | `POST /auth/login`                                                                                                                                                                    |
| `/student` (pengajuan)        | Mode banner, progress stepper (current state highlighted + caption), anggota pengajuan with leader controls, locked office, next step; only Beranda enabled                                                            | `GET /auth/me` (`group_id`), `GET /groups/:id`, `PATCH /groups/:id` (creator, `requesting` only)                                                                                      |
| `/student` (PKL aktif)        | Hero next action, stat row (status/anggota/kehadiran), status timeline, attendance summary; full nav unlocked                                                                                                          | `GET /groups/:id`, `GET /attendances/today`, `GET /attendances?user_id=&limit=`                                                                                                       |
| `/student/group`              | Pengajuan phase: stepper, kelola anggota (Tambah/Keluar Grup), locked office, dokumen (surat menunggu/terbit), next step. Accept/ended: read-only members/office/documents                                             | `GET /groups/:id`, `PATCH /groups/:id`, `DELETE /groups/:id` (creator leave), `POST /groups/:id/documents/acceptance`, `POST /groups/:id/report-non-acceptance` (creator, `applying`) |
| `/student/group/create`       | Step chips (Identitas/Anggota/Kantor/Tinjauan), name, member picker with live count (termasuk leader), office list (verified first, unverified labelled), review, full-width Buat Grup; “1 siswa = maks 1 grup” banner | `GET /settings` (`group.rules`; blocked state when absent), `GET /students?search=` (eligible pickers), `GET /offices`, `POST /offices` (proposal), `POST /groups`                    |
| `/student/attendance`         | Today card (belum absen / terisi), media dropzone with limits, rules list (foto/video/GPS), primary “Siap Kirim — Ambil Lokasi”, history                                                                               | `GET /attendances/today`, `POST /storage/upload` (`folder=attendances`), `POST /attendances`                                                                                          |
| `/student/attendance/absence` | Reason type chips (Sakit/Izin), reason textarea with live counter (min. 30, amber below minimum), optional end date, optional evidence, submit; Izin Aktif + Riwayat cards                                             | `POST /storage/upload` (`folder=absences`, optional), `POST /attendances/absence`, `PATCH/DELETE /attendances/:id` (own, ≤1 hour)                                                     |
| `/admin`                      | 3 stat cards, attendance chart card (14 hari), status grup bars, absensi terbaru, kantor menunggu verifikasi                                                                                                           | `GET /dashboard/stats`, `GET /attendances?date=&status=present&limit=` (recent list)                                                                                                  |
| `/admin/groups`               | Search + status filter chips, groups table (leader, kantor, anggota, mentor, status pill), pagination                                                                                                                  | `GET /groups?search=&status=&limit=&id_next=`                                                                                                                                         |
| `/admin/groups/[id]`          | Stepper, anggota, kantor terkunci, dokumen, mentor (joined state), aksi guru (mentor-only Akhiri PKL)                                                                                                                  | `GET /groups/:id`, `POST /groups/:id/mentor`, `POST /groups/:id/end`, `DELETE /groups/:id` (dissolve, `requesting`)                                                                   |
| ↳ Dialog Kirim Surat          | Template select, signature canvas/upload PNG, preview, Batal/Kirim                                                                                                                                                     | `GET /settings` (`letter.template`), `POST /storage/upload` (`folder=signatures`, optional), `POST /groups/:id/letters/generate`                                                      |
| `/admin/attendances`          | Search + type chips + date filter, table (bukti, GPS, waktu server, Lihat/Hapus), pagination; filter bottom-sheet on mobile                                                                                            | `GET /attendances?search=&date=&status=&group_id=&user_id=`, `GET /storage/:key` (signed URL), `PATCH /attendances/:id` (teacher correction), `DELETE /attendances/:id`               |
| `/admin/offices`              | Search + filter chips, office cards (verified/unverified pills, grup count, Verifikasi button on unverified)                                                                                                           | `GET /offices?search=&is_verified=`, `POST /offices`, `PATCH /offices/:id/verify`, `POST /offices/batch`                                                                              |
| `/admin/students`             | Search, Tambah Siswa (popup), Impor CSV, table (NIS, kelas, grup, status akun), pagination                                                                                                                             | `GET /students?search=`, `POST /students`, `POST /students/batch`, `PATCH/DELETE /students/:id`                                                                                       |
| ↳ Popup Tambah Akun Siswa     | Modal: nama, NIS, kelas, kata sandi sementara; Batal/Tambah                                                                                                                                                            | `POST /students` (username defaults to NIS)                                                                                                                                           |
| `/admin/teachers`             | Same list pattern as students (peran, grup dibimbing, status)                                                                                                                                                          | `GET /teachers?search=`, `POST /teachers`, `POST /teachers/batch`, `PATCH/DELETE /teachers/:id`                                                                                       |
| `/admin/settings`             | Aturan Grup form (min/max + blocked-warning banner), Template Surat list + upload, Retensi S3, Notifikasi Web Push card; Simpan Pengaturan primary in header                                                           | `GET /settings`, `PUT /settings/group.rules`, `PUT /settings/letter.template`, `POST /storage/upload` (`folder=template_letters`)                                                     |
| Mobile admin drawer           | Left drawer over any admin page (demo frame on Dashboard)                                                                                                                                                              | — (navigation only)                                                                                                                                                                   |
| Toasts                        | Success confirmations (surat terkirim, pengaturan tersimpan, absen terkirim)                                                                                                                                           | — (feedback only; page state always re-renders from server responses)                                                                                                                 |

### 15.3 Cross-page rules recorded from the mockups

- **Theme:** light is the default; dark mirrors every layout. The sun/moon icon button (§14.1) is the only theme control; there is no switch and no avatar menu.
- **Locked means locked:** during pengajuan the student shell visually locks Grup/Absensi/Izin (dimmed + “Terkunci” + banner) instead of hiding them, and direct-route visits render the locked explanation rather than the feature.
- **One primary action per view**, bottom-anchored inside its card or in the page header (admin), never floating in empty card space; destructive actions use the alert-dialog pattern and never compete with the primary workflow action.
- **Attendance/absence have no push promises** anywhere in copy; lifecycle notifications (letter sent, acceptance uploaded, group ended/deleted) are the only push events, surfaced via `GET /notifications/capability` guidance rather than a notifications page.
