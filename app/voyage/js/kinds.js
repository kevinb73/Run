// Tri des lieux célèbres : on part de tout ce qui est connu et on n'écarte que ce qui ne se visite clairement pas.
// Un type jamais vu est donc proposé, au lieu de disparaître. Les intitulés sont ceux de Wikidata, en anglais.

const w = (s) => new RegExp(`(?<![a-z])(?:${s})(?![a-z])`, 'i');

// Détruit ou disparu : rien d'autre ne le rattrape.
const GONE = w('destroyed .*|demolished .*|former settlement|ancient city|former (?:building|entity|capital)|proposed .*|fictional .*|historical country|lost .*|ruined city');

// Ce que le type désigne sans ambiguïté, du plus précis au plus vague.
const IS = [
  ['ruins', w('ancient .*temple|(?:greek|roman|egyptian) temple|roman (?:theatre|amphitheatre|forum|baths|circus|road)')],
  ['museum', w('museums?|musée|art gallery|national gallery|glyptotheque')],
  ['zoo', w('public aquarium|aquarium|oceanarium')],
  ['fun', w('amusement park|theme park|water park')],
  ['church', w('cathedral|basilica|church|chapel|abbey|monastery|priory|convent|temple|wat|mosque|synagogue|shrine|pagoda|stupa|madrasa|gurdwara|baptistery|oratory|jinja|jingū|taisha|charterhouse|place of worship')],
  ['castle', w('palace|palazzo|castle|château|fortress|fort|citadel|alcazar|villa|hôtel particulier|manor house|country house|stately home')],
  ['ruins', w('archaeological site|ancient (?:roman|greek|egyptian) .*|amphitheat(?:re|er)|necropolis|pyramid|catacombs?|mausoleum|tomb|hippodrome')],
  ['market', w('bazaar|marketplace|market hall|market|souq|souk|covered passage')],
  ['bridge', w('.*bridge|viaduct')],
  ['park', w('.*park|.*gardens?|arboretum|zoo|zoological garden|bamboo grove')],
  ['beach', w('beach')],
  ['viewpoint', w('observation (?:tower|deck|wheel)|ferris wheel|scenic viewpoint|belvedere')],
  ['square', w('.*square|plaza|piazza|road junction|pedestrian crossing')],
  ['culture', w('opera house|opera|theat(?:re|er)(?: building)?|concert hall|cabaret|performing arts (?:cent(?:re|er)|building)|cultural cent(?:re|er)|arts cent(?:re|er)')],
  ['monument', w('monument|memorial|fountain|statue|colossal statue|triumphal arch|city gate|gate|obelisk|column|victory column|lighthouse|clock tower|bell tower|tower|city walls?|defensive wall|aqueduct|cemetery|parliament building|town hall|city hall')],
];

// Se visite rarement : bureaux, transports, enseignement, sport… et tout ce qui n'est pas un lieu.
const NOT = w(['.*organi[sz]ation', '.*company', '.*business', 'enterprise', 'conglomerate', 'brand', 'trademark', 'fashion .*', '.*manufacturer', '.*publisher', 'publishing .*', '.*bank', '.*exchange', 'stock .*', 'agency', '.*agency', 'fund', 'foundation', 'association', 'society', 'learned society', '.*academy', 'academy of .*', 'institut.*', '.*institut(?:e|ion)', 'think tank', 'political party', '.*party', 'trade union', '.*team', '.*club', 'orchestra', '.*orchestra', '.*ensemble of musicians', 'newspaper', 'magazine', '.*broadcaster', '.*station', '.*network', 'record label', 'studio', '.*studio',
  '.*universit(?:y|ies)', '.*college', '.*school', '.*school building', '.*faculty', 'campus', 'seminary', 'conservator(?:y|ium)', '.*hospital', 'clinic', 'laboratory', 'research .*', 'observatory code',
  '.*airport', 'aerodrome', 'heliport', '.*railway.*', '.*metro.*', '.*line', 'rapid transit', '.*tunnel', 'road', 'motorway', 'highway', 'ring road', '.*port', 'dock', 'shipyard', 'power .*',
  '.*stadium', '.*arena', '.*venue', 'velodrome', 'racecourse', '.*track', '.*circuit', 'sports .*', '.*sports? .*', '.*swimming .*', '.*court', '.*ground', '.*pitch', 'ice rink',
  '.*ministry', 'ministry of .*', '.*government.*', '.*embassy', 'diplomatic .*', 'consulate', 'police .*', 'military .*', 'barracks', 'headquarters', '.*parliament', '.*legislature', '.*council', '.*office', 'supreme court', '.*court of .*', 'intelligence .*', 'archive', '.*archives', 'patriarchate', '.*diocese', 'episcopal see', 'religious .*', 'christian denomination', '.*order',
  '.*battle', 'siege', '.*war', '.*attack', '.*bombing', '.*massacre', '.*murder.*', 'assassination', '.*shooting', '.*riot', '.*protest', '.*revolution', 'coup .*', 'attempted .*', '.*treaty', '.*conference', 'summit', '.*games?.*', '.*olympi.*', '.*event.*', '.*edition', '.*festival', '.*exhibition', "world's fair", '.*competition', '.*tournament', '.*championship', '.*contest', '.*award', 'fire', '.*fire', 'disaster', '.*accident', '.*crash', 'flight', 'earthquake', 'flood', 'conquest', 'sack', 'pogrom', '.*movement', 'arson', 'hostage taking', 'occurrence', 'trial', 'execution', 'conflagration', 'strike', 'demonstration', 'uprising', 'rebellion', 'epidemic', 'crime',
  'human', 'dog', 'painting', '.*painting', 'photograph', 'manuscript', 'book', 'film', 'song', 'musical .*', 'literary .*', 'theatrical .*', 'school of .*', 'art movement', 'language', 'ship', '.*ship', 'collection', 'artefact', 'archaeological artifact',
  '.*cit(?:y|ies)', 'city .*', 'metropolis', '.*capital', '.*commune.*', '.*municipalit.*', '.*town', '.*village', '.*settlement', 'county', '.*county', 'province', '.*province', '.*region', 'region of .*', '.*prefecture', '.*borough.*', '.*ward.*', '.*arrondissement.*', '.*district', 'district .*', '.*governorate', '.*state', 'state .*', 'country', 'sovereign .*', 'empire', 'kingdom', '.*administrative.*', '.*territor.*', '.*metropolitan area', 'area of .*', 'locality', '.*locality', 'suburb', '.*suburb', 'census.*', 'enclave', 'exclave', 'parish', 'civil parish', 'postal .*',
  'comune', 'freguesia', 'regional unit', 'districts of .*', 'eyalet', 'landtag', 'autonomous community', 'urban area', 'shiyakha', 'cadastral.*', '.*senate', '(?:upper|lower|legislative) house', 'house of .*', 'chamber of .*', 'assembly', 'committee', 'certain aspects .*', 'suicide', 'army', 'statute', 'slogan', 'oration', '.*prelature', 'dicastery', 'title of .*', 'tradition', 'legend', '.*fair', '.*carnival', '.*collision', '.*death', '.*crush', '.*failure', 'rally', 'multi-purpose hall', '.*cricket .*', 'convention cent(?:re|er)', 'courthouse', 'educational .*', 'grande? (?:école|établissement)', 'diamond', 'music genre', '.*library', 'subject of international law', '.*devotion', 'new testament .*', 'katakiuchi', 'exhibit', 'fresco', 'painted ceiling', 'cycle of frescoes', 'ceremonial chair', 'spring', 'channel', 'lake', 'lagoon', 'peninsula', 'atomic pile', '.*broadcasting .*', 'building component', 'bluebell wood', 'caldera',
  'river', '.*river', 'stream', 'watercourse', 'tributary', 'strait', 'bay', 'gulf', 'harbou?r', 'creek', 'reservoir', 'dam', 'weather station', 'geographic location', 'meridian', '.*meridian', 'prime meridian', 'hotel', '.*hotel', 'restaurant', 'nightclub', 'brothel', 'apartment.*', 'condominium', 'housing .*', 'project', 'website', 'landfill', 'factory', 'mine', 'quarry', 'artificial island', 'inn'].join('|'));

const HOOD = w('neighbou?rhood.*|quarter|quarter of .*|area of london|chinatown|little italy|gay village|chōchō|hanamachi|entertainment district|historic district|old town|medina|suburb|shopping district|city cent(?:re|er)|bairro|mahalle|municipal part.*|island|river island');
const ADMIN = w('.*borough.*|commune.*|.*arrondissement.*|.*municipalit.*|big city|city|metropolis|town|.*ward of japan|metropolitan borough|ward|district of .*');
const TALL = w('skyscraper|office building|tower block|high-rise.*|building complex|mixed-use development|shopping (?:cent(?:re|er)|mall)|department store|hotel|union station|commercial building|.*luxury hotel');
const STREET = w('.*street|avenue|boulevard|thoroughfare|promenade|esplanade');
const ART = w('sculpture|.*statue|bust|colossal statue|relief');
const PEAK = w('mountain|hill|inselberg|mount|volcano');

/**
 * Catégorie d'un lieu célèbre, ou null s'il ne se visite pas (« art » : une œuvre, à ignorer si elle est dans un musée déjà proposé).
 * `labels` : intitulés de ses types ; `links` : nombre de langues ; `guide` : a sa page dans le guide Wikivoyage.
 */
export function kindOf(labels, links, guide = false) {
  const any = (re) => labels.some((l) => re.test(l));
  if (any(GONE) && !guide) return null; // le mur de Berlin a disparu, mais on vient toujours le voir
  const own = labels.filter((l) => !/museum of the italian|library network|church music|temple mount|(?:arch)?diocese|(?:stock|financial|regulated|securities|security|bond|futures) market|.*exchange|.*archives?|market town|garden (?:city|suburb)|city of|square kilomet|office park|business park|science park|industrial park|car park|water tower/i.test(l));
  if (any(ART) && !own.some((l) => /museum|monument|memorial/i.test(l))) return links >= 25 ? 'art' : null;
  for (const [cat, re] of IS) if (own.some((l) => re.test(l) && !(cat !== 'museum' && /school|university|college|station|stadium|company|denomination|organi[sz]ation|district|tower block|residential/i.test(l)))) return cat;
  if (any(HOOD) && !any(ADMIN)) return guide || links >= 40 ? 'hood' : null;
  if (any(/campus|university/i)) return null;
  if (any(TALL)) return links >= 48 ? 'monument' : null;
  if (any(STREET)) return links >= (guide || any(/shopping street|pedestrian/i) ? 35 : 52) ? 'avenue' : null;
  if (any(PEAK)) return links >= 25 ? 'mount' : null;
  if (any(NOT)) return null;
  return links >= 25 ? 'attraction' : null; // type inattendu mais lieu connu : on le propose
}
