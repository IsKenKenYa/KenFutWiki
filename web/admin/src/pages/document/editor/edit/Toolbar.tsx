import {
  AiGenerate2Icon,
  EditorToolbar,
  UseTiptapReturn,
} from '@ctzhian/tiptap';
import { Box, Button, Divider, Tooltip } from '@mui/material';
import { useTranslation } from 'react-i18next';
import EditorArticleImport from '@/features/kenfut/EditorArticleImport';
import EditorPageLink from '@/features/kenfut/EditorPageLink';
import EditorVideoInsert from '@/features/kenfut/EditorVideoInsert';

interface ToolbarProps {
  editorRef: UseTiptapReturn;
  handleAiGenerate?: () => void;
}

interface HistoryCommands {
  undo?: () => boolean;
  redo?: () => boolean;
}

const Toolbar = ({ editorRef, handleAiGenerate }: ToolbarProps) => {
  const { t } = useTranslation();
  const editor = editorRef.editor;
  const canHistory = editor?.can() as HistoryCommands | undefined;
  const canUndo = canHistory?.undo ? canHistory.undo() : false;
  const canRedo = canHistory?.redo ? canHistory.redo() : false;

  const runHistoryCommand = (cmd: 'undo' | 'redo') => {
    const commands = editor?.commands as HistoryCommands | undefined;
    editor?.commands.focus();
    commands?.[cmd]?.();
  };

  return (
    <Box
      sx={{
        width: 'auto',
        display: 'flex',
        alignItems: 'center',
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: '10px',
        bgcolor: 'background.default',
        px: 0.5,
        mx: 1,
      }}
    >
      <Tooltip title={`${t('kenfut.rawHtml.undo')} (Ctrl/Cmd+Z)`}>
        <span>
          <Button
            size='small'
            disabled={!canUndo}
            onClick={() => runHistoryCommand('undo')}
            sx={{ minWidth: 'auto', px: 1 }}
          >
            {t('kenfut.rawHtml.undo')}
          </Button>
        </span>
      </Tooltip>
      <Tooltip title={`${t('kenfut.rawHtml.redo')} (Ctrl/Cmd+Shift+Z)`}>
        <span>
          <Button
            size='small'
            disabled={!canRedo}
            onClick={() => runHistoryCommand('redo')}
            sx={{ minWidth: 'auto', px: 1 }}
          >
            {t('kenfut.rawHtml.redo')}
          </Button>
        </span>
      </Tooltip>
      <Divider orientation='vertical' flexItem sx={{ mx: 0.5, my: 0.75 }} />
      <EditorPageLink editor={editor} />
      <EditorVideoInsert editor={editor} />
      <EditorArticleImport editor={editor} />
      <EditorToolbar
        editor={editor}
        menuInToolbarMore={[
          {
            id: 'ai',
            label: t('editor.aiPolish'),
            icon: <AiGenerate2Icon sx={{ fontSize: '1rem' }} />,
            onClick: handleAiGenerate,
          },
        ]}
      />
    </Box>
  );
};

export default Toolbar;
