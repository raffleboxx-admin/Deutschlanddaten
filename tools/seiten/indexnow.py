#!/usr/bin/env python3
"""Meldet die Adressen aus public/sitemap.xml über IndexNow (Bing, Yandex, Seznam, Naver und weitere) an.

Wunsch des Nutzers (20. Dezember 2026): Suchmaschinen sollen die Seite finden. Google nimmt IndexNow nicht an; dort reicht der
Nutzer die Sitemap in der Search Console ein. IndexNow braucht kein Konto: Der Schlüssel liegt öffentlich als public/<schlüssel>.txt,
damit die Suchmaschine prüfen kann, dass die Meldung von dieser Seite kommt. Erst laufen lassen, wenn die Datei live ist.
Aufruf: python3 tools/seiten/indexnow.py [--nur /ort/...]   (höchstens 10.000 Adressen je Abruf)
"""
import json, pathlib, re, sys, urllib.request

PUB = pathlib.Path(__file__).resolve().parents[2] / 'public'
BASIS = 'https://lagebild-dah.pages.dev'


def main():
    schluessel = next(p.stem for p in PUB.glob('*.txt') if re.fullmatch(r'[0-9a-f]{32}', p.stem))
    urls = [u for f in sorted(PUB.glob('sitemap-*.xml')) for u in re.findall(r'<loc>([^<]+)</loc>', f.read_text())]
    if '--nur' in sys.argv:
        teil = sys.argv[sys.argv.index('--nur') + 1]
        urls = [u for u in urls if u.startswith(BASIS + teil)]
    host = BASIS.split('//')[1]
    for i in range(0, len(urls), 10000):
        body = json.dumps({'host': host, 'key': schluessel, 'keyLocation': f'{BASIS}/{schluessel}.txt', 'urlList': urls[i:i + 10000]}).encode()
        q = urllib.request.Request('https://api.indexnow.org/indexnow', data=body, method='POST', headers={'content-type': 'application/json; charset=utf-8', 'user-agent': 'opendata-client'})
        try:
            with urllib.request.urlopen(q, timeout=60) as r:
                print(len(urls[i:i + 10000]), 'Adressen gemeldet, Antwort', r.status)
        except urllib.error.HTTPError as e:
            print(len(urls[i:i + 10000]), 'Adressen, Antwort', e.code, e.read()[:200])


if __name__ == '__main__':
    main()
