'use client';
import React from 'react';
import { Box, Divider, Stack, Link, alpha } from '@mui/material';
import { useState } from 'react';
import { IconDianhua, IconWeixingongzhonghao } from '@panda-wiki/icons';
import Overlay from './Overlay';
import SocialLink from '../footer/SocialLink';
import { DocWidth } from '../constants';
import { PROJECT_NAME } from '../constants';
import { decodeBase64 } from '../utils';

interface DomainSocialMediaAccount {
  channel?: string;
  icon?: string;
  link?: string;
  text?: string;
  phone?: string;
}

interface CustomStyle {
  allow_theme_switching?: boolean;
  header_search_placeholder?: string;
  show_brand_info?: boolean;
  social_media_accounts?: DomainSocialMediaAccount[];
  footer_show_intro?: boolean;
}

export interface BrandGroup {
  name: string;
  links: {
    name: string;
    url: string;
  }[];
}

interface FooterSetting {
  footer_style: 'simple' | 'complex';
  corp_name: string;
  icp: string;
  brand_name: string;
  brand_desc: string;
  brand_logo: string;
  brand_groups: BrandGroup[];
}

const Footer = React.memo(
  ({
    mobile,
    catalogWidth,
    showBrand = true,
    isDocPage = false,
    docWidth = 'full',
    customStyle,
    footerSetting,
    legalSlot,
  }: {
    mobile?: boolean;
    catalogWidth?: number;
    showBrand?: boolean;
    isDocPage?: boolean;
    docWidth?: string;
    customStyle?: CustomStyle;
    footerSetting?: FooterSetting;
    legalSlot?: React.ReactNode;
  }) => {
    const [curOverlayType, setCurOverlayType] = useState('');
    const [open, setOpen] = useState(false);
    const [wechatData, setWechatData] = useState<{ src: string; text: string }>(
      {
        src: '',
        text: '',
      },
    );
    const [phoneData, setPhoneData] = useState<{ phone: string; text: string }>(
      {
        phone: '',
        text: '',
      },
    );

    const hasIntroContent =
      customStyle?.footer_show_intro !== false &&
      Boolean(
        footerSetting?.brand_logo ||
          footerSetting?.brand_name ||
          footerSetting?.brand_desc ||
          (customStyle?.social_media_accounts?.length || 0) > 0,
      );
    const hasBrandGroups = (footerSetting?.brand_groups?.length || 0) > 0;
    const hasTopSection = hasIntroContent || hasBrandGroups;
    const hasPrimaryLegal = Boolean(
      footerSetting?.corp_name ||
        footerSetting?.icp ||
        customStyle?.show_brand_info !== false,
    );

    if (mobile)
      return (
        <>
          <Box
            component='footer'
            id='footer'
            sx={theme => ({
              position: 'relative',
              fontSize: '13px',
              fontWeight: 'normal',
              zIndex: 1,
              paddingInline: 3,
              bgcolor: alpha(theme.palette.text.primary, 0.025),
              borderTop: '1px solid',
              borderColor: 'divider',
              inlineSize: '100%',
              '.MuiLink-root': {
                color: 'inherit',
              },
            })}
          >
            {hasTopSection && (
              <Box pt={4} pb={3}>
                {hasIntroContent && (
                  <Box sx={{ mb: 3 }}>
                    <Stack direction={'row'} alignItems={'center'} gap={1}>
                      {footerSetting?.brand_logo && (
                        <img
                          src={footerSetting.brand_logo}
                          alt={footerSetting.brand_name || 'KenFutWiki'}
                          height={24}
                        />
                      )}
                      <Box
                        sx={{
                          fontWeight: 'bold',
                          lineHeight: '32px',
                          fontSize: 24,
                          color: 'text.primary',
                        }}
                      >
                        {footerSetting?.brand_name}
                      </Box>
                    </Stack>
                    {footerSetting?.brand_desc && (
                      <Box
                        sx={theme => ({
                          fontSize: 12,
                          lineHeight: '26px',
                          mt: 2,
                          color: alpha(theme.palette.text.primary, 0.7),
                        })}
                      >
                        {footerSetting.brand_desc}
                      </Box>
                    )}
                    <Stack direction={'column'} gap={2.5} mt={2}>
                      {customStyle?.social_media_accounts?.map(
                        (account, index) => {
                          if (account.channel === 'link')
                            return <SocialLink key={index} account={account} />;
                          return (
                            <Stack
                              direction={'row'}
                              key={index}
                              sx={theme => ({
                                position: 'relative',
                                color: alpha(theme.palette.text.primary, 0.7),
                              })}
                              gap={1}
                              onClick={() => {
                                setCurOverlayType(account.channel || '');
                                if (account.channel === 'phone') {
                                  setPhoneData({
                                    phone: account.phone || '',
                                    text: account.text || '',
                                  });
                                  setOpen(true);
                                }
                                if (account.channel === 'wechat_oa') {
                                  setWechatData({
                                    src: account.icon || '',
                                    text: account.text || '',
                                  });
                                  setOpen(true);
                                }
                              }}
                            >
                              {account.channel === 'wechat_oa' && (
                                <IconWeixingongzhonghao
                                  sx={{ fontSize: '20px', color: 'inherit' }}
                                />
                              )}
                              {account.channel === 'phone' && (
                                <IconDianhua
                                  sx={{ fontSize: '20px', color: 'inherit' }}
                                ></IconDianhua>
                              )}
                              <Box
                                sx={{
                                  lineHeight: '24px',
                                  fontSize: '14px',
                                  color: 'inherit',
                                }}
                              >
                                {account.text}
                              </Box>
                              {account.channel === 'wechat_oa' &&
                                (account?.text || account?.icon) && (
                                  <Stack
                                    direction={'column'}
                                    alignItems={'center'}
                                    p={1.5}
                                    sx={theme => ({
                                      position: 'absolute',
                                      bottom: '100%',
                                      transform: 'translateY(-10px)',
                                      left: 0,
                                      boxShadow:
                                        ' 0px 4px 8px 0px ' +
                                        alpha(theme.palette.text.primary, 0.25),
                                      borderRadius: '4px',
                                      bgcolor: theme.palette.background.default,
                                    })}
                                    gap={1}
                                    display={'none'}
                                    zIndex={999}
                                  >
                                    {account.icon && (
                                      <img
                                        src={account.icon}
                                        width={83}
                                        height={83}
                                      ></img>
                                    )}
                                    {account.text && (
                                      <Box
                                        sx={{
                                          fontSize: '12px',
                                          lineHeight: '16px',
                                          color: 'text.primary',
                                          maxWidth: '83px',

                                          textAlign: 'center',
                                        }}
                                      >
                                        {account.text}
                                      </Box>
                                    )}
                                  </Stack>
                                )}
                            </Stack>
                          );
                        },
                      )}
                    </Stack>
                  </Box>
                )}

                <Stack direction={'row'} flexWrap={'wrap'} gap={2}>
                  {footerSetting?.brand_groups?.map((group, idx) => (
                    <Stack
                      gap={1}
                      key={group.name}
                      sx={{
                        fontSize: 14,
                        lineHeight: '22px',
                        width: 'calc(50% - 8px)',
                        ...(idx > 1 && {
                          mt: 1,
                        }),
                        '& a:hover': {
                          color: 'primary.main',
                        },
                      }}
                    >
                      <Box
                        sx={{
                          fontSize: 16,
                          lineHeight: '24px',
                          mb: 1,
                          color: 'text.primary',
                        }}
                      >
                        {group.name}
                      </Box>
                      {group.links?.map(link => (
                        <Box
                          sx={theme => ({
                            color: alpha(theme.palette.text.primary, 0.5),
                          })}
                          key={link.name}
                        >
                          <Link
                            href={link?.url || ''}
                            target='_blank'
                            key={link.name}
                          >
                            {link.name}
                          </Link>
                        </Box>
                      ))}
                    </Stack>
                  ))}
                </Stack>
              </Box>
            )}

            {hasTopSection && (hasPrimaryLegal || legalSlot) && (
              <Box
                sx={theme => ({
                  blockSize: '1px',
                  inlineSize: '100%',
                  bgcolor: alpha(theme.palette.text.primary, 0.08),
                })}
              />
            )}

            {(hasPrimaryLegal || legalSlot) && (
              <Stack
                spacing={1}
                alignItems='center'
                sx={{
                  paddingBlock: 2,
                  textAlign: 'center',
                }}
              >
                {hasPrimaryLegal && (
                  <Stack
                    direction='row'
                    alignItems='center'
                    justifyContent='center'
                    flexWrap='wrap'
                    columnGap={1.5}
                    rowGap={0.5}
                    sx={theme => ({
                      fontSize: '13px',
                      lineHeight: '20px',
                      color: alpha(theme.palette.text.primary, 0.56),
                    })}
                  >
                    {!!footerSetting?.corp_name && (
                      <Box>{footerSetting.corp_name}</Box>
                    )}
                    {!!footerSetting?.icp && (
                      <Link
                        href='https://beian.miit.gov.cn/'
                        target='_blank'
                        rel='noopener noreferrer'
                        underline='hover'
                      >
                        {footerSetting.icp}
                      </Link>
                    )}
                    {customStyle?.show_brand_info !== false && (
                      <Box>{decodeBase64(PROJECT_NAME)}</Box>
                    )}
                  </Stack>
                )}
                {legalSlot}
              </Stack>
            )}
          </Box>
          <Overlay open={open} onClose={setOpen}>
            <Stack
              sx={theme => ({
                width: '270px',
                alignItems: 'center',
                borderRadius: '4px',
                boxShadow:
                  '0px 4px 8px 0px ' + alpha(theme.palette.text.primary, 0.25),
                bgcolor: theme.palette.background.default,
                padding: 3,
              })}
              gap={2}
            >
              {curOverlayType === 'wechat_oa' && (
                <>
                  <img
                    src={wechatData?.src}
                    width={'222px'}
                    height={'222px'}
                  ></img>
                  <Box
                    sx={theme => ({
                      fontSize: '24px',
                      lineHeight: '32px',
                      color: theme.palette.text.primary,
                    })}
                  >
                    {wechatData?.text}
                  </Box>
                </>
              )}
              {curOverlayType === 'phone' && (
                <>
                  <Box
                    sx={theme => ({
                      fontSize: '24px',
                      lineHeight: '32px',
                      color: theme.palette.text.primary,
                      width: '100%',
                    })}
                    onClick={() => {
                      window.location.href = `tel:${phoneData?.phone}`;
                    }}
                  >
                    {phoneData?.phone}
                  </Box>
                  <Stack
                    direction={'row'}
                    alignItems={'center'}
                    width={'100%'}
                    sx={theme => ({
                      fontSize: '24px',
                      lineHeight: '32px',
                      color: theme.palette.text.primary,
                    })}
                    gap={1}
                  >
                    <IconDianhua
                      sx={theme => ({
                        fontSize: '24px',
                        color: alpha(theme.palette.text.primary, 0.7),
                      })}
                    ></IconDianhua>
                    <Box
                      sx={theme => ({
                        fontSize: '24px',
                        lineHeight: '32px',
                        color: theme.palette.text.primary,
                      })}
                    >
                      {phoneData?.text}
                    </Box>
                  </Stack>
                </>
              )}
            </Stack>
          </Overlay>
        </>
      );

    return (
      <Box
        component='footer'
        id='footer'
        sx={theme => ({
          inlineSize: '100%',
          paddingInline: { xs: 3, sm: 5 },
          display: 'flex',
          flexDirection: 'row',
          justifyContent: 'center',
          fontSize: '13px',
          zIndex: 1,
          bgcolor: alpha(theme.palette.text.primary, 0.025),
          borderTop: '1px solid',
          borderColor: 'divider',
          '.MuiLink-root': {
            color: 'inherit',
          },
        })}
      >
        <Box
          sx={{
            inlineSize: '100%',
            maxInlineSize: 1200,
          }}
        >
          {hasTopSection && (
            <Box sx={{ paddingBlock: 5 }}>
              <Stack
                direction={'row'}
                gap={8}
                justifyContent={!hasIntroContent ? 'center' : 'flex-start'}
              >
                {hasIntroContent && (
                  <Stack
                    direction={'column'}
                    sx={{ width: '30%', minWidth: 200 }}
                    gap={3}
                  >
                    <Stack direction={'row'} alignItems={'center'} gap={1}>
                      {footerSetting?.brand_logo && (
                        <img
                          src={footerSetting.brand_logo}
                          alt={footerSetting.brand_name || 'KenFutWiki'}
                          height={36}
                        />
                      )}
                      <Box
                        sx={{
                          fontWeight: 'bold',
                          lineHeight: '32px',
                          fontSize: 24,
                          color: 'text.primary',
                        }}
                      >
                        {footerSetting?.brand_name}
                      </Box>
                    </Stack>

                    {footerSetting?.brand_desc && (
                      <Box
                        sx={theme => ({
                          fontSize: 14,
                          lineHeight: '26px',
                          color: alpha(theme.palette.text.primary, 0.7),
                        })}
                      >
                        {footerSetting.brand_desc}
                      </Box>
                    )}
                    <Stack direction={'column'} gap={'26px'}>
                      {customStyle?.social_media_accounts?.map(
                        (account, index) => {
                          if (account.channel === 'link')
                            return <SocialLink key={index} account={account} />;
                          return (
                            <Stack
                              direction={'row'}
                              key={index}
                              sx={theme => ({
                                position: 'relative',
                                '&:hover': {
                                  color: theme.palette.primary.main,
                                },
                                '&:hover .popup': {
                                  display: 'flex !important',
                                },
                                color: alpha(theme.palette.text.primary, 0.7),
                                cursor: 'default',
                              })}
                              gap={1}
                            >
                              {account.channel === 'wechat_oa' && (
                                <IconWeixingongzhonghao
                                  sx={{ fontSize: '20px', color: 'inherit' }}
                                ></IconWeixingongzhonghao>
                              )}
                              {account.channel === 'phone' && (
                                <IconDianhua
                                  sx={{ fontSize: '20px', color: 'inherit' }}
                                ></IconDianhua>
                              )}

                              <Box
                                sx={{
                                  lineHeight: '24px',
                                  fontSize: '14px',
                                  color: 'inherit',
                                }}
                              >
                                {account.text}
                              </Box>
                              {account.channel === 'wechat_oa' &&
                                (account?.text || account?.icon) && (
                                  <Stack
                                    className={'popup'}
                                    direction={'column'}
                                    alignItems={'center'}
                                    p={1.5}
                                    sx={theme => ({
                                      position: 'absolute',
                                      top: '40px',
                                      left: 0,
                                      boxShadow:
                                        ' 0px 4px 8px 0px ' +
                                        alpha(theme.palette.text.primary, 0.25),
                                      borderRadius: '4px',
                                      bgcolor: theme.palette.background.default,
                                    })}
                                    gap={1}
                                    display={'none'}
                                    zIndex={999}
                                  >
                                    {account.icon && (
                                      <img
                                        src={account.icon}
                                        width={120}
                                        height={120}
                                      ></img>
                                    )}
                                    {account.text && (
                                      <Box
                                        sx={{
                                          fontSize: '12px',
                                          lineHeight: '16px',
                                          color: 'text.primary',
                                          maxWidth: '120px',
                                          textAlign: 'center',
                                        }}
                                      >
                                        {account.text}
                                      </Box>
                                    )}
                                  </Stack>
                                )}
                              {account.channel === 'phone' &&
                                account?.phone && (
                                  <Stack
                                    className={'popup'}
                                    px={1.5}
                                    py={1}
                                    sx={theme => ({
                                      position: 'absolute',
                                      bottom: '100%',
                                      transform: 'translateY(-10px)',
                                      left: 0,
                                      boxShadow:
                                        '0px 4px 8px 0px ' +
                                        alpha(theme.palette.text.primary, 0.25),
                                      borderRadius: '4px',
                                      bgcolor: theme.palette.background.default,
                                    })}
                                    display={'none'}
                                    zIndex={999}
                                  >
                                    {account.phone && (
                                      <Box
                                        sx={{
                                          fontSize: '12px',
                                          lineHeight: '16px',
                                          color: 'text.primary',
                                          textAlign: 'center',
                                        }}
                                      >
                                        {account.phone}
                                      </Box>
                                    )}
                                  </Stack>
                                )}
                            </Stack>
                          );
                        },
                      )}
                    </Stack>
                  </Stack>
                )}

                <Stack
                  direction={'row'}
                  width={'100%'}
                  justifyContent={'flex-start'}
                  flexWrap='wrap'
                >
                  {footerSetting?.brand_groups?.map(group => (
                    <Stack
                      gap={1.5}
                      key={group.name}
                      sx={{
                        flex: '0 0 33.33%',
                        fontSize: 14,
                        lineHeight: '22px',
                        minWidth: '100px',
                        '& a:hover': {
                          color: 'primary.main',
                        },
                      }}
                    >
                      <Box
                        sx={{
                          fontSize: 16,
                          lineHeight: '24px',
                          mb: 1,
                          color: 'text.primary',
                        }}
                      >
                        {group.name}
                      </Box>
                      {group.links?.map(link => (
                        <Box
                          sx={theme => ({
                            color: alpha(theme.palette.text.primary, 0.5),
                          })}
                          key={link.name}
                        >
                          <Link
                            href={link?.url || ''}
                            target='_blank'
                            key={link.name}
                          >
                            {link.name}
                          </Link>
                        </Box>
                      ))}
                    </Stack>
                  ))}
                </Stack>
              </Stack>
            </Box>
          )}

          {hasTopSection && (hasPrimaryLegal || legalSlot) && (
            <Box
              sx={theme => ({
                bgcolor: alpha(theme.palette.text.primary, 0.08),
                inlineSize: '100%',
                blockSize: '1px',
              })}
            />
          )}
          {(hasPrimaryLegal || legalSlot) && (
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              alignItems='center'
              justifyContent={
                hasPrimaryLegal && legalSlot ? 'space-between' : 'center'
              }
              rowGap={1}
              columnGap={3}
              sx={{
                paddingBlock: 2,
                fontSize: '13px',
                lineHeight: '20px',
              }}
            >
              {hasPrimaryLegal && (
                <Stack
                  direction={'row'}
                  alignItems={'center'}
                  flexWrap='wrap'
                  justifyContent='center'
                  gap={1}
                  sx={theme => ({
                    color: alpha(theme.palette.text.primary, 0.56),
                  })}
                >
                  {!!footerSetting?.corp_name && (
                    <Box>{footerSetting?.corp_name}</Box>
                  )}
                  {!!footerSetting?.icp && (
                    <>
                      {!!footerSetting?.corp_name && (
                        <Divider
                          orientation='vertical'
                          flexItem
                          sx={theme => ({
                            mx: 0.5,
                            my: 0.25,
                            borderColor: alpha(
                              theme.palette.text.primary,
                              0.14,
                            ),
                          })}
                        />
                      )}
                      <Link
                        href='https://beian.miit.gov.cn/'
                        target='_blank'
                        rel='noopener noreferrer'
                        underline='hover'
                      >
                        {footerSetting?.icp}
                      </Link>
                    </>
                  )}
                  {customStyle?.show_brand_info !== false && (
                    <>
                      {(footerSetting?.corp_name || footerSetting?.icp) && (
                        <Divider
                          orientation='vertical'
                          flexItem
                          sx={theme => ({
                            mx: 0.5,
                            my: 0.25,
                            borderColor: alpha(
                              theme.palette.text.primary,
                              0.14,
                            ),
                          })}
                        />
                      )}
                      <Box>{decodeBase64(PROJECT_NAME)}</Box>
                    </>
                  )}
                </Stack>
              )}
              {legalSlot}
            </Stack>
          )}
        </Box>
      </Box>
    );
  },
);

Footer.displayName = 'Footer';

export default Footer;
