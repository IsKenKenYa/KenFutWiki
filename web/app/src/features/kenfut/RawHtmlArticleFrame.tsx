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

function stripUserScriptsForClientDefense(raw: string): string {
  return raw
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(
      /<meta\b[^>]*http-equiv\s*=\s*["']?\s*(?:content-security-policy|refresh)\b[^>]*>/gi,
      '',
    )
    .replace(/<base\b[^>]*>/gi, '');
}

function buildSandboxedSrcDoc(
  rawHtml: string,
  frameId: string,
  nonce: string,
  allowScripts: boolean,
): string {
  const safeBody = allowScripts
    ? rawHtml.replace(/<base\b[^>]*>/gi, '')
    : stripUserScriptsForClientDefense(rawHtml);

  const cspMeta = allowScripts
    ? ''
    : `<meta http-equiv="Content-Security-Policy" content="script-src 'nonce-${nonce}'; object-src 'none'; base-uri 'self'">`;

  const baseAndReset = `${cspMeta}<base target="_blank"><style data-kfw-host="1">html,body{margin:0;padding:0;overflow-x:hidden;}</style>`;

  const bridgeScript = `<script nonce="${nonce}">(function(){var id=${JSON.stringify(frameId)};function report(){var b=document.body,d=document.documentElement;var h=Math.max(b?b.scrollHeight:0,d?d.scrollHeight:0,b?b.offsetHeight:0,d?d.offsetHeight:0);if(h>0){parent.postMessage({type:'kfw-raw-html-height',id:id,height:h},'*');}}document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a[href^="#"]'):null;if(!a)return;var targetId=a.getAttribute('href').slice(1);if(!targetId)return;var el=document.getElementById(targetId);if(el){e.preventDefault();el.scrollIntoView({behavior:'smooth'});}});if(typeof ResizeObserver!=='undefined'){var ro=new ResizeObserver(report);if(document.documentElement)ro.observe(document.documentElement);if(document.body)ro.observe(document.body);}if(typeof MutationObserver!=='undefined'&&document.documentElement){new MutationObserver(report).observe(document.documentElement,{childList:true,subtree:true,attributes:true});}window.addEventListener('load',report);setTimeout(report,60);setTimeout(report,300);report();})();</script>`;

  const lower = safeBody.toLowerCase();
  const isFullDoc = lower.includes('<html') || lower.includes('<!doctype');

  if (!isFullDoc) {
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${baseAndReset}</head><body>${safeBody}${bridgeScript}</body></html>`;
  }

  let doc = safeBody;
  const headMatch = doc.match(/<head\b[^>]*>/i);
  if (headMatch && headMatch.index !== undefined) {
    const insertPos = headMatch.index + headMatch[0].length;
    doc = doc.slice(0, insertPos) + baseAndReset + doc.slice(insertPos);
  } else {
    const htmlMatch = doc.match(/<html\b[^>]*>/i);
    if (htmlMatch && htmlMatch.index !== undefined) {
      const insertPos = htmlMatch.index + htmlMatch[0].length;
      doc =
        doc.slice(0, insertPos) +
        `<head>${baseAndReset}</head>` +
        doc.slice(insertPos);
    } else {
      doc = `${baseAndReset}${doc}`;
    }
  }

  const bodyCloseIdx = doc.toLowerCase().lastIndexOf('</body>');
  if (bodyCloseIdx !== -1) {
    doc = doc.slice(0, bodyCloseIdx) + bridgeScript + doc.slice(bodyCloseIdx);
  } else {
    doc += bridgeScript;
  }
  return doc;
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
  const [height, setHeight] = useState(minHeight);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const bytes = new Uint8Array(12);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    const nonce = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(
      '',
    );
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
        Math.max(minHeight, Math.ceil(data.height) + 4),
      );
      setHeight(next);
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
        sx={{
          display: 'block',
          inlineSize: '100%',
          blockSize: `${height}px`,
          border: 0,
          backgroundColor: 'transparent',
          overflow: 'hidden',
        }}
      />
    </Box>
  );
}
