const express = require('express');
const { Pool } = require('pg');
const app = express();
const port = Number(process.env.PORT || 3000);
const instance = process.env.INSTANCE_ID || 'local';
const pool = new Pool({ host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT || 5432), database: process.env.DB_NAME || 'cloudnotes', user: process.env.DB_USER || 'cloudnotes', password: process.env.DB_PASSWORD, max: 10, connectionTimeoutMillis: 3000 });
app.use(express.json({ limit: '32kb' }));
app.use(express.static('public'));
app.get('/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ status: 'ok', instance }); }
  catch { res.status(503).json({ status: 'unavailable', instance }); }
});
app.get('/api/notes', async (_req, res, next) => {
  try { const result = await pool.query('SELECT id, content, created_at FROM notes ORDER BY id DESC'); res.json({ instance, notes: result.rows }); }
  catch (error) { next(error); }
});
app.post('/api/notes', async (req, res, next) => {
  const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';
  if (!content || content.length > 500) return res.status(400).json({ error: 'content must contain 1–500 characters' });
  try { const result = await pool.query('INSERT INTO notes(content) VALUES($1) RETURNING id, content, created_at', [content]); res.status(201).json({ instance, note: result.rows[0] }); }
  catch (error) { next(error); }
});
app.use((error, _req, res, _next) => { console.error(error.message); res.status(500).json({ error: 'internal server error' }); });
if (require.main === module) app.listen(port, process.env.HOST || '0.0.0.0', () => console.log(`notes service ${instance} listening on ${port}`));
module.exports = app;

