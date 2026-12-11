import { redo, undo } from '@codemirror/commands';
import { html } from '@codemirror/lang-html';
import type { EditorView } from '@codemirror/view';
import CodeMirror from '@uiw/react-codemirror';
import { useAppSelector } from '@/store';
import { message } from '@ctzhian/ui';
import {
  Alert,
  Box,
  Button,
  Divider,
  Menu,
  MenuItem,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { importExternalArticle } from './api';

type ViewMode = 'code' | 'split' | 'preview';
type PreviewDevice = 'desktop' | 'tablet' | 'mobile';

interface RawHtmlEditorProps {
  value: string;
  onChange: (next: string) => void;
  title?: string;
}

const STARTER_TEMPLATES: Array<{
  key: 'blank' | 'productLaunch' | 'caseStudy';
  html: string;
}> = [
  {
    key: 'blank',
    html: `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #18181b; background: #fff; }
    .page { max-width: 960px; margin: 0 auto; padding: 48px 24px; }
    h1 { font-size: 36px; line-height: 1.25; margin: 0 0 16px; }
    p { font-size: 16px; line-height: 1.75; color: #52525b; }
  </style>
</head>
<body>
  <section class="page">
    <h1>页面标题</h1>
    <p>在此粘贴或编写完整 HTML 与 CSS 代码，公开站将以沙箱页面形式完整还原排版。</p>
  </section>
</body>
</html>`,
  },
  {
    key: 'productLaunch',
    html: `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111827; background: #ffffff; }
    .hero { padding: 64px 32px; background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color: #f8fafc; border-radius: 16px; }
    .hero-inner { max-width: 820px; margin: 0 auto; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; background: rgba(255,255,255,0.14); font-size: 13px; margin-bottom: 16px; }
    .hero h1 { font-size: 40px; line-height: 1.2; margin: 0 0 16px; }
    .hero p { font-size: 17px; line-height: 1.7; color: #cbd5e1; margin: 0 0 28px; }
    .cta { display: inline-block; padding: 12px 24px; border-radius: 8px; background: #3b82f6; color: #fff; text-decoration: none; font-weight: 600; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 20px; margin-top: 32px; }
    .card { padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; background: #fff; }
    .card h3 { margin: 0 0 8px; font-size: 18px; }
    .card p { margin: 0; font-size: 14px; line-height: 1.65; color: #4b5563; }
  </style>
</head>
<body>
  <section class="hero">
    <div class="hero-inner">
      <span class="badge">新版本发布</span>
      <h1>面向内容与产品团队的新一代工作台</h1>
      <p>在一处完成专题页排版、图文发布与转化引导，开箱即用。</p>
      <a class="cta" href="https://example.test" target="_blank" rel="noopener noreferrer">立即体验</a>
    </div>
  </section>
  <section class="grid">
    <article class="card"><h3>完整保留排版</h3><p>直接粘贴设计稿或 AI 生成的 HTML/CSS 页面，样式与宿主站点完全隔离。</p></article>
    <article class="card"><h3>外链图片转存</h3><p>一键将防盗链远程图片转存至本站静态存储，避免外链失效。</p></article>
    <article class="card"><h3>安全沙箱展示</h3><p>默认禁用未授权脚本并隔离同源会话，兼顾美观与安全。</p></article>
  </section>
</body>
</html>`,
  },
  {
    key: 'caseStudy',
    html: `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #18181b; background: #fff; }
    .wrap { max-width: 1000px; margin: 0 auto; padding: 32px 20px; }
    .split { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 32px; align-items: center; }
    .metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-top: 28px; }
    .metric { padding: 18px; background: #f8fafc; border-radius: 10px; border: 1px solid #e2e8f0; }
    .metric strong { display: block; font-size: 26px; color: #0f172a; }
    .metric span { font-size: 13px; color: #64748b; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="split">
      <div>
        <h1>客户实践案例</h1>
        <p style="line-height:1.8;color:#475569;">展示团队如何借助自定义 HTML 专题页提升内容阅读体验与产品转化率。</p>
      </div>
      <div style="padding:36px;border-radius:14px;background:#f1f5f9;text-align:center;color:#64748b;">
        在此替换为案例配图或产品截图
      </div>
    </div>
    <div class="metrics">
      <div class="metric"><strong>3.2x</strong><span>内容制作效率</span></div>
      <div class="metric"><strong>42%</strong><span>页面停留时长提升</span></div>
      <div class="metric"><strong>100%</strong><span>移动端自适应</span></div>
    </div>
  </div>
</body>
</html>`,
  },
];

function buildPreviewSrcDoc(rawHtml: string): string {
  const trimmed = (rawHtml || '').trim();
  const parser = new DOMParser();
  const isFullDoc = /^<!doctype\s|^<html[\s>]/i.test(trimmed);
  const doc = parser.parseFromString(
    isFullDoc
      ? trimmed
      : `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>${trimmed}</body></html>`,
    'text/html',
  );
  doc
    .querySelectorAll('script, object, embed, applet, base')
    .forEach(node => node.remove());
  doc
    .querySelectorAll(
      'meta[http-equiv="refresh" i], meta[http-equiv="content-security-policy" i]',
    )
    .forEach(node => node.remove());

  const head = doc.head || doc.documentElement;
  const baseEl = doc.createElement('base');
  baseEl.setAttribute('target', '_blank');
  head.insertBefore(baseEl, head.firstChild);

  const styleEl = doc.createElement('style');
  styleEl.setAttribute('data-kfw-preview', '1');
  styleEl.textContent = 'html,body{margin:0;padding:0;}';
  head.appendChild(styleEl);

  return `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
}

export default function RawHtmlEditor({
  value,
  onChange,
  title,
}: RawHtmlEditorProps) {
  const { t } = useTranslation();
  const { kb_id } = useAppSelector(state => state.config);
  const viewRef = useRef<EditorView | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const latestValueRef = useRef(value);
  latestValueRef.current = value;
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [device, setDevice] = useState<PreviewDevice>('desktop');
  const [templateAnchor, setTemplateAnchor] = useState<HTMLElement | null>(
    null,
  );
  const [rehosting, setRehosting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [debouncedHtml, setDebouncedHtml] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedHtml(value), 200);
    return () => window.clearTimeout(timer);
  }, [value]);

  const extensions = useMemo(() => [html()], []);
  const previewSrcDoc = useMemo(
    () => buildPreviewSrcDoc(debouncedHtml || ''),
    [debouncedHtml],
  );

  const handleUndo = () => {
    if (viewRef.current) {
      undo(viewRef.current);
      viewRef.current.focus();
    }
  };

  const handleRedo = () => {
    if (viewRef.current) {
      redo(viewRef.current);
      viewRef.current.focus();
    }
  };

  const handleReadFile = (file: File) => {
    if (!file.name.toLowerCase().match(/\.(html?|htm)$/)) {
      message.warning(t('kenfut.rawHtml.invalidFile'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange(reader.result);
        message.success(t('kenfut.rawHtml.fileLoaded', { name: file.name }));
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleRehostImages = async () => {
    if (!kb_id || !value.trim()) return;
    const submittedValue = value;
    setRehosting(true);
    try {
      const result = await importExternalArticle({
        kb_id,
        html: submittedValue,
        format: 'raw_html',
      });
      if (latestValueRef.current !== submittedValue) {
        message.warning(t('kenfut.rawHtml.rehostSkippedChanged'));
        return;
      }
      if (result.content) {
        onChange(result.content);
      }
      if (result.imported_images === 0 && result.failed_images.length === 0) {
        message.info(t('kenfut.rawHtml.noRemoteImages'));
      } else if (result.failed_images.length > 0) {
        message.warning(
          t('kenfut.rawHtml.rehostPartial', {
            imported: result.imported_images,
            failed: result.failed_images.length,
          }),
        );
      } else {
        message.success(
          t('kenfut.rawHtml.rehostSuccess', {
            imported: result.imported_images,
          }),
        );
      }
    } catch (error) {
      message.error(
        error instanceof Error
          ? error.message
          : t('kenfut.rawHtml.rehostFailed'),
      );
    } finally {
      setRehosting(false);
    }
  };

  const previewWidth =
    device === 'mobile' ? 390 : device === 'tablet' ? 768 : '100%';

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: 'calc(100vh - 150px)',
        minHeight: 540,
        border: '1px solid',
        borderColor: dragging ? 'primary.main' : 'divider',
        borderRadius: 2,
        overflow: 'hidden',
        bgcolor: 'background.paper',
      }}
      onDragOver={event => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={event => {
        event.preventDefault();
        setDragging(false);
        const file = event.dataTransfer.files?.[0];
        if (file) handleReadFile(file);
      }}
    >
      <Stack
        direction='row'
        alignItems='center'
        justifyContent='space-between'
        flexWrap='wrap'
        gap={1}
        sx={{
          px: 1.5,
          py: 1,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.default',
        }}
      >
        <Stack direction='row' alignItems='center' gap={0.75} flexWrap='wrap'>
          <Tooltip title={`${t('kenfut.rawHtml.undo')} (Ctrl/Cmd+Z)`}>
            <span>
              <Button
                size='small'
                variant='outlined'
                disabled={viewMode === 'preview'}
                onClick={handleUndo}
              >
                {t('kenfut.rawHtml.undo')}
              </Button>
            </span>
          </Tooltip>
          <Tooltip title={`${t('kenfut.rawHtml.redo')} (Ctrl/Cmd+Shift+Z)`}>
            <span>
              <Button
                size='small'
                variant='outlined'
                disabled={viewMode === 'preview'}
                onClick={handleRedo}
              >
                {t('kenfut.rawHtml.redo')}
              </Button>
            </span>
          </Tooltip>
          <Divider orientation='vertical' flexItem sx={{ mx: 0.5 }} />
          <Button
            size='small'
            variant='outlined'
            onClick={event => setTemplateAnchor(event.currentTarget)}
          >
            {t('kenfut.rawHtml.templates')}
          </Button>
          <Menu
            anchorEl={templateAnchor}
            open={Boolean(templateAnchor)}
            onClose={() => setTemplateAnchor(null)}
          >
            {STARTER_TEMPLATES.map(tpl => (
              <MenuItem
                key={tpl.key}
                onClick={() => {
                  onChange(tpl.html);
                  setTemplateAnchor(null);
                  message.success(t('kenfut.rawHtml.templateApplied'));
                }}
              >
                {t(`kenfut.rawHtml.template_${tpl.key}`)}
              </MenuItem>
            ))}
          </Menu>
          <Button
            size='small'
            variant='outlined'
            onClick={() => fileInputRef.current?.click()}
          >
            {t('kenfut.rawHtml.uploadFile')}
          </Button>
          <input
            ref={fileInputRef}
            hidden
            type='file'
            accept='.html,.htm,text/html'
            onChange={event => {
              const file = event.target.files?.[0];
              if (file) handleReadFile(file);
              event.target.value = '';
            }}
          />
          <Button
            size='small'
            variant='outlined'
            disabled={rehosting || !value.trim()}
            onClick={() => void handleRehostImages()}
          >
            {rehosting
              ? t('kenfut.rawHtml.rehosting')
              : t('kenfut.rawHtml.rehostImages')}
          </Button>
        </Stack>

        <Stack direction='row' alignItems='center' gap={1} flexWrap='wrap'>
          <ToggleButtonGroup
            size='small'
            exclusive
            value={viewMode}
            onChange={(_, next: ViewMode | null) => {
              if (next) setViewMode(next);
            }}
          >
            <ToggleButton value='code'>
              {t('kenfut.rawHtml.modeCode')}
            </ToggleButton>
            <ToggleButton value='split'>
              {t('kenfut.rawHtml.modeSplit')}
            </ToggleButton>
            <ToggleButton value='preview'>
              {t('kenfut.rawHtml.modePreview')}
            </ToggleButton>
          </ToggleButtonGroup>

          {viewMode !== 'code' && (
            <ToggleButtonGroup
              size='small'
              exclusive
              value={device}
              onChange={(_, next: PreviewDevice | null) => {
                if (next) setDevice(next);
              }}
            >
              <ToggleButton value='desktop'>
                {t('kenfut.rawHtml.deviceDesktop')}
              </ToggleButton>
              <ToggleButton value='tablet'>
                {t('kenfut.rawHtml.deviceTablet')}
              </ToggleButton>
              <ToggleButton value='mobile'>
                {t('kenfut.rawHtml.deviceMobile')}
              </ToggleButton>
            </ToggleButtonGroup>
          )}
        </Stack>
      </Stack>

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns:
            viewMode === 'split' ? { xs: '1fr', lg: '1fr 1fr' } : '1fr',
        }}
      >
        <Box
          sx={{
            display: viewMode === 'preview' ? 'none' : 'block',
            minHeight: 0,
            overflow: 'auto',
            borderRight: viewMode === 'split' ? '1px solid' : 'none',
            borderColor: 'divider',
            '& .cm-editor': {
              height: '100%',
              fontSize: '13px',
            },
          }}
        >
          <CodeMirror
            value={value}
            height='100%'
            extensions={extensions}
            onChange={next => onChange(next)}
            onCreateEditor={view => {
              viewRef.current = view;
            }}
            placeholder={t('kenfut.rawHtml.placeholder')}
            basicSetup={{
              lineNumbers: true,
              foldGutter: true,
              highlightActiveLine: true,
              autocompletion: true,
              closeBrackets: true,
            }}
          />
        </Box>

        {viewMode !== 'code' && (
          <Box
            sx={{
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              bgcolor: '#f5f6f8',
              overflow: 'auto',
            }}
          >
            <Alert
              severity='info'
              sx={{
                py: 0,
                px: 1.5,
                borderRadius: 0,
                fontSize: 12,
                borderBottom: '1px solid',
                borderColor: 'divider',
              }}
            >
              {t('kenfut.rawHtml.previewNotice')}
            </Alert>
            <Box
              sx={{
                flex: 1,
                p: device === 'desktop' ? 0 : 2,
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'stretch',
                minHeight: 0,
              }}
            >
              {debouncedHtml.trim() ? (
                <Box
                  component='iframe'
                  title={title || t('kenfut.rawHtml.modePreview')}
                  srcDoc={previewSrcDoc}
                  sandbox='allow-popups allow-popups-to-escape-sandbox'
                  referrerPolicy='no-referrer'
                  sx={{
                    width: previewWidth,
                    maxWidth: '100%',
                    height: '100%',
                    minHeight: 420,
                    border: device === 'desktop' ? 0 : '1px solid',
                    borderColor: 'divider',
                    borderRadius: device === 'desktop' ? 0 : 2,
                    bgcolor: '#fff',
                  }}
                />
              ) : (
                <Stack
                  alignItems='center'
                  justifyContent='center'
                  sx={{ p: 4, color: 'text.secondary' }}
                >
                  <Typography variant='body2'>
                    {t('kenfut.rawHtml.emptyPreview')}
                  </Typography>
                </Stack>
              )}
            </Box>
          </Box>
        )}
      </Box>
    </Box>
  );
}
