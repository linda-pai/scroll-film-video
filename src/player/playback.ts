import { median } from '../math';
import type { FilmSource } from '../types';
import type { FrameSeeker } from './FrameSeeker';

/**
 * scrub: the film follows the scroll.
 * loop:  the film simply plays, for devices that cannot seek quickly.
 * still: the poster, for reduced motion, slow connections and anything broken.
 */
export type Playback = 'scrub' | 'loop' | 'still';

/** Not in TypeScript's DOM types: only Chromium browsers have it. */
interface NetworkInformation {
  saveData?: boolean;
  effectiveType?: string;
}

/** What can be decided before downloading anything. */
export function choosePlayback(): { playback: Playback; reason: string } {
  // ?mode=loop and ?mode=still show each fallback on any device.
  const forced = new URLSearchParams(location.search).get('mode');
  if (forced === 'loop' || forced === 'still') return { playback: forced, reason: 'chosen in the URL' };

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return { playback: 'still', reason: 'reduced motion' };
  }
  const network = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  if (network?.saveData) return { playback: 'still', reason: 'data saver' };
  if (network?.effectiveType && network.effectiveType !== '4g') {
    return { playback: 'still', reason: `slow connection (${network.effectiveType})` };
  }
  if (!document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"')) {
    return { playback: 'still', reason: 'no H.264 support' };
  }
  return { playback: 'scrub', reason: 'default' };
}

/** First match wins, the same rule as <picture>. */
export function pickSource(sources: FilmSource[]): FilmSource {
  const source = sources.find(({ media }) => !media || matchMedia(media).matches);
  if (!source) throw new Error('No film source for this screen');
  return source;
}

/**
 * Times a few real seeks. Asking the device is more reliable than guessing from
 * its name, age or memory. Jumps around the film, as a fast scroll would.
 */
export async function measureSeekMs(seeker: FrameSeeker): Promise<number> {
  const times: number[] = [];
  for (const share of [0.1, 0.9, 0.3, 0.7, 0.2]) {
    const start = performance.now();
    await seeker.seekTo(Math.floor(share * (seeker.frameCount - 1)));
    times.push(performance.now() - start);
  }
  return median(times);
}

/** Browsers pause video work in background tabs, so testing there would fail unfairly. */
export function pageVisible(): Promise<void> {
  if (!document.hidden) return Promise.resolve();
  return new Promise((resolve) => {
    document.addEventListener('visibilitychange', () => resolve(), { once: true });
  });
}
