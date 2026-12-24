// The whole API against a real Postgres that lives in memory. No setup, no internet: npm test
process.env.JWT_SECRET = 'only-for-tests'; delete process.env.DATABASE_URL; delete process.env.LOCAL_DB; delete process.env.GEMINI_API_KEY; delete process.env.GEMINI_API_KEYS;
const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../app');
const db = require('../lib/db');

let base, server;
const call = async (method, path, body, token) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, body: res.headers.get('content-type').includes('ndjson') ? text.trim().split('\n').map((l) => JSON.parse(l)) : JSON.parse(text) };
};
const person = async (name) => (await call('POST', '/api/auth/register', { name, email: `${name}@test.dev`, password: 'long-enough-1' })).body.token;
let asha, ravi;
test.before(async () => { server = app.listen(0); await new Promise((ok) => server.once('listening', ok)); base = `http://127.0.0.1:${server.address().port}`; asha = await person('asha'); ravi = await person('ravi'); });
test.after(async () => { server.close(); await db.close(); });

test('accounts: sign up, sign in, wrong password, same email twice', async () => {
    assert.equal((await call('POST', '/api/auth/login', { email: 'ASHA@test.dev ', password: 'long-enough-1' })).status, 200);
    assert.equal((await call('POST', '/api/auth/login', { email: 'asha@test.dev', password: 'nope' })).status, 401);
    assert.equal((await call('POST', '/api/auth/register', { name: 'x', email: 'asha@test.dev', password: 'long-enough-1' })).status, 409);
    assert.equal((await call('POST', '/api/auth/register', { name: 'x', email: 'x@test.dev', password: 'short' })).status, 400);
    assert.equal((await call('GET', '/api/notes')).status, 401);
    const me = await call('GET', '/api/auth/me', null, asha);
    assert.equal(me.body.name, 'asha'); assert.equal(me.body.password, undefined);
});
test('a guest gets sample notes and can keep them as a real account', async () => {
    const g = await call('POST', '/api/auth/guest');
    assert.equal(g.status, 201); assert.ok(g.body.isGuest && g.body.email === null);
    const { notes } = (await call('GET', '/api/notes', null, g.body.token)).body;
    assert.equal(notes.length, 6); assert.ok(notes[0].isPinned);
    const kept = await call('POST', '/api/auth/keep', { name: 'Meera', email: 'meera@test.dev', password: 'long-enough-1' }, g.body.token);
    assert.equal(kept.body.isGuest, false);
    const back = await call('POST', '/api/auth/login', { email: 'meera@test.dev', password: 'long-enough-1' });
    assert.equal((await call('GET', '/api/notes', null, back.body.token)).body.notes.length, 6);
});
test('notes: write, edit, tag, pin, share', async () => {
    const made = (await call('POST', '/api/notes', { title: 'Plan', content: '<p>Call the bank</p>', tags: ['#Money', 'money', ' Home '] }, asha)).body;
    assert.deepEqual(made.tags, ['money', 'home']);
    const pinned = (await call('PUT', `/api/notes/${made._id}`, { isPinned: true, user_id: 'someone', id: 'x' }, asha)).body;
    assert.ok(pinned.isPinned); assert.equal(pinned.updatedAt, made.updatedAt, 'pinning is not editing');
    assert.equal((await call('GET', `/api/notes/public/${made._id}`)).status, 404);
    await call('PUT', `/api/notes/${made._id}`, { isPublic: true }, asha);
    const pub = (await call('GET', `/api/notes/public/${made._id}`)).body;
    assert.equal(pub.title, 'Plan'); assert.equal(pub.author, 'asha'); assert.equal(pub.folder, undefined);
});
test('nobody reaches someone else’s note, workspace or chat', async () => {
    const note = (await call('POST', '/api/notes', { title: 'Secret' }, asha)).body, folder = (await call('POST', '/api/folders', { name: 'Private' }, asha)).body;
    for (const [m, p, b] of [['GET', `/api/notes/${note._id}`], ['PUT', `/api/notes/${note._id}`, { title: 'mine now' }], ['DELETE', `/api/notes/${note._id}`], ['GET', `/api/ai/chat/${note._id}`], ['DELETE', `/api/folders/${folder._id}`]]) assert.equal((await call(m, p, b, ravi)).status, 404, `${m} ${p}`);
    assert.equal((await call('POST', '/api/notes', { title: 'x', folder: folder._id }, ravi)).status, 400);
    assert.equal((await call('GET', "/api/notes/1' OR '1'='1", null, ravi)).status, 404);
});
test('deleting a workspace keeps its notes', async () => {
    const f = (await call('POST', '/api/folders', { name: 'Trips', color: '#38bdf8' }, ravi)).body, n = (await call('POST', '/api/notes', { title: 'Goa', folder: f._id }, ravi)).body;
    assert.equal((await call('PUT', `/api/folders/${f._id}`, { name: 'Travel' }, ravi)).body.name, 'Travel');
    await call('DELETE', `/api/folders/${f._id}`, null, ravi);
    assert.equal((await call('GET', `/api/notes/${n._id}`, null, ravi)).body.folder, null);
});
test('the bin: delete, bring back, delete for good', async () => {
    const n = (await call('POST', '/api/notes', { title: 'Oops' }, ravi)).body, bin = async () => (await call('GET', '/api/notes?trash=1', null, ravi)).body.notes.map((x) => x.title);
    assert.equal((await call('DELETE', `/api/notes/${n._id}`, null, ravi)).body.forever, false);
    assert.deepEqual(await bin(), ['Oops']);
    await call('POST', `/api/notes/${n._id}/restore`, null, ravi); assert.deepEqual(await bin(), []);
    await call('DELETE', `/api/notes/${n._id}`, null, ravi); assert.equal((await call('DELETE', `/api/notes/${n._id}`, null, ravi)).body.forever, true);
    assert.equal((await call('GET', `/api/notes/${n._id}`, null, ravi)).status, 404);
});
test('search finds a note by what it is about', async () => {
    const g = (await call('POST', '/api/auth/guest')).body.token;
    const { results } = (await call('GET', '/api/notes/search?q=gym%20workout', null, g)).body;
    assert.match(results[0].title, /Leg day/);
});
test('GlazeAI still answers when no model can be reached, and remembers the chat', async () => {
    const g = (await call('POST', '/api/auth/guest')).body.token, note = (await call('GET', '/api/notes', null, g)).body.notes.find((n) => /transactions/.test(n.title));
    const lines = (await call('POST', `/api/ai/chat/${note._id}`, { message: 'Summarize this' }, g)).body;
    assert.equal(lines.at(-1).t, 'done'); assert.equal(lines.at(-1).engine, 'local'); assert.match(lines[0].text, /transaction/i);
    const { messages } = (await call('GET', `/api/ai/chat/${note._id}`, null, g)).body;
    assert.deepEqual(messages.map((m) => m.role), ['user', 'ai']);
    assert.equal((await call('POST', '/api/ai/write', { action: 'fix', text: 'helo' }, g)).status, 503);
    assert.equal((await call('POST', '/api/ai/write', { action: 'hack', text: 'helo' }, g)).status, 400);
});
