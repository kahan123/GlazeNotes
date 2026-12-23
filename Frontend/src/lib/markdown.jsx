/** Small, safe Markdown: it builds elements, never HTML strings, so a reply can't run anything. */
const inline = (s, cite) => s.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*|\[\d+\])/g).map((t, i) => {
  if (/^\*\*.+\*\*$/.test(t)) return <strong key={i}>{t.slice(2, -2)}</strong>;
  if (/^`.+`$/.test(t)) return <code key={i}>{t.slice(1, -1)}</code>;
  if (/^\*.+\*$/.test(t)) return <em key={i}>{t.slice(1, -1)}</em>;
  if (cite && /^\[\d+\]$/.test(t)) return <button key={i} type="button" className="cite" onClick={() => cite(+t.slice(1, -1) - 1)} aria-label={`Open source ${t.slice(1, -1)}`}>{t.slice(1, -1)}</button>;
  return t;
});

export default function Markdown({ text = '', cite }) {
  const out = []; let list = null, code = null;
  text.split('\n').forEach((line, i) => {
    if (line.trim().startsWith('```')) { if (code) { out.push(<pre key={i}><code>{code.join('\n')}</code></pre>); code = null; } else code = []; return; }
    if (code) { code.push(line); return; }
    const b = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/);
    if (b) { if (!list) { list = []; out.push(<ul key={i}>{list}</ul>); } list.push(<li key={i}>{inline(b[1], cite)}</li>); return; }
    list = null;
    const h = line.match(/^#{1,4}\s+(.*)/);
    if (h) out.push(<h4 key={i}>{inline(h[1], cite)}</h4>); else if (line.trim()) out.push(<p key={i}>{inline(line, cite)}</p>);
  });
  if (code) out.push(<pre key="end"><code>{code.join('\n')}</code></pre>);
  return <div className="md">{out}</div>;
}
