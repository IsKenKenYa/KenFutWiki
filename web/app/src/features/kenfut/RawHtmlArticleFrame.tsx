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
const DEFAULT_STATIC_HEIGHT = 760;
const MAX_FRAME_HEIGHT = 50000;

// 使用浏览器原生 DOMParser 安全组装 iframe 文档，避免正则匹配 HTML 标签的边界缺陷。
function buildSandboxedSrcDoc(
  rawHtml: string,
  frameId: string,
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
    doc
      .querySelectorAll('script, object, embed, applet')
      .forEach(node => node.remove());
    doc
      .querySelectorAll(
        'meta[http-equiv="refresh" i], meta[http-equiv="content-security-policy" i]',
      )
      .forEach(node => node.remove());
  }

  const head = doc.head || doc.documentElement;
  const baseEl = doc.createElement('base');
  baseEl.setAttribute('target', '_blank');
  head.insertBefore(baseEl, head.firstChild);

  const hostStyle = doc.createElement('style');
  hostStyle.setAttribute('data-kfw-host', '1');
  hostStyle.textContent = 'html,body{margin:0;padding:0;overflow-x:hidden;}';
  head.appendChild(hostStyle);

  // 仅当站点显式允许脚本时注入测量包裹层与高度上报脚本；
  // 测量不受 iframe 视口高度影响的独立容器，避免反馈增高循环。
  if (allowScripts && doc.body) {
    const measureWrap = doc.createElement('div');
    measureWrap.setAttribute('data-kfw-measure', '1');
    measureWrap.setAttribute('style', 'display:flow-root;width:100%;');
    while (doc.body.firstChild) {
      measureWrap.appendChild(doc.body.firstChild);
    }
    doc.body.appendChild(measureWrap);

    const bridge = doc.createElement('script');
    bridge.textContent = `(function(){var id=${JSON.stringify(frameId)};var last=0;var wrap=document.querySelector('[data-kfw-measure="1"]');function report(){if(!wrap)return;var h=Math.ceil(wrap.getBoundingClientRect().height);if(h>0&&h!==last){last=h;parent.postMessage({type:'kfw-raw-html-height',id:id,height:h},'*');}}document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a[href^="#"]'):null;if(!a)return;var targetId=a.getAttribute('href').slice(1);if(!targetId)return;var el=document.getElementById(targetId);if(el){e.preventDefault();el.scrollIntoView({behavior:'smooth'});}});if(typeof ResizeObserver!=='undefined'&&wrap){new ResizeObserver(report).observe(wrap);}window.addEventListener('load',report);setTimeout(report,80);report();})();`;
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
  const [measuredHeight, setMeasuredHeight] = useState<number | null>(null);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    iframe.srcdoc = buildSandboxedSrcDoc(html || '', frameId, allowScripts);
  }, [html, frameId, allowScripts]);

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
      const next = Math.min(
        MAX_FRAME_HEIGHT,
        Math.max(minHeight, Math.ceil(data.height)),
      );
      setMeasuredHeight(prev => (prev === next ? prev : next));
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [allowScripts, frameId, minHeight]);

  // 未开启脚本时彻底不含 allow-scripts，由浏览器沙箱硬性禁止任何脚本执行
  const sandboxValue = allowScripts
    ? 'allow-scripts allow-popups allow-popups-to-escape-sandbox'
    : 'allow-popups allow-popups-to-escape-sandbox';

  const frameHeight = allowScripts
    ? `${measuredHeight ?? Math.max(minHeight, DEFAULT_STATIC_HEIGHT)}px`
    : 'clamp(560px, 78dvh, 960px)';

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
        sandbox={sandboxValue}
        referrerPolicy='no-referrer'
        sx={{
          display: 'block',
          inlineSize: '100%',
          blockSize: frameHeight,
          border: 0,
          backgroundColor: 'transparent',
          overflow: allowScripts ? 'hidden' : 'auto',
        }}
      />
    </Box>
  );
}
