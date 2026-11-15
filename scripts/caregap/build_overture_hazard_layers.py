import duckdb, glob, json, os
R='D:/Tools/repos/gods-eye-view'
OUT=R+'/src/data/local_data/hospitals/overture-healthcare'
os.makedirs(OUT, exist_ok=True)
con=duckdb.connect(); con.sql("INSTALL spatial; LOAD spatial;")
tot=0; ov=[]; counts={}
for f in sorted(glob.glob(R+'/data/overture/healthcare/healthcare_*_2026-09-23.parquet')):
    iso=os.path.basename(f).split('_')[1]
    rows=con.sql(f"select place_name, basic_category, confidence, operating_status, ST_X(geometry) x, ST_Y(geometry) y from '{f}'").fetchall()
    counts[iso]=len(rows); tot+=len(rows)
    with open(f'{OUT}/overture-healthcare-{iso}.geojsonl','w',encoding='utf-8') as o:
        for n,c,cf,st,x,y in rows:
            o.write(json.dumps({"type":"Feature","geometry":{"type":"Point","coordinates":[round(x,5),round(y,5)]},"properties":{"name":n or c or 'facility',"category":c,"confidence":round(cf or 0,2),"status":st,"iso2":iso,"source":"Overture Places 2026-09-23"}},ensure_ascii=False)+'\n')
    seen={}
    for n,c,cf,st,x,y in rows:  # overview: best-confidence facility per 0.1deg cell
        k=(round(x*10),round(y*10))
        if k not in seen or (cf or 0)>seen[k][2]: seen[k]=(n,c,cf or 0,x,y)
    for n,c,cf,x,y in seen.values():
        ov.append({"type":"Feature","geometry":{"type":"Point","coordinates":[round(x,5),round(y,5)]},"properties":{"name":n or c or 'facility',"category":c,"confidence":round(cf,2),"iso2":iso,"source":"Overture Places 2026-09-23 (0.1deg overview)"}})
with open(R+'/src/data/local_data/hospitals/overture-healthcare-overview.geojsonl','w',encoding='utf-8') as o:
    for ft in ov: o.write(json.dumps(ft,ensure_ascii=False)+'\n')
json.dump({"total_rows":tot,"overview_points":len(ov),"per_country":counts},open(R+'/src/data/local_data/hospitals/overture-healthcare-overview.summary.json','w'),indent=1)
print(tot,len(ov),counts)
H=R+'/.gev-cache/caregap-hazard'
n=0
with open(R+'/src/data/local_data/hospitals/caregap-hazard-capacity.geojsonl','w',encoding='utf-8') as o:
    for iso in ['NGA','ETH','COD']:
        for line in open(f'{H}/hazard-capacity-{iso}.geojsonl',encoding='utf-8'):
            if line.strip():
                ft=json.loads(line); ft['properties']['iso3']=iso
                r=ft['properties'].get('overwhelm_risk') or 0
                ft['properties']['risk_band']='high' if r>=50 else 'medium' if r>=20 else 'low'
                o.write(json.dumps(ft,ensure_ascii=False)+'\n'); n+=1
print('hazard',n)

