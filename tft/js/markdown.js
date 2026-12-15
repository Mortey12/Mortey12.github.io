// Tiny markdown renderer for the wiki pages we generate (wiki.js) and for notes:
// headings, paragraphs, lists, blockquotes, tables, **bold**, _italic_ and
// [[path|text]] wiki-links. Everything is HTML-escaped first, so notes are safe.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Wiki-link target -> page id used in Firestore and in #wiki/<path> URLs. */
export const pageId = (path) => String(path).replace(/\.md$/, '').replace(/^\/+/, '').replace(/\//g, '~') || 'index';

export function inline(text) {
  return esc(text)
    .replace(/\[\[([^\]|\\]+)(?:\\?\|([^\]]+))?\]\]/g, (_, target, label) =>
      `<a href="#wiki/${encodeURI(target.trim())}">${label ?? target.split('/').pop()}</a>`)
    .replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])_([^_]+)_(?=$|[\s.,)!?:])/g, '$1<em>$2</em>');
}

/** Splits a table row on unescaped pipes. */
function cells(line) {
  const out = [];
  let cur = '';
  const body = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  for (let i = 0; i < body.length; i++) {
    if (body[i] === '\\' && body[i + 1] === '|') { cur += '|'; i++; }
    else if (body[i] === '|') { out.push(cur.trim()); cur = ''; }
    else cur += body[i];
  }
  out.push(cur.trim());
  return out;
}

/** Removes a leading --- frontmatter --- block; returns { meta, body }. */
export function splitFrontmatter(md) {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(md);
  if (!m) return { meta: {}, body: md };
  const meta = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i < 0) continue;
    try { meta[line.slice(0, i).trim()] = JSON.parse(line.slice(i + 1).trim()); } catch { /* not JSON: skip */ }
  }
  return { meta, body: md.slice(m[0].length) };
}

export function render(md) {
  const lines = String(md).replace(/\r/g, '').split('\n');
  const html = [];
  let para = [];
  const flush = () => { if (para.length) html.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) { flush(); continue; }
    if (/^<!--.*-->$/.test(line.trim())) continue;
    let m;
    if ((m = /^(#{1,4})\s+(.*)$/.exec(line))) {
      flush();
      const n = Math.min(m[1].length + 1, 5); // page title = h2 inside the site's layout
      html.push(`<h${n}>${inline(m[2])}</h${n}>`);
    } else if (line.startsWith('|')) {
      flush();
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
      i--;
      const [head, , ...body] = rows;
      html.push('<div class="table-wrap"><table><thead><tr>', ...cells(head).map((c) => `<th>${inline(c)}</th>`), '</tr></thead><tbody>',
        ...body.map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`), '</tbody></table></div>');
    } else if (/^\s*[-*]\s+/.test(line)) {
      flush();
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/, ''));
      i--;
      html.push(`<ul>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</ul>`);
    } else if (line.startsWith('>')) {
      flush();
      html.push(`<blockquote>${inline(line.replace(/^>\s?/, ''))}</blockquote>`);
    } else {
      para.push(line);
    }
  }
  flush();
  return html.join('');
}
