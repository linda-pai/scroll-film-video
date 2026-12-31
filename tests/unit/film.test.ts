import { describe, expect, it } from 'vitest';
import { readSiteUrl } from '../../build/siteUrl';
import { validateConfig } from '../../build/validateConfig';
import { config } from '../../src/config';
import { clockText, cueOpacity } from '../../src/page/cues';
import { withBase } from '../../src/paths';
import { canvasDensity, coverRect, frameAt, timeOfFrame } from '../../src/player/math';

describe('frames', () => {
  it('maps the ends of the scroll to the first and last frame, and clamps overshoot', () => {
    expect([-0.2, 0, 0.5, 1, 1.3].map((p) => frameAt(p, 289))).toEqual([0, 0, 144, 288, 288]);
  });

  it('seeks inside the intended frame for every frame at common rates', () => {
    for (const fps of [24, 25, 30000 / 1001, 30, 60]) {
      for (let frame = 0; frame < 2000; frame++) {
        expect(Math.floor(timeOfFrame(frame, fps) * fps)).toBe(frame);
      }
    }
  });
});

describe('canvas', () => {
  it('covers wide and tall boxes, centred', () => {
    expect(coverRect(1920, 1080, 960, 1080)).toEqual({ x: -480, y: 0, width: 1920, height: 1080 });
    expect(coverRect(1000, 500, 1000, 1000)).toEqual({ x: -500, y: 0, width: 2000, height: 1000 });
    expect(coverRect(500, 1000, 1000, 1000)).toEqual({ x: 0, y: -500, width: 1000, height: 2000 });
  });

  it('uses the screen density until the film runs out of pixels', () => {
    expect(canvasDensity(1920, 1080, 480, 270, 2)).toBe(2);
    expect(canvasDensity(1920, 1080, 1280, 720, 2)).toBe(1.5);
  });
});

describe('text', () => {
  const cue = { atProgress: 0.4, untilProgress: 0.6, heading: '', body: '' };

  it('fades in and out inside its own window', () => {
    expect([0.4, 0.45, 0.5, 0.6].map((p) => cueOpacity(p, cue, 0.05))).toEqual([0, 1, 1, 0]);
  });

  it('does not fade at the very start or end of the film', () => {
    expect(cueOpacity(0, { ...cue, atProgress: 0 }, 0.05)).toBe(1);
    expect(cueOpacity(1, { ...cue, untilProgress: 1 }, 0.05)).toBe(1);
  });

  it('runs the clock with the film', () => {
    const day = { from: '06:20', to: '19:50' };
    expect([0, 0.5, 1].map((p) => clockText(p, day))).toEqual(['06:20', '13:05', '19:50']);
  });
});

describe('site address', () => {
  it('puts the site in a folder when the address has one', () => {
    const { origin, base } = readSiteUrl({ SITE_URL: 'https://name.github.io/repo' });
    expect(origin + withBase('/?mode=loop', base)).toBe('https://name.github.io/repo/?mode=loop');
  });

  it('uses the root by default, and leaves outside links alone', () => {
    expect(readSiteUrl({})).toEqual({ origin: '', base: '/' });
    expect(withBase('https://example.com/', '/repo/')).toBe('https://example.com/');
  });
});

describe('config check', () => {
  it('accepts the config that ships', () => {
    expect(() => validateConfig(config)).not.toThrow();
  });

  it('names overlapping text blocks', () => {
    const cues = [
      { atProgress: 0, untilProgress: 0.5, heading: 'One', body: '' },
      { atProgress: 0.4, untilProgress: 0.8, heading: 'Two', body: '' },
    ];
    expect(() => validateConfig({ ...config, cues })).toThrow('"Two") starts before "One" has gone');
  });
});
