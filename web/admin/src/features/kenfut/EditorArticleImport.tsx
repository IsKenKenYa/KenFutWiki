import { useAppSelector } from '@/store';
import type { MarkdownEditorRef, UseTiptapReturn } from '@ctzhian/tiptap';
import { message } from '@ctzhian/ui';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Tab,
  Tabs,
  TextField,
} from '@mui/material';
import { useRef, useState, type ClipboardEvent, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { importExternalArticle } from './api';
import type { MarkdownSelection } from './markdownLink';

type MarkdownImportRef = MarkdownEditorRef & {
  captureSelection: () => MarkdownSelection | null;
  replaceSelection: (options: {
    selection: MarkdownSelection;
    text: string;
  }) => void;
};

export default function EditorArticleImport({
  editor,
  markdownRef,
}: {
  editor: UseTiptapReturn['editor'];
  markdownRef?: RefObject<MarkdownEditorRef | null>;
}) {
  const { t } = useTranslation();
  const { kb_id } = useAppSelector(state => state.config);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'url' | 'html'>('url');
  const [url, setUrl] = useState('');
  const [html, setHtml] = useState('');
  const [loading, setLoading] = useState(false);
  const markdownSelection = useRef<MarkdownSelection | null>(null);

  const handlePasteHtml = (event: ClipboardEvent<HTMLDivElement>) => {
    const pastedHtml = event.clipboardData?.getData('text/html');
    if (pastedHtml) {
      event.preventDefault();
      setHtml(pastedHtml);
    }
  };

  const handleImport = async () => {
    if (!kb_id) return;
    if (tab === 'url' && !url.trim()) return;
    if (tab === 'html' && !html.trim()) return;

    setLoading(true);
    try {
      const result = await importExternalArticle({
        kb_id,
        url: tab === 'url' ? url.trim() : undefined,
        html: tab === 'html' ? html.trim() : undefined,
        format: markdownRef ? 'markdown' : 'html',
      });

      if (!result.content) {
        message.error(t('kenfut.articleImport.emptyContent'));
        return;
      }

      if (markdownRef && markdownSelection.current) {
        (markdownRef.current as MarkdownImportRef | null)?.replaceSelection({
          selection: markdownSelection.current,
          text: `\n\n${result.content}\n\n`,
        });
      } else if (editor) {
        editor.chain().focus().insertContent(result.content).run();
      }

      if (result.failed_images?.length) {
        message.warning(
          t('kenfut.articleImport.partialSuccess', {
            imported: result.imported_images,
            failed: result.failed_images.length,
          }),
        );
      } else {
        message.success(
          t('kenfut.articleImport.success', {
            imported: result.imported_images,
          }),
        );
      }
      setUrl('');
      setHtml('');
      setOpen(false);
    } catch (error) {
      message.error(
        error instanceof Error
          ? error.message
          : t('kenfut.articleImport.failed'),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button
        size='small'
        onMouseDown={event => event.preventDefault()}
        onClick={() => {
          if (markdownRef) {
            markdownSelection.current =
              (
                markdownRef.current as MarkdownImportRef | null
              )?.captureSelection() || null;
          }
          setOpen(true);
        }}
      >
        {t('kenfut.articleImport.button')}
      </Button>
      <Dialog
        open={open}
        onClose={() => !loading && setOpen(false)}
        maxWidth='sm'
        fullWidth
      >
        <DialogTitle>{t('kenfut.articleImport.dialogTitle')}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <Tabs
              value={tab}
              onChange={(_, value: 'url' | 'html') => setTab(value)}
            >
              <Tab value='url' label={t('kenfut.articleImport.tabUrl')} />
              <Tab value='html' label={t('kenfut.articleImport.tabHtml')} />
            </Tabs>
            {tab === 'url' ? (
              <TextField
                fullWidth
                size='small'
                label={t('kenfut.articleImport.urlLabel')}
                placeholder={t('kenfut.articleImport.urlPlaceholder')}
                value={url}
                onChange={event => setUrl(event.target.value)}
              />
            ) : (
              <TextField
                fullWidth
                multiline
                minRows={6}
                maxRows={12}
                label={t('kenfut.articleImport.htmlLabel')}
                placeholder={t('kenfut.articleImport.htmlPlaceholder')}
                value={html}
                onChange={event => setHtml(event.target.value)}
                onPaste={handlePasteHtml}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={loading} onClick={() => setOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant='contained'
            disabled={loading || (tab === 'url' ? !url.trim() : !html.trim())}
            onClick={() => void handleImport()}
          >
            {loading
              ? t('kenfut.articleImport.importing')
              : t('kenfut.articleImport.confirm')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
