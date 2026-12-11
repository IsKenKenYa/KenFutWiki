// 从 HTML、Markdown 或自定义 HTML 正文中提取去重后的图片地址列表，供封面选择使用。
export function extractImagesFromContent(content: string): string[] {
  if (!content) return [];
  const urls: string[] = [];
  const seen = new Set<string>();

  const push = (raw: string) => {
    const cleaned = raw.trim().replace(/^['"]|['"]$/g, '');
    if (!cleaned || seen.has(cleaned)) return;
    if (
      cleaned.startsWith('/static-file/') ||
      cleaned.startsWith('http://') ||
      cleaned.startsWith('https://') ||
      cleaned.startsWith('/')
    ) {
      seen.add(cleaned);
      urls.push(cleaned);
    }
  };

  // HTML <img src="..."> 或 data-src="..."
  const imgTagRegex = /<img\b[^>]*>/gi;
  const srcAttrRegex =
    /\b(?:src|data-src)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi;
  let tagMatch: RegExpExecArray | null;
  while ((tagMatch = imgTagRegex.exec(content)) !== null) {
    srcAttrRegex.lastIndex = 0;
    let attrMatch: RegExpExecArray | null;
    while ((attrMatch = srcAttrRegex.exec(tagMatch[0])) !== null) {
      push(attrMatch[1] || attrMatch[2] || attrMatch[3] || '');
    }
  }

  // Markdown ![alt](url "title")
  const mdImageRegex =
    /!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g;
  let mdMatch: RegExpExecArray | null;
  while ((mdMatch = mdImageRegex.exec(content)) !== null) {
    push(mdMatch[1] || '');
  }

  return urls;
}
