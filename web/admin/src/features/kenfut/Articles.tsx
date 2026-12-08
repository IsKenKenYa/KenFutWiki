import Card from '@/components/Card';
import { postApiV1KnowledgeBaseRelease } from '@/request/KnowledgeBase';
import { getApiV1NavList } from '@/request/Nav';
import { postApiV1Node } from '@/request/Node';
import { DomainNodeStatus, type V1NavListResp } from '@/request/types';
import { useAppSelector } from '@/store';
import { message } from '@ctzhian/ui';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Pagination,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import dayjs from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import ContentMetadataEditor from './ContentMetadataEditor';
import { listAdminContents, saveMetadata, type AdminContentItem } from './api';
import type { ContentMetadata } from './types';

function defaultArticleSlug(title: string, nodeID: string): string {
  const cleaned = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || nodeID;
}

export default function Articles() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { kb_id } = useAppSelector(state => state.config);

  const [items, setItems] = useState<AdminContentItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [query, setQuery] = useState('');
  const [channel, setChannel] = useState<'article' | 'only_article' | 'both'>(
    'article',
  );
  const [category, setCategory] = useState('');
  const [onlyFeatured, setOnlyFeatured] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);

  // 新建文章弹窗状态
  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createNavId, setCreateNavId] = useState('');
  const [createContentType, setCreateContentType] = useState<'html' | 'md'>(
    'md',
  );
  const [navList, setNavList] = useState<V1NavListResp[]>([]);
  const [creating, setCreating] = useState(false);

  const loadArticles = useCallback(
    async (signal?: AbortSignal) => {
      if (!kb_id) return;
      setLoading(true);
      setError('');
      try {
        const res = await listAdminContents(
          {
            kb_id,
            channel,
            q: query,
            category: category || undefined,
            featured: onlyFeatured || undefined,
            page,
            page_size: pageSize,
          },
          signal,
        );
        setItems(res.items || []);
        setTotal(res.total || 0);
        setCategories(res.categories || []);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof Error ? err.message : t('kenfut.articles.loadFailed'),
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [kb_id, channel, query, category, onlyFeatured, page, t],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadArticles(controller.signal);
    return () => controller.abort();
  }, [loadArticles]);

  const openCreateDialog = async () => {
    if (!kb_id) return;
    setCreateOpen(true);
    try {
      const res = await getApiV1NavList({ kb_id });
      const list = Array.isArray(res)
        ? res
        : (res as unknown as { data?: V1NavListResp[] })?.data || [];
      setNavList(list);
      if (list.length > 0 && !createNavId) {
        setCreateNavId(list[0].id || '');
      }
    } catch {
      setNavList([]);
    }
  };

  const handleCreateArticle = async () => {
    if (!kb_id || !createName.trim()) return;
    const navId = createNavId || navList[0]?.id || '';
    if (!navId) {
      message.error(t('kenfut.articles.noNavError'));
      return;
    }
    setCreating(true);
    try {
      const created = await postApiV1Node({
        kb_id,
        nav_id: navId,
        name: createName.trim(),
        content: '',
        type: 2,
        content_type: createContentType,
      });
      const nodeID =
        (created as unknown as { id?: string; data?: { id?: string } })?.id ||
        (created as unknown as { data?: { id?: string } })?.data?.id ||
        '';
      if (!nodeID) {
        throw new Error(t('kenfut.articles.createFailed'));
      }
      const metadata: ContentMetadata = {
        node_id: nodeID,
        channel: 'article',
        slug: defaultArticleSlug(createName, nodeID),
        cover_url: '',
        author_name: '',
        author_avatar: '',
        display_date: '',
        category: '',
        tags: [],
        featured: false,
        featured_order: 0,
        related_node_ids: [],
        ctas: [],
        article_style: '',
      };
      await saveMetadata(metadata, kb_id);
      message.success(t('doc.createArticleSuccess'));
      setCreateName('');
      setCreateOpen(false);
      navigate(`/doc/editor/${nodeID}`);
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : t('kenfut.articles.createFailed'),
      );
    } finally {
      setCreating(false);
    }
  };

  const handlePublishSingle = async (item: AdminContentItem) => {
    if (!kb_id) return;
    setPublishingId(item.node_id);
    try {
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      await postApiV1KnowledgeBaseRelease({
        kb_id,
        node_ids: [item.node_id],
        tag: `article-${dayjs().format('YYYYMMDD-HHmmss')}`,
        message: `${item.title} (${now})`,
      });
      message.success(t('kenfut.articles.publishSuccess'));
      await loadArticles();
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : t('kenfut.articles.publishFailed'),
      );
    } finally {
      setPublishingId(null);
    }
  };

  const styleLabel = (style?: string) => {
    switch (style) {
      case 'clean':
        return t('setting.blogDetailStyleClean');
      case 'with_toc':
        return t('setting.blogDetailStyleWithToc');
      case 'hero':
        return t('setting.blogDetailStyleHero');
      case 'magazine':
        return t('setting.blogDetailStyleMagazine');
      case 'narrow':
        return t('setting.blogDetailStyleNarrow');
      default:
        return t('setting.blogDetailStyleFollowSite');
    }
  };

  return (
    <Card sx={{ p: 3 }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1.5}
        alignItems={{ xs: 'stretch', md: 'center' }}
        justifyContent='space-between'
        sx={{ mb: 2.5 }}
      >
        <Stack
          direction='row'
          spacing={1.5}
          flexWrap='wrap'
          alignItems='center'
        >
          <TextField
            size='small'
            placeholder={t('kenfut.articles.searchPlaceholder')}
            value={query}
            onChange={event => {
              setQuery(event.target.value);
              setPage(1);
            }}
            sx={{ width: 240 }}
          />
          <TextField
            select
            size='small'
            value={channel}
            onChange={event => {
              setChannel(
                event.target.value as 'article' | 'only_article' | 'both',
              );
              setPage(1);
            }}
            sx={{ minWidth: 140 }}
          >
            <MenuItem value='article'>
              {t('kenfut.articles.channelAll')}
            </MenuItem>
            <MenuItem value='only_article'>
              {t('kenfut.articles.channelOnly')}
            </MenuItem>
            <MenuItem value='both'>{t('kenfut.articles.channelBoth')}</MenuItem>
          </TextField>
          <TextField
            select
            size='small'
            value={category}
            onChange={event => {
              setCategory(event.target.value);
              setPage(1);
            }}
            sx={{ minWidth: 140 }}
          >
            <MenuItem value=''>{t('kenfut.articles.allCategories')}</MenuItem>
            {categories.map(cat => (
              <MenuItem key={cat} value={cat}>
                {cat}
              </MenuItem>
            ))}
          </TextField>
          <FormControlLabel
            control={
              <Switch
                size='small'
                checked={onlyFeatured}
                onChange={event => {
                  setOnlyFeatured(event.target.checked);
                  setPage(1);
                }}
              />
            }
            label={t('kenfut.articles.onlyFeatured')}
          />
        </Stack>
        <Button
          variant='contained'
          onClick={() => void openCreateDialog()}
          sx={{ flexShrink: 0 }}
        >
          {t('kenfut.articles.newButton')}
        </Button>
      </Stack>

      {error && (
        <Alert severity='error' sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {!loading && items.length === 0 ? (
        <Alert severity='info'>{t('kenfut.articles.empty')}</Alert>
      ) : (
        <TableContainer>
          <Table size='small'>
            <TableHead>
              <TableRow>
                <TableCell>{t('kenfut.articles.colTitle')}</TableCell>
                <TableCell>{t('kenfut.articles.colChannel')}</TableCell>
                <TableCell>{t('kenfut.articles.colCategory')}</TableCell>
                <TableCell>{t('kenfut.articles.colStyle')}</TableCell>
                <TableCell>{t('kenfut.articles.colStatus')}</TableCell>
                <TableCell>{t('kenfut.articles.colUpdated')}</TableCell>
                <TableCell align='right'>
                  {t('kenfut.articles.colActions')}
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map(item => {
                const isPublished =
                  item.status === DomainNodeStatus.NodeStatusPublished;
                return (
                  <TableRow key={item.node_id} hover>
                    <TableCell>
                      <Stack direction='row' spacing={1.5} alignItems='center'>
                        {item.cover_url ? (
                          <Box
                            component='img'
                            src={item.cover_url}
                            alt=''
                            sx={{
                              width: 56,
                              height: 36,
                              borderRadius: 1,
                              objectFit: 'cover',
                              flexShrink: 0,
                            }}
                          />
                        ) : (
                          <Box
                            sx={{
                              width: 56,
                              height: 36,
                              borderRadius: 1,
                              bgcolor: 'action.hover',
                              flexShrink: 0,
                            }}
                          />
                        )}
                        <Box sx={{ minWidth: 0 }}>
                          <Stack
                            direction='row'
                            spacing={0.75}
                            alignItems='center'
                          >
                            <Typography
                              variant='body2'
                              sx={{
                                fontWeight: 600,
                                cursor: 'pointer',
                                '&:hover': { color: 'primary.main' },
                              }}
                              onClick={() =>
                                navigate(`/doc/editor/${item.node_id}`)
                              }
                            >
                              {item.title}
                            </Typography>
                            {item.featured && (
                              <Chip
                                size='small'
                                color='warning'
                                label={t('kenfut.articles.featuredBadge')}
                              />
                            )}
                          </Stack>
                          {item.slug && (
                            <Typography
                              variant='caption'
                              color='text.secondary'
                            >
                              /blog/{item.slug}
                            </Typography>
                          )}
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size='small'
                        variant='outlined'
                        label={
                          item.channel === 'both'
                            ? t('kenfut.articles.channelBoth')
                            : t('kenfut.articles.channelOnly')
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <Stack direction='row' spacing={0.5} flexWrap='wrap'>
                        {item.category && (
                          <Chip size='small' label={item.category} />
                        )}
                        {(item.tags || []).slice(0, 3).map(tag => (
                          <Chip
                            key={tag}
                            size='small'
                            variant='outlined'
                            label={tag}
                          />
                        ))}
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Typography variant='caption' color='text.secondary'>
                        {styleLabel(item.article_style)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size='small'
                        color={isPublished ? 'success' : 'default'}
                        variant={isPublished ? 'filled' : 'outlined'}
                        label={
                          isPublished
                            ? t('kenfut.articles.statusPublished')
                            : t('kenfut.articles.statusDraft')
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant='caption' color='text.secondary'>
                        {item.updated_at
                          ? dayjs(item.updated_at).fromNow()
                          : '-'}
                      </Typography>
                    </TableCell>
                    <TableCell align='right'>
                      <Stack
                        direction='row'
                        spacing={0.5}
                        justifyContent='flex-end'
                      >
                        <Button
                          size='small'
                          onClick={() =>
                            navigate(`/doc/editor/${item.node_id}`)
                          }
                        >
                          {t('kenfut.articles.editBody')}
                        </Button>
                        <Button
                          size='small'
                          onClick={() => setEditingNodeId(item.node_id)}
                        >
                          {t('kenfut.articles.editMeta')}
                        </Button>
                        {!isPublished && (
                          <Button
                            size='small'
                            variant='outlined'
                            disabled={publishingId === item.node_id}
                            onClick={() => void handlePublishSingle(item)}
                          >
                            {t('kenfut.articles.publishNow')}
                          </Button>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {total > pageSize && (
        <Stack alignItems='center' sx={{ mt: 3 }}>
          <Pagination
            page={page}
            count={Math.ceil(total / pageSize)}
            onChange={(_, next) => setPage(next)}
            color='primary'
          />
        </Stack>
      )}

      {editingNodeId && (
        <ContentMetadataEditor
          nodeId={editingNodeId}
          open={!!editingNodeId}
          onClose={() => setEditingNodeId(null)}
          onSaved={() => void loadArticles()}
        />
      )}

      <Dialog
        open={createOpen}
        onClose={() => !creating && setCreateOpen(false)}
        maxWidth='xs'
        fullWidth
      >
        <DialogTitle>{t('kenfut.articles.createTitle')}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              fullWidth
              size='small'
              autoFocus
              label={t('kenfut.articles.createName')}
              placeholder={t('kenfut.articles.createNamePlaceholder')}
              value={createName}
              onChange={event => setCreateName(event.target.value)}
            />
            <TextField
              select
              fullWidth
              size='small'
              label={t('kenfut.articles.createNav')}
              value={createNavId}
              onChange={event => setCreateNavId(event.target.value)}
            >
              {navList.map(nav => (
                <MenuItem key={nav.id} value={nav.id}>
                  {nav.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              fullWidth
              size='small'
              label={t('kenfut.articles.createEditorType')}
              value={createContentType}
              onChange={event =>
                setCreateContentType(event.target.value as 'html' | 'md')
              }
            >
              <MenuItem value='md'>
                {t('kenfut.articles.createMarkdown')}
              </MenuItem>
              <MenuItem value='html'>
                {t('kenfut.articles.createRichText')}
              </MenuItem>
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={creating} onClick={() => setCreateOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant='contained'
            disabled={creating || !createName.trim()}
            onClick={() => void handleCreateArticle()}
          >
            {creating
              ? t('kenfut.articles.creating')
              : t('kenfut.articles.createConfirm')}
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
}
