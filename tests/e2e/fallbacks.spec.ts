import { expect, test } from '@playwright/test';
import { breakSeeking, expectPlayback, recordFilms, scrollToShare } from './helpers';

const film = (page: import('@playwright/test').Page) => page.locator('.film-video');
const isPaused = (video: HTMLVideoElement) => video.paused;

test('desktop starts on the light encode, then loads the full one', async ({ page }) => {
  const films = recordFilms(page);
  await page.goto('/');
  await expectPlayback(page, 'scrub');
  await expect.poll(() => films).toEqual(['film_allkey_mobile.mp4', 'film_allkey.mp4']);
});

test('keeps the light encode if the full one fails', async ({ page }) => {
  await page.route('**/film_allkey.mp4', (route) => route.fulfill({ status: 404 }));
  await page.goto('/?debug');
  await expectPlayback(page, 'scrub');
  await scrollToShare(page, 0.5);
  await expect(page.locator('.debug')).toContainText('144 of 287 (wanted 144)');
  await expect(page.locator('.debug')).toContainText('800 x 450');
});

test('plays as a loop, with a pause button, where seeking is slow', async ({ page }) => {
  await breakSeeking(page, 'slow');
  await page.goto('/');
  await expectPlayback(page, 'loop');
  await page.getByRole('button', { name: 'Pause film' }).click();
  await expect(page.getByRole('button', { name: 'Play film' })).toBeVisible();
  expect(await film(page).evaluate(isPaused)).toBe(true);
});

test('switches to the loop if seeking stops working mid-visit', async ({ page }) => {
  await breakSeeking(page, 'on demand');
  await page.goto('/?debug');
  await expectPlayback(page, 'scrub');
  // Wait for the swap: the loop must use the new encode, not the discarded one.
  await expect(page.locator('.debug')).toContainText('1920 x 1080', { timeout: 15_000 });
  await page.locator('html').evaluate((html) => html.setAttribute('data-break-seeking', ''));
  await scrollToShare(page, 0.5);
  await expectPlayback(page, 'loop');
  expect(await film(page).evaluate(isPaused)).toBe(false);
});

test('shows the still when the film is missing', async ({ page }) => {
  // What many hosts send for a missing file: a page, with status 200.
  await page.route('**/film/*.mp4', (route) => route.fulfill({ contentType: 'text/html', body: '<p>Home</p>' }));
  await page.goto('/');
  await expectPlayback(page, 'still');
});

test('reduced motion gets the still and downloads no film', async ({ page }) => {
  const films = recordFilms(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expectPlayback(page, 'still');
  await expect(page.getByRole('heading')).toHaveCount(3);
  expect(films).toEqual([]);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('loads only the upright film, and another when turned', async ({ page }) => {
    const films = recordFilms(page);
    await page.goto('/?debug');
    await expectPlayback(page, 'scrub');
    await expect(page.locator('.debug')).toContainText('720 x 1280');
    expect(films).toEqual(['film_allkey_portrait.mp4']);

    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('.debug')).toContainText('800 x 450');
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('all the text is readable', async ({ page }) => {
    await page.goto('/');
    for (const heading of await page.getByRole('heading').all()) await expect(heading).toBeVisible();
  });
});
