# mtb/ — paden die de planner niet mag kiezen

Eén bestand per blok van 16×16 tegels op zoom 14 (= tegel x_y op zoom 10): `{"14_x_y": {"v": [polyline, ...]}}`.
`v` = in OpenStreetMap verboden voor voetgangers (foot=no, access=no; niet op gewone autowegen, daar ligt een pad naast) of enkel voor mountainbikes (downhill, flow, bikepark).
Polyline = Google-codering, 5 decimalen. Gemaakt door `tools/routes-gen/eu/mtb_tiles_eu.py` (maandelijks op de 1e via daily.sh, enkel gewijzigde blokken).
