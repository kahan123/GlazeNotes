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

exports.find = async (userId, q) => {
    const { rank, plain } = await engine();
    const notes = await query('SELECT * FROM notes WHERE user_id = $1 AND deleted_at IS NULL', [userId]);
    if (!notes.length) return { results: [], type: 'none' };
    const words = new Map(rank(q, notes.map((n) => ({ ...n, _id: n.id }))).map(({ note, score }) => [note.id, score]));
    let close = null;
    if (available()) {
        const [, asked] = await Promise.all([refresh(notes, plain), embed([q], 'RETRIEVAL_QUERY')]);
        if (asked) close = new Map(notes.filter((n) => n.embedding).map((n) => [n.id, cosine(asked[0], n.embedding)]));
    }
    // Even unrelated texts are a little alike, so what counts is how far a note stands above the usual level.
    const usual = close ? [...close.values()].sort((a, b) => a - b)[Math.floor(close.size / 2)] || 0 : 0;
    const results = notes.map((n) => {
        const w = Math.min(1, words.get(n.id) || 0), c = close?.get(n.id) || 0;
        const meaning = close ? Math.max(0, Math.min(1, (c - Math.min(usual, 0.6)) / 0.22)) : 0;
        return { ...n, score: Math.max(w, meaning * 0.95, w * 0.5 + meaning * 0.6) };
    }).filter((n) => n.score > 0.3).sort((a, b) => b.score - a.score).slice(0, 30).map((n) => ({ ...n, score: Math.min(1, n.score) }));
    return { results, type: close ? 'meaning' : 'words' };
};
