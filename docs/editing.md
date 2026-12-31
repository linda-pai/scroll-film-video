# Editing guide

Everything you are likely to change is in one file: [`src/config.ts`](../src/config.ts). If something in it does not add up, such as two texts overlapping, the site refuses to build and tells you which line of text to fix. The live site is never affected.

## Change the text

Each block looks like this:

```ts
{
  atProgress: 0.38,
  untilProgress: 0.62,
  heading: 'A stair that tells the time',
  body: 'Thirteen stone treads, set straight into the wall.',
},
```

The two numbers are places in the film: `0` is the first frame, `0.5` is halfway, `1` is the last.

- Start at `0` to show a block as soon as the page opens. End at `1` to leave it up.
- Leave a gap between blocks, so the film has moments to itself.
- Two or three blocks suit a 12-second film. Keep each to a short heading and a sentence or two.
- If the text contains an apostrophe, write `\'` in place of `'`.

## Change the speed

`scrollLength` is how far people scroll to play the whole film, in screen heights. Higher is slower.

## Change or remove the clock

`clock` shows a time of day that runs with the film. Delete the line if your film does not need it.

## Change the film

You need [ffmpeg](https://ffmpeg.org) installed.

```bash
npm run encode -- clip.mp4                        # phones get the middle of the picture
npm run encode -- clip.mp4 --portrait tall.mp4    # phones get their own upright film (best)
```

This replaces the files in `public/film/`. Then set `fps` in the config to the number it prints. **They must match**, or the film hesitates as you scroll.

**What works well**

- 8 to 15 seconds, one continuous shot.
- Slow, steady movement. Fast movement looks jerky when someone scrolls slowly.
- A calm area on the left for text, or at the bottom in the upright version.

**If the files are too big**

Every frame is stored as a full picture, so size grows with length. In order:

1. Shorten the clip.
2. Compress more: `CRF=23 npm run encode -- clip.mp4`. On the included film this took 16.9 MB down to 11 MB with little visible change. Use `CRF_MOBILE` for the smaller files.

## When some visitors do not see the scrolling film

That is deliberate. People who ask for less motion, use data saver or have a slow connection get a still picture with the same text. Devices that cannot keep up play the film as a loop. To see each one, add `?mode=still` or `?mode=loop` to the address.
