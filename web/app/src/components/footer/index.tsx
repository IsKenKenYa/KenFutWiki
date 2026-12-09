'use client';
import { useStore } from '@/provider';
import { useMemo } from 'react';
import { getImagePath } from '@/utils/getImagePath';
import { useBasePath, useLocaleBasePath } from '@/hooks';
import SoftwareNotice from '@/features/kenfut/SoftwareNotice';
import { localHref } from '@/features/kenfut/links';

import { alpha, Box } from '@mui/material';
import {
  Footer,
  WelcomeFooter as WelcomeFooterComponent,
} from '@panda-wiki/ui';

const footerShellSx = (theme: { palette: { text: { primary: string } } }) => ({
  inlineSize: '100%',
  bgcolor: alpha(theme.palette.text.primary, 0.025),
  borderTop: '1px solid',
  borderColor: 'divider',
});

export const FooterProvider = ({
  showBrand = true,
  isDocPage = false,
  isWelcomePage = false,
}: {
  showBrand?: boolean;
  isDocPage?: boolean;
  isWelcomePage?: boolean;
}) => {
  const { mobile = false, catalogWidth, kbDetail } = useStore();
  const basePath = useBasePath();
  const linkBasePath = useLocaleBasePath();
  const docWidth = useMemo(() => {
    if (isWelcomePage) return 'full';
    return kbDetail?.settings?.theme_and_style?.doc_width || 'full';
  }, [kbDetail, isWelcomePage]);
  const footerSetting = kbDetail?.settings?.footer_settings;
  const customStyle = kbDetail?.settings?.web_app_custom_style;

  return (
    <Box component='footer' sx={footerShellSx}>
      <Footer
        mobile={mobile}
        catalogWidth={catalogWidth}
        showBrand={showBrand}
        isDocPage={isDocPage}
        docWidth={docWidth}
        footerSetting={
          footerSetting
            ? {
                ...footerSetting,
                brand_logo: getImagePath(footerSetting?.brand_logo, basePath),
              }
            : undefined
        }
        customStyle={{
          ...customStyle,
          show_brand_info: customStyle?.show_brand_info ?? false,
          social_media_accounts: customStyle?.social_media_accounts?.map(
            (item: any) => ({
              ...item,
              ...(item.link
                ? { link: localHref(linkBasePath, item.link) }
                : {}),
              icon: getImagePath(item.icon, basePath),
            }),
          ),
        }}
      />
      <SoftwareNotice embedded />
    </Box>
  );
};

export const WelcomeFooter = ({
  showBrand = true,
}: {
  showBrand?: boolean;
}) => {
  const { mobile = false, catalogWidth, kbDetail } = useStore();
  const basePath = useBasePath();
  const linkBasePath = useLocaleBasePath();
  const footerSetting = kbDetail?.settings?.footer_settings;
  const customStyle = kbDetail?.settings?.web_app_custom_style;
  return (
    <Box component='footer' sx={footerShellSx}>
      <WelcomeFooterComponent
        mobile={mobile}
        catalogWidth={catalogWidth}
        showBrand={showBrand}
        isDocPage={false}
        docWidth='full'
        footerSetting={
          footerSetting
            ? {
                ...footerSetting,
                brand_logo: getImagePath(footerSetting?.brand_logo, basePath),
              }
            : undefined
        }
        customStyle={{
          ...customStyle,
          show_brand_info: customStyle?.show_brand_info ?? false,
          social_media_accounts: customStyle?.social_media_accounts?.map(
            (item: any) => ({
              ...item,
              ...(item.link
                ? { link: localHref(linkBasePath, item.link) }
                : {}),
              icon: getImagePath(item.icon, basePath),
            }),
          ),
        }}
      />
      <SoftwareNotice embedded />
    </Box>
  );
};

export default Footer;
