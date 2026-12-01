-- =====================================================================
-- Campus Voice — MySQL 8.0 schema
-- Replaces the browser localStorage store currently implemented in src/api.js
-- Charset/collation: utf8mb4 / utf8mb4_unicode_ci, engine InnoDB everywhere.
-- =====================================================================

CREATE DATABASE IF NOT EXISTS campus_voice
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE campus_voice;

-- ---------------------------------------------------------------------
-- 1. Roles (lookup). Kept as a table so permissions can be added later.
--    Values mirror src/api.js: Administrator, Management,
--    Department Head, Staff, Student.
-- ---------------------------------------------------------------------
CREATE TABLE roles (
  id   TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(40) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 2. Users.
--    NOTE: password_hash is a PHP password_hash() value (bcrypt/argon2),
--    NOT the current SHA-256(salt:password) stored in localStorage.
--    department_id only applies to the "Department Head" role.
--    The FK to departments is added after departments is created.
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  role_id       TINYINT UNSIGNED NOT NULL,
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  department_id INT UNSIGNED NULL,
  active        TINYINT(1) NOT NULL DEFAULT 1,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id) ON UPDATE CASCADE,
  INDEX idx_users_email (email),
  INDEX idx_users_role (role_id),
  INDEX idx_users_department (department_id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 3. Departments.
--    `unresolved_count` from the JS store is deliberately NOT stored:
--    it goes stale. Compute it with COUNT(*) in the departments endpoint.
--    `first_name`/`last_name` are replaced by manager_user_id.
-- ---------------------------------------------------------------------
CREATE TABLE departments (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(120) NOT NULL UNIQUE,
  code           VARCHAR(60) NOT NULL UNIQUE,
  manager_user_id INT UNSIGNED NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_departments_manager FOREIGN KEY (manager_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

ALTER TABLE users
  ADD CONSTRAINT fk_users_department FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL;

-- ---------------------------------------------------------------------
-- 4. Categories (tied to submission type, as validated in apiPost).
-- ---------------------------------------------------------------------
CREATE TABLE categories (
  id     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name   VARCHAR(120) NOT NULL,
  type   ENUM('complaint','suggestion','compliance') NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_category_name_type (name, type)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 5. Status catalogue.
--    The frontend uses a different status list per type. Encoding that in
--    data (not scattered if/else in the UI) fixes several metric bugs.
-- ---------------------------------------------------------------------
CREATE TABLE submission_statuses (
  type       ENUM('complaint','suggestion','compliance') NOT NULL,
  code       VARCHAR(40) NOT NULL,
  label      VARCHAR(60) NOT NULL,
  is_terminal TINYINT(1) NOT NULL DEFAULT 0,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  PRIMARY KEY (type, code)
) ENGINE=InnoDB;

-- Optional but recommended: enforce the workflow server-side.
-- Use from_code = '*' for "any status".
CREATE TABLE status_transitions (
  type         ENUM('complaint','suggestion','compliance') NOT NULL,
  from_code    VARCHAR(40) NOT NULL,
  to_code      VARCHAR(40) NOT NULL,
  allowed_role TINYINT UNSIGNED NULL,
  PRIMARY KEY (type, from_code, to_code),
  CONSTRAINT fk_transition_role FOREIGN KEY (allowed_role) REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 6. Submissions (core table).
--    `id` is numeric; `reference` is the human-facing CV-00001 code.
--    Return `reference` as `id` in JSON if you want zero UI changes, or
--    return both and update TicketGrid to show `reference`.
-- ---------------------------------------------------------------------
CREATE TABLE submissions (
  id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reference         VARCHAR(20) NOT NULL UNIQUE,             -- CV-00001
  type              ENUM('complaint','suggestion','compliance') NOT NULL,
  title             VARCHAR(200) NOT NULL,
  description       TEXT NOT NULL,
  category_id       INT UNSIGNED NOT NULL,
  department_id     INT UNSIGNED NOT NULL,
  priority          ENUM('Low','Medium','High','Critical') NOT NULL DEFAULT 'Medium',
  status_code       VARCHAR(40) NOT NULL,
  submitter_user_id INT UNSIGNED NULL,                       -- NULL for anonymous / admin-created
  submitter_name    VARCHAR(120) NOT NULL,
  submitter_email   VARCHAR(191) NOT NULL,
  submitter_phone   VARCHAR(30) NULL,
  location          VARCHAR(120) NULL,
  occurred_at       DATE NULL,
  is_anonymous      TINYINT(1) NOT NULL DEFAULT 0,
  is_confidential   TINYINT(1) NOT NULL DEFAULT 0,
  resolution        TEXT NULL,
  assigned_user_id  INT UNSIGNED NULL,
  escalated         TINYINT(1) NOT NULL DEFAULT 0,
  deleted_at        TIMESTAMP NULL,                          -- prefer soft delete over DELETE
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_sub_category  FOREIGN KEY (category_id) REFERENCES categories(id) ON UPDATE CASCADE,
  CONSTRAINT fk_sub_department FOREIGN KEY (department_id) REFERENCES departments(id) ON UPDATE CASCADE,
  CONSTRAINT fk_sub_submitter FOREIGN KEY (submitter_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_sub_assignee  FOREIGN KEY (assigned_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_sub_status FOREIGN KEY (type, status_code) REFERENCES submission_statuses(type, code) ON UPDATE CASCADE,

  INDEX idx_sub_status   (status_code),
  INDEX idx_sub_type     (type),
  INDEX idx_sub_department (department_id),
  INDEX idx_sub_assignee (assigned_user_id),
  INDEX idx_sub_created  (created_at),
  INDEX idx_sub_submitter_email (submitter_email),
  INDEX idx_sub_deleted  (deleted_at)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 7. Attachments.
--    The current app stores base64 data URLs in localStorage. Store the
--    file on disk / object storage and keep only a path here. Never serve
--    the file without an auth + ownership check (see integration plan).
-- ---------------------------------------------------------------------
CREATE TABLE submission_attachments (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  submission_id BIGINT UNSIGNED NOT NULL,
  file_name     VARCHAR(255) NOT NULL,
  mime_type     VARCHAR(100) NOT NULL,
  file_size     INT UNSIGNED NOT NULL,
  storage_path  VARCHAR(500) NOT NULL,
  uploaded_by   INT UNSIGNED NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_att_submission FOREIGN KEY (submission_id) REFERENCES submissions(id) ON DELETE CASCADE,
  CONSTRAINT fk_att_uploader FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 8. Activity / resolution history.
--    Replaces the free-text `history: string[]` array with structured,
--    attributable events. Labels like "Status", "Priority", "Resolution"
--    are derived from event_type instead of being parsed out of a string.
-- ---------------------------------------------------------------------
CREATE TABLE submission_events (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  submission_id BIGINT UNSIGNED NOT NULL,
  actor_user_id INT UNSIGNED NULL,
  event_type    ENUM('created','status_changed','priority_changed','assigned',
                     'escalated','appeal_submitted','appeal_decided',
                     'resolution_added','comment','deleted') NOT NULL,
  from_value    VARCHAR(80) NULL,
  to_value      VARCHAR(80) NULL,
  note          TEXT NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_event_submission FOREIGN KEY (submission_id) REFERENCES submissions(id) ON DELETE CASCADE,
  CONSTRAINT fk_event_actor FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_events_submission (submission_id, created_at)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 9. Appeals. The demo app allows exactly one appeal per submission
--    (`submission.appeals = [appeal]`), so enforce that with a UNIQUE key.
-- ---------------------------------------------------------------------
CREATE TABLE appeals (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  submission_id BIGINT UNSIGNED NOT NULL,
  reason        TEXT NOT NULL,
  status        ENUM('Pending','Accepted','Rejected') NOT NULL DEFAULT 'Pending',
  submitted_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  decided_by    INT UNSIGNED NULL,
  decided_at    TIMESTAMP NULL,
  CONSTRAINT fk_appeal_submission FOREIGN KEY (submission_id) REFERENCES submissions(id) ON DELETE CASCADE,
  CONSTRAINT fk_appeal_decider FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE KEY uq_appeal_submission (submission_id),
  INDEX idx_appeals_status (status)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 10. Escalations (separate from the boolean `submissions.escalated`).
-- ---------------------------------------------------------------------
CREATE TABLE escalations (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  submission_id BIGINT UNSIGNED NOT NULL,
  level         ENUM('Department','College Management','Institutional Management') NOT NULL,
  reason        TEXT NOT NULL,
  escalated_by  INT UNSIGNED NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_escalation_submission FOREIGN KEY (submission_id) REFERENCES submissions(id) ON DELETE CASCADE,
  CONSTRAINT fk_escalation_actor FOREIGN KEY (escalated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 11. Announcements. Currently hardcoded in AnnouncementsPage.jsx;
--     move to the database so they can actually be managed.
-- ---------------------------------------------------------------------
CREATE TABLE announcements (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title        VARCHAR(200) NOT NULL,
  body         TEXT NOT NULL,
  audience     VARCHAR(100) NOT NULL DEFAULT 'All staff',
  author_id    INT UNSIGNED NULL,
  published_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_announcement_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 12. Auth tokens (for Bearer-token API sessions) and password resets.
--     Prefer httpOnly SameSite cookies for a browser app; keep a token
--     table either way so sessions can be revoked server-side.
-- ---------------------------------------------------------------------
CREATE TABLE auth_tokens (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    INT UNSIGNED NOT NULL,
  token_hash VARCHAR(255) NOT NULL UNIQUE,       -- hash of the raw token
  expires_at TIMESTAMP NOT NULL,
  revoked_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_token_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_tokens_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE password_reset_tokens (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    INT UNSIGNED NOT NULL,
  token_hash VARCHAR(255) NOT NULL UNIQUE,
  expires_at TIMESTAMP NOT NULL,
  used_at    TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- =====================================================================
-- SEED DATA
-- =====================================================================

INSERT INTO roles (id, name) VALUES
  (1, 'Administrator'), (2, 'Management'), (3, 'Department Head'),
  (4, 'Staff'), (5, 'Student');

INSERT INTO departments (id, name, code) VALUES
  (1, 'Academic Affairs', 'ACADEMIC-AFFAIRS'),
  (2, 'Student Services', 'STUDENT-SERVICES'),
  (3, 'Facilities',       'FACILITIES');

INSERT INTO categories (id, name, type) VALUES
  (1, 'Teaching & Learning',  'complaint'),
  (2, 'Student Support',      'complaint'),
  (3, 'Campus Improvement',   'suggestion'),
  (4, 'Student Experience',   'suggestion'),
  (5, 'Safety & Security',    'compliance'),
  (6, 'Policy Compliance',    'compliance');

INSERT INTO submission_statuses (type, code, label, is_terminal, sort_order) VALUES
  ('complaint',  'Pending',    'Pending',    0, 10),
  ('complaint',  'In Progress','In Progress',0, 20),
  ('complaint',  'Resolved',   'Resolved',   1, 30),
  ('suggestion', 'Submitted',     'Submitted',     0, 10),
  ('suggestion', 'Under Review',  'Under Review',  0, 20),
  ('suggestion', 'Accepted',      'Accepted',      0, 30),
  ('suggestion', 'Rejected',      'Rejected',      1, 40),
  ('suggestion', 'Forwarded',     'Forwarded',     0, 50),
  ('suggestion', 'In Implementation','In Implementation',0,60),
  ('suggestion', 'Implemented',   'Implemented',   1, 70),
  ('compliance', 'Submitted',          'Submitted',          0, 10),
  ('compliance', 'Under Review',       'Under Review',       0, 20),
  ('compliance', 'Under Investigation','Under Investigation',0, 30),
  ('compliance', 'Escalated',          'Escalated',          0, 40),
  ('compliance', 'Action Required',    'Action Required',    0, 50),
  ('compliance', 'Resolved',           'Resolved',           1, 60),
  ('compliance', 'Closed',             'Closed',             1, 70);

-- Hashes generated with password_hash($pw, PASSWORD_BCRYPT, ['cost' => 12]).
-- Demo credentials:
--   admin@campus.edu       / CampusAdmin2026!   (Administrator)
--   nia@student.campus.edu / Student123!        (Student)
--   management@campus.edu  / TempPass123!       (Management)
--   staff@campus.edu       / TempPass123!       (Staff)
INSERT INTO users (id, role_id, name, email, password_hash, department_id) VALUES
  (1, 1, 'Mugabo',     'admin@campus.edu',        '$2y$12$ZlxHKd1jUuVYWEVS5tOeseODsReJr8EHq0/pXtT.u99H5Iz0lDfrq', NULL),
  (2, 2, 'Jordan Lee', 'management@campus.edu',   '$2y$12$IUnlJnlk3J9mepyXcO0B/OU7xlUjrKPRHO77K8hz2tbwJ/NNgSCXe', NULL),
  (3, 4, 'Sam Taylor', 'staff@campus.edu',        '$2y$12$9qt/mFi5o48ibUcfBqk3JeDBih4vvoD8.oLm.tj0JyzSh3YhWvMpy', NULL),
  (4, 5, 'Nia Brooks', 'nia@student.campus.edu',  '$2y$12$9JUrVyGkZoglh9Endo3RqOCnF00rdIC4UA/S3ERyxgCppREIqWHXO', NULL);

UPDATE departments SET manager_user_id = 1 WHERE id = 1;

-- Demo submissions (matching the 5 examples from the original frontend).
DELETE FROM departments WHERE name = '';
INSERT INTO submissions
 (id, reference, type, title, description, category_id, department_id, priority, status_code,
  submitter_user_id, submitter_name, submitter_email, submitter_phone, location, occurred_at,
  is_anonymous, is_confidential, resolution, assigned_user_id, escalated, created_at)
VALUES
 (1001,'CV-1001','complaint','Library closing room too early','The study room closes before the published time during exams.',2,2,'High','In Progress',NULL,'Maya Patel','maya@student.campus.edu','+1 555 0101','Main Library',NULL,0,0,NULL,3,0,NOW() - INTERVAL 1 DAY),
 (1002,'CV-1002','suggestion','Add more evening recycling bins','Evening students need additional recycling bins near the science wing.',3,3,'Medium','Under Review',NULL,'Chris Evans','chris@student.campus.edu','+1 555 0102','Science Building',NULL,0,0,NULL,NULL,0,NOW() - INTERVAL 2 DAY),
 (1003,'CV-1003','compliance','Broken emergency exit sign','An emergency exit sign is dark and difficult to see.',5,3,'High','Action Required',NULL,'Taylor Kim','taylor@student.campus.edu','+1 555 0103','North Hall',NULL,0,1,NULL,3,0,NOW() - INTERVAL 3 DAY),
 (1004,'CV-1004','complaint','Course timetable overlaps','Two required course sessions were scheduled at the same time.',1,1,'Medium','Resolved',4,'Nia Brooks','nia@student.campus.edu','+1 555 0104','Academic Office',NULL,0,0,'The timetable conflict was corrected.',1,0,NOW() - INTERVAL 5 DAY),
 (1005,'CV-1005','suggestion','Create peer study groups','Introduce moderated peer study groups for difficult first-year courses.',4,1,'Low','Submitted',NULL,'Luis Santos','luis@student.campus.edu','+1 555 0105','Learning Centre',NULL,0,0,NULL,NULL,0,NOW() - INTERVAL 6 DAY);

INSERT INTO submission_events (submission_id, event_type, note, created_at) VALUES
 (1001,'created','Submitted and routed to Student Services.',NOW() - INTERVAL 1 DAY),
 (1002,'created','Suggestion submitted for management review.',NOW() - INTERVAL 2 DAY),
 (1003,'created','Report submitted.',NOW() - INTERVAL 3 DAY),
 (1003,'assigned','Facilities assigned for action.',NOW() - INTERVAL 3 DAY),
 (1004,'created','Submitted.',NOW() - INTERVAL 5 DAY),
 (1004,'status_changed','Timetable corrected and requester notified.',NOW() - INTERVAL 4 DAY),
 (1005,'created','Suggestion submitted.',NOW() - INTERVAL 6 DAY);

INSERT INTO announcements (title, body, audience) VALUES
 ('Welcome to the campus support workspace','Use the workspace to review submissions, follow updates, and keep campus requests moving.','All staff'),
 ('Please prioritize urgent submissions','Review high-priority items promptly and update their status as work progresses.','Support team'),
 ('Keep requesters informed','Add clear progress notes so submitters know what is happening with their request.','All staff');

ALTER TABLE submissions AUTO_INCREMENT = 1006;

-- Demonstration of server-side "unresolved count" instead of a stored column:
-- SELECT d.id, d.name, COUNT(s.id) AS unresolved_count
-- FROM departments d
-- LEFT JOIN submissions s
--   ON s.department_id = d.id AND s.deleted_at IS NULL
--   AND s.status_code NOT IN ('Resolved','Implemented','Closed')
-- GROUP BY d.id, d.name;
