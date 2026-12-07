import type {
  BlogDetailStyle,
  BlogListStyle,
  ContentDistinction,
  DocStyle,
  ThemeAndStyleSetting,
} from '@/assets/type';

export interface ResolvedSiteStyle {
  blogListStyle: BlogListStyle;
  blogDetailStyle: BlogDetailStyle;
  docStyle: DocStyle;
  contentDistinction: ContentDistinction;
}

const BLOG_LIST_STYLES = new Set<BlogListStyle>([
  'cards',
  'editorial',
  'list',
  'masonry',
]);
const BLOG_DETAIL_STYLES = new Set<BlogDetailStyle>([
  'clean',
  'with_toc',
  'hero',
  'magazine',
  'narrow',
]);
const DOC_STYLES = new Set<DocStyle>(['classic', 'modern']);
const CONTENT_DISTINCTIONS = new Set<ContentDistinction>([
  'strong',
  'balanced',
  'unified',
]);

// 将站点外观配置归一化为确定的展示预设，未配置或未知值使用默认预设。
export function resolveSiteStyle(
  setting?: Partial<ThemeAndStyleSetting> | null,
): ResolvedSiteStyle {
  const blogListStyle =
    setting?.blog_list_style && BLOG_LIST_STYLES.has(setting.blog_list_style)
      ? setting.blog_list_style
      : 'cards';
  const blogDetailStyle =
    setting?.blog_detail_style &&
    BLOG_DETAIL_STYLES.has(setting.blog_detail_style)
      ? setting.blog_detail_style
      : 'clean';
  const docStyle =
    setting?.doc_style && DOC_STYLES.has(setting.doc_style)
      ? setting.doc_style
      : 'classic';
  const contentDistinction =
    setting?.content_distinction &&
    CONTENT_DISTINCTIONS.has(setting.content_distinction)
      ? setting.content_distinction
      : 'balanced';

  return {
    blogListStyle,
    blogDetailStyle,
    docStyle,
    contentDistinction,
  };
}

// 解析单篇文章最终生效的正文样式：文章单独配置优先于站点默认配置。
export function resolveArticleDetailStyle(
  articleStyle: string | undefined | null,
  siteStyle: BlogDetailStyle,
): BlogDetailStyle {
  if (articleStyle && BLOG_DETAIL_STYLES.has(articleStyle as BlogDetailStyle)) {
    return articleStyle as BlogDetailStyle;
  }
  return siteStyle;
}
