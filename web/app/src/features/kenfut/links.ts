// 使用相对路径：links.ts 会被 Node 测试直接导入，不能依赖 @/ 别名
import { DEFAULT_LOCALE } from '../../i18n/constants.ts';
import type { LinkTarget, PageTarget, PublishedContent } from './types';

export type PageSearchParams = Record<string, string | string[] | undefined>;

// 解码 Next.js 动态路由参数，兼容单次编码与代理/重写产生的双重编码中文路径段。
export const decodeRouteSegment = (raw: string): string => {
  let current = raw;
  for (let i = 0; i < 2; i++) {
    if (!current.includes('%')) break;
    try {
      const decoded = decodeURIComponent(current);
      if (decoded === current) break;
      current = decoded;
    } catch {
      break;
    }
  }
  return current;
};

// 站内路径加语言前缀：默认语言、外部地址与非绝对路径保持原样
export const withLocalePrefix = (path: string, lang?: string) =>
  !lang ||
  lang === DEFAULT_LOCALE ||
  !path.startsWith('/') ||
  path.startsWith('//')
    ? path
    : `/${lang}${path}`;

export const hasNavigation = (
  buttons: { url?: string }[] | undefined,
  page: '/node' | '/blog',
  basePath: string,
  siteURL = '',
) =>
  (buttons || []).some(button => {
    if (!button.url) return false;
    try {
      const url = new URL(button.url, 'https://kenfut.invalid');
      if (
        /^https?:\/\//i.test(button.url) &&
        url.origin !== new URL(siteURL || '/', 'https://kenfut.invalid').origin
      )
        return false;
      const path = url.pathname.replace(/\/$/, '');
      return !url.search && (path === page || path === `${basePath}${page}`);
    } catch {
      return false;
    }
  });

export const localHref = (basePath: string, path: string) => {
  if (/^https?:\/\//i.test(path)) return path;
  if (path.startsWith('//')) return `${basePath}/`;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (
    basePath &&
    (normalized === basePath || normalized.startsWith(`${basePath}/`))
  ) {
    return normalized;
  }
  return `${basePath}${normalized}` || '/';
};

export const withSearchParams = (href: string, params: PageSearchParams) => {
  const url = new URL(href, 'https://kenfut.invalid');
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined) return;
    url.searchParams.delete(key);
    for (const item of Array.isArray(value) ? value : [value]) {
      url.searchParams.append(key, item);
    }
  });
  return url.origin === 'https://kenfut.invalid'
    ? `${url.pathname}${url.search}${url.hash}`
    : url.toString();
};

export const contentHref = (content: PublishedContent, basePath: string) =>
  localHref(
    basePath,
    content.canonical_url ||
      content.url ||
      withLocalePrefix(`/node/${content.node_id || content.id}`, content.lang),
  );

export const resolveTarget = (
  target: LinkTarget,
  basePath: string,
  pages: PageTarget[],
  verifiedURL?: string,
) => {
  let href = '';
  if (verifiedURL !== undefined) {
    href = verifiedURL;
  } else if (target.type === 'node' && target.node_id) {
    href = localHref(basePath, `/node/${encodeURIComponent(target.node_id)}`);
  } else if (target.type === 'site') {
    href = localHref(
      basePath,
      target.page === 'blog' ? '/blog' : target.page === 'docs' ? '/node' : '/',
    );
  } else if (target.type === 'product') {
    href =
      pages.find(
        page =>
          page.target.type === 'product' &&
          page.target.product_id === target.product_id &&
          page.target.page_key === target.page_key,
      )?.url || '';
  } else if (target.type === 'url' && target.url) {
    href = target.url;
  }
  if (!href || href.startsWith('//')) return '';
  try {
    const url = new URL(href, 'https://kenfut.invalid');
    if (
      !['https:', 'http:'].includes(url.protocol) ||
      url.username ||
      url.password
    )
      return '';
    if (verifiedURL === undefined) {
      Object.entries(target.params || {}).forEach(([key, value]) => {
        if (key !== 'kf_click_id') url.searchParams.set(key, value);
      });
    }
    return url.origin === 'https://kenfut.invalid'
      ? `${url.pathname}${url.search}${url.hash}`
      : url.toString();
  } catch {
    return '';
  }
};
