-- Run after numugaboserge6@gmail.com has registered as a Student.
-- This only changes that account; existing users keep their current roles.
USE campus_voice;

START TRANSACTION;

UPDATE users AS u
JOIN roles AS r ON r.name = 'Administrator'
SET u.role_id = r.id
WHERE u.email = 'numugaboserge6@gmail.com'
  AND u.active = 1;

SELECT ROW_COUNT() AS accounts_changed;

COMMIT;

SELECT u.email, r.name AS role
FROM users AS u
JOIN roles AS r ON r.id = u.role_id
WHERE u.email = 'numugaboserge6@gmail.com';
