import data from '@emoji-mart/data';
import Picker from '@emoji-mart/react';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Popover,
  Stack,
  SxProps,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  IconWenjian,
  IconWenjianjia,
  IconWenjianjiaKai,
} from '@panda-wiki/icons';
import { NodeIcon, parseIconifyValue } from '@panda-wiki/ui';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import zh from '../../assets/emoji-data/zh.json';
import {
  getFeaturedIconsForPacks,
  loadEnabledIconPacks,
  OPEN_ICON_PACKS,
  saveEnabledIconPacks,
  searchIconifyIcons,
} from './iconLibraries';

interface EmojiPickerProps {
  type: 1 | 2;
  readOnly?: boolean;
  value?: string;
  collapsed?: boolean;
  onChange?: (emoji: string) => void;
  sx?: SxProps;
  iconSx?: SxProps;
}

const EmojiPicker: React.FC<EmojiPickerProps> = ({
  type,
  readOnly,
  value,
  onChange,
  collapsed,
  sx,
  iconSx,
}) => {
  const { t, i18n } = useTranslation();
  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);
  const [tab, setTab] = useState<'icons' | 'emoji'>(() =>
    value && !parseIconifyValue(value) ? 'emoji' : 'icons',
  );
  const [enabledPacks, setEnabledPacks] = useState<string[]>(() =>
    loadEnabledIconPacks(),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [remoteIcons, setRemoteIcons] = useState<string[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);

  const open = Boolean(anchorEl);
  const id = open ? 'emoji-picker' : undefined;

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (readOnly) return;
    setTab(value && !parseIconifyValue(value) ? 'emoji' : 'icons');
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleSelectEmoji = useCallback(
    (emoji: { native: string }) => {
      onChange?.(emoji.native);
      handleClose();
    },
    [onChange],
  );

  const handleSelectIcon = useCallback(
    (iconValue: string) => {
      onChange?.(iconValue);
      handleClose();
    },
    [onChange],
  );

  const handleClear = useCallback(() => {
    onChange?.('');
    handleClose();
  }, [onChange]);

  const handleTogglePack = (prefix: string) => {
    setEnabledPacks(prev => {
      const exists = prev.includes(prefix);
      if (exists && prev.length === 1) return prev;
      const next = exists
        ? prev.filter(item => item !== prefix)
        : [...prev, prefix];
      saveEnabledIconPacks(next);
      return next;
    });
  };

  const featuredIcons = useMemo(
    () => getFeaturedIconsForPacks(enabledPacks),
    [enabledPacks],
  );

  useEffect(() => {
    if (!open || tab !== 'icons') return;
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setRemoteIcons(null);
      setSearching(false);
      setSearchError(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError(false);
      try {
        const list = await searchIconifyIcons(
          trimmed,
          enabledPacks,
          controller.signal,
        );
        if (!controller.signal.aborted) {
          setRemoteIcons(list);
        }
      } catch {
        if (!controller.signal.aborted) {
          setSearchError(true);
          setRemoteIcons(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, tab, searchQuery, enabledPacks]);

  const displayedIcons = remoteIcons ?? featuredIcons;
  const resolvedSize =
    typeof iconSx === 'object' &&
    iconSx !== null &&
    'fontSize' in iconSx &&
    typeof iconSx.fontSize === 'number'
      ? iconSx.fontSize
      : 16;

  return (
    <>
      <IconButton
        size='small'
        aria-describedby={id}
        onClick={handleClick}
        sx={{
          cursor: 'pointer',
          height: 28,
          color: 'text.primary',
          ...sx,
        }}
      >
        {value ? (
          <NodeIcon value={value} size={resolvedSize} sx={iconSx} />
        ) : type === 1 ? (
          collapsed ? (
            <IconWenjianjia sx={{ fontSize: 16, ...iconSx }} />
          ) : (
            <IconWenjianjiaKai sx={{ fontSize: 16, ...iconSx }} />
          )
        ) : (
          <IconWenjian sx={{ fontSize: 16, ...iconSx }} />
        )}
      </IconButton>
      <Popover
        id={id}
        open={open}
        onClose={handleClose}
        anchorEl={anchorEl}
        anchorOrigin={{
          vertical: 'top',
          horizontal: 'right',
        }}
        slotProps={{
          paper: {
            sx: { width: 364, overflow: 'hidden' },
          },
        }}
      >
        <Stack
          direction='row'
          alignItems='center'
          justifyContent='space-between'
          sx={{ borderBottom: '1px solid', borderColor: 'divider', px: 1.5 }}
        >
          <Tabs
            value={tab}
            onChange={(_, next) => setTab(next)}
            sx={{ minHeight: 40 }}
          >
            <Tab
              value='icons'
              label={t('iconPicker.openIcons')}
              sx={{ minHeight: 40, py: 0.5, fontSize: 13 }}
            />
            <Tab
              value='emoji'
              label={t('iconPicker.emoji')}
              sx={{ minHeight: 40, py: 0.5, fontSize: 13 }}
            />
          </Tabs>
          {value && (
            <Button size='small' onClick={handleClear} sx={{ fontSize: 12 }}>
              {t('iconPicker.clear')}
            </Button>
          )}
        </Stack>

        {tab === 'icons' ? (
          <Box sx={{ p: 1.5 }}>
            <TextField
              fullWidth
              size='small'
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={t('iconPicker.searchPlaceholder')}
              sx={{ mb: 1 }}
            />
            <Stack direction='row' flexWrap='wrap' gap={0.5} sx={{ mb: 1.25 }}>
              {OPEN_ICON_PACKS.map(pack => {
                const active = enabledPacks.includes(pack.prefix);
                return (
                  <Tooltip
                    key={pack.prefix}
                    title={`${pack.name} (${pack.license})`}
                  >
                    <Chip
                      size='small'
                      label={pack.name}
                      color={active ? 'primary' : 'default'}
                      variant={active ? 'filled' : 'outlined'}
                      onClick={() => handleTogglePack(pack.prefix)}
                      sx={{ height: 22, fontSize: 11 }}
                    />
                  </Tooltip>
                );
              })}
            </Stack>

            {searchError && (
              <Typography
                variant='caption'
                color='warning.main'
                sx={{ display: 'block', mb: 1 }}
              >
                {t('iconPicker.searchFailed')}
              </Typography>
            )}

            <Box
              sx={{
                maxHeight: 256,
                overflowY: 'auto',
                display: 'grid',
                gridTemplateColumns: 'repeat(8, 1fr)',
                gap: 0.5,
              }}
            >
              {searching ? (
                <Stack
                  alignItems='center'
                  justifyContent='center'
                  sx={{ gridColumn: '1 / -1', py: 5 }}
                >
                  <CircularProgress size={20} />
                </Stack>
              ) : displayedIcons.length === 0 ? (
                <Typography
                  variant='caption'
                  color='text.secondary'
                  sx={{ gridColumn: '1 / -1', textAlign: 'center', py: 4 }}
                >
                  {t('iconPicker.empty')}
                </Typography>
              ) : (
                displayedIcons.map(iconVal => {
                  const selected = value === iconVal;
                  return (
                    <Tooltip
                      key={iconVal}
                      title={iconVal.replace(/^icon:/, '')}
                    >
                      <IconButton
                        size='small'
                        onClick={() => handleSelectIcon(iconVal)}
                        sx={{
                          width: 36,
                          height: 36,
                          borderRadius: 1,
                          border: '1px solid',
                          borderColor: selected
                            ? 'primary.main'
                            : 'transparent',
                          bgcolor: selected ? 'action.selected' : 'transparent',
                          color: selected ? 'primary.main' : 'text.primary',
                        }}
                      >
                        <NodeIcon value={iconVal} size={18} />
                      </IconButton>
                    </Tooltip>
                  );
                })
              )}
            </Box>
          </Box>
        ) : (
          <Picker
            data={data}
            set='native'
            theme='light'
            locale={i18n.language?.startsWith('en') ? 'en' : 'zh'}
            i18n={i18n.language?.startsWith('en') ? undefined : zh}
            onEmojiSelect={handleSelectEmoji}
            previewPosition='none'
            searchPosition='sticky'
            skinTonePosition='none'
            perLine={9}
            emojiSize={24}
          />
        )}
      </Popover>
    </>
  );
};

export default EmojiPicker;
