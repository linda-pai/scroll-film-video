import { timeOfFrame } from './math';

/** A seek slower than this counts as broken. */
const SEEK_TIMEOUT_MS = 4000;
/**
 * How long to wait for a paint after `seeked` before assuming none is coming.
 * Generous on purpose: Safari can report `seeked` a few hundred ms before the
 * frame is painted, and drawing in that gap gives the old frame.
 */
const PAINT_GRACE_MS = 600;
/** How soon after `seeked` an unreported frame may be given up for a newer one. */
const GIVE_UP_MS = 100;

/** `requestVideoFrameCallback` is still missing in some browsers in use. */
export const hasFrameCallback = 'requestVideoFrameCallback' in HTMLVideoElement.prototype;

/**
 * Wraps one <video> and answers one question: "put frame N on the element, and
 * tell me when it is really there".
 *
 * Setting `currentTime` only starts a seek. Until the new frame has been
 * decoded and painted, drawing the video gives the old frame or nothing.
 */
export class FrameSeeker {
  readonly frameCount: number;
  /** The frame the browser says it painted. For the ?debug readout. */
  paintedFrame: number | null = null;

  private constructor(
    readonly video: HTMLVideoElement,
    private readonly url: string,
    private readonly fps: number,
  ) {
    this.frameCount = Math.max(1, Math.round(video.duration * fps));
  }

  static async open(film: Blob, fps: number, parent: HTMLElement): Promise<FrameSeeker> {
    const url = URL.createObjectURL(film);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.className = 'film-video'; // out of sight, but in the page: see style.css
    video.setAttribute('aria-hidden', 'true');
    video.tabIndex = -1;
    video.src = url;
    parent.append(video);

    try {
      await waitFor(video, 'loadedmetadata', HTMLMediaElement.HAVE_METADATA);
      await wake(video);
      await waitFor(video, 'loadeddata', HTMLMediaElement.HAVE_CURRENT_DATA);
      const seeker = new FrameSeeker(video, url, fps);
      // The first seek also starts the decoder, which can take a second. Pay
      // for it here, not in the speed test or halfway through someone's scroll.
      await seeker.seekTo(Math.floor(seeker.frameCount / 2));
      return seeker;
    } catch (error) {
      release(video, url);
      throw error;
    }
  }

  /**
   * Resolves to true once the frame is painted and safe to draw. One call at a
   * time.
   *
   * WebKit now and then seeks but never reports the paint. If that happens and
   * `isOutdated` says a newer frame is wanted, this resolves to false so the
   * caller can move on, rather than freeze for the whole grace period.
   */
  seekTo(frame: number, isOutdated: () => boolean = () => false): Promise<boolean> {
    const { video, fps } = this;
    // Already showing: the browser would have nothing new to paint or report.
    if (this.paintedFrame === frame && !video.seeking) return Promise.resolve(true);
    const time = Math.min(timeOfFrame(frame, fps), video.duration - 0.001);

    return new Promise((resolve, reject) => {
      let callbackId = 0;
      let graceTimer = 0;
      let giveUpTimer = 0;

      const finish = (result: boolean | Error) => {
        clearTimeout(graceTimer);
        clearInterval(giveUpTimer);
        clearTimeout(timeoutTimer);
        video.removeEventListener('seeked', onSeeked);
        video.removeEventListener('timeupdate', onSeeked);
        if (hasFrameCallback) video.cancelVideoFrameCallback(callbackId);
        if (result instanceof Error) reject(result);
        else resolve(result);
      };

      // Main path: the browser reports a painted frame and its exact timestamp.
      const onPainted: VideoFrameRequestCallback = (_now, { mediaTime }) => {
        this.paintedFrame = Math.floor(mediaTime * fps + 0.1);
        if (Math.abs(mediaTime - time) <= 1 / fps) finish(true);
        // A late report from an earlier frame. Keep listening.
        else callbackId = video.requestVideoFrameCallback(onPainted);
      };

      // `seeked` means decoded, not painted. `timeupdate` backs it up, because
      // some older browsers drop `seeked` when seeks come quickly.
      const onSeeked = () => {
        if (video.seeking || graceTimer) return;
        if (hasFrameCallback) {
          // Usually the callback is about to come. In a background tab it never
          // does, so do not wait for ever.
          graceTimer = window.setTimeout(() => finish(true), PAINT_GRACE_MS);
          giveUpTimer = window.setInterval(() => isOutdated() && finish(false), GIVE_UP_MS);
        } else {
          // Fallback path: two animation frames give the paint time to land.
          requestAnimationFrame(() => requestAnimationFrame(() => finish(true)));
        }
      };

      const onTimeout = () => {
        // Browsers suspend video in background tabs. That is not a fault.
        if (document.hidden) timeoutTimer = window.setTimeout(onTimeout, SEEK_TIMEOUT_MS);
        else finish(new Error(`Seek to frame ${frame} timed out`));
      };
      let timeoutTimer = window.setTimeout(onTimeout, SEEK_TIMEOUT_MS);

      if (hasFrameCallback) callbackId = video.requestVideoFrameCallback(onPainted);
      video.addEventListener('seeked', onSeeked);
      video.addEventListener('timeupdate', onSeeked);
      video.currentTime = time;
    });
  }

  dispose(): void {
    release(this.video, this.url);
  }
}

/**
 * iOS will not decode a frame until a video has played once. Muted inline video
 * may play without a tap, so play it for an instant and stop. If that is
 * refused (Low Power Mode), carry on: the speed test afterwards settles whether
 * this device can seek.
 */
async function wake(video: HTMLVideoElement): Promise<void> {
  const giveUp = new Promise((resolve) => setTimeout(resolve, 1000));
  await Promise.race([video.play().catch(() => undefined), giveUp]);
  video.pause();
}

function waitFor(video: HTMLVideoElement, event: string, readyState: number): Promise<void> {
  if (video.readyState >= readyState) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const settled = new AbortController();
    const { signal } = settled;
    const timer = setTimeout(() => fail(`No ${event} from the video`), 8000);
    signal.addEventListener('abort', () => clearTimeout(timer));

    const fail = (message: string) => {
      settled.abort();
      reject(new Error(message));
    };
    const done = () => {
      settled.abort();
      resolve();
    };
    video.addEventListener(event, done, { signal });
    video.addEventListener('error', () => fail(`Cannot decode the film: ${video.error?.message ?? 'unknown'}`), {
      signal,
    });
  });
}

/** Clearing the source frees the decoder at once. Phones have only a few. */
function release(video: HTMLVideoElement, url: string): void {
  video.pause();
  video.removeAttribute('src');
  video.load();
  video.remove();
  URL.revokeObjectURL(url);
}
