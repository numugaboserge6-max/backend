# Campus Voice

A college complaints, suggestions, and compliance reporting app built with React, MUI and a simple PHP + MySQL backend.

## Requirements

- Node.js 18+
- XAMPP (Apache + MySQL/MariaDB) for the PHP API

## Local setup

1. Start **Apache** and **MySQL** in the XAMPP Control Panel.
2. Import `backend/schema.sql` into phpMyAdmin (creates the `campus_voice` database and demo data). The PHP files are already placed in `C:\xammp\htdocs\campus-api\`.
3. To make `numugaboserge6@gmail.com` an administrator, register that account first, then run `backend/promote_admin.sql` in phpMyAdmin. New registrations should be assigned the Student role by the PHP registration endpoint.
4. Run the React app:

```powershell
npm install
npm run dev
```

Open `http://localhost:5173`.

Run `npm run build` to produce the static frontend build in `dist`.

The UI uses a self-hosted Open Sans variable font in `public/fonts/open-sans-latin.woff2` (no internet needed at runtime).

## How it works

- `src/api.js` sends simple POST requests to `http://localhost/campus-api/*.php` using form fields.
- The PHP files are plain scripts: no classes, no custom functions, just `if`/`while` and basic MySQLi calls. See `C:\xammp\htdocs\campus-api\README.txt`.
- Login uses PHP sessions. Passwords are checked with `password_verify()` against bcrypt hashes in MySQL.
- All authorization is enforced in PHP, not in the browser.
- Details-dialog changes are saved atomically by `save.php` using a single MySQL transaction.
- Attachments are uploaded by `upload.php` and stored outside `htdocs` in `C:\xammp\campus-uploads\`. `file.php` serves them only to an administrator or the original submitter.
- Routing is handled entirely by React Router; `public/.htaccess` provides the Apache fallback for direct links such as `/complaints`.

## Demo sign-in accounts

- Administrator: `admin@campus.edu` / `CampusAdmin2026!`
- Student: `nia@student.campus.edu` / `Student123!`
- Management: `management@campus.edu` / `TempPass123!`
- Staff: `staff@campus.edu` / `TempPass123!`
