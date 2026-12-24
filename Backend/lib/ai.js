/**
 * One way to talk to Gemini: whole answers, answers that arrive word by word, and embeddings.
 * Every function gives null when there is no key or the model fails, so callers can fall back.
 */
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
// The first one that answers is used. A busy model is skipped instead of failing the person.
const MODELS = (process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite,gemini-3.5-flash-lite,gemini-2.5-flash-lite').split(',').map((s) => s.trim());
const EMBED = process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001';

const keys = () => (process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || '').split(',').map((s) => s.trim()).filter(Boolean);
exports.available = () => keys().length > 0;

const post = (path, key, body, ms) => fetch(`${BASE}/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
const request = ({ system, messages, json, max = 1500, temperature = 0.5 }) => ({
    systemInstruction: { parts: [{ text: system }] },
    contents: messages.map((m) => ({ role: m.role === 'ai' ? 'model' : 'user', parts: [{ text: m.text }] })),
    generationConfig: { temperature, maxOutputTokens: max, ...(json && { responseMimeType: 'application/json' }) },
});
const textOf = (data) => data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';

/** Tries each model with each key until one says yes. */
async function reach(method, body, ms) {
    for (const model of MODELS) for (const key of keys()) {
        try {
            const res = await post(`${model}:${method}`, key, body, ms);
            if (res.ok) return res;
            console.error(`AI: ${model} answered ${res.status}`);
        } catch (err) { console.error(`AI: ${model} ${err.name}`); }
    }
    return null;
}

exports.complete = async (ask, ms = 15000) => {
    const res = await reach('generateContent', request(ask), ms);
    return res ? textOf(await res.json()).trim() || null : null;
};

/** Calls onText with each new piece as it is written. Resolves to the whole answer. */
exports.stream = async (ask, onText, ms = 45000) => {
    const res = await reach('streamGenerateContent?alt=sse', request(ask), ms);
    if (!res) return null;
    let all = '', rest = '';
    const decoder = new TextDecoder();
    try {
        for await (const chunk of res.body) {
            rest += decoder.decode(chunk, { stream: true });
            const lines = rest.split('\n'); rest = lines.pop();
            for (const line of lines) {
                if (!line.startsWith('data: ')) continue;
                const piece = textOf(JSON.parse(line.slice(6)));
                if (piece) { all += piece; onText(piece); }
            }
        }
    } catch (err) { console.error(`AI: the answer stopped early (${err.name})`); }
    return all.trim() || null;
};

/** Texts → lists of numbers where similar meanings sit close together. */
exports.embed = async (texts, kind) => {
    for (const key of keys()) {
        try {
            const res = await post(`${EMBED}:batchEmbedContents`, key, { requests: texts.map((text) => ({ model: `models/${EMBED}`, content: { parts: [{ text: text.slice(0, 6000) || ' ' }] }, taskType: kind, outputDimensionality: 256 })) }, 12000);
            if (res.ok) return (await res.json()).embeddings.map((e) => e.values);
            console.error(`AI: embeddings answered ${res.status}`);
        } catch (err) { console.error(`AI: embeddings ${err.name}`); }
    }
    return null;
};
/** 1 = same direction (same meaning), 0 = unrelated. */
exports.cosine = (a, b) => {
    let dot = 0, x = 0, y = 0;
    for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; }
    return x && y ? dot / Math.sqrt(x * y) : 0;
};
