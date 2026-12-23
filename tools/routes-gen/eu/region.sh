#!/bin/bash
# gebruik: region.sh naam "x0,y0,x1,y1" nstarts nroutes
set -e
export REG=$1 BBOX=$2 D=/tmp/reg/$1 AWS_CA_BUNDLE=/root/.ccr/ca-bundle.crt
mkdir -p $D /tmp/eu/out
cd $D
[ -f seg.parquet ] || python3 /tmp/eu/ovx.py transportation segment id,subtype,class,subclass,road_surface,access_restrictions,connectors,routes,geometry,names,road_flags,sources seg.parquet
[ -f land.parquet ] || python3 /tmp/eu/ovx.py base land id,subtype,class,names,elevation,geometry land.parquet
[ -f lc.parquet ] || python3 /tmp/eu/ovx.py base land_cover id,subtype,geometry lc.parquet
[ -f wa.parquet ] || python3 /tmp/eu/ovx.py base water id,subtype,class,names,geometry wa.parquet
[ -f inf.parquet ] || python3 /tmp/eu/ovx.py base infrastructure id,subtype,class,names,geometry inf.parquet
[ -f pl.parquet ] || python3 /tmp/eu/ovx.py places place id,names,basic_category,confidence,operating_status,geometry pl.parquet
[ -f div.parquet ] || python3 /tmp/eu/ovx.py divisions division id,subtype,class,names,population,geometry div.parquet
[ -f div2.parquet ] || python3 /tmp/eu/ovx.py divisions division id,subtype,class,names,population,country,geometry div2.parquet
python3 /tmp/eu/fetchdem.py 13
[ -f graph.pkl ] || python3 -I /tmp/eu/build_graph.py
[ -f cands.pkl ] || python3 -I /tmp/eu/run.py $3
python3 -I /tmp/eu/select.py $4 /tmp/eu/out/$REG.json
echo "KLAAR $REG"
