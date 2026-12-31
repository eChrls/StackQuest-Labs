import json
from pathlib import Path

import pytest

from app.extractor import ResumeExtractor
from app.provider import DeterministicFakeProvider

CASES = json.loads(Path("data/eval.json").read_text())


def skills(text):
    return ResumeExtractor(DeterministicFakeProvider()).extract(text).skills


@pytest.mark.parametrize("case", CASES, ids=lambda case: case["expected"]["name"])
def test_e2_skills_match_the_ground_truth(case):
    assert skills(case["text"]) == case["expected"]["skills"]


def test_e2_a_job_title_is_not_a_skill():
    assert skills("Alan Turing\nPython\nDeveloper at Bletchley") == ["Python"]


def test_e2_a_skill_named_by_a_developer_is_kept():
    assert skills("Edgar Codd\nDeveloper\nSQL and Vue") == ["SQL", "Vue"]
