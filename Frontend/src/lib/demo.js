/**
 * The whole server, in the browser. Used by the demo so anyone can try the app
 * without an account. Same routes and same answers as the Express API, kept in
 * localStorage on this device only.
 */
import { AxiosError } from 'axios';
import { rank } from './search.js';
import { seed } from './seed.js';
import { replyAbout, answerFrom, summaryOf, tagsFor } from './assistant.js';

const KEY = 'glaze:demo:v1';
const uid = () => (Date.now().toString(16) + Math.random().toString(16).slice(2)).slice(0, 24).padEnd(24, '0');
let db;
const load = () => { if (!db) { try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = null; } if (!db?.notes) db = seed(); } return db; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* storage full or blocked: keep going in memory */ } };
export const resetDemo = () => { db = seed(); save(); };

const fail = (status, message) => ({ status, data: { message } });
const ok = (data, status = 200) => ({ status, data });
const byDate = (a, b) => (b.isPinned - a.isPinned) || (new Date(b.updatedAt) - new Date(a.updatedAt));
const FIELDS = ['title', 'content', 'contentPreview', 'tags', 'isPinned', 'isPublic', 'folder'];
const pick = (b) => Object.fromEntries(FIELDS.filter((k) => b[k] !== undefined).map((k) => [k, b[k]]));

function route(method, path, q, body) {
  const d = load(), [, area, a, b] = path.split('/');
  const note = (id) => d.notes.find((n) => n._id === id);
  if (area === 'notes') {
    if (a === 'search') return ok({ results: rank(q.get('q') || '', d.notes).map((r) => ({ ...r.note, similarityScore: r.score })), searchType: 'local' });
    if (a === 'public') { const n = note(b); return n?.isPublic ? ok(n) : fail(404, 'This note is private or no longer exists.'); }
    if (!a && method === 'get') return ok({ notes: [...d.notes].sort(byDate), pagination: { hasMore: false, total: d.notes.length, page: 1, pages: 1 } });
    if (!a && method === 'post') {
      const now = new Date().toISOString();
      const n = { _id: uid(), title: 'Untitled', content: '<p></p>', contentPreview: '', tags: [], isPinned: false, isPublic: false, folder: null, createdAt: now, ...pick(body), updatedAt: now };
      d.notes.unshift(n); save(); return ok(n, 201);
    }
    const n = note(a);
    if (!n) return fail(404, 'That note no longer exists.');
    if (method === 'get') return ok(n);
    if (method === 'delete') { d.notes = d.notes.filter((x) => x !== n); delete d.chats[a]; save(); return ok({ id: a }); }
    const patch = pick(body);
    Object.assign(n, patch);
    if (patch.content !== undefined || patch.title !== undefined) n.updatedAt = new Date().toISOString();
    if (patch.content && !n.tags.length) n.tags = tagsFor(n);
    save(); return ok(n);
  }
  if (area === 'folders') {
    if (method === 'get') return ok(d.folders);
    if (method === 'post') { if (!body.name?.trim()) return fail(400, 'Give the shelf a name.'); const f = { _id: uid(), name: body.name.trim().slice(0, 40), color: body.color }; d.folders.push(f); save(); return ok(f, 201); }
    d.folders = d.folders.filter((f) => f._id !== a); d.notes.forEach((n) => { if (n.folder === a) n.folder = null; }); save(); return ok({ id: a });
  }
  if (area === 'ai') {
    if (a === 'ask') return ok(answerFrom(body.question || '', d.notes));
    if (a === 'summarize') return ok({ summary: summaryOf(body.content || '') });
    if (method === 'get') return ok({ messages: d.chats[b] || [] });
    if (method === 'delete') { delete d.chats[b]; save(); return ok({ messages: [] }); }
    const reply = replyAbout(body.message || '', { ...(note(b) || {}), content: body.context || '' });
    d.chats[b] = [...(d.chats[b] || []), { role: 'user', text: body.message }, { role: 'ai', text: reply }]; save();
    return ok({ reply, engine: 'local' });
  }
  if (area === 'auth' && a === 'avatar') return ok({});
  return fail(404, 'Not part of the demo.');
}

export default async function demoAdapter(config) {
  const url = new URL(config.url, 'http://demo.local');
  const slow = url.pathname.startsWith('/ai') ? 420 : 40;
  await new Promise((r) => setTimeout(r, slow));
  let body = {}; try { body = config.data ? JSON.parse(config.data) : {}; } catch { /* not JSON */ }
  const { status, data } = route(config.method, url.pathname, url.searchParams, body);
  const response = { data: structuredClone(data), status, statusText: '', headers: {}, config, request: null };
  if (status < 400) return response;
  throw new AxiosError(data.message, String(status), config, null, response);
}
