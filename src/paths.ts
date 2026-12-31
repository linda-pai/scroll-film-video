/**
 * Config paths start with "/", meaning the root of this site. On GitHub Pages
 * the site itself lives in a folder, so that folder goes in front.
 */
export function withBase(path: string, base: string): string {
  return path.startsWith('/') ? base + path.slice(1) : path;
}
