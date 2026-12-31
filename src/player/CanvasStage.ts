import { canvasDensity, coverRect } from './math';

/** The full-screen canvas. Draws a video's current frame, cover-fitted. */
export class CanvasStage {
  private readonly context: CanvasRenderingContext2D;
  private boxW = 0;
  private boxH = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    onResize: () => void,
  ) {
    // `alpha: false`: the film is opaque, so the browser can skip blending.
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Canvas is not available');
    this.context = context;

    this.boxW = canvas.clientWidth;
    this.boxH = canvas.clientHeight;
    new ResizeObserver(() => {
      this.boxW = canvas.clientWidth;
      this.boxH = canvas.clientHeight;
      onResize();
    }).observe(canvas);
  }

  draw(video: HTMLVideoElement): void {
    const { videoWidth: filmW, videoHeight: filmH } = video;
    if (!filmW || !this.boxW) return;

    // Setting a canvas's size clears it, so that happens here, in the same task
    // as the drawing, and a resize never flashes blank.
    const density = canvasDensity(filmW, filmH, this.boxW, this.boxH, window.devicePixelRatio);
    const width = Math.round(this.boxW * density);
    const height = Math.round(this.boxH * density);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    const rect = coverRect(filmW, filmH, width, height);
    this.context.drawImage(video, rect.x, rect.y, rect.width, rect.height);
  }
}
