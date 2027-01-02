// Проверка приложения целиком, как пальцем на телефоне: npm run e2e. Один раз перед первым запуском: npx playwright install webkit chromium
import { defineConfig, devices } from '@playwright/test';

const gpu = process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
export default defineConfig({
  testDir: 'e2e', outputDir: '.e2e', timeout: 60000, expect: { timeout: 15000 }, fullyParallel: true, workers: 3, retries: 0, forbidOnly: !!process.env.CI,
  reporter: [['list'], ['html', { outputFolder: '.e2e-report', open: 'never' }]],
  use: { locale: 'ru-RU', timezoneId: 'Europe/Moscow', screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  projects: [
    { name: 'iPhone', use: { ...devices['iPhone 14'] } }, // движок Safari: он же внутри Telegram на iPhone
    { name: 'Android', use: { ...devices['Pixel 7'], channel: 'chromium', permissions: ['microphone'], launchOptions: { args: [...gpu, '--enable-gpu', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } } },
  ],
});
