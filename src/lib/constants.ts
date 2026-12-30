import type { TimePeriod, Category, MuseumSource } from '@/types/artifact';

export const TIME_PERIODS: TimePeriod[] = [
  { label: 'Ancient (before 500 CE)', startYear: -3000, endYear: 500 },
  { label: 'Medieval (500–1400)', startYear: 500, endYear: 1400 },
  { label: 'Renaissance (1400–1600)', startYear: 1400, endYear: 1600 },
  { label: 'Early Modern (1600–1800)', startYear: 1600, endYear: 1800 },
  { label: '19th Century (1800–1900)', startYear: 1800, endYear: 1900 },
  { label: 'Modern (1900–present)', startYear: 1900, endYear: 2100 },
];

/** Narrower eras that match common reenactment periods. */
export const REENACTMENT_ERAS: TimePeriod[] = [
  { label: 'Roman Republic (509–27 BCE)', startYear: -509, endYear: -27 },
  { label: 'Roman Empire (27 BCE–284 CE)', startYear: -27, endYear: 284 },
  { label: 'Late Roman & Migration (284–600)', startYear: 284, endYear: 600 },
  { label: 'Anglo-Saxon & Early Medieval (600–793)', startYear: 600, endYear: 793 },
  { label: 'Viking Age (793–1066)', startYear: 793, endYear: 1066 },
  { label: 'Norman & Crusades (1066–1300)', startYear: 1066, endYear: 1300 },
  { label: 'Hundred Years War (1337–1453)', startYear: 1337, endYear: 1453 },
  { label: 'Wars of the Roses (1455–1487)', startYear: 1455, endYear: 1487 },
  { label: 'Tudor (1485–1603)', startYear: 1485, endYear: 1603 },
  { label: 'Thirty Years War / English Civil War (1618–1660)', startYear: 1618, endYear: 1660 },
  { label: 'Jacobite & Seven Years War (1688–1763)', startYear: 1688, endYear: 1763 },
  { label: 'American Revolution (1765–1783)', startYear: 1765, endYear: 1783 },
  { label: 'Napoleonic & Regency (1792–1820)', startYear: 1792, endYear: 1820 },
  { label: 'American Civil War (1861–1865)', startYear: 1861, endYear: 1865 },
  { label: 'Victorian (1837–1901)', startYear: 1837, endYear: 1901 },
  { label: 'First World War (1914–1918)', startYear: 1914, endYear: 1918 },
  { label: 'Second World War (1939–1945)', startYear: 1939, endYear: 1945 },
];

export const CATEGORIES: Category[] = [
  { value: 'arms-armor', label: 'Arms & Armor' },
  { value: 'textiles', label: 'Textiles & Costume' },
  { value: 'ceramics', label: 'Ceramics' },
  { value: 'metalwork', label: 'Metalwork' },
  { value: 'furniture', label: 'Furniture' },
  { value: 'paintings', label: 'Paintings' },
  { value: 'sculpture', label: 'Sculpture' },
  { value: 'prints', label: 'Prints & Drawings' },
];

export interface SourceInfo {
  id: MuseumSource;
  label: string;
  shortLabel: string;
  /** Spelling convention of the catalogue, used to rewrite queries. */
  dialect: 'us' | 'uk';
  /** Used in citations: "Institution, City". */
  citation: string;
  /**
   * What the museum holds: only pictures (paintings, prints), only objects,
   * or both. Kit searches for clothing skip picture-only museums, and
   * searches for pictorial evidence skip object-only ones.
   */
  holds?: 'pictures' | 'objects';
  /** Slow to answer: searched only when ticked, or for pictorial evidence. */
  optIn?: boolean;
}

/** Museums with a live search integration, in display order. */
export const SEARCH_SOURCES: SourceInfo[] = [
  { id: 'met', label: 'Metropolitan Museum', shortLabel: 'Met', dialect: 'us', citation: 'The Metropolitan Museum of Art, New York' },
  { id: 'va', label: 'Victoria & Albert', shortLabel: 'V&A', dialect: 'uk', citation: 'Victoria and Albert Museum, London' },
  { id: 'cleveland', label: 'Cleveland Museum', shortLabel: 'Cleveland', dialect: 'us', citation: 'The Cleveland Museum of Art' },
  { id: 'smithsonian', label: 'Smithsonian Institution', shortLabel: 'Smithsonian', dialect: 'us', citation: 'Smithsonian Institution, Washington, DC' },
  { id: 'harvard', label: 'Harvard Art Museums', shortLabel: 'Harvard', dialect: 'us', citation: 'Harvard Art Museums, Cambridge, MA' },
  { id: 'chicago', label: 'Art Institute of Chicago', shortLabel: 'Chicago', dialect: 'us', citation: 'The Art Institute of Chicago' },
  { id: 'mia', label: 'Minneapolis Institute of Art', shortLabel: 'Mia', dialect: 'us', citation: 'Minneapolis Institute of Art' },
  { id: 'europeana', label: 'Europeana (European museums)', shortLabel: 'Europeana', dialect: 'uk', citation: 'Europeana' },
  { id: 'smk', label: 'SMK – National Gallery of Denmark', shortLabel: 'SMK', dialect: 'uk', citation: 'Statens Museum for Kunst (SMK), Copenhagen', holds: 'pictures' },
  { id: 'wellcome', label: 'Wellcome Collection', shortLabel: 'Wellcome', dialect: 'uk', citation: 'Wellcome Collection, London', holds: 'pictures' },
  { id: 'ksamsok', label: 'K-samsök (Swedish museums)', shortLabel: 'K-samsök', dialect: 'uk', citation: 'K-samsök, Swedish National Heritage Board', holds: 'objects' },
  { id: 'princeton', label: 'Princeton University Art Museum', shortLabel: 'Princeton', dialect: 'us', citation: 'Princeton University Art Museum' },
  { id: 'loc', label: 'Library of Congress', shortLabel: 'LoC', dialect: 'us', citation: 'Library of Congress, Washington, DC', holds: 'pictures', optIn: true },
];

export const SEARCH_SOURCE_IDS: MuseumSource[] = SEARCH_SOURCES.map((s) => s.id);

/** Museums searched when none are chosen: all but the slow, opt-in ones. */
export const DEFAULT_SOURCE_IDS: MuseumSource[] = SEARCH_SOURCES.filter((s) => !s.optIn).map((s) => s.id);

export const MUSEUM_LABELS: Record<string, string> = {
  ...Object.fromEntries(SEARCH_SOURCES.map((s) => [s.id, s.label])),
  rijksmuseum: 'Rijksmuseum',
  scraped: 'Web Scrape',
};

export const MUSEUM_CITATIONS: Record<string, string> = Object.fromEntries(
  SEARCH_SOURCES.map((s) => [s.id, s.citation])
);

/**
 * Museums without a public API whose object pages can be read with the
 * scraper. Search on the museum's own site, then paste one object's page
 * address: a results page lists many objects and would be read as one.
 * Keep the hosts in step with ALLOWED_DOMAINS in the firecrawl-scrape function.
 */
export const SCRAPABLE_MUSEUMS = [
  {
    name: 'British Museum',
    host: 'www.britishmuseum.org',
    searchUrl: 'https://www.britishmuseum.org/collection/search?keyword=',
    example: 'https://www.britishmuseum.org/collection/object/H_1939-1010-93',
    description: '8 million works - Ancient Egypt, Greece, Rome, Medieval Europe',
  },
  {
    name: 'Louvre Museum',
    host: 'collections.louvre.fr',
    searchUrl: 'https://collections.louvre.fr/en/recherche?q=',
    example: 'https://collections.louvre.fr/en/ark:/53355/cl010101048',
    description: '615,000+ works including ancient civilizations',
  },
  {
    name: 'Smithsonian National Museum of American History',
    host: 'americanhistory.si.edu',
    searchUrl: 'https://americanhistory.si.edu/search?edan_q=',
    example: 'https://americanhistory.si.edu/collections/object/nmah_438291',
    description: 'American cultural artifacts, military items, textiles',
  },
  {
    name: 'National Gallery (UK)',
    host: 'www.nationalgallery.org.uk',
    searchUrl: 'https://www.nationalgallery.org.uk/paintings/search?q=',
    example: 'https://www.nationalgallery.org.uk/paintings/hans-holbein-the-younger-the-ambassadors',
    description: '2,300 paintings from 13th-19th century',
  },
  {
    name: 'Rijksmuseum',
    host: 'www.rijksmuseum.nl',
    searchUrl: 'https://www.rijksmuseum.nl/en/search?q=',
    example: 'https://www.rijksmuseum.nl/en/collection/SK-C-5',
    description: 'Dutch Golden Age art, Rembrandt, decorative arts',
  },
  {
    name: 'Museum of Fine Arts Boston',
    host: 'collections.mfa.org',
    searchUrl: 'https://collections.mfa.org/search/Collections?keyword=',
    example: 'https://collections.mfa.org/objects/31220',
    description: '500,000+ works - ancient world, textiles, arms & armor',
  },
  {
    name: 'Royal Armouries (UK)',
    host: 'collections.royalarmouries.org',
    searchUrl: 'https://collections.royalarmouries.org/search?query=',
    example: 'https://collections.royalarmouries.org/object/rac-object-1234.html',
    description: 'World-class arms & armor, medieval weapons',
  },
];

/** The scrapable museum an object-page address belongs to, if any. */
export function scrapableMuseumFor(url: string): (typeof SCRAPABLE_MUSEUMS)[number] | null {
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return null;
    return SCRAPABLE_MUSEUMS.find((m) => m.host === parsed.hostname) ?? null;
  } catch {
    return null;
  }
}

/** Address paths that are search or listing pages, not one object. */
export function looksLikeResultsPage(url: string): boolean {
  try {
    const { pathname, search } = new URL(url.trim());
    return /\/(search|recherche|zoeken)\b/i.test(pathname) || /[?&](q|keyword|query|edan_q)=/i.test(search);
  } catch {
    return false;
  }
}

/** Results requested from each museum per page. */
export const DEFAULT_PAGE_SIZE = 15;

/** Deep paging is unreliable on several museum APIs; stop here. */
export const MAX_PAGES = 60;
