/**
 * Where the site will live, from SITE_URL (https://name.github.io/repo) or the
 * domain Vercel provides. With neither, it is built for the root of any domain.
 */
export function readSiteUrl(env: NodeJS.ProcessEnv): { origin: string; base: string } {
  const vercelDomain = env.VERCEL_PROJECT_PRODUCTION_URL;
  const address = env.SITE_URL || (vercelDomain && `https://${vercelDomain}`);
  if (!address) return { origin: '', base: '/' };

  const { origin, pathname } = new URL(address);
  return { origin, base: pathname.endsWith('/') ? pathname : `${pathname}/` };
}
