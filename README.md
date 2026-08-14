# URL Shortener — Backend Internship Task

A simple, complete URL shortener built with **Express.js** + **SQLite** (via `better-sqlite3`).

## Features
- `POST /api/shorten` — accepts a long URL, returns a unique short code
- `GET /:code` — redirects to the original URL (and tracks click count)
- `GET /api/stats/:code` — returns click stats for a code
- `GET /api/urls` — lists recent links (used by the frontend table)
- Optional custom short codes
- Duplicate URL detection (reuses existing short code instead of creating a new one)
- Basic frontend at `/` to shorten links and see history

## Setup
```bash
npm install
node server.js
```
Server runs at `http://localhost:3000` by default.

Environment variables (optional):
- `PORT` — port to listen on (default 3000)
- `BASE_URL` — base URL used when building short links (default `http://localhost:<PORT>`)

## Database
Uses a local SQLite file `urls.db` (auto-created on first run) with one table:

```sql
CREATE TABLE urls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  short_code TEXT UNIQUE NOT NULL,
  original_url TEXT NOT NULL,
  clicks INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## API Examples

**Shorten a URL**
```bash
curl -X POST http://localhost:3000/api/shorten \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com/some/very/long/path"}'
```

**Shorten with a custom code**
```bash
curl -X POST http://localhost:3000/api/shorten \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com", "customCode": "my-link"}'
```

**Visit the short link** — open `http://localhost:3000/<code>` in a browser, it redirects.

## Project Structure
```
url-shortener/
├── server.js          # Express app, routes, DB logic
├── package.json
├── urls.db             # SQLite database (auto-created)
└── public/
    └── index.html      # Frontend UI
```
