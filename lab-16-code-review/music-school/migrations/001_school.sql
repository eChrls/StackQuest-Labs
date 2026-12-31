-- All the times are the local time of the school.
CREATE TABLE teachers (
    id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       text    NOT NULL,
    active     boolean NOT NULL DEFAULT true,
    rate_cents integer NOT NULL CHECK (rate_cents > 0)
);

CREATE TABLE students (
    id   integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL
);

CREATE TABLE lessons (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    teacher_id integer   NOT NULL REFERENCES teachers,
    starts_at  timestamp NOT NULL,
    subject    text      NOT NULL
);
CREATE INDEX lessons_by_teacher ON lessons (teacher_id, starts_at);
CREATE INDEX lessons_by_day ON lessons (starts_at);

CREATE TABLE attendance (
    lesson_id  bigint  NOT NULL REFERENCES lessons ON DELETE CASCADE,
    student_id integer NOT NULL REFERENCES students,
    PRIMARY KEY (lesson_id, student_id)
);
CREATE INDEX attendance_by_student ON attendance (student_id);
