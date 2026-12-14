// GET /api/status  ->  Stand jeder Datendatei: Zeitraum der Daten, Tag des letzten Abrufs, erwarteter Takt und ob der Abruf überfällig ist
import { json, asset } from '../../lib/core.js';

// takt_tage: wie oft der Abruf läuft (.github/workflows/daten.yml); null = wird nicht automatisch erneuert, weil die Quelle selten erscheint
export const DATENSAETZE = [
  { id: 'vergabe', name: 'Öffentliche Bau- und Planungsaufträge', datei: '/data/vergabe.json', takt_tage: 0.5, quelle: 'vergabe' },
  { id: 'arbeitsstellen', name: 'Arbeitsstellen auf Autobahnen', datei: '/data/arbeitsstellen.json', takt_tage: 0.5, quelle: 'arbeitsstellen' },
  { id: 'sperrungen_sn', name: 'Sperrungen in Sachsen', datei: '/data/sperrungen_sn.json', takt_tage: 0.5, quelle: 'baustellen' },
  { id: 'baustellen_sh', name: 'Baustellen in Schleswig-Holstein', datei: '/data/baustellen_sh.json', takt_tage: 0.5, quelle: 'baustellen' },
  { id: 'baustellen_muc', name: 'Baustellen in München', datei: '/data/baustellen_muc.json', takt_tage: 0.5, quelle: 'baustellen' },
  { id: 'baustellen_in', name: 'Baustellen in Ingolstadt', datei: '/data/baustellen_in.json', takt_tage: 0.5, quelle: 'baustellen' },
  { id: 'energieanlagen', name: 'Energieanlagen ab 100 kW', datei: '/data/energie/meta.json', takt_tage: 7, quelle: 'energieanlagen' },
  { id: 'haltestellen', name: 'Haltestellen und Abfahrten', datei: '/data/haltestellen/meta.json', takt_tage: 7, quelle: 'haltestellen' },
  { id: 'bahnbau', name: 'Bahnstrecken im Bau', datei: '/data/bahnbau.json', takt_tage: 7, quelle: 'bahnbau' },
  { id: 'vorhaben', name: 'Vorhaben des Bundesverkehrswegeplans 2030', datei: '/data/vorhaben.json', takt_tage: 7, quelle: 'vorhaben' },
  { id: 'baugenehmigungen', name: 'Baugenehmigungen je Kreis', datei: '/data/baugenehmigungen.json', takt_tage: 7, quelle: 'baugenehmigungen' },
  { id: 'bahn', name: 'Bahnstrecken, Bahnübergänge und Brücken', datei: '/data/bahn/meta.json', takt_tage: 7, quelle: 'bahn' },
  { id: 'laden', name: 'Öffentliche Ladesäulen', datei: '/data/laden/meta.json', takt_tage: 7, quelle: 'ladesaeulen' },
  { id: 'schulen', name: 'Schulen je Kreis und Land', datei: '/data/schulen.json', takt_tage: 400, quelle: 'schulen' },
  { id: 'schulen-amtlich', name: 'Schulverzeichnisse Nordrhein-Westfalen und Berlin', datei: '/data/schulen_amtlich/meta.json', takt_tage: 200, quelle: 'schulverzeichnisse' },
  { id: 'wirtschaft', name: 'Arbeit und Wirtschaft je Kreis', datei: '/data/wirtschaft.json', takt_tage: 7, quelle: 'wirtschaft' },
  { id: 'baumarkt', name: 'Bauhauptgewerbe und Bauland je Kreis', datei: '/data/baumarkt.json', takt_tage: 7, quelle: 'baumarkt' },
  { id: 'baupreise', name: 'Baupreisindizes', datei: '/data/baupreise.json', takt_tage: 60, quelle: 'baupreise' },
  { id: 'baustoffpreise', name: 'Baustoffpreise (Erzeugerpreisindizes)', datei: '/data/baustoffpreise.json', takt_tage: 30, quelle: 'baustoffpreise' },
  { id: 'unfaelle', name: 'Unfälle mit Personenschaden', datei: '/data/unfaelle/meta.json', takt_tage: null, quelle: 'unfaelle' },
  { id: 'bohrungen_gbl', name: 'Bohrpunkte der BGR (sechs Länder)', datei: '/data/bohrungen/meta.json', takt_tage: 200, quelle: 'bohrungen' },
  { id: 'breitband', name: 'Breitbandatlas im 100-m-Gitter', datei: '/data/breitband/meta.json', takt_tage: 200, quelle: 'breitband' },
  { id: 'mobilfunk', name: 'Mobilfunk-Monitoring im 100-m-Gitter', datei: '/data/mobilfunk/meta.json', takt_tage: 120, quelle: 'mobilfunk' },
  { id: 'inkar', name: 'INKAR-Kennzahlen des BBSR je Kreis und Gemeinde', datei: '/data/inkar/meta.json', takt_tage: 400, quelle: 'inkar' },
  { id: 'gemeinden', name: 'Gemeinden: Grenzen und Kennzahlen', datei: '/data/gemeinden/meta.json', takt_tage: 400, quelle: 'gemeinden' },
  { id: 'gitter', name: 'Zensus 2022 im 1-km-Gitter', datei: '/data/gitter/meta.json', takt_tage: null, quelle: 'gitter' },
  { id: 'gebaeude100', name: 'Zensus 2022: Gebäude im 100-m-Gitter', datei: '/data/gebaeude100/meta.json', takt_tage: null, quelle: 'gebaeude100' },
  { id: 'gitter100', name: 'Zensus 2022 im 100-m-Gitter', datei: '/data/gitter100/meta.json', takt_tage: null, quelle: 'gitter100' },
  { id: 'umfeld', name: 'Einrichtungen im Umfeld (OpenStreetMap)', datei: '/data/umfeld/meta.json', takt_tage: 120, quelle: 'umfeld' },
  { id: 'zaehlstellen', name: 'Dauerzählstellen der BASt (Verkehrsstärken)', datei: '/data/zaehlstellen.json', takt_tage: 200, quelle: 'zaehlstellen' },
  { id: 'ueberflutung', name: 'Überflutungstiefen der Hochwassergefahrenkarten (20-m-Raster)', datei: '/data/ueberflutung/meta.json', takt_tage: 200, quelle: 'ueberflutungstiefen' },
  { id: 'kostra', name: 'Bemessungsregen KOSTRA-DWD-2020', datei: '/data/kostra/meta.json', takt_tage: null, quelle: 'bemessungsregen' },
  { id: 'anfahrt', name: 'Beschränkungen für Lkw (OpenStreetMap)', datei: '/data/anfahrt/meta.json', takt_tage: 240, quelle: 'anfahrt' },
  { id: 'grundstuecksmarkt-nrw', name: 'Grundstücksmarktdaten Nordrhein-Westfalen', datei: '/data/grundstuecksmarkt_nrw.json', takt_tage: 400, quelle: 'grundstuecksmarkt' },
  { id: 'dwd-stationen', name: 'Stationen des DWD (Rückfall für Wetter und Bauwetter)', datei: '/data/dwd_stationen.json', takt_tage: 7, quelle: 'bauwetter' },
  { id: 'fluglaerm', name: 'Lärmschutzbereiche BER und Münster/Osnabrück', datei: '/data/fluglaerm.json', takt_tage: 400, quelle: 'fluglaerm' },
  { id: 'emissionen', name: 'Schadstofffreisetzungen der Industriebetriebe (PRTR)', datei: '/data/emissionen.json', takt_tage: 400, quelle: 'emissionen' },
  { id: 'oevguete', name: 'ÖPNV-Güteklassen Baden-Württemberg', datei: '/data/oevguete/meta.json', takt_tage: 365, quelle: 'oevguete' },
  { id: 'sharing', name: 'Leihrad-Systeme (nextbike)', datei: '/data/sharing/systeme.json', takt_tage: 31, quelle: 'sharing' },
  { id: 'radzaehl', name: 'Fahrradzählstellen Baden-Württemberg', datei: '/data/radzaehl.json', takt_tage: 45, quelle: 'radzaehlung' },
  { id: 'waermesh', name: 'Wärmebedarfskarte Schleswig-Holstein (100 m)', datei: '/data/waermesh/meta.json', takt_tage: null, quelle: 'waermesh' },
  { id: 'krankenhaus', name: 'Krankenhausstandorte mit Notfallstufen', datei: '/data/krankenhaeuser.json', takt_tage: 400, quelle: 'krankenhaus' },
  { id: 'wahl', name: 'Bundestagswahl 2025 je Gemeinde und Kreis', datei: '/data/wahl/btw2025/meta.json', takt_tage: 1500, quelle: 'wahl' },
  { id: 'klima', name: 'Klimamittel 1991–2020 je 1-km-Zelle (DWD)', datei: '/data/klima/meta.json', takt_tage: 3650, quelle: 'klima' },
  { id: 'erdbeben', name: 'Erdbebenkatalog GEOFON (Deutschland und Grenzgebiete)', datei: '/data/erdbeben.json', takt_tage: 7, quelle: 'erdbeben' },
  { id: 'lkwparken', name: 'Lkw-Parkplätze an Bundesautobahnen', datei: '/data/lkwparken.json', takt_tage: 200, quelle: 'lkwparken' },
  { id: 'baeume', name: 'Straßenbäume Hamburg', datei: '/data/baeume/meta.json', takt_tage: 400, quelle: 'baeume' },
  { id: 'waerme-wuppertal', name: 'Wärmeplanung Wuppertal', datei: '/data/waerme/wuppertal.json', takt_tage: 400, quelle: 'waermeplanung' },
  { id: 'grundwasser-bb', name: 'Grundwasserflurabstand Brandenburg', datei: '/data/grundwasser/bb/meta.json', takt_tage: 1500, quelle: 'grundwasser' },
  { id: 'baeume-berlin', name: 'Straßenbäume Berlin', datei: '/data/baeume/berlin/meta.json', takt_tage: 400, quelle: 'baeume' },
  { id: 'baeume-leipzig', name: 'Bäume Leipzig', datei: '/data/baeume/leipzig/meta.json', takt_tage: 400, quelle: 'baeume' },
  { id: 'fahrplan', name: 'Bahnen Hamburg nach Soll-Fahrplan', datei: '/hh/fahrplan.json', takt_tage: 120, quelle: 'fahrplan' },
  { id: 'strassenlaerm', name: 'Straßenlärm Hamburg (Lärmkarte 2022)', datei: '/data/laerm_hh/meta.json', takt_tage: null, quelle: 'strassenlaerm' },
  { id: 'hamburg', name: 'Gebäude Hamburg mit Dachformen', datei: '/tiles/hh/meta.json', takt_tage: 500, quelle: 'hamburg' },
  { id: 'kreiswerte', name: 'Kriminalität, Unfälle und Wohnen je Kreis', datei: '/data/ebenen.json', takt_tage: null, quelle: 'kriminalitaet' },
];

export async function onRequestGet(ctx) {
  const jetzt = Date.now();
  const datensaetze = await Promise.all(DATENSAETZE.map(async (d) => {
    try {
      const j = await asset(ctx, d.datei), m = j.meta || j, abruf = m.abruf || null, alter = abruf ? Math.floor((jetzt - Date.parse(abruf + 'T00:00:00Z')) / 864e5) : null;
      // überfällig: mehr als das Doppelte des Takts plus ein Tag seit dem letzten Abruf
      const ueberfaellig = d.takt_tage != null && alter != null ? alter > d.takt_tage * 2 + 1 : false;
      return { id: d.id, name: d.name, stand: m.stand || null, abgerufen: abruf, tage_seit_abruf: alter, takt: d.takt_tage == null ? 'kein automatischer Abruf, die Quelle erscheint selten' : d.takt_tage < 1 ? 'zweimal täglich' : d.takt_tage <= 7 ? 'wöchentlich' : 'von Hand, sobald die Quelle neu erscheint', ueberfaellig, lizenz: m.lizenz || null, quelle: d.quelle, datei: d.datei };
    } catch (e) { return { id: d.id, name: d.name, fehler: 'Die Datei ist gerade nicht lesbar.', ueberfaellig: true, quelle: d.quelle, datei: d.datei }; }
  }));
  const offen = datensaetze.filter((d) => d.ueberfaellig).map((d) => d.id);
  return json({ zeit: new Date(jetzt).toISOString(), in_ordnung: offen.length === 0, ueberfaellig: offen,
    hinweis: 'Geprüft wird nur das Alter der eigenen Datendateien. Die Live-Schnittstellen unter /api/live rufen die Behördendienste bei jeder Anfrage ab und melden deren Ausfall selbst mit Status 502.',
    datensaetze }, 200, 600);
}
