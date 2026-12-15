// Patches tab: what changed and when. Admins add or edit a patch here, so a B patch
// can split the wiki the same hour it drops, without a new version of the site.
import { render } from './markdown.js?v=202612152219';
import { mergePatches, cleanPatch, patchFor } from './patches.js?v=202612152219';
import { CURRENT_SET } from './schema.js?v=202612152219';

const $ = (id) => document.getElementById(id);

/** ISO time -> value for <input type="datetime-local"> in the viewer's own time zone. */
function localInput(iso) {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function createPatchesView({ backend, getMe, banner, busy }) {
  let patches = null;

  async function load() {
    patches = mergePatches(await backend.listPatches());
    return patches;
  }

  function draw() {
    const admin = !!getMe()?.isAdmin;
    const own = patches.filter((p) => p.set === CURRENT_SET).reverse();
    const live = patchFor(CURRENT_SET, Date.now(), patches);
    $('patch-add').hidden = !admin;
    $('patch-list').replaceChildren(...own.map((p) => {
      const card = document.createElement('article');
      card.className = 'card wiki';
      const when = new Date(p.from).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
      const head = document.createElement('div');
      head.className = 'notes-head';
      const h = document.createElement('h2');
      h.textContent = `Patch ${p.name}`;
      const meta = document.createElement('span');
      meta.className = 'muted small';
      meta.textContent = `${p.approx ? 'About ' : ''}${when}${p.name === live ? ' · current' : ''}`;
      head.append(h, meta);
      const body = document.createElement('div');
      body.innerHTML = p.notes ? render(p.notes) : '<p class="muted">No notes yet.</p>';
      const links = document.createElement('p');
      links.className = 'patch-links small';
      const wiki = document.createElement('a');
      wiki.href = `#wiki/patches/${p.name.replace(/\./g, '-')}`;
      wiki.textContent = 'Our games on this patch';
      links.append(wiki);
      if (p.url) {
        const a = document.createElement('a');
        a.href = p.url;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = "Riot's full notes";
        links.append(a);
      }
      if (admin) {
        const edit = document.createElement('button');
        edit.className = 'link small';
        edit.textContent = 'Edit';
        edit.addEventListener('click', () => openForm(p));
        links.append(edit);
      }
      card.append(head, body, links);
      return card;
    }));
  }

  function openForm(p) {
    const f = $('patch-form');
    f.reset();
    $('patch-error').hidden = true;
    $('patch-form-title').textContent = p ? `Edit patch ${p.name}` : 'Add a patch';
    f.name.value = p?.name ?? '';
    f.name.readOnly = !!p; // the name is the id
    f.from.value = localInput(p?.from ?? new Date().toISOString());
    f.fromNa.value = p?.fromNa ? localInput(p.fromNa) : '';
    f.url.value = p?.url ?? '';
    f.notes.value = p?.notes ?? '';
    $('patch-dialog').showModal();
  }

  $('patch-add').addEventListener('click', () => openForm(null));
  $('patch-cancel').addEventListener('click', () => $('patch-dialog').close());
  $('patch-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const fail = (msg) => { $('patch-error').textContent = msg; $('patch-error').hidden = false; };
    let patch;
    try {
      patch = cleanPatch({ name: f.elements.name.value, from: f.elements.from.value, fromNa: f.elements.fromNa.value, url: f.elements.url.value, notes: f.elements.notes.value });
      if (patch.set !== CURRENT_SET) throw new Error(`The site is on Set ${CURRENT_SET}, so the patch must start with ${CURRENT_SET}.`);
      if (!f.elements.name.readOnly && patches.some((p) => p.name === patch.name)) throw new Error(`Patch ${patch.name} is already there. Use Edit on it.`);
    } catch (err) {
      return fail(err.message);
    }
    busy($('patch-save'), async () => {
      try {
        await backend.savePatch(patch);
      } catch (err) {
        return fail(err.message);
      }
      await load();
      $('patch-dialog').close();
      draw();
      banner(`Patch ${patch.name} saved. Press Update wiki to split the games by it.`, true);
    });
  });

  return {
    /** Fresh patch list, also used when the wiki or an export is built. */
    load,
    async show() {
      $('patches').hidden = false;
      document.title = 'Patches · Bot 8 Logbook';
      await load();
      draw();
    },
    hide() {
      $('patches').hidden = true;
    },
  };
}
