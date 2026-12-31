import { median } from '../math';
import { type FilmPlayer, hasFrameCallback } from '../player';

/** The ?debug readout. Loaded only when asked for. */
export function showDebug(player: FilmPlayer, canvas: HTMLCanvasElement): void {
  const panel = document.createElement('pre');
  panel.className = 'debug';
  document.body.append(panel);

  setInterval(() => {
    const { scrubber } = player;
    if (!scrubber) return;
    const { frame, seeker } = scrubber.current;
    const { frameCount, video } = seeker;
    const { seekMs, draws, wrongFrames } = scrubber.stats;
    panel.textContent = [
      `frame    ${frame} of ${frameCount - 1} (wanted ${scrubber.wantedFrame})`,
      `seek     ${median(seekMs).toFixed(1)} ms median, ${Math.max(0, ...seekMs).toFixed(1)} worst`,
      `drawn    ${draws}, wrong frame ${wrongFrames}`,
      `film     ${video.videoWidth} x ${video.videoHeight}`,
      `canvas   ${canvas.width} x ${canvas.height}`,
      `painted  ${hasFrameCallback ? 'requestVideoFrameCallback' : 'seeked + timeupdate'}`,
    ].join('\n');
  }, 100);
}
