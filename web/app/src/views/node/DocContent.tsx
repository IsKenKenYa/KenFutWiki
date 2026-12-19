'use client';

import type { CommentInputRef, ImageItem } from '@/components/commentInput';
import { DocWidth } from '@/constant';
import { useBasePath } from '@/hooks';
import { getDocContentSx } from '@/utils/getDocContentSx';
import { useStore } from '@/provider';
import {
  getShareV1CommentList,
  postShareV1Comment,
} from '@/request/ShareComment';
import { ConstsCopySetting, V1ShareNodeDetailResp } from '@/request/types';
import { copyText, findAdjacentDocuments } from '@/utils';
import { Editor, UseTiptapReturn } from '@ctzhian/tiptap';
import { message } from '@ctzhian/ui';
import { Box, alpha } from '@mui/material';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import FolderList from './folderList';
import AdjacentDocNav from './components/AdjacentDocNav';
import DocMetaInfo from './components/DocMetaInfo';
import CommentSection from './components/CommentSection';
import ContentEngagement from '@/features/kenfut/ContentEngagement';
import ContentBreadcrumbs from '@/features/kenfut/ContentBreadcrumbs';
import RawHtmlArticleFrame from '@/features/kenfut/RawHtmlArticleFrame';
import {
  resolveArticleDetailStyle,
  resolveSiteStyle,
} from '@/features/kenfut/themeStyle';
import { getImagePath } from '@/utils/getImagePath';
import type { PageTarget, PublishedContent } from '@/features/kenfut/types';

const DocContent = ({
  info,
  docWidth,
  editorRef,
  commentList: propsCommentList,
  characterCount,
  readingMinutes,
  publishedContent,
  pageTargets,
  articleLayout = false,
}: {
  docWidth?: string;
  info?: V1ShareNodeDetailResp;
  editorRef: UseTiptapReturn;
  commentList?: any[];
  characterCount?: number;
  readingMinutes?: number;
  publishedContent?: PublishedContent;
  pageTargets?: PageTarget[];
  articleLayout?: boolean;
}) => {
  const {
    mobile = false,
    authInfo,
    kbDetail,
    catalogWidth,
    tree,
    themeMode,
  } = useStore();
  const basePath = useBasePath();
  const tComment = useTranslations('comment');
  const tNode = useTranslations('node');
  const [commentLoading, setCommentLoading] = useState(false);
  const docId = info?.id || '';
  const [commentList, setCommentList] = useState<any[]>(propsCommentList ?? []);
  const appDetail = kbDetail?.settings;
  const {
    blogDetailStyle: siteBlogDetailStyle,
    docStyle,
    contentDistinction,
  } = resolveSiteStyle(appDetail?.theme_and_style);
  const blogDetailStyle = resolveArticleDetailStyle(
    publishedContent?.article_style,
    siteBlogDetailStyle,
  );
  const isRawHtml = info?.meta?.content_type === 'raw_html';
  const hideRawHtmlHeader =
    isRawHtml && publishedContent?.raw_html_hide_header !== false;
  const isRawHtmlFullWidth =
    isRawHtml &&
    articleLayout &&
    publishedContent?.raw_html_full_width === true;
  const rawHtmlPadding = publishedContent?.raw_html_padding || 'compact';
  // 隐藏外层标题头时，按 raw_html_padding 收紧或消除外层壳子（NodeClientLayout pt:50px / BlogShell py）带来的顶部白边
  const rawHtmlTopMarginSx = useMemo(() => {
    if (!isRawHtml || !hideRawHtmlHeader || rawHtmlPadding === 'normal') {
      return undefined;
    }
    if (articleLayout) {
      return rawHtmlPadding === 'none'
        ? { mt: { xs: -4, md: -7 } }
        : { mt: { xs: -2, md: -4.5 } };
    }
    if (mobile) {
      return rawHtmlPadding === 'none' ? { mt: -3 } : { mt: -1.5 };
    }
    return rawHtmlPadding === 'none' ? { mt: '-50px' } : { mt: '-34px' };
  }, [isRawHtml, hideRawHtmlHeader, rawHtmlPadding, articleLayout, mobile]);
  const allowRawHtmlScripts = Boolean(
    (appDetail?.theme_and_style as { allow_raw_html_scripts?: boolean })
      ?.allow_raw_html_scripts,
  );
  const isMagazineSplit =
    !isRawHtml &&
    articleLayout &&
    blogDetailStyle === 'magazine' &&
    !!publishedContent?.cover_url;
  const articleMaxWidth = isRawHtml
    ? 1200
    : blogDetailStyle === 'hero' || blogDetailStyle === 'magazine'
      ? 960
      : blogDetailStyle === 'narrow'
        ? 680
        : blogDetailStyle === 'with_toc'
          ? 780
          : 820;
  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm({
    defaultValues: { content: '', name: '' },
  });

  const commentInputRef = useRef<CommentInputRef>(null);
  const [contentFocused, setContentFocused] = useState(false);
  const [commentImages, setCommentImages] = useState<ImageItem[]>([]);

  const adjacentDocs = useMemo(() => {
    if (articleLayout || !tree || !docId || info?.type !== 2) return undefined;
    return findAdjacentDocuments(tree, docId);
  }, [articleLayout, tree, docId, info?.type]);

  const getComment = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const res = await getShareV1CommentList({ id: docId }, { signal });
        setCommentList(res.data ?? []);
      } catch {
        if (!signal?.aborted) message.error(tComment('loadError'));
      }
    },
    [docId, tComment],
  );

  useEffect(() => {
    if (
      docId &&
      info?.kb_id &&
      appDetail?.web_app_comment_settings?.is_enable
    ) {
      const controller = new AbortController();
      void getComment(controller.signal);
      return () => controller.abort();
    }
  }, [
    docId,
    info?.kb_id,
    appDetail?.web_app_comment_settings?.is_enable,
    getComment,
  ]);

  const onSubmit = handleSubmit(
    async (data: { content: string; name: string }) => {
      setCommentLoading(true);
      let token = '';
      try {
        const Cap = (await import('@cap.js/widget')).default;
        const cap = new Cap({ apiEndpoint: `${basePath}/share/v1/captcha/` });
        const solution = await cap.solve();
        token = solution.token;
      } catch {
        message.error(tComment('verifyFailed'));
        setCommentLoading(false);
        return;
      }
      try {
        let imageUrls: string[] = [];
        if (commentImages.length > 0 && commentInputRef.current) {
          imageUrls = await commentInputRef.current.uploadImages();
        }
        await postShareV1Comment({
          content: data.content,
          pic_urls: imageUrls,
          node_id: docId,
          user_name: data.name,
          captcha_token: token,
        });
        getComment();
        reset();
        commentInputRef.current?.clearImages();
        setCommentImages([]);
        message.success(
          appDetail?.web_app_comment_settings?.moderation_enable
            ? tComment('submitPending')
            : tComment('submitSuccess'),
        );
      } catch (error: any) {
        message.error(error.message || tComment('submitFailed'));
      } finally {
        setCommentLoading(false);
      }
    },
  );

  useEffect(() => {
    window.CAP_CUSTOM_WASM_URL =
      window.location.origin + `${basePath}/cap@0.0.6/cap_wasm.min.js`;
  }, [basePath]);

  if (!editorRef || !info) return null;

  const onCopyDocMd = () => {
    let context = editorRef.getMarkdown() || '';
    if (
      kbDetail?.settings?.copy_setting === ConstsCopySetting.CopySettingAppend
    ) {
      context += `\n\n-----------------------------------------\n${tNode('source')} ${typeof window !== 'undefined' ? window.location.href : ''}`;
    }
    copyText(context);
  };

  return (
    <Box
      id='doc-content'
      sx={theme => ({
        wordBreak: 'break-all',
        color: 'text.primary',
        position: 'relative',
        zIndex: 1,
        '& ::selection': {
          backgroundColor: `${alpha(theme.palette.primary.main, 0.2)} !important`,
        },
        ...(articleLayout
          ? {
              width: '100%',
              maxWidth: articleMaxWidth,
              mx: blogDetailStyle === 'with_toc' ? 0 : 'auto',
              flex: 1,
              minWidth: 0,
            }
          : (getDocContentSx({
              docWidth: docWidth || 'full',
              mobile,
              catalogWidth: catalogWidth ?? 260,
            }) as Record<string, unknown>)),
      })}
    >
      {publishedContent && !hideRawHtmlHeader && (
        <ContentBreadcrumbs
          content={publishedContent}
          article={articleLayout}
        />
      )}
      {!hideRawHtmlHeader &&
        (isMagazineSplit ? (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '1fr 1.1fr' },
              gap: { xs: 3, md: 5 },
              alignItems: 'center',
              mb: 5,
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <DocMetaInfo
                info={info}
                characterCount={characterCount}
                readingMinutes={readingMinutes}
                publication={publishedContent}
                showPV={kbDetail?.settings?.stats_setting?.pv_enable === true}
                kbDetailCopySetting={kbDetail?.settings?.copy_setting}
                onCopyDocMd={onCopyDocMd}
                articleLayout={articleLayout}
                docStyle={docStyle}
                contentDistinction={contentDistinction}
              />
              {info?.meta?.summary && (
                <Box
                  sx={{
                    mt: 1,
                    color: 'text.secondary',
                    fontSize: 15,
                    lineHeight: 1.8,
                  }}
                >
                  {info.meta.summary}
                </Box>
              )}
            </Box>
            <Box
              component='img'
              src={getImagePath(publishedContent!.cover_url, basePath)}
              alt=''
              sx={{
                width: '100%',
                maxHeight: 380,
                objectFit: 'cover',
                borderRadius: 3,
                display: 'block',
              }}
            />
          </Box>
        ) : (
          <>
            <DocMetaInfo
              info={info}
              characterCount={characterCount}
              readingMinutes={readingMinutes}
              publication={publishedContent}
              showPV={kbDetail?.settings?.stats_setting?.pv_enable === true}
              kbDetailCopySetting={kbDetail?.settings?.copy_setting}
              onCopyDocMd={onCopyDocMd}
              articleLayout={articleLayout}
              docStyle={docStyle}
              contentDistinction={contentDistinction}
            />

            {publishedContent?.cover_url && (
              <Box
                component='img'
                src={getImagePath(publishedContent.cover_url, basePath)}
                alt=''
                sx={{
                  width: '100%',
                  maxHeight:
                    articleLayout && blogDetailStyle === 'hero' ? 540 : 440,
                  objectFit: 'cover',
                  borderRadius:
                    articleLayout && blogDetailStyle === 'hero' ? 3 : 2,
                  mb: 4,
                }}
              />
            )}
          </>
        ))}

      {info?.meta?.summary && !isMagazineSplit && !hideRawHtmlHeader && (
        <Box
          sx={{
            mb: 6,
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: '10px',
            bgcolor: 'background.paper3',
            p: '20px',
            fontSize: 14,
            lineHeight: '28px',
            backdropFilter: 'blur(5px)',
          }}
        >
          <Box sx={{ fontWeight: 'bold', mb: 2, lineHeight: '22px' }}>
            内容摘要
          </Box>
          <Box>{info?.meta?.summary}</Box>
        </Box>
      )}

      <Box
        className='editor-container'
        sx={{
          mt: hideRawHtmlHeader ? 0 : 6,
          ...rawHtmlTopMarginSx,
          ...(isMagazineSplit && {
            maxWidth: 780,
            mx: 'auto',
          }),
          '.tiptap.ProseMirror': {
            ...(kbDetail?.settings?.copy_setting ===
              ConstsCopySetting.CopySettingDisabled && {
              '.codeblock-wrapper .codeblock-toolbar > :last-child': {
                display: 'none',
              },
            }),
            ...(articleLayout &&
              blogDetailStyle === 'narrow' && {
                fontSize: '17px',
                lineHeight: 1.9,
                '& p': {
                  fontSize: '17px',
                  lineHeight: 1.9,
                },
              }),
            // 暗色模式下覆盖富文本粘贴残留的浅色表格背景与深色文字
            ...(themeMode === 'dark' && {
              '& table tr': {
                backgroundColor: '#141923 !important',
              },
              '& table tr:nth-of-type(2n), & table thead tr': {
                backgroundColor: '#202531 !important',
              },
              '& table th, & table td': {
                backgroundColor: 'transparent !important',
                color: '#ffffff !important',
                borderColor: '#525770 !important',
              },
            }),
            video: {
              width: '100%',
              maxWidth: '100%',
              borderRadius: '10px',
              display: 'block',
              margin: '16px 0',
              backgroundColor: '#000',
            },
            'iframe[src*="player.bilibili.com"], iframe[src*="youtube-nocookie.com"], iframe[src*="youtube.com/embed"], iframe[src*="player.vimeo.com"], iframe[src*="v.qq.com"]':
              {
                width: '100%',
                maxWidth: '100%',
                height: 'auto',
                aspectRatio: '16 / 9',
                borderRadius: '10px',
                border: 0,
                display: 'block',
                margin: '16px 0',
              },
            '.tableWrapper': {
              width:
                docWidth === 'full'
                  ? '100%'
                  : DocWidth[docWidth as keyof typeof DocWidth].value,
              overflowX: 'auto',
              ...(docWidth !== 'full' && { maxWidth: '100%' }),
              ...(mobile && { width: '100%' }),
            },
          },
        }}
      >
        {info.type === 2 &&
          (isRawHtml ? (
            <RawHtmlArticleFrame
              html={info.content || ''}
              title={info.name || ''}
              allowScripts={allowRawHtmlScripts}
              fullWidth={isRawHtmlFullWidth}
            />
          ) : (
            editorRef.editor && <Editor editor={editorRef.editor} />
          ))}
        {info.type === 1 && <FolderList list={info.list} />}
      </Box>

      {publishedContent && (
        <ContentEngagement
          content={publishedContent}
          pages={pageTargets}
          article={articleLayout}
        />
      )}

      {adjacentDocs && (adjacentDocs.prev || adjacentDocs.next) && (
        <AdjacentDocNav
          prev={adjacentDocs.prev}
          next={adjacentDocs.next}
          basePath={basePath}
          hasCommentSection={appDetail?.web_app_comment_settings?.is_enable}
          modern={docStyle === 'modern' || contentDistinction === 'unified'}
        />
      )}

      {appDetail?.web_app_comment_settings?.is_enable && (
        <CommentSection
          commentList={commentList}
          contentFocused={contentFocused}
          control={control}
          errors={errors}
          onSubmit={onSubmit}
          commentLoading={commentLoading}
          commentInputRef={commentInputRef}
          commentImages={commentImages}
          onContentFocus={() => setContentFocused(true)}
          onContentBlur={() => setContentFocused(false)}
          onImagesChange={setCommentImages}
          basePath={basePath}
          showNameInput={!authInfo?.username}
        />
      )}
    </Box>
  );
};

export default DocContent;
