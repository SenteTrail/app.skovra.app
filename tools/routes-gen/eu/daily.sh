#!/bin/bash
# Dagelijkse uitbreiding: rekent de volgende N gebieden uit queue.txt die nog niet in sug/ staan, en zet ze in sug/.
# Gebruik vanuit de repo-root: tools/routes-gen/eu/daily.sh [N]
set -e
N=${1:-10};ROOT=$(pwd)
pip install -q pyarrow shapely scipy rasterio pyproj unidecode 2>/dev/null || true
mkdir -p /tmp/eu /tmp/reg /tmp/dem /tmp/eu/out
cp tools/routes-gen/eu/*.py tools/routes-gen/eu/*.sh tools/routes-gen/recalc_ele.py tools/routes-gen/recalc_surf.py /tmp/eu/
# OSM-tracktype (verharde bospaden): uit de gedeelde map, anders opnieuw uit de open OSM-planeet op S3 (ongeveer 6 min)
export TRACKTYPE=/tmp/tt/tracktype.npz; mkdir -p /tmp/tt
[ -f $TRACKTYPE ] || cp /mnt/project-files/sente-routes/tracktype.npz $TRACKTYPE 2>/dev/null || python3 tools/routes-gen/tracktype_scan.py $TRACKTYPE
mv /tmp/eu/fetchdem.py /tmp/eu/fetchdem.py 2>/dev/null || true
done=0; : > /tmp/reg/nieuw.txt
grep -v '^#' tools/routes-gen/eu/queue.txt | while read -r n b s r rest; do
  [ -z "$n" ] && continue
  [ -f sug/$n.json ] && continue
  [ $done -ge $N ] && break
  echo "=== $n $(date +%H:%M)"
  if bash /tmp/eu/region.sh $n $b $s $r > /tmp/reg/$n.log 2>&1 && [ -s /tmp/eu/out/$n.json ] && [ "$(head -c 2 /tmp/eu/out/$n.json)" != "[]" ]; then
    cp /tmp/eu/out/$n.json sug/$n.json; echo $n >> /tmp/reg/nieuw.txt; echo "ok $n $(python3 -c "import json;print(len(json.load(open('sug/$n.json'))))")"
  else echo "FOUT $n"; tail -3 /tmp/reg/$n.log; fi
  rm -rf /tmp/reg/$n
  done=$((done+1))
done
# betrouwbaarheid per route: unk (deel zonder gekende ondergrond) en eu (hoogtemeters onzeker), de app toont die dan niet als feit
if [ -s /tmp/reg/nieuw.txt ];then python3 tools/routes-gen/recalc_ele.py $(cat /tmp/reg/nieuw.txt) | tail -1; python3 tools/routes-gen/recalc_surf.py $(cat /tmp/reg/nieuw.txt) | tail -1; python3 tools/routes-gen/check_ele.py $(cat /tmp/reg/nieuw.txt) | tail -1; fi
python3 tools/routes-gen/eu/closures.py "$ROOT"
python3 tools/routes-gen/eu/mkindex_repo.py "$ROOT"
python3 tools/routes-gen/eu/qc.py "$ROOT" $(ls -t sug/*.json | head -n $((N+1)) | xargs -n1 basename | sed "s/.json//" | grep -v index)
[ -f /tmp/tt/osmflags.npz ] || cp /mnt/project-files/sente-routes/osmflags.npz /mnt/project-files/sente-routes/osmflags_cond.json /tmp/tt/ 2>/dev/null || python3 tools/routes-gen/osm_flags_scan.py /tmp/tt/osmflags.npz
OSMFLAGS=/tmp/tt/osmflags.npz python3 tools/routes-gen/eu/qc_osm.py "$ROOT" $(cat /tmp/reg/nieuw.txt 2>/dev/null)
python3 tools/routes-gen/eu/qc_paved.py "$ROOT" $(cat /tmp/reg/nieuw.txt 2>/dev/null)
[ -f /tmp/tt/mtb.npz ] || cp /mnt/project-files/sente-routes/mtb.npz /tmp/tt/ 2>/dev/null || python3 tools/routes-gen/mtb_scan.py /tmp/tt/mtb.npz
MTB=/tmp/tt/mtb.npz python3 tools/routes-gen/eu/qc_mtb.py "$ROOT" $(cat /tmp/reg/nieuw.txt 2>/dev/null)
python3 tools/routes-gen/eu/qc_apply.py "$ROOT"
python3 tools/routes-gen/eu/mkindex_repo.py "$ROOT"
python3 tools/routes-gen/eu/dedupe_new.py "$ROOT" $(cat /tmp/reg/nieuw.txt 2>/dev/null)
python3 tools/routes-gen/eu/toegang_nlbe.py "$ROOT" || echo "toegang NL/BE niet bijgewerkt"
python3 tools/routes-gen/eu/nl_fix.py "$ROOT"
python3 tools/routes-gen/eu/jacht.py "$ROOT" || echo "jachtdagen niet bijgewerkt"
python3 tools/routes-gen/eu/mkindex_repo.py "$ROOT"
# planner: paden die verboden zijn voor voetgangers of enkel voor mtb (mtb/), maandelijks op de 1e, enkel gewijzigde blokken
if [ "$(date -u +%d)" = "01" ]; then python3 tools/routes-gen/mtb_scan.py /tmp/tt/mtb.npz && cp /tmp/tt/mtb.npz /mnt/project-files/sente-routes/mtb.npz; MTB=/tmp/tt/mtb.npz python3 tools/routes-gen/eu/mtb_tiles_eu.py "$ROOT/mtb" | tail -2; fi
# door een rivier zonder brug (veld wat) en gevaarlijke paden voor de planner (gev/): maandelijks op de 2e, heel Europa, zo'n half uur. Nieuwe routes rekent de app intussen zelf na.
if [ "$(date -u +%d)" = "02" ]; then [ -f /tmp/tt/ford.npz ] || cp /mnt/project-files/sente-routes/ford.npz /tmp/tt/ 2>/dev/null || python3 tools/routes-gen/ford_scan.py /tmp/tt/ford.npz; FORD=/tmp/tt/ford.npz OSMFLAGS=/tmp/tt/osmflags.npz python3 tools/routes-gen/eu/water_scan.py "$ROOT" /tmp/water | tail -1 && python3 tools/routes-gen/eu/qc_water.py "$ROOT" /tmp/water; fi
# namen voor de nieuwe routes: plekken die er echt op liggen (src/naam.js); de build zet ze in sug/
tools/routes-gen/eu/namen.sh || echo "namen niet bijgewerkt"
