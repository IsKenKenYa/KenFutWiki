import { ITreeItem } from '@/api';
import Cascader from '@/components/Cascader';
import { VersionCanUse } from '@/components/VersionMask';
import { BUSINESS_VERSION_PERMISSION } from '@/constant/version';
import VersionPublish from '@/pages/release/components/VersionPublish';
import { postApiV1Node } from '@/request';
import { V1NodeDetailResp } from '@/request/types';
import { useAppSelector } from '@/store';
import { addOpacityToColor, getShortcutKeyText } from '@/utils';
import { Ellipsis, message } from '@ctzhian/ui';
import {
  Box,
  Button,
  FormControlLabel,
  IconButton,
  Skeleton,
  Stack,
  styled,
  Switch,
  Tooltip,
  useTheme,
} from '@mui/material';
import {
  IconBaocun,
  IconDaochu,
  IconGengduo,
  IconMuluzhankai,
} from '@panda-wiki/icons';
import dayjs from 'dayjs';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { WrapContext } from '..';
import DocAddByCustomText from '../../component/DocAddByCustomText';
import DocDelete from '../../component/DocDelete';

interface HeaderProps {
  edit: boolean;
  detail: V1NodeDetailResp;
  updateDetail: (detail: V1NodeDetailResp) => void;
  handleSave: () => void;
  handleExport: (type: string) => void;
  autoSave?: boolean;
  onAutoSaveChange?: (enabled: boolean) => void;
  extraActions?: React.ReactNode;
}

const Header = ({
  edit,
  detail,
  updateDetail,
  handleSave,
  handleExport,
  autoSave = true,
  onAutoSaveChange,
  extraActions,
}: HeaderProps) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const navigate = useNavigate();
  const firstLoad = useRef(true);
  const [wikiUrl, setWikiUrl] = useState<string>('');
  const wikiUrlRef = useRef(wikiUrl);

  useEffect(() => {
    wikiUrlRef.current = wikiUrl;
  }, [wikiUrl]);

  const { kb_id, nav_id, license, kbList } = useAppSelector(
    state => state.config,
  );

  const currentKb = useMemo(() => {
    return kbList?.find(item => item.id === kb_id);
  }, [kbList, kb_id]);

  const {
    catalogOpen,
    nodeDetail,
    setCatalogOpen,
    refreshCatalog,
    catalogData,
  } = useOutletContext<WrapContext>();

  const [renameOpen, setRenameOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);

  const [showSaveTip, setShowSaveTip] = useState(false);

  const isBusiness = useMemo(() => {
    return BUSINESS_VERSION_PERMISSION.includes(license.edition!);
  }, [license]);

  useEffect(() => {
    if (currentKb?.access_settings?.base_url) {
      setWikiUrl(currentKb.access_settings.base_url);
      return;
    }
    const host = currentKb?.access_settings?.hosts?.[0] || '';
    if (host === '') return;
    const { ssl_ports = [], ports = [] } = currentKb?.access_settings || {};

    if (ssl_ports) {
      if (ssl_ports.includes(443)) setWikiUrl(`https://${host}`);
      else if (ssl_ports.length > 0)
        setWikiUrl(`https://${host}:${ssl_ports[0]}`);
    } else if (ports) {
      if (ports.includes(80)) setWikiUrl(`http://${host}`);
      else if (ports.length > 0) setWikiUrl(`http://${host}:${ports[0]}`);
    }
  }, [currentKb]);

  const handlePublish = useCallback(() => {
    if (nodeDetail?.status === 2 && !edit) {
      message.info(t('editor.alreadyLatest'));
    } else {
      handleSave();
      setTimeout(() => {
        setPublishOpen(true);
      }, 200);
    }
  }, [nodeDetail, edit, handleSave, t]);

  const handleDeleteAndNavigate = async () => {
    // 深度优先遍历树，按照目录顺序收集所有文档
    const collectDocs = (items: ITreeItem[]): ITreeItem[] => {
      const docs: ITreeItem[] = [];
      // 先对 items 按 order 排序，与 Catalog 渲染顺序保持一致
      const sortedItems = [...items].sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0),
      );
      sortedItems.forEach(item => {
        if (item.type === 2) {
          // 是文档，添加到列表
          docs.push(item);
        }
        if (item.children && item.children.length > 0) {
          // 递归处理子节点
          docs.push(...collectDocs(item.children));
        }
      });
      return docs;
    };

    // 使用删除前的原始数据查找下一个文档
    const allDocs = collectDocs(catalogData);

    // 找到下一个文档
    let nextDoc = null;
    if (allDocs.length > 0) {
      // 找到当前文档在列表中的索引
      const currentIndex = allDocs.findIndex(
        (doc: ITreeItem) => doc.id === detail.id,
      );

      if (currentIndex !== -1) {
        // 如果当前文档不是最后一个，选择下一个文档
        if (currentIndex < allDocs.length - 1) {
          nextDoc = allDocs[currentIndex + 1];
        }
        // 如果当前文档是最后一个但不是唯一的，选择前一个文档
        else if (allDocs.length > 1) {
          nextDoc = allDocs[currentIndex - 1];
        }
      }
    }

    // 刷新目录数据（删除后更新目录显示）
    await refreshCatalog();

    // 导航到下一个文档或首页
    if (nextDoc) {
      // 有其他文档，导航到下一个文档
      navigate(`/doc/editor/${nextDoc.id}`);
    } else {
      // 没有其他文档，回到首页
      navigate('/');
    }
  };

  useEffect(() => {
    if (nodeDetail?.updated_at && !firstLoad.current) {
      setShowSaveTip(true);
      setTimeout(() => {
        setShowSaveTip(false);
      }, 1500);
    }
    firstLoad.current = false;
  }, [nodeDetail?.updated_at]);

  return (
    <Box sx={{ p: 1 }}>
      <Stack
        direction={'row'}
        alignItems={'center'}
        gap={1}
        justifyContent={'space-between'}
        sx={{ height: '40px' }}
      >
        {!catalogOpen && (
          <Stack
            alignItems='center'
            justifyContent='space-between'
            onClick={() => setCatalogOpen(true)}
            sx={{
              cursor: 'pointer',
              color: 'text.tertiary',
              ':hover': {
                color: 'text.primary',
              },
            }}
          >
            <IconMuluzhankai
              sx={{
                fontSize: 24,
              }}
            />
          </Stack>
        )}
        {detail.meta?.content_type === 'md' && (
          <Box
            component={'span'}
            sx={{
              fontSize: 10,
              color: 'white',
              background: 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
              px: 1,
              flexShrink: 0,
              fontWeight: '500',
              borderRadius: '4px',
              height: '20px',
              lineHeight: '20px',
              display: 'inline-block',
            }}
          >
            MD
          </Box>
        )}
        {detail.lang && detail.lang !== 'zh' && (
          <Box
            component={'span'}
            sx={{
              fontSize: 10,
              color: 'white',
              background: 'linear-gradient(135deg, #8ec5fc 0%, #e0c3fc 100%)',
              px: 1,
              flexShrink: 0,
              fontWeight: '500',
              borderRadius: '4px',
              height: '20px',
              lineHeight: '20px',
              display: 'inline-block',
              textTransform: 'uppercase',
            }}
          >
            {detail.lang}
          </Box>
        )}
        <Stack sx={{ width: 0, flex: 1 }}>
          {detail?.name ? (
            <Ellipsis sx={{ fontSize: 14, fontWeight: 'bold' }}>
              <Box
                component='span'
                sx={{ cursor: 'pointer' }}
                // onClick={() => setRenameOpen(true)}
              >
                {detail.name}
              </Box>
            </Ellipsis>
          ) : (
            <Skeleton variant='text' width={300} height={24} />
          )}
          <Stack
            direction={'row'}
            alignItems={'center'}
            gap={0.5}
            sx={{ fontSize: 12, color: 'text.tertiary' }}
          >
            <IconBaocun sx={{ fontSize: 12 }} />
            {showSaveTip ? (
              t('editor.saved')
            ) : nodeDetail?.updated_at ? (
              dayjs(nodeDetail.updated_at).format('YYYY-MM-DD HH:mm:ss')
            ) : (
              <Skeleton variant='text' width={100} height={24} />
            )}
            {onAutoSaveChange && (
              <FormControlLabel
                sx={{
                  ml: 1,
                  mr: 0,
                  '& .MuiFormControlLabel-label': {
                    fontSize: 12,
                    color: 'text.tertiary',
                  },
                }}
                control={
                  <Switch
                    size='small'
                    checked={autoSave}
                    onChange={e => onAutoSaveChange(e.target.checked)}
                  />
                }
                label={t('editor.autoSave')}
              />
            )}
          </Stack>
        </Stack>
        <Stack direction={'row'} gap={1}>
          {extraActions}
          <Cascader
            list={[
              {
                key: 'copy',
                textSx: { flex: 1 },
                label: (
                  <StyledMenuSelect>{t('editor.duplicate')}</StyledMenuSelect>
                ),
                onClick: () => {
                  if (kb_id) {
                    postApiV1Node({
                      name: t('editor.copyNameSuffix', { name: detail.name }),
                      content: detail.content,
                      kb_id,
                      nav_id: nav_id || detail.nav_id || '',
                      parent_id: detail.parent_id || undefined,
                      type: 2,
                      emoji: detail.meta?.emoji,
                    }).then(res => {
                      message.success(t('common.copied'));
                      window.open(`/doc/editor/${res.id}`, '_blank');
                    });
                  }
                },
              },
              {
                key: 'translate',
                textSx: { flex: 1 },
                label: (
                  <StyledMenuSelect>
                    {t('editor.createTranslation')}
                  </StyledMenuSelect>
                ),
                disabled: detail.lang === 'en',
                onClick: () => {
                  if (kb_id) {
                    postApiV1Node({
                      name: detail.name || '',
                      content: detail.content,
                      kb_id,
                      nav_id: nav_id || detail.nav_id || '',
                      parent_id: detail.parent_id || undefined,
                      type: 2,
                      emoji: detail.meta?.emoji,
                      lang: 'en',
                      translate_from_node_id: detail.id,
                    }).then(res => {
                      message.success(t('editor.translationCreated'));
                      window.open(`/doc/editor/${res.id}`, '_blank');
                    });
                  }
                },
              },
              {
                key: 'front_doc',
                textSx: { flex: 1 },
                label: (
                  <StyledMenuSelect>{t('editor.viewOnSite')}</StyledMenuSelect>
                ),
                onClick: () => {
                  if (detail.status !== 2 && !detail.publisher_id) {
                    message.warning(t('editor.notPublished'));
                    return;
                  }
                  window.open(
                    `${wikiUrlRef.current}/node/${detail.id}`,
                    '_blank',
                  );
                },
              },
              {
                key: 'version',
                textSx: { flex: 1 },
                label: (
                  <StyledMenuSelect disabled={!isBusiness}>
                    {t('history.title')}
                    <VersionCanUse permission={BUSINESS_VERSION_PERMISSION} />
                  </StyledMenuSelect>
                ),
                onClick: () => {
                  if (isBusiness) {
                    navigate(`/doc/editor/history/${detail.id}`);
                  }
                },
              },
              {
                key: 'rename',
                textSx: { flex: 1 },
                label: (
                  <StyledMenuSelect>{t('editor.rename')}</StyledMenuSelect>
                ),
                onClick: () => {
                  setRenameOpen(true);
                },
              },
              {
                key: 'delete',
                textSx: { flex: 1 },
                label: (
                  <StyledMenuSelect type='error'>
                    {t('common.delete')}
                  </StyledMenuSelect>
                ),
                onClick: () => {
                  setDelOpen(true);
                },
              },
            ]}
            context={
              <IconButton
                size='small'
                disabled={!detail.name}
                sx={{ flexShrink: 0 }}
              >
                <IconGengduo sx={{ fontSize: 14 }} />
              </IconButton>
            }
          />
          <Cascader
            list={[
              {
                key: 'html',
                label: (
                  <Stack
                    direction={'row'}
                    alignItems={'center'}
                    gap={1}
                    sx={{
                      fontSize: 14,
                      px: 2,
                      lineHeight: '40px',
                      height: 40,
                      width: 140,
                      borderRadius: '5px',
                      cursor: 'pointer',
                      ':hover': {
                        bgcolor: addOpacityToColor(
                          theme.palette.primary.main,
                          0.1,
                        ),
                      },
                    }}
                  >
                    {t('editor.exportHtml')}
                  </Stack>
                ),
                onClick: () => handleExport('html'),
              },
              {
                key: 'md',
                label: (
                  <Stack
                    direction={'row'}
                    alignItems={'center'}
                    gap={1}
                    sx={{
                      fontSize: 14,
                      px: 2,
                      lineHeight: '40px',
                      height: 40,
                      width: 140,
                      borderRadius: '5px',
                      cursor: 'pointer',
                      ':hover': {
                        bgcolor: addOpacityToColor(
                          theme.palette.primary.main,
                          0.1,
                        ),
                      },
                    }}
                  >
                    {t('editor.exportMarkdown')}
                  </Stack>
                ),
                onClick: () => handleExport('md'),
              },
            ]}
            context={
              <Button
                size='small'
                variant='outlined'
                disabled={!detail.name}
                startIcon={<IconDaochu sx={{ fontSize: 14 }} />}
              >
                {t('editor.export')}
              </Button>
            }
          />
          <Cascader
            list={[
              {
                key: 'save',
                label: (
                  <Tooltip
                    title={<Box>{getShortcutKeyText(['ctrl', 's'])}</Box>}
                    placement='right'
                    arrow
                  >
                    <Stack
                      direction={'row'}
                      alignItems={'center'}
                      gap={1}
                      sx={{
                        fontSize: 14,
                        px: 2,
                        lineHeight: '40px',
                        height: 40,
                        width: 140,
                        borderRadius: '5px',
                        cursor: 'pointer',
                        ':hover': {
                          bgcolor: addOpacityToColor(
                            theme.palette.primary.main,
                            0.1,
                          ),
                        },
                      }}
                    >
                      {t('common.save')}
                    </Stack>
                  </Tooltip>
                ),
                onClick: handleSave,
              },
              {
                key: 'save_publish',
                label: (
                  <Stack
                    direction={'row'}
                    alignItems={'center'}
                    gap={1}
                    sx={{
                      fontSize: 14,
                      px: 2,
                      lineHeight: '40px',
                      height: 40,
                      width: 140,
                      borderRadius: '5px',
                      cursor: 'pointer',
                      ':hover': {
                        bgcolor: addOpacityToColor(
                          theme.palette.primary.main,
                          0.1,
                        ),
                      },
                    }}
                  >
                    {t('editor.saveAndPublish')}
                  </Stack>
                ),
                onClick: handlePublish,
              },
            ]}
            context={
              <Button
                size='small'
                variant='contained'
                disabled={!detail.name}
                startIcon={<IconBaocun sx={{ fontSize: 14 }} />}
              >
                {t('common.save')}
              </Button>
            }
          />
        </Stack>
      </Stack>
      <DocAddByCustomText
        type={detail.type}
        open={renameOpen}
        onClose={() => {
          setRenameOpen(false);
        }}
        data={detail}
        setDetail={updateDetail}
      />
      <VersionPublish
        open={publishOpen}
        defaultSelected={[detail.id!]}
        onClose={() => setPublishOpen(false)}
        refresh={() =>
          updateDetail({
            status: 2,
          })
        }
      />
      <DocDelete
        open={delOpen}
        onClose={() => {
          setDelOpen(false);
        }}
        onDeleted={handleDeleteAndNavigate}
        data={[
          {
            ...detail,
            emoji: detail.meta?.emoji || '',
            parent_id: '',
            summary: detail.meta?.summary || '',
            position: 0,
            status: 1,
          },
        ]}
      />
    </Box>
  );
};

const StyledMenuSelect = styled('div')<{
  disabled?: boolean;
  type?: 'default' | 'error';
}>(({ theme, disabled = false, type = 'default' }) => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between ',
  fontSize: 14,
  padding: theme.spacing(0, 2),
  lineHeight: '40px',
  height: 40,
  minWidth: 106,
  borderRadius: '5px',
  color: disabled
    ? theme.palette.text.secondary
    : type === 'error'
      ? theme.palette.error.main
      : theme.palette.text.primary,
  cursor: disabled ? 'not-allowed' : 'pointer',
  ':hover': {
    backgroundColor: disabled
      ? 'transparent'
      : type === 'error'
        ? addOpacityToColor(theme.palette.error.main, 0.1)
        : addOpacityToColor(theme.palette.primary.main, 0.1),
  },
}));

export default Header;
