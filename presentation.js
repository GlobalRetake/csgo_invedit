import { normalizeSearch, musicKitDisplayName } from './catalog.js';

const RARITY_COLORS = {
  0: '#b0c3d9',
  1: '#b0c3d9',
  2: '#5e98d9',
  3: '#4b69ff',
  4: '#8847ff',
  5: '#d32ce6',
  6: '#eb4b4b',
  7: '#e4ae39',
  99: '#ffd700',
};

const QUALITY_LABELS = {
  1: 'Genuine',
  2: 'Vintage',
  3: '★',
  5: 'Community',
  6: 'Valve',
  7: 'Self-Made',
  9: 'Souvenir',
  12: 'Tournament',
};

const WEAR_LABELS = [
  [0.07, 'Factory New'],
  [0.15, 'Minimal Wear'],
  [0.38, 'Field-Tested'],
  [0.45, 'Well-Worn'],
  [1.01, 'Battle-Scarred'],
];

export function wearLabel(wear) {
  if (typeof wear !== 'number' || Number.isNaN(wear)) return '';
  for (const [max, label] of WEAR_LABELS) {
    if (wear < max) return label;
  }
  return '';
}

export class Presentation {
  constructor(catalog) {
    this.catalog = catalog;
    this.paints = new Map();
    this.kits = new Map();
    this.music = new Map();

    if (catalog?.data) {
      for (const variant of [...(catalog.data.variants || []), ...(catalog.variantRecords || [])]) {
        if (variant.paintIndex != null && variant.paintName) {
          this.paints.set(Number(variant.paintIndex), variant.paintName);
        }
        if (variant.kind && variant.kitId != null) {
          this.kits.set(`${variant.kind}:${Number(variant.kitId)}`, variant);
        }
        if (variant.category === 'music' && variant.kitId != null) {
          this.music.set(Number(variant.kitId), variant);
        }
      }
      for (const def of catalog.data.musicDefinitions || []) {
        if (!this.music.has(Number(def.id))) {
          this.music.set(Number(def.id), def);
        }
      }
    }
  }

  item(item = {}, record = null) {
    const attrs = new Map((item.attributes || []).map(a => [Number(a.defIndex), a.value]));
    const defIndex = Number(record?.defIndex ?? item.defIndex ?? 0);
    const definition = this.catalog?.definitions?.get(defIndex);
    const category = record?.category || definition?.category || 'other';

    const paintIndex = record?.paintIndex != null
      ? Number(record.paintIndex)
      : attrs.has(6) ? Number(attrs.get(6)) : Number(item.paintIndex || 0);

    const kind = record?.kind || (defIndex === 1209 ? 'sticker' : defIndex === 4609 ? 'patch' : null);
    const kitId = record?.kitId != null
      ? Number(record.kitId)
      : attrs.has(113) ? Number(attrs.get(113)) : null;

    const kit = kind && kitId != null
      ? this.kits.get(`${kind}:${kitId}`)
      : category === 'music'
        ? this.music.get(record?.kitId != null ? Number(record.kitId) : Number(attrs.get(166)))
        : null;

    const kitName = category === 'music' ? musicKitDisplayName(kit) : kit?.name;
    const paintName = record?.paintName || (paintIndex ? this.paints.get(paintIndex) : '') || '';
    const base = definition?.name || definition?.internalName || record?.name || `Definition ${defIndex}`;

    const name = record?.name || (
      paintName ? `${base} | ${paintName}` :
      kitName && !base.includes(kitName) ? `${base} | ${kitName}` :
      base
    );

    const quality = Number(record?.quality ?? item.quality ?? 0);
    const rarity = Number(record?.rarity ?? item.rarity ?? definition?.rarity ?? 1);
    const isStatTrak = attrs.has(80) || quality === 9 && Boolean(record?.forcedStatTrak);
    const wear = attrs.has(8) ? Number(attrs.get(8)) : null;
    const wearText = wearLabel(wear);

    const badges = [];
    if (QUALITY_LABELS[quality] && !name.startsWith(QUALITY_LABELS[quality])) {
      badges.push(QUALITY_LABELS[quality]);
    }
    if (isStatTrak) badges.push('StatTrak');
    if (wearText) badges.push(wearText);

    const title = paintName || kitName || base;
    const subtitle = paintName || kitName ? base : category;
    const displayName = item.customName ? `"${item.customName}" (${name})` : name;

    return {
      name: displayName,
      title,
      subtitle,
      badges,
      color: RARITY_COLORS[rarity] || RARITY_COLORS[1],
      category,
      search: normalizeSearch([displayName, title, subtitle, category, ...badges].join(' ')),
    };
  }
}

export function inventoryOrder(a, b) {
  return Number(b.highId ?? b.id ?? 0) - Number(a.highId ?? a.id ?? 0);
}

export function filterInventory(items, presentation, { query = '', category = '' } = {}) {
  const tokens = normalizeSearch(query).split(' ').filter(Boolean);
  return [...items].filter(item => {
    const info = presentation.item(item);
    return (!category || info.category === category) && tokens.every(token => info.search.includes(token));
  }).sort(inventoryOrder);
}
