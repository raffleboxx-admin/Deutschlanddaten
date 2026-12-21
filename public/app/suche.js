// Suche, die Fragen versteht: erkennt in der Eingabe ein Thema der Ortsauskunft („Schulen“, „Bodenrichtwert“, „Wie laut ist es“)
// und trennt es vom Ort („in Leipzig“, „Marienplatz 1 München“). Reine Funktionen ohne Seitenzugriff, damit sie auch in
// /api/v1/suche und in den Tests laufen. Die Regeln stehen hier; ein Sprachmodell kommt nur in /api/v1/suche dazu, wenn die
// Regeln nichts finden und die Betreiber es eingerichtet haben.

// Thema: Kennung, Anzeige, Wortstämme (klein, ohne Umlaute; erkannt am Wortanfang), Ziel in der Ortsauskunft
// (Reiter ort oder bau, Element, dessen Abschnitt aufgeklappt und angesteuert wird), Beispielfrage.
export const THEMEN = [
  { id: 'schulen', name: 'Schulen', worte: ['schul', 'grundschul', 'gymnas', 'klasse', 'lehrer', 'lehrkraft', 'lehrkraefte', 'schueler', 'realschul', 'gesamtschul', 'oberschul', 'foerderschul', 'abitur', 'schulabschluss', 'klassengroesse'], ziel: ['ort', 'schb'], beispiel: 'Schulen in Leipzig' },
  { id: 'bodenrichtwert', name: 'Bodenrichtwert', worte: ['bodenrichtwert', 'bodenwert', 'grundstueckspreis', 'grundstueckswert', 'quadratmeterpreis', 'brw'], ziel: ['ort', 'lbb'], beispiel: 'Bodenrichtwert Mainz' },
  { id: 'laerm', name: 'Lärm', worte: ['laerm', 'laut', 'ruhig', 'verkehrslaerm', 'bahnlaerm', 'strassenlaerm', 'fluglaerm'], ziel: ['ort', 'lbb'], beispiel: 'Wie laut ist es in der Kastanienallee Berlin?' },
  { id: 'internet', name: 'Internet und Mobilfunk', worte: ['internet', 'glasfaser', 'breitband', 'gigabit', 'mobilfunk', 'handynetz', '5g', 'lte', 'netzabdeckung'], ziel: ['ort', 'lbb'], beispiel: 'Glasfaser in Erfurt' },
  { id: 'gemeinde', name: 'Gemeinde', worte: ['gemeinde', 'einwohnerzahl', 'grundsteuer', 'gewerbesteuer', 'hebesatz'], ziel: ['ort', 'lbb'], beispiel: 'Hebesatz Gewerbesteuer Köln' },
  { id: 'gebaeude', name: 'Gebäude und Heizung', worte: ['gebaeude', 'heiz', 'heizungsart', 'heizungen', 'baujahr', 'fernwaerme', 'gasheizung', 'oelheizung', 'waermepumpe', 'altbau'], ziel: ['ort', 'gbb'], beispiel: 'Wie heizen die Häuser in Freiburg?' },
  { id: 'kennzahlen', name: 'Zahlen zu Gemeinde und Kreis', worte: ['kennzahl', 'einkommen', 'arbeitslos', 'arbeitslosigkeit', 'arbeitslosenquote', 'bevoelkerung', 'kaufkraft', 'statistik', 'insolvenz', 'zuzug', 'wegzug'], ziel: ['ort', 'kzf'], beispiel: 'Arbeitslosigkeit in Gelsenkirchen' },
  { id: 'miete', name: 'Miete und Leerstand', worte: ['miet', 'mietpreis', 'leerstand', 'wohnung', 'wohnen', 'wohngeld', 'mietenstufe'], ziel: ['ort', 's-git'], beispiel: 'Miete in Hamburg-Altona' },
  { id: 'wetter', name: 'Wetter, Warnungen, Regen', worte: ['wetter', 'warnung', 'unwetter', 'regen', 'gewitter', 'sturm', 'radar'], ziel: ['ort', 's-wet'], beispiel: 'Wetterwarnung Dresden' },
  { id: 'hochwasser', name: 'Hochwasser und Starkregen', worte: ['hochwasser', 'ueberschwemm', 'starkregen', 'pegel', 'ueberflut'], ziel: ['ort', 's-hw'], beispiel: 'Hochwasser Passau' },
  { id: 'luft', name: 'Luft, Pollen, UV', worte: ['luft', 'luftqualitaet', 'feinstaub', 'stickoxid', 'pollen', 'pollenflug', 'heuschnupfen', 'uv', 'uv-index', 'sonnenbrand'], ziel: ['ort', 's-luft'], beispiel: 'Pollenflug in Stuttgart' },
  { id: 'unfaelle', name: 'Unfälle', worte: ['unfall', 'unfaelle', 'schulweg', 'gefaehrlich', 'verkehrssicherheit'], ziel: ['ort', 's-unf'], beispiel: 'Unfälle am Alexanderplatz' },
  { id: 'nahverkehr', name: 'Haltestellen und Nahverkehr', worte: ['haltestelle', 'bus', 'busse', 'bahn', 'tram', 'nahverkehr', 'oepnv', 'abfahrt', 'anbindung', 'angebunden', 's-bahn', 'u-bahn'], ziel: ['ort', 's-hs'], beispiel: 'Wie gut ist Bergedorf angebunden?' },
  { id: 'nahversorgung', name: 'In der Nähe', worte: ['supermarkt', 'supermaerkte', 'einkauf', 'apotheke', 'arzt', 'aerzte', 'kita', 'kindergarten', 'krankenhaus', 'krankenhaeuser', 'hausarzt', 'spielplatz', 'spielplaetze', 'schwimmbad', 'schwimmbaeder', 'freibad', 'hallenbad', 'schwimmen'], ziel: ['ort', 's-um'], beispiel: 'Kita in der Nähe Potsdam' },
  { id: 'auftraege', name: 'Ausschreibungen und Aufträge', worte: ['ausschreibung', 'auftrag', 'auftraege', 'vergabe', 'tiefbau', 'hochbau', 'zuschlag', 'zuschlaege', 'submission'], ziel: ['bau', 'baub'], beispiel: 'Ausschreibungen Tiefbau Hannover' },
  { id: 'bauwetter', name: 'Bauwetter', worte: ['bauwetter', 'frost', 'betonier'], ziel: ['bau', 'baub'], beispiel: 'Bauwetter Rostock' },
  { id: 'baugrund', name: 'Baugrund, Grundwasser, Altlasten', worte: ['baugrund', 'boden', 'grundwasser', 'altlast', 'bohrung', 'geologie', 'erdwaerme', 'radon', 'erdfall', 'erdfaelle'], ziel: ['bau', 'baub'], beispiel: 'Grundwasser Hamburg-Wilhelmsburg' },
  { id: 'planung', name: 'Bebauungsplan, Flurstück, Denkmal', worte: ['bebauungsplan', 'bebauungsplaene', 'b-plan', 'bplan', 'flurstueck', 'denkmal', 'denkmaeler', 'denkmalschutz', 'bauen', 'baurecht', 'satzung'], ziel: ['bau', 'baub'], beispiel: 'Bebauungsplan Frankfurt Sachsenhausen' },
  { id: 'solarflaeche', name: 'Freiflächen-Solar: Eignung der Fläche', worte: ['solarpark', 'freiflaech', 'freiflaechen-pv', 'freiflaechenanlage', 'freiflaechenphotovoltaik', 'agri-pv', 'agripv', 'pv-park', 'pv-freiflaech', 'pv-freiflaechenanlage', 'solarfeld', 'umspannwerk', 'flaechenkulisse', 'eeg-flaeche'], ziel: ['ort', 'solf'], beispiel: 'Solarpark bei Jüterbog' },
  { id: 'wohnbau', name: 'Wohnbau: Vorprüfung der Fläche', worte: ['wohnbau', 'bauland', 'baugrundstück', 'baugrundstueck', 'flächennutzungsplan', 'flaechennutzungsplan', 'fnp', 'wohngebiet', 'neubaugebiet', 'baulücke', 'bauluecke', 'darf man bauen', 'wohnungsbau', 'projektentwick'], ziel: ['ort', 'wbf'], beispiel: 'Wohnbau Flächennutzungsplan Rieseby' },
  { id: 'rechenzentrum', name: 'Rechenzentrum: Vorprüfung des Standorts', worte: ['rechenzentrum', 'rechenzentren', 'datacenter', 'datenzentrum', 'datenzentren', 'serverfarm', 'serverstandort', 'hyperscaler', 'colocation'], ziel: ['ort', 'rzf'], beispiel: 'Rechenzentrum bei Frankfurt Griesheim' },
  { id: 'fahrraddiebstahl', name: 'Fahrraddiebstahl', worte: ['fahrraddiebstahl', 'fahrraddiebst', 'raddiebstahl', 'fahrradklau', 'geklaut', 'gestohlen', 'fahrraddieb'], ziel: ['ort', 'frf'], beispiel: 'Fahrraddiebstahl Berlin Kreuzberg' },
  { id: 'aufzuege', name: 'Aufzüge am Bahnhof', worte: ['aufzug', 'aufzuege', 'fahrstuhl', 'rolltreppe', 'barrierefrei', 'stufenfrei', 'rollstuhl', 'kinderwagen'], ziel: ['ort', 'azf'], beispiel: 'Aufzug Hamburg Hauptbahnhof' },
  { id: 'luftbild', name: 'Luftbild, früher und heute', worte: ['luftbild', 'satellit', 'orthophoto', 'luftaufnahme', 'zeitreise', 'von oben', 'vogelperspektive'], ziel: ['ort', 'lbf'], beispiel: 'Luftbild Dortmund Innenstadt' },
  { id: 'abgeordnete', name: 'Wer vertritt mich im Bundestag und Landtag', worte: ['abgeordnet', 'wahlkreis', 'bundestag', 'landtag', 'mdb', 'mdl', 'volksvertret', 'direktmandat', 'politiker', 'abgeordnetenhaus', 'bürgerschaft'], ziel: ['ort', 'abgf'], beispiel: 'Abgeordnete Wahlkreis Leipzig' },
  { id: 'fahrzeiten', name: 'Fahrzeit zu Arzt, Notaufnahme, Schule', worte: ['fahrzeit', 'erreichbar', 'erreichbarkeit', 'notaufnahme', 'notfallambulanz', 'luftrettung', 'rettungshubschrauber'], ziel: ['ort', 'fzf'], beispiel: 'Fahrzeit zur Notaufnahme in Prenzlau' },
  { id: 'angebote', name: 'Freie Flächen, Leerstand, Versteigerungen', worte: ['zwangsversteiger', 'versteigerung', 'gewerbeflaech', 'gewerbegrundstueck', 'ladenlokal', 'ladenflaech', 'gewerbeimmobil', 'insolvenzimmobil', 'immobilienangebot', 'bundesimmobil', 'baugrundstueck', 'bauplatz', 'bauplaetze', 'grundstueck kaufen'], ziel: ['ort', 'angf'], beispiel: 'Gewerbeflächen in Grevenbroich' },
  { id: 'baustellen', name: 'Baustellen und Sperrungen', worte: ['baustelle', 'sperrung', 'umleitung', 'stau'], ziel: ['ort', 's-bst'], beispiel: 'Baustellen in München' },
];

// Nach dem Wortstamm sind nur Beugungsendungen erlaubt; so wird „Bahnhofstraße“ nicht zu „Bahn“ und „Lautertal“ nicht zu „laut“
const ENDUNG = /^(|e|en|n|s|es|er|ern|ung|ungen|ium|ien|in|innen|ig|ige|igen|iger|t|te|ten|st|e?n?s)$/;
// Wortstämme ab fünf Buchstaben gelten auch am Ende eines zusammengesetzten Worts („Wetterwarnung“, „Grundschule“)
const vorn = (k, s) => k.startsWith(s) && ENDUNG.test(k.slice(s.length));
const hinten = (k, s) => s.length >= 5 && [...Array(4).keys()].some((n) => { const e = k.length - n; return e > s.length && k.slice(e - s.length, e) === s && ENDUNG.test(k.slice(e)); });
const themaZu = (k) => { const t = THEMEN.find((x) => x.worte.some((s) => vorn(k, s))); if (t) return [t, false]; const h = THEMEN.find((x) => x.worte.some((s) => hinten(k, s))); return h ? [h, true] : [null, false]; };

// Wörter, die in Fragen nur verbinden; sie gehören weder zum Thema noch zum Ort
const FUELL = new Set(['standort', 'fahrrad', 'fahrraeder', 'fahrräder', 'mein', 'wird', 'werden', 'oft', 'häufig', 'haeufig', 'wer', 'wen', 'vertritt', 'mich', 'uns', 'unser', 'unsere', 'in', 'im', 'am', 'an', 'auf', 'bei', 'beim', 'der', 'die', 'das', 'den', 'dem', 'des', 'wie', 'was', 'wo', 'welche', 'welcher', 'welches', 'gibt', 'es', 'ist', 'sind', 'hat', 'haben', 'viele', 'viel', 'gut', 'hoch', 'meiner', 'meinem', 'mein', 'meine', 'nähe', 'naehe', 'umgebung', 'für', 'fuer', 'von', 'zu', 'zum', 'zur', 'und', 'oder', 'mit', 'ein', 'eine', 'einer', 'kann', 'ich', 'man', 'wird', 'aktuell', 'jetzt', 'heute', 'hier', 'dort', 'gerade', 'haeuser', 'pro', 'je', 'durchschnittlich', 'wieviele', 'wieviel', 'gibts', 'sagt', 'zeige', 'zeig', 'mir', 'bitte', 'liegt', 'gilt', 'darf']);

export const klein = (s) => String(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');

// Zerlegt eine Eingabe in Thema und Ortstext. Liefert { thema, ort, woerter } (thema null, wenn keines erkannt).
export function verstehen(text) {
  const teile = String(text || '').replace(/[?!.;:„“"]/g, ' ').split(/\s+/).filter(Boolean);
  let thema = null, zusammengesetzt = false; const rest = [];
  // „Wie weit / wie lange … zum Hausarzt“: Frage nach der Fahrzeit, auch wenn danach ein Ziel wie Hausarzt oder Apotheke folgt
  const fz = /\bwie\s+(weit|lange)\b|\bfahrzeit/i.test(String(text || '')) ? THEMEN.find((t) => t.id === 'fahrzeiten') : null;
  if (fz) thema = fz;
  // „Wer vertritt mich …“: Frage nach den Abgeordneten
  if (!thema && /\bwer\s+vertritt\b/i.test(String(text || ''))) thema = THEMEN.find((t) => t.id === 'abgeordnete');
  for (const w of teile) {
    const k = klein(w).replace(/[,()]/g, '');
    if (fz && /^(weit|lange|dauert|brauche|braucht|fahre|faehrt|fahrt|auto|pkw|minuten)$/.test(k)) continue;
    const [t, z] = !/\d/.test(k.replace(/^5g$/, '')) && k.length >= 2 ? themaZu(k) : [null, false];
    if (t) { if (!thema) { thema = t; zusammengesetzt = z; } continue; }
    if (FUELL.has(k) && (thema || rest.length === 0 || /^(in|im|am|an|bei|beim|auf)$/.test(k))) continue;
    rest.push(w.replace(/^[,]+|[,]+$/g, ''));
  }
  // Füllwörter am Rand des Ortes entfernen („Kita in der Nähe Potsdam“ → „Potsdam“)
  while (rest.length && FUELL.has(klein(rest[0]))) rest.shift();
  while (rest.length && FUELL.has(klein(rest[rest.length - 1]))) rest.pop();
  // zusammengesetzt: das Thema steckt in einem längeren Wort („Lindenschule“); dann kann die ganze Eingabe auch ein Name sein
  return { thema, ort: rest.join(' ').trim(), woerter: teile.length, zusammengesetzt };
}

// Themen, deren Name oder Wortstamm mit dem Getippten beginnt (für Vorschläge während des Tippens)
export function themenZu(text, n = 3) {
  const k = klein(String(text || '').trim());
  if (k.length < 2 || /\s/.test(k)) return [];
  return THEMEN.filter((t) => klein(t.name).startsWith(k) || t.worte.some((s) => s.startsWith(k) && s.length > 2)).slice(0, n);
}

export const BEISPIELE = THEMEN.map((t) => t.beispiel);
