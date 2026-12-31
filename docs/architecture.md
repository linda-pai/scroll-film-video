# Architecture

## Layout

```
src/
  config.ts          Text, timings, film files. The only file a client edits
  main.ts            Connects the player to the page
  math.ts            Helpers shared by both
  paths.ts           Lets the site live in a folder, as on GitHub Pages
  player/            The film. Knows nothing about scrolling or text
    FilmPlayer.ts    Load, test the device, scrub, upgrade, fall back
    FilmScrubber.ts  "Draw the frame at progress p"
    FrameSeeker.ts   "Put frame N on the video and say when it is really there"
    CanvasStage.ts   Cover-fit drawing at the right pixel density
    playback.ts      Choose scrub, loop or still, and the right encode
    fetchFilm.ts     Download with true progress
  page/              Everything around the film
    scroll.ts        Scrolling, as one number from 0 to 1
    cues.ts          Text and clock, from the same number
build/               Writes the config into index.html, and checks it
scripts/             Encode a clip; render the included film
tests/               Unit tests, and browser tests against real video
```

The page imports from `player/index.ts` and nothing deeper. `FilmPlayer.drawAt(progress)` accepts any number from 0 to 1, so a drag handle or a slider could drive it as easily as the scroll.

## One number drives everything

ScrollTrigger turns the scroll position into a progress from 0 to 1. The frame, the text opacity and the clock are each calculated from that number alone. There are no timelines to fall out of step, whichever way or however fast someone scrolls.

## States

The player reports its state, and `main.ts` writes it to `<html data-playback>`. The CSS lays out the page from that attribute.

```mermaid
stateDiagram-v2
  [*] --> still: reduced motion, data saver,<br/>slow connection, no H.264
  [*] --> loading
  loading --> scrub: seeks are quick enough
  loading --> loop: seeks are too slow
  loading --> still: download fails or takes over 20 s
  scrub --> loop: seeking stops working
  loop --> still: autoplay refused
```

- **still**: a poster, with the text scrolling over it. This is also the page without JavaScript.
- **loop**: the film plays by itself, from the file already downloaded, with a pause button.

"Quick enough" is measured with five real seeks on the device; its name, age or memory would only be a guess. The limits, 120 ms per seek and 20 s to download, are in the config.

## Decisions

### Wait for the paint, not the seek

Setting `video.currentTime` only starts a seek, and `seeked` means decoded, not painted. In testing, WebKit sometimes fired it hundreds of milliseconds before the new frame could be drawn, so drawing then gave the old one.

`requestVideoFrameCallback` reports the frame that was painted and its timestamp. The code checks that timestamp before drawing. WebKit also, now and then, seeks without reporting the paint. If a newer frame is wanted by then, the player moves on after 100 ms; otherwise it waits up to 600 ms and draws.

Browsers without it use `seeked`, with `timeupdate` as backup, then wait two animation frames.

### One seek at a time

Scrolling asks for frames faster than a decoder delivers them. While one seek runs, new requests only move the target. When it lands, the next goes straight to the newest target. Under pressure the film skips frames, but it never falls behind.

### Seek to the middle of a frame

At 24 fps, frame 10 starts at 0.41666… seconds, and rounding decides whether you get frame 10 or 9. Aiming half a frame later removes the question.

### Download the whole file

`preload="auto"` is only a hint. iOS largely ignores it, and a seek into a part that has not buffered waits on the network. With the file in memory every seek is only a decode, and the progress bar tells the truth.

### Small first, sharp later

On desktop the 800 px encode unlocks the scrub, and the full-size one replaces it after painting the current frame, so the swap has no gap. The first seek on any video also starts its decoder, which can take a second. That is paid before the swap, not during someone's scroll.

Turning a phone uses the same path to change films.

### Cap canvas pixels at the film's own detail

The canvas follows `devicePixelRatio` until the film has no more detail to give. Extra pixels beyond that cost time and add no sharpness.

### CSS sticky, not ScrollTrigger's pin

The browser handles `position: sticky` off the main thread, so the picture cannot jitter while a frame is being decoded.

### Text in the HTML

The build writes the config's text into `index.html`. Search engines and screen readers get it without running a script. Fades change opacity only, so all the text stays readable to assistive technology.

## Tests

**Unit** (`npm test`): frame arithmetic, cover-fit, text timing, config checks.

**Browser** (`npm run test:e2e`): a test clip shows each frame's number as black and white bars. The tests scroll, read the number back from the canvas, and compare it with the frame that should be there. They run in Chrome, WebKit and Firefox, with and without `requestVideoFrameCallback`.

The fallbacks are tested in Chrome by causing each fault: slow seeks, seeks that stop, a missing file, a failed upgrade, reduced motion, no JavaScript, and a phone being turned.

Chrome must be the real one: Playwright's own Chromium has no H.264.
