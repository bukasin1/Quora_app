import { expect, test, type Page } from '@playwright/test';

const PASSWORD = 'Password123';
const unique = Date.now().toString(36);

async function latestEmailLink(page: Page, to: string, path: string) {
  let link = '';
  await expect
    .poll(async () => {
      const res = await page.request.get(`/api/dev/outbox?to=${encodeURIComponent(to)}`);
      const { items } = (await res.json()) as { items: { link: string }[] };
      const url = items[0] ? new URL(items[0].link) : null;
      link = url?.pathname === path ? url.pathname + url.search : '';
      return link;
    })
    .not.toBe('');
  return link;
}

test('visitor browses, searches and filters questions', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'All questions' })).toBeVisible();
  await expect(page.getByTestId('question-card').first()).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Categories' })
    .getByRole('link', { name: /Investing/ })
    .click();
  await expect(page).toHaveURL(/\/c\/investing$/);
  await expect(page.getByTestId('question-card')).toHaveCount(1);

  await page.getByRole('searchbox', { name: 'Search questions' }).fill('JWT');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Results for “JWT”' })).toBeVisible();
  await page.getByRole('link', { name: 'Is it safe to store a JWT in localStorage?' }).click();
  await expect(page.getByTestId('answer')).toHaveCount(1);

  await page.getByRole('button', { name: 'Upvote' }).first().click();
  await expect(page).toHaveURL(/\/login$/);
});

test('new member verifies email, asks, answers, votes and accepts', async ({ page, browser }) => {
  const email = `newbie${unique}@example.com`;
  const username = `newbie_${unique}`.slice(0, 20);

  await test.step('register and see the verification banner', async () => {
    await page.goto('/register');
    await page.getByLabel('Name', { exact: true }).fill('Nkechi Obi');
    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Confirm your email' })).toBeVisible();
  });

  await test.step('posting is blocked until the email is confirmed', async () => {
    await page.goto('/ask');
    await expect(page.getByRole('alert').filter({ hasText: 'Confirm your email' })).toBeVisible();
    await page.goto(await latestEmailLink(page, email, '/verify-email'));
    await expect(page.getByRole('heading', { name: 'Email confirmed' })).toBeVisible();
  });

  const title = `How do I keep Playwright tests independent (${unique})?`;
  await test.step('ask a question with Markdown', async () => {
    await page.goto('/ask');
    await page.getByLabel('Title').fill('Too short');
    await page.getByRole('button', { name: 'Post question' }).click();
    await expect(page.getByText('Title must be at least 15 characters')).toBeVisible();
    await page.getByLabel('Title').fill(title);
    await page.getByLabel('Category').selectOption('technology');
    await page.getByLabel('Details').fill('I want **isolated** tests.\n\n- no shared state');
    await page.getByRole('button', { name: 'Post question' }).click();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.locator('strong', { hasText: 'isolated' })).toBeVisible();
    await expect(page.getByTestId('question-score')).toHaveText('0');
  });
  const questionUrl = page.url();

  const demoContext = await browser.newContext();
  const demo = await demoContext.newPage();
  await test.step('another member answers and upvotes', async () => {
    await demo.goto('/login');
    await demo.getByRole('button', { name: 'Continue with the demo account' }).click();
    await expect(demo.getByRole('heading', { name: 'All questions' })).toBeVisible();
    await demo.goto(questionUrl);
    await demo.getByRole('button', { name: 'Upvote' }).first().click();
    await expect(demo.getByTestId('question-score')).toHaveText('1');
    await demo
      .getByPlaceholder('Share what you know…')
      .fill('Create fresh data in each test with **unique** names.');
    await demo.getByRole('button', { name: 'Post answer' }).click();
    await expect(demo.getByTestId('answer')).toContainText('unique');
  });

  await test.step('the asker accepts the answer; authors cannot vote on their own posts', async () => {
    await page.reload();
    await expect(page.getByTestId('question-score')).toHaveText('1');
    await page.getByRole('button', { name: 'Upvote' }).first().click();
    await expect(page.getByText("You can't vote on your own question")).toBeVisible();
    await page.getByRole('button', { name: 'Accept answer' }).click();
    await expect(page.getByText('Accepted answer', { exact: true })).toBeVisible();
    await demo.reload();
    await expect(demo.getByText('Accepted answer', { exact: true })).toBeVisible();
  });

  await test.step('profile shows the question and reputation', async () => {
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Profile' }).click();
    await expect(page.getByRole('heading', { name: 'Nkechi Obi' })).toBeVisible();
    await expect(page.getByTestId('question-card')).toContainText(title);
  });

  await test.step('delete the question', async () => {
    await page.goto(questionUrl);
    page.once('dialog', (d) => void d.accept());
    await page.getByRole('button', { name: 'Delete' }).first().click();
    await expect(page).toHaveURL(/\/$/);
    await demo.goto(questionUrl);
    await expect(demo.getByText('This question does not exist or was deleted.')).toBeVisible();
  });

  await demoContext.close();
});

test('forgot password flow resets the password', async ({ page }) => {
  const email = `reset${unique}@example.com`;
  await page.request.post('/api/auth/register', {
    data: { name: 'Reset Me', username: `reset_${unique}`.slice(0, 20), email, password: PASSWORD },
  });
  await page.context().clearCookies();

  await page.goto('/login');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();

  await page.goto(await latestEmailLink(page, email, '/reset-password'));
  await page.getByLabel('New password').fill('BrandNew123');
  await page.getByLabel('Confirm password').fill('BrandNew124');
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page.getByText('Passwords do not match')).toBeVisible();
  await page.getByLabel('Confirm password').fill('BrandNew123');
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page.getByRole('heading', { name: 'All questions' })).toBeVisible();

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('BrandNew123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible();
});

test('settings: profile and avatar upload', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Continue with the demo account' }).click();
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible();
  await page.goto('/settings');
  await page.getByLabel('Location').fill(`Lagos, Nigeria · ${Date.now()}`);
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText('Profile saved')).toBeVisible();

  // 1x1 PNG
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  );
  await page
    .getByLabel('Upload profile photo')
    .setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByText('Profile photo updated')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Account menu' }).locator('img')).toHaveAttribute(
    'src',
    /\/avatar\?v=\d+/,
  );
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('button', { name: 'Account menu' }).locator('img')).toHaveCount(0);
});

test('a session revoked elsewhere returns to sign-in, then back to the page', async ({
  page,
  browser,
}) => {
  const email = `revoke${unique}@example.com`;
  await page.request.post('/api/auth/register', {
    data: { name: 'Revoke Me', username: `rv_${unique}`.slice(0, 20), email, password: PASSWORD },
  });
  await page.goto('/settings');
  await expect(page.getByLabel('Location')).toBeVisible();

  const other = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  await other.request.post('/api/auth/login', { data: { email, password: PASSWORD } });
  await other.request.post('/api/auth/logout-all');
  await other.close();

  await page.getByLabel('Location').fill('Abuja');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/settings$/);
});
