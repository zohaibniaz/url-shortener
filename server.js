const express = require('express');
const path = require('path');
const Database = require('better-sqlite3');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

// ---------- Database setup ----------
const db = new Database(path.join(__dirname, 'urls.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS urls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    short_code TEXT UNIQUE NOT NULL,
    original_url TEXT NOT NULL,
    clicks INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// ---------- Middleware ----------
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Helpers ----------
function generateShortCode(length = 6) {
  // URL-safe base62 style code
  return crypto.randomBytes(8).toString('base64url').slice(0, length);
}

function isValidUrl(str) {
  try {
    const u = new URL(str);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

// ---------- API: Create short URL ----------
app.post('/api/shorten', (req, res) => {
  const { url, customCode } = req.body;

  if (!url || !isValidUrl(url)) {
    return res.status(400).json({ error: 'Please provide a valid URL (must start with http:// or https://)' });
  }

  // If a custom short code is provided, validate & use it
  if (customCode) {
    const exists = db.prepare('SELECT * FROM urls WHERE short_code = ?').get(customCode);
    if (exists) {
      return res.status(409).json({ error: 'Custom code already taken' });
    }
    db.prepare('INSERT INTO urls (short_code, original_url) VALUES (?, ?)').run(customCode, url);
    return res.status(201).json({ shortCode: customCode, shortUrl: `${BASE_URL}/${customCode}`, originalUrl: url });
  }

  // Otherwise, check if this URL was already shortened before (avoid duplicates)
  const existingRow = db.prepare('SELECT * FROM urls WHERE original_url = ?').get(url);
  if (existingRow) {
    return res.status(200).json({
      shortCode: existingRow.short_code,
      shortUrl: `${BASE_URL}/${existingRow.short_code}`,
      originalUrl: url,
      reused: true,
    });
  }

  // Generate a unique short code (retry on rare collision)
  let shortCode;
  let attempts = 0;
  do {
    shortCode = generateShortCode();
    attempts++;
  } while (db.prepare('SELECT 1 FROM urls WHERE short_code = ?').get(shortCode) && attempts < 5);

  db.prepare('INSERT INTO urls (short_code, original_url) VALUES (?, ?)').run(shortCode, url);

  res.status(201).json({ shortCode, shortUrl: `${BASE_URL}/${shortCode}`, originalUrl: url });
});

// ---------- API: Get stats for a code ----------
app.get('/api/stats/:code', (req, res) => {
  const row = db.prepare('SELECT * FROM urls WHERE short_code = ?').get(req.params.code);
  if (!row) return res.status(404).json({ error: 'Short code not found' });
  res.json({
    shortCode: row.short_code,
    originalUrl: row.original_url,
    clicks: row.clicks,
    createdAt: row.created_at,
  });
});

// ---------- API: List all urls (for demo/frontend table) ----------
app.get('/api/urls', (req, res) => {
  const rows = db.prepare('SELECT short_code, original_url, clicks, created_at FROM urls ORDER BY id DESC LIMIT 50').all();
  res.json(rows);
});

// ---------- Redirect route ----------
// IMPORTANT: keep this AFTER /api routes and static files
app.get('/:code', (req, res) => {
  const { code } = req.params;
  const row = db.prepare('SELECT * FROM urls WHERE short_code = ?').get(code);

  if (!row) {
    return res.status(404).send('Short URL not found');
  }

  db.prepare('UPDATE urls SET clicks = clicks + 1 WHERE short_code = ?').run(code);
  res.redirect(row.original_url);
});

app.listen(PORT, () => {
  console.log(`URL Shortener running at ${BASE_URL}`);
});
