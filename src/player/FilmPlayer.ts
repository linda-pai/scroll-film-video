import type { FilmSource } from '../types';
import { FilmScrubber } from './FilmScrubber';
import { FrameSeeker } from './FrameSeeker';
import { fetchFilm } from './fetchFilm';
import { measureSeekMs, type Playback, pageVisible, pickSource } from './playback';

export type PlayerState = 'loading' | Playback;

export interface FilmPlayerOptions {
  /** Positioned element that will hold the decoding <video>. */
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  sources: FilmSource[];
  fps: number;
  /** Give up on the first download after this long. */
  timeoutMs: number;
  /** Play the film as a loop if a typical seek takes longer than this. */
  maxSeekMs: number;
  onStateChange: (state: PlayerState, reason: string) => void;
  onLoadProgress?: (share: number) => void;
}

/**
 * Loads a film, finds out what this device can do with it, and keeps something
 * sensible on screen whatever goes wrong.
 *
 *   loading ─┬─▶ scrub ──▶ loop      (seeking stops working)
 *            ├─▶ loop  ──▶ still     (autoplay refused)
 *            └─▶ still
 *
 * It knows nothing about scrolling, text or the page around it: call `drawAt`
 * from anything that yields a number from 0 to 1.
 */
export class FilmPlayer {
  private film: FilmScrubber | null = null;
  /** The encode now playing, or on its way. */
  private wantedSrc = '';
  private loopVideo: HTMLVideoElement | null = null;

  constructor(private readonly options: FilmPlayerOptions) {
    // Turning a phone changes which film fits. Every query is watched, because
    // the best match can change without its own query changing.
    for (const { media } of options.sources) {
      if (media) matchMedia(media).addEventListener('change', () => this.refitSource());
    }
  }

  /**
   * @param playback what to aim for, from `choosePlayback`.
   * @param ready anything else needed before scrubbing. If it fails, so does the film.
   */
  async start(playback: Playback, reason: string, ready?: Promise<unknown>): Promise<void> {
    const { onStateChange, onLoadProgress, sources, timeoutMs, maxSeekMs } = this.options;
    if (playback === 'still') return onStateChange('still', reason);

    onStateChange('loading', reason);
    try {
      const source = pickSource(sources);
      this.wantedSrc = source.src;
      const seeker = await this.open(source.preview ?? source.src, {
        signal: AbortSignal.timeout(timeoutMs),
        ...(onLoadProgress && { onProgress: onLoadProgress }),
      });
      if (playback === 'loop') return await this.playLoop(seeker, reason);

      await pageVisible();
      const seekMs = await measureSeekMs(seeker).catch(() => Infinity);
      if (seekMs > maxSeekMs) return await this.playLoop(seeker, `seeks take ${Math.round(seekMs)} ms`);

      await ready;
      this.film = new FilmScrubber(this.options.canvas, seeker, (error) => this.onSeekingFailed(error));
      onStateChange('scrub', `seeks take ${Math.round(seekMs)} ms`);

      // The screen may have been turned while loading, so ask again.
      const { src } = pickSource(sources);
      if (source.preview || src !== source.src) await this.changeSource(src);
    } catch (error) {
      // Slow network, missing file, blocked script: the same calm result.
      console.warn('Film unavailable, showing the still.', error);
      onStateChange('still', 'error');
    }
  }

  /** Shows the frame at a position from 0 to 1. Does nothing unless scrubbing. */
  drawAt(progress: number): void {
    this.film?.drawAt(progress);
  }

  /** Loop mode only. Returns whether the film is now playing. */
  togglePlay(): boolean {
    const video = this.loopVideo;
    if (!video) return false;
    if (video.paused) void video.play();
    else video.pause();
    return !video.paused;
  }

  /** For the ?debug readout. Null unless scrubbing. */
  get scrubber(): FilmScrubber | null {
    return this.film;
  }

  private async open(url: string, download?: Parameters<typeof fetchFilm>[1]): Promise<FrameSeeker> {
    return FrameSeeker.open(await fetchFilm(url, download), this.options.fps, this.options.stage);
  }

  private refitSource(): void {
    const { src } = pickSource(this.options.sources);
    if (this.film && src !== this.wantedSrc) void this.changeSource(src);
  }

  /** Loads another encode in the background and swaps it in when it is ready. */
  private async changeSource(url: string): Promise<void> {
    this.wantedSrc = url;
    try {
      const seeker = await this.open(url);
      // Turned again, or fell back to the loop, while this was loading?
      if (this.film && this.wantedSrc === url) this.film.replaceSource(seeker);
      else seeker.dispose();
    } catch (error) {
      console.warn(`Kept the current encode: ${url} did not load.`, error);
    }
  }

  /** Seeking passed the test, then stopped working. Let the film play instead. */
  private onSeekingFailed(error: unknown): void {
    console.warn('Seeking failed, playing the film instead.', error);
    const seeker = this.film?.current.seeker;
    this.film = null;
    if (seeker) void this.playLoop(seeker, 'seeking failed');
  }

  private async playLoop(seeker: FrameSeeker, reason: string): Promise<void> {
    const { video } = seeker;
    video.loop = true;
    try {
      await video.play();
    } catch {
      seeker.dispose();
      return this.options.onStateChange('still', 'autoplay refused');
    }
    this.loopVideo = video;
    this.options.onStateChange('loop', reason);
  }
}
