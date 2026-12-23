/** The assistant that works without a model: it reads, picks and quotes. It never makes anything up. */
import { keySentences, passages, plain, sentences, terms, words } from './search.js';

const COMMON = new Set('today note thing time good make take week day need want use first last keep'.split(' '));
export function tagsFor(note, n = 3) {
  const seen = new Map(), form = new Map();
  for (const w of words(`${note.title} ${note.title} ${plain(note.content)}`)) {
    const [t] = terms(w);
    if (!t || w.length < 4 || /\d/.test(w) || COMMON.has(w)) continue;
    seen.set(t, (seen.get(t) || 0) + 1); if (!form.has(t)) form.set(t, w);
  }
  return [...seen].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]).slice(0, n).map(([t]) => form.get(t));
}

const DOING = /^(call|buy|book|send|finish|write|read|fix|ask|check|pay|plan|draft|review|email|test|ship|update|add|try|revise|solve|practise|practice|prepare|submit|move|pick|clean|learn|make|get|renew|carry|pack|draw|record|deploy|turn|set)\b/i;
const actions = (text) => sentences(text).filter((s) => DOING.test(s) || /\b(need to|have to|must|should|todo|to do|by (monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|\d))/i.test(s));

export const summaryOf = (html) => keySentences(plain(html), 3).join(' ');

export function replyAbout(message, note) {
  const text = plain(note.content), m = message.toLowerCase();
  if (text.length < 20) return 'There is nothing to read yet. Write a few lines and ask me again.';
  if (/summar|tl;?dr|short|gist|key point|main point/.test(m)) return `**In short**\n${keySentences(text, 4).map((s) => `- ${s}`).join('\n')}`;
  if (/action|to-?do|task|next step|checklist|need to do|should i do/.test(m)) {
    const a = actions(text);
    return a.length ? `**To do**\n${a.slice(0, 8).map((s) => `- ${s}`).join('\n')}` : 'I can’t find anything in this note that reads like a task.';
  }
  if (/tag|keyword|topic/.test(m)) { const t = tagsFor(note, 5); return t.length ? `It keeps coming back to ${t.map((x) => `**${x}**`).join(', ')}.` : 'It is too short for topics to stand out.'; }
  if (/how (long|many words)|word count|reading time/.test(m)) { const n = words(text).length; return `**${n} words**, about ${Math.max(1, Math.round(n / 200))} min to read.`; }
  if (/quiz|question|test me/.test(m)) return `**Cover the note and answer these**\n${keySentences(text, 4).map((s) => { const w = [...words(s)].sort((a, b) => b.length - a.length)[0]; return `- ${s.replace(new RegExp(w, 'i'), '______')}`; }).join('\n')}`;
  const found = passages(message, [{ ...note, _id: 'x' }], 3);
  return found.length ? `The note says:\n${found.map((p) => `- ${p.text}`).join('\n')}` : 'I can’t find that in this note. Try other words, or ask for a summary, the tasks or a quiz.';
}

export function answerFrom(question, notes) {
  const found = passages(question, notes, 4);
  if (!found.length) return { answer: 'Nothing in your notes answers that yet.', sources: [], engine: 'local' };
  const best = found.filter((p) => p.score > found[0].score * 0.45);
  const ids = [...new Set(best.map((p) => p.note._id))];
  return {
    answer: best.map((p) => `- ${p.text} [${ids.indexOf(p.note._id) + 1}]`).join('\n'),
    sources: ids.map((id) => { const n = best.find((p) => p.note._id === id).note; return { _id: id, title: n.title, folder: n.folder }; }),
    engine: 'local',
  };
}
