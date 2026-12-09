import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: '.', testMatch: 'capture.spec.ts', workers: 1, timeout: 60000, reporter: 'list', use: { browserName: 'chromium', locale: 'zh-TW', timezoneId: 'Asia/Taipei' } });
