/** Turns a note into a file. Word files are real .docx, built from the blocks. */
function save(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const fileName = (t) => (t || 'Untitled').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 60) || 'note';
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function exportNote(kind, title, editor) {
  const name = fileName(title), T = title || 'Untitled';
  if (kind === 'md') return save(new Blob([`# ${T}\n\n${await editor.blocksToMarkdownLossy(editor.document)}`], { type: 'text/markdown;charset=utf-8' }), `${name}.md`);
  if (kind === 'txt') return save(new Blob([`${T}\n\n${editor._tiptapEditor.getText({ blockSeparator: '\n' })}`], { type: 'text/plain;charset=utf-8' }), `${name}.txt`);
  if (kind === 'docx') {
    const { Document, Packer, Paragraph, TextRun, HeadingLevel, LevelFormat } = await import('docx');
    const H = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3];
    const runs = (c) => (Array.isArray(c) ? c : []).flatMap((x) => (x.type === 'link' ? runs(x.content) : [new TextRun({ text: x.text || '', bold: !!x.styles?.bold, italics: !!x.styles?.italic, strike: !!x.styles?.strike, underline: x.styles?.underline ? {} : undefined, font: x.styles?.code ? 'Consolas' : undefined })]));
    const walk = (blocks, level = 0) => blocks.flatMap((b) => {
      const o = { children: runs(b.content), spacing: { after: 120 } };
      if (b.type === 'heading') { o.heading = H[Math.min(b.props.level, 3) - 1]; o.spacing = { before: 240, after: 120 }; }
      if (b.type === 'bulletListItem') o.bullet = { level };
      if (b.type === 'numberedListItem') o.numbering = { reference: 'n', level };
      if (b.type === 'checkListItem') o.children.unshift(new TextRun(b.props.checked ? '☑ ' : '☐ '));
      if (b.type === 'quote') o.indent = { left: 480 };
      return [new Paragraph(o), ...walk(b.children || [], Math.min(level + 1, 4))];
    });
    const levels = [0, 1, 2, 3, 4].map((level) => ({ level, format: LevelFormat.DECIMAL, text: `%${level + 1}.`, style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } } }));
    const doc = new Document({ numbering: { config: [{ reference: 'n', levels }] }, sections: [{ children: [new Paragraph({ text: T, heading: HeadingLevel.TITLE }), ...walk(editor.document)] }] });
    return save(await Packer.toBlob(doc), `${name}.docx`);
  }
  // PDF: the browser's own print engine, so text stays text
  const frame = Object.assign(document.createElement('iframe'), { title: 'Print' });
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
  document.body.append(frame);
  const html = await editor.blocksToHTMLLossy(editor.document);
  frame.srcdoc = `<!doctype html><title>${esc(T)}</title><style>@page{margin:22mm}body{font:11.5pt/1.6 Georgia,serif;color:#111}h1{font:700 26pt/1.15 system-ui;margin:0 0 14pt}h2,h3{font-family:system-ui;margin:16pt 0 6pt}pre,code{font:10pt Consolas,monospace}ul,ol{padding-left:18pt}img{max-width:100%}</style><h1>${esc(T)}</h1>${html}`;
  frame.onload = () => { frame.contentWindow.focus(); frame.contentWindow.print(); setTimeout(() => frame.remove(), 60000); };
}
