import { uploadFile } from '@/api';
import type { MarkdownEditorRef, UseTiptapReturn } from '@ctzhian/tiptap';
import { message } from '@ctzhian/ui';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material';
import { useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { MarkdownSelection } from './markdownLink';

type MarkdownVideoRef = MarkdownEditorRef & {
  captureSelection: () => MarkdownSelection | null;
  replaceSelection: (options: {
    selection: MarkdownSelection;
    text: string;
  }) => void;
};

const DIRECT_VIDEO_EXT = /\.(?:mp4|webm|ogg|mov|m4v)(?:[?#].*)?$/i;

function resolveVideoSnippet(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/static-file/') && DIRECT_VIDEO_EXT.test(trimmed)) {
    return `<video controls playsinline preload="metadata" src="${trimmed}"></video>`;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith('//') ? `https:${trimmed}` : trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  if (DIRECT_VIDEO_EXT.test(parsed.pathname)) {
    return `<video controls playsinline preload="metadata" src="${parsed.toString()}"></video>`;
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'player.bilibili.com' ||
    host === 'www.youtube-nocookie.com' ||
    host === 'player.vimeo.com' ||
    host === 'v.qq.com'
  ) {
    return `<iframe src="${parsed.toString()}" allowfullscreen></iframe>`;
  }
  if (
    host === 'www.bilibili.com' ||
    host === 'bilibili.com' ||
    host === 'm.bilibili.com'
  ) {
    const bvMatch = /\/video\/(BV[0-9A-Za-z]+)/i.exec(parsed.pathname);
    if (bvMatch) {
      return `<iframe src="https://player.bilibili.com/player.html?bvid=${bvMatch[1]}&high_quality=1&danmaku=0" allowfullscreen></iframe>`;
    }
  }
  if (host === 'youtu.be') {
    const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    if (id) {
      return `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}" allowfullscreen></iframe>`;
    }
  }
  if (
    host === 'www.youtube.com' ||
    host === 'youtube.com' ||
    host === 'm.youtube.com'
  ) {
    const v = parsed.searchParams.get('v');
    if (v) {
      return `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v)}" allowfullscreen></iframe>`;
    }
  }
  if (host === 'vimeo.com' || host === 'www.vimeo.com') {
    const idMatch = /^\/(\d+)/.exec(parsed.pathname);
    if (idMatch) {
      return `<iframe src="https://player.vimeo.com/video/${idMatch[1]}" allowfullscreen></iframe>`;
    }
  }

  return null;
}

export default function EditorVideoInsert({
  editor,
  markdownRef,
}: {
  editor: UseTiptapReturn['editor'];
  markdownRef?: RefObject<MarkdownEditorRef | null>;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const markdownSelection = useRef<MarkdownSelection | null>(null);

  const insertSnippet = (snippet: string) => {
    if (markdownRef && markdownSelection.current) {
      (markdownRef.current as MarkdownVideoRef | null)?.replaceSelection({
        selection: markdownSelection.current,
        text: `\n\n${snippet}\n\n`,
      });
    } else if (editor) {
      editor.chain().focus().insertContent(snippet).run();
    }
  };

  const handleConfirmUrl = () => {
    const snippet = resolveVideoSnippet(url);
    if (!snippet) {
      message.error(t('kenfut.video.invalidUrl'));
      return;
    }
    insertSnippet(snippet);
    setUrl('');
    setOpen(false);
  };

  const handleUploadFile = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { key } = await uploadFile(formData);
      const videoUrl = `/static-file/${key}`;
      insertSnippet(
        `<video controls playsinline preload="metadata" src="${videoUrl}"></video>`,
      );
      setUrl('');
      setOpen(false);
      message.success(t('kenfut.video.uploaded'));
    } catch {
      message.error(t('kenfut.video.uploadFailed'));
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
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
                markdownRef.current as MarkdownVideoRef | null
              )?.captureSelection() || null;
          }
          setOpen(true);
        }}
      >
        {t('kenfut.video.button')}
      </Button>
      <Dialog
        open={open}
        onClose={() => !uploading && setOpen(false)}
        maxWidth='sm'
        fullWidth
      >
        <DialogTitle>{t('kenfut.video.dialogTitle')}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              fullWidth
              size='small'
              label={t('kenfut.video.urlLabel')}
              placeholder={t('kenfut.video.urlPlaceholder')}
              value={url}
              onChange={event => setUrl(event.target.value)}
            />
            <input
              ref={fileInputRef}
              type='file'
              accept='video/mp4,video/webm,video/ogg,video/quicktime,.mp4,.webm,.ogg,.mov'
              hidden
              onChange={event => void handleUploadFile(event.target.files?.[0])}
            />
            <Button
              variant='outlined'
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading
                ? t('kenfut.video.uploading')
                : t('kenfut.video.uploadButton')}
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={uploading} onClick={() => setOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant='contained'
            disabled={uploading || !url.trim()}
            onClick={handleConfirmUrl}
          >
            {t('kenfut.video.insert')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
