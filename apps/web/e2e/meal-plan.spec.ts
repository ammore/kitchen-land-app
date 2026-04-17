import { test, expect } from '@playwright/test';

const appBase = 'http://app.localhost:3000';

test.describe('Meal Plan — unauthenticated', () => {
  test('/meal-plan redirects to /login', async ({ page }) => {
    await page.goto(`${appBase}/meal-plan`);
    await expect(page).toHaveURL(/\/login/);
  });
});
