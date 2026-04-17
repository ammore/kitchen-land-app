import { test, expect } from '@playwright/test';

const appBase = 'http://app.localhost:3000';

test.describe('Auth — unauthenticated redirects', () => {
  test('visiting /inventory redirects to /login', async ({ page }) => {
    await page.goto(`${appBase}/inventory`);

    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  });

  test('visiting app root redirects to /login with redirectTo set', async ({ page }) => {
    await page.goto(appBase);

    await expect(page).toHaveURL(/\/login/);
    await expect(page.url()).toContain('redirectTo');
  });
});

test.describe('Auth — login page', () => {
  test('renders email + password form', async ({ page }) => {
    await page.goto(`${appBase}/login`);

    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  });

  test('links to signup page', async ({ page }) => {
    await page.goto(`${appBase}/login`);
    await page.getByRole('link', { name: 'Sign up' }).click();

    await expect(page).toHaveURL(/\/signup/);
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  });

  test('shows error with invalid credentials', async ({ page }) => {
    await page.goto(`${appBase}/login`);

    await page.getByLabel('Email').fill('notauser@example.com');
    await page.getByLabel('Password').fill('wrongpassword');
    await page.getByRole('button', { name: 'Sign in' }).click();

    // Error should appear (Supabase will respond with invalid credentials)
    await expect(page.locator('p[role="alert"]')).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Auth — signup page', () => {
  test('renders signup form', async ({ page }) => {
    await page.goto(`${appBase}/signup`);

    await expect(page.getByLabel('Name')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create account' })).toBeVisible();
  });

  test('rejects short passwords', async ({ page }) => {
    await page.goto(`${appBase}/signup`);

    await page.getByLabel('Name').fill('Test User');
    await page.getByLabel('Email').fill('test@example.com');
    await page.getByLabel('Password').fill('short');
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByText('Password must be at least 8 characters.')).toBeVisible();
  });

  test('links to login page', async ({ page }) => {
    await page.goto(`${appBase}/signup`);
    await page.getByRole('link', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/login/);
  });
});
