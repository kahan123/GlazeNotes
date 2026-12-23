/** Runs the real API against a throwaway database on a local MongoDB, then drops it. */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

process.env.MONGO_URI = `mongodb://127.0.0.1:27017/glazenotes_test_${process.pid}`;
process.env.JWT_SECRET = 'only for tests';
delete process.env.GEMINI_API_KEY; delete process.env.GROQ_API_KEY;
const app = require('../app');
const { connect } = require('../lib/db');
let server, base, a, b;
const call = async (method, path, body, who) => { const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(who && { Authorization: `Bearer ${who.token}` }) }, body: body && JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };

before(async () => {
    await connect(); await new Promise((r) => { server = app.listen(0, r); }); base = `http://127.0.0.1:${server.address().port}/api`;
    a = (await call('POST', '/auth/register', { name: 'A', email: 'A@Test.dev', password: 'long enough' })).body; b = (await call('POST', '/auth/register', { name: 'B', email: 'b@test.dev', password: 'long enough' })).body;
});
after(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); server.close(); });

test('signs in, whatever the capitals', async () => { assert.equal((await call('POST', '/auth/login', { email: 'a@TEST.dev', password: 'long enough' })).status, 200); });
test('refuses a wrong password, a query object and no token', async () => {
    assert.equal((await call('POST', '/auth/login', { email: 'a@test.dev', password: 'nope' })).status, 401);
    assert.equal((await call('POST', '/auth/login', { email: { $gt: '' }, password: { $gt: '' } })).status, 401);
    assert.equal((await call('GET', '/notes')).status, 401);
});
test('a second account with the same email is refused', async () => assert.equal((await call('POST', '/auth/register', { name: 'X', email: 'a@test.dev', password: 'long enough' })).status, 409));
test('notes: create, edit, keep tags, share, delete', async () => {
    const n = (await call('POST', '/notes', { title: 'Coffee', content: '<p>Use water at 94 degrees for the coffee. Good coffee needs fresh beans.</p>' }, a)).body;
    const e = (await call('PUT', `/notes/${n._id}`, { tags: ['Morning'], user: b._id, _id: b._id }, a)).body;
    assert.deepEqual(e.tags, ['morning']); assert.equal(e.user, a._id); assert.equal(e.updatedAt, n.updatedAt);
    assert.deepEqual((await call('PUT', `/notes/${n._id}`, { content: '<p>Use water at 93 degrees.</p>' }, a)).body.tags, ['morning']);
    assert.equal((await call('GET', `/notes/public/${n._id}`)).status, 404);
    await call('PUT', `/notes/${n._id}`, { isPublic: true }, a);
    const pub = await call('GET', `/notes/public/${n._id}`); assert.equal(pub.status, 200); assert.equal(pub.body.user, undefined);
    assert.equal((await call('GET', '/notes/search?q=hot%20coffee', null, a)).body.results[0].title, 'Coffee');
    for (const [m, body] of [['GET'], ['PUT', { title: 'mine now' }], ['DELETE']]) assert.equal((await call(m, `/notes/${n._id}`, body, b)).status, 404);
    assert.equal((await call('DELETE', `/notes/${n._id}`, null, a)).status, 200);
});
test('shelves belong to one person and leave their notes behind', async () => {
    const f = (await call('POST', '/folders', { name: 'Study', color: 'red' }, a)).body; assert.equal(f.color, '#3E9C7C');
    assert.equal((await call('POST', '/notes', { title: 'x', folder: f._id }, b)).status, 400);
    const n = (await call('POST', '/notes', { title: 'x', folder: f._id }, a)).body;
    assert.equal((await call('DELETE', `/folders/${f._id}`, null, b)).status, 404);
    await call('DELETE', `/folders/${f._id}`, null, a); assert.equal((await call('GET', `/notes/${n._id}`, null, a)).body.folder, null);
});
test('asking and chatting work without a model', async () => {
    const n = (await call('POST', '/notes', { title: 'Locks', content: '<p>Two-phase locking can deadlock. Revise the wait-for graph before Friday.</p>' }, a)).body;
    const ans = (await call('POST', '/ai/ask', { question: 'what can deadlock?' }, a)).body; assert.match(ans.answer, /Two-phase/); assert.equal(ans.sources[0].title, 'Locks');
    assert.match((await call('POST', `/ai/chat/${n._id}`, { message: 'what are the tasks?' }, a)).body.reply, /wait-for graph/);
    assert.equal((await call('GET', `/ai/chat/${n._id}`, null, a)).body.messages.length, 2);
    assert.equal((await call('GET', `/ai/chat/${n._id}`, null, b)).status, 404);
});
test('bad ids and unknown paths answer politely', async () => { assert.equal((await call('GET', '/notes/not-an-id', null, a)).status, 404); assert.equal((await call('GET', '/nothing')).status, 404); });
