import { normalizeSearch, musicKitDisplayName } from './catalog.js';

export const inventoryOrder = (a, b) => Boolean(b.inventory & 0x40000000) - Boolean(a.inventory & 0x40000000) || b.highId - a.highId;
export function exterior(value) {
  if (value === undefined || String(value).trim() === '') return '';
  const wear = Number(value);
  if (!Number.isFinite(wear)) return '';
  return wear < .07 ? 'Factory New' : wear < .15 ? 'Minimal Wear' : wear < .38 ? 'Field-Tested' : wear < .45 ? 'Well-Worn' : 'Battle-Scarred';
}

export class Presentation {
    constructor(data, catalog) {
    if (!data || typeof data !== 'object' || data.formatVersion !== 1) {
      throw new Error('Unsupported icon manifest.');
    }
    this.data = data;
    this.definitions = data.definitions && typeof data.definitions === 'object' ? data.definitions : {};
    this.paints = data.paints && typeof data.paints === 'object' ? data.paints : {};
    this.stickers = data.stickers && typeof data.stickers === 'object' ? data.stickers : {};
    this.patches = data.patches && typeof data.patches === 'object' ? data.patches : {};
    this.music = data.music && typeof data.music === 'object' ? data.music : {};
    this.images = data.images && typeof data.images === 'object' ? data.images : {};

    for (const url of Object.values(this.images)) {
      if (!isAllowedIconUrl(url)) {
        throw new Error('Invalid icon URL.');
      }
    }

    if (catalog && this.data.catalogSha256 && catalog.sha256 !== this.data.catalogSha256) {
      throw new Error('Icon manifest and catalogue snapshots differ.');
    }
  }

  item(item, record = null) {
    const definition = this.catalog?.definitions.get(item.defIndex);
    const attrs = new Map((item.attributes ?? []).map(a => [a.defIndex, a.value]));
    const category = record?.category ?? definition?.category ?? 'unknown';
    const paint = ['weapons', 'knives', 'gloves'].includes(category) ? this.paint.get(Number(attrs.get(6))) : null;
    const kind = { stickers: 'sticker', graffiti: 'graffiti', patches: 'patch' }[category];
    const kit = kind ? this.kits.get(`${kind}:${Number(attrs.get(113))}`) : category === 'music' ? this.music.get(Number(attrs.get(166))) : null;
    const base = definition?.name || definition?.internalName || `Definition ${item.defIndex}`;
    const name = record?.name || (paint && paint.id ? `${base} | ${paint.name}` : kit?.name ? `${base} | ${kit.name}` : base);
    const [title, ...rest] = name.split(' | ');
    const badges = [];
    if (Number(attrs.get(6)) > 0 && ['weapons', 'knives', 'gloves'].includes(category)) {
      const wear = exterior(attrs.get(8));
      if (wear) badges.push(wear);
    }
    if (attrs.has(80)) badges.push('StatTrak');
    if (!record && (item.inventory & (1 << 30))) badges.push('Unacknowledged');
    if (record && !record.template) badges.push('Unavailable');
    const customName = attrs.get(111) || '';
    const named = !record && customName !== '';
    return {
      name: named ? customName : name, title: named ? customName : title,
      subtitle: named ? '' : rest.join(' | ') || category, category, badges,
      color: this.colors.get(item.rarity ?? record?.rarity) || '#888888',
      search: normalizeSearch([name, customName, definition?.internalName ?? '', item.highId ?? '', item.defIndex, paint?.id ?? kit?.id ?? '', ...[6, 113, 166].map(id => attrs.get(id) ?? '')].join(' ')),
    };
  }
}

export function filterInventory(items, presentation, { query = '', category = '' } = {}) {
  const tokens = normalizeSearch(query).split(' ').filter(Boolean);
  return [...items].filter(item => {
    const info = presentation.item(item);
    return (!category || info.category === category) && tokens.every(token => info.search.includes(token));
  }).sort(inventoryOrder);
}
