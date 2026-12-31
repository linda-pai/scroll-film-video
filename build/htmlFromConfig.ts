import type { Plugin } from 'vite';
import { withBase } from '../src/paths.ts';
import type { FilmConfig } from '../src/types';

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (char) => ENTITIES[char] ?? char);

/**
 * Writes the config's text into index.html at build time.
 *
 * The words are then in the page source: search engines and screen readers get
 * them, and the page still reads properly if the script never runs.
 */
export function htmlFromConfig(config: FilmConfig, site: { origin: string; base: string }): Plugin {
  const { page, film, cues, closing, clock } = config;
  const lastSource = film.sources.at(-1);

  const slots: Record<string, string> = {
    language: escapeHtml(page.language),
    title: escapeHtml(page.title),
    description: escapeHtml(page.description),
    scrollHint: escapeHtml(config.scrollHint),
    closingBody: escapeHtml(closing.body),
    scrollLength: String(film.scrollLength),
    poster: escapeHtml(lastSource?.poster ?? ''),
    // Link previews need a full address. Without one, Vite adds the base itself,
    // as it does for every other image here.
    shareImage: escapeHtml(
      site.origin ? site.origin + withBase(lastSource?.poster ?? '', site.base) : (lastSource?.poster ?? ''),
    ),
    // <source> uses the same first-match-wins rule as film.sources.
    posterSources: film.sources
      .filter((source) => source.media)
      .map((source) => `<source media="${escapeHtml(source.media ?? '')}" srcset="${escapeHtml(source.poster)}" />`)
      .join('\n            '),
    cues: cues
      .map((cue, i) => {
        const tag = i === 0 ? 'h1' : 'h2';
        return `<article class="cue" data-cue><${tag}>${escapeHtml(cue.heading)}</${tag}><p>${escapeHtml(cue.body)}</p></article>`;
      })
      .join('\n          '),
    clock: clock
      ? `<p class="clock" data-clock aria-hidden="true">${[...clock.from].map((char) => `<span>${escapeHtml(char)}</span>`).join('')}</p>`
      : '',
    closingLinks: closing.links
      .map((link) => `<li><a href="${escapeHtml(withBase(link.href, site.base))}">${escapeHtml(link.label)}</a></li>`)
      .join('\n          '),
  };

  return {
    name: 'html-from-config',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) =>
        html.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
          const value = slots[name];
          if (value === undefined) throw new Error(`index.html uses {{${name}}}, which does not exist.`);
          return value;
        }),
    },
  };
}
