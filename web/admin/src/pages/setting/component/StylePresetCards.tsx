import type {
  BlogDetailStyle,
  BlogListStyle,
  ContentDistinction,
  DocStyle,
} from '@/api/type';
import {
  Box,
  Radio,
  RadioGroup,
  Stack,
  Tab,
  Tabs,
  Typography,
  alpha,
} from '@mui/material';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export type VisualPresetOption<T extends string> = {
  value: T;
  label: string;
  description: string;
  wireframe: ReactNode;
};

export function StyleOptionGrid<T extends string>({
  value,
  options,
  onChange,
  compact = false,
}: {
  value: T;
  options: VisualPresetOption<T>[];
  onChange: (next: T) => void;
  compact?: boolean;
}) {
  return (
    <RadioGroup
      value={value}
      onChange={event => onChange(event.target.value as T)}
      sx={{
        display: 'grid',
        gridTemplateColumns: compact
          ? 'repeat(auto-fill, minmax(156px, 1fr))'
          : 'repeat(auto-fill, minmax(184px, 1fr))',
        gap: 1.5,
        width: '100%',
      }}
    >
      {options.map(option => {
        const selected = option.value === value;
        return (
          <Box
            key={option.value}
            component='label'
            sx={theme => ({
              display: 'block',
              p: 1.25,
              borderRadius: 2,
              border: '1.5px solid',
              borderColor: selected ? 'primary.main' : 'divider',
              bgcolor: selected
                ? alpha(theme.palette.primary.main, 0.04)
                : 'background.paper',
              cursor: 'pointer',
              transition:
                'border-color 0.15s ease, background-color 0.15s ease',
              '&:hover': {
                borderColor: selected
                  ? 'primary.main'
                  : alpha(theme.palette.primary.main, 0.45),
              },
              '&:focus-within': {
                outline: `2px solid ${alpha(theme.palette.primary.main, 0.35)}`,
                outlineOffset: 1,
              },
            })}
          >
            <Box
              sx={{
                height: compact ? 64 : 76,
                borderRadius: 1.5,
                bgcolor: 'action.hover',
                border: '1px solid',
                borderColor: 'divider',
                p: 1,
                mb: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              {option.wireframe}
            </Box>
            <Stack direction='row' alignItems='center' spacing={0.5}>
              <Radio
                size='small'
                value={option.value}
                checked={selected}
                sx={{ p: 0.25 }}
              />
              <Typography variant='body2' sx={{ fontWeight: 600 }}>
                {option.label}
              </Typography>
            </Stack>
            <Typography
              variant='caption'
              color='text.secondary'
              sx={{
                display: 'block',
                mt: 0.5,
                pl: 0.5,
                lineHeight: 1.45,
              }}
            >
              {option.description}
            </Typography>
          </Box>
        );
      })}
    </RadioGroup>
  );
}

export function BlogListWireframe({ style }: { style: BlogListStyle }) {
  if (style === 'editorial') {
    return (
      <svg width='100%' height='100%' viewBox='0 0 140 56' fill='none'>
        <rect x='2' y='2' width='68' height='26' rx='3' fill='#CBD5E1' />
        <rect x='76' y='6' width='56' height='5' rx='2' fill='#94A3B8' />
        <rect x='76' y='15' width='44' height='4' rx='2' fill='#CBD5E1' />
        <rect x='2' y='34' width='64' height='20' rx='3' fill='#E2E8F0' />
        <rect x='74' y='34' width='64' height='20' rx='3' fill='#E2E8F0' />
      </svg>
    );
  }
  if (style === 'list') {
    return (
      <svg width='100%' height='100%' viewBox='0 0 140 56' fill='none'>
        <rect x='2' y='4' width='36' height='14' rx='2.5' fill='#CBD5E1' />
        <rect x='44' y='6' width='78' height='4.5' rx='2' fill='#94A3B8' />
        <rect x='44' y='13' width='58' height='3.5' rx='1.5' fill='#CBD5E1' />
        <rect x='2' y='23' width='36' height='14' rx='2.5' fill='#CBD5E1' />
        <rect x='44' y='25' width='72' height='4.5' rx='2' fill='#94A3B8' />
        <rect x='44' y='32' width='54' height='3.5' rx='1.5' fill='#CBD5E1' />
        <rect x='2' y='42' width='36' height='12' rx='2.5' fill='#CBD5E1' />
        <rect x='44' y='44' width='66' height='4.5' rx='2' fill='#94A3B8' />
      </svg>
    );
  }
  if (style === 'masonry') {
    return (
      <svg width='100%' height='100%' viewBox='0 0 140 56' fill='none'>
        <rect x='2' y='2' width='64' height='34' rx='3' fill='#CBD5E1' />
        <rect x='2' y='40' width='48' height='4' rx='2' fill='#94A3B8' />
        <rect x='2' y='47' width='36' height='3.5' rx='1.5' fill='#CBD5E1' />
        <rect x='74' y='2' width='64' height='34' rx='3' fill='#CBD5E1' />
        <rect x='74' y='40' width='52' height='4' rx='2' fill='#94A3B8' />
        <rect x='74' y='47' width='38' height='3.5' rx='1.5' fill='#CBD5E1' />
      </svg>
    );
  }
  return (
    <svg width='100%' height='100%' viewBox='0 0 140 56' fill='none'>
      <rect x='2' y='3' width='41' height='24' rx='3' fill='#CBD5E1' />
      <rect x='2' y='31' width='34' height='4' rx='2' fill='#94A3B8' />
      <rect x='2' y='38' width='28' height='3' rx='1.5' fill='#CBD5E1' />
      <rect x='49' y='3' width='41' height='24' rx='3' fill='#CBD5E1' />
      <rect x='49' y='31' width='34' height='4' rx='2' fill='#94A3B8' />
      <rect x='49' y='38' width='26' height='3' rx='1.5' fill='#CBD5E1' />
      <rect x='96' y='3' width='41' height='24' rx='3' fill='#CBD5E1' />
      <rect x='96' y='31' width='34' height='4' rx='2' fill='#94A3B8' />
      <rect x='96' y='38' width='28' height='3' rx='1.5' fill='#CBD5E1' />
    </svg>
  );
}

export function BlogDetailWireframe({
  style,
}: {
  style: BlogDetailStyle | '';
}) {
  if (style === '') {
    return (
      <svg width='100%' height='100%' viewBox='0 0 140 56' fill='none'>
        <rect
          x='18'
          y='6'
          width='104'
          height='44'
          rx='4'
          stroke='#94A3B8'
          strokeWidth='1.5'
          strokeDasharray='4 3'
        />
        <rect x='34' y='16' width='72' height='5' rx='2' fill='#94A3B8' />
        <rect x='34' y='26' width='56' height='4' rx='2' fill='#CBD5E1' />
        <rect x='34' y='34' width='64' height='4' rx='2' fill='#CBD5E1' />
      </svg>
    );
  }
  if (style === 'with_toc') {
    return (
      <svg width='100%' height='100%' viewBox='0 0 140 56' fill='none'>
        <rect x='10' y='6' width='80' height='6' rx='2' fill='#94A3B8' />
        <rect x='10' y='16' width='80' height='16' rx='3' fill='#CBD5E1' />
        <rect x='10' y='37' width='76' height='4' rx='2' fill='#CBD5E1' />
        <rect x='10' y='45' width='66' height='4' rx='2' fill='#CBD5E1' />
        <line
          x1='100'
          y1='8'
          x2='100'
          y2='48'
          stroke='#CBD5E1'
          strokeWidth='1.5'
        />
        <rect x='106' y='10' width='24' height='3.5' rx='1.5' fill='#64748B' />
        <rect x='106' y='18' width='20' height='3' rx='1.5' fill='#CBD5E1' />
        <rect x='106' y='25' width='22' height='3' rx='1.5' fill='#CBD5E1' />
      </svg>
    );
  }
  if (style === 'hero') {
    return (
      <svg width='100%' height='100%' viewBox='0 0 140 56' fill='none'>
        <rect x='14' y='4' width='80' height='5' rx='2' fill='#64748B' />
        <rect x='4' y='13' width='132' height='24' rx='3' fill='#94A3B8' />
        <rect x='14' y='42' width='112' height='3.5' rx='1.5' fill='#CBD5E1' />
        <rect x='14' y='49' width='92' height='3.5' rx='1.5' fill='#CBD5E1' />
      </svg>
    );
  }
  if (style === 'magazine') {
    return (
      <svg width='100%' height='100%' viewBox='0 0 140 56' fill='none'>
        <rect x='6' y='6' width='56' height='6' rx='2' fill='#64748B' />
        <rect x='6' y='16' width='48' height='3.5' rx='1.5' fill='#CBD5E1' />
        <rect x='6' y='22' width='40' height='3.5' rx='1.5' fill='#CBD5E1' />
        <rect x='70' y='4' width='64' height='26' rx='3' fill='#94A3B8' />
        <rect x='22' y='36' width='96' height='4' rx='2' fill='#CBD5E1' />
        <rect x='22' y='44' width='84' height='4' rx='2' fill='#CBD5E1' />
      </svg>
    );
  }
  if (style === 'narrow') {
    return (
      <svg width='100%' height='100%' viewBox='0 0 140 56' fill='none'>
        <rect x='36' y='6' width='68' height='6' rx='2' fill='#64748B' />
        <rect x='36' y='17' width='68' height='4' rx='2' fill='#CBD5E1' />
        <rect x='36' y='25' width='64' height='4' rx='2' fill='#CBD5E1' />
        <rect x='36' y='33' width='68' height='4' rx='2' fill='#CBD5E1' />
        <rect x='36' y='41' width='56' height='4' rx='2' fill='#CBD5E1' />
      </svg>
    );
  }
  return (
    <svg width='100%' height='100%' viewBox='0 0 140 56' fill='none'>
      <rect x='22' y='6' width='96' height='6' rx='2' fill='#64748B' />
      <rect x='22' y='16' width='96' height='14' rx='3' fill='#CBD5E1' />
      <rect x='22' y='35' width='96' height='4' rx='2' fill='#CBD5E1' />
      <rect x='22' y='43' width='82' height='4' rx='2' fill='#CBD5E1' />
    </svg>
  );
}

export function DocStyleWireframe({ style }: { style: DocStyle }) {
  if (style === 'modern') {
    return (
      <svg width='100%' height='100%' viewBox='0 0 140 56' fill='none'>
        <rect x='4' y='4' width='26' height='48' rx='3' fill='#E2E8F0' />
        <rect x='38' y='6' width='54' height='5' rx='2' fill='#64748B' />
        <rect x='38' y='16' width='62' height='3.5' rx='1.5' fill='#CBD5E1' />
        <rect x='38' y='23' width='56' height='3.5' rx='1.5' fill='#CBD5E1' />
        <rect
          x='38'
          y='34'
          width='28'
          height='14'
          rx='2.5'
          stroke='#94A3B8'
          strokeWidth='1.2'
        />
        <rect
          x='72'
          y='34'
          width='28'
          height='14'
          rx='2.5'
          stroke='#94A3B8'
          strokeWidth='1.2'
        />
        <line
          x1='110'
          y1='8'
          x2='110'
          y2='46'
          stroke='#94A3B8'
          strokeWidth='1.5'
        />
        <rect x='115' y='10' width='20' height='3' rx='1.5' fill='#94A3B8' />
        <rect x='115' y='17' width='16' height='3' rx='1.5' fill='#CBD5E1' />
      </svg>
    );
  }
  return (
    <svg width='100%' height='100%' viewBox='0 0 140 56' fill='none'>
      <rect x='4' y='4' width='28' height='48' rx='3' fill='#CBD5E1' />
      <rect x='38' y='7' width='8' height='8' rx='2' fill='#94A3B8' />
      <rect x='50' y='8' width='48' height='5' rx='2' fill='#64748B' />
      <rect x='38' y='20' width='64' height='4' rx='2' fill='#CBD5E1' />
      <rect x='38' y='28' width='58' height='4' rx='2' fill='#CBD5E1' />
      <rect x='38' y='44' width='24' height='3.5' rx='1.5' fill='#94A3B8' />
      <rect x='78' y='44' width='24' height='3.5' rx='1.5' fill='#94A3B8' />
      <rect x='110' y='10' width='24' height='3.5' rx='1.5' fill='#CBD5E1' />
      <rect x='110' y='18' width='20' height='3.5' rx='1.5' fill='#CBD5E1' />
    </svg>
  );
}

export function DistinctionWireframe({
  distinction,
}: {
  distinction: ContentDistinction;
}) {
  if (distinction === 'strong') {
    return (
      <svg width='100%' height='100%' viewBox='0 0 140 56' fill='none'>
        <rect
          x='4'
          y='6'
          width='60'
          height='44'
          rx='4'
          stroke='#64748B'
          strokeWidth='1.5'
        />
        <circle cx='14' cy='16' r='4' fill='#94A3B8' />
        <rect x='22' y='14' width='24' height='4' rx='2' fill='#64748B' />
        <rect x='10' y='24' width='48' height='10' rx='2' fill='#CBD5E1' />
        <rect x='10' y='38' width='18' height='6' rx='3' fill='#94A3B8' />
        <rect x='76' y='6' width='60' height='44' rx='4' fill='#E2E8F0' />
        <rect x='82' y='12' width='14' height='32' rx='2' fill='#CBD5E1' />
        <rect x='102' y='14' width='28' height='4' rx='2' fill='#64748B' />
        <rect x='102' y='22' width='24' height='3.5' rx='1.5' fill='#94A3B8' />
      </svg>
    );
  }
  if (distinction === 'unified') {
    return (
      <svg width='100%' height='100%' viewBox='0 0 140 56' fill='none'>
        <rect x='8' y='8' width='56' height='40' rx='4' fill='#E2E8F0' />
        <rect x='16' y='16' width='36' height='4.5' rx='2' fill='#64748B' />
        <rect x='16' y='25' width='40' height='3.5' rx='1.5' fill='#CBD5E1' />
        <rect x='16' y='33' width='32' height='3.5' rx='1.5' fill='#CBD5E1' />
        <rect x='76' y='8' width='56' height='40' rx='4' fill='#E2E8F0' />
        <rect x='84' y='16' width='36' height='4.5' rx='2' fill='#64748B' />
        <rect x='84' y='25' width='40' height='3.5' rx='1.5' fill='#CBD5E1' />
        <rect x='84' y='33' width='32' height='3.5' rx='1.5' fill='#CBD5E1' />
      </svg>
    );
  }
  return (
    <svg width='100%' height='100%' viewBox='0 0 140 56' fill='none'>
      <rect x='6' y='8' width='58' height='40' rx='4' fill='#E2E8F0' />
      <rect x='12' y='14' width='46' height='12' rx='2' fill='#CBD5E1' />
      <rect x='12' y='30' width='34' height='4' rx='2' fill='#64748B' />
      <rect x='12' y='38' width='22' height='3.5' rx='1.5' fill='#94A3B8' />
      <rect x='76' y='8' width='58' height='40' rx='4' fill='#E2E8F0' />
      <rect x='82' y='14' width='12' height='28' rx='2' fill='#CBD5E1' />
      <rect x='98' y='16' width='30' height='4' rx='2' fill='#64748B' />
      <rect x='98' y='24' width='26' height='3.5' rx='1.5' fill='#94A3B8' />
    </svg>
  );
}

export function LiveStylePreview({
  blogListStyle,
  blogDetailStyle,
  docStyle,
  contentDistinction,
}: {
  blogListStyle: BlogListStyle;
  blogDetailStyle: BlogDetailStyle;
  docStyle: DocStyle;
  contentDistinction: ContentDistinction;
}) {
  const { t } = useTranslation();
  const [previewTab, setPreviewTab] = useState<'list' | 'detail' | 'doc'>(
    'list',
  );

  return (
    <Box
      sx={{
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 2,
        p: 2,
        bgcolor: 'background.default',
        width: '100%',
      }}
    >
      <Stack
        direction='row'
        alignItems='center'
        justifyContent='space-between'
        sx={{ mb: 1.5 }}
      >
        <Typography variant='subtitle2' sx={{ fontWeight: 600 }}>
          {t('setting.stylePreviewTitle')}
        </Typography>
        <Tabs
          value={previewTab}
          onChange={(_, next: 'list' | 'detail' | 'doc') => setPreviewTab(next)}
          sx={{ minHeight: 30 }}
        >
          <Tab
            value='list'
            label={t('setting.stylePreviewBlogList')}
            sx={{ minHeight: 30, py: 0.5, fontSize: 12 }}
          />
          <Tab
            value='detail'
            label={t('setting.stylePreviewBlogDetail')}
            sx={{ minHeight: 30, py: 0.5, fontSize: 12 }}
          />
          <Tab
            value='doc'
            label={t('setting.stylePreviewDoc')}
            sx={{ minHeight: 30, py: 0.5, fontSize: 12 }}
          />
        </Tabs>
      </Stack>

      <Box
        sx={{
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 1.5,
          bgcolor: 'background.paper',
          p: 2,
          minHeight: 168,
        }}
      >
        {previewTab === 'list' && (
          <Stack spacing={1.5}>
            {blogListStyle === 'editorial' &&
              contentDistinction !== 'unified' && (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: '1.2fr 1fr',
                    gap: 1.5,
                    p: 1,
                    borderRadius: 1.5,
                    border: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  <Box
                    sx={{
                      height: 54,
                      borderRadius: 1,
                      bgcolor: 'action.selected',
                    }}
                  />
                  <Stack justifyContent='center' spacing={0.75}>
                    <Box
                      sx={{
                        height: 8,
                        width: '80%',
                        borderRadius: 1,
                        bgcolor: 'text.secondary',
                      }}
                    />
                    <Box
                      sx={{
                        height: 6,
                        width: '60%',
                        borderRadius: 1,
                        bgcolor: 'action.hover',
                      }}
                    />
                  </Stack>
                </Box>
              )}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns:
                  blogListStyle === 'list'
                    ? '1fr'
                    : blogListStyle === 'editorial' ||
                        blogListStyle === 'masonry'
                      ? 'repeat(2, 1fr)'
                      : 'repeat(3, 1fr)',
                gap: 1.25,
              }}
            >
              {[1, 2, 3].slice(0, blogListStyle === 'list' ? 2 : 3).map(idx => (
                <Box
                  key={idx}
                  sx={{
                    p: contentDistinction === 'strong' ? 1 : 0.5,
                    borderRadius: 1.5,
                    border: '1px solid',
                    borderColor:
                      contentDistinction === 'strong'
                        ? 'divider'
                        : 'transparent',
                    display: blogListStyle === 'list' ? 'flex' : 'block',
                    gap: 1.25,
                    alignItems: 'center',
                  }}
                >
                  <Box
                    sx={{
                      width: blogListStyle === 'list' ? 68 : '100%',
                      height:
                        blogListStyle === 'masonry'
                          ? 62
                          : blogListStyle === 'list'
                            ? 42
                            : 44,
                      borderRadius: 1,
                      bgcolor: 'action.selected',
                      mb: blogListStyle === 'list' ? 0 : 0.75,
                      flexShrink: 0,
                    }}
                  />
                  <Stack spacing={0.5} sx={{ flex: 1 }}>
                    {contentDistinction !== 'unified' && (
                      <Stack direction='row' spacing={0.5} alignItems='center'>
                        <Box
                          sx={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            bgcolor: 'action.disabled',
                          }}
                        />
                        <Box
                          sx={{
                            height: 5,
                            width: 36,
                            borderRadius: 1,
                            bgcolor: 'action.hover',
                          }}
                        />
                      </Stack>
                    )}
                    <Box
                      sx={{
                        height: 7,
                        width: '85%',
                        borderRadius: 1,
                        bgcolor: 'text.secondary',
                      }}
                    />
                    <Box
                      sx={{
                        height: 5,
                        width: '65%',
                        borderRadius: 1,
                        bgcolor: 'action.hover',
                      }}
                    />
                  </Stack>
                </Box>
              ))}
            </Box>
          </Stack>
        )}

        {previewTab === 'detail' && (
          <Stack
            direction='row'
            spacing={2}
            justifyContent='center'
            alignItems='flex-start'
          >
            <Box
              sx={{
                width:
                  blogDetailStyle === 'narrow'
                    ? '54%'
                    : blogDetailStyle === 'with_toc'
                      ? '68%'
                      : blogDetailStyle === 'hero'
                        ? '92%'
                        : '76%',
              }}
            >
              {blogDetailStyle === 'magazine' ? (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 1.5,
                    mb: 1.5,
                    alignItems: 'center',
                  }}
                >
                  <Stack spacing={0.75}>
                    <Box
                      sx={{
                        height: 10,
                        width: '90%',
                        borderRadius: 1,
                        bgcolor: 'text.secondary',
                      }}
                    />
                    <Box
                      sx={{
                        height: 6,
                        width: '70%',
                        borderRadius: 1,
                        bgcolor: 'action.hover',
                      }}
                    />
                  </Stack>
                  <Box
                    sx={{
                      height: 60,
                      borderRadius: 1.5,
                      bgcolor: 'action.selected',
                    }}
                  />
                </Box>
              ) : (
                <>
                  <Box
                    sx={{
                      height: 10,
                      width: '65%',
                      borderRadius: 1,
                      bgcolor: 'text.secondary',
                      mb: 1,
                    }}
                  />
                  <Box
                    sx={{
                      height: blogDetailStyle === 'hero' ? 68 : 46,
                      width: '100%',
                      borderRadius: 1.5,
                      bgcolor: 'action.selected',
                      mb: 1.25,
                    }}
                  />
                </>
              )}
              <Stack spacing={0.75}>
                <Box
                  sx={{
                    height: 6,
                    width: '100%',
                    borderRadius: 1,
                    bgcolor: 'action.hover',
                  }}
                />
                <Box
                  sx={{
                    height: 6,
                    width: '92%',
                    borderRadius: 1,
                    bgcolor: 'action.hover',
                  }}
                />
                <Box
                  sx={{
                    height: 6,
                    width: '78%',
                    borderRadius: 1,
                    bgcolor: 'action.hover',
                  }}
                />
              </Stack>
            </Box>
            {blogDetailStyle === 'with_toc' && (
              <Stack
                spacing={0.75}
                sx={{
                  width: '24%',
                  pl: 1.25,
                  borderLeft: '1px solid',
                  borderColor: 'divider',
                }}
              >
                <Box
                  sx={{
                    height: 6,
                    width: '80%',
                    borderRadius: 1,
                    bgcolor: 'primary.main',
                  }}
                />
                <Box
                  sx={{
                    height: 5,
                    width: '65%',
                    borderRadius: 1,
                    bgcolor: 'action.hover',
                  }}
                />
                <Box
                  sx={{
                    height: 5,
                    width: '75%',
                    borderRadius: 1,
                    bgcolor: 'action.hover',
                  }}
                />
              </Stack>
            )}
          </Stack>
        )}

        {previewTab === 'doc' && (
          <Stack direction='row' spacing={1.5} alignItems='stretch'>
            <Stack
              spacing={0.75}
              sx={{
                width: '22%',
                p: 1,
                borderRadius: 1,
                bgcolor: 'action.hover',
              }}
            >
              <Box
                sx={{
                  height: 6,
                  width: '85%',
                  borderRadius: 1,
                  bgcolor: 'text.secondary',
                }}
              />
              <Box
                sx={{
                  height: 5,
                  width: '70%',
                  borderRadius: 1,
                  bgcolor: 'action.disabled',
                }}
              />
              <Box
                sx={{
                  height: 5,
                  width: '75%',
                  borderRadius: 1,
                  bgcolor: 'action.disabled',
                }}
              />
            </Stack>
            <Stack spacing={1} sx={{ flex: 1 }}>
              <Stack direction='row' spacing={0.75} alignItems='center'>
                {docStyle === 'classic' && contentDistinction !== 'unified' && (
                  <Box
                    sx={{
                      width: 12,
                      height: 12,
                      borderRadius: 0.75,
                      bgcolor: 'action.disabled',
                    }}
                  />
                )}
                <Box
                  sx={{
                    height: 9,
                    width: '55%',
                    borderRadius: 1,
                    bgcolor: 'text.secondary',
                  }}
                />
              </Stack>
              <Box
                sx={{
                  height: 6,
                  width: '100%',
                  borderRadius: 1,
                  bgcolor: 'action.hover',
                }}
              />
              <Box
                sx={{
                  height: 6,
                  width: '88%',
                  borderRadius: 1,
                  bgcolor: 'action.hover',
                }}
              />
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 1,
                  pt: 1.5,
                  mt: 'auto',
                }}
              >
                <Box
                  sx={{
                    height:
                      docStyle === 'modern' || contentDistinction === 'unified'
                        ? 28
                        : 12,
                    borderRadius: 1,
                    border:
                      docStyle === 'modern' || contentDistinction === 'unified'
                        ? '1px solid'
                        : 'none',
                    borderColor: 'divider',
                    bgcolor:
                      docStyle === 'modern' || contentDistinction === 'unified'
                        ? 'transparent'
                        : 'action.hover',
                  }}
                />
                <Box
                  sx={{
                    height:
                      docStyle === 'modern' || contentDistinction === 'unified'
                        ? 28
                        : 12,
                    borderRadius: 1,
                    border:
                      docStyle === 'modern' || contentDistinction === 'unified'
                        ? '1px solid'
                        : 'none',
                    borderColor: 'divider',
                    bgcolor:
                      docStyle === 'modern' || contentDistinction === 'unified'
                        ? 'transparent'
                        : 'action.hover',
                  }}
                />
              </Box>
            </Stack>
            <Stack
              spacing={0.75}
              sx={{
                width: '18%',
                pl: 1,
                borderLeft:
                  docStyle === 'modern' || contentDistinction === 'unified'
                    ? '1px solid'
                    : 'none',
                borderColor: 'divider',
              }}
            >
              <Box
                sx={{
                  height: 5,
                  width: '80%',
                  borderRadius: 1,
                  bgcolor: 'primary.main',
                }}
              />
              <Box
                sx={{
                  height: 5,
                  width: '65%',
                  borderRadius: 1,
                  bgcolor: 'action.hover',
                }}
              />
            </Stack>
          </Stack>
        )}
      </Box>
    </Box>
  );
}
