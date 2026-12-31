import type { FilmConfig } from '../src/types';

/** Catches the mistakes a non-technical editor is likely to make, in plain words. */
export function validateConfig(config: FilmConfig): void {
  const problems: string[] = [];
  const { film, cues, cueFade, clock } = config;

  if (!(film.fps > 0)) problems.push('film.fps must be a number above 0.');
  if (!(film.scrollLength > 0)) problems.push('film.scrollLength must be a number above 0.');

  const last = film.sources.at(-1);
  if (!last) problems.push('film.sources needs at least one film.');
  if (last?.media) problems.push('The last film source must not have a "media" line, so every screen gets a film.');
  if (film.sources.slice(0, -1).some((source) => !source.media)) {
    problems.push('Every film source except the last needs a "media" line, or the ones after it are never used.');
  }

  if (cues.length === 0) problems.push('There must be at least one text block.');
  cues.forEach((cue, i) => {
    const name = `Text block ${i + 1} ("${cue.heading}")`;
    if (cue.atProgress < 0 || cue.untilProgress > 1) problems.push(`${name}: timings must be between 0 and 1.`);
    if (cue.untilProgress - cue.atProgress < cueFade * 2) {
      problems.push(`${name}: too short to fade in and out. Leave at least ${cueFade * 2} between its timings.`);
    }
    const previous = cues[i - 1];
    if (previous && cue.atProgress < previous.untilProgress) {
      problems.push(`${name} starts before "${previous.heading}" has gone, so they would overlap.`);
    }
  });

  if (clock && ![clock.from, clock.to].every((time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time))) {
    problems.push('clock times must look like "06:20".');
  }

  if (problems.length > 0) {
    throw new Error(`src/config.ts needs fixing:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  }
}
