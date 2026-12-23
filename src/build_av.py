# Bouwt av.json: lawinegebieden (EAWS micro-regions, CC0, gitlab.com/eaws/eaws-regions) vereenvoudigd.
# Gebruik: git clone --depth 1 https://gitlab.com/eaws/eaws-regions.git /tmp/er && python3 src/build_av.py /tmp/er
import json, sys, glob, os, datetime
from shapely.geometry import shape, mapping
src = sys.argv[1] if len(sys.argv) > 1 else "/tmp/er"
today = datetime.date.today().isoformat()
outl = json.load(open(f"{src}/public/outline_properties/index.json"))
O = {p["id"]: [round(x, 2) for x in p["bbox"]] for p in outl if p.get("bbox")}
R = []
for f in sorted(glob.glob(f"{src}/public/micro-regions/*_micro-regions.geojson.json")):
    for ft in json.load(open(f))["features"]:
        p = ft["properties"]
        if p.get("end_date") and p["end_date"] <= today: continue
        if p.get("start_date") and p["start_date"] > today: continue
        g = shape(ft["geometry"]).simplify(0.004, preserve_topology=True)
        polys = [g] if g.geom_type == "Polygon" else list(g.geoms)
        rings = []
        for pg in polys:
            c = pg.exterior.coords
            if len(c) < 4: continue
            rings.append([v for xy in c for v in (round(xy[1], 3), round(xy[0], 3))])
        if rings:
            b = g.bounds
            R.append([p["id"], [round(b[1], 3), round(b[0], 3), round(b[3], 3), round(b[2], 3)], rings])
out = os.path.join(os.path.dirname(__file__), "..", "av.json")
json.dump({"o": O, "r": R}, open(out, "w"), separators=(",", ":"))
print(len(R), "lawinegebieden,", os.path.getsize(out) // 1024, "KB")
