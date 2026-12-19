'use client';

import { Box } from '@mui/material';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

interface RawHtmlArticleFrameProps {
  html: string;
  title?: string;
  allowScripts?: boolean;
  fullWidth?: boolean;
  minHeight?: number;
}

const MIN_FRAME_HEIGHT = 240;
const FALLBACK_FRAME_HEIGHT = 720;
const MAX_FRAME_HEIGHT = 50000;

function isDangerousScheme(raw: string): boolean {
  const normalized = raw.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
  return (
    normalized.startsWith('javascript:') ||
    normalized.startsWith('vbscript:') ||
    normalized.startsWith('data:text/html')
  );
}

function stripUntrustedScripting(
  root: Document | Element,
  stripIframes = false,
) {
  const blocked = stripIframes
    ? 'script, object, embed, applet, iframe'
    : 'script, object, embed, applet';
  root.querySelectorAll(blocked).forEach(node => node.remove());
  root
    .querySelectorAll(
      'meta[http-equiv="refresh" i], meta[http-equiv="content-security-policy" i]',
    )
    .forEach(node => node.remove());

  root.querySelectorAll('*').forEach(el => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (el.tagName.toLowerCase() === 'iframe' && name === 'srcdoc') {
        el.removeAttribute(attr.name);
        continue;
      }
      if (
        (name === 'href' ||
          name === 'src' ||
          name === 'action' ||
          name === 'formaction' ||
          name === 'xlink:href' ||
          name === 'poster' ||
          name === 'data') &&
        isDangerousScheme(attr.value)
      ) {
        el.removeAttribute(attr.name);
      }
    }
  });
}

function parseUserHtml(rawHtml: string): Document {
  const parser = new DOMParser();
  const trimmed = (rawHtml || '').trim();
  const isFullDoc = /^<!doctype\s|^<html[\s>]/i.test(trimmed);
  return parser.parseFromString(
    isFullDoc
      ? trimmed
      : `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>${trimmed}</body></html>`,
    'text/html',
  );
}

// 组装沙箱 iframe 文档：
// - 无脚本模式：展示 iframe 不含 allow-scripts，由浏览器原生沙箱向所有子框架强制禁止脚本，且不修改 body 子元素结构。
// - 脚本模式：不包裹 body 子元素，通过遍历 body 子元素边界测量内容高度，避免 100vh 反馈循环与选择器失效。
function buildSandboxedSrcDoc(
  rawHtml: string,
  frameId: string,
  allowScripts: boolean,
): string {
  const doc = parseUserHtml(rawHtml);

  doc.querySelectorAll('base').forEach(node => node.remove());
  if (!allowScripts) {
    stripUntrustedScripting(doc, false);
  }

  const head = doc.head || doc.documentElement;
  const baseEl = doc.createElement('base');
  baseEl.setAttribute('target', '_blank');
  head.insertBefore(baseEl, head.firstChild);

  const hostStyle = doc.createElement('style');
  hostStyle.setAttribute('data-kfw-host', '1');
  hostStyle.textContent = 'html,body{margin:0;padding:0;overflow-x:hidden;}';
  head.appendChild(hostStyle);

  if (allowScripts && doc.body) {
    const bridge = doc.createElement('script');
    bridge.setAttribute('data-kfw-bridge', '1');
    bridge.textContent = `(function(){var id=${JSON.stringify(frameId)};var last=0;var reports=0;function measure(){var body=document.body;if(!body)return 0;var top=body.getBoundingClientRect().top;var maxBottom=top;var children=body.children;for(var i=0;i<children.length;i++){var el=children[i];if(el.tagName==='SCRIPT'||el.tagName==='STYLE'||el.tagName==='LINK')continue;var r=el.getBoundingClientRect();if(r.bottom>maxBottom)maxBottom=r.bottom;}var cs=getComputedStyle(body);var pb=parseFloat(cs.paddingBottom)||0;return Math.ceil(Math.max(0,maxBottom-top+pb));}function report(){if(reports>40)return;var h=measure();if(h>0&&h!==last){last=h;reports++;parent.postMessage({type:'kfw-raw-html-height',id:id,height:h},'*');}}document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a[href^="#"]'):null;if(!a)return;var targetId=a.getAttribute('href').slice(1);if(!targetId)return;var el=document.getElementById(targetId);if(el){e.preventDefault();el.scrollIntoView({behavior:'smooth'});}});if(typeof ResizeObserver!=='undefined'&&document.body){new ResizeObserver(report).observe(document.body);}window.addEventListener('load',report);setTimeout(report,80);setTimeout(report,300);report();})();`;
    doc.body.appendChild(bridge);
  }

  return `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
}

export default function RawHtmlArticleFrame({
  html,
  title,
  allowScripts = false,
  fullWidth = false,
  minHeight = MIN_FRAME_HEIGHT,
}: RawHtmlArticleFrameProps) {
  const reactId = useId();
  const frameId = useMemo(
    () => `kfw-frame-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`,
    [reactId],
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const contentKey = `${allowScripts ? '1' : '0'}:${html || ''}`;
  const [measurement, setMeasurement] = useState<{
    key: string;
    height: number;
    truncated: boolean;
  } | null>(null);

  // 写入沙箱 iframe 文档
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    iframe.srcdoc = buildSandboxedSrcDoc(html || '', frameId, allowScripts);
  }, [html, frameId, allowScripts]);

  // 无脚本模式：使用隔离的离线 Shadow DOM 容器测量真实内容高度（宿主视口 vh 恒定、无脚本执行、不改变 iframe DOM 结构）
  useEffect(() => {
    if (allowScripts) return;
    const container = containerRef.current;
    if (!container || typeof ShadowRoot === 'undefined') return;

    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    // all:initial 切断从宿主文档继承的字体/行高，测量根容器只受映射后的作者样式控制
    host.style.cssText =
      'all:initial;position:absolute;top:0;left:0;width:100%;visibility:hidden;pointer-events:none;z-index:-1;overflow:hidden;height:0;';
    container.appendChild(host);

    const shadow = host.attachShadow({ mode: 'closed' });
    const parsed = parseUserHtml(html || '');
    stripUntrustedScripting(parsed, true);
    // 与 buildSandboxedSrcDoc 一致地在 head 末尾补宿主基础重置样式，
    // 保证 html/body 层叠结果与 iframe 内真实渲染完全相同
    const hostStyle = document.createElement('style');
    hostStyle.setAttribute('data-kfw-host', '1');
    hostStyle.textContent = 'html,body{margin:0;padding:0;overflow-x:hidden;}';
    parsed.head.appendChild(hostStyle);

    // wrapper 不写内联样式：html/body/:root 规则会映射到 :host > div，
    // 内联样式（含 all:initial）会覆盖作者声明的行高、字体与内边距，导致测高偏小
    const wrapper = document.createElement('div');

    // 离线测高容器仅用于计算布局高度，剥离外部/同源资源拉取，避免以宿主源携带 Cookie 或 Referer 发起请求；
    // 真实样式与图片由无 allow-same-origin 且带 no-referrer 的沙箱 iframe 独立加载渲染。
    parsed.head.querySelectorAll('style').forEach(styleNode => {
      const cloned = document.createElement('style');
      const strippedCss = (styleNode.textContent || '')
        .replace(/@import\s+[^;]+;/gi, '')
        .replace(/url\(\s*(['"]?)(?!data:)[^)]+\1\s*\)/gi, 'none');
      // 将 html/body/:root 选择器映射到测量根容器，保持与 iframe 内一致的计算样式、
      // 盒模型与自定义属性
      cloned.textContent = strippedCss.replace(
        /(^|[,}\s])(html|body|:root)(?=[\s,{.:#[])/gi,
        '$1:host > div',
      );
      shadow.appendChild(cloned);
    });
    let strippedRemoteMedia = false;
    if (parsed.body) {
      parsed.body
        .querySelectorAll('img, source, video, audio')
        .forEach(mediaEl => {
          for (const attr of ['src', 'srcset', 'poster']) {
            const val = mediaEl.getAttribute(attr);
            if (val && !val.trim().toLowerCase().startsWith('data:')) {
              mediaEl.removeAttribute(attr);
              strippedRemoteMedia = true;
            }
          }
        });
      Array.from(parsed.body.childNodes).forEach(node => {
        wrapper.appendChild(document.importNode(node, true));
      });
    }
    shadow.appendChild(wrapper);

    const updateHeight = () => {
      const wrapRect = wrapper.getBoundingClientRect();
      let maxChildBottom = wrapRect.top;
      Array.from(wrapper.children).forEach(child => {
        const rect = child.getBoundingClientRect();
        if (rect.bottom > maxChildBottom) maxChildBottom = rect.bottom;
      });
      const childSpan = Math.max(0, maxChildBottom - wrapRect.top);
      // 附带 16px 安全余量以吸收跨上下文亚像素与字体渲染差异，避免末行文字被裁切
      const rawH =
        Math.ceil(Math.max(wrapRect.height, wrapper.scrollHeight, childSpan)) +
        16;
      if (rawH <= 16) return;
      // 离屏副本移除远程媒体资源后无法得知图片/视频固有高度，保留 iframe 滚动避免内容被截断
      const isOverLimit = rawH > MAX_FRAME_HEIGHT || strippedRemoteMedia;
      const clamped = Math.min(MAX_FRAME_HEIGHT, Math.max(minHeight, rawH));
      setMeasurement(prev =>
        prev &&
        prev.key === contentKey &&
        prev.height === clamped &&
        prev.truncated === isOverLimit
          ? prev
          : { key: contentKey, height: clamped, truncated: isOverLimit },
      );
    };

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateHeight)
        : null;
    ro?.observe(wrapper);
    ro?.observe(container);

    wrapper.querySelectorAll('img').forEach(img => {
      if (!img.complete) {
        img.addEventListener('load', updateHeight, { once: true });
        img.addEventListener('error', updateHeight, { once: true });
      }
    });

    const t1 = window.setTimeout(updateHeight, 60);
    const t2 = window.setTimeout(updateHeight, 300);
    updateHeight();

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro?.disconnect();
      host.remove();
    };
  }, [html, allowScripts, minHeight, contentKey]);

  // 脚本模式：接收沙箱内上报的内容高度
  useEffect(() => {
    if (!allowScripts) return;
    const handleMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as {
        type?: string;
        id?: string;
        height?: number;
      } | null;
      if (
        !data ||
        data.type !== 'kfw-raw-html-height' ||
        data.id !== frameId ||
        typeof data.height !== 'number' ||
        !Number.isFinite(data.height)
      ) {
        return;
      }
      const rawH = Math.ceil(data.height);
      const isOverLimit = rawH > MAX_FRAME_HEIGHT;
      const next = Math.min(MAX_FRAME_HEIGHT, Math.max(minHeight, rawH));
      setMeasurement(prev =>
        prev &&
        prev.key === contentKey &&
        prev.height === next &&
        prev.truncated === isOverLimit
          ? prev
          : { key: contentKey, height: next, truncated: isOverLimit },
      );
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [allowScripts, frameId, minHeight, contentKey]);

  // 无脚本模式彻底不含 allow-scripts，由浏览器原生沙箱向所有子框架强制禁止脚本
  const sandboxValue = allowScripts
    ? 'allow-scripts allow-popups allow-popups-to-escape-sandbox'
    : 'allow-popups allow-popups-to-escape-sandbox';

  const activeMeasurement =
    measurement && measurement.key === contentKey ? measurement : null;
  // 仅在测量确认正文能完整容纳且未超限时关闭内部滚动，避免正文被截断无法阅读
  const canDisableScroll =
    activeMeasurement !== null && !activeMeasurement.truncated;
  const frameHeight = `${activeMeasurement?.height ?? Math.max(minHeight, FALLBACK_FRAME_HEIGHT)}px`;

  return (
    <Box
      ref={containerRef}
      sx={
        fullWidth
          ? {
              inlineSize: '100dvw',
              maxInlineSize: '100dvw',
              marginInlineStart: 'calc(50% - 50dvw)',
              position: 'relative',
            }
          : {
              inlineSize: '100%',
              position: 'relative',
            }
      }
    >
      <Box
        component='iframe'
        ref={iframeRef}
        title={title || 'Custom HTML content'}
        sandbox={sandboxValue}
        referrerPolicy='no-referrer'
        scrolling={canDisableScroll ? 'no' : 'auto'}
        sx={{
          display: 'block',
          inlineSize: '100%',
          blockSize: frameHeight,
          border: 0,
          backgroundColor: 'transparent',
          overflow: canDisableScroll ? 'hidden' : 'auto',
        }}
      />
    </Box>
  );
}
