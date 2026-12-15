import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

const gtagBlock = /<!-- Start Global site tag .*<!-- End Global site tag .*?-->/s;

export default defineConfig(({ mode }) => {
  // Ref: https://github.com/vitejs/vite/issues/3105#issuecomment-939703781
  const env = loadEnv(mode, 'env');
  const htmlPlugin = () => ({
    name: 'html-transform',
    transformIndexHtml: (html: string) =>
      (env.VITE_GTAG_ID ? html : html.replace(gtagBlock, '')).replace(
        /<%=\s*([a-zA-Z_]+)\s*%>/g,
        (_match, variableName) => env[variableName],
      ),
  });

  return {
    plugins: [react(), tailwindcss(), htmlPlugin()],
    build: {
      outDir: 'build',
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'src'),
      },
    },
  };
});
