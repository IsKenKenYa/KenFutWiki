import { useBasePath } from '@/hooks';
import { useStore } from '@/provider';
import { isAllowedVideoIframeSrc } from '@/features/kenfut/videoEmbed';
import { addOpacityToColor, copyText } from '@/utils';
import { getImagePath } from '@/utils/getImagePath';
import CheckIcon from '@mui/icons-material/Check';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { Box, Dialog, IconButton, useTheme } from '@mui/material';
import 'katex/dist/katex.min.css';
import { useTranslations } from 'next-intl';
import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import SyntaxHighlighter from 'react-syntax-highlighter';
import { anOldHope } from 'react-syntax-highlighter/dist/esm/styles/hljs';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import MermaidDiagram from './mermaid';
import { IconXiajiantou } from '@panda-wiki/icons';

const CODE_LANG_PATTERN = /language-(\w+)/;
const COPY_RESET_DELAY_MS = 2000;

// 递归提取代码块纯文本，跳过高亮标签与行号节点
const extractCodeText = (node: React.ReactNode): string => {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractCodeText).join('');
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractCodeText(node.props.children);
  }
  return '';
};

const isMermaidCodeBlock = (children: React.ReactNode): boolean => {
  return React.Children.toArray(children).some(child => {
    if (!React.isValidElement<{ className?: string }>(child)) {
      return false;
    }
    const match = CODE_LANG_PATTERN.exec(child.props.className || '');
    return match?.[1] === 'mermaid';
  });
};

interface CodeBlockProps {
  code: string;
  isDark: boolean;
  preProps: React.HTMLAttributes<HTMLPreElement>;
}

const CodeBlock = ({ code, isDark, preProps }: CodeBlockProps) => {
  const theme = useTheme();
  const tCommon = useTranslations('common');
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    copyText(code, () => {
      setCopied(true);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, COPY_RESET_DELAY_MS);
    });
  };

  const label = copied ? tCommon('copied') : tCommon('copy');
  const activeColor = isDark
    ? theme.palette.success.light
    : theme.palette.success.main;

  return (
    <Box
      className='md-code-block'
      sx={{
        position: 'relative',
        '&:hover .md-code-copy-btn, &:focus-within .md-code-copy-btn': {
          opacity: 1,
        },
      }}
    >
      <Box
        component='button'
        type='button'
        className='md-code-copy-btn'
        aria-label={label}
        onClick={handleCopy}
        sx={{
          position: 'absolute',
          top: 8,
          right: 8,
          zIndex: 2,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          px: 1,
          py: 0.5,
          fontSize: '12px',
          lineHeight: 1.2,
          fontFamily: 'inherit',
          borderRadius: '6px',
          border: '1px solid',
          cursor: 'pointer',
          userSelect: 'none',
          opacity: copied ? 1 : 0.6,
          backdropFilter: 'blur(4px)',
          transition:
            'opacity 0.15s ease, background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease',
          // 触摸设备无悬停态，保持更清晰的常驻按钮
          '@media (hover: none)': {
            opacity: copied ? 1 : 0.85,
          },
          ...(isDark
            ? {
                bgcolor: 'rgba(30, 41, 59, 0.82)',
                borderColor: copied ? activeColor : 'rgba(255, 255, 255, 0.16)',
                color: copied ? activeColor : '#e2e8f0',
                '&:hover': {
                  bgcolor: 'rgba(51, 65, 85, 0.95)',
                  borderColor: copied
                    ? activeColor
                    : 'rgba(255, 255, 255, 0.28)',
                  color: copied ? activeColor : '#ffffff',
                },
              }
            : {
                bgcolor: 'rgba(255, 255, 255, 0.88)',
                borderColor: copied ? activeColor : 'rgba(15, 23, 42, 0.14)',
                color: copied ? activeColor : '#334155',
                '&:hover': {
                  bgcolor: '#ffffff',
                  borderColor: copied ? activeColor : 'rgba(15, 23, 42, 0.25)',
                  color: copied ? activeColor : '#0f172a',
                },
              }),
          '&:focus-visible': {
            outline: `2px solid ${theme.palette.primary.main}`,
            outlineOffset: 1,
          },
        }}
      >
        {copied ? (
          <CheckIcon sx={{ fontSize: 14 }} />
        ) : (
          <ContentCopyIcon sx={{ fontSize: 14 }} />
        )}
        <span>{label}</span>
      </Box>
      <pre {...preProps} />
    </Box>
  );
};

interface MarkDownProps {
  loading?: boolean;
  content: string;
}

const MarkDown = ({ loading = false, content }: MarkDownProps) => {
  const theme = useTheme();
  const basePath = useBasePath();
  const { themeMode = 'light' } = useStore();
  const [showThink, setShowThink] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImgSrc, setPreviewImgSrc] = useState('');

  let answer = content;
  if (!answer.includes('\n\n</think>')) {
    const idx = answer.indexOf('\n</think>');
    if (idx !== -1) {
      answer = content.slice(0, idx) + '\n\n</think>' + content.slice(idx + 9);
    }
  }

  if (content.length === 0) return null;

  return (
    <Box
      className={`markdown-body ${themeMode === 'dark' ? 'md-dark' : ''}`}
      sx={{
        fontSize: '14px',
        background: 'transparent',
        '#chat-thinking': {
          display: 'flex',
          alignItems: 'flex-end',
          gap: '16px',
          fontSize: '12px',
          color: 'text.tertiary',
          marginBottom: '40px',
          lineHeight: '20px',
          bgcolor: 'background.paper3',
          padding: '16px',
          cursor: 'pointer',
          borderRadius: '10px',
          div: {
            transition: 'height 0.3s',
            overflow: 'hidden',
            height: showThink ? 'auto' : '60px',
          },
        },
        // LaTeX公式样式
        '.katex': {
          display: 'inline-block',
          fontSize: '24px',
          py: 2,
          color: 'text.primary',
        },
        '.katex-display': {
          textAlign: 'center',
          margin: '1em 0',
          '& > .katex': {
            display: 'inline-block',
            fontSize: '20px',
            py: 2,
            color: 'text.primary',
          },
        },
        // 暗色主题下的LaTeX样式
        ...(themeMode === 'dark' && {
          '.katex': {
            color: theme.palette.text.primary,
          },
          '.katex .mord': {
            color: theme.palette.text.primary,
          },
          '.katex .mrel': {
            color: theme.palette.text.primary,
          },
          '.katex .mop': {
            color: theme.palette.text.primary,
          },
          '.katex .mbin': {
            color: theme.palette.text.primary,
          },
          '.katex .mpunct': {
            color: theme.palette.text.primary,
          },
          '.katex .mopen, .katex .mclose': {
            color: theme.palette.text.primary,
          },
        }),
      }}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks, remarkMath]}
        rehypePlugins={[
          rehypeRaw,
          [
            rehypeSanitize,
            {
              ...defaultSchema,
              tagNames: [
                ...(defaultSchema.tagNames! as string[]),
                'think',
                'error',
                'video',
                'source',
                'iframe',
              ],
              attributes: {
                ...defaultSchema.attributes,
                video: [
                  'src',
                  'poster',
                  'controls',
                  'playsInline',
                  'playsinline',
                  'preload',
                  'width',
                  'height',
                ],
                source: ['src', 'type'],
                iframe: [
                  'src',
                  'title',
                  'width',
                  'height',
                  'allow',
                  'allowFullScreen',
                  'allowfullscreen',
                ],
              },
            },
          ],
          rehypeKatex,
        ]}
        components={{
          // @ts-ignore
          think: (props: React.HTMLAttributes<HTMLElement>) => {
            return (
              <div id='chat-thinking'>
                <div
                  className={!showThink ? 'three-ellipsis' : ''}
                  {...props}
                ></div>
                {!loading && (
                  <IconButton
                    size='small'
                    onClick={() => setShowThink(!showThink)}
                    sx={{
                      bgcolor: 'background.paper3',
                      ':hover': {
                        bgcolor: addOpacityToColor(
                          theme.palette.primary.main,
                          0.1,
                        ),
                        color: theme.palette.primary.main,
                      },
                    }}
                  >
                    <IconXiajiantou
                      sx={{
                        fontSize: 18,
                        flexShrink: 0,
                        transform: showThink
                          ? 'rotate(-180deg)'
                          : 'rotate(0deg)',
                      }}
                    />
                  </IconButton>
                )}
              </div>
            );
          },
          error: (props: React.HTMLAttributes<HTMLElement>) => {
            return <span className='chat-error' {...props}></span>;
          },
          h1: (props: React.HTMLAttributes<HTMLHeadingElement>) => (
            <h2 {...props} />
          ),
          a: ({
            children,
            style,
            ...rest
          }: React.HTMLAttributes<HTMLAnchorElement>) => (
            <a
              {...rest}
              target='_blank'
              rel='noopener noreferrer'
              style={{
                color: theme.palette.primary.main,
                textDecoration: 'underline',
                ...style,
              }}
              onClick={event => {
                const href = event.currentTarget.getAttribute('href') || '';
                if (!/^(?:https?:|mailto:|tel:|#|\/)/i.test(href.trim())) {
                  event.preventDefault();
                }
              }}
            >
              {children}
            </a>
          ),
          video: (props: React.VideoHTMLAttributes<HTMLVideoElement>) => {
            const { src, poster, style, children, ...rest } = props;
            const resolvedSrc =
              typeof src === 'string' ? getImagePath(src, basePath) : src;
            const resolvedPoster =
              typeof poster === 'string'
                ? getImagePath(poster, basePath)
                : poster;
            return (
              <video
                {...rest}
                src={resolvedSrc}
                poster={resolvedPoster}
                controls
                playsInline
                preload={rest.preload || 'metadata'}
                style={{
                  width: '100%',
                  maxWidth: '100%',
                  borderRadius: '10px',
                  margin: '16px 0',
                  display: 'block',
                  backgroundColor: '#000',
                  ...style,
                }}
              >
                {children}
              </video>
            );
          },
          iframe: (props: React.IframeHTMLAttributes<HTMLIFrameElement>) => {
            const { src = '', title, ...rest } = props;
            if (!isAllowedVideoIframeSrc(src)) {
              return null;
            }
            return (
              <Box
                sx={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: '16 / 9',
                  my: 2,
                  borderRadius: '10px',
                  overflow: 'hidden',
                  border: '1px solid',
                  borderColor: 'divider',
                  bgcolor: '#000',
                }}
              >
                <iframe
                  {...rest}
                  src={src}
                  title={title || 'embedded-video'}
                  loading='lazy'
                  allowFullScreen
                  referrerPolicy='strict-origin-when-cross-origin'
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    border: 0,
                  }}
                />
              </Box>
            );
          },
          img: (props: React.ImgHTMLAttributes<HTMLImageElement>) => {
            const { style, alt, src, width, height, ...rest } = props;
            const handleClick = () => {
              setPreviewImgSrc(src as string);
              setPreviewOpen(true);
            };
            return (
              <img
                alt={alt || 'markdown-img'}
                src={src || ''}
                {...rest}
                style={{
                  width: width || 'auto',
                  height: height || 'auto',
                  ...style,
                  borderRadius: '10px',
                  marginLeft: '5px',
                  boxShadow: '0px 0px 3px 1px rgba(0,0,5,0.15)',
                  cursor: 'pointer',
                }}
                onClick={handleClick}
                referrerPolicy='no-referrer'
              />
            );
          },
          pre: (props: React.HTMLAttributes<HTMLPreElement>) => {
            if (isMermaidCodeBlock(props.children)) {
              return <pre {...props} />;
            }
            const code = extractCodeText(props.children).replace(/\n$/, '');
            return (
              <CodeBlock
                code={code}
                isDark={themeMode === 'dark'}
                preProps={props}
              />
            );
          },
          code({
            children,
            className,
            style,
            ...rest
          }: React.HTMLAttributes<HTMLElement>) {
            const match = CODE_LANG_PATTERN.exec(className || '');
            if (match?.[1] === 'mermaid') {
              return <MermaidDiagram chart={String(children)} />;
            }
            return match ? (
              <SyntaxHighlighter
                showLineNumbers
                {...rest}
                language={match[1] || 'bash'}
                style={{ ...anOldHope, hljs: {} }}
                onClick={() => {
                  copyText(String(children).replace(/\n$/, ''));
                }}
              >
                {String(children).replace(/\n$/, '')}
              </SyntaxHighlighter>
            ) : (
              <code
                {...rest}
                className={className}
                onClick={() => {
                  copyText(String(children));
                }}
              >
                {children}
              </code>
            );
          },
        }}
      >
        {answer}
      </ReactMarkdown>
      <Dialog
        sx={{
          '.MuiDialog-paper': {
            maxWidth: '95vw',
            maxHeight: '95vh',
          },
        }}
        open={previewOpen}
        onClose={() => {
          setPreviewOpen(false);
        }}
      >
        <img
          onClick={() => {
            setPreviewOpen(false);
          }}
          src={previewImgSrc}
          alt='preview'
          style={{ width: '100%', height: '100%' }}
        />
      </Dialog>
    </Box>
  );
};

export default MarkDown;
