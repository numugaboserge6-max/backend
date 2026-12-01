# PHP backend integration plan — Campus Voice

## 1. What exists today

`src/api.js` is a **fake API**: every `apiGet/apiPost/apiPatch/apiDelete` call reads and writes a single JSON blob in `window.localStorage` (`campus-voice-local-store`) plus a second key for the session. `App.jsx` imports these helpers and never touches the network.

The good news: the exported function names and their call sites are already a clean API surface. **Keep those signatures** and replace only the body of `api.js` with `fetch()` calls, so `App.jsx` needs almost no changes.

Critical security fact: the current auth (SHA-256 of `salt:password` in the browser, role checked in the browser, `localStorage` session) is a demo only. It must be fully replaced — every authorization decision moves to PHP.

## 2. Suggested server structure (PHP 8.2+, vanilla or Slim)

```
backend/
  schema.sql                       # delivered alongside this file
  public/index.php                 # front controller / router + CORS
  config/database.php              # PDO connection (utf8mb4, ERRMODE_EXCEPTION)
  config/auth.php                  # token issue/verify, password_hash helpers
  src/Repositories/                # SubmissionRepository, UserRepository, ...
  src/Services/                    # AnalyticsService, WorkflowService, UploadService
  middleware/AuthMiddleware.php    # requireAuth(), requireRole(...)
```

Use **PDO with prepared statements** everywhere. Serve the React build as static files and mount the API under `/api` (e.g. Nginx `location /api { try_files $uri /index.php?$query_string; }` and `try_files $uri /index.html` for SPA routes).

## 3. Endpoint mapping (replace `src/api.js` bodies)

| `api.js` call (current) | PHP endpoint | Notes |
|---|---|---|
| `apiLogin(email,password)` | `POST /api/auth/login` | Find the account by email, verify with `password_verify()`, then join `users.role_id` to `roles.id`. Return the database role with the user + token. The client does not choose or submit a role. |
| `apiRegister(account)` | `POST /api/auth/register` | Force role = Student server-side. |
| `apiResumeSession()` | `GET /api/auth/me` | Validates token, returns current user. |
| `apiPatch('/auth/me')` | `PATCH /api/auth/me` | Validate name/email uniqueness. |
| `apiLogout()` | `POST /api/auth/logout` | Revoke token row. |
| `apiGet('/submissions?...')` | `GET /api/submissions` | Server-side filtering, pagination, **and access control**. |
| `apiGet('/submissions/{id}')` | `GET /api/submissions/{id}` | Same access control as list. |
| `apiPost('/submissions')` | `POST /api/submissions` | Multipart if attachment present, else JSON. |
| `apiPatch('/submissions/{id}/status')` | `PATCH /api/submissions/{id}/status` | Validate transition against `status_transitions`, write `submission_events`. |
| `apiPatch('/submissions/{id}/priority')` | `PATCH /api/submissions/{id}/priority` | Same. |
| `apiPost('/submissions/{id}/assign')` | `POST /api/submissions/{id}/assign` | Assign staff, log event. |
| `apiPost('/submissions/{id}/escalations')` | `POST /api/submissions/{id}/escalations` | Insert into `escalations`, set `escalated=1`, log event. |
| `apiPost('/submissions/{id}/appeals')` | `POST /api/submissions/{id}/appeals` | One appeal (unique key), eligibility check in PHP. |
| `apiPatch('/submissions/{id}/appeals')` | `PATCH /api/submissions/{id}/appeals` | Admin only; on Accepted, move status forward. |
| `apiDelete('/submissions/{id}')` | `DELETE /api/submissions/{id}` | Admin only; set `deleted_at`, cascade soft-delete attachments. |
| `apiGet('/departments')` | `GET /api/departments` | Include computed `unresolved_count` via `COUNT(*)`, not a stored stale integer. |
| `apiPost('/departments')` | `POST /api/departments` | Admin only. |
| `apiGet('/categories')` | `GET /api/categories` | Public to authenticated users. |
| `apiGet('/users')` | `GET /api/users` | Admin only. |
| `apiPost('/users')` | `POST /api/users` | Admin only; `password_hash()` the temp password. |
| `apiGet('/analytics')` | `GET /api/analytics` | Admin/Management; compute with SQL `GROUP BY`, not in the browser. |
| (hardcoded in UI) | `GET /api/announcements` | New — makes the announcements page real. |
| (base64 in localStorage) | `POST /api/uploads` / `GET /api/attachments/{id}` | New — store outside web root, authorize on download. |

## 4. Frontend changes required

1. **`src/api.js`** — replace each function body with `fetch`. Add a shared `request()` helper that:
   - sends `Authorization: Bearer <token>` (or `credentials: 'include'` for httpOnly cookies),
   - parses JSON, throws `ApiError(message, status)` on non-2xx (keep the existing `ApiError` class so `App.jsx` error handling keeps working),
   - on 401 clears the stored token and forces logout.
2. **Forgot password** — the current login link emails `support@campus.edu`; self-service reset is not implemented. If adding it, use a one-time email token with expiry and a hashed token in `password_reset_tokens`; never accept an email plus a new password directly.
3. **Token storage** — prefer an httpOnly `SameSite=Strict` cookie set by PHP. If using Bearer tokens, keep them in memory/`sessionStorage`, never `localStorage` (XSS risk).
4. **Field mapping** — DB uses snake_case (`submitter_email`, `status_code`, `created_at`); UI uses camelCase (`email`, `status`, `createdAt`). Serialize JSON in PHP to the existing camelCase shape, or add a small mapper in `api.js`. Return `reference` (e.g. `CV-00001`) as `id` to avoid touching `TicketGrid`.
5. **Attachments** — `FileReader.readAsDataURL` → `FormData` upload. Store `storage_path`; return a signed/authorized URL. Update `TicketDetailsDialog` to render `attachment.url`.
6. **Analytics** — remove the client-side `analytics()` function entirely; consume `/api/analytics`.
7. **Pagination** — replace `per_page=100` + client filtering with real `page`/`per_page` query params; DataGrid can use server-side pagination mode.
8. **Loading/error states** — add skeletons/spinners now that requests have real latency (see audit).
9. **Multi-page build** — `vite.config.js` lists 8 HTML entry files that all load the same `main.jsx`. Consolidate to a single `index.html` + SPA routes; configure the web server fallback. Keep `.html` routes only if static hosting without rewrites is a hard requirement.

## 5. Authorization rules (must live in PHP)

The login lookup should use a prepared query equivalent to:

```sql
SELECT u.id, u.name, u.email, u.password_hash, u.department_id, r.name AS role
FROM users AS u
JOIN roles AS r ON r.id = u.role_id
WHERE u.email = ? AND u.active = 1
LIMIT 1;
```

After verifying the password, return the authenticated user including `role` (for example, `{"id": 4, "name": "Nia Brooks", "email": "nia@student.campus.edu", "role": "Student"}`). The app uses that server-returned role to select the appropriate dashboard; every data/API permission must still be enforced on the server.

- **Student**: may create only `complaint`/`suggestion`; may read only their own complaint/suggestion (match `submitter_email` to token user); may appeal only closed/resolved own items. Cannot read `compliance`, `/users`, `/analytics`, `/departments` writes.
- **Staff**: may read/update only submissions where `assigned_user_id = self` — *currently broken* in the mock (see audit).
- **Department Head**: may read/update submissions for their `department_id`.
- **Management**: read analytics and all submissions; manage assignments/escalations.
- **Administrator**: full access including compliance, users, departments, delete, appeal decisions.

Apply these in a single `AuthorizationService::canViewSubmission($user, $submission)` used by both list and detail endpoints — the same conceptual function the mock has, but server-side and unforgeable.

## 6. Security checklist

- `password_hash()` / `password_verify()` (never SHA-256); bcrypt cost ≥ 12 or argon2id.
- PDO prepared statements for every query; whitelist sort/filter column names.
- httpOnly + Secure + SameSite cookies, or Bearer tokens with CORS restricted to the app origin. CSRF token for cookie-based writes.
- Server-side validation of all fields (reuse the rules currently only in `TicketFormDialog.submit`).
- Validate uploads server-side (MIME + size + extension), store outside document root, randomized filenames, authorized download endpoint.
- Rate-limit `/api/auth/login`; generic error messages ("Email or password is incorrect") to avoid account enumeration.
- HTTPS only; parameterized queries; soft deletes + audit events (`submission_events`) for accountability.
- Never trust `role` sent by the client; never trust `is_anonymous`/`is_confidential` to hide data unless enforced in SQL.

## 7. Rollout order

1. Import `schema.sql`, seed with real bcrypt hashes.
2. Build auth endpoints + `api.js` auth functions; verify resume/logout.
3. Build read endpoints (submissions, departments, categories, analytics) with authz; point `loadWorkspace()` at them.
4. Build write endpoints (create, status, priority, assign, escalate, appeal, delete).
5. Move uploads and announcements.
6. Delete the localStorage code path entirely; remove demo credentials from README.
