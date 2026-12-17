// Wiki tab: shows pages built by wiki.js (shared in Firestore) and one shared,
// live-updating notes box per page that the whole group edits.
import { render, splitFrontmatter, pageId } from './markdown.js?v=202612171632';

const $ = (id) => document.getElementById(id);
const toMs = (t) => (typeof t?.toMillis === 'function' ? t.toMillis() : typeof t === 'number' ? t : null);

function ago(ms) {
  if (!ms) return '';
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 36 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
}

/**
 * @param {object} o
 * @param {object} o.backend
 * @param {() => object} o.getMe
 * @param {(msg: string, ok?: boolean) => void} o.banner
 * @param {(btn: HTMLElement, fn: Function) => Promise} o.busy
 * @param {() => Promise<{pages: object[], games: number}>} o.build
 */
export function createWikiView({ backend, getMe, banner, busy, build }) {
  let currentId = null;
  let stopNote = null;
  let note = null; // latest saved note { text, version, ... }
  let editing = false;
  let baseVersion = 0;
  let saving = false; // our own save echoing back is not "someone else changed it"
  let state;
  const cache = new Map();

  async function loadState() {
    state = await backend.wikiState();
    $('wiki-built').textContent = state
      ? `Built ${ago(toMs(state.builtAt))}${state.builtBy ? ` by ${state.builtBy}` : ''} from ${state.games ?? '?'} games`
      : 'Not built yet';
  }

  function renderNote() {
    const text = note?.text ?? '';
    $('wiki-notes-view').innerHTML = text ? render(text) : '<p class="muted">Nothing yet. Write what we think about this, the meta call, things to try.</p>';
    $('wiki-notes-meta').textContent = note ? `Last edited by ${note.updatedByName ?? 'someone'}, ${ago(toMs(note.updatedAt))}` : '';
  }

  function setEditing(on) {
    editing = on;
    $('wiki-notes-edit').hidden = !on;
    $('wiki-notes-hint').hidden = !on;
    $('wiki-notes-cancel').hidden = !on;
    $('wiki-notes-btn').textContent = on ? 'Save' : 'Edit';
    if (on) {
      baseVersion = note?.version ?? 0;
      $('wiki-notes-edit').value = note?.text ?? '';
      $('wiki-notes-edit').focus();
    }
  }

  function watch(id) {
    stopNote?.();
    note = null;
    setEditing(false);
    renderNote();
    stopNote = backend.watchNote(id, (n) => {
      const before = note?.version ?? 0;
      note = n;
      renderNote();
      if (editing && !saving && (n?.version ?? 0) !== before && n?.updatedByName) {
        $('wiki-notes-meta').textContent += ' (changed while you edit)';
      }
    });
  }

  async function show(path, { force = false } = {}) {
    $('wiki').hidden = false;
    const id = pageId(path || 'index');
    if (id === currentId && !force) return;
    currentId = id;
    $('wiki-search').value = '';
    $('wiki-search').hidden = id !== 'index';
    $('wiki-crumb').textContent = id === 'index' ? '' : ` / ${id.split('~')[0]}`;
    const article = $('wiki-page');
    article.innerHTML = '<p class="muted">Loading…</p>';
    if (state === undefined || force) await loadState().catch(() => {});
    let page = cache.get(id);
    if (!page) {
      page = await backend.wikiPage(id).catch((e) => { banner(e.message); return null; });
      if (page) cache.set(id, page);
    }
    if (currentId !== id) return; // user clicked on while loading
    if (!page) {
      article.innerHTML = id === 'index'
        ? '<h2>No wiki yet</h2><p class="muted">Hit <strong>Update wiki</strong> to build it from everyone\'s games and logs.</p>'
        : `<h2>No page yet</h2><p class="muted">Nothing called “${id.replace(/~/g, '/')}” in the last build. <a href="#wiki">Back to the index</a></p>`;
      $('wiki-notes').hidden = id === 'index';
      if (id !== 'index') watch(id);
      return;
    }
    const { meta, body } = splitFrontmatter(page.md);
    const cut = body.indexOf('\n## Our notes');
    let html = render(cut >= 0 ? body.slice(0, cut) : body);
    if (meta.aliases?.length) {
      const also = `<p class="muted small">Auto-named in lobbies as: ${meta.aliases.slice(0, 12).map((a) => a.replace(/[<>&]/g, '')).join(', ')}${meta.aliases.length > 12 ? '…' : ''}</p>`;
      html = html.replace(/<\/h2>/, `</h2>${also}`);
    }
    article.innerHTML = html;
    if (id === 'index') showStrayNotes(article);
    document.title = `${page.title} · Bot 8 Logbook`;
    $('wiki-notes').hidden = false;
    watch(id);
    window.scrollTo(0, 0);
  }

  // Notes belong to a page name. When a comp gets a new name, its old notes would be hard to find.
  async function showStrayNotes(article) {
    const ids = await backend.notedPages().catch(() => []);
    const paths = new Set(state?.paths ?? []);
    const stray = ids.filter((id) => id !== 'index' && !paths.has(id));
    if (!stray.length || currentId !== 'index') return;
    const path = (id) => id.replace(/~/g, '/');
    article.insertAdjacentHTML('beforeend', render(`## Notes on old page names\n\nCopy these to the page with the new name.\n\n${stray.map((id) => `- [[${path(id)}]]`).join('\n')}`));
  }

  function hide() {
    $('wiki').hidden = true;
    stopNote?.();
    stopNote = null;
    currentId = null;
    document.title = 'Bot 8 Logbook';
  }

  // Index search: filters the page lists as you type.
  $('wiki-search').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    for (const li of $('wiki-page').querySelectorAll('li')) li.hidden = q && !li.textContent.toLowerCase().includes(q);
  });

  $('wiki-build').addEventListener('click', (e) => busy(e.currentTarget, async () => {
    const btn = e.currentTarget;
    btn.textContent = 'Building…';
    try {
      const { pages, games } = await build();
      await backend.publishWiki(pages, { builtBy: (getMe()?.displayName ?? 'Member').slice(0, 60), games });
      cache.clear();
      banner(`Wiki updated: ${pages.length} pages from ${games} games.`, true);
      await show(currentId === 'index' ? '' : currentId.replace(/~/g, '/'), { force: true });
    } finally {
      btn.textContent = 'Update wiki';
    }
  }));

  $('wiki-notes-btn').addEventListener('click', (e) => {
    if (!editing) return setEditing(true);
    const text = $('wiki-notes-edit').value.slice(0, 20000);
    busy(e.currentTarget, async () => {
      saving = true;
      try {
        await backend.saveNote(currentId, text, baseVersion, getMe());
        saving = false;
        setEditing(false);
        banner('Notes saved for everyone.', true);
      } catch (err) {
        saving = false;
        if (err.code !== 'conflict') throw err;
        baseVersion = note?.version ?? 0;
        return banner(`${note?.updatedByName ?? 'Someone'} saved these notes while you were writing. Their version is shown above; your text is still in the box. Combine them and save again.`);
      }
    });
  });
  $('wiki-notes-cancel').addEventListener('click', () => setEditing(false));

  return { show, hide };
}
