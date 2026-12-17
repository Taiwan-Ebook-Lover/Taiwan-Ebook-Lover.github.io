import { defineConfig, type Plugin } from 'vite';
import { MockApi } from '../e2e/support/mockApi';

/** Answers the API requests of the previewed site, like the fixture in e2e/support/test.ts. */
const mockApi = (): Plugin => ({
  name: 'mock-api',
  configurePreviewServer(server) {
    const api = new MockApi();
    server.middlewares.use((request, response, next) => {
      const url = new URL(request.url ?? '/', 'http://localhost');
      if (!/\/v1\/(bookstores|searches)(\/|$)/.test(url.pathname)) return next();
      const { status, json } = api.respond(request.method ?? 'GET', url);
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(json));
    });
  },
});

export default defineConfig({
  plugins: [mockApi()],
  build: { outDir: 'build' },
});
