/**
 * Search by meaning, without a server.
 *
 * BM25 over title, tags and body, on stemmed words, plus a small map of related
 * ideas so "gym" finds a note about squats. The API uses the same file when no AI
 * key is set (Backend/lib/search.js); a test keeps the two copies identical.
 */

const STOP = new Set(('a an and are as at be but by did do does for from had has have how i if in into is it its me my of on or our ' +
  'so than that the their them then there these they this to was we were what when where which who why will with you your about can ' +
  'could should would just not no yes also more most much many some any all am been being over under again mean means tell explain describe show give say says know find').split(' '));

/** Words that mean nearly the same thing. A query word also pulls in its neighbours, at a lower weight. */
const RELATED = [
  'coffee espresso brew pourover v60 beans grind roast caffeine latte',
  'gym workout exercise squat deadlift bench training lifting reps protein run running fitness',
  'food cook cooking recipe dinner lunch meal kitchen oven bake eat ingredients',
  'money budget rent finance spend spending save savings cost price expense salary',
  'trip travel flight hotel itinerary train visit packing passport holiday vacation',
  'exam study revise revision test gate syllabus semester lecture course marks quiz',
  'bug error crash debug fix broken failing issue',
  'fast speed performance slow latency optimise optimize memo cache render',
  'meeting call standup agenda minutes sync discussion',
  'plan goal goals roadmap todo task tasks deadline milestone next',
  'code coding programming javascript react function api developer software',
  'database sql mongo mongodb index query schema transaction',
  'algorithm graph tree complexity bfs dfs dijkstra shortest path',
  'book books read reading chapter author novel',
  'music song playlist album guitar chords',
  'design ui ux colour color typography layout spacing font',
  'sleep tired rest night energy habit routine',
  'idea ideas concept brainstorm startup product',
  'people person friend family birthday gift mother father',
  'concurrency thread threads lock deadlock race mutex process',
];

export function stem(w) {
  if (w.length < 4) return w;
  return w
    .replace(/(ational|ization)$/, 'ate').replace(/(iveness|fulness|ousness)$/, '')
    .replace(/ies$/, 'y').replace(/(sses)$/, 'ss').replace(/([^s])s$/, '$1')
    .replace(/(ing|ed)$/, (m, _s, i) => (i > 2 ? '' : m)).replace(/([bdfgklmnprt])\1$/, '$1')
    .replace(/e$/, '');
}

export const plain = (html = '') => html
  .replace(/<\/(p|div|li|h[1-6]|blockquote|tr|pre)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
  .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();

export const words = (text = '') => (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []);
export const terms = (text) => words(text).filter((w) => !STOP.has(w)).map(stem);

const NEAR = new Map();
for (const line of RELATED) {
  const group = [...new Set(line.split(' ').map(stem))];
  for (const w of group) NEAR.set(w, [...(NEAR.get(w) || []), ...group.filter((x) => x !== w)]);
}

/** One or two slips of the finger still count as the same word. */
function close(a, b) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false;
  let i = 0, j = 0, miss = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++miss > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return miss + (a.length - i) + (b.length - j) <= 1;
}

const FIELD = { title: 3.2, tags: 2.4, body: 1 };

function indexOf(note) {
  const f = { title: terms(note.title), tags: terms((note.tags || []).join(' ')), body: terms(plain(note.content || note.contentPreview || '')) };
  const tf = new Map();
  for (const k in f) for (const t of f[k]) tf.set(t, (tf.get(t) || 0) + FIELD[k]);
  return { note, tf, len: f.title.length + f.tags.length + f.body.length || 1 };
}

/** @returns {{note: object, score: number, hits: string[]}[]} best first, score 0 to 1 */
export function rank(query, notes) {
  const q = [...new Set(terms(query))];
  const last = /\s$/.test(query) ? null : q.at(-1); // still being typed: match its beginning too
  if (!q.length || !notes.length) return [];
  const docs = notes.map(indexOf);
  const avg = docs.reduce((s, d) => s + d.len, 0) / docs.length;
  const vocab = new Set(docs.flatMap((d) => [...d.tf.keys()]));
  const wanted = new Map(); // term -> [weight, query word it stands for]
  const want = (t, w, root) => { if (!wanted.has(t) || wanted.get(t)[0] < w) wanted.set(t, [w, root]); };
  for (const t of q) {
    want(t, 1, t);
    if (!vocab.has(t)) for (const v of vocab) if (close(t, v) || (t === last && t.length > 2 && v.startsWith(t))) want(v, 0.8, t);
    for (const n of NEAR.get(t) || []) want(n, 0.42, t);
  }
  const df = new Map();
  for (const t of wanted.keys()) df.set(t, docs.filter((d) => d.tf.has(t)).length);
  const out = docs.map((d) => {
    let score = 0;
    const hits = [], covered = new Set();
    for (const [t, [w, root]] of wanted) {
      const tf = d.tf.get(t);
      if (!tf) continue;
      const idf = Math.log(1 + (docs.length - df.get(t) + 0.5) / (df.get(t) + 0.5));
      score += (w * idf * tf * 2.2) / (tf + 1.2 * (0.3 + (0.7 * d.len) / avg));
      hits.push(t); covered.add(root);
    }
    return { note: d.note, raw: score * (0.55 + (0.45 * covered.size) / q.length), hits };
  }).filter((d) => d.raw > 0).sort((a, b) => b.raw - a.raw);
  const top = out[0]?.raw || 1, cap = top / (top + 1.1);
  return out.map((d) => ({ note: d.note, hits: d.hits, score: Math.round((d.raw / top) * cap * 100) / 100 })).filter((d) => d.score >= 0.12);
}

/** Notes that share the most distinctive words with this one. */
export function related(note, notes, n = 3) {
  const others = notes.filter((x) => x._id !== note._id);
  const mine = indexOf(note);
  const df = (t) => 1 + others.filter((o) => words(`${o.title} ${plain(o.content || '')}`).some((w) => stem(w) === t)).length;
  const key = [...mine.tf].map(([t, f]) => [t, f / df(t)]).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([t]) => t).join(' ');
  return rank(key, others).slice(0, n);
}

export const sentences = (text) => text.split(/\n+|(?<=[.!?])\s+(?=[\p{Lu}\p{N}"'(])/u).map((s) => s.trim()).filter((s) => s.length > 2);

/** The sentences that carry the most of the text, in their own order. */
export function keySentences(text, n = 3) {
  const all = sentences(text);
  if (all.length <= n) return all;
  const freq = new Map();
  for (const t of terms(text)) freq.set(t, (freq.get(t) || 0) + 1);
  const scored = all.map((s, i) => {
    const t = terms(s);
    const v = t.reduce((a, w) => a + freq.get(w), 0) / (t.length + 3);
    return { s, i, v: v * (i < 2 ? 1.25 : 1) * (t.length < 3 ? 0.4 : 1) };
  });
  return scored.sort((a, b) => b.v - a.v).slice(0, n).sort((a, b) => a.i - b.i).map((x) => x.s);
}

/** The best passages for a question, each with the note it came from. */
export function passages(query, notes, n = 4) {
  const found = rank(query, notes).slice(0, 5);
  const bits = found.flatMap(({ note, score }) => sentences(plain(note.content || '')).map((text, i) => ({ _id: `${note._id}:${i}`, title: '', content: text, from: note, prior: score })));
  return rank(query, bits).map((r) => ({ text: r.note.content, note: r.note.from, score: r.score * (0.5 + 0.5 * r.note.prior) }))
    .sort((a, b) => b.score - a.score).slice(0, n);
}
