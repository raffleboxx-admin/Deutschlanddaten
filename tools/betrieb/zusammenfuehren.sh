#!/bin/bash
# Führt den aktuellen Arbeitszweig über einen Pull Request in main zusammen und wartet, bis die Produktion die neue Version meldet.
# Aufruf: bash tools/betrieb/zusammenfuehren.sh "Titel" textdatei.txt 1.2.3
# Voraussetzung: Zweig ist gepusht, Tests grün, VERSION in lib/openapi.js auf die angegebene Version gesetzt.
set -e; cd "$(git rev-parse --show-toplevel)"; R=repos/raffleboxx-admin/Deutschlanddaten; Z=$(git rev-parse --abbrev-ref HEAD)
[ "$Z" = main ] && { echo "Nicht von main aus aufrufen"; exit 1; }
N=$(gh api -X POST $R/pulls -f title="$1" -f head="$Z" -f base=main -F body=@"$2" --jq .number); echo PR $N
i=0; until gh api -X PUT $R/pulls/$N/merge -f merge_method=merge -f sha=$(git rev-parse HEAD) --jq .merged 2>/dev/null | grep -q true; do i=$((i+1)); [ $i -gt 8 ] && { echo "Merge gescheitert"; exit 1; }; sleep 10; done; echo gemergt
git fetch -q origin main && git checkout -q -B "$Z" origin/main && git push -q --force-with-lease -u origin "$Z"
i=0; until [ "$(curl -s https://lagebild-dah.pages.dev/api | python3 -c 'import json,sys; print(json.load(sys.stdin).get("version"))' 2>/dev/null)" = "$3" ]; do i=$((i+1)); [ $i -gt 40 ] && { echo "Produktion nicht auf $3"; exit 1; }; sleep 15; done; echo Produktion $3
