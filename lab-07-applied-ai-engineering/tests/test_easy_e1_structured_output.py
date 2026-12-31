import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.extractor import ResumeExtractor

CASES = json.loads(Path("data/eval.json").read_text())


def extract(raw):
    class Provider:
        def complete(self, text):
            return raw

    return ResumeExtractor(Provider()).extract(CASES[0]["text"])


def test_e1_a_single_value_becomes_a_list_with_that_value():
    result = extract({"name": "Ada", "skills": "Python", "experience": "Engineer", "education": "UoL"})
    assert (result.skills, result.experience, result.education) == (["Python"], ["Engineer"], ["UoL"])


def test_e1_a_null_field_becomes_an_empty_list():
    result = extract({"name": "Ada", "skills": None, "experience": None, "education": None})
    assert (result.skills, result.experience, result.education) == ([], [], [])


def test_e1_a_well_formed_answer_is_not_changed():
    result = extract({"name": "Ada", "skills": ["Python", "SQL"], "experience": [], "education": ["UoL"]})
    assert result.skills == ["Python", "SQL"] and result.education == ["UoL"]


@pytest.mark.parametrize("raw", [
    {"skills": ["Python"]},
    {"name": "Ada", "skills": {"Python": True}},
    {"name": "Ada", "skills": 7},
])
def test_e1_an_answer_that_cannot_be_repaired_is_rejected(raw):
    with pytest.raises(ValidationError):
        extract(raw)
