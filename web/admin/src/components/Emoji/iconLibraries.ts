import { formatIconifyValue, parseIconifyValue } from '@panda-wiki/ui';

export interface OpenIconPack {
  prefix: string;
  name: string;
  license: string;
  defaultEnabled: boolean;
}

export const OPEN_ICON_PACKS: OpenIconPack[] = [
  { prefix: 'lucide', name: 'Lucide', license: 'ISC', defaultEnabled: true },
  { prefix: 'tabler', name: 'Tabler', license: 'MIT', defaultEnabled: true },
  {
    prefix: 'heroicons',
    name: 'Heroicons',
    license: 'MIT',
    defaultEnabled: true,
  },
  { prefix: 'ph', name: 'Phosphor', license: 'MIT', defaultEnabled: true },
  {
    prefix: 'ri',
    name: 'Remix Icon',
    license: 'Apache-2.0',
    defaultEnabled: false,
  },
  {
    prefix: 'mdi',
    name: 'Material (MDI)',
    license: 'Apache-2.0',
    defaultEnabled: false,
  },
  {
    prefix: 'simple-icons',
    name: 'Simple Icons',
    license: 'CC0',
    defaultEnabled: false,
  },
];

export const FEATURED_OPEN_ICONS: Record<string, string[]> = {
  lucide: [
    'folder',
    'folder-open',
    'folder-code',
    'folder-kanban',
    'book-open',
    'book-marked',
    'file-text',
    'file-code',
    'newspaper',
    'pen-line',
    'rocket',
    'sparkles',
    'cpu',
    'terminal',
    'database',
    'server',
    'cloud',
    'shield-check',
    'lock',
    'key-round',
    'globe',
    'compass',
    'layers',
    'layout-grid',
    'bar-chart-3',
    'trending-up',
    'megaphone',
    'message-square',
    'users',
    'settings',
    'wrench',
    'video',
  ],
  tabler: [
    'folder',
    'folder-code',
    'book-2',
    'article',
    'brand-open-source',
    'code',
    'api',
    'webhook',
    'cloud-computing',
    'shield-lock',
    'chart-bar',
    'bulb',
    'compass',
    'flame',
    'news',
    'photo',
  ],
  heroicons: [
    'folder',
    'book-open',
    'document-text',
    'newspaper',
    'code-bracket',
    'command-line',
    'cpu-chip',
    'shield-check',
    'sparkles',
    'rocket-launch',
    'chart-bar',
    'globe-alt',
    'academic-cap',
    'megaphone',
    'cog-6-tooth',
    'cube',
  ],
  ph: [
    'folder-simple',
    'book-open-text',
    'article',
    'code',
    'terminal-window',
    'database',
    'cloud',
    'shield-check',
    'sparkle',
    'rocket-launch',
    'chart-line-up',
    'globe',
    'graduation-cap',
    'megaphone',
    'puzzle-piece',
    'video-camera',
  ],
  ri: [
    'folder-3-line',
    'book-open-line',
    'article-line',
    'code-s-slash-line',
    'terminal-box-line',
    'database-2-line',
    'shield-keyhole-line',
    'rocket-line',
    'sparkling-line',
    'bar-chart-box-line',
    'global-line',
    'megaphone-line',
  ],
  mdi: [
    'folder-outline',
    'book-open-variant-outline',
    'post-outline',
    'code-tags',
    'console',
    'database-outline',
    'shield-check-outline',
    'rocket-launch-outline',
    'creation-outline',
    'chart-box-outline',
    'web',
    'bullhorn-outline',
  ],
  'simple-icons': [
    'github',
    'docker',
    'kubernetes',
    'go',
    'typescript',
    'react',
    'nextdotjs',
    'postgresql',
    'redis',
    'cloudflare',
    'linux',
    'markdown',
  ],
};

const ENABLED_PACKS_STORAGE_KEY = 'kfw-enabled-icon-packs';

export function loadEnabledIconPacks(): string[] {
  try {
    const raw = localStorage.getItem(ENABLED_PACKS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(
          (p): p is string =>
            typeof p === 'string' &&
            OPEN_ICON_PACKS.some(pack => pack.prefix === p),
        );
        if (valid.length > 0) return valid;
      }
    }
  } catch {
    // 忽略损坏的本地存储配置，回退默认启用列表
  }
  return OPEN_ICON_PACKS.filter(p => p.defaultEnabled).map(p => p.prefix);
}

export function saveEnabledIconPacks(prefixes: string[]): void {
  try {
    localStorage.setItem(ENABLED_PACKS_STORAGE_KEY, JSON.stringify(prefixes));
  } catch {
    // 忽略隐私模式写入限制
  }
}

export function getFeaturedIconsForPacks(prefixes: string[]): string[] {
  const result: string[] = [];
  for (const prefix of prefixes) {
    const names = FEATURED_OPEN_ICONS[prefix] || [];
    for (const name of names) {
      result.push(formatIconifyValue(prefix, name));
    }
  }
  return result;
}

export async function searchIconifyIcons(
  query: string,
  prefixes: string[],
  signal?: AbortSignal,
): Promise<string[]> {
  const trimmed = query.trim();
  if (!trimmed || prefixes.length === 0) return [];
  const params = new URLSearchParams({
    query: trimmed,
    limit: '48',
    prefixes: prefixes.join(','),
  });
  const resp = await fetch(
    `https://api.iconify.design/search?${params.toString()}`,
    { signal },
  );
  if (!resp.ok) {
    throw new Error(`Iconify search failed: ${resp.status}`);
  }
  const data = (await resp.json()) as { icons?: unknown };
  if (!Array.isArray(data.icons)) return [];
  const valid: string[] = [];
  for (const item of data.icons) {
    if (typeof item !== 'string') continue;
    const candidate = `icon:${item}`;
    if (parseIconifyValue(candidate)) {
      valid.push(candidate);
    }
  }
  return valid;
}
