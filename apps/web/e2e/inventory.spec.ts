import { test, expect } from '@playwright/test';

test.describe('Landing Page (kitchen.land)', () => {
  test('loads and shows hero content', async ({ page }) => {
    await page.goto('http://localhost:3000/');

    await expect(page.locator('h1')).toContainText('what you already have');
    await expect(page.getByText('Kitchen Land', { exact: true }).first()).toBeVisible();
  });

  test('shows How it works section', async ({ page }) => {
    await page.goto('http://localhost:3000/');

    await expect(page.locator('text=How it works')).toBeVisible();
    await expect(page.locator('text=Log what you have')).toBeVisible();
    await expect(page.locator('text=Get a meal plan')).toBeVisible();
    await expect(page.locator('text=Shop the gaps')).toBeVisible();
  });

  test('redirects app routes to app subdomain', async ({ page }) => {
    await page.goto('http://localhost:3000/inventory');

    // Should end up on app.localhost — auth middleware then redirects unauth
    // users to /login, so we confirm the host changed and redirectTo is set.
    expect(page.url()).toContain('app.localhost');
    expect(page.url()).toMatch(/\/inventory|redirectTo=.*inventory/);
  });
});

// These tests exercise the inventory UI directly and assume an authenticated
// session. Skipping until we have a test-user signed-in fixture; functionality
// is covered by component tests in src/components/__tests__.
test.describe.skip('App (app.kitchen.land)', () => {
  const appBase = 'http://app.localhost:3000';

  test('root rewrites to inventory', async ({ page }) => {
    await page.goto(appBase);

    await expect(page.getByRole('heading', { name: 'Your Kitchen' })).toBeVisible();
  });

  test('shows empty state', async ({ page }) => {
    await page.goto(`${appBase}/inventory`);

    await expect(page.locator('text=No items in your kitchen yet.')).toBeVisible();
    await expect(page.locator('text=0 items')).toBeVisible();
  });

  test('can add an item manually', async ({ page }) => {
    await page.goto(`${appBase}/inventory`);

    await page.locator('input[placeholder="Item name"]').fill('Salmon');
    await page.locator('input[placeholder="Qty"]').fill('2');
    await page.locator('input[placeholder="Unit"]').fill('lbs');
    await page.locator('button[type="submit"]').click();

    await expect(page.locator('text=Salmon')).toBeVisible();
    await expect(page.locator('text=1 item')).toBeVisible();
  });

  test('clears form after adding item', async ({ page }) => {
    await page.goto(`${appBase}/inventory`);

    const nameInput = page.locator('input[placeholder="Item name"]');
    await nameInput.fill('Kale');
    await page.locator('button[type="submit"]').click();

    await expect(nameInput).toHaveValue('');
  });

  test('can mark item as used', async ({ page }) => {
    await page.goto(`${appBase}/inventory`);

    await page.locator('input[placeholder="Item name"]').fill('Milk');
    await page.locator('button[type="submit"]').click();
    await expect(page.locator('text=Milk')).toBeVisible();

    const itemRow = page.locator('li').filter({ hasText: 'Milk' });
    await itemRow.locator('button').first().click();

    await expect(itemRow.locator('.line-through')).toBeVisible();
  });

  test('can delete an item', async ({ page }) => {
    await page.goto(`${appBase}/inventory`);

    await page.locator('input[placeholder="Item name"]').fill('Old Yogurt');
    await page.locator('button[type="submit"]').click();

    await expect(page.locator('text=Old Yogurt')).toBeVisible();

    const itemRow = page.locator('li').filter({ hasText: 'Old Yogurt' });
    await itemRow.locator('button').last().click();

    await expect(page.locator('text=Old Yogurt')).not.toBeVisible();
    await expect(page.locator('text=No items in your kitchen yet.')).toBeVisible();
  });

  test('tracks urgent items count', async ({ page }) => {
    await page.goto(`${appBase}/inventory`);

    await page.locator('input[placeholder="Item name"]').fill('Fresh Fish');
    await page.locator('button[type="submit"]').click();

    await expect(page.locator('text=(1 to use this week)')).toBeVisible();
  });

  test('can switch to AI parse tab', async ({ page }) => {
    await page.goto(`${appBase}/inventory`);

    await page.locator('button:has-text("Paste a list")').click();

    await expect(page.locator('textarea')).toBeVisible();
    await expect(page.locator('button:has-text("Parse with AI")')).toBeVisible();
  });

  test('can add multiple items and see them grouped', async ({ page }) => {
    await page.goto(`${appBase}/inventory`);

    await page.locator('input[placeholder="Item name"]').fill('Kale');
    await page.locator('button[type="submit"]').click();
    await expect(page.locator('text=Kale')).toBeVisible();

    await page.locator('input[placeholder="Item name"]').fill('Chicken');
    await page.locator('select').first().selectOption('Protein');
    await page.locator('button[type="submit"]').click();

    await expect(page.locator('text=Chicken')).toBeVisible();
    await expect(page.locator('text=2 items')).toBeVisible();
  });
});
