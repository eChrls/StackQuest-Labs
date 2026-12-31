import { test, expect, type Page } from '@playwright/test';
import { getJsonLdBlocks, findByType } from '../helpers/jsonld';

const ready = async (page: Page) => {
  await page.goto('/');
  await expect(page.locator('.card').first()).toBeVisible();
};

/** Names in the ItemList block, or null while there is not exactly one. */
async function listedNames(page: Page) {
  const lists = (await getJsonLdBlocks(page)).filter((block) => findByType([block], 'ItemList'));
  if (lists.length !== 1) return null;
  const items = (findByType(lists, 'ItemList')?.['itemListElement'] ?? []) as Array<Record<string, any>>;
  return items.map((entry, i) =>
    entry['@type'] === 'ListItem' && entry['position'] === i + 1 && entry['item']?.['@type'] === 'Product'
      ? String(entry['item']['name'])
      : null,
  );
}

test.describe('Intermediate — Catalog (Angular)', () => {
  test('remembers the grid/list view preference across a reload', async ({ page }) => {
    const list = page.locator('.product-list');
    await ready(page);
    await page.getByRole('button', { name: 'List' }).click();
    await expect(list).toHaveCSS('display', 'block');

    await page.reload();
    await expect(list).toHaveCSS('display', 'block');

    await page.getByRole('button', { name: 'Grid' }).click();
    await page.reload();
    await expect(page.locator('.card').first()).toBeVisible();
    await expect(list).toHaveCSS('display', 'grid');
  });

  test('category filter and price sort change the rendered results', async ({ page }) => {
    await ready(page);
    await page.getByRole('button', { name: 'Lighting', exact: true }).click();
    await expect(page.locator('.card')).toHaveCount(3);

    await page.getByRole('button', { name: 'All', exact: true }).click();
    await page.locator('select').selectOption('price-desc');

    const prices = (await page.locator('.card .price').allTextContents()).map((text) => Number.parseFloat(text));
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
  });

  test('each card has a keyboard-operable disclosure that exposes aria-expanded', async ({ page }) => {
    await ready(page);
    const card = page.locator('.card').first();
    const trigger = card.getByRole('button', { name: /details/i });
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await trigger.focus();
    await expect(trigger).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.card').nth(1).getByRole('button', { name: /details/i })).toHaveAttribute('aria-expanded', 'false');

    await page.keyboard.press('Space');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  test('an empty search result shows an accessible empty state', async ({ page }) => {
    await ready(page);
    await expect(page.getByText(/no products found/i)).toBeHidden();
    await page.getByPlaceholder('Search products').fill('zzz-no-such-product-zzz');
    await expect(page.getByRole('status').filter({ hasText: /no products found/i })).toBeVisible();
  });

  test('ships canonical/Open Graph metadata and an ItemList of the products on screen', async ({ page }) => {
    await ready(page);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /^https?:\/\//);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /.+/);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', /.+/);

    const onScreen = () => page.locator('.card h3').allTextContents().then((names) => names.map((n) => n.trim()));
    await expect.poll(() => listedNames(page)).toEqual(await onScreen());

    await page.getByRole('button', { name: 'Lighting', exact: true }).click();
    await expect(page.locator('.card')).toHaveCount(3);
    await expect.poll(() => listedNames(page)).toEqual(await onScreen());

    await page.locator('select').selectOption('price-desc');
    await expect.poll(() => listedNames(page)).toEqual(await onScreen());
  });
});
