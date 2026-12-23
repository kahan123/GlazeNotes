/**
 * One way to ask a model. Uses Gemini or Groq, whichever key is set, and answers
 * null when there is none or it fails, so callers can fall back to the local engine.
 */
const GEMINI = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
const GROQ = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

async function post(url, headers, body, ms) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
    if (!res.ok) throw new Error(`model answered ${res.status}`);
    return res.json();
}

exports.available = () => Boolean(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY);

exports.complete = async ({ system, messages, json = false, max = 1024, ms = 20000 }) => {
    const { GEMINI_API_KEY, GROQ_API_KEY } = process.env;
    try {
        if (GEMINI_API_KEY) {
            const data = await post(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI}:generateContent`, { 'x-goog-api-key': GEMINI_API_KEY }, {
                systemInstruction: { parts: [{ text: system }] },
                contents: messages.map((m) => ({ role: m.role === 'ai' ? 'model' : 'user', parts: [{ text: m.text }] })),
                generationConfig: { temperature: 0.4, maxOutputTokens: max, ...(json && { responseMimeType: 'application/json' }) },
            }, ms);
            return data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim() || null;
        }
        if (GROQ_API_KEY) {
            const data = await post('https://api.groq.com/openai/v1/chat/completions', { Authorization: `Bearer ${GROQ_API_KEY}` }, {
                model: GROQ, temperature: 0.4, max_tokens: max, ...(json && { response_format: { type: 'json_object' } }),
                messages: [{ role: 'system', content: system }, ...messages.map((m) => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.text }))],
            }, ms);
            return data.choices?.[0]?.message?.content?.trim() || null;
        }
    } catch (err) { console.error(`AI: ${err.message}`); }
    return null;
};
