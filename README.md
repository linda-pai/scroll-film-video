# Scroll Film Video

A film that moves as you scroll, forwards and backwards, with text timed to the picture. One MP4, drawn frame by frame, with a fallback for every device.

**[See it live](https://linda-pai.github.io/scroll-film-video/)**

![Scrolling through Casa Solana: the sun crosses a terracotta courtyard from dawn to dusk while three blocks of text fade in and out](docs/media/casa-solana.webp)

The included film is **Casa Solana**: one courtyard, one day of sun. Scrolling is the passing of time, and the stair's shadow is the clock.

- **Exact.** Every scroll position maps to one frame, and a frame is drawn only once the browser confirms it is painted. Browser tests check this in Chrome, WebKit and Firefox.
- **Quick.** A typical seek takes 17 ms, one refresh of a 60 Hz screen. A normal MP4 of the same film takes 50 to 310 ms.
- **Hard to break.** Slow decoder, slow connection, missing file, reduced motion, no JavaScript: each has a tested result that still looks finished.
- **Easy to edit.** Text, timings and film live in [one config file](src/config.ts). Mistakes stop the build with a plain explanation.
- **Light on code.** TypeScript, Vite, GSAP ScrollTrigger and Lenis. No framework. GSAP and Lenis load only for visitors who scrub.

<img src="docs/media/phone.webp" alt="Three phone screens, morning, midday and night, with the text on the courtyard floor below the stair" width="640" />

Upright phones get their own 9:16 film, not a crop of the wide one.

## Quick start

Needs Node 22 or later.

```bash
npm install
npm run dev
```

| Command                      | What it does                                                                      |
| ---------------------------- | --------------------------------------------------------------------------------- |
| `npm run dev`                | Local development                                                                 |
| `npm run check`              | Lint, unit tests, type-check and build                                            |
| `npm run test:e2e`           | Browser tests. First run `npx playwright install chrome webkit firefox`           |
| `npm run encode -- clip.mp4` | Turns any clip into the files the site needs (needs [ffmpeg](https://ffmpeg.org)) |

## Deploy

It is a static site, and every push to `main` publishes it to GitHub Pages once the checks pass. Turn that on once, under **Settings > Pages > Source: GitHub Actions**.

It also runs from any static host. If the site lives in a folder, build with its full address: `SITE_URL=https://example.com/folder npm run build`. On Vercel, import the repository and deploy.

## Make it yours

1. `npm run encode -- your-clip.mp4`
2. Set `fps` in [`src/config.ts`](src/config.ts) to the number it prints.
3. Edit the text blocks in the same file:

```ts
{
  atProgress: 0.38,     // starts to fade in 38% of the way through
  untilProgress: 0.62,  // gone by 62%
  heading: 'A stair that tells the time',
  body: 'Thirteen stone treads, set straight into the wall.',
}
```

The [editing guide](docs/editing.md) covers timing, choosing a clip and file size. It assumes no coding.

## How it works

```mermaid
flowchart LR
  scroll["Scroll<br/>Lenis + ScrollTrigger"] -- "0 to 1" --> player
  scroll -- "0 to 1" --> text["Text and clock"]
  subgraph player["FilmPlayer"]
    direction LR
    scrubber["FilmScrubber<br/>newest frame wins"] --> seeker["FrameSeeker<br/>seek, wait for paint"] --> canvas["CanvasStage<br/>cover-fit, sharp"]
  end
```

A normal video stores a full picture every few seconds, and only the changes in between. Seeking means finding the last full picture and decoding forwards from it. Here **every frame is a full picture**, so any seek decodes exactly one, in either direction.

The cost is size: 16.9 MB at 1080p, against 4.9 MB for a normal MP4. So desktop starts scrubbing on a 2.7 MB encode while the full one loads behind it, and upright phones load a single 4.1 MB file.

- [Architecture](docs/architecture.md): modules, states, fallbacks and the reasons behind them
- [Technique comparison](docs/techniques.md): image sequence, all-keyframe video and WebCodecs, measured, and when to use each

## URL options

| URL            | What you see                                                   |
| -------------- | -------------------------------------------------------------- |
| `/?debug`      | Live readout: frame wanted and drawn, seek times, wrong frames |
| `/?mode=loop`  | The film playing by itself, as on devices that seek too slowly |
| `/?mode=still` | The still, as with reduced motion                              |

## Browser support

Any browser that plays H.264. Frame-exact drawing uses `requestVideoFrameCallback` (Chrome 83, Safari 15.4, Firefox 132), and older browsers fall back to `seeked`.

Phone layouts are tested in Chrome's phone emulation. That does not reproduce iOS video decoding, so check a physical iPhone before a launch.

## Credits

The film is original, modelled and lit in code: [`scripts/render-film.py`](scripts/render-film.py), rendered with Blender. The typeface is [Marcellus](https://fonts.google.com/specimen/Marcellus) (SIL Open Font License).
