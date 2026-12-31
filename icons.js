import { fallbackGlyph } from './presentation.js';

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

  static async load(url = './data/icons.json') {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Icon manifest HTTP ${response.status}`);
    }
    return new Icons(await response.json());
  }

  validateCatalog(catalog) {
    if (!this.data.catalogSha256 || catalog.sha256 !== this.data.catalogSha256) {
      throw new Error('Icon manifest and catalogue snapshots differ.');
    }
  }

  url(path) {
    return path ? this.images[path] || '' : '';
  }

  forItem(item) {
    if (!item) return { url: '', label: '' };
    const attrs = new Map((item.attributes || []).map(attribute => [attribute.defIndex, attribute.value]));
    const def = this.definitions[String(item.defIndex)];

    if (item.defIndex === 1209 && attrs.has(113)) {
      const sticker = this.stickers[String(Number(attrs.get(113)))];
      const url = this.url(sticker?.image);
      return { url, label: sticker?.name || '' };
    }
    if (item.defIndex === 4609 && attrs.has(113)) {
      const patch = this.patches[String(Number(attrs.get(113)))];
      const url = this.url(patch?.image);
      return { url, label: patch?.name || '' };
    }
    if (item.defIndex === 1314 && attrs.has(166)) {
      const kit = this.music[String(Number(attrs.get(166)))];
      const url = this.url(kit?.image);
      return { url, label: kit?.name || '' };
    }

    const paintIndex = attrs.has(6) ? Number(attrs.get(6)) : 0;
    if (paintIndex && def?.paints && def.paints[String(paintIndex)]) {
      const url = this.url(def.paints[String(paintIndex)]);
      if (url) return { url, label: this.paints[String(paintIndex)]?.name || '' };
    }

    const url = this.url(def?.image);
    return { url, label: def?.name || '' };
  }
}

export function renderIcon(container, icons, item, info) {
  if (!container) return;
  container.replaceChildren();
  const resolved = icons ? icons.forItem(item) : { url: '', label: '' };
  if (resolved.url) {
    const img = document.createElement('img');
    img.src = resolved.url;
    img.alt = info?.name || resolved.label || '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', () => {
      img.src = PLACEHOLDER_ICON;
    }, { once: true });
    container.append(img);
    return;
  }
  const fallback = document.createElement('span');
  fallback.className = 'icon-fallback';
  fallback.textContent = fallbackGlyph(info?.category);
  container.append(fallback);
}

