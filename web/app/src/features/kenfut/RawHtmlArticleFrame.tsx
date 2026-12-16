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
const MAX_FRAME_HEIGHT = 50000;

function generateNonce(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

function isDangerousScheme(raw: string): boolean {
  const normalized = raw.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
  return (
    normalized.startsWith('javascript:') ||
    normalized.startsWith('vbscript:') ||
    normalized.startsWith('data:text/html')
  );
}

function stripUntrustedScripting(root: Document | Element) {
  root
    .querySelectorAll('script, object, embed, applet')
    .forEach(node => node.remove());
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
        // 无脚本模式下移除嵌套 srcdoc，防止嵌套文档绕过限制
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

// 使用浏览器原生 DOMParser 组装沙箱文档：
// 1. 默认无脚本模式下剥离全部用户脚本/事件，并在 <head> 首位注入 CSP script-src 'nonce-...'，
//    仅放行系统自带的极简高度测量脚本，兼顾零用户脚本执行与无缝延长无二层滚动条。
// 2. 测量独立包裹容器 <div data-kfw-measure="1">，避免 iframe 视口高度反向撑大造成增高循环。
function buildSandboxedSrcDoc(
  rawHtml: string,
  frameId: string,
  nonce: string,
  allowScripts: boolean,
): string {
  const parser = new DOMParser();
  const trimmed = (rawHtml || '').trim();
  const isFullDoc = /^<!doctype\s|^<html[\s>]/i.test(trimmed);
  const doc = parser.parseFromString(
    isFullDoc
      ? trimmed
      : `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>${trimmed}</body></html>`,
    'text/html',
  );

  doc.querySelectorAll('base').forEach(node => node.remove());
  if (!allowScripts) {
    stripUntrustedScripting(doc);
  }

  const head = doc.head || doc.documentElement;
  const baseEl = doc.createElement('base');
  baseEl.setAttribute('target', '_blank');
  head.insertBefore(baseEl, head.firstChild);

  if (!allowScripts) {
    const cspMeta = doc.createElement('meta');
    cspMeta.setAttribute('http-equiv', 'Content-Security-Policy');
    cspMeta.setAttribute(
      'content',
      `script-src 'nonce-${nonce}'; object-src 'none'; base-uri 'self'`,
    );
    head.insertBefore(cspMeta, head.firstChild);
  }

  const hostStyle = doc.createElement('style');
  hostStyle.setAttribute('data-kfw-host', '1');
  hostStyle.textContent =
    'html,body{margin:0;padding:0;height:auto!important;min-height:0!important;overflow:hidden!important;}';
  head.appendChild(hostStyle);

  if (doc.body) {
    const measureWrap = doc.createElement('div');
    measureWrap.setAttribute('data-kfw-measure', '1');
    measureWrap.setAttribute('style', 'display:flow-root;width:100%;');
    while (doc.body.firstChild) {
      measureWrap.appendChild(doc.body.firstChild);
    }
    doc.body.appendChild(measureWrap);

    const bridge = doc.createElement('script');
    bridge.setAttribute('nonce', nonce);
    bridge.textContent = `(function(){var id=${JSON.stringify(frameId)};var last=0;var wrap=document.querySelector('[data-kfw-measure="1"]');function report(){if(!wrap)return;var rectH=Math.ceil(wrap.getBoundingClientRect().height);var scrollH=Math.ceil(wrap.scrollHeight);var h=Math.max(rectH,scrollH);if(h>0&&h!==last){last=h;parent.postMessage({type:'kfw-raw-html-height',id:id,height:h},'*');}}document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a[href^="#"]'):null;if(!a)return;var targetId=a.getAttribute('href').slice(1);if(!targetId)return;var el=document.getElementById(targetId);if(el){e.preventDefault();el.scrollIntoView({behavior:'smooth'});}});if(typeof ResizeObserver!=='undefined'&&wrap){new ResizeObserver(report).observe(wrap);}window.addEventListener('load',report);document.querySelectorAll('img').forEach(function(img){if(!img.complete){img.addEventListener('load',report,{once:true});img.addEventListener('error',report,{once:true});}});setTimeout(report,60);setTimeout(report,300);report();})();`;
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
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [measuredHeight, setMeasuredHeight] = useState<number>(minHeight);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const nonce = generateNonce();
    iframe.srcdoc = buildSandboxedSrcDoc(
      html || '',
      frameId,
      nonce,
      allowScripts,
    );
  }, [html, frameId, allowScripts]);

  useEffect(() => {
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
      const next = Math.min(
        MAX_FRAME_HEIGHT,
        Math.max(minHeight, Math.ceil(data.height)),
      );
      setMeasuredHeight(prev => (prev === next ? prev : next));
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [frameId, minHeight]);

  return (
    <Box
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
            }
      }
    >
      <Box
        component='iframe'
        ref={iframeRef}
        title={title || 'Custom HTML content'}
        sandbox='allow-scripts allow-popups allow-popups-to-escape-sandbox'
        referrerPolicy='no-referrer'
        scrolling='no'
        sx={{
          display: 'block',
          inlineSize: '100%',
          blockSize: `${measuredHeight}px`,
          border: 0,
          backgroundColor: 'transparent',
          overflow: 'hidden',
        }}
      />
    </Box>
  );
}
