import { config } from './config';
import { showLoadProgress, showPauseButton } from './page/controls';
import { createCues } from './page/cues';
import { element } from './page/dom';
import { withBase } from './paths';
import { choosePlayback, FilmPlayer, type PlayerState } from './player';

/* Wires the player to the page. The player decides what is possible; the page
   reacts to its state. */

const { playback, reason } = choosePlayback();

// GSAP and Lenis download alongside the film, and only for visitors who scrub.
const scrollModule = playback === 'scrub' ? import('./page/scroll') : undefined;
let stopScroll: (() => void) | undefined;

const fromBase = (path: string) => withBase(path, import.meta.env.BASE_URL);

const player = new FilmPlayer({
  stage: element('stage'),
  canvas: element<HTMLCanvasElement>('canvas'),
  sources: config.film.sources.map((source) => ({
    ...source,
    src: fromBase(source.src),
    preview: source.preview && fromBase(source.preview),
  })),
  fps: config.film.fps,
  timeoutMs: config.loading.timeoutSeconds * 1000,
  maxSeekMs: config.loading.maxSeekMs,
  onLoadProgress: showLoadProgress,
  onStateChange,
});

/**
 * <html data-playback="…"> is the one record of what the page is doing. The CSS
 * reads it to lay out the page, so no script shows or hides layout by hand.
 */
function onStateChange(state: PlayerState, why: string): void {
  document.documentElement.dataset.playback = state;
  if (import.meta.env.DEV) console.info(`Playback: ${state} (${why})`);

  stopScroll?.();
  stopScroll = undefined;
  if (state === 'scrub') void startScrub();
  if (state === 'loop') showPauseButton(() => player.togglePlay());
}

async function startScrub(): Promise<void> {
  const module = await scrollModule; // already loaded: the player waited for it
  const drawCues = createCues(config);
  stopScroll = module?.startScroll(element('film'), (progress) => {
    player.drawAt(progress);
    drawCues(progress);
  });

  if (new URLSearchParams(location.search).has('debug')) {
    const { showDebug } = await import('./page/debug');
    showDebug(player, element<HTMLCanvasElement>('canvas'));
  }
}

void player.start(playback, reason, scrollModule);

// Someone who turns on reduced motion mid-visit should get it. Reloading is
// simpler and safer than taking everything down.
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => location.reload());
