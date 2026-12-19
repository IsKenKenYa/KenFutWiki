import { ContentMetadataButton } from '@/features/kenfut/ContentMetadataEditor';
import EditorArticleImport from '@/features/kenfut/EditorArticleImport';
import EditorPageLink from '@/features/kenfut/EditorPageLink';
import EditorVideoInsert from '@/features/kenfut/EditorVideoInsert';
import RawHtmlEditor from '@/features/kenfut/RawHtmlEditor';
import { uploadFile } from '@/api';
import Emoji from '@/components/Emoji';
import { BUSINESS_VERSION_PERMISSION } from '@/constant/version';
import { postApiV1CreationTabComplete, putApiV1NodeDetail } from '@/request';
import { V1NodeDetailResp } from '@/request/types';
import { useAppSelector } from '@/store';
import { completeIncompleteLinks } from '@/utils';
import {
  EditorMarkdown,
  MarkdownEditorRef,
  TocList,
  useTiptap,
  UseTiptapReturn,
} from '@ctzhian/tiptap';
import { message } from '@ctzhian/ui';
import { Box, Stack, TextField, Tooltip } from '@mui/material';
import {
  IconAShijian2,
  IconDJzhinengzhaiyao,
  IconTianjiawendang,
  IconZiti,
} from '@panda-wiki/icons';
import IconPageview1 from '@panda-wiki/icons/IconPageview1';
import dayjs from 'dayjs';
import { debounce } from 'lodash-es';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import {
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from 'react-router-dom';
import { WrapContext } from '..';
import AIGenerate from './AIGenerate';
import FullTextEditor from './FullTextEditor';
import Header from './Header';
import Summary from './Summary';
import Toc from './Toc';
import Toolbar from './Toolbar';

interface WrapProps {
  detail: V1NodeDetailResp;
}

const Wrap = ({ detail: defaultDetail }: WrapProps) => {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { license } = useAppSelector(state => state.config);

  const state = useLocation().state as { node?: V1NodeDetailResp };
  const {
    catalogOpen,
    setCatalogOpen,
    nodeDetail,
    setNodeDetail,
    onSave,
    catalogData,
    saveCurrentDocRef,
  } = useOutletContext<WrapContext>();

  const storageTocOpen = localStorage.getItem('toc-open');

  const postApiV1CreationTabCompleteController = useRef<AbortController | null>(
    null,
  );

  const markdownEditorRef = useRef<MarkdownEditorRef>(null);

  const isMarkdown = useMemo(() => {
    return defaultDetail.meta?.content_type === 'md';
  }, [defaultDetail.meta?.content_type]);
  const isRawHtml = useMemo(() => {
    return defaultDetail.meta?.content_type === 'raw_html';
  }, [defaultDetail.meta?.content_type]);

  const [title, setTitle] = useState(nodeDetail?.name || defaultDetail.name);
  const [summary, setSummary] = useState(
    nodeDetail?.meta?.summary || defaultDetail.meta?.summary || '',
  );
  const [characterCount, setCharacterCount] = useState(0);
  const [headings, setHeadings] = useState<TocList>([]);
  const [fixedToc, setFixedToc] = useState(!!storageTocOpen);
  const [selectionText, setSelectionText] = useState('');
  const [aiGenerateOpen, setAiGenerateOpen] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [autoSave, setAutoSave] = useState(
    () => localStorage.getItem('kfw-editor-auto-save') !== 'false',
  );
  const autoSaveRef = useRef(autoSave);
  autoSaveRef.current = autoSave;
  const handleToggleAutoSave = useCallback((enabled: boolean) => {
    setAutoSave(enabled);
    localStorage.setItem('kfw-editor-auto-save', enabled ? 'true' : 'false');
  }, []);
  const initialStateRef = useRef({
    content: defaultDetail.content || '',
    summary: defaultDetail.meta?.summary || '',
    emoji: defaultDetail.meta?.emoji || '',
  });

  const isBusiness = useMemo(() => {
    return BUSINESS_VERSION_PERMISSION.includes(license.edition!);
  }, [license]);

  const nodeDetailRef = useRef(nodeDetail);
  nodeDetailRef.current = nodeDetail;

  const debouncedUpdateSummary = useCallback(
    debounce((newSummary: string) => {
      if (!autoSaveRef.current) return;
      putApiV1NodeDetail({
        id: defaultDetail.id!,
        kb_id: defaultDetail.kb_id!,
        nav_id: defaultDetail.nav_id || '',
        summary: newSummary,
      }).then(() => {
        const latest = nodeDetailRef.current;
        setNodeDetail({
          ...latest,
          updated_at: dayjs().format('YYYY-MM-DD HH:mm:ss'),
          status: 1,
          meta: {
            ...latest?.meta,
            summary: newSummary,
          },
        });
      });
    }, 500),
    [defaultDetail.id, defaultDetail.kb_id],
  );

  const debouncedUpdateTitle = useCallback(
    debounce((newTitle: string) => {
      if (!autoSaveRef.current) return;
      putApiV1NodeDetail({
        id: defaultDetail.id!,
        kb_id: defaultDetail.kb_id!,
        nav_id: defaultDetail.nav_id || '',
        name: newTitle,
      });
    }, 500),
    [defaultDetail.id, defaultDetail.kb_id],
  );

  const updateDetail = (value: V1NodeDetailResp) => {
    const next = {
      ...nodeDetailRef.current,
      updated_at: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      status: 1,
      ...value,
    };
    nodeDetailRef.current = next;
    setNodeDetail(next);
  };

  const handleUpload = async (
    file: File,
    onProgress?: (progress: { progress: number }) => void,
    abortSignal?: AbortSignal,
  ) => {
    const formData = new FormData();
    formData.append('file', file);
    const { key } = await uploadFile(formData, {
      onUploadProgress: ({ progress }) => {
        onProgress?.({ progress: progress / 100 });
      },
      abortSignal,
    });
    return Promise.resolve('/static-file/' + key);
  };

  const handleTocUpdate = (toc: TocList) => {
    setHeadings(toc);
  };

  const handleError = (error: Error) => {
    if (error.message) {
      message.error(error.message);
    }
  };

  const handleUpdate = ({ editor }: { editor: UseTiptapReturn['editor'] }) => {
    setCharacterCount((editor.storage as any).characterCount.characters());
    checkIfEdited();
  };

  const handleAiWritingGetSuggestion = async ({
    prefix,
    suffix,
  }: {
    prefix: string;
    suffix: string;
  }): Promise<string> => {
    if (postApiV1CreationTabCompleteController.current) {
      postApiV1CreationTabCompleteController.current.abort();
    }
    postApiV1CreationTabCompleteController.current = new AbortController();
    const signal = postApiV1CreationTabCompleteController.current.signal;

    const suggestion = await postApiV1CreationTabComplete(
      {
        prefix: prefix.length > 300 ? prefix.slice(-300) : prefix,
        suffix: suffix.slice(0, 300),
      },
      {
        signal,
      },
    );
    return new Promise(resolve => {
      resolve(suggestion || '');
    });
  };

  const editorRef = useTiptap({
    editable: !isMarkdown,
    contentType: isMarkdown ? 'markdown' : 'html',
    immediatelyRender: true,
    content: defaultDetail.content,
    baseUrl: window.__BASENAME__ || '',
    exclude: ['invisibleCharacters', 'youtube', 'mention'],
    onCreate: ({ editor: tiptapEditor }) => {
      const characterCount = (
        tiptapEditor.storage as any
      ).characterCount.characters();
      setCharacterCount(characterCount);
    },
    onError: handleError,
    onUpload: handleUpload,
    onUpdate: handleUpdate,
    onTocUpdate: handleTocUpdate,
    onAiWritingGetSuggestion: handleAiWritingGetSuggestion,
  });

  const exportFile = (value: string, type: string, preserveRawHtml = false) => {
    if (!value) return;
    let content = preserveRawHtml ? value : completeIncompleteLinks(value);
    let mimeType = `text/${type}`;
    if (type === 'html') {
      mimeType = 'text/html;charset=utf-8';
      if (!preserveRawHtml) {
        const safeTitle = (nodeDetail?.name || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
        content = `<!DOCTYPE html>\n<html>\n<head>\n<meta charset="utf-8" />\n<title>${safeTitle}</title>\n</head>\n<body>\n${content}\n</body>\n</html>`;
      }
    } else if (type === 'md') {
      mimeType = 'text/markdown;charset=utf-8';
    }
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${nodeDetail?.name}.${type}`;
    a.click();
    URL.revokeObjectURL(url);
    message.success(t('editor.exportSuccess'));
  };

  const handleExport = useCallback(
    async (type: string) => {
      if (type === 'html') {
        if (isRawHtml) {
          exportFile(nodeDetail?.content || '', type, true);
        } else {
          const value = editorRef.getHTML() || '';
          exportFile(value, type);
        }
      } else if (type === 'md') {
        if (isMarkdown || isRawHtml) {
          const value = nodeDetail?.content || '';
          exportFile(value, type);
        } else if (editorRef) {
          const value = editorRef.getMarkdown() || '';
          exportFile(value, type);
        }
      }
    },
    [editorRef, nodeDetail?.content, nodeDetail?.name, isMarkdown, isRawHtml],
  );

  const checkIfEdited = useCallback(() => {
    if (editorRef || isRawHtml) {
      let value = nodeDetail?.content || '';
      if (!isMarkdown && !isRawHtml) {
        value = editorRef.getContent() || '';
      }
      const currentSummary = summary;
      const currentEmoji = nodeDetail?.meta?.emoji || '';
      const hasChanges =
        value !== initialStateRef.current.content ||
        currentSummary !== initialStateRef.current.summary ||
        currentEmoji !== initialStateRef.current.emoji;

      setIsEditing(hasChanges);
    }
  }, [
    editorRef,
    summary,
    nodeDetail?.meta?.emoji,
    nodeDetail?.content,
    isMarkdown,
  ]);

  const handleAiGenerate = useCallback(() => {
    if (editorRef.editor) {
      const { from, to } = editorRef.editor.state.selection;
      const text = editorRef.editor.state.doc.textBetween(from, to, '\n');
      if (!text) {
        message.error(t('editor.selectTextFirst'));
        return;
      }
      setSelectionText(text);
      setAiGenerateOpen(true);
    }
  }, [editorRef.editor, t]);

  const changeCatalogItem = useCallback(() => {
    if ((editorRef && editorRef.editor) || isRawHtml) {
      let content = nodeDetail?.content || '';
      if (!isMarkdown && !isRawHtml) {
        content = editorRef.getContent();
        updateDetail({
          content: content,
        });
      }
      onSave(content);
      initialStateRef.current = {
        content: content,
        summary: summary,
        emoji: nodeDetail?.meta?.emoji || '',
      };
      setIsEditing(false);
    }
  }, [
    id,
    editorRef,
    onSave,
    summary,
    nodeDetail?.meta?.emoji,
    nodeDetail?.content,
    isMarkdown,
    isRawHtml,
  ]);

  const handleGlobalKeydown = useCallback(
    (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 's') {
        event.preventDefault();
        changeCatalogItem();
      }
      if ((event.ctrlKey || event.metaKey) && event.key === 'b') {
        event.preventDefault();
        setCatalogOpen(!catalogOpen);
      }
    },
    [changeCatalogItem, catalogOpen, setCatalogOpen],
  );

  const renderEditorTitleEmojiSummary = () => {
    return (
      <>
        <Stack
          direction={'row'}
          alignItems={'center'}
          gap={1}
          sx={{ mb: 2, position: 'relative' }}
        >
          <Emoji
            type={2}
            sx={{ flexShrink: 0, width: 36, height: 36 }}
            iconSx={{ fontSize: 28 }}
            value={nodeDetail?.meta?.emoji}
            onChange={value => {
              putApiV1NodeDetail({
                id: defaultDetail.id!,
                kb_id: defaultDetail.kb_id!,
                nav_id: defaultDetail.nav_id || '',
                emoji: value,
              }).then(() => {
                updateDetail({
                  meta: {
                    ...nodeDetail?.meta,
                    emoji: value,
                  },
                });
                // 延迟检查以确保状态已更新
                setTimeout(() => checkIfEdited(), 0);
              });
            }}
          />
          <TextField
            sx={{ flex: 1 }}
            value={title}
            slotProps={{
              input: {
                sx: {
                  fontSize: 28,
                  fontWeight: 'bold',
                  bgcolor: 'background.default',
                  '& input': {
                    p: 0,
                    lineHeight: '36px',
                    height: '36px',
                  },
                  '& fieldset': {
                    border: 'none !important',
                  },
                },
              },
            }}
            onChange={e => {
              setTitle(e.target.value);
              updateDetail({
                name: e.target.value,
              });
              debouncedUpdateTitle(e.target.value);
            }}
          />
        </Stack>
        <Stack direction={'row'} alignItems={'center'} gap={2} sx={{ mb: 4 }}>
          {nodeDetail?.editor_account && (
            <Tooltip
              arrow
              title={
                nodeDetail?.creator_account || nodeDetail?.publisher_account ? (
                  <Stack>
                    {nodeDetail?.creator_account && (
                      <Box>
                        {t('editor.createdBy', {
                          name: nodeDetail?.creator_account,
                        })}
                      </Box>
                    )}
                    {nodeDetail?.publisher_account && (
                      <Box>
                        {t('editor.lastPublishedBy', {
                          name: nodeDetail?.publisher_account,
                        })}
                      </Box>
                    )}
                  </Stack>
                ) : null
              }
            >
              <Stack
                direction={'row'}
                alignItems={'center'}
                gap={0.5}
                sx={{
                  cursor: 'pointer',
                  fontSize: 12,
                  color: 'text.tertiary',
                }}
              >
                <IconTianjiawendang sx={{ fontSize: 9 }} />
                {t('history.editedBy', { name: nodeDetail?.editor_account })}
              </Stack>
            </Tooltip>
          )}
          <Tooltip arrow title={isBusiness ? t('editor.viewHistory') : ''}>
            <Stack
              direction={'row'}
              alignItems={'center'}
              gap={0.5}
              sx={{
                fontSize: 12,
                color: 'text.tertiary',
                cursor: isBusiness ? 'pointer' : 'text',
                ':hover': {
                  color: isBusiness ? 'primary.main' : 'text.tertiary',
                },
              }}
              onClick={() => {
                if (isBusiness) {
                  navigate(`/doc/editor/history/${defaultDetail.id}`);
                }
              }}
            >
              <IconAShijian2 sx={{ fontSize: 12 }} />
              {t('editor.createdAt', {
                time: dayjs(defaultDetail.created_at).format(
                  'YYYY-MM-DD HH:mm:ss',
                ),
              })}
            </Stack>
          </Tooltip>
          <Stack
            direction={'row'}
            alignItems={'center'}
            gap={0.5}
            sx={{ fontSize: 12, color: 'text.tertiary' }}
          >
            <IconZiti sx={{ fontSize: 12 }} />
            {t('history.characterCount', { count: characterCount })}
          </Stack>
          <Stack
            direction={'row'}
            alignItems={'center'}
            gap={0.5}
            sx={{ fontSize: 12, color: 'text.tertiary' }}
          >
            <IconPageview1 sx={{ fontSize: 12 }} />
            {t('editor.views', { count: nodeDetail?.pv ?? 0 })}
          </Stack>
        </Stack>
        <Box
          sx={{
            mb: 6,
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: '10px',
            bgcolor: 'background.paper2',
            p: 2,
            position: 'relative',
            '.ai-generate-summary-left-icon': {
              opacity: '0',
              transition: 'opacity 0.3s ease-in-out',
            },
            ':hover': {
              '.ai-generate-summary-left-icon': {
                opacity: '1',
              },
            },
            '.MuiInputBase-root': {
              p: 0,
            },
          }}
        >
          <Stack
            className='ai-generate-summary-left-icon'
            direction={'row'}
            alignItems={'center'}
            gap={0.5}
            onClick={() => setShowSummary(true)}
            sx={{
              position: 'absolute',
              top: -18,
              left: 0,
              zIndex: 1,
              lineHeight: '18px',
              cursor: 'pointer',
              fontSize: 12,
              color: 'text.tertiary',
              ':hover': {
                color: 'text.primary',
              },
            }}
          >
            <IconDJzhinengzhaiyao sx={{ fontSize: 12 }} />
            {t('doc.summary.title')}
          </Stack>
          {nodeDetail?.meta?.summary ? (
            <TextField
              value={summary}
              multiline
              fullWidth
              placeholder={t('doc.summary.emptyPlaceholderInput')}
              slotProps={{
                input: {
                  sx: {
                    bgcolor: 'background.paper2',
                    fontSize: 14,
                    lineHeight: '28px',
                    letterSpacing: '1px',
                    fontWeight: 'normal',
                    color: 'text.secondary',
                    '& fieldset': {
                      border: 'none !important',
                    },
                  },
                },
              }}
              onChange={e => {
                setSummary(e.target.value);
                debouncedUpdateSummary(e.target.value);
              }}
            />
          ) : (
            <Box sx={{ fontSize: 12, color: 'text.tertiary' }}>
              <Trans
                i18nKey='doc.summary.emptyClickGenerate'
                components={{
                  action: (
                    <Box
                      component='span'
                      sx={{ color: 'primary.main', cursor: 'pointer' }}
                      onClick={() => setShowSummary(true)}
                    />
                  ),
                }}
              />
            </Box>
          )}
        </Box>
      </>
    );
  };

  useEffect(() => {
    setSummary(nodeDetail?.meta?.summary || '');
  }, [nodeDetail]);

  // 当summary变化时检查是否有编辑
  useEffect(() => {
    checkIfEdited();
  }, [summary]);

  useEffect(() => {
    setTitle(defaultDetail?.name || '');
    setSummary(defaultDetail?.meta?.summary || '');
    initialStateRef.current = {
      content: defaultDetail.content || '',
      summary: defaultDetail.meta?.summary || '',
      emoji: defaultDetail.meta?.emoji || '',
    };
    setIsEditing(false);
  }, [defaultDetail]);

  useEffect(() => {
    document.addEventListener('keydown', handleGlobalKeydown);
    return () => {
      document.removeEventListener('keydown', handleGlobalKeydown);
    };
  }, [handleGlobalKeydown]);

  useEffect(() => {
    if (state && state.node && editorRef.editor) {
      const newContent = state.node.content || nodeDetail?.content || '';
      const newSummary =
        state.node.meta?.summary || nodeDetail?.meta?.summary || '';
      const newEmoji = state.node.meta?.emoji || nodeDetail?.meta?.emoji || '';
      updateDetail({
        name: state.node.name || nodeDetail?.name || '',
        meta: {
          summary: newSummary,
          emoji: newEmoji,
        },
        content: newContent,
      });
      editorRef.setContent(newContent);
      initialStateRef.current = {
        content: newContent,
        summary: newSummary,
        emoji: newEmoji,
      };
      setIsEditing(false);
      navigate(`/doc/editor/${defaultDetail.id}`);
    }
  }, [state, editorRef.editor]);

  useEffect(() => {
    const handleTabClose = () => {
      if (!autoSaveRef.current) return;
      if (isEditing) {
        let content = nodeDetail?.content || '';
        if (!isMarkdown && !isRawHtml) {
          content = editorRef.getContent();
          updateDetail({
            content: content,
          });
        }
        onSave(content);
        // 更新初始状态引用
        initialStateRef.current = {
          content: content,
          summary: summary,
          emoji: nodeDetail?.meta?.emoji || '',
        };
      }
    };
    const handleVisibilityChange = () => {
      if (!autoSaveRef.current) return;
      if (document.hidden && isEditing) {
        let content = nodeDetail?.content || '';
        if (!isMarkdown && !isRawHtml) {
          content = editorRef.getContent();
          updateDetail({
            content: content,
          });
        }
        onSave(content);
        // 更新初始状态引用
        initialStateRef.current = {
          content: content,
          summary: summary,
          emoji: nodeDetail?.meta?.emoji || '',
        };
      }
    };
    window.addEventListener('beforeunload', handleTabClose);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', handleTabClose);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [
    editorRef,
    isEditing,
    summary,
    nodeDetail?.meta?.emoji,
    nodeDetail?.content,
    isMarkdown,
  ]);

  useEffect(() => {
    return () => {
      if (editorRef) editorRef.editor.destroy();
    };
  }, []);

  useEffect(() => {
    saveCurrentDocRef.current = async () => {
      if (editorRef?.editor || isRawHtml) {
        let content = nodeDetail?.content || '';
        if (!isMarkdown && !isRawHtml) {
          content = editorRef.getContent();
          updateDetail({ content });
        }
        await onSave(content);
        initialStateRef.current = {
          content: content,
          summary: summary,
          emoji: nodeDetail?.meta?.emoji || '',
        };
        setIsEditing(false);
      }
    };
    return () => {
      saveCurrentDocRef.current = null;
    };
  }, [
    editorRef,
    isMarkdown,
    nodeDetail?.content,
    nodeDetail?.meta?.emoji,
    onSave,
    summary,
    saveCurrentDocRef,
  ]);

  useEffect(() => {
    if (id !== defaultDetail.id) {
      // 检查当前文档是否存在于目录数据中（避免保存已删除的文档）
      const checkDocExists = (items: typeof catalogData): boolean => {
        for (const item of items) {
          if (item.id === defaultDetail.id) return true;
          if (item.children && checkDocExists(item.children)) return true;
        }
        return false;
      };

      // 只有文档存在时才执行保存
      if (checkDocExists(catalogData)) {
        changeCatalogItem();
      }
    }
  }, [id, catalogData, defaultDetail.id, changeCatalogItem]);

  return (
    <>
      <Box
        sx={{
          position: 'fixed',
          top: 0,
          left: catalogOpen ? 292 : 0,
          right: 0,
          zIndex: 10,
          bgcolor: 'background.default',
          transition: 'left 0.3s ease-in-out',
        }}
      >
        <Header
          edit={isEditing}
          detail={nodeDetail!}
          updateDetail={updateDetail}
          autoSave={autoSave}
          onAutoSaveChange={handleToggleAutoSave}
          handleSave={async () => {
            if (editorRef || isRawHtml) {
              let content = nodeDetail?.content || '';
              if (!isMarkdown && !isRawHtml) {
                content = editorRef.getContent();
                updateDetail({
                  content: content,
                });
              }
              if (!autoSaveRef.current) {
                await putApiV1NodeDetail({
                  id: defaultDetail.id!,
                  kb_id: defaultDetail.kb_id!,
                  nav_id: defaultDetail.nav_id || '',
                  name: title,
                  summary,
                });
              }
              await onSave(content);
              initialStateRef.current = {
                content: content,
                summary: summary,
                emoji: nodeDetail?.meta?.emoji || '',
              };
              setIsEditing(false);
            }
          }}
          extraActions={
            <Stack direction='row' alignItems='center'>
              <ContentMetadataButton
                nodeId={defaultDetail.id!}
                content={
                  isMarkdown || isRawHtml
                    ? nodeDetail?.content || ''
                    : editorRef.editor?.getHTML() || nodeDetail?.content || ''
                }
                contentType={defaultDetail.meta?.content_type || ''}
                onSaved={() => updateDetail({ status: 1 })}
              />
              {isMarkdown && (
                <>
                  <EditorPageLink
                    editor={editorRef.editor}
                    markdownRef={markdownEditorRef}
                    markdownValue={nodeDetail?.content || ''}
                  />
                  <EditorVideoInsert
                    editor={editorRef.editor}
                    markdownRef={markdownEditorRef}
                  />
                  <EditorArticleImport
                    editor={editorRef.editor}
                    markdownRef={markdownEditorRef}
                  />
                </>
              )}
            </Stack>
          }
          handleExport={handleExport}
        />
        {!isMarkdown && !isRawHtml && (
          <Toolbar editorRef={editorRef} handleAiGenerate={handleAiGenerate} />
        )}
      </Box>
      <Box
        sx={{ ...(fixedToc && { display: 'flex' }) }}
        onKeyDown={event => {
          if ((event.ctrlKey || event.metaKey) && event.key === 's') {
            return;
          }
          if (
            isMarkdown &&
            (event.ctrlKey || event.metaKey) &&
            event.key === 'b'
          ) {
            return;
          }
          event.stopPropagation();
        }}
      >
        {isRawHtml ? (
          <Box
            sx={{
              mt: '56px',
              px: 3,
              pt: 2,
              pb: 3,
              flex: 1,
              minWidth: 0,
            }}
          >
            <Box sx={{ mb: 1.5 }}>{renderEditorTitleEmojiSummary()}</Box>
            <RawHtmlEditor
              title={title}
              value={nodeDetail?.content || ''}
              onChange={value => {
                updateDetail({ content: value });
                setIsEditing(true);
              }}
            />
          </Box>
        ) : isMarkdown ? (
          <Box
            sx={{
              mt: '56px',
              px: 10,
              pt: 4,
              pb: 3,
              flex: 1,
            }}
          >
            <Box>{renderEditorTitleEmojiSummary()}</Box>
            <EditorMarkdown
              ref={markdownEditorRef}
              editor={editorRef.editor}
              value={nodeDetail?.content || ''}
              onUpload={handleUpload}
              placeholder={t('editor.contentPlaceholder')}
              onAceChange={value => {
                updateDetail({
                  content: value,
                });
              }}
              height='calc(100vh - 127px)'
            />
          </Box>
        ) : (
          <FullTextEditor
            editor={editorRef.editor}
            fixed={fixedToc}
            header={renderEditorTitleEmojiSummary()}
          />
        )}
      </Box>
      {!isRawHtml && (
        <Toc
          headings={headings}
          fixed={fixedToc}
          isMarkdown={isMarkdown}
          setFixed={setFixedToc}
          setShowSummary={setShowSummary}
          scrollToHeading={
            isMarkdown
              ? headingText =>
                  markdownEditorRef.current?.scrollToHeading(headingText)
              : undefined
          }
        />
      )}
      <AIGenerate
        open={aiGenerateOpen}
        selectText={selectionText}
        onClose={() => setAiGenerateOpen(false)}
        editorRef={editorRef}
      />
      <Summary
        open={showSummary}
        updateDetail={updateDetail}
        onClose={() => setShowSummary(false)}
      />
    </>
  );
};

export default Wrap;
