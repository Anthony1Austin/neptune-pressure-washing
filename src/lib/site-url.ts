import type { Metadata } from 'next'

/** The one public address for this site: https, no www, no trailing slash. */
export const SITE_URL = 'https://neptunepressurewashing.com'

/** Open Graph defaults. Next.js replaces (does not merge) openGraph when a page sets its own. */
export const DEFAULT_OPEN_GRAPH = {
  type: 'website',
  locale: 'en_US',
  title: 'Neptune Pressure Washing - Professional Exterior Cleaning in Massillon, OH',
  description:
    'Professional pressure washing services in Massillon, Ohio. Licensed, insured, and 100% satisfaction guaranteed.',
  siteName: 'Neptune Pressure Washing',
} satisfies Metadata['openGraph']

/** Every public page. Used for sitemap.xml, so add new pages here. */
export const PUBLIC_PATHS = [
  '/',
  '/about',
  '/contact',
  '/faq',
  '/pricing',
  '/reviews',
  '/services',
  '/services/brick-cleaning',
  '/services/concrete-cleaning',
  '/services/fences-decks',
  '/services/gutter-cleaning',
  '/services/house-wash',
  '/services/patio-deck-cleaning',
  '/services/power-washing',
  '/services/roof-washing',
  '/services/sidewalk-cleaning',
  '/services/soft-washing',
] as const
