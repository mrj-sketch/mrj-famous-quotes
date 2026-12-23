# 100 Timeless Quotes

A lightweight web application built with **Python Flask**, **plain HTML5 & CSS3**, and **vanilla JavaScript** (zero frontend frameworks) for discovering and searching 100 well-known quotes.

## Features

- **Random Quote Spotlight**: Displays a random quote immediately on load and lets you cycle through quotes without back-to-back repeats.
- **Search by Author**: Case-insensitive and diacritic/stroke-insensitive partial matching (e.g., searching `einstein` or `soren` finds `Albert Einstein` or `Søren Kierkegaard`) with `<datalist>` autocomplete.
- **Filter by Category**: Interactive category pills with counts across 8 categories:
  - `Humor`, `Leadership`, `Life`, `Literature`, `Motivation`, `Philosophy`, `Science`, `Wisdom`
- **Combined Filtering & Scoped Randomizer**: Browse all matching quotes in a responsive grid while drawing random quotes scoped to your active author/category filters.
- **Copy to Clipboard**: Dedicated **Copy to Clipboard** button on both the featured quote and every quote card in the list.
- **Export to CSV**: Download all 100 quotes (`quotes.csv`) or your active filtered results (`quotes-filtered.csv`) with one click.
- **Dark / Light Mode Switch**: Header toggle switch that swaps the color scheme by overriding `:root` CSS custom properties and remembers your preference in `localStorage`.

## Tech Stack

- **Backend**: Python 3.13+, [Flask](https://flask.palletsprojects.com/)
- **Frontend**: Semantic HTML5, CSS3 custom properties, Vanilla ES6+ JavaScript (`fetch` API)
- **Data**: Curated local JSON dataset (`data/quotes.json`)
- **Package Manager & Testing**: [`uv`](https://docs.astral.sh/uv/), `pytest`

## Project Structure

```text
.
├── app.py                 # Flask application factory & JSON API routes
├── data/
│   └── quotes.json        # 100 curated quotes with authors & categories
├── static/
│   ├── app.js             # Vanilla JS state, fetch logic, and DOM rendering
│   └── styles.css         # Responsive layout and editorial typography
├── templates/
│   └── index.html         # Main HTML template
├── tests/
│   └── test_app.py        # Automated dataset & API test suite
├── pyproject.toml         # Project metadata and dependencies
└── uv.lock                # Locked dependency versions
```

## Getting Started

### Prerequisites

- Python 3.13+
- [`uv`](https://docs.astral.sh/uv/) installed (`curl -LsSf https://astral.sh/uv/install.sh | sh`)

### Installation & Running Locally

1. Clone the repository:
   ```bash
   git clone https://github.com/mrj-sketch/mrj-famous-quotes.git
   cd mrj-famous-quotes
   ```

2. Install dependencies:
   ```bash
   uv sync
   ```

3. Start the Flask server:
   ```bash
   uv run python app.py
   ```

4. Open **http://127.0.0.1:5000** in your browser.

> To use a custom port, set the `PORT` environment variable:
> ```bash
> PORT=8000 uv run python app.py
> ```

## API Endpoints

| Method | Endpoint | Query Parameters | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | — | Renders the web UI |
| `GET` | `/api/meta` | — | Returns total quote count, sorted unique `authors`, and `categories` with counts |
| `GET` | `/api/quotes` | `author`, `category` | Returns `{"count": int, "quotes": [...]}` matching optional filters |
| `GET` | `/api/quotes/export` | `author`, `category` | Downloads matching quotes as a CSV attachment (`quotes.csv` or `quotes-filtered.csv`) |
| `GET` | `/api/quotes/random` | `author`, `category`, `exclude_id` | Returns a single random quote matching optional filters (`404` if none match) |

## Running Tests

Run the `pytest` suite via `uv`:

```bash
uv run pytest -v
```
