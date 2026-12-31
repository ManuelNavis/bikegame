#!/usr/bin/env python3
"""TRACE 1:3 V1 — reconstruction indépendante à partir du monde 1:1, IGN et catalogue."""
import argparse, array, collections, functools, hashlib, json, math, os, random, shutil, sqlite3, subprocess, sys, tempfile, time
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from shapely import from_wkb
from shapely.affinity import scale, translate
from ezdxf.math import Vec2
from ezdxf.math._mapbox_earcut import earcut
from roads13 import generate, classify, lineparts, play_width, S, RES
from building_styles import style, palette, roof_color
ROOT=Path(__file__).parent
VERSION='TRACE-WORLD-13-V1'
E,N=625000,1830000
STEP=S/100
def load(p):return json.loads(p.read_text(encoding='utf-8'))
def save(p,v):
    tmp=p.with_name(p.name+'.tmp');tmp.write_text(json.dumps(v,ensure_ascii=False,separators=(',',':'),allow_nan=False),encoding='utf-8');os.replace(tmp,p)
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def stat(p):
    s=p.stat();return [str(p.resolve()),s.st_size,s.st_mtime_ns]
def f32(p,a):np.asarray(a,dtype='<f4').tofile(p)
PACKED=np.dtype([('pos','<i2',(3,)),('rgb','u1',(3,)),('kind','u1'),('uv','<i2',(2,))])
def packed(p,raw):
    a=np.frombuffer(raw,dtype='<f4').reshape(-1,9) if isinstance(raw,bytes) else np.asarray(raw,dtype=np.float32).reshape(-1,9)
    if not np.isfinite(a).all() or len(a)%3:raise ValueError('Maillage invalide : '+str(p))
    b=np.empty(len(a),dtype=PACKED);pos=np.rint(a[:,:3]*np.array([64,32,64]));uv=np.rint(a[:,6:8]*16)
    if np.any(np.abs(pos)>32760) or np.any(np.abs(uv)>32760):raise ValueError('Coordonnées hors plage : '+str(p))
    b['pos']=pos;b['rgb']=np.rint(np.clip(a[:,3:6],0,1)*255);b['kind']=a[:,8];b['uv']=uv;b.tofile(p)
def key(x,z):return f'{math.floor(x*3/1000+1e-10)}_{math.floor(z*3/1000+1e-10)}'
def origin(k):
    i,j=map(int,k.split('_'));return i*S,j*S
def clamp(x,a,b):return max(a,min(b,x))
def sample(g,x,z,step=STEP):
    u=clamp(x/step,0,g.shape[1]-1-1e-8);v=clamp(z/step,0,g.shape[0]-1-1e-8)
    i,j=int(u),int(v);u-=i;v-=j
    a,b,c,d=map(float,(g[j,i],g[j,i+1],g[j+1,i],g[j+1,i+1]))
    return a+(b-a)*u+(d-b)*v if u>=v else a+(c-a)*v+(d-c)*u
class Terrain:
    def __init__(self,src,ids,overview):self.src=src;self.ids=ids;self.overview=overview
    @functools.lru_cache(maxsize=32)
    def grid(self,k):
        if k not in self.ids:return None
        a=np.fromfile(self.src/'tiles'/k/'height.f32',dtype='<f4')
        if a.size!=201*201 or not np.isfinite(a).all():raise ValueError('Relief source invalide : '+k)
        return a.reshape(201,201)[::2,::2].copy()/3
    def h(self,x,z):
        k=key(x,z);g=self.grid(k)
        if g is not None:
            tx,tz=origin(k);return sample(g,x-tx,z-tz)
        return sample(self.overview,x,z,100/3)
def bounds_keys(a,b,margin,ids):
    for i in range(math.floor((min(a[0],b[0])-margin)/S),math.floor((max(a[0],b[0])+margin)/S)+1):
        for j in range(math.floor((min(a[1],b[1])-margin)/S),math.floor((max(a[1],b[1])+margin)/S)+1):
            k=f'{i}_{j}'
            if k in ids:yield k
def extract_routes(ign,ids):
    print('Extraction unique des axes IGN corrigés…',flush=True)
    cmd=['ogr2ogr','-f','GeoJSON','/vsistdout/',str(ign),'routes','-t_srs','EPSG:5490','-lco','RFC7946=NO','-lco','COORDINATE_PRECISION=2']
    fs=json.loads(subprocess.run(cmd,capture_output=True,check=True).stdout)['features']
    idx=collections.defaultdict(list)
    for f in fs:
        if not f.get('geometry') or classify(f['properties']) is None:continue
        for part in lineparts(f['geometry']):
            if len(part)<2:continue
            local=[((p[0]-E)/3,(N-p[1])/3) for p in part]
            covered=set()
            for a,b in zip(local,local[1:]):covered.update(bounds_keys(a,b,16,ids))
            item={'properties':f['properties'],'geometry':{'type':'LineString','coordinates':part}}
            for k in covered:idx[k].append(item)
    return idx
def tri(mesh,a,b,c,col,kind,uv=None):
    for p,q in zip((a,b,c),uv or ((0,0),(0,0),(0,0))):mesh.extend((*p,*col,*q,kind))
def quad(mesh,a,b,c,d,col,kind,uv=None):
    uv=uv or ((0,0),(0,0),(0,0),(0,0));tri(mesh,a,b,c,col,kind,uv[:3]);tri(mesh,a,c,d,col,kind,(uv[0],uv[2],uv[3]))
def col(c):return tuple(v/255 for v in c)
def bridge_overlay(src,world,terr,ids):
    p=load(src/'bridge_patch/surface.json')
    if p.get('format')!='TRACE-BRIDGES-1' or not p.get('segments'):raise ValueError('Correctif ponts IGN/OSM absent ou vide.')
    segs=[];mesh=array.array('f');idx=collections.defaultdict(list)
    # Continuous paths, keeping source IDs and all profile vertices. Shared lateral
    # normals at joints; road width stays playable, and rails remain human scale.
    paths=[]
    for a in p['segments']:
        if len(a)!=8 or not all(math.isfinite(float(x)) for x in a[:7]):raise ValueError('Segment pont invalide')
        x,z,y,X,Z,Y,w,ident=a
        A=(x/3,z/3,max(y/3+.10,terr.h(x/3,z/3)+.20));B=(X/3,Z/3,max(Y/3+.10,terr.h(X/3,Z/3)+.20));half=play_width(w*2)/2
        if math.hypot(B[0]-A[0],B[1]-A[1])<.01:continue
        if paths and paths[-1][0]==ident and abs(paths[-1][1]-half)<.01 and math.dist(paths[-1][2][-1],A)<.005:paths[-1][2].append(B)
        else:paths.append((ident,half,[A,B]))
    for ident,w,pts in paths:
        if not any(any(bounds_keys(a,b,w+2,ids)) for a,b in zip(pts,pts[1:])):continue
        normals=[]
        for i,p0 in enumerate(pts):
            a,b=pts[max(0,i-1)],pts[min(len(pts)-1,i+1)];d=max(.001,math.hypot(b[0]-a[0],b[1]-a[1]));normals.append((-(b[1]-a[1])/d,(b[0]-a[0])/d))
        def v(i,o,dy=0):
            x,z,y=pts[i];nx,nz=normals[i];return x+o*nx,y+dy,z+o*nz
        length=0
        for i,(a,b) in enumerate(zip(pts,pts[1:])):
            s=[*a,*b,w,ident];segs.append(s)
            for k in bounds_keys(a,b,w+2,ids):idx[k].append(s)
            quad(mesh,v(i,-w),v(i,w),v(i+1,w),v(i+1,-w),col((72,75,76)),1)
            for side in (-1,1):
                o=side*w
                quad(mesh,v(i,o),v(i+1,o),v(i+1,o,-.4),v(i,o,-.4),col((112,115,111)),7)
                quad(mesh,v(i,o,.55),v(i+1,o,.55),v(i+1,o,.75),v(i,o,.75),col((145,151,147)),7)
                if i%5==0:quad(mesh,v(i,o,.05),v(i,o+side*.12,.05),v(i,o+side*.12,.75),v(i,o,.75),col((143,148,145)),7)
            if int(length/4)%2==0 and w>=2.1:quad(mesh,v(i,-.06,.025),v(i,.06,.025),v(i+1,.06,.025),v(i+1,-.06,.025),col((225,220,192)),2)
            length+=math.hypot(b[0]-a[0],b[1]-a[1])
    d=world/'bridge_patch';d.mkdir(exist_ok=True)
    f32(d/'mesh.f32',mesh);save(d/'surface.json',dict(format='TRACE-BRIDGES-1',revision='13-v1',vertices=len(mesh)//9,segments=segs,stats=dict(segments=len(segs),ouvrages_source=len(set(s[7] for s in segs)))))
    return idx,len(segs)
def label(d):
    if d.get('nom'):return d['nom'],'Bâtiment'
    o=d.get('occupants_osm') or [];e=d.get('erp_ign') or []
    if len(o)==1 and o[0].get('nom'):return o[0]['nom'],'Lieu OSM'
    if len(e)==1 and e[0].get('libelle'):return e[0]['libelle'],'Établissement IGN'
    return None,None
def buildings(db,k,occ,bridge_mask,terr,cap):
    tx,tz=origin(k);mesh=array.array('f');names=[];n=0;counts=collections.Counter()
    rows=[]
    for wkb,details in db.execute('SELECT r.geom,c.details FROM raw_ign r JOIN catalogue c ON r.id=c.id WHERE r.secteur=?',(k,)):
        d=json.loads(details);st=style(d);name,role=label(d)
        # Named landmarks first; other buildings use a deterministic sampling order.
        rank=0 if name else 1 if st==13 else 2 if st in (11,12) else 3
        h=hashlib.sha256(str(d.get('cleabs') or d.get('id_interne')).encode()).digest()
        rows.append((rank,h,wkb,d,st,name,role))
    counts['candidats']=len(rows);rows.sort(key=lambda r:r[:2])
    # Occupancy exactly follows the new visible road and selected footprints.
    # Bridge corridor excluded from placements but not marked as ground road.
    blocked=np.maximum(occ>0,bridge_mask>0).astype(np.uint8)*255
    for rank,_,wkb,d,st,name,role in rows:
        if n>=cap:counts['limite_densite']+=1;continue
        g=from_wkb(wkb)
        if g.is_empty or not g.is_valid:counts['geometrie_invalide']+=1;continue
        if g.geom_type=='MultiPolygon':g=max(g.geoms,key=lambda p:p.area)
        if g.geom_type!='Polygon':continue
        # Original real footprint center is compressed; size is kept at 60%,
        # reduced to 42% when necessary. These are stylized approximations.
        g=scale(g,xfact=1/3,yfact=-1/3,origin=(E,N));g=translate(g,xoff=-E-tx,yoff=-N-tz)
        g=g.simplify(.35,preserve_topology=True)
        if g.is_empty or g.geom_type!='Polygon':continue
        picked=None
        for factor in (1.8,1.35,1.0):
            q=scale(g,xfact=factor,yfact=factor,origin='centroid')
            bx,bz,BX,BZ=q.bounds
            if bx<1 or bz<1 or BX>S-1 or BZ>S-1 or q.area<2.1:continue
            rr=[(float(x),float(z)) for x,z,*_ in q.exterior.coords[:-1]]
            if len(rr)<3:continue
            # Small raster for precise collision testing, including one pixel margin.
            x0=max(0,int(bx*RES/S)-1);z0=max(0,int(bz*RES/S)-1);x1=min(RES,int(BX*RES/S)+3);z1=min(RES,int(BZ*RES/S)+3)
            im=Image.new('L',(x1-x0,z1-z0));draw=ImageDraw.Draw(im);draw.polygon([(x*RES/S-x0,z*RES/S-z0) for x,z in rr],fill=255)
            for hole in q.interiors:draw.polygon([(x*RES/S-x0,z*RES/S-z0) for x,z,*_ in hole.coords],fill=0)
            m=np.asarray(im)>0
            if not m.any() or np.any((np.asarray(im.filter(ImageFilter.MaxFilter(3)))>0)&(blocked[z0:z1,x0:x1]>0)):continue
            picked=(q,rr,m,x0,z0,x1,z1);break
        if picked is None:counts['ecartes_emprise_ou_collision']+=1;continue
        q,rr,m,x0,z0,x1,z1=picked;holes=[[(float(x),float(z)) for x,z,*_ in hole.coords[:-1]] for hole in q.interiors]
        # Keep the building at the compressed terrain level, but preserve most height.
        floor=max(terr.h(tx+x,tz+z) for x,z in rr)
        if floor<-.12:counts['ecartes_eau']+=1;continue
        h=clamp(float(d.get('hauteur_m') or 3.2)*.80,2.4,48);top=floor+h
        try:rooftris=earcut([Vec2(*p) for p in rr],[[Vec2(*p) for p in v] for v in holes if len(v)>=3])
        except Exception:counts['geometrie_invalide']+=1;continue
        if not rooftris:continue
        wc=col(palette(d,st));rc,source=roof_color(d);rc=col(rc or (135,139,135))
        for ring in [rr]+holes:
            for a,b in zip(ring,ring[1:]+ring[:1]):
                length=math.dist(a,b)
                if length<.03:continue
                ba=terr.h(tx+a[0],tz+a[1])-.12;bb=terr.h(tx+b[0],tz+b[1])-.12
                quad(mesh,(a[0],ba,a[1]),(b[0],bb,b[1]),(b[0],top,b[1]),(a[0],top,a[1]),wc,st,[(0,ba-floor),(length,bb-floor),(length,h),(0,h)])
        for a,b,c in rooftris:tri(mesh,(a.x,top,a.y),(b.x,top,b.y),(c.x,top,c.y),rc,4)
        occ[z0:z1,x0:x1][m]=3;blocked[z0:z1,x0:x1][m]=255;n+=1;counts['retenus']+=1
        if source:counts['toiture_'+source]+=1
        if name:
            p=q.centroid;names.append([tx+p.x,tz+p.y,str(name)[:90],role]);counts['nommes']+=1
    return mesh,names,counts
def best_spawn(roadmeta,occ,terr,tx,tz,original):
    pts=[];goal=(original[0]/3-tx,original[1]/3-tz) if original else (S/2,S/2)
    for r in roadmeta:
        if not r['a']:continue
        for a,b in zip(r['p'],r['p'][1:]):
            x,z=(a[0]+b[0])/2,(a[1]+b[1])/2
            if not (2<x<S-2 and 2<z<S-2) or math.dist(a,b)<.1:continue
            if occ[int(z*RES/S),int(x*RES/S)]!=2 or terr.h(tx+x,tz+z)<-.12:continue
            pts.append((math.hypot(x-goal[0],z-goal[1]),[tx+x,tz+z,math.atan2(b[0]-a[0],-(b[1]-a[1]))]))
    return min(pts,key=lambda x:x[0])[1] if pts else None
def process_tile(k,meta,terr,routes,bridge_segs,db,out,cap,texsize):
    tx,tz=origin(k);folder=out/'tiles'/k;folder.mkdir(parents=True,exist_ok=True)
    grid=terr.grid(k);f32(folder/'height.f32',grid)
    rd,occ,roadmeta=generate(tx,tz,terr.h,routes)
    packed(folder/'roads.q16',rd)
    bridge=Image.new('L',(RES,RES));dr=ImageDraw.Draw(bridge)
    for x,z,y,X,Z,Y,w,_ in bridge_segs:
        dr.line(((x-tx)*RES/S,(z-tz)*RES/S,(X-tx)*RES/S,(Z-tz)*RES/S),fill=255,width=math.ceil(2*(w+1)*RES/S))
    bm,names,stats=buildings(db,k,occ,np.asarray(bridge),terr,cap)
    packed(folder/'buildings.q16',bm);save(folder/'lieux.json',names);occ.tofile(folder/'occupancy.bin')
    # Reuse actual vegetation locations, with 1 tree per 7 m cell and no new obstacles.
    raw=np.fromfile(terr.src/'tiles'/k/'trees.f32',dtype='<f4')
    if raw.size%5 or not np.isfinite(raw).all():raise ValueError('Végétation source invalide : '+k)
    occupied=set();trees=[];forbidden=np.asarray(Image.fromarray(np.maximum(occ>0,np.asarray(bridge)>0).astype(np.uint8)*255).filter(ImageFilter.MaxFilter(5)))>0
    for x,y,z,h,r in raw.reshape(-1,5):
        x,z=float(x)/3,float(z)/3
        if not(0<=x<S and 0<=z<S) or forbidden[int(z*RES/S),int(x*RES/S)]:continue
        cell=(int(x/7),int(z/7))
        if cell in occupied:continue
        yy=terr.h(tx+x,tz+z)
        if yy<.08:continue
        occupied.add(cell);trees.extend((x,yy,z,float(h)*.8,float(r)))
    f32(folder/'trees.f32',trees)
    with Image.open(terr.src/'tiles'/k/'ortho.jpg') as im:
        im.convert('RGB').resize((texsize,texsize),Image.Resampling.LANCZOS).save(folder/'ortho.jpg',quality=78,optimize=True)
    spawn=best_spawn(roadmeta,occ,terr,tx,tz,meta.get('spawn'))
    result=dict(id=k,x=tx,z=tz,spawn=spawn,mountain=meta.get('mountain',False),counts=dict(roads=len(roadmeta),roadVertices=len(rd)//36,buildings=stats['retenus'],buildingVertices=len(bm)//9,trees=len(trees)//5),stats=dict(stats))
    save(folder/'tile.json',result)
    return result
def validate_tile(folder,t):
    c=t['counts']
    for n,size in [('height.f32',101*101*4),('roads.q16',c['roadVertices']*14),('buildings.q16',c['buildingVertices']*14),('trees.f32',c['trees']*20),('occupancy.bin',RES*RES)]:
        if (folder/n).stat().st_size!=size:raise ValueError('Secteur de reprise invalide : '+str(folder/n))
    for n in ('ortho.jpg','lieux.json'):
        if not (folder/n).is_file():raise ValueError('Secteur incomplet : '+str(folder))
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--project',type=Path,default=Path.home()/'Downloads/TRACE_Guadeloupe3D_Monde');p.add_argument('--sources',type=Path,default=Path.home()/'Guadeloupe3D');p.add_argument('--catalogue',type=Path);p.add_argument('--output',type=Path);scope=p.add_mutually_exclusive_group();scope.add_argument('--pilote',action='store_true');scope.add_argument('--secteurs',nargs='+');p.add_argument('--max-batiments',type=int,default=260);p.add_argument('--texture',type=int,choices=(256,512,768),default=512);p.add_argument('--routes-geojson',type=Path,help=argparse.SUPPRESS);a=p.parse_args()
    src=a.project.expanduser().resolve()/'site/world';root=a.sources.expanduser().resolve();cat=(a.catalogue or root/'export/TRACE_identification_batiments/catalogue.sqlite').expanduser().resolve();ign=root/'routes/routes_ign.gpkg'
    output=(a.output or Path.home()/'Downloads'/('TRACE_Guadeloupe_1-3_Pilote' if a.pilote or a.secteurs else 'TRACE_Guadeloupe_1-3')).expanduser().resolve()
    project=src.parent.parent
    if output==project or project in output.parents or output in project.parents:raise ValueError('Destination doit être indépendante du monde 1:1.')
    if not 30<=a.max_batiments<=1000:raise ValueError('Max bâtiments : 30 à 1000.')
    m=load(src/'manifest.json')
    if m.get('format')!='TRACE-WORLD-1' or m.get('origin_EN')!=[E,N] or m.get('tileSize')!=1000:raise ValueError('Monde 1:1 incompatible.')
    metas={t['id']:t for t in m['tiles']};ids=set(metas)
    if not ids:raise ValueError('Monde source vide.')
    road=load(src/'road_patch/index.json');styles=load(src/'building_style/index.json')
    if road.get('format')!='TRACE-ROADS-1' or not ids<=set(road['tiles']):raise ValueError('Correctif routes incomplet.')
    if styles.get('format')!='TRACE-BUILDING-STYLE-1' or not ids<=set(styles['tiles']):raise ValueError('Correctif bâtiments incomplet.')
    if not cat.is_file():raise ValueError('Catalogue absent : '+str(cat))
    wanted=ids
    if a.pilote:
        s=m['destinations']['lamentin'];i,j=int(s[0]/1000),int(s[1]/1000)
        wanted={f'{x}_{z}' for x in range(i-1,i+2) for z in range(j-1,j+2)} & ids
    if a.secteurs:wanted=set(a.secteurs)
    if not wanted or not wanted<=ids:raise ValueError('Secteurs invalides.')
    sig=dict(version=VERSION,encoding='Q16-14',source=digest(src/'manifest.json'),road=digest(src/'road_patch/index.json'),styles=digest(src/'building_style/index.json'),bridge=digest(src/'bridge_patch/surface.json'),catalogue=stat(cat),ign=stat(a.routes_geojson or ign),max=a.max_batiments,texture=a.texture,sections=sorted(wanted))
    output.mkdir(parents=True,exist_ok=True);marker=output/'generation.json'
    if marker.exists():
        if load(marker)!=sig:raise ValueError('Destination existante avec paramètres différents. Choisir --output différent.')
    elif any(output.iterdir()):raise ValueError('Destination non vide : aucune modification.')
    else:save(marker,sig)
    lock=output/'generation.lock';fd=os.open(lock,os.O_CREAT|os.O_EXCL|os.O_WRONLY);os.write(fd,str(os.getpid()).encode());os.close(fd)
    try:
        site=output/'site';world=site/'world';(world/'tiles').mkdir(parents=True,exist_ok=True)
        overview=np.fromfile(src/'overview.f32',dtype='<f4')
        if overview.size!=901*801 or not np.isfinite(overview).all():raise ValueError('Aperçu relief invalide.')
        overview=overview.reshape(801,901)/3;f32(world/'overview.f32',overview)
        with Image.open(src/'overview.jpg') as im:
            im.thumbnail((2048,2048));im.convert('RGB').save(world/'overview.jpg',quality=80,optimize=True)
        terr=Terrain(src,ids,overview);bridges,nbridge=bridge_overlay(src,world,terr,wanted)
        done={};todo=[]
        for k in sorted(wanted,key=lambda k:tuple(map(int,k.split('_')))):
            f=world/'tiles'/k/'tile.json'
            if f.exists():
                t=load(f);validate_tile(f.parent,t);done[k]=t
            else:todo.append(k)
        if a.routes_geojson:
            # Offline tests only: same original IGN schema and CRS.
            routeidx=collections.defaultdict(list)
            for f in load(a.routes_geojson)['features']:
                for k in todo:routeidx[k].append(f)
        else:routeidx=extract_routes(ign,set(todo)) if todo else {}
        start=time.monotonic()
        with sqlite3.connect(cat.as_uri()+'?mode=ro',uri=True) as db:
            meta=db.execute("SELECT value FROM meta WHERE key='signature'").fetchone()
            if not meta or json.loads(meta[0]).get('version')!='TRACE-BUILDINGS-1':raise ValueError('Catalogue incompatible.')
            for i,k in enumerate(todo,1):
                t=process_tile(k,metas[k],terr,routeidx.get(k,[]),bridges.get(k,[]),db,world,a.max_batiments,a.texture);done[k]=t
                validate_tile(world/'tiles'/k,t)
                print(f'[{len(done)}/{len(wanted)}] {k} | {t["counts"]["buildings"]} bâtiments | {t["counts"]["roadVertices"]//3} triangles route | {time.monotonic()-start:.0f} s',flush=True)
        entries=[done[k] for k in sorted(done)];spawns=[t['spawn'] for t in entries if t['spawn']]
        if not spawns:raise ValueError('Aucun départ routier valide.')
        dest={}
        for name,s in m.get('destinations',{}).items():
            dest[name]=min(spawns,key=lambda p:math.hypot(p[0]-s[0]/3,p[1]-s[1]/3))
        if 'lamentin' not in dest:dest['lamentin']=spawns[0]
        manifest=dict(format=VERSION,width=30000,depth=80000/3,tileSize=S,heightStep=STEP,origin_EN=[E,N],coverage=sorted(wanted),tiles=entries,destinations=dest,scale=3,meshEncoding='Q16-14')
        counts=collections.Counter();bcounts=collections.Counter()
        for t in entries:counts.update(t['counts']);bcounts.update(t['stats'])
        report=dict(version=VERSION,secteurs=len(entries),secteurs_source=len(ids),ponts_segments=nbridge,totaux=dict(counts),batiments=dict(bcounts),octets=sum(f.stat().st_size for f in world.rglob('*') if f.is_file()),note='Cartographie stylisée 1:3, bâtiments sélectionnés, hauteurs et relief adaptés; contrôle visuel nécessaire.')
        for name in ('game.js','index.html','style.css'):shutil.copy2(ROOT/'site'/name,site/name)
        save(world/'manifest.json',manifest);save(output/'rapport_13.json',report)
        print('TRACE 1:3 OK :',len(entries),'secteurs ; original 1:1 inchangé ;',output,flush=True)
    finally:lock.unlink(missing_ok=True)
if __name__=='__main__':
    try:main()
    except KeyboardInterrupt:print('Interruption. Relancer la même commande.',file=sys.stderr);sys.exit(130)
    except Exception as e:print('ERREUR :',e,file=sys.stderr);sys.exit(1)
