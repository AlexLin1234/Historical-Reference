import { normalizeTerm } from './lexicon';
import { STOP_WORDS } from './query';

/**
 * English → Danish, Swedish, German, Dutch and French names for the objects
 * reenactors search for.
 *
 * SMK (Copenhagen) and K-samsök (Swedish museums) catalogue mostly in their
 * own language: on SMK "sword" finds 33 works and "sværd" 251. Europeana
 * holds records in every European language: adding Schwert, zwaard and épée
 * to "sword" raises its hits from 30,570 to 45,181. Each English word in a
 * query is sent together with its translations, OR-ed. Words not listed are
 * sent as typed, and the results say which words were translated.
 */
export type Lang = 'da' | 'sv' | 'de' | 'nl' | 'fr';
type Entry = Partial<Record<Lang, string[]>>;

const GLOSSARY: Record<string, Entry> = {
  // ── Arms ──
  sword: { da: ['sværd'], sv: ['svärd'], de: ['Schwert'], nl: ['zwaard'], fr: ['épée'] },
  longsword: { da: ['langsværd'], sv: ['långsvärd'], de: ['Langschwert'], nl: ['langzwaard'], fr: ['épée'] },
  falchion: { de: ['Malchus', 'Falchion'], fr: ['fauchon'] },
  dagger: { da: ['dolk'], sv: ['dolk'], de: ['Dolch'], nl: ['dolk'], fr: ['dague', 'poignard'] },
  knife: { da: ['kniv'], sv: ['kniv'], de: ['Messer'], nl: ['mes'], fr: ['couteau'] },
  sabre: { da: ['sabel'], sv: ['sabel'], de: ['Säbel'], nl: ['sabel'], fr: ['sabre'] },
  saber: { da: ['sabel'], sv: ['sabel'], de: ['Säbel'], nl: ['sabel'], fr: ['sabre'] },
  rapier: { da: ['kårde', 'rapir'], sv: ['värja', 'rapir'], de: ['Rapier'], nl: ['rapier'], fr: ['rapière'] },
  spear: { da: ['spyd'], sv: ['spjut'], de: ['Speer', 'Spieß'], nl: ['speer'], fr: ['lance', 'épieu'] },
  lance: { da: ['lanse'], sv: ['lans'], de: ['Lanze'], nl: ['lans'], fr: ['lance'] },
  axe: { da: ['økse'], sv: ['yxa'], de: ['Axt', 'Beil'], nl: ['bijl'], fr: ['hache'] },
  halberd: { da: ['hellebard'], sv: ['hillebard'], de: ['Hellebarde'], nl: ['hellebaard'], fr: ['hallebarde'] },
  bill: { da: ['hellebard'], sv: ['hillebard'], de: ['Hippe', 'Rossschinder'], fr: ['vouge'] },
  pike: { da: ['pike'], sv: ['pik'], de: ['Pike', 'Spieß'], nl: ['piek'], fr: ['pique'] },
  bow: { da: ['bue'], sv: ['båge', 'pilbåge'], de: ['Bogen'], nl: ['boog'], fr: ['arc'] },
  crossbow: { da: ['armbrøst'], sv: ['armborst'], de: ['Armbrust'], nl: ['kruisboog'], fr: ['arbalète'] },
  arrow: { da: ['pil'], sv: ['pil', 'pilspets'], de: ['Pfeil'], nl: ['pijl'], fr: ['flèche'] },
  musket: { da: ['musket'], sv: ['musköt'], de: ['Muskete'], nl: ['musket'], fr: ['mousquet'] },
  rifle: { da: ['riffel', 'gevær'], sv: ['gevär'], de: ['Gewehr'], nl: ['geweer'], fr: ['fusil'] },
  gun: { da: ['gevær', 'bøsse'], sv: ['gevär', 'bössa'], de: ['Gewehr', 'Büchse'], nl: ['geweer'], fr: ['fusil'] },
  pistol: { da: ['pistol'], sv: ['pistol'], de: ['Pistole'], nl: ['pistool'], fr: ['pistolet'] },
  bayonet: { da: ['bajonet'], sv: ['bajonett'], de: ['Bajonett'], nl: ['bajonet'], fr: ['baïonnette'] },
  scabbard: { da: ['skede'], sv: ['skida', 'balja'], de: ['Scheide'], nl: ['schede'], fr: ['fourreau'] },
  // ── Armour ──
  helmet: { da: ['hjelm'], sv: ['hjälm'], de: ['Helm'], nl: ['helm'], fr: ['casque'] },
  sallet: { de: ['Schaller'], nl: ['salade'], fr: ['salade'] },
  bascinet: { de: ['Beckenhaube'], fr: ['bassinet'] },
  morion: { da: ['morion'], sv: ['morion'], de: ['Morion'], nl: ['morion'], fr: ['morion'] },
  shield: { da: ['skjold'], sv: ['sköld'], de: ['Schild'], nl: ['schild'], fr: ['bouclier', 'écu'] },
  buckler: { da: ['skjold'], sv: ['sköld'], de: ['Faustschild', 'Buckler'], nl: ['beukelaar'], fr: ['bouclier'] },
  armour: { da: ['rustning', 'harnisk'], sv: ['rustning', 'harnesk'], de: ['Rüstung', 'Harnisch'], nl: ['harnas'], fr: ['armure'] },
  armor: { da: ['rustning', 'harnisk'], sv: ['rustning', 'harnesk'], de: ['Rüstung', 'Harnisch'], nl: ['harnas'], fr: ['armure'] },
  mail: { da: ['brynje'], sv: ['brynja', 'ringbrynja'], de: ['Kettenhemd', 'Panzerhemd'], nl: ['maliënkolder'], fr: ['haubert'] },
  brigandine: { de: ['Brigantine'], nl: ['brigantijn'], fr: ['brigandine'] },
  gambeson: { de: ['Gambeson', 'Wattenrock'], fr: ['gambison', 'gambeson'] },
  breastplate: { da: ['brystplade'], sv: ['bröstharnesk'], de: ['Brustpanzer', 'Brustplatte'], nl: ['borstharnas'], fr: ['plastron', 'cuirasse'] },
  cuirass: { da: ['kyras'], sv: ['kyrass'], de: ['Küriss', 'Kürass'], nl: ['kuras'], fr: ['cuirasse'] },
  gauntlet: { da: ['panserhandske'], sv: ['järnhandske'], de: ['Panzerhandschuh', 'Hentze'], fr: ['gantelet'] },
  spur: { da: ['spore'], sv: ['sporre'], de: ['Sporn'], nl: ['spoor'], fr: ['éperon'] },
  stirrup: { da: ['stigbøjle'], sv: ['stigbygel'], de: ['Steigbügel'], nl: ['stijgbeugel'], fr: ['étrier'] },
  // ── Dress ──
  dress: { da: ['kjole'], sv: ['klänning'], de: ['Kleid'], nl: ['jurk', 'japon'], fr: ['robe'] },
  gown: { da: ['kjole'], sv: ['klänning'], de: ['Kleid', 'Gewand'], nl: ['japon'], fr: ['robe'] },
  kirtle: { de: ['Cotte'], fr: ['cotte'] },
  coat: { da: ['frakke'], sv: ['rock'], de: ['Mantel', 'Rock'], nl: ['jas'], fr: ['manteau', 'habit'] },
  jacket: { da: ['jakke', 'trøje'], sv: ['jacka', 'tröja'], de: ['Jacke'], nl: ['jak'], fr: ['veste'] },
  doublet: { da: ['trøje'], sv: ['livrock'], de: ['Wams'], nl: ['wambuis'], fr: ['pourpoint'] },
  jerkin: { de: ['Koller'], nl: ['kolder'], fr: ['pourpoint'] },
  waistcoat: { da: ['vest'], sv: ['väst'], de: ['Weste'], nl: ['vest'], fr: ['gilet'] },
  shirt: { da: ['skjorte'], sv: ['skjorta'], de: ['Hemd'], nl: ['hemd'], fr: ['chemise'] },
  shift: { da: ['særk'], sv: ['särk'], de: ['Hemd'], nl: ['hemd'], fr: ['chemise'] },
  chemise: { da: ['særk'], sv: ['särk'], de: ['Hemd'], nl: ['hemd'], fr: ['chemise'] },
  bodice: { da: ['snøreliv'], sv: ['snörliv'], de: ['Mieder'], nl: ['lijfje'], fr: ['corsage'] },
  stays: { da: ['korset'], sv: ['korsett'], de: ['Korsett', 'Schnürleib'], nl: ['korset'], fr: ['corset'] },
  corset: { da: ['korset'], sv: ['korsett'], de: ['Korsett'], nl: ['korset'], fr: ['corset'] },
  petticoat: { da: ['skørt'], sv: ['underkjol'], de: ['Unterrock'], nl: ['onderrok'], fr: ['jupon'] },
  skirt: { da: ['nederdel'], sv: ['kjol'], de: ['Rock'], nl: ['rok'], fr: ['jupe'] },
  cloak: { da: ['kappe'], sv: ['kappa', 'mantel'], de: ['Umhang', 'Mantel'], nl: ['mantel'], fr: ['cape'] },
  mantle: { da: ['kappe'], sv: ['mantel'], de: ['Mantel'], nl: ['mantel'], fr: ['manteau'] },
  tunic: { da: ['kjortel'], sv: ['kjortel', 'tunika'], de: ['Tunika'], nl: ['tuniek'], fr: ['tunique'] },
  surcoat: { de: ['Waffenrock'], nl: ['wapenrok'], fr: ['surcot'] },
  tabard: { de: ['Tappert'], nl: ['tabberd'], fr: ['tabard'] },
  uniform: { da: ['uniform'], sv: ['uniform'], de: ['Uniform'], nl: ['uniform'], fr: ['uniforme'] },
  hat: { da: ['hat'], sv: ['hatt'], de: ['Hut'], nl: ['hoed'], fr: ['chapeau'] },
  cap: { da: ['hue', 'kasket'], sv: ['mössa'], de: ['Mütze', 'Haube'], nl: ['muts'], fr: ['bonnet'] },
  coif: { da: ['hue'], sv: ['hätta'], de: ['Haube'], nl: ['kap'], fr: ['coiffe'] },
  hood: { da: ['hætte'], sv: ['huva'], de: ['Kapuze', 'Gugel'], nl: ['kap'], fr: ['capuchon'] },
  shoe: { da: ['sko'], sv: ['sko'], de: ['Schuh'], nl: ['schoen'], fr: ['chaussure', 'soulier'] },
  boot: { da: ['støvle'], sv: ['stövel'], de: ['Stiefel'], nl: ['laars'], fr: ['botte'] },
  hose: { da: ['strømper'], sv: ['strumpor'], de: ['Hose', 'Beinling'], nl: ['kousen'], fr: ['chausses'] },
  stocking: { da: ['strømpe'], sv: ['strumpa'], de: ['Strumpf'], nl: ['kous'], fr: ['chausses'] },
  breeches: { da: ['knæbukser'], sv: ['knäbyxor'], de: ['Kniehose'], nl: ['kniebroek'], fr: ['culotte'] },
  glove: { da: ['handske'], sv: ['handske'], de: ['Handschuh'], nl: ['handschoen'], fr: ['gant'] },
  belt: { da: ['bælte'], sv: ['bälte'], de: ['Gürtel'], nl: ['riem', 'gordel'], fr: ['ceinture'] },
  girdle: { da: ['bælte'], sv: ['gördel'], de: ['Gürtel'], nl: ['gordel'], fr: ['ceinture'] },
  purse: { da: ['pung'], sv: ['pung', 'börs'], de: ['Beutel', 'Börse'], nl: ['beurs'], fr: ['bourse', 'aumônière'] },
  pouch: { da: ['pung'], sv: ['pung'], de: ['Beutel', 'Tasche'], nl: ['buidel'], fr: ['bourse'] },
  bag: { da: ['taske'], sv: ['väska'], de: ['Tasche'], nl: ['tas'], fr: ['sac'] },
  apron: { da: ['forklæde'], sv: ['förkläde'], de: ['Schürze'], nl: ['schort'], fr: ['tablier'] },
  textile: { da: ['tekstil'], sv: ['textil'], de: ['Textil'], nl: ['textiel'], fr: ['textile', 'tissu'] },
  // ── Jewellery and fittings ──
  brooch: { da: ['broche', 'fibula'], sv: ['brosch', 'spänne', 'fibula'], de: ['Fibel', 'Brosche'], nl: ['fibula', 'broche'], fr: ['fibule', 'broche'] },
  buckle: { da: ['spænde'], sv: ['spänne', 'sölja'], de: ['Schnalle'], nl: ['gesp'], fr: ['boucle'] },
  button: { da: ['knap'], sv: ['knapp'], de: ['Knopf'], nl: ['knoop'], fr: ['bouton'] },
  ring: { da: ['ring'], sv: ['ring'], de: ['Ring'], nl: ['ring'], fr: ['bague', 'anneau'] },
  necklace: { da: ['halskæde'], sv: ['halsband'], de: ['Halskette'], nl: ['halsketting'], fr: ['collier'] },
  bead: { da: ['perle'], sv: ['pärla'], de: ['Perle'], nl: ['kraal'], fr: ['perle'] },
  pendant: { da: ['vedhæng'], sv: ['hänge'], de: ['Anhänger'], nl: ['hanger'], fr: ['pendentif'] },
  amulet: { da: ['amulet'], sv: ['amulett'], de: ['Amulett'], nl: ['amulet'], fr: ['amulette'] },
  // ── Camp and domestic ──
  bowl: { da: ['skål'], sv: ['skål'], de: ['Schale', 'Schüssel'], nl: ['kom', 'schaal'], fr: ['bol', 'écuelle'] },
  cup: { da: ['kop', 'bæger'], sv: ['kopp', 'bägare'], de: ['Becher'], nl: ['beker'], fr: ['gobelet', 'coupe'] },
  jug: { da: ['kande'], sv: ['kanna'], de: ['Krug', 'Kanne'], nl: ['kan'], fr: ['cruche', 'pichet'] },
  pot: { da: ['gryde', 'potte'], sv: ['gryta', 'kruka'], de: ['Topf'], nl: ['pot'], fr: ['pot', 'marmite'] },
  spoon: { da: ['ske'], sv: ['sked'], de: ['Löffel'], nl: ['lepel'], fr: ['cuillère'] },
  comb: { da: ['kam'], sv: ['kam'], de: ['Kamm'], nl: ['kam'], fr: ['peigne'] },
  key: { da: ['nøgle'], sv: ['nyckel'], de: ['Schlüssel'], nl: ['sleutel'], fr: ['clé', 'clef'] },
  chest: { da: ['kiste'], sv: ['kista'], de: ['Truhe'], nl: ['kist'], fr: ['coffre'] },
  lamp: { da: ['lampe'], sv: ['lampa'], de: ['Lampe'], nl: ['lamp'], fr: ['lampe'] },
  coin: { da: ['mønt'], sv: ['mynt'], de: ['Münze'], nl: ['munt'], fr: ['monnaie'] },
  // ── People and pictures ──
  soldier: { da: ['soldat'], sv: ['soldat'], de: ['Soldat'], nl: ['soldaat'], fr: ['soldat'] },
  knight: { da: ['ridder'], sv: ['riddare'], de: ['Ritter'], nl: ['ridder'], fr: ['chevalier'] },
  rider: { da: ['rytter'], sv: ['ryttare'], de: ['Reiter'], nl: ['ruiter'], fr: ['cavalier'] },
  officer: { da: ['officer'], sv: ['officer'], de: ['Offizier'], nl: ['officier'], fr: ['officier'] },
  king: { da: ['konge'], sv: ['kung'], de: ['König'], nl: ['koning'], fr: ['roi'] },
  queen: { da: ['dronning'], sv: ['drottning'], de: ['Königin'], nl: ['koningin'], fr: ['reine'] },
  peasant: { da: ['bonde'], sv: ['bonde'], de: ['Bauer'], nl: ['boer'], fr: ['paysan'] },
  portrait: { da: ['portræt'], sv: ['porträtt'], de: ['Porträt', 'Bildnis'], nl: ['portret'], fr: ['portrait'] },
  battle: { da: ['slag'], sv: ['slag'], de: ['Schlacht'], nl: ['slag'], fr: ['bataille'] },
  ship: { da: ['skib'], sv: ['skepp'], de: ['Schiff'], nl: ['schip'], fr: ['navire'] },
  viking: { da: ['viking', 'vikingetid'], sv: ['viking', 'vikingatid'], de: ['Wikinger'], nl: ['viking'], fr: ['viking'] },
  medieval: { da: ['middelalder'], sv: ['medeltid'], de: ['Mittelalter'], nl: ['middeleeuws'], fr: ['médiéval'] },
  roman: { da: ['romersk'], sv: ['romersk'], de: ['römisch'], nl: ['romeins'], fr: ['romain'] },
};

const BY_TERM = new Map(Object.entries(GLOSSARY).map(([en, t]) => [normalizeTerm(en), t]));

/** Small words in the catalogue languages, dropped like English stop words. */
const FOREIGN_STOP_WORDS = new Set([
  'och', 'med', 'av', 'på', 'og', 'af', 'til', 'und', 'mit', 'von', 'der', 'die', 'das',
  'het', 'van', 'een', 'le', 'la', 'les', 'du', 'des', 'et', 'aux',
]);

function words(text: string): string[] {
  // Unicode-aware split: "sværd" typed in Danish must survive intact.
  return text
    .replace(/(^|\s)-\S+/g, ' ')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !STOP_WORDS.has(w) && !FOREIGN_STOP_WORDS.has(w));
}

/**
 * The query as groups of alternatives: every group must match, any word in a
 * group may. `"sword of the viking"` → `[["sword", "svärd"], ["viking", "vikingatid"]]`
 * for Swedish. Stop words and excluded words (`-word`) are dropped: as
 * required words, "of" or "the" cut K-samsök results from 552 to 3.
 */
export function translatedTermGroups(text: string, lang: Lang): string[][] {
  return words(text).map((word) => {
    const t = BY_TERM.get(normalizeTerm(word));
    return [...new Set([word, ...(t?.[lang] ?? [])])];
  });
}

const LANGUAGE_NAMES: Record<Lang, string> = {
  da: 'Danish', sv: 'Swedish', de: 'German', nl: 'Dutch', fr: 'French',
};

/**
 * A line for the results saying what was searched in another language, so a
 * thin result from an untranslated word ("sallet" on K-samsök) is explained:
 * "Searched in Swedish: sword → svärd. Not translated: sallet."
 */
export function translationNote(text: string, langs: Lang[], reportMissing = true): string | null {
  const translated: string[] = [];
  const missing: string[] = [];
  for (const word of new Set(words(text))) {
    const t = BY_TERM.get(normalizeTerm(word));
    const alts = [...new Set(langs.flatMap((l) => t?.[l] ?? []))].filter((a) => a.toLowerCase() !== word);
    if (alts.length > 0) translated.push(`${word} → ${alts.join(', ')}`);
    // Words the catalogue language spells the same ("morion") count as covered.
    else if (reportMissing && !langs.some((l) => t?.[l]?.length)) missing.push(word);
  }
  if (translated.length === 0 && missing.length === 0) return null;
  const parts = [];
  if (translated.length > 0) {
    parts.push(`Searched in ${langs.map((l) => LANGUAGE_NAMES[l]).join('/')}: ${translated.join('; ')}.`);
  }
  if (missing.length > 0) parts.push(`Not translated: ${missing.join(', ')}.`);
  return parts.join(' ');
}

/**
 * The query for a multilingual full-text index (Europeana): each glossary
 * word becomes `(word OR Wort OR woord OR mot)`. Quoted phrases, exclusions
 * and words not in the glossary are left exactly as typed.
 */
export function multilingualQuery(text: string, langs: Lang[]): string {
  return text
    .split(/("[^"]*")/)
    .map((part) =>
      part.startsWith('"')
        ? part
        : part.replace(/(^|[\s(])([\p{L}]+)(?=$|[\s)])/gu, (match, pre: string, word: string) => {
            const t = BY_TERM.get(normalizeTerm(word.toLowerCase()));
            if (!t) return match;
            const alts = [...new Set(langs.flatMap((l) => t[l] ?? []))].filter(
              (a) => a.toLowerCase() !== word.toLowerCase()
            );
            if (alts.length === 0) return match;
            const quoted = alts.map((a) => (/\s/.test(a) ? `"${a}"` : a));
            return `${pre}(${[word, ...quoted].join(' OR ')})`;
          })
    )
    .join('');
}

const ENGLISH = new Map<string, string>();
for (const [en, t] of Object.entries(GLOSSARY)) {
  for (const w of [...(t.da ?? []), ...(t.sv ?? [])]) if (!ENGLISH.has(w)) ENGLISH.set(w, en);
}
// Words that are also common non-object words in Danish or Swedish.
for (const w of ['slag', 'pil', 'ring', 'bonde', 'kam', 'ske', 'kop', 'hue', 'trøje']) ENGLISH.delete(w);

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
