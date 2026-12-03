import { describe, expect, it } from 'vitest';
import { englishObjectName, multilingualQuery, translatedTermGroups, translationNote } from '@/lib/search/translate';
import { normalizeSmkItem } from '@/lib/normalizers/smk';
import { normalizeWellcomeWork, wellcomeYears } from '@/lib/normalizers/wellcome';
import { ksamsokYears, normalizeKsamsokItem } from '@/lib/normalizers/ksamsok';
import { guessKitSlot } from '@/lib/search/categories';
import { matchesRegion } from '@/lib/search/regions';
import { buildCitation } from '@/lib/citation';

const accessed = new Date(2026, 11, 1);

describe('translatedTermGroups', () => {
  it('adds translations per word and drops exclusions', () => {
    expect(translatedTermGroups('Viking swords -replica', 'sv')).toEqual([
      ['viking', 'vikingatid'],
      ['swords', 'svärd'],
    ]);
    expect(translatedTermGroups('helmet', 'da')).toEqual([['helmet', 'hjelm']]);
  });

  it('drops stop words, which would otherwise be required words', () => {
    expect(translatedTermGroups('sword of the viking', 'sv')).toEqual([
      ['sword', 'svärd'],
      ['viking', 'vikingatid'],
    ]);
    expect(translatedTermGroups('hjälm med visir och', 'sv')).toEqual([['hjälm'], ['visir']]);
  });

  it('covers reenactor terms', () => {
    expect(translatedTermGroups('doublet', 'da')).toEqual([['doublet', 'trøje']]);
    expect(translatedTermGroups('coif', 'sv')).toEqual([['coif', 'hätta']]);
  });

  it('keeps Danish and Swedish words typed directly', () => {
    expect(translatedTermGroups('sværd hjälm', 'da')).toEqual([['sværd'], ['hjälm']]);
  });
});

describe('translationNote', () => {
  it('says what was translated and what was not', () => {
    expect(translationNote('viking sword sallet', ['sv'])).toBe(
      'Searched in Swedish: viking → vikingatid; sword → svärd. Not translated: sallet.'
    );
    expect(translationNote('sallet', ['de', 'fr'], false)).toBe('Searched in German/French: sallet → Schaller, salade.');
    expect(translationNote('the', ['sv'])).toBeNull();
  });
});

describe('multilingualQuery', () => {
  it('ORs translations in, leaving phrases and exclusions alone', () => {
    expect(multilingualQuery('sword -replica "great helm"', ['de', 'fr'])).toBe(
      '(sword OR Schwert OR épée) -replica "great helm"'
    );
    expect(multilingualQuery('sallet', ['de'])).toBe('(sallet OR Schaller)');
    expect(multilingualQuery('frobnitz', ['de'])).toBe('frobnitz');
  });
});

describe('englishObjectName', () => {
  it('names the object in a Swedish or Danish label', () => {
    expect(englishObjectName('Svärd med svart fäste')).toBe('Sword');
    expect(englishObjectName('Hjelm')).toBe('Helmet');
    expect(englishObjectName('Porslinsfigur')).toBeNull();
  });
});

describe('SMK', () => {
  const a = normalizeSmkItem({
    id: '1_object',
    object_number: 'KKSgb8831',
    titles: [
      { title: 'En stående soldat', language: 'dansk' },
      { title: 'A standing soldier with a musket' },
    ],
    artist: ['Govert Flinck'],
    production: [{ creator: 'Flinck, Govert', creator_nationality: 'Dutch', creator_date_of_birth: '1615-01-01T00:00:00.000Z', creator_date_of_death: '1660-01-01T00:00:00.000Z' }],
    production_date: [{ start: '1640-01-01T00:00:00.000Z', end: '1645-12-31T00:00:00.000Z', period: '1640-1645' }],
    object_names: [{ name: 'Drawing' }],
    techniques: ['Pen and black ink'],
    dimensions: [{ type: 'height', value: '250', unit: 'mm' }, { type: 'width', value: '183', unit: 'mm' }],
    image_thumbnail: 'https://api.smk.dk/api/v1/thumbnail/x.jpg',
    frontend_url: 'https://open.smk.dk/artwork/image/KKSgb8831',
    public_domain: true,
  });

  it('prefers the English title and reads ISO dates', () => {
    expect(a).toMatchObject({
      id: 'smk-KKSgb8831',
      title: 'A standing soldier with a musket',
      dateEarliest: 1640,
      dateLatest: 1645,
      culture: 'Dutch',
      dimensions: 'height 250 mm, width 183 mm',
      artistBio: '1615–1660',
      isPublicDomain: true,
    });
    expect(guessKitSlot(a)).toBe('Pictorial evidence');
    expect(matchesRegion(a, 'low-countries')).toBe(true);
  });

  it('cites the gallery', () => {
    expect(buildCitation(a, accessed)).toBe(
      'A standing soldier with a musket, 1640-1645. Govert Flinck. Pen and black ink. Statens Museum for Kunst (SMK), Copenhagen, acc. no. KKSgb8831. https://open.smk.dk/artwork/image/KKSgb8831 (accessed 1 December 2026).'
    );
  });
});

describe('Wellcome', () => {
  it('parses "between" dates and upsizes the IIIF thumbnail', () => {
    expect(wellcomeYears('between 1608 and 1612')).toEqual({ earliest: 1608, latest: 1612 });
    const a = normalizeWellcomeWork({
      id: 'dfg3vt56',
      title: 'Soldiers bring Daniel before a throne',
      physicalDescription: '1 print : engraving',
      referenceNumber: '43247i',
      workType: { id: 'k', label: 'Pictures' },
      production: [{ dates: [{ label: '[between 1608 and 1612]' }], places: [{ label: '[Paris]' }] }],
      contributors: [{ agent: { label: 'Maerten de Vos' }, primary: true }],
      genres: [{ label: 'Engravings' }],
      thumbnail: { url: 'https://iiif.wellcomecollection.org/image/V0041654/full/300,/0/default.jpg', license: { id: 'pdm' } },
    });
    expect(a).toMatchObject({
      id: 'wellcome-dfg3vt56',
      date: 'between 1608 and 1612',
      dateEarliest: 1608,
      dateLatest: 1612,
      country: 'Paris',
      artist: 'Maerten de Vos',
      primaryImage: 'https://iiif.wellcomecollection.org/image/V0041654/full/!1200,1200/0/default.jpg',
      isPublicDomain: true,
    });
    expect(guessKitSlot(a)).toBe('Pictorial evidence');
    expect(matchesRegion(a, 'france')).toBe(true);
  });
});

describe('K-samsök', () => {
  it('reads Swedish centuries and periods', () => {
    expect(ksamsokYears('1100-talet')).toEqual({ earliest: 1100, latest: 1199 });
    expect(ksamsokYears('1780-tal')).toEqual({ earliest: 1780, latest: 1789 });
    expect(ksamsokYears('Vikingatid')).toEqual({ earliest: 800, latest: 1050 });
    expect(ksamsokYears('0800 - 1050')).toEqual({ earliest: 800, latest: 1050 });
    // Contains "romersk järnålder", which must not win.
    expect(ksamsokYears('Förromersk järnålder')).toEqual({ earliest: -500, latest: 1 });
    expect(ksamsokYears('Romersk järnålder')).toEqual({ earliest: 1, latest: 400 });
  });

  it('dates objects by production only, not acquisition', () => {
    const a = normalizeKsamsokItem({
      'pres:entityUri': 'http://kulturarvsdata.se/GSM/object/1',
      'pres:itemLabel': { 'xml:lang': 'sv', content: 'svärd' },
      'pres:organization': { 'xml:lang': 'sv', content: 'Göteborgs stadsmuseum' },
      'pres:context': { 'pres:event': { content: 'Förvärvad' }, 'pres:timeLabel': 1934, 'pres:placeLabel': 'Uppland, Vendel' },
    });
    expect(a).toMatchObject({ title: 'Svärd', dateEarliest: null, country: null, objectType: 'Sword' });
    expect(guessKitSlot(a)).toBe('Weapons');
  });

  it('normalizes a full record', () => {
    const a = normalizeKsamsokItem({
      'pres:entityUri': 'http://kulturarvsdata.se/AM/object/69105',
      'pres:idLabel': 'AM.069105',
      'pres:itemLabel': 'Svärd',
      'pres:organization': 'Armémuseum',
      'pres:description': { 'xml:lang': 'sv', content: 'Tveeggat svärd.' },
      'pres:context': [
        { 'pres:event': 'Fotograferad', 'pres:timeLabel': '2013-07-11' },
        { 'pres:event': 'Produktion', 'pres:timeLabel': '0800 - 0900', 'pres:placeLabel': 'Sverige, Gotland' },
      ],
      'pres:image': [
        { 'pres:src': [{ type: 'thumbnail', content: 'https://x.se/t.jpg' }, { type: 'lowres', content: 'https://x.se/l.jpg' }], 'pres:mediaLicense': 'http://kulturarvsdata.se/resurser/License#pdmark' },
        { 'pres:src': { type: 'lowres', content: 'http://carlotta.malmo.se/2.jpg' } },
      ],
    });
    expect(a).toMatchObject({
      id: 'ksamsok-AM/object/69105',
      sourceId: 'AM/object/69105',
      dateEarliest: 800,
      dateLatest: 900,
      primaryImage: 'https://x.se/l.jpg',
      primaryImageSmall: 'https://x.se/t.jpg',
      additionalImages: ['https://carlotta.malmo.se/2.jpg'],
      holder: 'Armémuseum',
      isPublicDomain: true,
    });
    expect(matchesRegion(a, 'scandinavia', false)).toBe(true);
    expect(buildCitation(a, accessed)).toBe(
      'Svärd, 0800 - 0900. Armémuseum, acc. no. AM.069105. https://kulturarvsdata.se/AM/object/69105 (accessed 1 December 2026).'
    );
  });

  it('dates from a period word when there is no production event', () => {
    const a = normalizeKsamsokItem({ 'pres:entityUri': 'http://kulturarvsdata.se/shm/obj/1', 'pres:itemLabel': 'Vikingatida svärd' });
    expect(a).toMatchObject({ date: 'vikingatid', dateEarliest: 800, dateLatest: 1050 });
  });
});
