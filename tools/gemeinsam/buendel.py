#!/usr/bin/env python3
"""Bündelt die vielen kleinen Blockdateien der Datenordner zu wenigen Paketen (Cloudflare Pages erlaubt 20.000 Dateien).

Welche Ordner und wie gruppiert wird, steht in BUENDEL in lib/dateien.js (dort auch der Aufbau der Pakete);
dieses Skript liest die Tabelle von dort, damit Lesen und Schreiben nicht auseinanderlaufen.

Aufruf: python3 tools/gemeinsam/buendel.py            bündelt alle Ordner, in denen lose Blockdateien liegen
        python3 tools/gemeinsam/buendel.py --auspacken legt alle Pakete wieder als einzelne Dateien ab
Die Aufbereitungsskripte rufen buendeln() am Ende selbst auf. Lose Dateien ersetzen gleichnamige Einträge
vorhandener Pakete; so funktionieren auch Skripte, die nur einen Teil der Blöcke neu schreiben.
"""
import json, math, os, pathlib, re, struct, sys

WURZEL = pathlib.Path(__file__).resolve().parents[2]
MAGIC = b'DDP1'


def tabelle():
    s = (WURZEL / 'lib' / 'dateien.js').read_text(encoding='utf-8')
    roh = re.search(r'/\* BUENDEL-ANFANG \*/\s*export const BUENDEL = (\{.*?\});\s*/\* BUENDEL-ENDE \*/', s, re.S).group(1)
    return json.loads(roh)


def gruppe(c, name):
    m = re.match(c['muster'], name)
    if not m:
        return None
    if 'praefix' in c:
        return name[:c['praefix']]
    return '%d_%d' % (math.floor(int(m.group(1)) / c['f']), math.floor(int(m.group(2)) / c['f']))


def lesen(pfad):
    b = pfad.read_bytes()
    assert b[:4] == MAGIC, pfad
    n, = struct.unpack_from('<I', b, 4); verz = json.loads(b[8:8 + n]); s = 8 + n
    return {k: b[s + o:s + o + l] for k, (o, l) in verz.items()}


def schreiben(pfad, dateien):
    verz, teile, o = {}, [], 0
    for k in sorted(dateien):
        verz[k] = [o, len(dateien[k])]; teile.append(dateien[k]); o += len(dateien[k])
    kopf = json.dumps(verz, separators=(',', ':')).encode()
    pfad.write_bytes(MAGIC + struct.pack('<I', len(kopf)) + kopf + b''.join(teile))


def buendeln(nur=None):
    """Bündelt jeden Ordner aus BUENDEL (oder nur die genannten, z. B. '/data/laden/b/'), in dem lose Blockdateien liegen."""
    for ordner, c in tabelle().items():
        if nur and ordner not in nur:
            continue
        d = WURZEL / 'public' / ordner.strip('/')
        if not d.is_dir():
            continue
        lose = [p for p in d.iterdir() if p.is_file() and gruppe(c, p.name)]
        if not lose:
            continue
        je = {}
        for p in d.glob('pack-*.bin'):  # vorhandene Pakete übernehmen, lose Dateien gehen vor
            for k, v in lesen(p).items():
                je.setdefault(gruppe(c, k), {})[k] = v
            p.unlink()
        for p in lose:
            je.setdefault(gruppe(c, p.name), {})[p.name] = p.read_bytes()
        for g, dateien in je.items():
            schreiben(d / ('pack-%s.bin' % g), dateien)
        for p in lose:
            p.unlink()
        print('gebündelt:', ordner, len(lose), 'lose Dateien ->', len(je), 'Pakete', flush=True)


def auspacken():
    for ordner in tabelle():
        d = WURZEL / 'public' / ordner.strip('/')
        for p in d.glob('pack-*.bin') if d.is_dir() else []:
            for k, v in lesen(p).items():
                (d / k).write_bytes(v)
            p.unlink()


if __name__ == '__main__':
    auspacken() if '--auspacken' in sys.argv else buendeln()
