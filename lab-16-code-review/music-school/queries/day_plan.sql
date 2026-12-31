-- Lessons of a day, for the screen in the entrance hall.
SELECT to_char(l.starts_at, 'HH24:MI') AS hour, l.subject, t.name AS teacher
FROM lessons l
JOIN teachers t ON t.id = l.teacher_id
WHERE l.starts_at >= CAST(:day AS date)
  AND l.starts_at < CAST(:day AS date) + INTERVAL '1 day'
ORDER BY l.starts_at, t.name;
