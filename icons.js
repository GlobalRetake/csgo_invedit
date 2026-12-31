export const PLACEHOLDER_ICON = './placeholder.svg';

// Add custom music kit icon URLs (or local paths like './icons/pendulum_slam.png') here
const CUSTOM_KIT_URLS = {
  'music:71': 'https://raw.githubusercontent.com/GlobalRetake/gr-sdk/refs/heads/master/game/gr/pak01/resource/flash/econ/music_kits/slam_01.png',
};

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
    this.kits = data.kits || {};
    this.paint = data.paint || {};
  }

  assertCatalog(catalog) {
    if (this.data.catalogSha256 && catalog?.sha256 && catalog.sha256 !== this.data.catalogSha256) {
      throw new Error('Icon manifest and catalogue snapshots differ.');
    }
  }

  url(path) {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('./') || path.startsWith('/')) {
      return path;
    }
    return this.images[path] || '';
  }

  kitUrl(key) {
    if (!key) return '';
    const path = this.kits[key];
    if (path) return this.url(path);
    return CUSTOM_KIT_URLS[key] || '';
  }

  paintUrls(defIndex, paintIndex, wear = null) {
    if (!defIndex || !paintIndex) return [];
    const entry = this.paint[`${defIndex}:${paintIndex}`] ?? this.paint[String(defIndex)]?.[String(paintIndex)];
    if (!entry) return [];

    const rawPaths = Array.isArray(entry)
      ? entry
      : typeof entry === 'string'
        ? [entry]
        : Object.values(entry);

    const paths = rawPaths.filter(Boolean);
    if (!paths.length) return [];

    let preferredIndex = 0;
    if (typeof wear === 'number' && !Number.isNaN(wear) && paths.length >= 3) {
      preferredIndex = wear < 0.15 ? 0 : wear < 0.45 ? 1 : 2;
    }
    const ordered = [
      paths[preferredIndex],
      ...paths.filter((_, idx) => idx !== preferredIndex),
    ];
    return ordered.map(p => this.url(p)).filter(Boolean);
  }

  recordCandidates(record) {
    if (!record) return [];
    const list = [];
    const def = this.definitions[String(record.defIndex)];

    if (record.kind && record.kitId != null) {
      const u = this.kitUrl(`${record.kind}:${record.kitId}`);
      if (u) list.push(u);
    }
    if (record.category === 'music' && record.kitId != null) {
      const u = this.kitUrl(`music:${record.kitId}`);
      if (u) list.push(u);
    }

    const templatePaint = record.template?.attributes?.find(a => Number(a.defIndex) === 6)?.value;
    const paintIndex = Number(record.paintIndex ?? record.paint ?? record.paintKit ?? templatePaint ?? 0);
    if (paintIndex) {
      list.push(...this.paintUrls(record.defIndex, paintIndex, record.minWear ?? null));
    }

    if (def?.image) list.push(this.url(def.image));
    return [...new Set(list.filter(Boolean))];
  }

  candidates(item) {
    if (!item) return [];
    const list = [];
    const attrs = new Map((item.attributes || []).map(a => [Number(a.defIndex), a.value]));
    const def = this.definitions[String(item.defIndex)];

    if (attrs.has(113)) {
      const kitId = Number(attrs.get(113));
      const kind = item.defIndex === 4609 ? 'patch' : item.defIndex === 1348 || item.defIndex === 1349 ? 'graffiti' : 'sticker';
      const u = this.kitUrl(`${kind}:${kitId}`) || this.kitUrl(`sticker:${kitId}`) || this.kitUrl(`graffiti:${kitId}`);
      if (u) list.push(u);
    }
    if (item.defIndex === 1314 && attrs.has(166)) {
      const u = this.kitUrl(`music:${Number(attrs.get(166))}`);
      if (u) list.push(u);
    }

    const paintIndex = attrs.has(6) ? Number(attrs.get(6)) : Number(item.paintIndex || 0);
    const wear = attrs.has(8) ? Number(attrs.get(8)) : null;
    if (paintIndex) {
      list.push(...this.paintUrls(item.defIndex, paintIndex, wear));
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
  img.loading = 'eager';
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
