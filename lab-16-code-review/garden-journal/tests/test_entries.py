from tests.conftest import ANA, BEN


def test_everyone_reads_the_journal_of_a_plot(client, entry_id):
    entries = client.get("/plots/1/entries", headers=BEN).json()
    assert [(e["id"], e["author"], e["text"]) for e in entries] == [(entry_id, "Ana", "Planted 12 seedlings")]


def test_only_the_author_deletes_an_entry(client, entry_id):
    assert client.delete(f"/entries/{entry_id}", headers=BEN).status_code == 403
    assert client.delete(f"/entries/{entry_id}", headers=ANA).status_code == 204
    assert client.get("/plots/1/entries", headers=ANA).json() == []


def test_a_token_is_needed(client):
    assert client.get("/plots/1/entries", headers={"x-member-token": "nobody"}).status_code == 401
