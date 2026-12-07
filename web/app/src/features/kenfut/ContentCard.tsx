'use client';

import { Avatar, Box, Chip, Stack, Typography } from '@mui/material';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ContentDistinction } from '@/assets/type';
import { useBasePath, useLocaleBasePath } from '@/hooks';
import { getImagePath } from '@/utils/getImagePath';
import { contentHref, localHref } from './links';
import type { PublishedContent } from './types';

export type ContentCardVariant = 'card' | 'featured-hero' | 'list' | 'masonry';

export default function ContentCard({
  content,
  variant = 'card',
  distinction = 'balanced',
}: {
  content: PublishedContent;
  variant?: ContentCardVariant;
  distinction?: ContentDistinction;
}) {
  const basePath = useBasePath();
  const linkBasePath = useLocaleBasePath();
  const t = useTranslations('node');
  const href = contentHref(content, linkBasePath);
  const date = content.display_date || content.created_at;
  const formattedDate = date
    ? new Date(date).toLocaleDateString('zh-CN', {
        timeZone: 'Asia/Shanghai',
      })
    : '';
  const showAuthor = distinction !== 'unified';
  const showTags = distinction === 'strong' || variant !== 'list';

  if (variant === 'list') {
    return (
      <Box
        component='article'
        sx={{
          py: 3,
          borderBottom: '1px solid',
          borderColor: 'divider',
          minWidth: 0,
        }}
      >
        <Link
          href={href}
          prefetch={false}
          style={{ color: 'inherit', textDecoration: 'none' }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            gap={3}
            alignItems={{ xs: 'stretch', sm: 'center' }}
          >
            {content.cover_url && (
              <Box
                sx={{
                  width: { xs: '100%', sm: 200 },
                  height: { xs: 180, sm: 124 },
                  borderRadius: 2,
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                <Box
                  component='img'
                  src={getImagePath(content.cover_url, basePath)}
                  alt=''
                  sx={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transition: 'transform 0.25s ease',
                    '&:hover': { transform: 'scale(1.03)' },
                  }}
                />
              </Box>
            )}
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack
                direction='row'
                alignItems='center'
                gap={1}
                sx={{ mb: 0.75, color: 'text.secondary' }}
              >
                {showAuthor && content.author_avatar && (
                  <Avatar
                    src={getImagePath(content.author_avatar, basePath)}
                    sx={{ width: 22, height: 22 }}
                  />
                )}
                {showAuthor && (
                  <Typography variant='caption'>
                    {content.author_name || t('editorialTeam')}
                  </Typography>
                )}
                {formattedDate && (
                  <Typography
                    component='time'
                    dateTime={date}
                    variant='caption'
                  >
                    {formattedDate}
                  </Typography>
                )}
              </Stack>
              <Typography
                component='h2'
                variant='h6'
                sx={{ fontWeight: 600, mb: 0.75 }}
              >
                {content.title}
              </Typography>
              {content.summary && (
                <Typography
                  color='text.secondary'
                  sx={{
                    fontSize: 14,
                    lineHeight: 1.75,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {content.summary}
                </Typography>
              )}
            </Box>
          </Stack>
        </Link>
        {(content.category || (showTags && content.tags?.length)) && (
          <Stack direction='row' gap={0.75} flexWrap='wrap' sx={{ mt: 1.5 }}>
            {content.category && (
              <Chip
                size='small'
                component={Link}
                clickable
                href={localHref(
                  linkBasePath,
                  `/blog/category/${encodeURIComponent(content.category)}`,
                )}
                label={content.category}
              />
            )}
            {showTags &&
              (content.tags || []).map(tag => (
                <Chip
                  key={tag}
                  size='small'
                  variant='outlined'
                  component={Link}
                  clickable
                  href={localHref(
                    linkBasePath,
                    `/blog/tag/${encodeURIComponent(tag)}`,
                  )}
                  label={tag}
                />
              ))}
          </Stack>
        )}
      </Box>
    );
  }

  if (variant === 'featured-hero') {
    return (
      <Box
        component='article'
        sx={{
          borderRadius: 3,
          border: '1px solid',
          borderColor: 'divider',
          overflow: 'hidden',
          transition: 'transform 0.2s ease, border-color 0.2s ease',
          '&:hover': {
            transform: 'translateY(-2px)',
            borderColor: 'primary.main',
          },
        }}
      >
        <Link
          href={href}
          prefetch={false}
          style={{ color: 'inherit', textDecoration: 'none' }}
        >
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '1.2fr 1fr' },
              alignItems: 'stretch',
            }}
          >
            {content.cover_url ? (
              <Box sx={{ overflow: 'hidden', minHeight: { xs: 220, md: 320 } }}>
                <Box
                  component='img'
                  src={getImagePath(content.cover_url, basePath)}
                  alt=''
                  sx={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block',
                    transition: 'transform 0.3s ease',
                    '&:hover': { transform: 'scale(1.02)' },
                  }}
                />
              </Box>
            ) : (
              <Box
                sx={{
                  minHeight: { xs: 180, md: 280 },
                  bgcolor: 'action.hover',
                  display: 'flex',
                  alignItems: 'center',
                  px: 4,
                }}
              >
                <Typography variant='h5' sx={{ fontWeight: 700 }}>
                  {content.title}
                </Typography>
              </Box>
            )}
            <Stack justifyContent='center' sx={{ p: { xs: 3, md: 4.5 } }}>
              <Stack
                direction='row'
                alignItems='center'
                gap={1}
                sx={{ mb: 1.5, color: 'text.secondary' }}
              >
                {showAuthor && content.author_avatar && (
                  <Avatar
                    src={getImagePath(content.author_avatar, basePath)}
                    sx={{ width: 26, height: 26 }}
                  />
                )}
                {showAuthor && (
                  <Typography variant='caption'>
                    {content.author_name || t('editorialTeam')}
                  </Typography>
                )}
                {formattedDate && (
                  <Typography
                    component='time'
                    dateTime={date}
                    variant='caption'
                  >
                    {formattedDate}
                  </Typography>
                )}
              </Stack>
              <Typography
                component='h2'
                variant='h4'
                sx={{ fontWeight: 700, mb: 1.5, lineHeight: 1.3 }}
              >
                {content.title}
              </Typography>
              {content.summary && (
                <Typography
                  color='text.secondary'
                  sx={{
                    fontSize: 15,
                    lineHeight: 1.8,
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {content.summary}
                </Typography>
              )}
            </Stack>
          </Box>
        </Link>
      </Box>
    );
  }

  const coverHeight = variant === 'masonry' ? 260 : 200;

  return (
    <Box
      component='article'
      sx={{
        minWidth: 0,
        height: '100%',
        ...(distinction === 'strong' && {
          p: 2,
          borderRadius: 3,
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }),
        transition: 'transform 0.2s ease, border-color 0.2s ease',
        '&:hover': {
          transform: 'translateY(-2px)',
          ...(distinction === 'strong' && { borderColor: 'primary.main' }),
        },
      }}
    >
      <Link
        href={href}
        prefetch={false}
        style={{ color: 'inherit', textDecoration: 'none' }}
      >
        {content.cover_url ? (
          <Box
            sx={{
              width: '100%',
              height: coverHeight,
              borderRadius: 2,
              mb: 2,
              overflow: 'hidden',
            }}
          >
            <Box
              component='img'
              src={getImagePath(content.cover_url, basePath)}
              alt=''
              sx={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
                transition: 'transform 0.25s ease',
                '&:hover': { transform: 'scale(1.03)' },
              }}
            />
          </Box>
        ) : (
          <Box
            sx={{
              height: 140,
              mb: 2,
              borderRadius: 2,
              bgcolor: 'action.hover',
              display: 'flex',
              alignItems: 'center',
              px: 3,
            }}
          >
            <Typography variant='h6'>{content.title}</Typography>
          </Box>
        )}
        <Stack
          direction='row'
          alignItems='center'
          gap={1}
          sx={{ mb: 1, color: 'text.secondary' }}
        >
          {showAuthor && content.author_avatar && (
            <Avatar
              src={getImagePath(content.author_avatar, basePath)}
              sx={{ width: 26, height: 26 }}
            />
          )}
          {showAuthor && (
            <Typography variant='caption'>
              {content.author_name || t('editorialTeam')}
            </Typography>
          )}
          {formattedDate && (
            <Typography component='time' dateTime={date} variant='caption'>
              {formattedDate}
            </Typography>
          )}
        </Stack>
        <Typography component='h2' variant='h6' sx={{ fontWeight: 600, mb: 1 }}>
          {content.title}
        </Typography>
        {content.summary && (
          <Typography
            color='text.secondary'
            sx={{
              fontSize: 14,
              lineHeight: 1.8,
              display: '-webkit-box',
              WebkitLineClamp: 3,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {content.summary}
          </Typography>
        )}
      </Link>
      <Stack direction='row' gap={0.75} flexWrap='wrap' sx={{ mt: 1.5 }}>
        {content.category && (
          <Chip
            size='small'
            component={Link}
            clickable
            href={localHref(
              linkBasePath,
              `/blog/category/${encodeURIComponent(content.category)}`,
            )}
            label={content.category}
          />
        )}
        {showTags &&
          (content.tags || []).map(tag => (
            <Chip
              key={tag}
              size='small'
              variant='outlined'
              component={Link}
              clickable
              href={localHref(
                linkBasePath,
                `/blog/tag/${encodeURIComponent(tag)}`,
              )}
              label={tag}
            />
          ))}
      </Stack>
    </Box>
  );
}
