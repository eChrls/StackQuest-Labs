"""One proof per problem of review.yaml. Never copied to a session."""
import school


def add_lesson(db, day, students=(1,)):
    row = db.execute("INSERT INTO lessons (teacher_id, starts_at, subject, rate_cents) VALUES (1, %s, 'Piano', 2000) RETURNING id", (day,)).fetchone()
    for student in students:
        db.execute("INSERT INTO attendance VALUES (%s, %s)", (row["id"], student))
    return row["id"]


def clara(db):
    return next(r for r in school.run(db, "monthly_pay", month="2026-03-01") if r["name"] == "Clara")


def test_problem_1_the_migration_works_with_existing_lessons(empty):
    school.migrate(empty, last=1)
    empty.execute("INSERT INTO teachers (name, rate_cents) VALUES ('Clara', 2000)")
    empty.execute("INSERT INTO lessons (teacher_id, starts_at, subject) VALUES (1, '2026-03-03 17:00', 'Piano')")
    school.migrate(empty, first=2)


def test_problem_2_a_group_lesson_is_paid_once(db):
    add_lesson(db, "2026-03-03 17:00", students=(1, 2, 3))
    assert clara(db)["pay_cents"] == 2000


def test_problem_2_two_adjustments_do_not_pay_the_lesson_twice(db):
    extra = add_lesson(db, "2026-03-03 17:00")
    db.execute("INSERT INTO pay_adjustments (lesson_id, amount_cents, reason) VALUES (%s, 300, 'a'), (%s, 200, 'b')", (extra, extra))
    assert clara(db)["pay_cents"] == 2500


def test_problem_3_the_last_afternoon_of_the_month_counts(db):
    add_lesson(db, "2026-03-03 17:00")
    add_lesson(db, "2026-03-31 17:00")
    assert clara(db)["pay_cents"] == 4000


def test_problem_4_a_teacher_without_lessons_appears_with_zero(db):
    add_lesson(db, "2026-03-03 17:00")
    assert {r["name"]: r["pay_cents"] for r in school.run(db, "monthly_pay", month="2026-03-01")} == {"Clara": 2000, "Pau": 0, "Rosa": 0}


def test_problem_5_deleting_a_lesson_does_not_read_every_adjustment(db):
    db.execute("INSERT INTO lessons (teacher_id, starts_at, subject, rate_cents) SELECT 1, timestamp '2020-01-01' + n * interval '1 hour', 'Piano', 2000 FROM generate_series(1, 20000) AS n")
    db.execute("INSERT INTO pay_adjustments (lesson_id, amount_cents, reason) SELECT id, 100, 'x' FROM lessons")
    db.execute("VACUUM ANALYZE")
    plan = "\n".join(r["QUERY PLAN"] for r in db.execute("EXPLAIN DELETE FROM pay_adjustments WHERE lesson_id = 7").fetchall())
    assert "Seq Scan" not in plan, plan


def test_the_flag_with_a_default_does_not_rewrite_the_table(empty):
    """What the review calls right: PostgreSQL only notes the default, so the file of the table is the same."""
    school.migrate(empty, last=1)
    file = "SELECT pg_relation_filenode('lessons') AS file"
    before = empty.execute(file).fetchone()
    empty.execute("ALTER TABLE lessons ADD COLUMN paid boolean NOT NULL DEFAULT false")
    assert empty.execute(file).fetchone() == before
