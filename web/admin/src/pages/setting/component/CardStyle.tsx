import {
  BlogDetailStyle,
  BlogListStyle,
  ContentDistinction,
  DocStyle,
  ThemeAndStyleSetting,
  ThemeMode,
} from '@/api/type';
import doc_width_full from '@/assets/images/full.png';
import doc_width_normal from '@/assets/images/normal.png';
import doc_width_wide from '@/assets/images/wide.png';
import { putApiV1App } from '@/request/App';
import { DomainAppDetailResp } from '@/request/types';
import { useAppSelector } from '@/store';
import { message } from '@ctzhian/ui';
import {
  Box,
  FormControlLabel,
  Radio,
  RadioGroup,
  Stack,
  Switch,
  Tooltip,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Controller, useForm } from 'react-hook-form';
import { FormItem, SettingCardItem } from './Common';
import {
  BlogDetailWireframe,
  BlogListWireframe,
  DistinctionWireframe,
  DocStyleWireframe,
  LiveStylePreview,
  StyleOptionGrid,
} from './StylePresetCards';

interface CardStyleProps {
  id: string;
  data: DomainAppDetailResp;
  refresh: (value: ThemeMode & ThemeAndStyleSetting) => void;
}

const CardStyle = ({ id, data, refresh }: CardStyleProps) => {
  const { t } = useTranslation();
  const [isEdit, setIsEdit] = useState(false);
  const { kb_id } = useAppSelector(state => state.config);
  const { control, handleSubmit, setValue, watch } = useForm<
    ThemeMode & ThemeAndStyleSetting
  >({
    defaultValues: {
      doc_width: 'full',
      blog_list_style: 'cards',
      blog_detail_style: 'clean',
      doc_style: 'classic',
      content_distinction: 'balanced',
      allow_raw_html_scripts: false,
    },
  });

  const blogListStyle = (watch('blog_list_style') || 'cards') as BlogListStyle;
  const blogDetailStyle = (watch('blog_detail_style') ||
    'clean') as BlogDetailStyle;
  const docStyle = (watch('doc_style') || 'classic') as DocStyle;
  const contentDistinction = (watch('content_distinction') ||
    'balanced') as ContentDistinction;

  const onSubmit = (value: ThemeMode & ThemeAndStyleSetting) => {
    putApiV1App(
      { id },
      {
        kb_id,
        settings: {
          ...data.settings,
          theme_and_style: {
            ...data.settings?.theme_and_style,
            doc_width: value.doc_width,
            blog_list_style: value.blog_list_style,
            blog_detail_style: value.blog_detail_style,
            doc_style: value.doc_style,
            content_distinction: value.content_distinction,
            allow_raw_html_scripts: Boolean(value.allow_raw_html_scripts),
          } as DomainAppDetailResp['settings'] extends {
            theme_and_style?: infer T;
          }
            ? T
            : never,
        },
      },
    ).then(() => {
      refresh(value);
      message.success(t('common.saveSuccess'));
      setIsEdit(false);
    });
  };

  useEffect(() => {
    const style = data.settings?.theme_and_style;
    setValue('doc_width', style?.doc_width || 'full');
    setValue(
      'blog_list_style',
      (style?.blog_list_style as BlogListStyle) || 'cards',
    );
    setValue(
      'blog_detail_style',
      (style?.blog_detail_style as BlogDetailStyle) || 'clean',
    );
    setValue('doc_style', (style?.doc_style as DocStyle) || 'classic');
    setValue(
      'content_distinction',
      (style?.content_distinction as ContentDistinction) || 'balanced',
    );
    setValue(
      'allow_raw_html_scripts',
      Boolean(
        (style as { allow_raw_html_scripts?: boolean } | undefined)
          ?.allow_raw_html_scripts,
      ),
    );
  }, [data, setValue]);

  return (
    <SettingCardItem
      title={t('setting.styleTitle')}
      isEdit={isEdit}
      onSubmit={handleSubmit(onSubmit)}
    >
      <FormItem
        label={t('setting.pageWidth')}
        sx={{ alignItems: 'flex-start' }}
      >
        <Controller
          control={control}
          name='doc_width'
          render={({ field }) => (
            <RadioGroup
              row
              {...field}
              onChange={e => {
                field.onChange(e.target.value);
                setIsEdit(true);
              }}
            >
              <Stack sx={{ width: 200, mr: 2 }}>
                <img
                  src={doc_width_full}
                  width={200}
                  alt={t('enum.docWidth.full')}
                />
                <FormControlLabel
                  value={'full'}
                  control={<Radio size='small' />}
                  label={<Box>{t('enum.docWidth.full')}</Box>}
                />
              </Stack>
              <Stack sx={{ width: 200, mr: 2, cursor: 'pointer' }}>
                <Tooltip
                  placement='top'
                  title={t('setting.widthHint', { width: 1120 })}
                  arrow
                >
                  <img
                    src={doc_width_wide}
                    width={200}
                    alt={t('enum.docWidth.wide')}
                  />
                </Tooltip>
                <FormControlLabel
                  value={'wide'}
                  control={<Radio size='small' />}
                  label={<Box>{t('enum.docWidth.wide')}</Box>}
                />
              </Stack>
              <Stack sx={{ width: 200, cursor: 'pointer' }}>
                <Tooltip
                  placement='top'
                  title={t('setting.widthHint', { width: 880 })}
                  arrow
                >
                  <img
                    src={doc_width_normal}
                    width={200}
                    alt={t('enum.docWidth.normal')}
                  />
                </Tooltip>
                <FormControlLabel
                  value={'normal'}
                  control={<Radio size='small' />}
                  label={<Box>{t('enum.docWidth.normal')}</Box>}
                />
              </Stack>
            </RadioGroup>
          )}
        />
      </FormItem>

      <FormItem
        label={t('setting.blogListStyle')}
        sx={{ alignItems: 'flex-start' }}
      >
        <Controller
          control={control}
          name='blog_list_style'
          render={({ field }) => (
            <StyleOptionGrid<BlogListStyle>
              value={(field.value as BlogListStyle) || 'cards'}
              onChange={next => {
                field.onChange(next);
                setIsEdit(true);
              }}
              options={[
                {
                  value: 'cards',
                  label: t('setting.blogListStyleCards'),
                  description: t('setting.blogListStyleCardsDesc'),
                  wireframe: <BlogListWireframe style='cards' />,
                },
                {
                  value: 'editorial',
                  label: t('setting.blogListStyleEditorial'),
                  description: t('setting.blogListStyleEditorialDesc'),
                  wireframe: <BlogListWireframe style='editorial' />,
                },
                {
                  value: 'list',
                  label: t('setting.blogListStyleList'),
                  description: t('setting.blogListStyleListDesc'),
                  wireframe: <BlogListWireframe style='list' />,
                },
                {
                  value: 'masonry',
                  label: t('setting.blogListStyleMasonry'),
                  description: t('setting.blogListStyleMasonryDesc'),
                  wireframe: <BlogListWireframe style='masonry' />,
                },
              ]}
            />
          )}
        />
      </FormItem>

      <FormItem
        label={t('setting.blogDetailStyle')}
        sx={{ alignItems: 'flex-start' }}
      >
        <Controller
          control={control}
          name='blog_detail_style'
          render={({ field }) => (
            <StyleOptionGrid<BlogDetailStyle>
              value={(field.value as BlogDetailStyle) || 'clean'}
              onChange={next => {
                field.onChange(next);
                setIsEdit(true);
              }}
              options={[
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
          )}
        />
      </FormItem>

      <FormItem label={t('setting.docStyle')} sx={{ alignItems: 'flex-start' }}>
        <Controller
          control={control}
          name='doc_style'
          render={({ field }) => (
            <StyleOptionGrid<DocStyle>
              value={(field.value as DocStyle) || 'classic'}
              onChange={next => {
                field.onChange(next);
                setIsEdit(true);
              }}
              options={[
                {
                  value: 'classic',
                  label: t('setting.docStyleClassic'),
                  description: t('setting.docStyleClassicDesc'),
                  wireframe: <DocStyleWireframe style='classic' />,
                },
                {
                  value: 'modern',
                  label: t('setting.docStyleModern'),
                  description: t('setting.docStyleModernDesc'),
                  wireframe: <DocStyleWireframe style='modern' />,
                },
              ]}
            />
          )}
        />
      </FormItem>

      <FormItem
        label={t('setting.contentDistinction')}
        sx={{ alignItems: 'flex-start' }}
      >
        <Controller
          control={control}
          name='content_distinction'
          render={({ field }) => (
            <StyleOptionGrid<ContentDistinction>
              value={(field.value as ContentDistinction) || 'balanced'}
              onChange={next => {
                field.onChange(next);
                setIsEdit(true);
              }}
              options={[
                {
                  value: 'strong',
                  label: t('setting.contentDistinctionStrong'),
                  description: t('setting.contentDistinctionStrongDesc'),
                  wireframe: <DistinctionWireframe distinction='strong' />,
                },
                {
                  value: 'balanced',
                  label: t('setting.contentDistinctionBalanced'),
                  description: t('setting.contentDistinctionBalancedDesc'),
                  wireframe: <DistinctionWireframe distinction='balanced' />,
                },
                {
                  value: 'unified',
                  label: t('setting.contentDistinctionUnified'),
                  description: t('setting.contentDistinctionUnifiedDesc'),
                  wireframe: <DistinctionWireframe distinction='unified' />,
                },
              ]}
            />
          )}
        />
      </FormItem>

      <FormItem
        label={t('setting.stylePreviewTitle')}
        sx={{ alignItems: 'flex-start' }}
      >
        <LiveStylePreview
          blogListStyle={blogListStyle}
          blogDetailStyle={blogDetailStyle}
          docStyle={docStyle}
          contentDistinction={contentDistinction}
        />
      </FormItem>

      <FormItem
        label={t('setting.rawHtmlScriptsTitle')}
        sx={{ alignItems: 'flex-start' }}
      >
        <Stack spacing={0.5}>
          <Controller
            control={control}
            name='allow_raw_html_scripts'
            render={({ field }) => (
              <FormControlLabel
                control={
                  <Switch
                    checked={Boolean(field.value)}
                    onChange={(_, checked) => {
                      field.onChange(checked);
                      setIsEdit(true);
                    }}
                  />
                }
                label={t('setting.rawHtmlScriptsLabel')}
              />
            )}
          />
          <Typography variant='caption' color='text.secondary'>
            {t('setting.rawHtmlScriptsDesc')}
          </Typography>
        </Stack>
      </FormItem>
    </SettingCardItem>
  );
};

export default CardStyle;
