'use client';

import DocFab from '@/components/docFab';
import DocSkeleton from '@/components/docSkeleton';
import ErrorComponent from '@/components/error';
import ScrollToTopFab from '@/components/scrollToTopFab';
import { useBasePath } from '@/hooks/useBasePath';
import { getDocContentSx } from '@/utils/getDocContentSx';
import useCopy from '@/hooks/useCopy';
import { estimateReadingMinutes } from '@/utils/readingTime';
import { useStore } from '@/provider';
import { ConstsCopySetting } from '@/request/types';
import { TocList, useTiptap } from '@ctzhian/tiptap';
import { Alert, Box } from '@mui/material';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import DocAnchor from './DocAnchor';
import DocContent from './DocContent';
import ReadingProgressBar from '@/features/kenfut/ReadingProgressBar';
import {
  resolveArticleDetailStyle,
  resolveSiteStyle,
} from '@/features/kenfut/themeStyle';
import type { PageTarget, PublishedContent } from '@/features/kenfut/types';

const Doc = ({
  node,
  error,
  publishedContent,
  pageTargets,
  articleLayout = false,
  publicationError,
}: {
  node?: any;
  publishedContent?: PublishedContent;
  pageTargets?: PageTarget[];
  articleLayout?: boolean;
  publicationError?: string;
  error?: Partial<Error> & { digest?: string } & { code?: number | string };
}) => {
  const { kbDetail, mobile, catalogWidth } = useStore();
  const tNode = useTranslations('node');
  const [loading, setLoading] = useState(true);
  const [headings, setHeadings] = useState<TocList>([]);
  const [characterCount, setCharacterCount] = useState(0);
  const [readingMinutes, setReadingMinutes] = useState(0);
  const pathname = usePathname();
  const isMarkdown = useMemo(() => {
    return node?.meta?.content_type === 'md';
  }, [node?.meta?.content_type]);
  const isRawHtml = useMemo(() => {
    return node?.meta?.content_type === 'raw_html';
  }, [node?.meta?.content_type]);
  const baseUrl = useBasePath();
  const editorRef = useTiptap({
    content: isRawHtml ? '' : node?.content || '',
    editable: false,
    contentType: isMarkdown ? 'markdown' : 'html',
    immediatelyRender: false,
    baseUrl: baseUrl,
    onTocUpdate: (toc: TocList) => {
      setHeadings(toc);
    },
    onBeforeCreate: () => {
      if (!isRawHtml) setLoading(true);
    },
    onCreate: ({ editor }) => {
      setLoading(false);
      setCharacterCount((editor.storage as any).characterCount.characters());
    },
  });

  const docWidth = useMemo(() => {
    if (articleLayout) return 'full';
    return kbDetail?.settings?.theme_and_style?.doc_width || 'full';
  }, [articleLayout, kbDetail]);

  const {
    blogDetailStyle: siteBlogDetailStyle,
    docStyle,
    contentDistinction,
  } = useMemo(
    () => resolveSiteStyle(kbDetail?.settings?.theme_and_style),
    [kbDetail?.settings?.theme_and_style],
  );
  const effectiveBlogDetailStyle = useMemo(
    () =>
      resolveArticleDetailStyle(
        publishedContent?.article_style,
        siteBlogDetailStyle,
      ),
    [publishedContent?.article_style, siteBlogDetailStyle],
  );
  const showArticleToc =
    articleLayout &&
    !mobile &&
    !isRawHtml &&
    effectiveBlogDetailStyle === 'with_toc';
  const modernAnchor =
    docStyle === 'modern' || contentDistinction === 'unified';

  useCopy({
    mode:
      kbDetail?.settings?.copy_setting !== ConstsCopySetting.CopySettingDisabled
        ? 'allow'
        : 'disable',
    blockContextMenuWhenDisabled: false,
    suffix:
      kbDetail?.settings?.copy_setting === ConstsCopySetting.CopySettingAppend
        ? `\n\n-----------------------------------------\n${tNode('source')} ${typeof window !== 'undefined' ? window.location.href : ''}`
        : '',
  });

  useEffect(() => {
    if (isRawHtml) {
      setLoading(false);
      setHeadings([]);
      return;
    }
    if (!node || !editorRef.editor) return;

    const frame = requestAnimationFrame(() => {
      setHeadings([]);
      editorRef.setContent(
        node?.content || '',
        isMarkdown ? 'markdown' : 'html',
      );
      if (node?.type === 2) {
        setCharacterCount(
          (editorRef.editor.storage as any).characterCount.characters(),
        );
        setReadingMinutes(estimateReadingMinutes(editorRef.editor.getText()));
      } else {
        setCharacterCount(0);
        setReadingMinutes(0);
      }
    });
    return () => cancelAnimationFrame(frame);
    // Synchronize the editor instance, not the changing hook wrapper.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorRef.editor, isMarkdown, node]);

  useEffect(() => {
    document.querySelector('#scroll-container')?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <>
      {error ? (
        <Box
          sx={{
            height: '100%',
            ...getDocContentSx({
              docWidth,
              mobile: mobile ?? false,
              catalogWidth: catalogWidth ?? 260,
              variant: 'error',
            }),
          }}
        >
          <ErrorComponent error={error} />
        </Box>
      ) : (
        <>
          {node?.type === 2 && (
            <ReadingProgressBar
              scrollContainerId={articleLayout ? 'window' : 'scroll-container'}
            />
          )}
          {publicationError && (
            <Alert severity='info'>{publicationError}</Alert>
          )}
          {loading && !isRawHtml ? (
            <Box
              sx={
                articleLayout
                  ? { width: '100%', maxWidth: 880, mx: 'auto' }
                  : getDocContentSx({
                      docWidth,
                      mobile: mobile ?? false,
                      catalogWidth: catalogWidth ?? 260,
                    })
              }
            >
              <DocSkeleton showSummary={node?.type === 2} />
            </Box>
          ) : showArticleToc ? (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'center',
                gap: 6,
                width: '100%',
              }}
            >
              <DocContent
                info={node}
                docWidth={docWidth}
                editorRef={editorRef}
                characterCount={characterCount}
                readingMinutes={readingMinutes}
                publishedContent={publishedContent}
                pageTargets={pageTargets}
                articleLayout={articleLayout}
              />
              <DocAnchor
                headings={headings}
                scrollContainerId='window'
                modern={modernAnchor}
              />
            </Box>
          ) : (
            <DocContent
              info={node}
              docWidth={docWidth}
              editorRef={editorRef}
              characterCount={characterCount}
              readingMinutes={readingMinutes}
              publishedContent={publishedContent}
              pageTargets={pageTargets}
              articleLayout={articleLayout}
            />
          )}
          {!mobile && !articleLayout && !isRawHtml && (
            <DocAnchor headings={headings} modern={modernAnchor} />
          )}
          {!articleLayout && <DocFab nodeId={node?.id} />}
          {!articleLayout && <ScrollToTopFab />}
        </>
      )}
    </>
  );
};

export default Doc;
