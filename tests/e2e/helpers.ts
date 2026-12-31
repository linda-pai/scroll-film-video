import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

export const LAST_FRAME = 287;

const numberedClip = readFileSync(new URL('./fixtures/numbered.mp4', import.meta.url));

/** Swaps every film for the clip whose frames show their own number. */
export async function useNumberedClip(page: Page): Promise<void> {
  await page.route('**/film/*.mp4', (route) => route.fulfill({ body: numberedClip, contentType: 'video/mp4' }));
}

/** Records which film files the page asks for. */
export function recordFilms(page: Page): string[] {
  const films: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('.mp4')) films.push(request.url().split('/').at(-1) ?? '');
  });
  return films;
}

export async function expectPlayback(page: Page, state: 'loading' | 'scrub' | 'loop' | 'still'): Promise<void> {
  await expect(page.locator('html')).toHaveAttribute('data-playback', state, { timeout: 20_000 });
}

/** Jumps to a share of the film and returns the frame that should be showing. */
export async function scrollToShare(page: Page, share: number): Promise<number> {
  return page.evaluate(
    ([share, last]) => {
      const film = document.querySelector<HTMLElement>('[data-film]');
      if (!film) throw new Error('No film');
      const distance = film.offsetHeight - innerHeight;
      scrollTo(0, share * distance);
      return Math.round((scrollY / distance) * last);
    },
    [share, LAST_FRAME] as const,
  );
}

/** Reads the frame number back out of the pixels on the canvas. */
export function frameOnCanvas(page: Page): Promise<number> {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('[data-canvas]');
    const copy = Object.assign(document.createElement('canvas'), { width: 160, height: 90 });
    const context = copy.getContext('2d');
    if (!canvas || !context) throw new Error('No canvas');
    context.drawImage(canvas, 0, 0, 160, 90);
    let frame = 0;
    for (let bit = 0; bit < 10; bit++) {
      if ((context.getImageData(bit * 16 + 8, 45, 1, 1).data[0] ?? 0) > 127) frame |= 1 << bit;
    }
    return frame;
  });
}

/** Changes what setting `video.currentTime` does, to imitate a bad decoder. */
export async function breakSeeking(page: Page, kind: 'slow' | 'on demand'): Promise<void> {
  await page.addInitScript((kind) => {
    const real = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
    if (!real?.set) return;
    const { set } = real;
    Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {
      ...real,
      set(value: number) {
        if (kind === 'slow') setTimeout(() => set.call(this, value), 300);
        else if (!document.documentElement.hasAttribute('data-break-seeking')) set.call(this, value);
      },
    });
  }, kind);
}
