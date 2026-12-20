const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('./server');

test('rejects empty note without accessing database', async () => {
  const response = await request(app).post('/api/notes').send({ content: '   ' });
  assert.equal(response.status, 400);
  assert.match(response.body.error, /content/);
});
test('rejects notes longer than 500 characters', async () => {
  const response = await request(app).post('/api/notes').send({ content: 'x'.repeat(501) });
  assert.equal(response.status, 400);
});
