import { CanvasStage } from './CanvasStage';
import type { FrameSeeker } from './FrameSeeker';
import { frameAt } from './math';

/**
 * "Draw the frame at progress p." This is all the scroll code knows about.
 *
 * Scrolling asks for frames faster than any decoder delivers them, so there is
 * never more than one seek in flight. While one runs, new requests only move
 * the target; when it lands we draw it and go straight for the newest target.
 * Frames in between are skipped, never queued, so the film cannot fall behind.
 */
export class FilmScrubber {
  private readonly stage: CanvasStage;
  private progress = 0;
  private drawnFrame = -1;
  private busy = false;
  private stopped = false;
  /** Never skip twice running, or a slow device would skip for ever and draw nothing. */
  private skippedLast = false;
  private incoming: FrameSeeker | null = null;

  /** For the ?debug readout. */
  readonly stats = { seekMs: [] as number[], draws: 0, wrongFrames: 0 };

  constructor(
    canvas: HTMLCanvasElement,
    private seeker: FrameSeeker,
    private readonly onFailure: (error: unknown) => void,
  ) {
    this.stage = new CanvasStage(canvas, () => {
      // Mid-seek, the draw that is coming picks up the new size by itself.
      if (!this.busy && this.drawnFrame >= 0) this.stage.draw(this.seeker.video);
    });
  }

  get wantedFrame(): number {
    return frameAt(this.progress, this.seeker.frameCount);
  }

  get current() {
    return { frame: this.drawnFrame, seeker: this.seeker };
  }

  drawAt(progress: number): void {
    this.progress = progress;
    void this.chase();
  }

  /** Swaps in another encode. The old one stays up until the new one has painted. */
  replaceSource(seeker: FrameSeeker): void {
    this.incoming?.dispose();
    this.incoming = seeker;
    void this.chase();
  }

  stop(): void {
    this.stopped = true;
  }

  private async chase(): Promise<void> {
    if (this.busy || this.stopped) return;
    this.busy = true;
    try {
      while (!this.stopped && (this.incoming || this.wantedFrame !== this.drawnFrame)) {
        if (this.incoming) await this.promoteIncoming(this.incoming);
        else await this.show(this.seeker, this.wantedFrame);
      }
    } catch (error) {
      this.stopped = true;
      this.onFailure(error);
    } finally {
      this.busy = false;
    }
  }

  private async show(seeker: FrameSeeker, frame: number): Promise<void> {
    const start = performance.now();
    const painted = await seeker.seekTo(
      frame,
      () => !this.skippedLast && frame !== frameAt(this.progress, seeker.frameCount),
    );
    this.skippedLast = !painted;
    if (!painted) this.drawnFrame = -1; // the canvas may show another encode: draw again whatever comes next
    if (this.stopped || !painted) return;
    this.stage.draw(seeker.video);
    this.drawnFrame = frame;

    this.stats.draws++;
    if (seeker.paintedFrame !== null && seeker.paintedFrame !== frame) this.stats.wrongFrames++;
    this.stats.seekMs.push(performance.now() - start);
    if (this.stats.seekMs.length > 120) this.stats.seekMs.shift();
  }

  private async promoteIncoming(next: FrameSeeker): Promise<void> {
    this.incoming = null;
    try {
      await this.show(next, frameAt(this.progress, next.frameCount));
    } catch (error) {
      // The upgrade is optional. Keep the encode that works.
      console.warn('Kept the current encode.', error);
      next.dispose();
      return;
    }
    const previous = this.seeker;
    this.seeker = next;
    previous.dispose();
  }
}
