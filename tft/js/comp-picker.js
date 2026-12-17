// Comp field with a list: shows known comps, filters while you type, "Add" at the bottom for a new name.
import { normName } from './wiki.js?v=202612171632';

/** Our comps first (most played), then comps seen 2+ times in our lobbies. -> [{ name, hint }] */
export function compOptions(games) {
  const groups = new Map(); // same comp, different spelling -> one option
  const add = (name, ours) => {
    const key = normName(name);
    if (!key || key === 'unknown comp') return;
    if (!groups.has(key)) groups.set(key, { ours: 0, lobby: 0, names: new Map() });
    const g = groups.get(key);
    g[ours ? 'ours' : 'lobby']++;
    g.names.set(name, (g.names.get(name) ?? 0) + (ours ? 1000 : 1)); // our spelling wins
  };
  const seen = new Set();
  for (const g of games) {
    add(g.comp, true);
    if (g.log?.endComp) add(g.log.endComp, true);
    if (seen.has(g.matchId)) continue; // two of us in one lobby: count its boards once
    seen.add(g.matchId);
    for (const b of g.lobby?.boards ?? []) if (!b.member) add(b.comp, false);
  }
  return [...groups.values()]
    .filter((g) => g.ours || g.lobby >= 2)
    .sort((a, b) => b.ours - a.ours || b.lobby - a.lobby)
    .map((g) => ({
      name: [...g.names].sort((a, b) => b[1] - a[1])[0][0],
      hint: g.ours ? `${g.ours} ${g.ours === 1 ? 'game' : 'games'}` : 'seen in lobbies',
    }));
}

/** Options where every typed word fits, in any order: "vay trick" finds "Trickshot Vayne". */
export function filterComps(options, text) {
  const words = normName(text).split(' ').filter(Boolean);
  return options.filter((o) => words.every((w) => normName(o.name).includes(w)));
}

/** The known spelling of a typed name, so "trickshot vayne" doesn't become a second comp. */
export const knownSpelling = (options, text) => options.find((o) => normName(o.name) === normName(text))?.name ?? text;

/** Turns a text input into the picker. `onChange` runs after a pick. */
export function createCompPicker(input, { options, onChange = () => {} }) {
  const list = document.createElement('ul');
  list.className = 'picker-list';
  list.id = `${input.name}-list`;
  list.setAttribute('role', 'listbox');
  list.hidden = true;
  const box = document.createElement('div');
  box.className = 'picker';
  input.replaceWith(box);
  box.append(input, list);
  for (const [k, v] of Object.entries({ role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': list.id, autocomplete: 'off' })) input.setAttribute(k, v);

  let typed = false; // an untouched field shows every comp, not just matches for the suggested name
  let active = -1;

  const items = () => [...list.children].filter((li) => li.getAttribute('role') === 'option');
  function setActive(i) {
    active = i;
    items().forEach((li, n) => li.setAttribute('aria-selected', String(n === i)));
    const li = items()[i];
    if (li) { input.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
  }
  function close() {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    setActive(-1);
  }
  function pick(name) {
    input.value = name;
    typed = false;
    close();
    onChange();
  }
  function row(text, hint, onPick, className = '') {
    const li = document.createElement('li');
    li.setAttribute('role', 'option');
    li.id = `${list.id}-${list.children.length}`;
    li.className = className;
    const name = document.createElement('span');
    name.textContent = text;
    li.append(name);
    if (hint) {
      const h = document.createElement('span');
      h.className = 'muted small';
      h.textContent = hint;
      li.append(h);
    }
    li.addEventListener('pointerdown', (e) => e.preventDefault()); // keep the focus in the field
    li.addEventListener('click', (e) => { e.preventDefault(); onPick(); }); // inside a <label>: no second click on the input
    list.append(li);
  }
  function open() {
    const text = input.value.trim();
    const all = options();
    const shown = typed ? filterComps(all, text) : all;
    list.replaceChildren();
    for (const o of shown) row(o.name, o.hint, () => pick(o.name));
    const isNew = text && !all.some((o) => normName(o.name) === normName(text));
    if (isNew) row(`Add "${text}"`, 'new comp', () => pick(text), 'picker-new');
    else row('Add new…', 'type a name', () => { input.value = ''; typed = true; onChange(); open(); input.focus(); }, 'picker-new');
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    setActive(-1);
  }

  input.addEventListener('focus', () => { typed = false; input.select(); });
  input.addEventListener('click', () => { if (list.hidden) open(); });
  input.addEventListener('input', () => { typed = true; open(); });
  input.addEventListener('blur', close);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.hidden) return open();
      const n = items().length;
      setActive(e.key === 'ArrowDown' ? (active + 1) % n : (active <= 0 ? n : active) - 1);
    } else if (e.key === 'Enter' && !list.hidden) {
      e.preventDefault(); // choose, don't send the form
      if (active >= 0) items()[active].click(); else close();
    } else if (e.key === 'Escape' && !list.hidden) {
      e.preventDefault(); // close the list, not the dialog
      e.stopPropagation();
      close();
    }
  });
  return { refresh: () => { if (!list.hidden) open(); }, close };
}
