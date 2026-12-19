'use client';

import { ConstsCopySetting, V1ShareNodeDetailResp } from '@/request/types';
import { Avatar, Box, Chip, IconButton, Stack, Tooltip } from '@mui/material';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import type { PublishedContent } from '@/features/kenfut/types';
import { localHref } from '@/features/kenfut/links';
import { useBasePath, useLocaleBasePath } from '@/hooks';
import { getImagePath } from '@/utils/getImagePath';
import type { ContentDistinction, DocStyle } from '@/assets/type';
import { IconFuzhi, IconWenjian, IconWenjianjia } from '@panda-wiki/icons';
import { NodeIcon } from '@panda-wiki/ui';

interface DocMetaInfoProps {
  info: V1ShareNodeDetailResp;
  characterCount?: number;
  readingMinutes?: number;
  kbDetailCopySetting?: string;
  onCopyDocMd: () => void;
  publication?: PublishedContent;
  showPV?: boolean;
  articleLayout?: boolean;
  docStyle?: DocStyle;
  contentDistinction?: ContentDistinction;
}

const DocMetaInfo = ({
  info,
  characterCount,
  readingMinutes,
  kbDetailCopySetting,
  onCopyDocMd,
  publication,
  showPV = false,
  articleLayout = false,
  docStyle = 'classic',
  contentDistinction = 'balanced',
}: DocMetaInfoProps) => {
  const basePath = useBasePath();
  const linkBasePath = useLocaleBasePath();
  const t = useTranslations('node');
  const format = useFormatter();
  const accountName = (account?: string) =>
    account === 'admin' ? t('admin') : account;
  const showDefaultFileIcon =
    !articleLayout &&
    docStyle === 'classic' &&
    contentDistinction !== 'unified';
  const showAuthorMeta = contentDistinction !== 'unified';
  const showTagChips = contentDistinction !== 'unified' || articleLayout;
  return (
    <>
      <Stack
        component='h1'
        direction='row'
        alignItems='flex-start'
        gap={1}
        sx={{
          fontSize: 30,
          lineHeight: '36px',
          fontWeight: 'bold',
          color: 'text.primary',
          mb: '10px',
        }}
      >
        {info?.meta?.emoji ? (
          <NodeIcon value={info.meta.emoji} size={28} sx={{ mt: 0.5 }} />
        ) : showDefaultFileIcon ? (
          info?.type === 1 ? (
            <IconWenjianjia sx={{ flexShrink: 0, mt: 0.5 }} />
          ) : (
            <IconWenjian sx={{ flexShrink: 0, mt: 0.5 }} />
          )
        ) : null}
        {info?.name}
      </Stack>
      <Stack
        direction='row'
        justifyContent='space-between'
        alignItems='center'
        sx={{ mb: 4 }}
      >
        <Stack
          direction='row'
          alignItems='center'
          gap={1}
          sx={{ fontSize: 14, color: 'text.tertiary' }}
        >
          {publication && (
            <>
              {showAuthorMeta && publication.author_avatar && (
                <Avatar
                  src={getImagePath(publication.author_avatar, basePath)}
                  sx={{ width: 28, height: 28 }}
                />
              )}
              {showAuthorMeta && (
                <Box>{publication.author_name || t('editorialTeam')}</Box>
              )}
              <Box
                component='time'
                dateTime={publication.display_date || publication.created_at}
              >
                {format.dateTime(
                  new Date(publication.display_date || publication.created_at),
                  { dateStyle: 'long' },
                )}
              </Box>
            </>
          )}
          {!publication && info?.created_at && (
            <Box>
              {accountName(info?.creator_account)}{' '}
              {t('createdAgo', {
                time: format.relativeTime(new Date(info.created_at)),
              })}
            </Box>
          )}
          {!publication &&
            info?.updated_at &&
            info.updated_at.slice(0, 1) !== '0' && (
              <>
                <Box>·</Box>
                <Box>
                  {accountName(info?.publisher_account)}{' '}
                  {t('updatedAgo', {
                    time: format.relativeTime(new Date(info.updated_at)),
                  })}
                </Box>
              </>
            )}
          {!!characterCount && characterCount > 0 && (
            <>
              <Box>·</Box>
              <Box>{t('characterCount', { count: characterCount })}</Box>
            </>
          )}
          {!!readingMinutes && readingMinutes > 0 && (
            <>
              <Box>·</Box>
              <Box>{t('readingMinutes', { count: readingMinutes })}</Box>
            </>
          )}
          {showPV && (publication?.pv ?? info.pv ?? 0) > 0 && (
            <>
              <Box>·</Box>
              <Box>
                {t('views', { count: publication?.pv ?? info.pv ?? 0 })}
              </Box>
            </>
          )}
        </Stack>
        {info?.type === 2 &&
          kbDetailCopySetting !== ConstsCopySetting.CopySettingDisabled && (
            <Tooltip title={t('copyMarkdown')} arrow placement='top'>
              <IconButton size='small' onClick={onCopyDocMd}>
                <IconFuzhi sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
          )}
      </Stack>
      {publication && showTagChips && (
        <Stack direction='row' gap={1} flexWrap='wrap' sx={{ mb: 3 }}>
          {publication.category && (
            <Chip
              size='small'
              label={publication.category}
              component={Link}
              clickable
              href={localHref(
                linkBasePath,
                `/blog/category/${encodeURIComponent(publication.category)}`,
              )}
            />
          )}
          {(publication.tags || []).map(tag => (
            <Chip
              key={tag}
              size='small'
              variant='outlined'
              label={tag}
              component={Link}
              clickable
              href={localHref(
                linkBasePath,
                `/blog/tag/${encodeURIComponent(tag)}`,
              )}
            />
          ))}
        </Stack>
      )}
    </>
  );
};

export default DocMetaInfo;
