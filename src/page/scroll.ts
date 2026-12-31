import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

gsap.registerPlugin(ScrollTrigger);

/**
 * Turns scrolling through `film` into one number from 0 to 1.
 * Returns a function that undoes everything.
 */
export function startScroll(film: HTMLElement, onProgress: (progress: number) => void): () => void {
  // Phone toolbars sliding away fire resizes; the layout does not depend on them.
  ScrollTrigger.config({ ignoreMobileResize: true });

  // One clock for both: Lenis moves the page, then ScrollTrigger reads it, in
  // the same tick. Lag smoothing off, or GSAP's time would drift from Lenis's.
  const lenis = new Lenis();
  const tick = (seconds: number) => lenis.raf(seconds * 1000);
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  // Lenis smooths the mouse wheel but leaves touch native, so touch gets a
  // little easing from `scrub`. Easing both would make the wheel feel heavy.
  const touch = matchMedia('(pointer: coarse)').matches;
  const film01 = { progress: 0 };
  const tween = gsap.to(film01, {
    progress: 1,
    ease: 'none',
    onUpdate: () => onProgress(film01.progress),
    scrollTrigger: { trigger: film, start: 'top top', end: 'bottom bottom', scrub: touch ? 0.35 : true },
  });
  ScrollTrigger.refresh();
  onProgress(film01.progress); // the page may have reloaded halfway down

  return () => {
    tween.scrollTrigger?.kill();
    tween.kill();
    gsap.ticker.remove(tick);
    lenis.destroy();
  };
}
