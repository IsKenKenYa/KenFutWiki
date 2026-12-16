import ErrorComponent from '@/components/error';
import StoreProvider from '@/provider';
import type { KBDetail } from '@/assets/type';
import { ThemeStoreProvider } from '@/provider/themeStore';
import { getShareV1AppWebInfo } from '@/request/ShareApp';
import Script from 'next/script';
import { Box } from '@mui/material';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v16-appRouter';
import type { Metadata, Viewport } from 'next';
import { headers, cookies } from 'next/headers';
import { getSelectorsByUserAgent } from 'react-device-detect';
import { getBasePath, getImagePath } from '@/utils';
import { getPublicSite } from '@/features/kenfut/server';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { localeHtmlLang } from '@/i18n/routing';
import './globals.css';

// 字体走对象存储分片（unicode-range 按需加载），中文全量覆盖且源站零字体流量；
// 分片生成见 .scratch/harmonyos/build-font-split.py，桶上路径 fonts/harmonyos-sc/
const FONT_CSS_URL =
  process.env.FONT_CSS_URL ||
  'https://kenfutwiki-demo.cn-nb2.rains3.com/fonts/harmonyos-sc/all.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export async function generateMetadata(): Promise<Metadata> {
  const kbDetail: any = await getShareV1AppWebInfo();
  const basePath = getBasePath(kbDetail?.base_url || '');
  const icon = getImagePath(kbDetail?.settings?.icon || '', basePath);
  return {
    metadataBase: new URL((await getPublicSite()).origin),
    title: kbDetail?.settings?.title || 'KenFutWiki',
    description: kbDetail?.settings?.desc || '',
    keywords: kbDetail?.settings?.keyword || '',
    icons: {
      icon: icon
        ? icon
        : [
            {
              url: `${basePath}/favicon.png`,
              sizes: '32x32',
              type: 'image/png',
            },
            {
              url: `${basePath}/icon-192.png`,
              sizes: '192x192',
              type: 'image/png',
            },
            {
              url: `${basePath}/icon-512.png`,
              sizes: '512x512',
              type: 'image/png',
            },
          ],
    },
    openGraph: {
      title: kbDetail?.settings?.title || 'KenFutWiki',
      description: kbDetail?.settings?.desc || '',
      images: icon ? [icon] : [],
    },
  };
}

const Layout = async ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  const headersList = await headers();
  const userAgent = headersList.get('user-agent');
  const cookieStore = await cookies();
  const themeMode = (cookieStore.get('theme_mode')?.value || 'light') as
    | 'light'
    | 'dark';

  let error: any = null;

  const [kbDetailResolve] = await Promise.allSettled([getShareV1AppWebInfo()]);
  const kbDetail = (
    kbDetailResolve.status === 'fulfilled' ? kbDetailResolve.value : undefined
  ) as KBDetail | undefined;
  if (kbDetailResolve.status === 'rejected') error = kbDetailResolve.reason;

  const { isMobile } = getSelectorsByUserAgent(userAgent || '') || {
    isMobile: false,
  };

  const basePath = getBasePath(kbDetail?.base_url || '');
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);

  return (
    <html
      lang={localeHtmlLang[locale as keyof typeof localeHtmlLang] ?? 'zh-CN'}
    >
      <head>
        {/* 字体分片按需加载：unicode-range 声明使浏览器只下载页面实际
            用到的 CJK 分片，全部来自对象存储，源站零字体流量 */}
        <link rel='stylesheet' href={FONT_CSS_URL} />
      </head>
      <Script
        id='base-path'
        strategy='beforeInteractive'
        dangerouslySetInnerHTML={{
          __html: `window._BASE_PATH_ = ${JSON.stringify(basePath).replace(/</g, '\\u003c')};`,
        }}
      />
      <body className={themeMode === 'dark' ? 'dark' : 'light'}>
        <AppRouterCacheProvider>
          <NextIntlClientProvider messages={messages}>
            <ThemeStoreProvider themeMode={themeMode}>
              <StoreProvider
                kbDetail={kbDetail}
                themeMode={themeMode || 'light'}
                mobile={isMobile}
              >
                <Box
                  sx={{
                    bgcolor: 'background.paper',
                    height: error ? '100vh' : 'auto',
                  }}
                  id='app-theme-root'
                >
                  {error ? <ErrorComponent error={error} /> : children}
                </Box>
              </StoreProvider>
            </ThemeStoreProvider>
          </NextIntlClientProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
};

export default Layout;
