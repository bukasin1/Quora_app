/**
 * Captures the README screenshots against a running, seeded dev stack:
 *   pnpm db:seed && pnpm dev, then: ../api/node_modules/.bin/tsx e2e/screenshots.ts
 */
import { chromium, type Page } from '@playwright/test';
import path from 'node:path';

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';
const out = path.resolve(import.meta.dirname, '../../../docs/screenshots');
const shot = (page: Page, name: string) => page.screenshot({ path: path.join(out, `${name}.png`) });

const browser = await chromium.launch();
const desktop = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };

const page = await browser.newPage(desktop);
await page.goto(`${baseURL}/login`);
await page.getByRole('button', { name: 'Continue with the demo account' }).click();
await page.getByTestId('question-card').first().waitFor();
await shot(page, 'feed');

await page.getByRole('link', { name: /TanStack Query instead of useEffect/ }).click();
await page.getByTestId('answer').first().waitFor();
await shot(page, 'question');

await page.goto(`${baseURL}/ask`);
await page.getByLabel('Title').fill('How should I structure a full-stack TypeScript monorepo?');
await page.getByLabel('Category').selectOption('technology');
await page
  .getByLabel('Details')
  .fill(
    'I have a **React** app and an **Express** API.\n\n- Where should shared types live?\n- How do I share Zod schemas?',
  );
await page.getByRole('button', { name: 'Preview' }).click();
await shot(page, 'ask');

await page.goto(`${baseURL}/u/amaka`);
await page.getByTestId('question-card').first().waitFor();
await shot(page, 'profile');

const mobile = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
});
await mobile.goto(`${baseURL}/c/technology`);
await mobile.getByTestId('question-card').first().waitFor();
await shot(mobile, 'mobile-feed');

await browser.close();
