import { test, expect, type Page } from '@playwright/test';
import { scanForA11yViolations } from '../helpers/axe';

const ready = async (page: Page) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
};

/** Elements that stick out of the screen, even if a parent hides the overflow. */
const outsideTheScreen = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
      .map((el) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}`),
  );

test.describe('Easy — Landing (Vue)', () => {
  test('has semantic landmarks, a single h1, and fits screens from 375px up', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.getByRole('banner').getByRole('navigation', { name: /.+/ })).toBeVisible();
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('contentinfo')).toBeVisible();

    for (const width of [375, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 812 });
      expect(await outsideTheScreen(page), `content wider than the screen at ${width}px`).toEqual([]);
    }
  });

  test('passes a WCAG AA accessibility scan, with visible focus, large enough links and a described image', async ({ page }) => {
    await ready(page);
    const results = await scanForA11yViolations(page);
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);

    const alt = await page.getByRole('main').locator('img').first().getAttribute('alt');
    expect(alt?.trim().length ?? 0, 'the hero image needs a description').toBeGreaterThanOrEqual(10);

    const links = page.getByRole('link');
    for (let i = 0; i < (await links.count()); i++) {
      await page.keyboard.press('Tab');
      const link = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const style = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        const outline = style.outlineStyle !== 'none' && style.outlineWidth !== '0px';
        return { text: el.textContent?.trim(), focus: outline || style.boxShadow !== 'none', width: box.width, height: box.height };
      });
      expect(link.focus, `no visible focus on "${link.text}"`).toBe(true);
      expect(Math.min(link.width, link.height), `"${link.text}" is smaller than 24px`).toBeGreaterThanOrEqual(24);
    }
  });

  test('takes the title, description and Open Graph tags from the CMS content', async ({ page }) => {
    const site = {
      name: 'Juniper Test Goods',
      description: 'A description written by the test, long enough to be a real one for a search result.',
      ogImage: '/media/home/shared-by-test.svg',
    };
    await page.route('**/api/home', async (route) => {
      const home = await (await route.fetch()).json();
      await route.fulfill({ json: { ...home, site: { ...home.site, ...site } } });
    });
    await ready(page);

    const content = (selector: string) => page.locator(selector);
    await expect(page).toHaveTitle(new RegExp(site.name));
    await expect(content('meta[name="description"]')).toHaveAttribute('content', site.description);
    await expect(content('meta[property="og:title"]')).toHaveAttribute('content', new RegExp(site.name));
    await expect(content('meta[property="og:description"]')).toHaveAttribute('content', site.description);
    await expect(content('meta[property="og:image"]')).toHaveAttribute('content', /shared-by-test\.svg$/);
  });
});
