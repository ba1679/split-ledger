import { test as apiTest } from '../../../api/tests/support/fixtures.js';
import type { AnalysisTestOptions } from './category-analysis/options.js';
import { expenseEntryDevice, expenseEntryViewport } from './expense-entry-011/device.js';
import { quickExpenseDevice } from './quick-expense-entry/device.js';
import { createBdd } from 'playwright-bdd';
import { connectionDevice } from './mcp-connections.js';
import { createServer, type ViteDevServer } from 'vite';
import { registerResponseProxy, forwardProxyResponse } from './loading/response-proxy.js';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export const test = apiTest.extend<AnalysisTestOptions, { webServer: string }>({
  locale: 'zh-TW',
  analysisViewport: ['desktop', { option: true }],
  analysisVariant: ['default', { option: true }],
  viewport: async ({ viewport }, use, testInfo) => {
    const device = connectionDevice(testInfo.file) ?? expenseEntryDevice(testInfo);

    await use(
      quickExpenseDevice(testInfo)?.viewport ?? (device ? expenseEntryViewport[device] : viewport),
    );
  },
  hasTouch: async ({ analysisViewport }, use, testInfo) => {
    const quickEntry = quickExpenseDevice(testInfo);
    if (quickEntry) {
      await use(quickEntry.mobile);

      return;
    }
    const device = connectionDevice(testInfo.file) ?? expenseEntryDevice(testInfo);

    if (device) {
      await use(device === 'mobile');

      return;
    }

    await use(
      analysisViewport === 'mobile' ||
        testInfo.tags.includes('@mobile-touch') ||
        testInfo.titlePath.includes('從旅伴摘要選擇付款與預覽剩餘') ||
        testInfo.tags.some((tag) => ['@F007-F02', '@F007-F32', '@F007-F58'].includes(tag)),
    );
  },
  webServer: [
    async ({ runtime }, use) => {
      const responseProxy = registerResponseProxy(runtime.webOrigin);
      let server: ViteDevServer | undefined;
      try {
        server = await createServer({
          root: fileURLToPath(new URL('../../', import.meta.url)),
          cacheDir: fileURLToPath(
            new URL(
              `../../../../.cache/vite-${process.pid}-${new URL(runtime.webOrigin).port}/`,
              import.meta.url,
            ),
          ),
          configFile: false,
          plugins: [react(), tailwindcss()],
          server: {
            host: '127.0.0.1',
            port: Number(new URL(runtime.webOrigin).port),
            strictPort: true,
            proxy: {
              '/api': {
                target: runtime.origin,
                selfHandleResponse: true,
                configure(proxy) {
                  proxy.on('proxyRes', (response, request, reply) =>
                    forwardProxyResponse(response, request, reply, responseProxy.controls),
                  );
                },
              },
            },
          },
          logLevel: 'error',
        });

        await server.listen();
        await use(runtime.webOrigin);
      } finally {
        try {
          await server?.close();
        } finally {
          responseProxy.dispose();
        }
      }
    },
    { scope: 'worker' },
  ],
  baseURL: async ({ webServer }, use) => {
    await use(webServer);
  },
});

export const { Given, When, Then } = createBdd(test);

export { expect } from '@playwright/test';

export { LedgerWorld } from '../../../api/tests/support/world.js';
