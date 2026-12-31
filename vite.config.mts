import { sentryVitePlugin } from '@sentry/bundler-plugins/vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import { applyContrast } from './src/lib/applyContrast.mts';
import { applyTheme } from './src/lib/applyTheme.mts';
import { loadShelfAfterPage } from './src/lib/shelfBackdrop.mts';

const gtagBlock = /<!-- Start Global site tag .*<!-- End Global site tag .*?-->/s;

export default defineConfig(({ mode }) => {
  // Ref: https://github.com/vitejs/vite/issues/3105#issuecomment-939703781
  const env: Record<string, string> = {
    ...loadEnv(mode, 'env'),
    THEME_SCRIPT: [applyTheme, applyContrast, loadShelfAfterPage]
      .map((run) => `(${run.toString()})()`)
      .join(';'),
  };
  const htmlPlugin = () => ({
    name: 'html-transform',
    transformIndexHtml: (html: string) =>
      (env.VITE_GTAG_ID ? html : html.replace(gtagBlock, '')).replace(
        /<%=\s*([a-zA-Z_]+)\s*%>/g,
        (_match, variableName: string) => env[variableName],
      ),
  });

  return {
    plugins: [
      react(),
      tailwindcss(),
      htmlPlugin(),
      // Reads SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT. With all three it uploads hidden
      // source maps and never writes them to the output folder. Otherwise it creates none.
      sentryVitePlugin({
        disable: !env.VITE_SENTRY_DSN,
        telemetry: false,
        release: { name: env.VITE_SENTRY_RELEASE, inject: false, setCommits: false },
        bundleSizeOptimizations: {
          excludeDebugStatements: true,
          excludeReplayIframe: true,
          excludeReplayShadowDom: true,
        },
      }),
    ],
    build: {
      outDir: 'build',
      // The oldest supported browsers, also listed in the README and in the notice of index.html.
      // Tailwind CSS 4 needs these versions, and the default of Vite rises with each of its major
      // versions.
      target: ['chrome111', 'edge111', 'firefox128', 'safari16.4', 'ios16.4'],
      rolldownOptions: { input: ['index.html', '404.html'] },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'src'),
      },
    },
  };
});
