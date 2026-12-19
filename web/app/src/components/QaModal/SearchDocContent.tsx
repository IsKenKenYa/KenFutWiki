'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Pagination,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useLocaleBasePath } from '@/hooks';
import { useStore } from '@/provider';
import { getContents } from '@/features/kenfut/api';
import { contentHref } from '@/features/kenfut/links';
import type { ContentList } from '@/features/kenfut/types';
import { useTranslations } from 'next-intl';

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;
type PageSize = (typeof PAGE_SIZE_OPTIONS)[number];

interface SearchDocContentProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  placeholder: string;
}

export default function SearchDocContent({
  inputRef,
  placeholder,
}: SearchDocContentProps) {
  const t = useTranslations('qa');
  const tCommon = useTranslations('common');
  const basePath = useLocaleBasePath();
  const { setQaModalOpen, qaModalOpen } = useStore();
  const [input, setInput] = useState('');
  const [scope, setScope] = useState<'all' | 'docs' | 'article'>('all');
  const [pageSize, setPageSize] = useState<PageSize>(10);
  const [result, setResult] = useState<ContentList>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0);

  const search = async (
    page = 1,
    value = input,
    channel = scope,
    size = pageSize,
  ) => {
    if (!value.trim()) return;
    const id = ++request.current;
    setLoading(true);
    setError('');
    try {
      const response = await getContents({
        q: value.trim(),
        channel,
        page,
        page_size: size,
      });
      if (id === request.current) setResult(response);
    } catch {
      if (id === request.current) setError(t('searchUnavailable'));
    } finally {
      if (id === request.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (!qaModalOpen) return;
    const initial = sessionStorage.getItem('content_search_query');
    if (initial) {
      sessionStorage.removeItem('content_search_query');
      setInput(initial);
      void search(1, initial);
    }
    // The pending query is consumed once when the search dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qaModalOpen]);

  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );

  return (
    <Stack sx={{ minHeight: 200, overflow: 'hidden' }}>
      <Stack
        component='form'
        direction='row'
        gap={1}
        onSubmit={event => {
          event.preventDefault();
          void search();
        }}
        sx={{ mb: 2 }}
      >
        <TextField
          ref={inputRef}
          value={input}
          onChange={event => setInput(event.target.value)}
          fullWidth
          placeholder={placeholder || t('searchPlaceholder')}
          inputProps={{ 'aria-label': t('searchPlaceholder'), maxLength: 200 }}
          size='small'
        />
        <Button
          type='submit'
          variant='contained'
          disabled={loading || !input.trim()}
        >
          {tCommon('search')}
        </Button>
      </Stack>
      <Stack direction='row' gap={1.5} sx={{ mb: 2, flexWrap: 'wrap' }}>
        <TextField
          select
          size='small'
          label={t('searchScope')}
          value={scope}
          onChange={event => {
            const channel = event.target.value as typeof scope;
            setScope(channel);
            if ((result || loading) && input.trim()) {
              void search(1, input, channel, pageSize);
            }
          }}
          sx={{ width: 180 }}
        >
          <MenuItem value='all'>{t('allContent')}</MenuItem>
          <MenuItem value='docs'>{t('docs')}</MenuItem>
          <MenuItem value='article'>{t('articles')}</MenuItem>
        </TextField>
        <TextField
          select
          size='small'
          label={t('pageSize')}
          value={pageSize}
          onChange={event => {
            const nextSize = Number(event.target.value) as PageSize;
            setPageSize(nextSize);
            if ((result || loading) && input.trim()) {
              void search(1, input, scope, nextSize);
            }
          }}
          sx={{ width: 140 }}
        >
          {PAGE_SIZE_OPTIONS.map(size => (
            <MenuItem key={size} value={size}>
              {t('pageSizeOption', { count: size })}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      {loading && (
        <Stack alignItems='center' sx={{ py: 3 }}>
          <CircularProgress size={28} />
        </Stack>
      )}
      {error && <Alert severity='error'>{error}</Alert>}
      {!loading && !error && result && (
        <Box sx={{ overflowY: 'auto' }}>
          <Typography variant='caption' color='text.secondary'>
            {t('foundCount', { count: result.total })}
          </Typography>
          {result.items.length ? (
            result.items.map(item => (
              <Box
                key={item.id || item.node_id}
                component={Link}
                href={contentHref(item, basePath)}
                prefetch={false}
                onClick={() => setQaModalOpen?.(false)}
                sx={{
                  display: 'block',
                  textDecoration: 'none',
                  color: 'inherit',
                  py: 2,
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                <Typography sx={{ fontWeight: 600, mb: 0.5 }}>
                  {item.title}
                </Typography>
                <Typography variant='body2' color='text.secondary'>
                  {item.summary}
                </Typography>
                <Typography variant='caption' color='text.secondary'>
                  {[item.category, ...(item.tags || [])]
                    .filter(Boolean)
                    .join(' · ')}
                </Typography>
              </Box>
            ))
          ) : (
            <Alert severity='info' sx={{ mt: 2 }}>
              {t('noResults')}
            </Alert>
          )}
          {result.total > result.page_size && (
            <Pagination
              size='small'
              sx={{ my: 2 }}
              count={Math.ceil(result.total / result.page_size)}
              page={result.page}
              onChange={(_, page) => {
                void search(page);
              }}
            />
          )}
        </Box>
      )}
      {!result && !loading && !error && (
        <Typography color='text.secondary' sx={{ py: 3 }}>
          {t('searchHint')}
        </Typography>
      )}
    </Stack>
  );
}
