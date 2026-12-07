'use client';

import { IconMianbaoxie } from '@panda-wiki/icons';
import { Box, Stack } from '@mui/material';
import Link from 'next/link';
import type { ITreeItem } from '@/assets/type';

interface AdjacentDocNavProps {
  prev?: ITreeItem;
  next?: ITreeItem;
  basePath: string;
  hasCommentSection?: boolean;
  modern?: boolean;
}

const AdjacentDocNav = ({
  prev,
  next,
  basePath,
  hasCommentSection = false,
  modern = false,
}: AdjacentDocNavProps) => {
  if (!prev && !next) return null;

  if (modern) {
    return (
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
          gap: 2,
          mt: 6,
          pt: 4,
          borderTop: '1px solid',
          borderColor: 'divider',
          mb: hasCommentSection ? 0 : 2,
        }}
      >
        {prev ? (
          <Box
            component={Link}
            href={`${basePath}/node/${prev.id}`}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 0.75,
              p: 2.5,
              borderRadius: 2,
              border: '1px solid',
              borderColor: 'divider',
              textDecoration: 'none',
              color: 'text.primary',
              transition: 'border-color 0.2s ease, transform 0.2s ease',
              '&:hover': {
                borderColor: 'primary.main',
                transform: 'translateY(-1px)',
              },
            }}
          >
            <Stack
              direction='row'
              alignItems='center'
              gap={0.5}
              sx={{ fontSize: 12, color: 'text.secondary' }}
            >
              <IconMianbaoxie
                sx={{ fontSize: 12, transform: 'rotate(180deg)' }}
              />
              <span>上一篇</span>
            </Stack>
            <Box
              sx={{
                fontWeight: 600,
                fontSize: 15,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {prev.name}
            </Box>
          </Box>
        ) : (
          <Box />
        )}
        {next ? (
          <Box
            component={Link}
            href={`${basePath}/node/${next.id}`}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              gap: 0.75,
              p: 2.5,
              borderRadius: 2,
              border: '1px solid',
              borderColor: 'divider',
              textDecoration: 'none',
              color: 'text.primary',
              transition: 'border-color 0.2s ease, transform 0.2s ease',
              '&:hover': {
                borderColor: 'primary.main',
                transform: 'translateY(-1px)',
              },
            }}
          >
            <Stack
              direction='row'
              alignItems='center'
              gap={0.5}
              sx={{ fontSize: 12, color: 'text.secondary' }}
            >
              <span>下一篇</span>
              <IconMianbaoxie sx={{ fontSize: 12 }} />
            </Stack>
            <Box
              sx={{
                fontWeight: 600,
                fontSize: 15,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                maxWidth: '100%',
              }}
            >
              {next.name}
            </Box>
          </Box>
        ) : (
          <Box />
        )}
      </Box>
    );
  }

  return (
    <Stack
      direction='row'
      justifyContent='space-between'
      alignItems='center'
      sx={{
        mt: 4,
        mb: hasCommentSection ? 0 : 2,
        gap: 2,
      }}
    >
      {prev ? (
        <Box
          component={Link}
          href={`${basePath}/node/${prev.id}`}
          sx={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            color: 'text.tertiary',
            textDecoration: 'none',
            maxWidth: '48%',
            '&:hover': { color: 'text.primary' },
            transition: 'color 0.2s ease-in-out',
          }}
        >
          <IconMianbaoxie
            sx={{ flexShrink: 0, fontSize: 14, transform: 'rotate(180deg)' }}
          />
          <Box
            sx={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              textAlign: 'left',
            }}
          >
            上一篇：{prev.name}
          </Box>
        </Box>
      ) : (
        <Box sx={{ flex: 1 }} />
      )}
      {next ? (
        <Box
          component={Link}
          href={`${basePath}/node/${next.id}`}
          sx={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 1,
            color: 'text.tertiary',
            textDecoration: 'none',
            maxWidth: '48%',
            '&:hover': { color: 'text.primary' },
            transition: 'color 0.2s ease-in-out',
          }}
        >
          <Box
            sx={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              textAlign: 'right',
            }}
          >
            下一篇：{next.name}
          </Box>
          <IconMianbaoxie sx={{ flexShrink: 0, fontSize: 14 }} />
        </Box>
      ) : (
        <Box sx={{ flex: 1 }} />
      )}
    </Stack>
  );
};

export default AdjacentDocNav;
