/** One encode of the film, and the screens it is meant for. */
export interface FilmSource {
  /** Media query. The first source that matches is used; leave it off the last. */
  media?: string;
  /** All-keyframe MP4. */
  src: string;
  /**
   * Optional lighter encode of the same shot. It loads first so scrubbing can
   * start early, and is swapped for `src` once that has arrived.
   */
  preview?: string;
  /** Still of the first frame. Shown while loading, and as the last fallback. */
  poster: string;
}

export interface TextCue {
  /** Position in the film, 0 to 1, where the block starts to fade in. */
  atProgress: number;
  /** Position where it has finished fading out. */
  untilProgress: number;
  heading: string;
  body: string;
}

export interface FilmConfig {
  page: { title: string; description: string; language: string };
  film: {
    /** Frames per second of the encodes. All sources must share it. */
    fps: number;
    sources: FilmSource[];
    /** Scroll distance for the whole film, in screen heights. Higher is slower. */
    scrollLength: number;
  };
  cues: TextCue[];
  /** Length of each fade, as a share of the film. */
  cueFade: number;
  /** Optional clock in the corner that runs with the film. 24-hour "HH:MM". */
  clock?: { from: string; to: string };
  scrollHint: string;
  closing: { body: string; links: { label: string; href: string }[] };
  loading: {
    /** Show the poster instead if the first encode takes longer than this. */
    timeoutSeconds: number;
    /** Play the film as a loop if a typical seek takes longer than this. */
    maxSeekMs: number;
  };
}
