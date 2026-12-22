# Cakrawala Backend Rules

This is the backend implementation standard for Cakrawala. It covers Hono routing, Zod validation, Drizzle/PostgreSQL access, domain transactions, files, notifications, time, errors, and operational quality. The product lifecycle is specified in [detailing-workflow.md](detailing-workflow.md).

## 1. Runtime and architecture

- API routes live in the Hono application mounted under `/api` from `src/app/api/*`.
- Hono owns routing and middleware composition. Keep route declarations readable and delegate domain behavior to controllers or services in `src/apis/*`.
- Zod schemas define request contracts and are integrated through `@hono/zod-validator`.
- Drizzle ORM is the typed query layer over PostgreSQL. ORM usage does not remove the obligation to reason about SQL shape, indexes, locks, and query count.
- Keep schema, validator, controller/service, and route responsibilities distinct. Avoid one large route handler containing authorization, multi-query orchestration, file operations, and notification delivery.
- Keep domain terms consistent across code and docs: creator, member, mentor, office, request letter, acceptance proof, attendance, absence.

## 2. Route and middleware rules

1. Mount routes under the existing Hono `/api` base path.
2. Apply authentication middleware to every non-public endpoint.
3. Apply role middleware at route boundaries for clearly role-specific endpoints.
4. Enforce resource ownership and state-dependent permissions in the domain operation as well. Authentication alone is not authorization.
5. Keep route functions focused on path/method, middleware, validation, and controller dispatch.
6. Use consistent HTTP methods: GET for reads, POST for domain actions/creation, PATCH for partial updates, DELETE for deletion.
7. Model state transitions as explicit domain actions. Do not accept a generic status field from client forms.
8. Return 404 for absent resources, 403 for authenticated but unauthorized users, 409 for stale/invalid state transitions, and 422 or 400 for invalid input according to the shared API policy.
9. Do not leak whether another user's private resource exists when policy requires indistinguishable denial.
10. Verify actor identity from trusted auth context; never trust client-supplied `user_id`, role, creator, mentor, or timestamp.

## 3. Zod validation

- Keep domain request schemas under `src/apis/validators`.
- Validate params, query, and JSON/multipart bodies before controller/service execution.
- Validate UUIDs, enum values, string lengths, dates, numeric ranges, file keys, and maximum array sizes.
- Reject unknown or contradictory fields when practical, especially client-supplied status and timestamps.
- Prefer reusable schemas for IDs, pagination, coordinates, and file references.
- Return field-oriented validation errors where the frontend can map them to controls.
- Keep Zod validation and database invariants complementary: validation provides useful feedback, while database constraints protect correctness under concurrency.

## 4. Query efficiency and SQL-first rules

### Avoid check-then-act requests

Do not implement patterns such as:

1. Query “does this group exist?”
2. Return to application code.
3. Query “is this user the creator?”
4. Return to application code.
5. Update the group.

When the checks are predicates of the mutation, combine them into one SQL statement. For example, update only where group ID, current status, creator ID, and expected office/member conditions match, then use `RETURNING` to identify success.

### Query guidelines

- Push filtering, sorting, aggregation, pagination, and existence checks to PostgreSQL.
- Select only columns required by the current operation.
- Avoid N+1 queries. Use joins or Drizzle relational queries with deliberate projection.
- Use cursor pagination backed by indexed order columns for large collections.
- Use `EXISTS` for eligibility/existence predicates rather than loading rows just to test presence.
- Use `INSERT ... SELECT` or equivalent Drizzle SQL for conditional inserts where it simplifies race-free logic.
- Avoid loading all records into Node.js to filter or paginate.
- Inspect generated SQL for complex queries and high-traffic paths.
- Use parameterized Drizzle expressions for all user-controlled input. No interpolated raw SQL.
- Add indexes to support actual filters, joins, ordering, and uniqueness constraints.
- Keep migrations aligned with Drizzle schema declarations; do not assume schema changes are deployed because code compiles.

### Atomicity and locks

- Use a transaction when a domain action changes multiple related rows or must emit a durable event atomically.
- Keep the transaction short. Do not make S3, Web Push, email, PDF conversion, or other network calls while holding database locks.
- Use conditional mutations and unique constraints to prevent concurrent duplicate attendance, duplicate membership, double transition, or double deletion.
- Use explicit row locking only when conditional SQL and constraints do not express the invariant safely.
- Handle serialization/unique conflicts as domain outcomes, not generic 500 errors.

## 5. Domain entities and invariants

### Group and membership

- A group creator is the group admin and is a member counted in group size.
- Added members become members immediately. There is no invitation acceptance or pending-membership state.
- Only the creator may rename the group, add members, or remove members, and only while status is `requesting`.
- Members cannot leave by themselves.
- If the creator leaves while status is `requesting`, delete the group and release every member atomically.
- The selected office is fixed at group creation and cannot be updated afterward.
- A student may not be attached to multiple active groups. Enforce this with database predicates/constraints and transactional membership changes.
- All member changes validate configured total minimum/maximum including creator.

### Required `group.rules`

- `group.rules` must contain valid integer `min_members` and `max_members`.
- Initial teacher-configured values are min 2 and max 4 students total, including creator.
- If setting row/fields are missing, non-integer, non-positive, or `min_members > max_members`, group creation must fail with a configuration error.
- Do not silently fall back to 2/4 at request time. Those are initial configuration values, not a substitute for missing settings.
- Return effective limits in the settings/read API so frontend can explain the same rule.
- Validate member changes against the same authoritative setting and transaction snapshot.

### Office

- A group may select verified or unverified offices.
- Include verification state in office list responses. Frontend orders verified first and unverified last.
- A student-created office is available for group selection before teacher verification.
- Teacher verification changes directory trust state, not the group's status.
- Do not permit office replacement after group creation.

## 6. Lifecycle actions and SQL transitions

Status is domain state. The only valid product states are `requesting`, `applying`, `accept`, and `ended`. Company non-acceptance deletes the group; it is not stored as a `rejected` group status.

### Create group

- Insert group as `requesting` server-side.
- In one transaction, validate settings, creator, selected students' eligibility, total member count, office existence, then insert group and membership links.
- Use a unique/conditional constraint so a student cannot join another active group concurrently.
- Write the creator role/admin relationship and initial activity/event record atomically if the schema supports it.

### Send signed request letter

- Any teacher can perform this action while status is `requesting`.
- Require a configured DOCX template, signature input, group, fixed office, and member data.
- Generate and store the document outside the DB transaction when external conversion/storage is needed. Then atomically attach the document reference and conditionally transition `requesting` to `applying`.
- If the group state changed before commit, do not leave an orphaned “sent” state. Reconcile/delete the generated object safely or record it for cleanup.
- A missing template blocks the action and returns an actionable configuration error.

### Upload acceptance proof

- Only the creator can upload the company's acceptance document while the group is `applying`.
- Store/validate the document, then atomically attach its key and transition `applying` to `accept`.
- No teacher approval or status endpoint is involved.
- Emit notification events for all members as part of the same durable transaction/outbox.
- Other members and teachers can view/download according to authorization, but cannot submit this proof.

### Report non-acceptance

- Only the creator can invoke the action while status is `applying`.
- The frontend must require explicit confirmation; backend authorization/state validation remains mandatory.
- Persist notification recipient/event data and optional audit event before deleting group/membership rows.
- Delete the group and release all members atomically. Never leave a `rejected` group as an active row.
- Retry-safe behavior must not emit duplicate notifications or delete a newly recreated group with a reused identifier.

### End PKL

- Only the assigned mentor can transition `accept` to `ended`.
- Use a conditional update requiring current state `accept` and mentor identity.
- Persist ended timestamp and actor.
- Preserve group, mentor, membership, documents, and attendance/absence history.
- `ended` is terminal. No API action may reopen it to `accept`.
- Students may read historical data but cannot mutate group/attendance/absence data except according to any explicitly retained correction policy; the product currently specifies student read-only for the ended group.

### State transition table

| Action                          | From         | Actor           | To/effect                    | Notifications                      |
| ------------------------------- | ------------ | --------------- | ---------------------------- | ---------------------------------- |
| Create group                    | None         | Student creator | `requesting`                 | Group creation event if configured |
| Send signed request letter      | `requesting` | Any teacher     | `applying`                   | All group members                  |
| Upload company acceptance proof | `applying`   | Creator         | `accept`                     | All group members                  |
| Confirm company non-acceptance  | `applying`   | Creator         | Delete group and memberships | All former members                 |
| Creator leaves                  | `requesting` | Creator         | Delete group and memberships | All members                        |
| Teacher dissolves               | `requesting` | Any teacher     | Delete group and memberships | All members                        |
| End PKL                         | `accept`     | Assigned mentor | `ended`                      | All group members                  |

## 7. Notifications and outbox

### Events required by product

- Signed request letter attached/sent; students should request company approval.
- Acceptance proof uploaded; group becomes `accept`.
- Creator confirms non-acceptance and group is deleted.
- Group is ended by its assigned mentor.
- Do not send group/mentor notifications for each attendance or absence submission.

### Delivery architecture

- Persist a durable notification event/outbox row in the same transaction as the domain change.
- Deliver Web Push asynchronously after commit.
- Keep recipient IDs and event payload sufficient for delivery even if the group row is deleted.
- Use idempotency keys/event IDs to prevent duplicate pushes during retries.
- Record attempt count, next retry, delivery result, and terminal failure without secrets.
- Push failure must not roll back a successfully committed group transition or attendance/absence record.
- Do not hold a transaction open while calling a push provider.

### Permission and subscription

- Expose authenticated API state that distinguishes browser permission from backend push subscription.
- Include enough information for frontend instructions, but do not claim the browser permission can be changed by the server.
- Frontend prompts for browser permission only after user interaction.
- User can continue core workflows without push permission.
- Do not treat a dismissed warning as an active subscription.

## 8. Attendance rules

- Only students belonging to `accept` groups may submit attendance.
- Require GPS latitude/longitude and one evidence file.
- Frontend obtains GPS only after the user presses the final ready-to-submit action.
- Client does not submit timestamp or authoritative calendar date.
- Backend sets `APP_TIMEZONE="Asia/Jakarta"` and uses that zone for business date/time calculations.
- Attendance can be submitted once per student per business date.
- Photos: `.png` or `.jpg`, maximum 10 MB.
- Videos: `.mp4` only, maximum 35 MB and 10 seconds. Shorter clips are allowed. Recommend video.
- Validate actual content signature/MIME, size, and duration. Do not trust filename extension or client MIME alone.
- Teachers can play and download authorized attendance videos.
- Attendance cannot overlap a covered absence date.
- Attendance creation does not notify mentor/group.

## 9. Absence rules

- Only students in `accept` groups may submit absence.
- Required fields are reason type and reason text. Evidence and `end_date` are optional.
- No GPS or client timestamp is required for absence.
- Backend `created_at` supplies start date/time.
- One absence record per student per business date.
- Without `end_date`, absence covers the start business date only.
- With `end_date`, the interval is inclusive. Reject an end date earlier than start or more than 40 calendar days after current business date.
- Evidence formats: `.docx`, `.pdf`, `.png`, `.jpg`; maximum 18 MB.
- Prevent attendance on any covered date; enforce overlaps under concurrency.
- Student can edit/delete own absence only within one hour of server-created time. Teacher can edit/delete for administration at any time.
- Absence create/update/delete does not send a group/mentor notification.

## 10. File and object storage rules

- Restrict uploaded file keys to approved prefixes and associate them with the authenticated user/group before accepting references.
- Validate extension, detected file type, maximum size, and any duration constraints on the server.
- Templates in settings must be `.docx`.
- Uploaded teacher signature image must be `.png`; drawn signatures must be safely encoded and bounded.
- Generated request letters are stored under `request_letters/*`.
- Attendance evidence uses `attendances/*`; absence evidence uses `absences/*`; company acceptance evidence uses its documented acceptance prefix.
- Do not allow a user to attach another user's arbitrary S3 key.
- Use presigned upload/download if the system's storage flow supports it; keep object credentials server-side.
- Avoid holding DB transactions during upload, conversion, or download streaming.
- Retention: generated request letters >60 days; attendance and absence assets >240 days; template letters excluded from cleanup. Acceptance-proof retention remains a product decision and must not be guessed.
- Cleanup operates per object, records key/date/outcome, and is idempotent.

## 11. Time and date handling

- Set `APP_TIMEZONE="Asia/Jakarta"` in backend runtime configuration.
- Validate that configured timezone is a supported IANA identifier at process startup.
- Store timestamps in UTC where practical; derive business date using `APP_TIMEZONE`.
- Do not use client clock for record date, attendance window, one-hour absence edit window, or group ending time.
- Make one-record-per-day constraints use the business date, not a server's accidental local timezone.
- Use inclusive end-date semantics for absence and test daylight/timezone boundaries where applicable.
- Return ISO timestamps with timezone information and an explicit business date field if the frontend needs it.

## 12. Error and response contract

Success:

- Resource/mutation: `{ "data": ... }`.
- List: `{ "list": [...], "id_next": ... }`.

Error:

```json
{
  "error": {
    "status": 409,
    "message": "The group state changed before this action could be completed."
  }
}
```

- Keep error messages actionable and free of stack traces, SQL, secrets, and internal storage paths.
- Use one stable shape across validators, middleware, controllers, and services.
- Map Zod errors to clear field messages.
- Distinguish configuration failure (missing `group.rules`), validation failure, unauthorized action, not found, file rejection, and state conflict.
- Do not return 200 for a failed domain action.

## 13. Logging and privacy

- Include request/correlation ID, route, actor ID, operation name, outcome, and duration where useful.
- Never log bearer tokens, passwords, full signature data, document content, or unnecessary student PII.
- Avoid logging full S3 keys if they contain user-identifying information; redact where appropriate.
- Log state transition actor/from/to for durable audit where required.
- Keep audit records separate from active group rows when the group is deleted.

## 14. Testing requirements for backend agents

Tests should cover at least:

### Authorization

- Non-authenticated access to protected routes.
- Student versus teacher role restrictions.
- Creator-only membership/name changes and acceptance upload.
- Other member cannot leave or upload proof.
- Assigned mentor only can end `accept` group.
- Ended group is immutable and readable by students.

### Group lifecycle

- Creation always starts as `requesting`.
- Missing/invalid `group.rules` rejects group creation.
- Min/max count includes creator.
- Immediate member insertion and duplicate active membership protection.
- Office immutable after create; unverified office is allowed.
- Teacher letter send causes `requesting` to `applying`.
- Creator acceptance-proof upload causes `applying` to `accept`.
- Non-acceptance confirmation deletes group and releases members.
- Creator leave in `requesting` deletes group and releases members.
- Teacher dissolve is permitted only in `requesting`.
- Mentor ends `accept` to `ended`, and no reverse transition exists.
- Concurrent duplicate transitions result in one success and one conflict.

### Attendance and absence

- Attendance requires GPS and media; GPS is not required for absence.
- Duplicate same-business-date attendance/absence is rejected.
- Photo size/type, video size/type/duration, absence evidence size/type checks.
- Attendance blocked during absence range.
- `end_date` boundaries at 40 days and beyond.
- One-hour student absence edit/delete boundary uses backend time.
- Backend `APP_TIMEZONE` affects business date correctly.

### Notifications and storage

- Correct recipient set for each specified group event.
- No push event for attendance/absence submission.
- Outbox event commits with state transition and retries idempotently.
- Group deletion notifications retain former member recipients.
- Storage key ownership/prefix checks.
- Retention does not delete templates and evaluates object age independently.

## 15. Performance and code review checklist

- Does each request avoid redundant existence/ownership preflight queries?
- Can checks be expressed as predicates in the same SQL mutation?
- Are only needed columns selected?
- Are list filters/order/cursors backed by useful indexes?
- Are multi-row writes protected by one transaction?
- Are external calls outside DB transactions?
- Are unique constraints used for concurrency-critical invariants?
- Is any loop causing N+1 queries?
- Are large file operations streamed or handled without buffering unbounded content?
- Are errors and logs free of secrets and private file contents?
- Does code preserve the documented status transitions and actor permissions?

## 16. Binding product invariants, rationale, and proof of implementation

These requirements are mandatory for backend agents. They come from explicit product decisions and constrain schema design, route behavior, API documentation, and transaction boundaries. A frontend restriction alone does not satisfy a backend invariant. Every rule below must be enforced by the API, and concurrency-sensitive rules must also be protected by database constraints or conditional SQL.

### 16.1 Group creation and membership

| Invariant             | Required backend behavior                                                                                                                                                                                                     | Why                                                                                                                                                 | Proof required in review                                                                                    |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Settings availability | Read the persisted `group.rules` row/configuration as part of the creation command. Reject if missing, malformed, non-integer, less than 1, or `min_members > max_members`. Never silently replace missing settings with 2/4. | 2 and 4 are the initial configured minimum/maximum; they are not permission to bypass a teacher's missing configuration.                            | API error identifies configuration failure; no group/member rows were inserted.                             |
| Capacity              | Count the creator in `min_members`/`max_members`; validate selected distinct eligible students and total capacity in the creation transaction.                                                                                | The user confirmed group size is total membership, not invitee count.                                                                               | Boundary cases min-1, min, max, max+1; concurrent create/join cannot exceed policy.                         |
| Immediate insertion   | Insert selected students as active members in the create transaction. Do not create invite-pending rows or invitation acceptance routes.                                                                                      | The user specified that selected students enter the group immediately without extra confirmation.                                                   | Read-after-create returns the full membership list; no pending-invitation state exists.                     |
| Single active group   | Enforce one active PKL group per student for statuses that reserve a student. Put the condition in database/transaction logic, not a separate “is student already grouped?” request.                                          | Separate check-then-insert calls race under concurrent requests and can reserve a student twice.                                                    | Concurrent conflicting creations yield one success and one conflict; SQL/constraint path is documented.     |
| Creator ownership     | Only the creator can rename, add/remove members while `requesting`, upload acceptance proof, or report non-acceptance while `applying`. Other members cannot self-leave.                                                      | Creator ownership is an explicit product permission, not a UI convention.                                                                           | Route authorization uses authenticated actor and conditional SQL; tests cover each actor/state combination. |
| Creator departure     | If the creator leaves while `requesting`, interpret this as deleting the group and releasing every member. Once `applying` or `accept`, creator departure is rejected.                                                        | The group application has no valid owner after its creator leaves; after letter sending, the workflow cannot safely abandon it.                     | One atomic operation; no orphan memberships; post-state has no active group for released students.          |
| Fixed office          | Validate office existence in the creation mutation and persist its ID. Do not expose or accept an office update after creation. Unverified offices are valid.                                                                 | The chosen company is the destination of the request letter; verification ordering is a UI concern and verification is not a creation prerequisite. | Create accepts unverified office; no group office mutation route or update branch exists.                   |

### 16.2 Lifecycle is action-driven, never client-set

The only group states are `requesting`, `applying`, `accept`, and `ended`. Do not accept a generic `status` field on student or teacher request schemas. Each transition has its own domain action with an actor, source-state predicate, durable effects, and notification policy:

| Domain action                 | Preconditions enforced by mutation                                                                                                               | Result and durable effects                                                                                      | Rejected design                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Create group                  | Authenticated student is eligible; settings valid; all selected members eligible and available; office exists; count in range                    | Insert `requesting` group and all memberships together                                                          | Client supplies initial status; follow-up membership requests that can leave a partial group |
| Send request letter           | Authorized teacher; state is `requesting`; selected template is `.docx`; signature is valid `.png` or drawn signature; generated letter is ready | Attach generated letter, transition to `applying`, enqueue group lifecycle notification                         | Generic teacher status update; teacher sets `accept`/`rejected`                              |
| Upload acceptance proof       | Authenticated creator; state is `applying`; uploaded file passes confirmed acceptance-document policy                                            | Attach evidence, transition to `accept`, enqueue group lifecycle notification                                   | Teacher review/approval step after upload                                                    |
| Report company non-acceptance | Authenticated creator; state is `applying`; explicit confirmation intent; group identity/version matches                                         | Capture former recipients/audit event as required, delete group and memberships atomically, release students    | Persisting a `rejected` active group state                                                   |
| End PKL                       | Authenticated assigned mentor; state is `accept`; explicit domain action                                                                         | Set terminal `ended` and server ending actor/time, retain group and all history, enqueue lifecycle notification | Teacher-wide ending permission; any student delete; reopen `ended`                           |

For every transition, perform authorization and expected source-state checks within the SQL mutation/transaction boundary. If a concurrent request already moved the group, return a conflict and do not repeat document attachment, deletion, audit, or notification effects. Status is changed by the domain action; never by a request field that merely names the destination status.

### 16.3 SQL-first query and transaction requirements

- Combine actor ownership, expected state, and record identity in conditional updates/deletes. For example: update the group where `id = ? AND creator_id = ? AND status = 'applying'`, then use `RETURNING` to determine whether the actor/state preconditions matched.
- For creation, use one transaction that locks or otherwise safely reads the settings version, checks eligibility/active memberships in SQL, inserts the group, inserts members, and returns the canonical result. Enforce uniqueness at the database level where possible.
- Do not make a client perform “does group exist?”, “is this student available?”, or “does this member belong?” preflight API calls. These conditions belong in the command query so state cannot change between check and mutation.
- Use `INSERT ... SELECT`, conditional `INSERT`, `ON CONFLICT`, unique indexes, or transaction locks where they express the invariant safely. Drizzle is the query builder/ORM; use parameterized SQL for a query shape the ORM cannot express efficiently, and document why.
- For a group deletion, capture the member IDs required for event delivery/audit inside the transaction before deleting membership links; persist deletion event/recipient snapshot and delete the group in the same transaction. Do not attempt an external push while the transaction is open.
- For attendance/absence daily uniqueness, enforce a unique key over student identity and backend-derived business date. To prevent overlap between an absence range and attendance, perform overlap validation and write atomically, or use a database exclusion/locking strategy appropriate to the schema.
- Never hold a transaction open while generating a DOCX, uploading/downloading a large object, probing video duration, or calling a push provider. Validate/stage external objects first, then commit references/state atomically; compensate/delete staged objects on a failed commit.

**Why:** check-then-act requests produce avoidable network round trips and race windows. Conditional SQL makes the data mutation itself prove eligibility and ownership. Transactions keep group and member rows consistent under failure.

**Review proof:** include the relevant SQL/Drizzle query shape, constraints/indexes, transaction boundaries, and the expected conflict result. A claim that “the UI already checks it” is not acceptable proof.

### 16.4 Attendance and absence contract

#### Attendance

- Permit attendance only for a student in an `accept` group and only when no same-business-day attendance or overlapping active absence exists.
- Require GPS latitude/longitude and exactly one approved media item. The client submits GPS and media reference only; backend derives `created_at` and business date. Reject client-supplied attendance date/time fields rather than silently trusting or using them.
- Backend runtime must set `APP_TIMEZONE="Asia/Jakarta"`. Use the configured IANA timezone for business-day boundaries and daily uniqueness; do not rely on server OS timezone or browser locale.
- Photos: `.png`/`.jpg`, maximum 10 MB. Video: `.mp4` only, maximum 35 MB, duration at most 10 seconds. Durations under 10 seconds are valid. Video is recommended but not mandatory.
- Verify file signature/content, decoded media type, measured byte size, and actual video duration server-side. Extension, request MIME, and frontend checks are convenience checks only.
- Store GPS values with valid coordinate ranges and an explicit documented precision policy. Do not log coordinates or expose them to unrelated groups/users.
- No attendance submission, correction, or deletion push notification is emitted to the group/mentor. Teachers can list, play, and download permitted attendance evidence.

#### Absence

- Require `reason_type` and non-empty `reason` text. The exact allowed `reason_type` enum remains a product decision; validate against a configured/approved enum once defined, and do not silently invent enum values.
- Accept optional evidence only as `.docx`, `.pdf`, `.png`, or `.jpg`, maximum 18 MB. It is not required to submit a reason.
- Accept optional `end_date` only for a multi-day absence. `created_at` is the server-established start/creation date; do not accept a client-provided start date. If omitted, absence covers one business day. When present, `end_date` is inclusive and cannot be more than 40 calendar days from the current business date. Reject a range whose end exceeds that boundary.
- Use backend `APP_TIMEZONE` for the start/business date, 40-day boundary, one-per-day policy, and the one-hour student edit/delete window. Teachers may edit/delete records at any time as specified; students may edit/delete only within one hour from server `created_at`.
- Prevent overlapping absences for the same student unless a later product decision explicitly defines a different rule. Prevent attendance on every day covered by an absence.
- No GPS is collected for absence. Absence create/update/delete does not notify group members or mentors.

**Why:** backend time and database uniqueness prevent forged timestamps and duplicate submissions. Optional supporting files avoid making documentation a barrier. Explicit file inspection prevents spoofed MIME/extensions and storage of oversized or overlong media.

### 16.5 File policy and unresolved acceptance-proof policy

- Template uploads/settings accept `.docx` only. Signature image uploads accept `.png` only. The generated signed letter is a separate artifact with a stable group/template/version reference.
- Attendance photo/video and absence evidence follow the exact limits in §16.4. Validate both staged uploads and any later attachment reference for ownership, purpose, and group access.
- Serve media through authorization-checked download/playback endpoints or short-lived scoped URLs. Teachers with monitoring access can play/download attendance video; students access only their own group evidence according to state. Guessing an object key must not grant access.
- Prevent path traversal, arbitrary bucket keys, cross-user file attachment, and content-type spoofing. Quarantine/reject failed validation and remove staged orphan objects after failed DB commit.
- Company acceptance proof has no confirmed file size, format, or retention policy yet. Until the owner specifies those, do not invent a permanent maximum, allow arbitrary types without validation, or automatically expire the proof. Record this unresolved contract in implementation reporting and keep it isolated in configuration so it can be completed without rewriting lifecycle semantics.

### 16.6 Notifications and frontend capability information

- Emit only the specified group lifecycle events: signed request letter attached/sent (`requesting`→`applying`), creator acceptance proof uploaded (`applying`→`accept`), confirmed non-acceptance/group deletion, and mentor ending PKL (`accept`→`ended`). Do not emit attendance/absence events.
- Persist notification event and recipient snapshot/outbox record in the same DB transaction as its lifecycle mutation. Deliver asynchronously with retry and idempotency; a provider failure must not roll back a successful group transition or lose the event.
- Since deletion removes memberships, persist former recipient IDs before deleting their rows. Keep recipient resolution stable even if a student creates another group immediately afterward.
- The authenticated API must expose whether notification permission/subscription is unsupported, denied, not subscribed, or subscribed, plus enough capability/instruction data for the frontend. Do not report browser permission as subscribed push delivery; those are distinct conditions.
- If notification delivery is disabled, domain operations still succeed. The frontend warning is informational/actionable and cannot alter group authorization.
- Exact response schema for notification capability is still open. Keep the endpoint contract explicit and versionable; do not make UI guess from a missing field.

### 16.7 Error mapping and side-effect guarantees

Every command must have these outcomes:

1. **Success:** database state is committed, response contains canonical resulting state/IDs, and required outbox event is durable.
2. **Validation failure:** field/actionable error; no partial group/member rows, no stale attachment reference, and no notification.
3. **Authorization failure:** no state change, no notification, and no data/file leakage. Use a consistent not-found policy where resource existence itself is sensitive.
4. **State conflict:** stale expected status or concurrent write returns conflict; do not replay the action or produce duplicate side effects.
5. **External delivery failure:** committed state remains successful; durable event is retried and operationally observable without exposing private file content in logs.

Map the absent/invalid settings case distinctly from ordinary field validation so frontend can instruct a teacher to repair settings. Do not return success with an empty list when the API could not load required configuration.

### 16.8 Bruno collection and API documentation contract

- Every implemented route and domain action must have a Bruno request with method, path, auth, required headers, body/query shape, expected status, response notes, and relevant environment variables.
- Document side effects and state preconditions in request descriptions. Make clear that there is no generic status patch; letter send, acceptance-proof upload, non-acceptance delete, and end-PKL are distinct actions.
- Include examples for settings missing, member boundary, duplicate daily attendance/absence, invalid file/duration, missing GPS, unauthorized actor, and stale state. Use safe example values and environment variables for secrets.
- Keep docs aligned with route schemas and generated response shapes. When API behavior changes, update its Bruno request in the same change; never leave a request claiming a teacher approves company acceptance.

### 16.9 Backend implementation completion gate

Before handing implementation to review, report:

- Routes/actions changed and which request schemas reject client-owned status, timestamps, roles, or ownership fields.
- Schema/migration/index/constraint changes and the invariant each one protects.
- Transaction/conditional-SQL approach for membership, daily uniqueness, status transitions, group deletion, and outbox creation.
- Upload validation details: allowed actual content, byte limits, duration probe, storage ownership, download authorization, and orphan cleanup.
- `APP_TIMEZONE` configuration and how business-date boundaries are calculated.
- Notification event/recipient/retry behavior and the frontend capability response contract.
- Bruno requests updated and remaining product decisions from `detailing-workflow.md`.
- Verification performed and results. Do not claim an unrun check passed; do not silently change a product rule to make implementation easier.

If implementation conflicts with one of these decisions, stop that behavior from shipping and report the exact conflict. Do not ship a convenient substitute such as a `rejected` state, teacher acceptance approval, generic status update endpoint, missing-settings fallback, attendance notifications, or group recreation that retains the non-accepted group.

## 17. UI-driven API contracts (FigCraft implementation alignment)

These contracts were added so the implemented UI (see the `Cakrawala-E-PKL-UI.figcraft` mockups and `design-system.md` §15) can be built without inventing behavior client-side. Every route below has a Bruno request in `docs-api/`.

### 17.1 Single account creation

- `POST /students` and `POST /teachers` (teacher only, `CreateStudentSchema`/`CreateTeacherSchema`) create one account for the admin popup dialogs. Batch CSV import remains available for bulk data.
- Body: `password` (min 6, argon2-hashed server-side), `full_name` (required), optional `class_name` (students), optional `nis_nip`, optional `username`. When `username` is omitted, `nis_nip` is used as the username; when both are absent the request fails validation.
- Duplicate username returns `409`. Response is the public user projection (no password hash) with role and `group_id: null`.

### 17.2 Teacher dashboard statistics

- `GET /dashboard/stats` (teacher only) returns, in the standard `{ "data": ... }` envelope: `business_date` (in `APP_TIMEZONE`), `groups_by_status` (`requesting`/`applying`/`accept`/`ended`), `total_groups`, `active_groups` (= `accept` count), `requesting_groups`, `total_students`, `students_in_accept_groups`, `present_today`, `expected_today` (= students in accepted groups), `unverified_offices`, and `attendances_last_14_days` (zero-filled daily series with `present`/`sick`/`permission`/`total`).
- List endpoints remain cursor-paginated (`list` + `id_next`); the frontend must not derive dashboard totals by fetching unbounded lists.

### 17.3 Letter template resolution

- `letter.template` settings content may carry `file_key` referencing a `.docx` object under `template_letters/`. PUT validation requires that prefix and extension and verifies the object exists.
- On `POST /groups/:id/letters/generate`, when `file_key` is configured the DOCX is loaded from storage, rendered with `populateDocxTemplate` (school, group, office, leader, teacher, dated member list), and the result is stored under `request_letters/` and attached as the group transitions `requesting` -> `applying`.
- When no `file_key` is configured, the existing built-in PDF layout is generated (backwards compatible). The settings row must still exist; a missing row remains a configuration error that blocks sending.
- `signature_data` remains a base64 PNG payload (`canvas` drawn signature or `qr_code`/uploaded PNG signature). The client never sends a status field.

### 17.4 Media validation at attach time (`src/lib/media.js`)

Domain actions re-validate referenced objects in storage before attaching them; a client-supplied key alone is never sufficient:

- Attendance media: prefix `attendances/`; photo `.png/.jpg/.jpeg` <= 10 MB, or `.mp4` <= 35 MB with server-probed duration <= 10 seconds (mvhd atom). Shorter videos are valid.
- Absence evidence: prefix `absences/`; `.docx/.pdf/.png/.jpg/.jpeg` <= 18 MB.
- Acceptance proof: prefix `acceptance/`; `.pdf/.png/.jpg/.jpeg/.docx` <= 18 MB. This is an **interim** envelope aligned with absence evidence until the owner confirms the acceptance-proof policy in §16.5; keep it isolated in `validateAcceptanceFile` so it can be tightened without touching lifecycle code.
- Validation uses S3 head metadata (existence + byte size), never the submitted filename/MIME alone.

### 17.5 Storage authorization and upload policy

- Upload (`POST /storage/upload`): `folder` must be one of `attendances`, `absences`, `acceptance`, `template_letters`, `request_letters`, `signatures` (default `attendances` for students, `template_letters` for teachers). Hard cap 35 MB at upload. Per-folder extension rules: `template_letters/` accepts `.docx` only, `signatures/` accepts `.png` only.
- `GET /storage` (list) and `DELETE /storage/:key` are teacher-only.
- `GET /storage/:key` (signed URL): teachers may access any object; students may only access `attendances/`, `absences/`, `acceptance/`, and `request_letters/` prefixes. Other student access returns 403.
- Prefer domain endpoints for record deletion so database rows stay consistent; raw storage deletion is administrative cleanup only.

### 17.6 Absence reason minimum and teacher correction

- Absence reason text must be at least 30 characters on submit (`SubmitAbsenceSchema` + controller) and on any absence edit by student or teacher. Teacher correction notes on `present` records are exempt from the 30-character rule.
- `PATCH /attendances/:id` accepts students (own absence records only, within 1 hour of backend `created_at`, absence status only) and teachers (any record at any time: absence fields, or replacement evidence/correction note for present records). Evidence keys are re-validated per §17.4 according to the record's current status.
- Students cannot delete `present` records (400; ask a teacher). Teacher deletion of any record remains allowed.

### 17.7 Settings strictness

- `GET /settings` no longer invents a `group.rules` default. A missing `group.rules` key means "not configured": group creation fails closed (`CONFIGURATION_ERROR`) until a teacher saves valid rules, and the UI shows the blocked state. (`letter.template` retains a display-only default used by the built-in layout fallback.)
- `PUT /settings/:type` validates `group.rules` (integer `min_members`/`max_members` >= 1, `min <= max`) and `letter.template.file_key` (`.docx` under `template_letters/`, object must exist) at write time instead of failing later at group creation.

### 17.8 Search expansion

- `GET /groups?search=` matches group name, leader name/username, mentor name/username, and office name (bounded id subqueries, then a single `OR` filter on the groups query).
- `GET /attendances?search=` matches student full name, username, or NIS/NIP (bounded id subquery combined with the existing `date`/`status`/`user_id`/`group_id` filters). Empty match set returns an empty list, not a 500.

### 17.9 Documentation sync

- Bruno requests exist for every implemented route, including `POST /students`, `POST /teachers`, `GET /dashboard/stats`, `POST /groups/:id/end`, `POST /groups/:id/report-non-acceptance`, `GET /attendances/today`, `GET /notifications/capability`, and all `/storage/*` routes. The stale generic status-verification request was removed: there is no status-setting endpoint.
- When a route, schema, or validation rule changes, update its Bruno request in the same change.
