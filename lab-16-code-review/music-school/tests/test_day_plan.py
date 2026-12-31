import school


def test_the_lessons_of_a_day_in_order(db):
    lesson = "INSERT INTO lessons (teacher_id, starts_at, subject) VALUES (%s, %s, %s)"
    db.execute(lesson, (1, "2026-03-10 18:00", "Piano"))
    db.execute(lesson, (2, "2026-03-10 09:30", "Violin"))
    db.execute(lesson, (2, "2026-03-11 00:00", "Cello"))
    assert [(r["hour"], r["subject"]) for r in school.run(db, "day_plan", day="2026-03-10")] == [("09:30", "Violin"), ("18:00", "Piano")]
