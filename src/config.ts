/* ═══════════════════════════════════════════════════════════════════════════
   THE ONE FILE TO EDIT

   Text, timings and the film all live here. Nothing else needs to change to
   turn this into a different site.

   TIMINGS are positions in the film from 0 to 1:
     0 = first frame,  0.5 = halfway,  1 = last frame.
   ═══════════════════════════════════════════════════════════════════════════ */

import type { FilmConfig } from './types';

export const config: FilmConfig = {
  page: {
    title: 'Casa Solana',
    description: 'A scroll-driven film. One courtyard and one day of sun, from first light to lamplight.',
    language: 'en',
  },

  /* ── The film ────────────────────────────────────────────────────────────
     To swap it, run `npm run encode -- your-clip.mp4`. It writes the files
     named below and prints the fps to use. */
  film: {
    fps: 24,

    /** The first source whose `media` matches the screen is used. */
    sources: [
      {
        // Phones held upright: a 9:16 film, so nothing is cropped or enlarged.
        media: '(max-width: 767px) and (orientation: portrait)',
        src: '/film/film_allkey_portrait.mp4',
        poster: '/film/poster_portrait.jpg',
      },
      {
        // Phones on their side, and small windows: the light 800 px encode.
        media: '(max-width: 767px), (max-height: 500px)',
        src: '/film/film_allkey_mobile.mp4',
        poster: '/film/poster.jpg',
      },
      {
        // Everything else: starts on the light encode, sharpens to full size.
        src: '/film/film_allkey.mp4',
        preview: '/film/film_allkey_mobile.mp4',
        poster: '/film/poster.jpg',
      },
    ],

    /** Scroll distance for the whole film, in screen heights. Higher is slower. */
    scrollLength: 8,
  },

  /* ── The text ────────────────────────────────────────────────────────────
     Each block starts to fade in at `atProgress` and has gone by
     `untilProgress`. Start at 0 to show a block from the outset; end at 1 to
     leave it on screen. The first heading is also the page's main heading. */
  cues: [
    {
      atProgress: 0,
      untilProgress: 0.2,
      heading: 'Casa Solana',
      body: 'One courtyard, one day. The sun does the rest.',
    },
    {
      atProgress: 0.38,
      untilProgress: 0.62,
      heading: 'A stair that tells the time',
      body: 'Thirteen stone treads, set straight into the wall. Their shadow crosses the plaster once a day.',
    },
    {
      atProgress: 0.84,
      untilProgress: 1,
      heading: 'Then someone is home',
      body: 'After dark, a single lamp behind the door lights the whole courtyard.',
    },
  ],

  /** How long each fade takes, as a share of the film (0.04 = 4%). */
  cueFade: 0.04,

  /** Optional. The time of day shown in the corner. Remove this line to hide it. */
  clock: { from: '06:20', to: '19:50' },

  scrollHint: 'Scroll to start the day',

  /* ── The end of the page ───────────────────────────────────────────────── */
  closing: {
    body: 'Casa Solana is an imagined house, drawn around the path of the sun.',
    /** The last two offer the film without scrolling, and without movement.
        Start each with "/" so a link always leaves any ?mode= behind. */
    links: [
      { label: 'Start the day again', href: '/' },
      { label: 'Let it play by itself', href: '/?mode=loop' },
      { label: 'View without motion', href: '/?mode=still' },
    ],
  },

  /* ── Loading and fallbacks ───────────────────────────────────────────────
     Sensible defaults; most projects never touch these. */
  loading: {
    timeoutSeconds: 20,
    maxSeekMs: 120,
  },
};
