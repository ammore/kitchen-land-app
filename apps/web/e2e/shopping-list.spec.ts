import { test, expect } from '@playwright/test';

const appBase = 'http://app.localhost:3000';

test.describe('Shopping List — unauthenticated', () => {
  test('/shopping-list redirects to /login', async ({ page }) => {
    await page.goto(`${appBase}/shopping-list`);
    await expect(page).toHaveURL(/\/login/);
  });
});
