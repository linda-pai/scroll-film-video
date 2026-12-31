# Image sequence, all-keyframe video or WebCodecs?

There are three serious ways to scrub a film on scroll. This project uses the second. Here is what each one costs, with numbers from the film in this repository.

## Measured on this film

12 seconds, 288 frames, 1920 × 1080, all made from the same master. SSIM is likeness to that master; 1 is identical.

| Version                                  | Size    | Requests | SSIM  |
| ---------------------------------------- | ------- | -------- | ----- |
| Normal MP4 (CRF 20, 2 keyframes)         | 4.9 MB  | 1        | 0.995 |
| WebP sequence (quality 80)               | 9.0 MB  | 288      | 0.994 |
| All-keyframe MP4 (CRF 23)                | 11.0 MB | 1        | 0.995 |
| **All-keyframe MP4 (CRF 20, used here)** | 16.9 MB | 1        | 0.996 |

Time from asking for a frame to seeing it painted, median (Apple M2, 60 Hz):

| Browser engine           | Normal MP4, stepping backwards | Normal MP4, random jumps | All-keyframe MP4, either |
| ------------------------ | ------------------------------ | ------------------------ | ------------------------ |
| Chrome                   | 86 ms                          | 50 ms                    | 17 ms                    |
| WebKit (Safari's engine) | 150 ms                         | 83 ms                    | 17 ms                    |
| Firefox                  | 310 ms                         | 160 ms                   | 17 ms                    |

17 ms is one screen refresh, so all-keyframe seeks finish as fast as the screen can show them.

**All-keyframe video is not the small option.** It gives up most of what makes video compact, and here it is larger than WebP images of similar quality. What it buys is one file, one request and very little code. This site softens the cost by starting desktop on a 2.7 MB encode; upright phones download 4.1 MB in total.

## Compared

|                         | Image sequence                                                   | All-keyframe video                                                                            | WebCodecs                                                      |
| ----------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| **Payload**             | Medium                                                           | Largest                                                                                       | Smallest: a normal MP4 works                                   |
| **Requests**            | One per frame                                                    | One                                                                                           | One                                                            |
| **Progressive loading** | Best: load every 8th frame, then fill in                         | Coarse: small encode, then large                                                              | Good: decode as data arrives                                   |
| **Seek reliability**    | Total. A frame is loaded or it is not                            | Good, but asynchronous, varies by browser, and needs a tested fallback                        | Exact, but you manage the decoder                              |
| **Memory**              | Highest: about 8 MB per decoded 1080p frame, so it needs a cache | Low: the browser keeps a few frames                                                           | Yours to manage. Unreleased frames stall decoding              |
| **Browser support**     | Everything                                                       | Everything that plays H.264. `requestVideoFrameCallback`: Chrome 83, Safari 15.4, Firefox 132 | Chrome 94, Safari 16.4, Firefox 130 on desktop only            |
| **Complexity**          | Low, plus loading order and cache                                | Low to medium: seeking and fallbacks                                                          | High: MP4 parsing, a worker, keyframe handling, frame lifetime |

## When I would pick each

- **Image sequence:** the default for a flagship page with a short clip. It must be perfect on every device, frames may need transparency, and the scrub should start within a second or so.
- **All-keyframe video:** when the client will swap films themselves, when hundreds of files are unwelcome in the CMS or CDN, or when the clip is mostly for desktop. Test it on the real phones that matter.
- **WebCodecs:** long or high-resolution films where payload decides, with budget to build and maintain it, and one of the other two as a fallback.

If the film only needs to play as it scrolls into view, use a normal `<video>`. It is a third of the size and needs none of this.
