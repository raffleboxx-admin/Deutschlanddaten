#!/usr/bin/env python3
"""Schreibt die eine Kopfleiste in alle Seiten unter public/.

Die Reiter stehen nur hier (REITER). Nach einer Änderung laufen lassen:
    python3 tools/seiten/kopf.py
Der Test in test/grundlagen.test.mjs prüft, dass alle Seiten dieselben Reiter tragen.
"""
import json, pathlib, re

REITER = [
    ('./', 'Karte'),
    ('ort/', 'Orte'),
    ('vergleich.html', 'Vergleichen'),
    ('bau.html', 'Für den Bau'),
    ('quellen.html', 'Quellen'),
    ('datenlage.html', 'Datenlage'),
    ('doku.html', 'API'),
    ('blog.html', 'Blog'),
    ('wuensche.html', 'Wünsche'),
    ('ueber.html', 'Über'),
    ('impressum.html', 'Impressum'),
    ('datenschutz.html', 'Datenschutz'),
]
# Seiten ohne Kopfleiste (Druckblätter)
OHNE = {'bericht.html', 'mitnehmen.html'}

PUB = pathlib.Path(__file__).resolve().parents[2] / 'public'


FUSS = '<!-- VERSION --><p class="version" data-version>Version wird geladen …</p><script src="app/version.js" defer></script><!-- /VERSION -->'


def aktuell(datei):
    if datei == 'index.html':
        return './'
    if datei.startswith('blog-'):
        return 'blog.html'
    if datei == 'wuensche-verwaltung.html':
        return 'wuensche.html'
    return datei


def nav(datei, klasse=''):
    a = aktuell(datei)
    teile = ''.join(
        f'<a href="{h}"{" aria-current=\"page\"" if h == a else ""}>{t}</a>' for h, t in REITER)
    return f'<nav{klasse}>{teile}</nav>'


def main():
    geaendert = 0
    for p in sorted(PUB.glob('*.html')):
        if p.name in OHNE or re.fullmatch(r'google[0-9a-f]+\.html', p.name):  # Bestätigungsdatei der Google Search Console, unverändert lassen
            continue
        s = p.read_text(encoding='utf-8')
        if p.name == 'index.html':
            n = re.sub(r'<nav class="meta">.*?</nav>', lambda m: nav(p.name, ' class="meta"'), s)
        else:
            n = re.sub(r'<nav>.*?</nav>', lambda m: nav(p.name), s, count=1)
        if n == s and '<nav' not in s:
            raise SystemExit(f'{p.name}: keine Kopfleiste gefunden')
        # Fußzeile mit der ausgelieferten Version (Wunsch des Nutzers, 17. Dezember 2026), aus /api/version
        n = re.sub(r'\n?<!-- VERSION -->.*?<!-- /VERSION -->', '', n, flags=re.S)
        n = n.replace('</body>', FUSS + '\n</body>', 1)
        if n != s:
            p.write_text(n, encoding='utf-8')
            geaendert += 1
            print('neu:', p.name)
    # Kopfleiste für die Seiten, die eine Function erzeugt (/ort/…): gleiche Reiter mit festen Pfaden ab der Wurzel
    teile = ''.join(f'<a href="/{"" if h == "./" else h}"{" aria-current=\"page\"" if h == "ort/" else ""}>{t}</a>' for h, t in REITER)
    js = ('// Erzeugt von tools/seiten/kopf.py, nicht von Hand ändern: Kopfleiste und Fußzeile der Seiten unter /ort/\n'
          f'export const NAV = {json.dumps("<nav>" + teile + "</nav>", ensure_ascii=False)};\n'
          f'export const FUSS = {json.dumps(FUSS.replace("app/version.js", "/app/version.js"), ensure_ascii=False)};\n')
    ziel = PUB.parent / 'lib' / 'seitenkopf.js'
    if not ziel.exists() or ziel.read_text(encoding='utf-8') != js:
        ziel.write_text(js, encoding='utf-8'); print('neu: lib/seitenkopf.js')
    print(geaendert, 'Seiten geändert')


if __name__ == '__main__':
    main()
