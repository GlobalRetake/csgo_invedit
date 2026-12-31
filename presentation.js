export const CATEGORY_LABELS = {
  weapons: 'Weapons',
  knives: 'Knives',
  gloves: 'Gloves',
  agents: 'Agents',
  stickers: 'Stickers',
  patches: 'Patches',
  music: 'Music Kits',
  containers: 'Containers',
  keys: 'Keys',
  collectibles: 'Collectibles',
  graffiti: 'Graffiti',
  tools: 'Tools',
  other: 'Other',
};

const WEAR_LABELS = [
  [0.07, 'Factory New'],
  [0.15, 'Minimal Wear'],
  [0.38, 'Field-Tested'],
  [0.45, 'Well-Worn'],
  [1.01, 'Battle-Scarred'],
];

const QUALITY_NAMES = {
  1: 'Genuine',
  2: 'Vintage',
  3: '★',
  5: 'Community',
  6: 'Valve',
  7: 'Self-Made',
  9: 'Souvenir',
  12: 'Tournament',
};

const DEFAULT_EQUIP_SLOTS = new Map([
  [1, [2, 3]],
  [2, [2, 3]],
  [3, [2, 3]],
  [4, [2]],
  [7, [2]],
  [8, [2]],
  [9, [2, 3]],
  [10, [3]],
  [11, [2]],
  [13, [2]],
  [14, [2, 3]],
  [16, [3]],
  [17, [2]],
  [19, [2, 3]],
  [23, [2, 3]],
  [24, [2, 3]],
  [25, [2, 3]],
  [26, [2, 3]],
  [27, [3]],
  [28, [2, 3]],
  [29, [2]],
  [30, [2]],
  [31, [2, 3]],
  [32, [3]],
  [33, [2, 3]],
  [34, [3]],
  [35, [2, 3]],
  [36, [2, 3]],
  [38, [3]],
  [39, [2]],
  [40, [2, 3]],
  [43, [2, 3]],
  [44, [2, 3]],
  [45, [2, 3]],
  [46, [2]],
  [47, [2, 3]],
  [48, [3]],
  [49, [2]],
  [57, [2, 3]],
  [59, [2]],
  [60, [3]],
  [61, [3]],
  [63, [2, 3]],
  [64, [2, 3]],
]);

export function normalizeSearch(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9★]+/g, ' ')
    .trim();
}

export function wearLabel(wear) {
  if (typeof wear !== 'number' || Number.isNaN(wear)) return '';
  for (const [max, label] of WEAR_LABELS) {
    if (wear < max) return label;
  }
  return '';
}

export function fallbackGlyph(category) {
  switch (category) {
    case 'knives': return '🔪';
    case 'gloves': return '🧤';
    case 'agents': return '🕵️';
    case 'stickers': return '🏷️';
    case 'patches': return '🛡️';
    case 'music': return '🎵';
    case 'containers': return '📦';
    case 'keys': return '🔑';
    case 'collectibles': return '🏅';
    case 'graffiti': return '🎨';
    case 'tools': return '🛠️';
    default: return '🔫';
  }
}

export class Presentation {
  constructor(catalog) {
    this.catalog = catalog;
    this.cache = new Map();
  }

  item(item) {
    const key = `${item.id}:${item.defIndex}:${item.paintIndex || 0}:${item.quality || 0}:${item.rarity || 0}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const attrs = new Map((item.attributes || []).map(attribute => [attribute.defIndex, attribute.value]));
    const definition = this.catalog.definition(item.defIndex);
    const category = this.catalog.categoryFor(item.defIndex);
    const paintId = attrs.has(6) ? Number(attrs.get(6)) : Number(item.paintIndex || 0);
    const paint = paintId ? this.catalog.paint(paintId) : null;
    const wear = attrs.has(8) ? Number(attrs.get(8)) : null;

    let kitName = '';
    if (item.defIndex === 1209 && attrs.has(113)) {
      kitName = this.catalog.sticker(Number(attrs.get(113)))?.name || '';
    } else if (item.defIndex === 4609 && attrs.has(113)) {
      kitName = this.catalog.patch(Number(attrs.get(113)))?.name || '';
    } else if (item.defIndex === 1314 && attrs.has(166)) {
      kitName = this.catalog.musicKit(Number(attrs.get(166)))?.name || '';
    }

    const base = definition?.name || definition?.internalName || `Definition ${item.defIndex}`;
    const name = paint && paint.id ? `${base} | ${paint.name}` : kitName ? `${base} | ${kitName}` : base;

    const qualityPrefix = QUALITY_NAMES[item.quality] || '';
    const statTrak = attrs.has(80) ? 'StatTrak™' : '';
    const displayName = [qualityPrefix, statTrak, name].filter(Boolean).join(' ');
    const wearText = wearLabel(wear);

    const info = {
      name: displayName,
      baseName: base,
      paintName: paint?.name || kitName || '',
      category,
      categoryLabel: CATEGORY_LABELS[category] || 'Other',
      wear,
      wearLabel: wearText,
      seed: attrs.has(7) ? Number(attrs.get(7)) : null,
      statTrak: attrs.has(80) ? Number(attrs.get(80)) : null,
      customName: item.customName || '',
      rarity: Number(item.rarity || definition?.rarity || 0),
      quality: Number(item.quality || 0),
      search: normalizeSearch([displayName, wearText, item.customName, CATEGORY_LABELS[category]].join(' ')),
    };

    this.cache.set(key, info);
    return info;
  }

  defaultEquipClasses(defIndex) {
    return DEFAULT_EQUIP_SLOTS.get(Number(defIndex)) || [];
  }
}

export function inventoryOrder(a, b) {
  return Number(b.id || 0) - Number(a.id || 0);
}

export function filterInventory(items, presentation, { query = '', category = '' } = {}) {
  const tokens = normalizeSearch(query).split(' ').filter(Boolean);
  return [...items].filter(item => {
    const info = presentation.item(item);
    return (!category || info.category === category) && tokens.every(token => info.search.includes(token));
  }).sort(inventoryOrder);
}

