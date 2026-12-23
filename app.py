from __future__ import annotations

from collections import Counter
import csv
import io
import json
import os
from pathlib import Path
import random
import unicodedata
from flask import Flask, Response, jsonify, render_template, request

DEFAULT_DATA_PATH = Path(__file__).resolve().parent / "data" / "quotes.json"


_STROKE_TRANSLATION = str.maketrans(
    {
        "ø": "o",
        "Ø": "o",
        "ł": "l",
        "Ł": "l",
        "đ": "d",
        "Đ": "d",
    }
)


def _normalize(text: str) -> str:
    """Case-fold and strip diacritics/strokes so 'Soren' matches 'Søren'."""
    translated = text.translate(_STROKE_TRANSLATION)
    decomposed = unicodedata.normalize("NFKD", translated)
    stripped = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return stripped.casefold().strip()


def create_app(data_path: Path = DEFAULT_DATA_PATH) -> Flask:
    app = Flask(__name__)

    with open(data_path, encoding="utf-8") as fh:
        quotes: list[dict] = json.load(fh)

    authors = sorted({q["author"] for q in quotes}, key=str.casefold)
    category_counts = Counter(cat for q in quotes for cat in q["categories"])
    categories = [
        {"name": name, "count": category_counts[name]}
        for name in sorted(category_counts, key=str.casefold)
    ]

    def filter_quotes(author: str = "", category: str = "") -> list[dict]:
        author_norm = _normalize(author)
        category_norm = _normalize(category)

        results = quotes
        if author_norm:
            results = [
                q for q in results if author_norm in _normalize(q["author"])
            ]
        if category_norm:
            results = [
                q
                for q in results
                if any(_normalize(cat) == category_norm for cat in q["categories"])
            ]
        return results

    @app.get("/")
    def index():
        return render_template("index.html")

    @app.get("/api/meta")
    def meta():
        return jsonify(
            {
                "total": len(quotes),
                "authors": authors,
                "categories": categories,
            }
        )

    @app.get("/api/quotes")
    def list_quotes():
        author = request.args.get("author", "")
        category = request.args.get("category", "")
        matches = filter_quotes(author=author, category=category)
        return jsonify({"count": len(matches), "quotes": matches})

    @app.get("/api/quotes/export")
    def export_quotes():
        author = request.args.get("author", "")
        category = request.args.get("category", "")
        matches = filter_quotes(author=author, category=category)

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["id", "text", "author", "categories"])
        for quote in matches:
            writer.writerow(
                [
                    quote["id"],
                    quote["text"],
                    quote["author"],
                    "; ".join(quote["categories"]),
                ]
            )

        filename = (
            "quotes-filtered.csv"
            if (author.strip() or category.strip())
            else "quotes.csv"
        )
        return Response(
            output.getvalue(),
            mimetype="text/csv; charset=utf-8",
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"'
            },
        )

    @app.get("/api/quotes/random")
    def random_quote():
        author = request.args.get("author", "")
        category = request.args.get("category", "")
        exclude_id = request.args.get("exclude_id", type=int)

        matches = filter_quotes(author=author, category=category)
        if not matches:
            return jsonify({"error": "No quotes match the current filters."}), 404

        candidates = matches
        if exclude_id is not None and len(matches) > 1:
            filtered_candidates = [q for q in matches if q["id"] != exclude_id]
            if filtered_candidates:
                candidates = filtered_candidates

        return jsonify(random.choice(candidates))

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    app.run(host="127.0.0.1", port=port, debug=False)
