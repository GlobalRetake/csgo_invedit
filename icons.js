export const PLACEHOLDER_ICON = './assets/placeholder.svg';

function isAllowedIconUrl(value) {
  if (!value) return true;
  if (typeof value !== 'string') return false;
  if (value.startsWith('./') || value.startsWith('/') || !value.includes('://')) {
    return !value.startsWith('//') && !value.toLowerCase().startsWith('javascript:');
  }
  try {
    const url = new URL(value);
    const allowed = (url.protocol === 'https:' || url.protocol === 'http:') &&
      !url.hostname.endsWith('.local');
    if (!allowed) console.warn('Rejected icon URL:', value);
    return allowed;
  } catch {
    console.warn('Malformed icon URL:', value);
    return false;
  }
}

export class Icons {
  constructor(data) {
    if (!data || typeof data !== 'object' || data.formatVersion !== 1 || !data.images || typeof data.images !== 'object') {
      throw new Error('Unsupported icon manifest.');
    }
    this.data = data;
    const images = data.images;
    for (const url of Object.values(images)) {
      if (!isAllowedIconUrl(url)) {
        throw new Error('Invalid icon URL.');
      }
    }
    this.images = images;
    this.definitions = data.definitions || {};
    this.paints = data.paints || {};
    this.stickers = data.stickers || {};
    this.patches = data.patches || {};
    this.music = data.music || {};
  }

  assertCatalog(catalog) {
    if (this.data.catalogSha256 && catalog?.sha256 && catalog.sha256 !== this.data.catalogSha256) {
      throw new Error('Icon manifest and catalogue snapshots differ.');
    }
  }

  url(path) {
    return path ? this.images[path] || '' : '';
  }

  recordCandidates(record) {
    if (!record) return [];
    const list = [];
    const def = this.definitions[String(record.defIndex)];

    if (record.kind === 'sticker' && record.kitId != null) {
      const sticker = this.stickers[String(record.kitId)];
      if (sticker?.image) list.push(this.url(sticker.image));
    } else if (record.kind === 'patch' && record.kitId != null) {
      const patch = this.patches[String(record.kitId)];
      if (patch?.image) list.push(this.url(patch.image));
    } else if (record.kind === 'music' && record.kitId != null) {
      const kit = this.music[String(record.kitId)];
      if (kit?.image) list.push(this.url(kit.image));
    } else if (record.paintIndex && def?.paints?.[String(record.paintIndex)]) {
      list.push(this.url(def.paints[String(record.paintIndex)]));
    }

    if (def?.image) list.push(this.url(def.image));
    return [...new Set(list.filter(Boolean))];
  }

  candidates(item) {
    if (!item) return [];
    const list = [];
    const attrs = new Map((item.attributes || []).map(a => [a.defIndex, a.value]));
    const def = this.definitions[String(item.defIndex)];

    if (item.defIndex === 1209 && attrs.has(113)) {
      const sticker = this.stickers[String(Number(attrs.get(113)))];
      if (sticker?.image) list.push(this.url(sticker.image));
    } else if (item.defIndex === 4609 && attrs.has(113)) {
      const patch = this.patches[String(Number(attrs.get(113)))];
      if (patch?.image) list.push(this.url(patch.image));
    } else if (item.defIndex === 1314 && attrs.has(166)) {
      const kit = this.music[String(Number(attrs.get(166)))];
      if (kit?.image) list.push(this.url(kit.image));
    }

    const paintIndex = attrs.has(6) ? Number(attrs.get(6)) : Number(item.paintIndex || 0);
    if (paintIndex && def?.paints?.[String(paintIndex)]) {
      list.push(this.url(def.paints[String(paintIndex)]));
    }

    if (def?.image) list.push(this.url(def.image));
    return [...new Set(list.filter(Boolean))];
  }
}

export async function loadIcons(fetcher = globalThis.fetch) {
  const response = await fetcher('./icons.json');
  if (!response.ok) throw new Error(`Icon manifest request failed (HTTP ${response.status}).`);
  return new Icons(await response.json());
}

export function createThumbnail() {
  const img = document.createElement('img');
  img.alt = '';
  img.loading = 'lazy';
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.src = PLACEHOLDER_ICON;
  img.addEventListener('error', () => {
    const queue = img._iconQueue;
    if (Array.isArray(queue) && queue.length > 0) {
      img.src = queue.shift();
    } else if (!img.src.endsWith('placeholder.svg')) {
      img.src = PLACEHOLDER_ICON;
    }
  });
  return img;
}

export function setThumbnail(img, candidates) {
  if (!img) return;
  const list = Array.isArray(candidates) ? [...candidates] : [];
  img._iconQueue = list;
  const next = list.shift() || PLACEHOLDER_ICON;
  if (img.src !== next) {
    img.src = next;
  }
}
