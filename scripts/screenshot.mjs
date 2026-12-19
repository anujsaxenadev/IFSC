import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const targetUrl = process.env.SCREENSHOT_URL ?? 'http://127.0.0.1:4173/IFSC/';
const outputPath = resolve(fileURLToPath(new URL('../docs/screenshot.png', import.meta.url)));

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 30000 });
  await page
    .waitForSelector('.result-card, .error-card, .empty-card', { timeout: 12000 })
    .catch(() => {});
  // Let the result animation settle.
  await page.waitForTimeout(500);
  await mkdir(dirname(outputPath), { recursive: true });
  await page.screenshot({ path: outputPath, fullPage: true });
  console.log(`Saved screenshot to ${outputPath}`);
} finally {
  await browser.close();
}
