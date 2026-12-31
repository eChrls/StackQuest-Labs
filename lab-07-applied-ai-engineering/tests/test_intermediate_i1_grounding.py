from app.retrieval import DeterministicRetriever, answer

DOCUMENTS = {"handbook.txt": "Candidates must know Python.", "policy.txt": "Remote work is allowed."}


def test_i1_no_evidence_means_no_answer_and_no_citation():
    result = answer("quantum elephant", DeterministicRetriever(DOCUMENTS))
    assert result == {"answer": "I don't know", "citations": []}


def test_i1_only_chunks_with_evidence_are_cited():
    result = answer("is remote work allowed", DeterministicRetriever(DOCUMENTS))
    assert result == {"answer": "Remote work is allowed.", "citations": ["policy.txt#0"]}


def test_i1_two_supporting_chunks_are_both_cited():
    result = answer("python work", DeterministicRetriever(DOCUMENTS))
    assert sorted(result["citations"]) == ["handbook.txt#0", "policy.txt#0"]
