const DIRECT_VIDEO_EXT = /\.(?:mp4|webm|ogg|mov|m4v)(?:[?#].*)?$/i;

const ALLOWED_IFRAME_HOSTS = new Set([
  'player.bilibili.com',
  'www.youtube.com',
  'youtube.com',
  'www.youtube-nocookie.com',
  'player.vimeo.com',
  'v.qq.com',
]);

export function isDirectVideoUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/static-file/')) {
    return DIRECT_VIDEO_EXT.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    return DIRECT_VIDEO_EXT.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function isAllowedVideoIframeSrc(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(
      trimmed.startsWith('//') ? `https:${trimmed}` : trimmed,
    );
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    return ALLOWED_IFRAME_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function resolveVideoEmbed(
  rawUrl: string,
): { kind: 'video' | 'iframe'; src: string } | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (isDirectVideoUrl(trimmed)) {
    return { kind: 'video', src: trimmed };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith('//') ? `https:${trimmed}` : trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (ALLOWED_IFRAME_HOSTS.has(host)) {
    return { kind: 'iframe', src: parsed.toString() };
  }

  // Bilibili 视频页 -> 官方嵌入式播放器
  if (
    host === 'www.bilibili.com' ||
    host === 'bilibili.com' ||
    host === 'm.bilibili.com'
  ) {
    const bvMatch = /\/video\/(BV[0-9A-Za-z]+)/i.exec(parsed.pathname);
    if (bvMatch) {
      return {
        kind: 'iframe',
        src: `https://player.bilibili.com/player.html?bvid=${bvMatch[1]}&high_quality=1&danmaku=0`,
      };
    }
  }

  // YouTube 短链或播放页 -> 官方嵌入式播放器
  if (host === 'youtu.be') {
    const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    if (id) {
      return {
        kind: 'iframe',
        src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`,
      };
    }
  }
  if (
    host === 'www.youtube.com' ||
    host === 'youtube.com' ||
    host === 'm.youtube.com'
  ) {
    const v = parsed.searchParams.get('v');
    if (v) {
      return {
        kind: 'iframe',
        src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v)}`,
      };
    }
  }

  // Vimeo 播放页 -> 官方嵌入式播放器
  if (host === 'vimeo.com' || host === 'www.vimeo.com') {
    const idMatch = /^\/(\d+)/.exec(parsed.pathname);
    if (idMatch) {
      return {
        kind: 'iframe',
        src: `https://player.vimeo.com/video/${idMatch[1]}`,
      };
    }
  }

  return null;
}
