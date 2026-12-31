import pytest

from app.evaluator import ResumeLike, score


def metrics(predicted, expected):
    return score(ResumeLike(predicted), ResumeLike(expected))


def test_e3_a_missed_skill_lowers_recall():
    result = metrics(["Python"], ["Python", "SQL"])
    assert result["precision"] == 1.0 and result["recall"] == 0.5


def test_e3_an_extra_skill_lowers_precision_only():
    result = metrics(["Python", "Vue"], ["Python"])
    assert result["precision"] == 0.5 and result["recall"] == 1.0
    assert result["f1"] == pytest.approx(2 / 3)


@pytest.mark.parametrize("predicted, expected", [([], ["SQL"]), (["SQL"], []), ([], [])])
def test_e3_an_empty_side_scores_zero_instead_of_failing(predicted, expected):
    assert metrics(predicted, expected) == {"precision": 0.0, "recall": 0.0, "f1": 0.0}
