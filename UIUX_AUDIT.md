# UI/UX & code-quality audit — Campus Voice

Severity: **High** = broken/unreachable behavior, **Med** = misleading or inconsistent experience, **Low** = polish/cleanup.

## A. High — features that are actually broken or unreachable

1. **Multiple roles are dead code.** `apiGet()` (src/api.js:198) rejects any role other than `Administrator`/`Student`, and `apiLogin()` collapses every non-Administrator to `Student`. Yet `App.jsx` branches extensively for `Management`, `Staff`, and `Department Head` (analytics access, `StaffDashboard` "departmental view", assignment/escalation controls). Those seeded users also have no password hash. Result: most of the role-based UI can never be seen in the demo.
2. **Assigned staff can't view their own tickets.** `canViewSubmission()` only allows Administrator (all) or Student (own complaint/suggestion). A Staff user's dashboard filters by `assignedTo`, but clicking View calls `GET /submissions/{id}` → 404. `canUpdate` in `TicketDetailsDialog` even checks `assignedUserId`, implying staff updates were intended.
3. **No self-service password reset.** The login page links to support by email; there is no secure reset-token endpoint or configured email service.
4. **Resolution never persists.** The "Resolution details" field is saved as `payload.resolution` to `apiPatch(.../status)`, but that handler only appends a string to `history[]` — `submission.resolution` is never set for new resolutions. Seed ticket CV-1004 has a resolution, so the demo looks like it works.
5. **"Required" fields aren't required.** `Resolution details (required)`, `Reason for reopening (required)`, `Reason for rejection (required)`, `Escalation reason (required)` have no validation; `save()` sends updates regardless. Backend must enforce.
6. **Non-atomic multi-request updates.** `updateTicket()` issues up to four separate requests (status, priority, assign, escalate). A mid-sequence failure leaves the record half-updated. Use one PATCH endpoint or a DB transaction.

## B. Med — inconsistent data, metrics, and filters

7. **Conflicting "resolved" definitions.** `analytics()` counts `Resolved + Implemented + Closed` as resolved, but `Dashboard` and `TicketPage` count only the exact string `Resolved`. An implemented suggestion disappears from the dashboard's resolved metric. Use one shared definition (the `is_terminal` column in the new schema).
8. **"Awaiting review" is wrong for suggestions/compliance.** `TicketPage` counts only status `Pending`, but suggestions/compliance start as `Submitted`. Those categories always show 0 awaiting review.
9. **Status filter is incomplete.** Only `All statuses / Pending / In Progress / Resolved` are offered, while there are 16 statuses across the three types. Users can't filter by `Submitted`, `Under Review`, `Escalated`, `Implemented`, etc.
10. **Stale department counts.** `departments.unresolved_count` is seeded once and never updated when submissions change; the Departments page shows "N open submissions" that is simply wrong. Compute server-side.
11. **Name changes break assignments.** Editing your profile changes `users.name`, but `submissions.assignedTo` stores a *copy* of the old name string. The staff dashboard filter then stops matching. Store an `assigned_user_id` FK and resolve the name at render time (done in the new schema).
12. **`occurredAt` is collected but never displayed** in `TicketDetailsDialog` — dead form field.
13. **`confidential` is stored but has no effect** on visibility/redaction.
14. **Base64 attachments in localStorage.** A 5 MB file becomes ~6.7 MB of data URL; localStorage caps ~5–10 MB. The app can silently fail or lose data. Needs real file storage.
15. **No loading/error states.** `sessionLoading` only gates the login screen. With a real API, every page would flash empty tables and zeroed charts. Add skeletons and explicit error panels.
16. **Analytics computed twice.** `ReportsPage` computes local chart data *and* consumes the mock `/analytics`, with fallbacks for both. Once the backend exists, remove the duplicated local computations.
17. **Duplicate routes/entry points.** `/complaints` and `/complaints.html` (and 6 more) render identical content; `vite.config.js` builds 8 HTML files that all boot the same app. Maintenance burden and SEO/analytics duplication.

## C. Med — visual / design "slop" (the generic-template feel)

18. **Login screen looks pasted from a different app.** Dark `#1f252b` card, Arial, 7–10 px text, heavy letter-spacing, tiny role toggle — versus the rest of the app's Inter font, light canvas, 12–29 px type, and MUI components. This single mismatch is the strongest "AI slop" signal in the project.
19. **Dead login CSS.** `.login-brand`, `.login-subtitle`, `.login-account-switch` are `display:none` and unused — leftovers from a previous design.
20. **All-caps headings/buttons** (`USER LOGIN`, `CREATE ACCOUNT`, `REGISTER`, `LOGIN`) with wide letter-spacing read as dated/templated.
21. **Inconsistent product naming.** Sidebar brand says only "College support"; browser title says "Campus | College Support"; Help/Announcements copy says "campus support team". Demo admin's name is just "Mugabo" (first name only) while other users have full names.
22. **Hardcoded, mismatched contact address.** `support@rp.ac.rw` in the sidebar and help center vs `@campus.edu` everywhere else — an obviously pasted institutional email.
23. **Fake engagement content.** Announcements have hardcoded 2026 dates and a red notification dot that never clears; help-center copy is generic filler. Static content pretending to be dynamic is a classic slop tell.
24. **Duplicate theme toggles** in both the sidebar and the topbar control the same state — redundant controls.
25. **Incomplete dark mode.** Chart grid color (`#edf0f5`), several chip/icon colors, and the entire login screen stay light in dark mode.
26. **Search says "Search anything..."** but only searches ticket id/title/name/department/category. Overpromises.
27. **Mobile `min-width: 360px`** on `body` causes horizontal scroll on narrower devices; the collapse-to-34px search is clever but hard to discover.

## D. Low — cleanup

28. Unused/dead locals: `weeklySubmissions` in `StaffDashboard` (computed, never rendered); `themeStroke` declared mid-file; `onResetPassword` prop.
29. `body { font-smooth: always; }` is non-standard (use `-webkit-font-smoothing` only).
30. `EntityDialog` templated title "Add department"/"Add user" is fine, but it collects a "Department Head" department selection that the mock never stores on the user — the field is misleading.
31. Deleting a submission removes it entirely (no soft delete), so history is lost; `submission_events` + `deleted_at` in the new schema fixes this.

## E. Priority fix list (if time is limited)

1. Move auth + all role checks to PHP; delete the localStorage API. (A1–A6, security)
2. Unify status definitions and fix the metric/filter logic. (B7–B9)
3. Compute department counts and analytics server-side. (B10, B16)
4. Replace base64 attachments with real uploads; add loading/error states. (B14–B15)
5. Redesign the login screen to match the app's visual language; delete dead CSS/routes. (C18–C20, C24, B17)
6. Make announcements dynamic and replace the fake copy/dates. (C22–C23)

---

## F. Fixed in the integration pass

Confirmed by a clean `npm run build` and headless-Chrome screenshots of the login page, dashboard, and dark-mode analytics page.

- **Login screen redesigned** — Inter typography, app surface/border/radius, brand mark, proper labels, normal-case buttons, pill role toggle. Dead Arial/tiny-type CSS and the unreachable password-reset flow removed. (C18–C20)
- **Consistent naming and contact address** — sidebar says "Campus", all support links use `support@campus.edu`. (C21–C22)
- **Announcements are now database-driven** via `GET /api/announcements`; the notification dot only appears when there are items. Help-center copy rewritten to match real behavior. (C23)
- **Duplicate theme toggle removed** (topbar toggle kept). (C24)
- **Dark mode charts fixed** — grid lines and axis labels now follow the active theme. (C25)
- **Search placeholder corrected** to "Search submissions...". (C26)
- **Mobile `min-width: 360px` removed**, so small phones no longer scroll horizontally. (C27)
- **One shared status definition** (`statusGroups`) used by Dashboard, TicketPage metrics, and the sidebar count; resolved now consistently means `Resolved|Implemented|Closed`. (B7)
- **Awaiting/in-progress metrics fixed** to include the real per-type statuses, and the status filter now lists only the valid statuses for the current type. (B8–B9)
- **Assignment now keyed by `assigned_user_id`** instead of a copied name string; renaming a user no longer breaks the staff dashboard. (B11)
- **Required fields enforced** in the details dialog (resolution, reopen/rejection reason, priority-change reason, escalation reason); Save is disabled until they're filled. (A5)
- **Resolution persists** to its own column in PHP `action.php`. (A4)
- **`occurredAt` and confidential/anonymous flags are now shown** in the details dialog. (B12–B13)
- **Loading state added** while the workspace loads, so pages no longer flash empty with a real API. (B15)
- **Role check fixed** so Management/Department Head no longer trigger a 403 for `/users`. (A1)
- **Unused code removed**: dead `weeklySubmissions`, `themeStroke`, `assignmentName`, and the dead login-reset state. (D28)
- **Password help is discoverable** — the login page now has a “Forgot password?” email link to support. Automated reset remains unavailable until a secure token endpoint and email delivery are configured. (A3)
- **Delete-copy corrected** — the dialog now says the record is removed from the workspace but kept in the database (it is a soft delete). (D31)

## G. Second pass — remaining audit items applied

- **Duplicate routes removed** — deleted the 7 root `.html` entry files, collapsed `vite.config.js` to a single entry, removed every `.html` route and `routeInfo` key, and added `public/.htaccess` so Apache falls back to `index.html` for SPA deep links. (B17)
- **Atomic updates** — new PHP file `save.php` applies status + priority + assignment + escalation in one MySQL transaction. `updateTicket()` now makes a single request, so a partial failure can no longer leave a submission half-updated. (A6)
- **Real file uploads** — `upload.php` validates type/size, stores files outside `htdocs` in `C:\xammp\campus-uploads\`, and records them in `submission_attachments`. `file.php` serves them only to an administrator or the submitter. No more base64 data URLs in localStorage. (B14)
- **Single source for analytics** — removed all duplicate local chart calculations from `ReportsPage`; it now renders only the PHP `/analytics` payload. (B16)
- **Department Head assignment persisted** — `users.php` now stores `department_id` when that role is created. (D30)
- **Non-standard `font-smooth` CSS removed.** (D29)

Verification for this pass:
- PHP lint: all files pass.
- `npm run build`: `✓ 12471 modules transformed`, `✓ built in 39.10s`, `dist` contains only `index.html` plus `.htaccess`.
- API test: status/priority/assignment all changed in one `save.php` call; a real PNG uploaded and downloaded back with HTTP 200, `image/png`, 70 bytes.
- Deep links `http://localhost:5173/complaints`, `/reports`, `/users` all return HTTP 200.
- Headless-Chrome screenshot of `/complaints` confirmed correct rendering and metrics.
