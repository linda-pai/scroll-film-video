/* Pure functions, kept apart from the browser code so they can be unit-tested. */

import { clamp01 } from '../math';

/** The frame to show at a scroll position from 0 to 1. */
export function frameAt(progress: number, frameCount: number): number {
  return Math.round(clamp01(progress) * (frameCount - 1));
}

/**
 * The time to seek to for a frame: its middle, not its start.
 *
 * Frame 10 at 24 fps starts at 0.41666… s, which no float holds exactly. Seek
 * there and rounding decides whether you get frame 10 or 9. The middle is
 * half a frame away from trouble on both sides.
 */
export function timeOfFrame(frame: number, fps: number): number {
  return (frame + 0.5) / fps;
}

/** Where to draw a film so it covers a box, like CSS `object-fit: cover`. */
export function coverRect(filmW: number, filmH: number, boxW: number, boxH: number) {
  const scale = Math.max(boxW / filmW, boxH / filmH);
  const width = filmW * scale;
  const height = filmH * scale;
  return { x: (boxW - width) / 2, y: (boxH - height) / 2, width, height };
}

/**
 * How many canvas pixels to use per CSS pixel.
 *
 * Normally the screen's devicePixelRatio. It is capped where the film runs out
 * of detail: pixels beyond that cost fill time and add no sharpness.
 */
export function canvasDensity(filmW: number, filmH: number, boxW: number, boxH: number, dpr: number): number {
  const enlargement = Math.max(boxW / filmW, boxH / filmH);
  return Math.min(dpr, 1 / enlargement);
}
