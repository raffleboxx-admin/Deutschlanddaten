#!/usr/bin/env python3
"""Liest public/quellen.html und schreibt dieselben Angaben maschinenlesbar nach public/data/quellen.json.

Die Seite bleibt die eine Stelle, an der Quellen gepflegt werden; diese Datei folgt ihr. Der Test prüft, dass beide übereinstimmen.
Aufruf: python3 tools/quellen/build.py
"""
import html, json, pathlib, re

WURZEL = pathlib.Path(__file__).resolve().parents[2]
NAMEN = {'Herausgeber': 'herausgeber', 'Lizenz': 'lizenz', 'Stand': 'stand', 'Verarbeitung': 'verarbeitung', 'Grenzen': 'grenzen', 'Nutzung': 'nutzungsbedingung'}


def text(s):
    return html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', s))).strip()


def lies():
    seite = (WURZEL / 'public' / 'quellen.html').read_text(encoding='utf-8')
    quellen, gruppe = [], None
    for m in re.finditer(r'<h2[^>]*>(.*?)</h2>|<div class="karte[^"]*"><h3 id="([^"]+)"[^>]*>(.*?)</h3><dl class="q">(.*?)</dl>', seite, re.S):
        if m.group(1) is not None:
            gruppe = text(m.group(1)); continue
        q = {'id': m.group(2), 'titel': text(re.sub(r'<span class="nkm">.*?</span>', '', m.group(3))), 'gruppe': gruppe}
        for dt, dd in re.findall(r'<dt>(.*?)</dt><dd>(.*?)</dd>', m.group(4), re.S):
            if dt == 'Herausgeber':
                a = re.search(r'<a href="([^"]+)"', dd)
                if a:
                    q['url'] = a.group(1)
                dd = re.sub(r'\s*·\s*<a [^>]*>.*?</a>\s*$', '', dd)
            q[NAMEN.get(dt, dt.lower())] = text(dd)
        # Klasse: offen (auch gewerblich nutzbar) oder nur nicht kommerziell (Feld „Nutzung“ auf der Seite)
        q['nutzung'] = 'nur nicht kommerziell' if 'nutzungsbedingung' in q else 'offen'
        quellen.append(q)
    return {'hinweis': 'Dieselben Angaben wie auf der Seite quellen.html. Wer Daten weiterverwendet, nennt den Herausgeber und beachtet die Lizenz der jeweiligen Quelle. Quellen mit nutzung "nur nicht kommerziell" dürfen nur nicht kommerziell genutzt werden (Bedingung in nutzungsbedingung); die Schnittstelle gibt sie nur mit nutzung=nichtkommerziell aus.', 'anzahl': len(quellen), 'quellen': quellen}


if __name__ == '__main__':
    d = lies()
    (WURZEL / 'public' / 'data' / 'quellen.json').write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
    print(d['anzahl'], 'Quellen;', sorted({q['lizenz'] for q in d['quellen'] if 'lizenz' in q})[:8])
