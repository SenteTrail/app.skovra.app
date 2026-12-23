import pyarrow.fs as fs, pyarrow.dataset as ds, pyarrow.parquet as pq, pyarrow.compute as pc, os, sys, time
s3=fs.S3FileSystem(anonymous=True,region="us-west-2",proxy_options=os.environ["HTTPS_PROXY"])
theme,typ,cols,out=sys.argv[1],sys.argv[2],sys.argv[3].split(","),sys.argv[4]
X0,Y0,X1,Y1=map(float,os.environ["BBOX"].split(","))
d=ds.dataset(f"overturemaps-us-west-2/release/2026-12-16.0/theme={theme}/type={typ}/",filesystem=s3,format="parquet")
print(d.schema.names,flush=True)
f=(pc.field("bbox","xmin")<X1)&(pc.field("bbox","xmax")>X0)&(pc.field("bbox","ymin")<Y1)&(pc.field("bbox","ymax")>Y0)
t0=time.time()
t=d.to_table(columns=cols,filter=f,batch_readahead=4,fragment_readahead=8)
pq.write_table(t,out);print(out,t.num_rows,time.time()-t0,flush=True)
