#!/bin/bash
while read n b s r; do
  [ -f /tmp/eu/out/$n.json ] && continue
  echo "=== $n $(date +%H:%M)"
  /tmp/eu/region.sh $n $b $s $r > /tmp/reg/$n.log 2>&1 || echo "FOUT $n"
  tail -1 /tmp/reg/$n.log
  rm -f /tmp/reg/$n/graph.pkl.bak
done < /tmp/eu/regions.txt
echo ALLES KLAAR
