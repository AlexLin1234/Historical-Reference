import { normalizeTerm } from './lexicon';

/**
 * English → Danish / Swedish names for the objects reenactors search for.
 *
 * SMK (Copenhagen) and K-samsök (Swedish museums) catalogue mostly in their
 * own language: on SMK "sword" finds 33 works and "sværd" 251. Each English
 * word in a query is sent together with its translations, OR-ed, so English
 * searches reach those records. Words not listed are sent as typed.
 */
const GLOSSARY: Record<string, { da: string[]; sv: string[] }> = {
  // Arms and armour
  sword: { da: ['sværd'], sv: ['svärd'] },
  dagger: { da: ['dolk'], sv: ['dolk'] },
  knife: { da: ['kniv'], sv: ['kniv'] },
  sabre: { da: ['sabel'], sv: ['sabel'] },
  saber: { da: ['sabel'], sv: ['sabel'] },
  rapier: { da: ['kårde', 'rapir'], sv: ['värja', 'rapir'] },
  spear: { da: ['spyd'], sv: ['spjut'] },
  lance: { da: ['lanse'], sv: ['lans'] },
  axe: { da: ['økse'], sv: ['yxa'] },
  halberd: { da: ['hellebard'], sv: ['hillebard'] },
  pike: { da: ['pike'], sv: ['pik'] },
  bow: { da: ['bue'], sv: ['båge', 'pilbåge'] },
  crossbow: { da: ['armbrøst'], sv: ['armborst'] },
  arrow: { da: ['pil'], sv: ['pil', 'pilspets'] },
  musket: { da: ['musket'], sv: ['musköt'] },
  rifle: { da: ['riffel', 'gevær'], sv: ['gevär'] },
  gun: { da: ['gevær', 'bøsse'], sv: ['gevär', 'bössa'] },
  pistol: { da: ['pistol'], sv: ['pistol'] },
  bayonet: { da: ['bajonet'], sv: ['bajonett'] },
  scabbard: { da: ['skede'], sv: ['skida', 'balja'] },
  helmet: { da: ['hjelm'], sv: ['hjälm'] },
  shield: { da: ['skjold'], sv: ['sköld'] },
  armour: { da: ['rustning', 'harnisk'], sv: ['rustning', 'harnesk'] },
  armor: { da: ['rustning', 'harnisk'], sv: ['rustning', 'harnesk'] },
  mail: { da: ['brynje'], sv: ['brynja', 'ringbrynja'] },
  breastplate: { da: ['brystplade'], sv: ['bröstharnesk'] },
  gauntlet: { da: ['panserhandske'], sv: ['järnhandske'] },
  spur: { da: ['spore'], sv: ['sporre'] },
  stirrup: { da: ['stigbøjle'], sv: ['stigbygel'] },
  // Dress
  dress: { da: ['kjole'], sv: ['klänning'] },
  gown: { da: ['kjole'], sv: ['klänning'] },
  coat: { da: ['frakke'], sv: ['rock'] },
  jacket: { da: ['jakke', 'trøje'], sv: ['jacka', 'tröja'] },
  waistcoat: { da: ['vest'], sv: ['väst'] },
  shirt: { da: ['skjorte'], sv: ['skjorta'] },
  cloak: { da: ['kappe'], sv: ['kappa', 'mantel'] },
  tunic: { da: ['kjortel'], sv: ['kjortel', 'tunika'] },
  uniform: { da: ['uniform'], sv: ['uniform'] },
  hat: { da: ['hat'], sv: ['hatt'] },
  cap: { da: ['hue', 'kasket'], sv: ['mössa'] },
  hood: { da: ['hætte'], sv: ['huva'] },
  shoe: { da: ['sko'], sv: ['sko'] },
  boot: { da: ['støvle'], sv: ['stövel'] },
  stocking: { da: ['strømpe'], sv: ['strumpa'] },
  glove: { da: ['handske'], sv: ['handske'] },
  belt: { da: ['bælte'], sv: ['bälte'] },
  purse: { da: ['pung'], sv: ['pung', 'börs'] },
  bag: { da: ['taske'], sv: ['väska'] },
  apron: { da: ['forklæde'], sv: ['förkläde'] },
  textile: { da: ['tekstil'], sv: ['textil'] },
  // Jewellery and fittings
  brooch: { da: ['broche', 'fibula'], sv: ['brosch', 'spänne', 'fibula'] },
  buckle: { da: ['spænde'], sv: ['spänne', 'sölja'] },
  button: { da: ['knap'], sv: ['knapp'] },
  ring: { da: ['ring'], sv: ['ring'] },
  necklace: { da: ['halskæde'], sv: ['halsband'] },
  bead: { da: ['perle'], sv: ['pärla'] },
  pendant: { da: ['vedhæng'], sv: ['hänge'] },
  amulet: { da: ['amulet'], sv: ['amulett'] },
  // Camp and domestic
  bowl: { da: ['skål'], sv: ['skål'] },
  cup: { da: ['kop', 'bæger'], sv: ['kopp', 'bägare'] },
  jug: { da: ['kande'], sv: ['kanna'] },
  pot: { da: ['gryde', 'potte'], sv: ['gryta', 'kruka'] },
  spoon: { da: ['ske'], sv: ['sked'] },
  comb: { da: ['kam'], sv: ['kam'] },
  key: { da: ['nøgle'], sv: ['nyckel'] },
  chest: { da: ['kiste'], sv: ['kista'] },
  lamp: { da: ['lampe'], sv: ['lampa'] },
  coin: { da: ['mønt'], sv: ['mynt'] },
  // People and pictures
  soldier: { da: ['soldat'], sv: ['soldat'] },
  knight: { da: ['ridder'], sv: ['riddare'] },
  rider: { da: ['rytter'], sv: ['ryttare'] },
  officer: { da: ['officer'], sv: ['officer'] },
  king: { da: ['konge'], sv: ['kung'] },
  queen: { da: ['dronning'], sv: ['drottning'] },
  peasant: { da: ['bonde'], sv: ['bonde'] },
  portrait: { da: ['portræt'], sv: ['porträtt'] },
  battle: { da: ['slag'], sv: ['slag'] },
  ship: { da: ['skib'], sv: ['skepp'] },
  viking: { da: ['viking', 'vikingetid'], sv: ['viking', 'vikingatid'] },
};

const BY_TERM = new Map(Object.entries(GLOSSARY).map(([en, t]) => [normalizeTerm(en), t]));

/**
 * The query as groups of alternatives: every group must match, any word in a
 * group may. `["viking", "sword"]` → `[["viking", "vikingatid"], ["sword", "svärd"]]`
 * for Swedish. Excluded words (`-word`) are dropped; the app filters those.
 */
export function translatedTermGroups(text: string, lang: 'da' | 'sv'): string[][] {
  // Unicode-aware split: "sværd" typed in Danish must survive intact.
  const words = text
    .replace(/(^|\s)-\S+/g, ' ')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  return words.map((word) => {
    const t = BY_TERM.get(normalizeTerm(word));
    return [...new Set([word, ...(t ? t[lang] : [])])];
  });
}

const ENGLISH = new Map<string, string>();
for (const [en, t] of Object.entries(GLOSSARY)) {
  for (const w of [...t.da, ...t.sv]) if (!ENGLISH.has(w)) ENGLISH.set(w, en);
}
// Words that are also common non-object words in Danish or Swedish.
for (const w of ['slag', 'pil', 'ring', 'bonde', 'kam', 'ske', 'kop']) ENGLISH.delete(w);

/**
 * English name of the first Danish/Swedish object word in a label
 * ("Svärd med svart fäste" → "Sword"), so kit slots and categories, which
 * work on English words, can place the record. Null when none is known.
 */
export function englishObjectName(label: string | null | undefined): string | null {
  if (!label) return null;
  for (const word of label.toLowerCase().split(/[^\p{L}]+/u)) {
    const en = ENGLISH.get(word);
    if (en) return en.charAt(0).toUpperCase() + en.slice(1);
  }
  return null;
}
