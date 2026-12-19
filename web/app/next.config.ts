import { withSentryConfig } from '@sentry/nextjs';
import createNextIntlPlugin from 'next-intl/plugin';
import type { NextConfig } from 'next';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  distDir: 'dist',
  reactStrictMode: false,
  allowedDevOrigins: ['10.10.18.71'],
  output: 'standalone',
  // 静态资源前缀：默认经反向代理路径段访问源站；配置 ASSET_PREFIX（如
  // 对象存储公开域名）后，JS/CSS/字体等静态资源整体走 OSS/CDN，
  // 源站低上行带宽（如 5Mbps）不再成为页面加载瓶颈。
  // 配套动作：部署时需将 dist/static 同步到该前缀对应的 _next/static 路径。
  assetPrefix: process.env.ASSET_PREFIX || '/panda-wiki-app-assets',
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  images: {
    unoptimized: true,
  },
  transpilePackages: ['mermaid'],
  async headers() {
    return [
      {
        source: '/cap@0.0.6/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, must-revalidate',
          },
        ],
      },
    ];
  },
  async rewrites() {
    const rewritesPath = [];
    if (process.env.NODE_ENV === 'development') {
      rewritesPath.push(
        ...[
          {
            source: '/static-file/:path*',
            destination: `${process.env.STATIC_FILE_TARGET}/static-file/:path*`,
            basePath: false as const,
          },
          {
            source: '/:basePath/static-file/:path*',
            destination: `${process.env.STATIC_FILE_TARGET}/static-file/:path*`,
            basePath: false as const,
          },
          {
            source: '/share/kenfut/v1/:path*',
            destination: `${process.env.TARGET}/share/kenfut/v1/:path*`,
            basePath: false as const,
          },
          {
            source: '/:basePath/share/kenfut/v1/:path*',
            destination: `${process.env.TARGET}/share/kenfut/v1/:path*`,
            basePath: false as const,
          },
          {
            source: '/share/pro/v1/:path*',
            destination: `${process.env.TARGET}/share/pro/v1/:path*`,
            basePath: false as const,
          },
          {
            source: '/:basePath/share/pro/v1/:path*',
            destination: `${process.env.TARGET}/share/pro/v1/:path*`,
            basePath: false as const,
          },
          {
            source: '/integration/kenfut/v1/:path*',
            destination: `${process.env.TARGET}/integration/kenfut/v1/:path*`,
            basePath: false as const,
          },
          {
            source: '/:basePath/integration/kenfut/v1/:path*',
            destination: `${process.env.TARGET}/integration/kenfut/v1/:path*`,
            basePath: false as const,
          },
          {
            source: '/share/v1/:path*',
            destination: `${process.env.TARGET}/share/v1/:path*`,
            basePath: false as const,
          },
          {
            source: '/rss.xml',
            destination: `${process.env.TARGET}/rss.xml`,
            basePath: false as const,
          },
          {
            source: '/:basePath/rss.xml',
            destination: `${process.env.TARGET}/rss.xml`,
            basePath: false as const,
          },
          {
            source: '/sitemap.xml',
            destination: `${process.env.TARGET}/sitemap.xml`,
            basePath: false as const,
          },
          {
            source: '/:basePath/sitemap.xml',
            destination: `${process.env.TARGET}/sitemap.xml`,
            basePath: false as const,
          },
          {
            source: '/robots.txt',
            destination: `${process.env.TARGET}/robots.txt`,
            basePath: false as const,
          },
          {
            source: '/:basePath/robots.txt',
            destination: `${process.env.TARGET}/robots.txt`,
            basePath: false as const,
          },
          {
            source: '/llms.txt',
            destination: `${process.env.TARGET}/llms.txt`,
            basePath: false as const,
          },
          {
            source: '/:basePath/llms.txt',
            destination: `${process.env.TARGET}/llms.txt`,
            basePath: false as const,
          },
          {
            source: '/:basePath/cap@0.0.6/:path*',
            destination: 'http://127.0.0.1:3010/cap@0.0.6/:path*',
            basePath: false as const,
          },
        ],
      );
    }
    return rewritesPath;
  },
};

// 在开发环境下跳过 Sentry 配置
const isDevelopment = process.env.NODE_ENV === 'development';
const enableSentry = process.env.ENABLE_SENTRY === 'true';

const sentryWrapped =
  isDevelopment || !enableSentry
    ? withNextIntl(nextConfig)
    : withNextIntl(
        withSentryConfig(nextConfig, {
          // For all available options, see:
          // https://www.npmjs.com/package/@sentry/webpack-plugin#options

          org: process.env.SENTRY_ORG,

          project: process.env.SENTRY_PROJECT,
          sentryUrl: process.env.SENTRY_URL,

          // Only print logs for uploading source maps in CI
          silent: !process.env.CI,

          // For all available options, see:
          // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

          // Upload a larger set of source maps for prettier stack traces (increases build time)
          widenClientFileUpload: true,

          // Route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
          // This can increase your server load as well as your hosting bill.
          // Note: Check that the configured route will not match with your Next.js proxy, otherwise reporting of client-
          // side errors will fail.
          tunnelRoute: '/monitoring',

          // Automatically tree-shake Sentry logger statements to reduce bundle size
          disableLogger: true,

          // Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
          // See the following for more information:
          // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/
          // https://vercel.com/docs/cron-jobs
          automaticVercelMonitors: true,
        }),
      );

export default sentryWrapped;
