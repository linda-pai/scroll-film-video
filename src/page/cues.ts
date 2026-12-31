import { clamp01 } from '../math';
import type { FilmConfig, TextCue } from '../types';

/** 0 = hidden, 1 = fully shown. Blocks at the very start or end do not fade there. */
export function cueOpacity(progress: number, cue: TextCue, fade: number): number {
  const fadeIn = cue.atProgress <= 0 ? 1 : (progress - cue.atProgress) / fade;
  const fadeOut = cue.untilProgress >= 1 ? 1 : (cue.untilProgress - progress) / fade;
  const linear = clamp01(Math.min(fadeIn, fadeOut));
  return linear * linear * (3 - 2 * linear); // smoothstep: soft at both ends
}

/** Minutes past midnight, `progress` of the way from one time to another. */
export function clockText(progress: number, { from, to }: { from: string; to: string }): string {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const now = Math.round(minutes(from) + (minutes(to) - minutes(from)) * clamp01(progress));
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(now / 60))}:${two(now % 60)}`;
}

/**
 * Text is a pure function of progress, like the film. There is no timeline to
 * fall out of step, however fast or in whichever direction someone scrolls.
 */
export function createCues(config: FilmConfig): (progress: number) => void {
  const blocks = [...document.querySelectorAll<HTMLElement>('[data-cue]')];
  const clock = document.querySelector<HTMLElement>('[data-clock]');
  const hint = document.querySelector<HTMLElement>('[data-hint]');

  return (progress) => {
    config.cues.forEach((cue, i) => {
      const block = blocks[i];
      if (!block) return;
      const opacity = cueOpacity(progress, cue, config.cueFade);
      // Opacity only, never display: screen readers can always read all of it.
      block.style.opacity = String(opacity);
      const middle = (cue.atProgress + cue.untilProgress) / 2;
      const offset = (1 - opacity) * (progress < middle ? 1 : -1);
      block.style.transform = `translate3d(0, ${(offset * 1.25).toFixed(3)}rem, 0)`;
    });

    if (hint) hint.style.opacity = String(1 - clamp01(progress / 0.03));
    if (clock && config.clock) {
      const text = clockText(progress, config.clock);
      if (clock.textContent !== text) {
        for (const [i, slot] of [...clock.children].entries()) slot.textContent = text[i] ?? '';
      }
    }
  };
}
