import { expect, test } from '@playwright/test';
import { expectPlayback, frameOnCanvas, scrollToShare, useNumberedClip } from './helpers';

for (const path of ['requestVideoFrameCallback', 'seeked'] as const) {
  test(`draws exactly the frame the scroll asks for, using ${path}`, async ({ page }) => {
    if (path === 'seeked') {
      await page.addInitScript(() => {
        Reflect.deleteProperty(HTMLVideoElement.prototype, 'requestVideoFrameCallback');
      });
    }
    await useNumberedClip(page);
    await page.goto('/');
    await expectPlayback(page, 'scrub');

    // Long jumps, single-frame steps and both ends.
    for (const share of [0, 0.013, 0.5, 0.25, 0.999, 1, 0.4, 0.4035, 0.407, 0.1]) {
      const wanted = await scrollToShare(page, share);
      await expect.poll(() => frameOnCanvas(page), { message: `at ${share}` }).toBe(wanted);
    }
  });
}

test('never shows frames out of order while scrolling', async ({ page }) => {
  await useNumberedClip(page);
  await page.goto('/');
  await expectPlayback(page, 'scrub');
  await page.mouse.move(600, 400);

  for (const direction of [1, -1]) {
    const seen: number[] = [];
    for (let i = 0; i < 70; i++) {
      await page.mouse.wheel(0, direction * 60);
      seen.push(await frameOnCanvas(page));
    }
    const inOrder = [...seen].sort((a, b) => (a - b) * direction);
    expect(seen).toEqual(inOrder);
    expect(new Set(seen).size).toBeGreaterThan(5);
    await page.waitForTimeout(1200); // let the smooth scroll run out
  }
});

test('does not freeze when the browser forgets to report a paint', async ({ page }) => {
  // WebKit does this now and then. Here it is made to happen on cue.
  await page.addInitScript(() => {
    const real = HTMLVideoElement.prototype.requestVideoFrameCallback;
    HTMLVideoElement.prototype.requestVideoFrameCallback = function (callback) {
      return real.call(this, (now, metadata) => {
        const root = document.documentElement;
        if (root.hasAttribute('data-drop-paint')) root.removeAttribute('data-drop-paint');
        else callback(now, metadata);
      });
    };
  });
  await useNumberedClip(page);
  await page.goto('/');
  await expectPlayback(page, 'scrub');
  await page.waitForTimeout(800); // past the swap to the full encode

  await page.locator('html').evaluate((html) => html.setAttribute('data-drop-paint', ''));
  await scrollToShare(page, 0.2);
  await expect(page.locator('html')).not.toHaveAttribute('data-drop-paint');
  const wanted = await scrollToShare(page, 0.5);
  // Without the early way out this takes 600 ms.
  await expect.poll(() => frameOnCanvas(page), { intervals: [20], timeout: 400 }).toBe(wanted);
});
