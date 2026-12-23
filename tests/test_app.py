from __future__ import annotations

import csv
import io
import json
from pathlib import Path
import pytest
from app import DEFAULT_DATA_PATH, create_app


@pytest.fixture()
def client():
    app = create_app()
    app.config.update(TESTING=True)
    with app.test_client() as test_client:
        yield test_client


def test_quotes_dataset_integrity():
    assert DEFAULT_DATA_PATH.exists()
    quotes = json.loads(DEFAULT_DATA_PATH.read_text(encoding="utf-8"))

    assert len(quotes) == 100
    ids = [q["id"] for q in quotes]
    assert ids == list(range(1, 101))

    texts = [q["text"].strip() for q in quotes]
    assert all(texts), "Every quote must have non-empty text"
    assert len(set(texts)) == 100, "All 100 quotes must be unique"

    for quote in quotes:
        assert isinstance(quote["author"], str) and quote["author"].strip()
        assert isinstance(quote["categories"], list) and len(quote["categories"]) >= 1
        assert all(isinstance(cat, str) and cat.strip() for cat in quote["categories"])


def test_index_page_renders(client):
    res = client.get("/")
    assert res.status_code == 200
    html = res.get_data(as_text=True)
    assert "100 Timeless Quotes" in html
    assert 'id="theme-switch"' in html
    assert 'id="author-input"' in html
    assert 'id="export-csv-btn"' in html
    assert "Copy to Clipboard" in html
    assert 'id="category-pills"' in html
    assert "/static/app.js" in html


def test_meta_endpoint(client):
    res = client.get("/api/meta")
    assert res.status_code == 200
    data = res.get_json()
    assert data["total"] == 100
    assert "Albert Einstein" in data["authors"]
    assert data["authors"] == sorted(data["authors"], key=str.casefold)

    category_names = [c["name"] for c in data["categories"]]
    assert set(category_names) == {
        "Humor",
        "Leadership",
        "Life",
        "Literature",
        "Motivation",
        "Philosophy",
        "Science",
        "Wisdom",
    }
    assert all(c["count"] > 0 for c in data["categories"])


def test_quotes_filtering_by_author_and_category(client):
    # Unfiltered returns all 100
    res_all = client.get("/api/quotes")
    assert res_all.status_code == 200
    assert res_all.get_json()["count"] == 100

    # Partial case-insensitive author match
    res_einstein = client.get("/api/quotes?author=einstein")
    data_einstein = res_einstein.get_json()
    assert data_einstein["count"] == 4
    assert all("Einstein" in q["author"] for q in data_einstein["quotes"])

    # Accent-insensitive author match ("Soren" -> "Søren Kierkegaard")
    res_soren = client.get("/api/quotes?author=soren")
    assert res_soren.get_json()["count"] == 1
    assert res_soren.get_json()["quotes"][0]["author"] == "Søren Kierkegaard"

    # Category filter
    res_science = client.get("/api/quotes?category=science")
    data_science = res_science.get_json()
    assert data_science["count"] > 0
    assert all("Science" in q["categories"] for q in data_science["quotes"])

    # Combined author + category filter
    res_combined = client.get("/api/quotes?author=twain&category=humor")
    data_combined = res_combined.get_json()
    assert data_combined["count"] == 2
    assert all(
        q["author"] == "Mark Twain" and "Humor" in q["categories"]
        for q in data_combined["quotes"]
    )

    # Empty result
    res_none = client.get("/api/quotes?author=nonexistent_author_xyz")
    assert res_none.status_code == 200
    assert res_none.get_json() == {"count": 0, "quotes": []}


def test_random_quote_endpoint_and_exclude_id(client):
    res = client.get("/api/quotes/random")
    assert res.status_code == 200
    quote = res.get_json()
    assert 1 <= quote["id"] <= 100

    # Filtered random with exclude_id avoids repeating when multiple quotes match
    twain_humor = client.get("/api/quotes?author=twain&category=humor").get_json()["quotes"]
    assert len(twain_humor) == 2
    first_id = twain_humor[0]["id"]
    second_id = twain_humor[1]["id"]

    for _ in range(10):
        next_quote = client.get(
            f"/api/quotes/random?author=twain&category=humor&exclude_id={first_id}"
        ).get_json()
        assert next_quote["id"] == second_id

    # Single-match fallback still returns that quote even when exclude_id matches
    single = client.get("/api/quotes?author=Jobs").get_json()["quotes"]
    assert len(single) == 1
    only_id = single[0]["id"]
    fallback = client.get(f"/api/quotes/random?author=Jobs&exclude_id={only_id}")
    assert fallback.status_code == 200
    assert fallback.get_json()["id"] == only_id

    # 404 when no quotes match filter
    missing = client.get("/api/quotes/random?author=nobody_at_all")
    assert missing.status_code == 404
    assert "error" in missing.get_json()


def test_export_quotes_csv(client):
    # Full dataset export
    res_all = client.get("/api/quotes/export")
    assert res_all.status_code == 200
    assert res_all.mimetype == "text/csv"
    assert 'filename="quotes.csv"' in res_all.headers["Content-Disposition"]

    rows_all = list(csv.DictReader(io.StringIO(res_all.get_data(as_text=True))))
    assert len(rows_all) == 100
    assert list(rows_all[0].keys()) == ["id", "text", "author", "categories"]

    # Filtered dataset export
    res_filtered = client.get("/api/quotes/export?author=twain&category=humor")
    assert res_filtered.status_code == 200
    assert 'filename="quotes-filtered.csv"' in res_filtered.headers["Content-Disposition"]

    rows_filtered = list(csv.DictReader(io.StringIO(res_filtered.get_data(as_text=True))))
    assert len(rows_filtered) == 2
    assert all(row["author"] == "Mark Twain" for row in rows_filtered)
    assert all("Humor" in row["categories"] for row in rows_filtered)

