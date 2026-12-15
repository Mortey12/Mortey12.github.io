// Display names for units, items, traits and augments.
// Source: Riot's official Data Dragon. From Set 19.1 (Dec 1, 2026) its TFT export
// uses new ids like "DA_19_Ahri"; older sets used "TFT19_Ahri". We handle both and
// fall back to cleaning up the raw id when Data Dragon is missing an entry.

const DDRAGON = 'https://ddragon.leagueoflegends.com';
const names = new Map(); // id -> display name
const itemIcons = new Map(); // item display name -> image URL
let augmentNames = [];

/**
 * Riot id -> readable text. Handles old ids ("TFT19_Ahri", "TFT_Item_GuinsoosRageblade") and the
 * Unreal ids seen in real match data ("DA_Draven18", "DA_HextechGunblade", "DA_18_Greenfather").
 * KEEP IN SYNC with functions/lib/riot.js prettyName().
 */
export function prettyName(apiName) {
  if (!apiName) return '';
  return String(apiName)
    .replace(/^DA_(\d+_)?/i, '')
    .replace(/^TFT\d*_(Item_|Augment_)?/i, '')
    .replace(/^Set\d+_?/i, '')
    .replace(/([A-Za-z])\d+(?=_|$)/, '$1')
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();
}

export const displayName = (id) => names.get(id) ?? prettyName(id);
/** Data Dragon image for an item by its display name, or null. */
export const itemIcon = (name) => itemIcons.get(name) ?? null;
export const getAugmentNames = () => augmentNames;

// Data Dragon descriptions may contain markup; names should not, but strip just in case.
const plain = (s) => String(s ?? '').replace(/<[^>]*>/g, '').trim();

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

let loading = null;
/** Loads names once. Never throws: on failure we keep the cleaned-up ids. */
export function loadGameData() {
  loading ??= (async () => {
    try {
      const [version] = await getJson(`${DDRAGON}/api/versions.json`);
      const base = `${DDRAGON}/cdn/${version}/data/en_US`;
      const files = ['tft-champion', 'tft-item', 'tft-trait', 'tft-augments'];
      const results = await Promise.allSettled(files.map((f) => getJson(`${base}/${f}.json`)));
      results.forEach((r, i) => {
        if (r.status !== 'fulfilled') return;
        const augmentSet = new Set();
        for (const [key, entry] of Object.entries(r.value.data ?? {})) {
          const name = plain(entry?.name);
          if (!name) continue;
          names.set(entry.id ?? key, name);
          names.set(key, name);
          if (files[i] === 'tft-item' && entry.image?.full && !itemIcons.has(name)) {
            itemIcons.set(name, `${DDRAGON}/cdn/${version}/img/tft-item/${encodeURIComponent(entry.image.full)}`);
          }
          if (files[i] === 'tft-augments') augmentSet.add(name);
        }
        if (files[i] === 'tft-augments') augmentNames = [...augmentSet].sort();
      });
      return true;
    } catch {
      loading = null; // allow a retry later
      return false;
    }
  })();
  return loading;
}
