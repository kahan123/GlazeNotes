/**
 * Search by meaning. Two scores are mixed:
 *   words    the local engine (search.js): exact words, typos and related words, always there
 *   meaning  Gemini embeddings: each note and the question become numbers, close numbers = close meaning
 */
const { query } = require('./db');
const { available, embed, cosine } = require('./ai');
const engine = require('./engine');

/** Notes that changed since they were last turned into numbers are done now, all in one request. */
async function refresh(notes, plain) {
    const old = notes.filter((n) => !n.embedding || new Date(n.embedded_at) < new Date(n.updated_at)).slice(0, 80);
    if (!old.length) return;
    const lists = await embed(old.map((n) => `${n.title}\n${n.tags.join(' ')}\n${plain(n.content)}`), 'RETRIEVAL_DOCUMENT');
    if (!lists) return;
    await Promise.all(old.map((n, i) => { n.embedding = lists[i]; return query('UPDATE notes SET embedding = $1, embedded_at = now() WHERE id = $2', [lists[i], n.id]); }));
}

/**
 * Any two texts are a little alike (about 0.65 here), so the number itself says little. What counts is
 * how far a note stands above the average of the others: real matches are 0.05 or more above it.
 */
const standsOut = (close, id) => {
    const others = [...close].filter(([k]) => k !== id).map(([, v]) => v);
    if (!others.length) return close.get(id) > 0.7 ? 0.7 : 0;
    const above = close.get(id) - others.reduce((a, b) => a + b, 0) / others.length;
    return above < 0.045 ? 0 : Math.min(1, 0.55 + (above - 0.04) * 6);
};

/** `loose` gives the closest notes even when none is a clear match: right for a question, wrong for a search box. */
exports.find = async (userId, q, { loose = false, limit = 30 } = {}) => {
    const { rank, plain } = await engine();
    const notes = await query('SELECT * FROM notes WHERE user_id = $1 AND deleted_at IS NULL', [userId]);
    if (!notes.length) return { results: [], type: 'none' };
    const words = new Map(rank(q, notes.map((n) => ({ ...n, _id: n.id }))).map(({ note, score }) => [note.id, score]));
    let close = null;
    if (available()) {
        const [, asked] = await Promise.all([refresh(notes, plain), embed([q], 'RETRIEVAL_QUERY')]);
        if (asked) close = new Map(notes.filter((n) => n.embedding).map((n) => [n.id, cosine(asked[0], n.embedding)]));
    }
    const scored = notes.map((n) => {
        const w = Math.min(1, words.get(n.id) || 0), m = close?.has(n.id) ? standsOut(close, n.id) : 0;
        return { ...n, score: Math.max(w, m), near: (close?.get(n.id) || 0) + w * 0.3 };
    });
    const results = loose ? scored.sort((a, b) => b.near - a.near) : scored.filter((n) => n.score > 0.35).sort((a, b) => b.score - a.score);
    return { results: results.slice(0, limit), type: close ? 'meaning' : 'words' };
};
