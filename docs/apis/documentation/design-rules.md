# Cakrawala UI Design Rules

These rules govern UI changes in `src/app/*`. They supplement [design-system.md](design-system.md), which defines product direction, route layouts, workflows, and visual hierarchy. The installed components are HeroUI React v3. Read the relevant local guide in `.heroui-docs/react` before using or changing a component.

## 1. Source of truth and component selection

1. Confirm the installed package version from `package.json` before using a component API.
2. Use `.heroui-docs/react` as the component API source. Do not rely on HeroUI v2 examples or memory.
3. Prefer a documented HeroUI component when it covers the interaction. Use native semantic HTML when that is clearer or the library has no appropriate component.
4. Read the component guide and relevant demo before adopting a non-trivial compound component or state pattern.
5. Do not invent props or mix API generations. Verify event names, controlled-state props, render props, and slot anatomy against local docs.
6. Keep component imports explicit and limited to what the page uses.
7. Use shared app wrappers only when they preserve HeroUI behavior, semantics, and accessible props.

## 2. HeroUI composition rules

- Prefer documented compound patterns for complex controls, such as Modal anatomy with Backdrop, Container, Dialog, Header, Body, and Footer.
- Preserve expected native element types when using `render` or polymorphic composition. Forward all supplied props and refs.
- Do not replace a HeroUI interaction with a styled `div` that lacks keyboard and accessibility behavior.
- Use documented Button variants and sizes. A link that navigates should be an anchor/Next Link styled as a link/button, not a button with navigation behavior hidden in text.
- Use documented form compositions such as TextField, Label, Input, Description, FieldError, TextArea, Select, and ComboBox.
- Use documented data-display components or semantic HTML with accessible headers for tables and lists.
- Confirm overlay focus behavior, dismissal behavior, placement, and scrolling in the local Modal/Popover/Sheet docs.

## 3. Styling and design tokens

- Use HeroUI semantic tokens and the project theme first.
- Put global HeroUI overrides in `src/app/globals.css`, scoped to documented BEM classes or stable application classes.
- Prefer component variants and shared classes to repeated arbitrary utility combinations.
- Do not apply multiple competing styling systems to the same component without a specific reason.
- Avoid selector coupling to undocumented internal DOM structure.
- Use CSS variables/tokens for repeated application values. Do not scatter raw color values across route files.
- Keep spacing, typography, radii, and elevation consistent with `design-system.md`.
- Color communicates hierarchy and state; it does not replace labels, icons, or explanatory text.

## 4. Page and component consistency

1. Reuse the correct role shell and page header.
2. Keep one page-level heading and a predictable section hierarchy.
3. Use a consistent primary action position and secondary-action treatment.
4. Reuse the same form field order: label, control, helper/description, error.
5. Use the same pending, disabled, invalid, success, and server-error patterns across routes.
6. Use the exact lifecycle vocabulary `requesting`, `applying`, `accept`, and `ended`.
7. Do not create a persistent `rejected` group chip. Non-acceptance deletes the group after creator confirmation.
8. Do not expose a generic group-status select. Domain actions cause status transitions.
9. Keep office verification labels and ordering consistent in group creation and group detail.
10. Show the group creator distinctly from other members. Explain immediate membership before group creation.

## 5. Interaction and state requirements

Every interactive view must have defined behavior for:

- Initial loading.
- Empty data.
- Request pending.
- Success.
- Validation failure.
- Permission failure.
- Network/server error.
- Conflict/stale data.
- Disabled or unavailable action.

Every button must perform a real action. Every link must have a valid destination. Do not use a clickable-looking element without behavior. Prevent duplicate submission while a mutation is pending and provide an accessible pending announcement.

After mutation success, reflect server-owned data in the UI. Do not optimistically display a status transition that the server has not confirmed. Toasts may confirm success but cannot be the only place where important status or error information appears.

## 6. Workflow-specific constraints

### Group creation

- `min_members` and `max_members` are loaded from `group.rules`.
- If the setting is absent/invalid, disable creation and explain that a teacher must repair it.
- Count the creator in the total.
- Added students join immediately. No invitation pending or acceptance UI exists.
- Office is selected once and fixed after group creation.
- Show verified offices before unverified offices. Label unverified entries in text.

### Group membership

- Only creator sees rename/add/remove controls, and only in `requesting`.
- Other members cannot leave themselves.
- If creator chooses to leave in `requesting`, explain that the entire group will be deleted and members released; confirm before calling the action.
- In `applying`, membership is locked. In `accept` and `ended`, membership is read-only.

### Teacher letter dialog

- Any teacher may initiate it while group is `requesting`.
- Only list valid DOCX templates.
- Signature options are drawn signature or uploaded PNG signed image.
- Provide a preview before send.
- Show missing-template, invalid-signature, render-failure, send-pending, send-success, and send-failure states.
- The confirmed send action causes `requesting` to become `applying`; do not expose a status input.

### Company response

- In `applying`, the creator alone can upload acceptance proof or confirm non-acceptance.
- Other students may view/download documents only.
- Acceptance document upload causes `accept` on success. Do not show a teacher approval step.
- Non-acceptance action label is “My friends in the group and I weren't accepted”. Its confirmation explains group deletion and member release.
- In `accept`, only the assigned mentor sees “End PKL”. Confirm that ending preserves history and makes the student view read-only.
- `ended` is terminal. Do not show reopen or edit actions.

### Attendance

- Require photo/video and GPS.
- Do not request GPS during initial page load. Request it after the student explicitly confirms readiness to submit.
- Photo formats: `.png`, `.jpg`, maximum 10 MB.
- Video format: `.mp4` only, maximum 35 MB and 10 seconds. Video is recommended.
- Show preview and media constraints before final submit.
- Backend provides date/time; never ask the user for or display an editable timestamp.
- Do not send mentor/group notifications for each attendance submission.

### Absence

- Fields: reason type and reason text; optional evidence; optional `end_date`.
- Do not request GPS for absence.
- Evidence formats `.docx`, `.pdf`, `.png`, `.jpg`, maximum 18 MB.
- One record per business date. `end_date` omitted for a one-day absence; maximum 40 calendar days from current business date.
- Explain the one-hour student edit/delete window.
- Do not send mentor/group notifications for each absence submission.

### Notifications

- API permission/subscription state drives the UI. Permission and subscription are distinct concepts; do not label permission alone as “subscribed”.
- If disabled/unsubscribed, show a persistent actionable warning with browser enablement guidance.
- Browser permission prompt should follow an explicit user gesture.
- Core group workflow remains usable without push.
- Notify members for letter attachment/company-approval request, acceptance-document upload, group lifecycle changes, and `ended`.

## 7. Upload and media controls

- Display accepted extensions, maximum size, and duration before file selection.
- Validate client-side for quick feedback and show server validation as authoritative.
- Do not trust extension alone; explain unsupported/corrupt file errors.
- Preserve a selected file if a recoverable submission error occurs.
- Show upload progress if upload takes noticeable time and allow safe cancellation where supported.
- Preview images with dimensions reserved. Video preview has playback controls and does not autoplay with sound.
- Provide accessible file remove/replace controls.

## 8. Destructive operations

- Use danger styling for group deletion, attendance/absence deletion, and other irreversible operations.
- Confirmation text names the target and consequence.
- For group deletion, explain whether members will be released and whether documents/history remain.
- Prevent double-clicking confirmation while the operation is pending.
- On success, navigate to the correct next state and announce the result.
- On failure, retain relevant context and offer retry only when safe.

## 9. Accessibility requirements

- Use visible focus styles and logical keyboard order.
- Use headings and landmarks semantically.
- Associate form labels, descriptions, and errors programmatically.
- Keep error messages specific and announce dynamic errors to assistive technology.
- Give icon-only controls accessible names; tooltips supplement names but do not replace them.
- Ensure dialog focus is contained and restored after close.
- Use readable status labels; never rely on color alone.
- Meet WCAG AA contrast for text and controls.
- Respect reduced-motion preferences and avoid long, non-dismissible motion.
- Give informative images useful alt text. Treat decorative images as decorative.

## 10. Responsive quality bar

- Test narrow phone, tablet, and wide desktop dimensions.
- No page-level horizontal overflow.
- Tables use a responsive pattern or bounded labelled scrolling region.
- Dialogs fit the viewport and keep action buttons reachable.
- Long names, office details, filenames, dates, and validation text wrap safely.
- Touch users can operate all actions without hover.
- Sticky navigation/action bars must not cover focused fields, errors, or content.

## 11. Review checklist for every UI change

### Product behavior

- Does this route follow its page specification in `design-system.md`?
- Are the current role and group state handled correctly?
- Are actions restricted to the right actor and status?
- Are status changes shown only after server confirmation?
- Are empty/loading/error/success/pending/permission states present?

### HeroUI

- Was the correct local v3 guide read?
- Are component anatomy, props, variants, and state handling documented for this version?
- Are props/ref forwarded when composing custom elements?
- Are custom styles scoped and based on supported classes/tokens?

### Accessibility and responsive behavior

- Can all actions be completed with keyboard?
- Are labels, names, focus, errors, and dialog behavior accessible?
- Does the page reflow without overflow?
- Are media controls and status meanings accessible?

### Workflow checks

- Are immediate group membership and creator-only controls clear?
- Are fixed office and office verification ordering clear?
- Are exact upload formats/limits visible?
- Is GPS requested only after attendance submit confirmation?
- Are `ended` group views read-only for students?
- Does the UI avoid attendance/absence push claims that the product does not send?

## 12. Mandatory implementation gates

Every UI change must pass these gates before it is considered complete. They turn the product decisions into observable interface constraints. A component that looks consistent but exposes an invalid action still fails this specification.

### Gate A: authoritative role and state

- Render actions from the authenticated role, current group state, and server response. Do not infer permission from a route name, a hidden button, or client-owned group data.
- Students never receive a generic status editor. `requesting` is created by group creation, `applying` by the teacher sending the signed letter, `accept` by creator proof upload, and terminal `ended` by the assigned mentor.
- On mutation success, render the canonical state returned by the API. On `409`/state conflict, refetch and explain the state change; do not retry automatically.
- Reason: client UI state may be stale or tampered with, and a visible action communicates that the product permits it.
- Pass when a reload, conflict, role change, and direct-route visit all show only currently permitted controls.

### Gate B: group setup and membership

- The creation screen must fetch and display valid `group.rules`. Missing or invalid settings block the whole creation form and name the teacher-owned fix. Do not offer 2/4 as an invisible fallback; those are the initial setting values, not a runtime substitute.
- Count the creator in the displayed total and min/max. Show a live count and block both below-minimum and over-maximum submits before sending; backend validation remains authoritative.
- Tell students that selected members are added immediately. Do not build invitation, pending, accept-invite, or member-self-leave controls.
- Only the creator can rename, add, or remove members while `requesting`. The creator's own leave action in `requesting` must use a destructive confirmation because it deletes the entire group and releases everyone. After creation, office is fixed.
- Reason: the group is the unit of the application and the creator owns its membership. Hidden effects or fictitious invitation states mislead students.
- Pass when another member cannot leave or alter the group, creator leave clearly communicates full deletion, and no UI offers office replacement.

### Gate C: office selection

- Keep verified offices above unverified offices in every selectable office list. Mark unverified entries with visible text such as “Awaiting verification”; icon/color alone is insufficient.
- Do not disable unverified offices. The product allows their use before verification.
- After group creation, show the office as fixed text in all detail/edit surfaces and remove the office selector from later workflows.
- Reason: verification is a review label, not eligibility; the company destination must stay consistent with the generated letter.
- Pass when sorting and labels are clear at mobile widths and no later edit affordance exists.

### Gate D: letters and company decision

- Teacher sending UI requires a `.docx` template, a signature drawn/selected or uploaded as `.png`, a preview/review, and explicit send. Missing template/signature blocks sending and points to settings.
- Successful send displays `applying`, described as waiting for the company response. “Pending letters” may be explanatory text only; never make it a state value or a second tab state.
- In `applying`, only the creator can upload company acceptance proof or use the exact non-acceptance action. Other students can view/download documents only. Teachers do not approve or reject the company's decision.
- Acceptance proof upload moves the UI to `accept` only after server success. Non-acceptance requires a confirmation explaining deletion of the group and release of all members; on success, remove the group from active views.
- Reason: the teacher sends the letter, while the company decides; the student who created the group reports that outcome.
- Pass when no teacher decision control, persistent `rejected` chip, or pre-success optimistic `accept` state exists.

### Gate E: accepted and ended group

- In `accept`, all teachers may monitor group details and manage attendance/absence records. Only the assigned mentor sees the end-PKL control. Students cannot dissolve the group.
- In `ended`, preserve a historical detail surface for students and teachers. Students may read members, office, documents, attendance, and absence records but cannot mutate them. The mentor has no reopen control.
- Reason: broad monitoring is requested, but group closure authority belongs to the current assigned mentor; ending preserves history.
- Pass when a non-mentor teacher cannot end a group, student mutation actions are absent in `ended`, and no path transitions `ended` to `accept`.

### Gate F: attendance and absence forms

- Attendance accepts `.png`/`.jpg` up to 10 MB or `.mp4` up to 35 MB and at most 10 seconds. Show the 10-second maximum before recording/selection and recommend video without making video mandatory.
- Do not call geolocation on mount, route entry, or form focus. After the student chooses the final readiness action, request GPS, then submit GPS and the evidence reference. Do not expose client time/date fields.
- Absence requires reason type and text; evidence is optional `.docx`/`.pdf`/`.png`/`.jpg` up to 18 MB. `end_date` is optional, omitted for one day, and inclusive for a multi-day absence, with a maximum of 40 calendar days from today's backend business date. No GPS control belongs on this form.
- Reason: location permission should be contextual, attendance needs evidence, and absence is justified by its reason rather than location.
- Pass when all boundary values are displayed, client-side checks give early feedback, and the form still explains that the server validates the same limits.

### Gate G: notifications

- Read permission/subscription state from the API and show a persistent actionable warning when notifications are unavailable. Give steps to enable browser notifications; do not claim the user is subscribed after they dismiss the warning.
- Keep group/letter lifecycle notifications distinct from attendance and absence. Do not display copy promising that attendance/absence submissions notify the mentor or group.
- Reason: the API is required to inform the frontend of notification capability, while the owner explicitly excluded attendance/absence notifications.
- Pass when browser permission denied, unsupported, unsubscribed, and subscribed states have clear UI, and dismissing the warning changes no subscription state.

### Gate H: component and accessibility review

- Use HeroUI React v3 components and local docs as the API source. Before composing a component, read its actual `.heroui-docs/react` guide; confirm current anatomy, slots, state props, keyboard behavior, and supported variants.
- Use `AlertDialog` for irreversible actions, `Modal`/`Drawer` for the appropriate task context, `Form`/field components for validation, `Toast` for brief feedback, and `Table`/`Pagination` patterns for data lists only when their local guides support the chosen pattern. Do not invent v2 component names or prop APIs.
- Compose components through documented slots and supported props. Keep domain-specific wrappers thin and consistent; forward refs and props when the guide requires them.
- Every action has a text label or accessible name, focus remains visible, errors are associated with fields, dialogs restore focus, and status is not communicated by color alone.
- Reason: the installed HeroUI v3 API has breaking differences; correct semantics and accessibility must survive custom composition.
- Pass when implementation review can cite the local guide for each nontrivial component and keyboard-only operation can complete/cancel the flow.

### Gate I: responsive and asynchronous behavior

- Check narrow mobile, tablet, and desktop. Keep primary actions reachable, dialogs within viewport, long values wrapped, and tables usable without page-level horizontal overflow.
- For async list/form interactions, include loading, empty, error, permission-denied, submitting, success, and stale/conflict states. Preserve user input on recoverable errors and prevent duplicate submissions.
- Reason: the workflows include large uploads, geolocation, role-specific actions, and records that may change in another session.
- Pass when no state silently removes the only recovery path or suggests that an uncommitted action succeeded.

## 13. No-silent-deviation rule

When a design decision seems underspecified, preserve the explicit behavior above and look for an answer in `detailing-workflow.md` and the API request docs. Do not introduce a new status, approval step, invitation step, self-leave path, office-change flow, attendance notification, or client timestamp to make a screen easier to build. For the remaining unresolved decisions, mark the affected control as pending specification and ask the product owner; do not encode an arbitrary limit or retention policy as though it had been agreed.

## 14. FigCraft-proven patterns (binding)

These patterns were implemented and visually reviewed in the `Cakrawala-E-PKL-UI.figcraft` mockups (desktop + mobile, light + dark for every route). New screens must reuse them instead of inventing alternatives.

### 14.1 Theme toggle: sun/moon icon button, never a switch

- The theme control is a circular **icon button** showing a sun (in dark mode) or moon (in light mode) glyph — never a switch/slider control. Accessible name: “Ganti tema” / “Switch theme”; tooltip optional.
- Placement: desktop sidebar header (right side, aligned with the logo row); mobile top bar (right side) as the **only** circular button there. Do not render avatar circles or a notification bell on mobile top bars: this product uploads no profile photos, switching accounts is not a top-bar action, and notifications arrive only via Web Push (there is no notification tab/page — see Gate G).
- Light is the default theme. Dark frames mirror the same layout with the dark token set. The toggle reflects the current mode (sun shown while dark is active, moon while light is active) and persists the user's choice.

### 14.2 Phase-locked student navigation

- While the student's group is `requesting` or `applying`, the student shell exposes **only Beranda**. Grup, Absensi, and Izin & Sakit remain visible but locked: dimmed, non-interactive, each with a small “Terkunci” pill and the mode banner text explaining they unlock after acceptance.
- The pengajuan Beranda contains only: submission progress (stepper), member submission/management (creator controls in `requesting`), fixed office, and the single next step. It must not show attendance shortcuts, attendance history, or absence actions.
- At `accept`, the full navigation unlocks: Beranda (members, office, mentor, documents, attendance summary), Absensi, Izin & Sakit. At `ended`, the same areas remain but read-only.
- State the invariant “1 siswa = maks 1 grup (membuat 1 atau bergabung 1)” on the pengajuan home, the sidebar info card, and the group-create screen. A student never sees create-and-join both as available when a group already exists.
- Mobile mirrors this: a single Beranda tab during pengajuan; four tabs (Beranda, Grup, Absensi, Izin) after acceptance.

### 14.3 Admin mobile navigation: floating Menu button + left drawer

- Admin has too many destinations for a bottom tab bar. On mobile, use a floating circular **Menu** button anchored to the **bottom-left** (56dp, grid icon, visible “Menu” label under it) that opens a left navigation drawer.
- The drawer pattern: dimmed scrim over the page, panel (≈272px) with logo, close “×”, search field, grouped nav (Platform/System) with the active item highlighted, an info card, and the profile row pinned at the bottom. Selecting an item closes the drawer and navigates.
- The floating button must never overlap a primary action: place full-width actions above its zone, or right-align them clear of the button. Verify every admin mobile page (especially Pengaturan/Grup/Detail Grup) for this collision.
- Desktop keeps the persistent 264px sidebar; the drawer is a mobile/tablet pattern only.

### 14.4 Bottom-anchored actions: no floating buttons

- Buttons inside cards are anchored to the card's bottom padding (consistent 20–24px), grouped with their explanatory/hint text directly above (8–12px). A button must never float alone in dead space, and hint text must never collide with the next field label (minimum 8px between hint baseline and the following label).
- Card height is content + padding; sibling cards in a row share the same bottom edge. If a card would end with large empty space, either add the missing contextual content (metadata, secondary record) or shrink the card — do not leave a button stranded mid-card.
- Form field rhythm: label → control → helper → error, with the helper always closer to its own control than to the next label.

### 14.5 Component gallery patterns

Reuse these proven compositions before inventing new ones:

| Pattern                   | Used for                                                                                           | Anatomy requirements                                                                                                                       |
| ------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `Modal` (centered dialog) | Create student/teacher account; teacher sends request letter (template select, signature, preview) | Scrim, 18px-radius panel, title + subtitle, close ×, labelled fields, Cancel (secondary) + one primary action at bottom-right              |
| `AlertDialog` (confirm)   | Creator leaves/deletes group, company non-acceptance, end PKL, delete record                       | Danger icon, title naming the object, consequence text (group deleted, members released, history kept/removed), explicit destructive label |
| `Drawer` (left)           | Admin mobile navigation (§14.3)                                                                    | Scrim + panel + close; full nav list with active state; profile pinned bottom                                                              |
| `Sheet` (bottom)          | Mobile filters (attendance monitoring)                                                             | Drag handle, title + close, labelled fields/chips, primary “apply” full-width, secondary reset                                             |
| `Toast`                   | Mutation confirmations (letter sent, settings saved, record submitted)                             | Status icon, title, one-line consequence/next step, dismiss ×; never the only carrier of a page-level state change                         |

### 14.6 Visual tokens (from the approved mockups)

- Light (default): page `#F5F5F4`, panels `#FFFFFF`, inputs `#F4F4F5`, borders `#E4E4E7`, primary text `#18181B`, secondary `#3F3F46`, muted `#71717A`; primary buttons dark (`#18181B` bg, light text).
- Dark: page `#0B0B0D`, sidebar `#101012`, panels `#141416`, inputs `#1A1A1D`, borders `#26262B`, primary text `#F5F5F4`, secondary `#D4D4D8`, muted `#A1A1AA`; primary buttons light (`#FAFAF9` bg, dark text).
- Status pills (always paired with text): requesting amber, applying blue, accept green, ended gray; verified office green, awaiting-verification amber; destructive red.
- Radii: cards 16, inputs/buttons 10, pills fully rounded, app frames 24 (desktop) / 28 (mobile) in mockups. Type: Inter; page title 24/700, card title 15/600, body 13, small 12, caption 11 (implementation uses the HeroUI type scale, not per-page sizes).
- Implementation must map these values to HeroUI theme tokens / shared CSS variables (see §3) — do not scatter raw hex values across route files.
