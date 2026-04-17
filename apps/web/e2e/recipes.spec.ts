import { test, expect } from '@playwright/test';

const appBase = 'http://app.localhost:3000';

test.describe('Recipes — unauthenticated', () => {
  test('/recipes redirects to /login', async ({ page }) => {
    await page.goto(`${appBase}/recipes`);

    await expect(page).toHaveURL(/\/login/);
  });

  test('/recipes/new redirects to /login', async ({ page }) => {
    await page.goto(`${appBase}/recipes/new`);

    await expect(page).toHaveURL(/\/login/);
  });
});
