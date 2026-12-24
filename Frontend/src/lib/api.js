/** Everything the app says to the server goes through here. */
const LIVE = 'https://glaze-notes.vercel.app/api';
const BASE = import.meta.env.VITE_API_BASE_URL || (['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:5000/api' : LIVE);

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export const store = {
  get: read,
  set: (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage is full or off: the app still works */ } },
};

let onSignedOut = () => {};
export const whenSignedOut = (fn) => { onSignedOut = fn; };
export class ApiError extends Error { constructor(message, status) { super(message); this.status = status; } }

async function send(method, path, body, extra = {}) {
  const token = store.get('user')?.token;
  let res;
  try {
    res = await fetch(BASE + path, { method, headers: { ...(body && { 'content-type': 'application/json' }), ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body), ...extra });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('No connection. Your text is still here; it saves when you are back online.', 0);
  }
  if (res.ok) return res;
  const { message } = await res.json().catch(() => ({}));
  if (res.status === 401 && token) onSignedOut();
  throw new ApiError(message || 'Something went wrong. Try again.', res.status);
}
const json = async (...a) => (await send(...a)).json();
export const api = {
  get: (p) => json('GET', p),
  post: (p, b = {}) => json('POST', p, b),
  put: (p, b, extra) => json('PUT', p, b, extra),
  del: (p) => json('DELETE', p),
};

/** GlazeAI writes while you watch: `onText` gets the whole answer so far. Resolves to the last line, which says who answered and from which notes. */
export async function streamAI(path, body, onText, signal) {
  const res = await send('POST', path, body, { signal });
  const reader = res.body.getReader(), decoder = new TextDecoder();
  let rest = '', text = '', end = {};
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    rest += decoder.decode(value, { stream: true });
    const lines = rest.split('\n'); rest = lines.pop();
    for (const line of lines) { if (!line) continue; const o = JSON.parse(line); if (o.t === 'text') { text += o.text; onText(text); } else end = o; }
  }
  return { ...end, text };
}
