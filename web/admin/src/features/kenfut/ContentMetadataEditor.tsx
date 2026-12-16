import { v4 as uuidv4 } from 'uuid';
import { getApiV1NodeListGroupNav } from '@/request/Node';
import { uploadFile } from '@/api';
import { useAppDispatch, useAppSelector } from '@/store';
import { setIsRefreshDocList } from '@/store/slices/config';
import { message } from '@ctzhian/ui';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getMetadata, listAdminContents, saveMetadata } from './api';
import { extractImagesFromContent } from './contentImages';
import PagePicker from './PagePicker';
import type { ArticleStyle, ContentMetadata, CTA } from './types';
import {
  BlogDetailWireframe,
  StyleOptionGrid,
} from '@/pages/setting/component/StylePresetCards';

const emptyMetadata = (id: string): ContentMetadata => ({
  node_id: id,
  channel: 'docs',
  slug: '',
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
});

function ImageField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const [uploading, setUploading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  return (
    <Stack direction='row' spacing={1} alignItems='center'>
      <TextField
        fullWidth
        size='small'
        label={label}
        value={value}
        onChange={event => onChange(event.target.value)}
      />
      <Button component='label' disabled={uploading} sx={{ flexShrink: 0 }}>
        {uploading ? t('kenfut.metadata.uploading') : t('common.upload')}
        <input
          hidden
          type='file'
          accept='image/*'
          onChange={async event => {
            const file = event.target.files?.[0];
            if (!file) return;
            abortRef.current?.abort();
            const controller = new AbortController();
            abortRef.current = controller;
            setUploading(true);
            try {
              const data = new FormData();
              data.append('file', file);
              const result = await uploadFile(data, {
                abortSignal: controller.signal,
              });
              if (!controller.signal.aborted) {
                onChange(`/static-file/${result.key}`);
              }
            } catch (error) {
              if (!controller.signal.aborted) {
                message.error(
                  error instanceof Error ? error.message : t('upload.failed'),
                );
              }
            } finally {
              if (abortRef.current === controller) {
                abortRef.current = null;
                setUploading(false);
              }
              event.target.value = '';
            }
          }}
        />
      </Button>
    </Stack>
  );
}

interface Props {
  nodeId: string;
  open: boolean;
  onClose: () => void;
  onSaved?: (metadata: ContentMetadata) => void;
  onLoaded?: (metadata: ContentMetadata) => void;
  content?: string;
  contentType?: string;
}

export default function ContentMetadataEditor({
  nodeId,
  open,
  onClose,
  onSaved,
  onLoaded,
  content,
  contentType,
}: Props) {
  const { t } = useTranslation();
  const { kb_id } = useAppSelector(state => state.config);
  const dispatch = useAppDispatch();
  const [value, setValue] = useState<ContentMetadata>(emptyMetadata(nodeId));
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [picker, setPicker] = useState<'related' | number | null>(null);
  const [relatedTitles, setRelatedTitles] = useState<Record<string, string>>(
    {},
  );
  const [categoryOptions, setCategoryOptions] = useState<string[]>([]);
  const [ctaParams, setCtaParams] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<'basic' | 'layout' | 'cta'>('basic');
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;
  useEffect(() => {
    if (!open || !nodeId || !kb_id) return;
    const controller = new AbortController();
    setTab('basic');
    setLoading(true);
    setLoaded(false);
    setError('');
    getMetadata(nodeId, kb_id, controller.signal)
      .then(metadata => {
        const normalized = {
          ...emptyMetadata(nodeId),
          ...metadata,
          tags: metadata.tags || [],
          related_node_ids: metadata.related_node_ids || [],
          ctas: metadata.ctas || [],
        };
        setValue(normalized);
        setLoaded(true);
        onLoadedRef.current?.(normalized);
        setCtaParams(
          Object.fromEntries(
            normalized.ctas.map(cta => [
              cta.id,
              Object.entries(cta.target.params || {})
                .map(([key, val]) => `${key}=${val}`)
                .join('\n'),
            ]),
          ),
        );
      })
      .catch(reason => {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error
              ? reason.message
              : t('kenfut.common.loadFailed'),
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    getApiV1NodeListGroupNav(
      { kb_id, status: 'released' },
      { signal: controller.signal },
    )
      .then(result => {
        if (controller.signal.aborted) return;
        const raw: unknown = result;
        const groups = (
          Array.isArray(raw) ? raw : (raw as { data?: unknown[] }).data || []
        ) as Array<{ list?: Array<{ id?: string; name?: string }> }>;
        setRelatedTitles(
          Object.fromEntries(
            groups
              .flatMap(group => group.list || [])
              .filter(node => node.id)
              .map(node => [node.id!, node.name || node.id!]),
          ),
        );
      })
      .catch(() => {
        /* IDs remain editable if optional display titles cannot be loaded. */
      });
    listAdminContents(
      { kb_id, channel: 'article', page: 1, page_size: 1 },
      controller.signal,
    )
      .then(result => {
        if (!controller.signal.aborted) {
          setCategoryOptions(result.categories || []);
        }
      })
      .catch(() => {
        /* Existing categories are optional suggestions; manual input still works. */
      });
    return () => controller.abort();
  }, [open, nodeId, kb_id, t]);
  const update = <K extends keyof ContentMetadata>(
    key: K,
    next: ContentMetadata[K],
  ) => setValue(current => ({ ...current, [key]: next }));
  const updateCTA = (index: number, next: Partial<CTA>) =>
    update(
      'ctas',
      value.ctas.map((cta, position) =>
        position === index ? { ...cta, ...next } : cta,
      ),
    );
  const save = async () => {
    if (!kb_id) return;
    setSaving(true);
    setError('');
    try {
      const ctas = value.ctas.map(cta => {
        const params: Record<string, string> = {};
        for (const line of (ctaParams[cta.id] || '')
          .split('\n')
          .filter(line => line.trim())) {
          const separator = line.indexOf('=');
          if (separator < 1) {
            setTab('cta');
            throw new Error(t('kenfut.metadata.ctaParamsInvalid'));
          }
          const key = line.slice(0, separator).trim();
          if (key === 'kf_click_id') {
            setTab('cta');
            throw new Error(t('kenfut.metadata.reservedParam'));
          }
          params[key] = line.slice(separator + 1);
        }
        if (!cta.label.trim()) {
          setTab('cta');
          throw new Error(t('kenfut.metadata.ctaLabelRequired'));
        }
        return { ...cta, target: { ...cta.target, params } };
      });
      const saved = await saveMetadata(
        {
          ...value,
          ctas,
          display_date: value.display_date
            ? new Date(value.display_date).toISOString()
            : '',
        },
        kb_id,
      );
      dispatch(setIsRefreshDocList(true));
      message.success(t('kenfut.metadata.saved'));
      onSaved?.(saved);
      onClose();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : t('common.saveFailed'),
      );
    } finally {
      setSaving(false);
    }
  };
  const isArticleChannel = value.channel !== 'docs';
  const isRawHtml = contentType === 'raw_html';
  const contentImages = useMemo(
    () => extractImagesFromContent(content || ''),
    [content],
  );
  return (
    <Dialog
      open={open}
      onClose={saving ? undefined : onClose}
      fullWidth
      maxWidth='md'
    >
      <DialogTitle sx={{ pb: 1 }}>{t('kenfut.metadata.title')}</DialogTitle>
      <Tabs
        value={tab}
        onChange={(_, next: 'basic' | 'layout' | 'cta') => setTab(next)}
        variant='scrollable'
        scrollButtons='auto'
        allowScrollButtonsMobile
        sx={{ px: 3, borderBottom: '1px solid', borderColor: 'divider' }}
      >
        <Tab
          id='content-metadata-tab-basic'
          aria-controls='content-metadata-panel-basic'
          value='basic'
          label={t('kenfut.metadata.tabBasic')}
        />
        <Tab
          id='content-metadata-tab-layout'
          aria-controls='content-metadata-panel-layout'
          value='layout'
          label={t('kenfut.metadata.tabLayout')}
        />
        <Tab
          id='content-metadata-tab-cta'
          aria-controls='content-metadata-panel-cta'
          value='cta'
          label={
            value.ctas.length > 0
              ? t('kenfut.metadata.tabCtaCount', { count: value.ctas.length })
              : t('kenfut.metadata.tabCta')
          }
        />
      </Tabs>
      <DialogContent sx={{ minHeight: 360 }}>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {error && <Alert severity='error'>{error}</Alert>}
          {tab === 'basic' && (
            <Stack
              role='tabpanel'
              id='content-metadata-panel-basic'
              aria-labelledby='content-metadata-tab-basic'
              spacing={2}
            >
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  select
                  fullWidth
                  size='small'
                  label={t('kenfut.metadata.channel')}
                  value={value.channel}
                  onChange={event =>
                    update(
                      'channel',
                      event.target.value as ContentMetadata['channel'],
                    )
                  }
                >
                  <MenuItem value='docs'>
                    {t('kenfut.metadata.channelDocs')}
                  </MenuItem>
                  <MenuItem value='article'>
                    {t('kenfut.metadata.channelArticle')}
                  </MenuItem>
                  <MenuItem value='both'>
                    {t('kenfut.common.docsAndArticles')}
                  </MenuItem>
                </TextField>
                {isArticleChannel && (
                  <TextField
                    fullWidth
                    size='small'
                    label={t('kenfut.metadata.slug')}
                    value={value.slug}
                    onChange={event => update('slug', event.target.value)}
                    helperText={t('kenfut.metadata.slugHint')}
                    required
                  />
                )}
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <Autocomplete
                  freeSolo
                  options={categoryOptions}
                  value={value.category}
                  inputValue={value.category}
                  onChange={(_, next) =>
                    update('category', typeof next === 'string' ? next : '')
                  }
                  onInputChange={(_, next) => update('category', next)}
                  sx={{ width: '100%' }}
                  renderInput={params => (
                    <TextField
                      {...params}
                      size='small'
                      label={t('kenfut.metadata.category')}
                      placeholder={t('kenfut.metadata.categoryPlaceholder')}
                    />
                  )}
                />
                <Autocomplete
                  multiple
                  freeSolo
                  options={[]}
                  value={value.tags}
                  onChange={(_, tags) => update('tags', tags)}
                  sx={{ width: '100%' }}
                  renderInput={params => (
                    <TextField
                      {...params}
                      size='small'
                      label={t('kenfut.metadata.tags')}
                      placeholder={t('kenfut.metadata.tagsPlaceholder')}
                    />
                  )}
                />
              </Stack>
              <ImageField
                label={t('kenfut.metadata.cover')}
                value={value.cover_url}
                onChange={next => update('cover_url', next)}
              />
              {contentImages.length > 0 && (
                <Stack spacing={0.75}>
                  <Typography variant='caption' color='text.secondary'>
                    {t('kenfut.metadata.pickCoverFromBody')}
                  </Typography>
                  <Stack
                    direction='row'
                    spacing={1}
                    sx={{ overflowX: 'auto', pb: 0.5 }}
                  >
                    {contentImages.map(imgUrl => {
                      const selected = value.cover_url === imgUrl;
                      return (
                        <Box
                          key={imgUrl}
                          component='button'
                          type='button'
                          onClick={() => update('cover_url', imgUrl)}
                          sx={{
                            position: 'relative',
                            p: 0,
                            border: '2px solid',
                            borderColor: selected ? 'primary.main' : 'divider',
                            borderRadius: 1,
                            overflow: 'hidden',
                            width: 96,
                            height: 54,
                            flexShrink: 0,
                            cursor: 'pointer',
                            bgcolor: 'background.default',
                          }}
                        >
                          <Box
                            component='img'
                            src={imgUrl}
                            alt=''
                            sx={{
                              width: '100%',
                              height: '100%',
                              objectFit: 'cover',
                              display: 'block',
                            }}
                          />
                          {selected && (
                            <Box
                              sx={{
                                position: 'absolute',
                                bottom: 0,
                                left: 0,
                                right: 0,
                                bgcolor: 'primary.main',
                                color: 'primary.contrastText',
                                fontSize: 10,
                                lineHeight: '16px',
                                textAlign: 'center',
                              }}
                            >
                              {t('kenfut.metadata.currentCover')}
                            </Box>
                          )}
                        </Box>
                      );
                    })}
                  </Stack>
                </Stack>
              )}
              {value.cover_url && (
                <Box
                  component='img'
                  src={value.cover_url}
                  alt={t('kenfut.metadata.coverPreview')}
                  sx={{
                    width: 160,
                    height: 90,
                    objectFit: 'cover',
                    borderRadius: 1,
                  }}
                />
              )}
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  fullWidth
                  size='small'
                  label={t('kenfut.metadata.authorName')}
                  value={value.author_name}
                  onChange={event => update('author_name', event.target.value)}
                />
                <TextField
                  fullWidth
                  size='small'
                  label={t('kenfut.metadata.displayDate')}
                  type='datetime-local'
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={
                    value.display_date
                      ? (() => {
                          const date = new Date(value.display_date);
                          return new Date(
                            date.getTime() - date.getTimezoneOffset() * 60000,
                          )
                            .toISOString()
                            .slice(0, 16);
                        })()
                      : ''
                  }
                  onChange={event =>
                    update(
                      'display_date',
                      event.target.value
                        ? new Date(event.target.value).toISOString()
                        : '',
                    )
                  }
                  helperText={t('kenfut.metadata.displayDateHint')}
                />
              </Stack>
              <ImageField
                label={t('kenfut.metadata.authorAvatar')}
                value={value.author_avatar}
                onChange={next => update('author_avatar', next)}
              />
              <Alert severity='info'>{t('kenfut.metadata.hint')}</Alert>
            </Stack>
          )}
          {tab === 'layout' && (
            <Stack
              role='tabpanel'
              id='content-metadata-panel-layout'
              aria-labelledby='content-metadata-tab-layout'
              spacing={2}
            >
              {isRawHtml && (
                <>
                  <Stack spacing={1}>
                    <Typography variant='subtitle2'>
                      {t('kenfut.metadata.rawHtmlDisplayTitle')}
                    </Typography>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={value.raw_html_hide_header !== false}
                          onChange={(_, checked) =>
                            update('raw_html_hide_header', checked)
                          }
                        />
                      }
                      label={t('kenfut.metadata.rawHtmlHideHeader')}
                    />
                    {isArticleChannel && (
                      <FormControlLabel
                        control={
                          <Switch
                            checked={Boolean(value.raw_html_full_width)}
                            onChange={(_, checked) =>
                              update('raw_html_full_width', checked)
                            }
                          />
                        }
                        label={t('kenfut.metadata.rawHtmlFullWidth')}
                      />
                    )}
                    {value.raw_html_hide_header !== false && (
                      <TextField
                        select
                        size='small'
                        label={t('kenfut.metadata.rawHtmlPadding')}
                        value={value.raw_html_padding || 'compact'}
                        onChange={event =>
                          update(
                            'raw_html_padding',
                            event.target
                              .value as ContentMetadata['raw_html_padding'],
                          )
                        }
                        sx={{ maxWidth: 280 }}
                      >
                        <MenuItem value='compact'>
                          {t('kenfut.metadata.rawHtmlPaddingCompact')}
                        </MenuItem>
                        <MenuItem value='none'>
                          {t('kenfut.metadata.rawHtmlPaddingNone')}
                        </MenuItem>
                        <MenuItem value='normal'>
                          {t('kenfut.metadata.rawHtmlPaddingNormal')}
                        </MenuItem>
                      </TextField>
                    )}
                  </Stack>
                  <Divider />
                </>
              )}
              {isArticleChannel ? (
                <>
                  <Stack spacing={1}>
                    <Typography variant='subtitle2'>
                      {t('kenfut.metadata.articleStyle')}
                    </Typography>
                    <Typography variant='caption' color='text.secondary'>
                      {t('kenfut.metadata.articleStyleHint')}
                    </Typography>
                    <StyleOptionGrid<ArticleStyle>
                      compact
                      value={value.article_style || ''}
                      onChange={next => update('article_style', next)}
                      options={[
                        {
                          value: '',
                          label: t('setting.blogDetailStyleFollowSite'),
                          description: t(
                            'setting.blogDetailStyleFollowSiteDesc',
                          ),
                          wireframe: <BlogDetailWireframe style='' />,
                        },
                        {
                          value: 'clean',
                          label: t('setting.blogDetailStyleClean'),
                          description: t('setting.blogDetailStyleCleanDesc'),
                          wireframe: <BlogDetailWireframe style='clean' />,
                        },
                        {
                          value: 'with_toc',
                          label: t('setting.blogDetailStyleWithToc'),
                          description: t('setting.blogDetailStyleWithTocDesc'),
                          wireframe: <BlogDetailWireframe style='with_toc' />,
                        },
                        {
                          value: 'hero',
                          label: t('setting.blogDetailStyleHero'),
                          description: t('setting.blogDetailStyleHeroDesc'),
                          wireframe: <BlogDetailWireframe style='hero' />,
                        },
                        {
                          value: 'magazine',
                          label: t('setting.blogDetailStyleMagazine'),
                          description: t('setting.blogDetailStyleMagazineDesc'),
                          wireframe: <BlogDetailWireframe style='magazine' />,
                        },
                        {
                          value: 'narrow',
                          label: t('setting.blogDetailStyleNarrow'),
                          description: t('setting.blogDetailStyleNarrowDesc'),
                          wireframe: <BlogDetailWireframe style='narrow' />,
                        },
                      ]}
                    />
                  </Stack>
                  <Stack direction='row' spacing={2} alignItems='center'>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={value.featured}
                          onChange={(_, checked) => update('featured', checked)}
                        />
                      }
                      label={t('kenfut.metadata.featured')}
                    />
                    {value.featured && (
                      <TextField
                        size='small'
                        type='number'
                        label={t('kenfut.metadata.featuredOrder')}
                        value={value.featured_order}
                        onChange={event =>
                          update('featured_order', Number(event.target.value))
                        }
                        helperText={t('kenfut.metadata.featuredOrderHint')}
                      />
                    )}
                  </Stack>
                  <Divider />
                </>
              ) : (
                <Alert severity='info'>
                  {t('kenfut.metadata.docsLayoutHint')}
                </Alert>
              )}
              <Stack spacing={1}>
                <Typography variant='subtitle2'>
                  {t('kenfut.metadata.relatedTitle')}
                </Typography>
                <Typography variant='caption' color='text.secondary'>
                  {t('kenfut.metadata.relatedHint')}
                </Typography>
                <Stack direction='row' spacing={1} flexWrap='wrap'>
                  {value.related_node_ids.map((id, index) => (
                    <Stack key={id} direction='row' alignItems='center'>
                      <Chip
                        label={t('kenfut.metadata.relatedIndex', {
                          index: index + 1,
                          title: relatedTitles[id] || id.slice(0, 8),
                        })}
                        onDelete={() =>
                          update(
                            'related_node_ids',
                            value.related_node_ids.filter(item => item !== id),
                          )
                        }
                      />
                      <Button
                        size='small'
                        disabled={index === 0}
                        onClick={() => {
                          const next = [...value.related_node_ids];
                          [next[index - 1], next[index]] = [
                            next[index],
                            next[index - 1],
                          ];
                          update('related_node_ids', next);
                        }}
                      >
                        {t('kenfut.metadata.moveUp')}
                      </Button>
                    </Stack>
                  ))}
                  <Button
                    size='small'
                    variant='outlined'
                    disabled={value.related_node_ids.length >= 2}
                    onClick={() => setPicker('related')}
                  >
                    {t('kenfut.metadata.selectRelated')}
                  </Button>
                </Stack>
              </Stack>
            </Stack>
          )}
          {tab === 'cta' && (
            <Stack
              role='tabpanel'
              id='content-metadata-panel-cta'
              aria-labelledby='content-metadata-tab-cta'
              spacing={2}
            >
              {value.ctas.length === 0 && (
                <Alert severity='info'>
                  {t('kenfut.metadata.ctaEmptyHint')}
                </Alert>
              )}
              {value.ctas.map((cta, index) => (
                <Stack
                  key={cta.id}
                  spacing={1.5}
                  sx={{
                    p: 2,
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 2,
                  }}
                >
                  <Stack direction='row' spacing={1}>
                    <TextField
                      fullWidth
                      size='small'
                      label={t('kenfut.metadata.ctaLabel')}
                      value={cta.label}
                      onChange={event =>
                        updateCTA(index, { label: event.target.value })
                      }
                    />
                    <TextField
                      select
                      size='small'
                      label={t('kenfut.metadata.ctaStyle')}
                      value={cta.style}
                      sx={{ minWidth: 110 }}
                      onChange={event =>
                        updateCTA(index, {
                          style: event.target.value as CTA['style'],
                        })
                      }
                    >
                      <MenuItem value='primary'>
                        {t('kenfut.metadata.ctaStylePrimary')}
                      </MenuItem>
                      <MenuItem value='secondary'>
                        {t('kenfut.metadata.ctaStyleSecondary')}
                      </MenuItem>
                    </TextField>
                    <Button
                      color='error'
                      onClick={() =>
                        update(
                          'ctas',
                          value.ctas.filter(item => item.id !== cta.id),
                        )
                      }
                    >
                      {t('kenfut.common.remove')}
                    </Button>
                  </Stack>
                  <Stack direction='row' spacing={1} alignItems='center'>
                    <Button
                      size='small'
                      variant='outlined'
                      onClick={() => setPicker(index)}
                    >
                      {t('kenfut.metadata.selectTarget')}
                    </Button>
                    <Typography variant='body2' sx={{ wordBreak: 'break-all' }}>
                      {cta.target.type === 'node'
                        ? `/node/${cta.target.node_id || ''}`
                        : cta.target.type === 'site'
                          ? cta.target.page
                          : cta.target.type === 'product'
                            ? `${cta.target.product_id} / ${cta.target.page_key}`
                            : cta.target.url || t('kenfut.metadata.noTarget')}
                    </Typography>
                  </Stack>
                  <TextField
                    size='small'
                    label={t('kenfut.metadata.ctaParams')}
                    multiline
                    rows={2}
                    value={ctaParams[cta.id] || ''}
                    onChange={event =>
                      setCtaParams(current => ({
                        ...current,
                        [cta.id]: event.target.value,
                      }))
                    }
                    helperText={t('kenfut.metadata.ctaParamsHint')}
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={cta.new_tab}
                        onChange={(_, checked) =>
                          updateCTA(index, { new_tab: checked })
                        }
                      />
                    }
                    label={t('kenfut.metadata.newTab')}
                  />
                </Stack>
              ))}
              <Box>
                <Button
                  variant='outlined'
                  size='small'
                  disabled={value.ctas.length >= 2}
                  onClick={() =>
                    update('ctas', [
                      ...value.ctas,
                      {
                        id: uuidv4(),
                        label: '',
                        style: value.ctas.length ? 'secondary' : 'primary',
                        new_tab: false,
                        target: { type: 'site', page: 'home' },
                      },
                    ])
                  }
                >
                  {t('kenfut.metadata.addCta')}
                </Button>
              </Box>
            </Stack>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
        <Button
          variant='contained'
          disabled={!loaded || loading || saving}
          onClick={save}
        >
          {saving
            ? t('kenfut.metadata.saving')
            : t('kenfut.metadata.saveDraft')}
        </Button>
      </DialogActions>
      <PagePicker
        open={picker !== null}
        nodeOnly={picker === 'related'}
        excludeIds={
          picker === 'related' ? [nodeId, ...value.related_node_ids] : []
        }
        onClose={() => setPicker(null)}
        onSelect={(target, page) => {
          if (picker === 'related' && target.node_id) {
            setRelatedTitles(current => ({
              ...current,
              [target.node_id!]: page.title,
            }));
            update('related_node_ids', [
              ...value.related_node_ids,
              target.node_id,
            ]);
          } else if (typeof picker === 'number') updateCTA(picker, { target });
        }}
      />
    </Dialog>
  );
}

export function ContentMetadataButton({
  nodeId,
  onSaved,
  content,
  contentType,
}: {
  nodeId: string;
  onSaved?: () => void;
  content?: string;
  contentType?: string;
}) {
  const { t } = useTranslation();
  const { kb_id } = useAppSelector(state => state.config);
  const [open, setOpen] = useState(false);
  const [channel, setChannel] = useState<string>('docs');
  const [category, setCategory] = useState<string>('');
  const [refreshTick, setRefreshTick] = useState(0);

  // 按当前内容的展示入口与分类给出状态标签，方便快速辨识
  useEffect(() => {
    if (!nodeId || !kb_id) return;
    const controller = new AbortController();
    getMetadata(nodeId, kb_id, controller.signal)
      .then(metadata => {
        if (!controller.signal.aborted) {
          setChannel(metadata.channel || 'docs');
          setCategory(metadata.category || '');
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [nodeId, kb_id, refreshTick]);

  const isArticle = channel === 'article' || channel === 'both';
  const baseLabel = isArticle
    ? t('kenfut.metadata.articleSettings')
    : t('kenfut.metadata.contentSettings');
  const buttonLabel =
    isArticle && category.trim()
      ? `${baseLabel} · ${category.trim()}`
      : baseLabel;

  return (
    <>
      <Button
        size='small'
        variant='outlined'
        onClick={() => setOpen(true)}
        sx={{
          maxWidth: 200,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {buttonLabel}
      </Button>
      <ContentMetadataEditor
        nodeId={nodeId}
        open={open}
        content={content}
        contentType={contentType}
        onClose={() => setOpen(false)}
        onLoaded={metadata => {
          setChannel(metadata.channel || 'docs');
          setCategory(metadata.category || '');
        }}
        onSaved={metadata => {
          setChannel(metadata.channel || 'docs');
          setCategory(metadata.category || '');
          setRefreshTick(current => current + 1);
          onSaved?.();
        }}
      />
    </>
  );
}
