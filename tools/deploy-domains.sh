#!/bin/bash
# Zet de net vrijgegeven versie ook op de eigen domeinen:
#   SenteTrail/app            -> app.sentetrail.com (hele app)
#   SenteTrail/sentetrail.com -> sentetrail.com     (alleen site/)
# Kiest src/merk.json een ander adres, dan gaat alles óók naar SenteTrail/<appadres> en SenteTrail/<siteadres>.
# De oude adressen blijven altijd meekrijgen: daar staan de gegevens en offline kaarten van wie de app al had,
# en het partnerblok (embed/v1.js). De website zelf stuurt op een oud adres door (site/site.js).
# Elke deploy is één commit bovenop de vorige deploy (geen geschiedenis van sente, geen force-push).
set -eo pipefail
cd "$(dirname "$0")/.."
msg="$(git log -1 --format=%s)"
dep(){ # $1 repo-url  $2 tree  $3 domein
  local url=$1 tree=$2 dom=$3 parent="" c
  git fetch -q --depth=1 "$url" main 2>/dev/null && parent=$(git rev-parse FETCH_HEAD) || true
  # CNAME-bestand meegeven zodat Pages het domein houdt
  local blob=$(printf '%s\n' "$dom" | git hash-object -w --stdin)
  local nj=$(printf '' | git hash-object -w --stdin)
  tree=$( (git ls-tree "$tree" | grep -vP '\t(CNAME|\.nojekyll|native|\.github)$'; printf '100644 blob %s\tCNAME\n100644 blob %s\t.nojekyll\n' "$blob" "$nj") | git mktree)
  if [ -n "$parent" ] && [ "$(git rev-parse "$parent^{tree}")" = "$tree" ]; then echo "  $dom: al up-to-date"; return; fi
  c=$(git commit-tree "$tree" ${parent:+-p $parent} -m "$msg")
  for i in 1 2 3 4; do git -c push.negotiate=true push -q "$url" "$c:refs/heads/main" && { echo "✓ $dom: $(git rev-parse --short $c)"; return; }; sleep $((i*3)); done
  echo "✗ $dom: push mislukt"; return 1
}
dep https://github.com/SenteTrail/app "HEAD^{tree}" app.sentetrail.com
dep https://github.com/SenteTrail/sentetrail.com "HEAD:site" sentetrail.com
read -r APPD SITED < <(python3 -c 'import json;m=json.load(open("src/merk.json"));a=m["merken"][m["adres"]];print(a["app"],a["site"])')
if [ "$APPD" != app.sentetrail.com ]; then
  dep "https://github.com/SenteTrail/$APPD" "HEAD^{tree}" "$APPD"
  dep "https://github.com/SenteTrail/$SITED" "HEAD:site" "$SITED"
fi
