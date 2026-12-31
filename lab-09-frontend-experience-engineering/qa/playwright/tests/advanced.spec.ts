import { test, expect, type Page } from '@playwright/test';
import { getJsonLdBlocks, findByType } from '../helpers/jsonld';

const PRODUCT = '/api/products/aurora-desk-lamp';
const fixture = async (page: Page) => (await page.request.get(PRODUCT)).json();

const ready = async (page: Page) => {
  await page.goto('/');
  await expect(page.locator('.gallery-main')).toBeVisible();
};

/** The only JSON-LD block of a type, or undefined while there is none or several. */
async function block(page: Page, type: string): Promise<Record<string, any> | undefined> {
  const found = (await getJsonLdBlocks(page)).filter((b) => findByType([b], type));
  return found.length === 1 ? findByType(found, type) : undefined;
}

test.describe('Advanced — Product detail (Vue)', () => {
  test('every gallery image can be chosen with the mouse and the keyboard', async ({ page }) => {
    await ready(page);
    const main = page.locator('.gallery-main');
    const thumbs = page.locator('.gallery-thumbs').getByRole('button');
    await expect(thumbs).toHaveCount(4);

    for (const i of [1, 2, 3, 0]) {
      const thumb = thumbs.nth(i);
      if (i % 2) await thumb.click();
      else {
        await thumb.focus();
        await page.keyboard.press('Enter');
      }
      await expect(main).toHaveAttribute('src', (await thumb.locator('img').getAttribute('src'))!);
      await expect(page.locator('.gallery-thumbs [aria-pressed="true"], .gallery-thumbs [aria-current="true"]')).toHaveCount(1);
      expect(await thumb.evaluate((el) => el.getAttribute('aria-pressed') ?? el.getAttribute('aria-current'))).toBe('true');
    }
  });

  test('specifications are a disclosure that starts closed and can be closed again', async ({ page }) => {
    const { specs } = await fixture(page);
    await ready(page);
    const toggle = page.locator('button, summary').filter({ hasText: /specifications/i });
    const value = page.getByText(specs[0].value, { exact: true });
    const expanded = () =>
      toggle.evaluate((el) => (el.tagName === 'SUMMARY' ? String((el.parentElement as HTMLDetailsElement).open) : el.getAttribute('aria-expanded')));

    await expect(toggle).toBeVisible();
    await expect(value).toBeHidden();
    expect(await expanded()).toBe('false');

    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(value).toBeVisible();
    await expect.poll(expanded).toBe('true');

    await page.keyboard.press('Enter');
    await expect(value).toBeHidden();
    await expect.poll(expanded).toBe('false');
  });

  test('finishes behave as a radio group and update the price', async ({ page }) => {
    const { price, variants } = await fixture(page);
    await ready(page);
    const options = page.getByRole('radio');
    await expect(options).toHaveCount(variants.options.length);
    for (const option of variants.options) await expect(page.getByRole('radio', { name: option.label })).toHaveCount(1);
    await expect(options.first()).toBeChecked();

    const shown = async () => Number.parseFloat(await page.locator('.price').innerText());
    await options.first().focus();
    for (const i of [1, 2]) {
      await page.keyboard.press('ArrowRight');
      await expect(options.nth(i)).toBeChecked();
      await expect(options.nth(i)).toBeFocused();
      await expect(options.nth(i - 1)).not.toBeChecked();
      await expect.poll(shown).toBe(price + variants.options[i].priceDelta);
    }
  });

  test('ships metadata, Product, Offer and BreadcrumbList that match the page', async ({ page }) => {
    const original = await fixture(page);
    const changed = { ...original, name: 'Test Lantern', availability: 'out_of_stock' };
    await page.route(`**${PRODUCT}`, (route) => route.fulfill({ json: changed }));
    await ready(page);

    await expect(page).toHaveTitle(/Test Lantern/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', changed.shortDescription);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /^https?:\/\//);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /Test Lantern/);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', changed.shortDescription);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /^https?:\/\/.+aurora-desk-lamp-1\.svg$/);

    await expect.poll(async () => (await block(page, 'Product'))?.['name']).toBe('Test Lantern');
    const product = (await block(page, 'Product'))!;
    expect(String(product['image'])).toContain('aurora-desk-lamp');
    expect(product['offers']).toMatchObject({ '@type': 'Offer', price: changed.price, priceCurrency: changed.currency });
    expect(product['offers']['availability']).toMatch(/^https?:\/\/schema\.org\/OutOfStock$/);

    const trail = (await block(page, 'BreadcrumbList'))?.['itemListElement'] as Array<Record<string, any>>;
    const visible = await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('listitem').allTextContents();
    expect(trail?.map((entry) => entry['name'])).toEqual(visible.map((text) => text.trim()));
    expect(trail?.map((entry) => entry['position'])).toEqual([1, 2, 3]);

    await page.getByRole('radio').nth(2).focus();
    await page.keyboard.press('Space');
    await expect
      .poll(async () => (await block(page, 'Product'))?.['offers']?.['price'])
      .toBe(changed.price + changed.variants.options[2].priceDelta);
  });
});
