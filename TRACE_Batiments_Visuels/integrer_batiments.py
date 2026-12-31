#!/usr/bin/env python3
"""TRACE : enrichissement visuel léger des maillages existants, sans régénération."""
import argparse, collections, hashlib, json, math, os, re, shutil, sqlite3, struct, sys, time, unicodedata, uuid
from pathlib import Path
import numpy as np
from shapely import from_wkb, points, distance, contains, boundary
from shapely.strtree import STRtree

ORIGINAL='4b4a3c2148d28b5ebfaf576861460298fb63a699a97a594eb22b9b7a5358e3ef'
FORMAT='TRACE-BUILDING-STYLE-1'
E,N=625000,1830000
PALETTES={
 9:[(233,219,186),(242,230,208),(209,226,209),(239,207,166),(228,197,199),(192,217,225),(230,229,213)],
 10:[(229,224,210),(216,218,216),(235,228,213),(214,223,227)],
 11:[(235,227,208),(227,227,220),(210,224,226),(239,221,183),(218,219,210)],
 12:[(165,174,177),(192,195,191),(182,187,190),(211,214,209)],
 13:[(235,226,206),(242,239,222),(220,220,211),(232,217,192)],
 14:[(224,220,205),(216,222,215),(238,229,213),(222,219,211)]
}
LABELS={9:'habitation_basse',10:'habitation_collective',11:'commerce_services',12:'industriel_agricole',13:'public_culte',14:'generique_non_identifie'}
def digest(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
    return h.hexdigest()
def load(p):return json.loads(p.read_text(encoding='utf-8'))
def save(p,obj):
    tmp=p.with_name(p.name+'.tmp');tmp.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'),allow_nan=False),encoding='utf-8');os.replace(tmp,p)
def norm(s):return ''.join(c for c in unicodedata.normalize('NFKD',str(s or '').lower()) if not unicodedata.combining(c))
def style(d):
    # Use declared usage/nature, not a guess based on a business name.
    u=norm(d.get('usage_ign') or d.get('usage_osm') or d.get('nature_ign') or d.get('usage'))
    if any(w in u for w in ('industri','entrepot','warehouse','agricol','farm','hangar','usine')):return 12
    if any(w in u for w in ('relig','church','chapel','public','mairie','ecole','school','hospital','education','sport','administratif','civic','government','university','college')):return 13
    if any(w in u for w in ('commercial','services','retail','shop','commerce','hotel','office','restaurant','bureau')):return 11
    if any(w in u for w in ('resident','house','apartments','habitat','maison','logement','detached','semidetached','terrace')):
        h=d.get('hauteur_m') or 0
        # The two level conventions remain distinct.
        lev=d.get('niveaux_osm');floor=d.get('etages_ign')
        return 10 if 'apartments' in u or (lev is not None and lev>=3) or (floor is not None and floor>=2) or h>=9 else 9
    return 14
def palette(d,kind):
    p=PALETTES[kind];ident=str(d.get('cleabs') or d.get('id_interne'))
    i=int(hashlib.sha256(ident.encode()).hexdigest()[:8],16)%len(p)
    return p[i]
def roof_color(d):
    # Prefer real apparent colour from imagery. OSM named colours are a fallback.
    col=d.get('couleur_toit_image') or {};rgb=col.get('rgb')
    if isinstance(rgb,list) and len(rgb)==3 and all(isinstance(v,(int,float)) and 0<=v<=255 for v in rgb):
        return tuple(min(248,max(13,round(v))) for v in rgb),'photo'
    raw=norm(d.get('couleur_toit_osm'))
    named={'red':(180,72,57),'brown':(125,87,64),'grey':(146,149,150),'gray':(146,149,150),'white':(240,239,234),'black':(44,45,46),'blue':(76,112,163),'green':(78,123,91),'orange':(208,120,63),'yellow':(231,207,107)}
    if raw in named:return named[raw],'osm'
    if re.fullmatch(r'#[0-9a-f]{6}',raw):return tuple(int(raw[i:i+2],16) for i in (1,3,5)),'osm'
    return None,None
def candidates(db,key):
    ix,iz=map(int,key.split('_'))
    keys=[f'{i}_{j}' for i in range(ix-1,ix+2) for j in range(iz-1,iz+2)]
    sql='SELECT r.geom,c.details FROM raw_ign r JOIN catalogue c ON r.id=c.id WHERE r.secteur IN ('+','.join('?'*len(keys))+')'
    gs=[];ds=[]
    for wkb,details in db.execute(sql,keys):
        g=from_wkb(wkb)
        if g.is_empty or not g.is_valid:continue
        d=json.loads(details);kind=style(d);roof,source=roof_color(d)
        ds.append((d,kind,palette(d,kind),roof,source));gs.append(g)
    return gs,ds
def patch_sector(mesh_path,db,key):
    raw=mesh_path.read_bytes()
    if len(raw)%108:raise ValueError('Maillage bâtiments invalide : '+key)
    arr=np.frombuffer(raw,dtype='<f4').reshape(-1,3,9);n=len(arr)
    out=np.zeros((n,4),dtype=np.uint8);stats=collections.Counter();stats['triangles']=n
    if not n:return b'TBS1'+struct.pack('<I',0),[],stats
    if not np.isfinite(arr).all():raise ValueError('Maillage non fini : '+key)
    gs,ds=candidates(db,key)
    if not gs:return b'TBS1'+struct.pack('<I',n)+out.tobytes(),[],stats
    gs=np.array(gs,dtype=object);bt=boundary(gs);tree=STRtree(gs);walls=STRtree(bt)
    x,z=map(int,key.split('_'));cent=arr[:,:,:3].mean(axis=1)
    ps=points(E+x*1000+cent[:,0].astype('float64'),N-z*1000-cent[:,2].astype('float64'))
    kind=arr[:,0,8].astype(int)
    matched=np.full(n,-1,dtype=np.int32)
    # Strict polygon containment for roof triangles; do not guess if overlapping.
    roofids=np.flatnonzero(kind==4)
    if len(roofids):
        rr=tree.query(ps[roofids],predicate='within')
        groups=collections.defaultdict(list)
        for i,k in zip(rr[0],rr[1]):groups[int(i)].append(int(k))
        for i,ls in groups.items():
            if len(ls)==1:matched[roofids[i]]=ls[0]
    # Match each facade centre to the IGN boundary; near-identical shared
    # boundaries stay unchanged. No nearest-building guess beyond 35 cm.
    wallids=np.flatnonzero(kind==3)
    if len(wallids):
        rr=walls.query(ps[wallids],predicate='dwithin',distance=.35)
        dd=distance(ps[wallids[rr[0]]],bt[rr[1]])
        groups=collections.defaultdict(list)
        for i,k,d in zip(rr[0],rr[1],dd):groups[int(i)].append((float(d),int(k)))
        for i,ls in groups.items():
            ls.sort()
            if len(ls)==1 or ls[1][0]-ls[0][0]>.09:matched[wallids[i]]=ls[0][1]
    used=set()
    for i,k in enumerate(matched):
        if k<0:continue
        d,st,wall,roof,source=ds[k];used.add(int(k))
        if kind[i]==3:
            out[i]=[*wall,st];stats['facades_modifiees']+=1
        elif kind[i]==4 and roof is not None:
            out[i]=[*roof,4];stats['toits_modifies']+=1;stats['toits_'+source]+=1
    stats['batiments_apparies']=len(used)
    for k in used:stats[LABELS[ds[k][1]]]+=1
    # Named buildings/occupants only; coordinates in the same game metric space.
    # Do not place labels for unmatched original meshes or for other sectors.
    names=[]
    for k in sorted(used):
        d=ds[k][0]
        if d.get('secteur')!=key:continue
        name=d.get('nom');role='Bâtiment'
        if not name:
            occ=d.get('occupants_osm') or [];erp=d.get('erp_ign') or []
            if len(occ)==1:name=occ[0].get('nom');role='Lieu OSM'
            elif len(erp)==1:name=erp[0].get('libelle');role='Établissement IGN'
        if isinstance(name,str) and name.strip() and isinstance(d.get('e'),(int,float)) and isinstance(d.get('n'),(int,float)):
            names.append([round(d['e']-E,1),round(N-d['n'],1),name.strip()[:90],role])
    stats['lieux_affichables']=len(names)
    return b'TBS1'+struct.pack('<I',n)+out.tobytes(),names,stats

def main():
    arg=argparse.ArgumentParser(description=__doc__);arg.add_argument('--project',type=Path,default=Path.home()/'Downloads/TRACE_Guadeloupe3D_Monde')
    arg.add_argument('--catalogue',type=Path,default=Path.home()/'Guadeloupe3D/export/TRACE_identification_batiments/catalogue.sqlite')
    scope=arg.add_mutually_exclusive_group();scope.add_argument('--tout',action='store_true');scope.add_argument('--secteurs',nargs='+')
    arg.add_argument('--restaurer',action='store_true');a=arg.parse_args()
    project=a.project.expanduser().resolve();site=project/'site';world=site/'world';game=site/'game.js';newgame=Path(__file__).with_name('game.js');backup=project/'sauvegarde_batiments_game.js'
    if not game.is_file():raise RuntimeError('Projet absent : '+str(project))
    if digest(game) not in (ORIGINAL,digest(newgame)):raise RuntimeError('Version du moteur inconnue. Aucun changement : transmettre game.js.')
    if a.restaurer:
        if not backup.is_file() or digest(backup)!=ORIGINAL:raise RuntimeError('Sauvegarde originale introuvable.')
        temp=site/'game.js.batiments.tmp';shutil.copy2(backup,temp);os.replace(temp,game);print('RESTAURATION OK — routes et ponts conservés, styles désactivés.');return
    if not (world/'bridge_patch/surface.json').is_file() or not (world/'road_patch/index.json').is_file():raise RuntimeError('Correctifs routes/ponts absents.')
    manifest=load(world/'manifest.json')
    if manifest.get('format')!='TRACE-WORLD-1' or manifest.get('origin_EN')!=[E,N] or manifest.get('tileSize')!=1000:raise RuntimeError('Monde incompatible.')
    ids={t['id'] for t in manifest['tiles']}
    if a.tout:wanted=ids
    elif a.secteurs:wanted=set(a.secteurs)
    else:
        spawn=manifest.get('destinations',{}).get('lamentin')
        if not spawn:raise RuntimeError('Départ Lamentin absent : préciser --secteurs.')
        x,z=math.floor(spawn[0]/1000),math.floor(spawn[1]/1000)
        wanted={f'{i}_{j}' for i in range(x-1,x+2) for j in range(z-1,z+2)} & ids
    if not wanted or not wanted<=ids or any(not re.fullmatch(r'\d+_\d+',k) for k in wanted):raise RuntimeError('Secteurs invalides/absents : '+str(wanted-ids))
    cat=a.catalogue.expanduser().resolve()
    if not cat.is_file():raise RuntimeError('Catalogue absent : '+str(cat))
    patch=world/'building_style';patch.mkdir(exist_ok=True);(patch/'tiles').mkdir(exist_ok=True)
    lock=patch/'en_cours.lock'
    try:fd=os.open(lock,os.O_CREAT|os.O_EXCL|os.O_WRONLY);os.write(fd,str(os.getpid()).encode());os.close(fd)
    except FileExistsError:raise RuntimeError('Un traitement est déjà en cours (ou verrou résiduel).')
    db=None
    try:
        db=sqlite3.connect(cat.as_uri()+'?mode=ro',uri=True)
        meta=db.execute("SELECT value FROM meta WHERE key='signature'").fetchone()
        if not meta or json.loads(meta[0]).get('version')!='TRACE-BUILDINGS-1':raise RuntimeError('Catalogue incompatible.')
        n=db.execute('SELECT COUNT(*) FROM catalogue').fetchone()[0];raw=db.execute('SELECT COUNT(*) FROM raw_ign').fetchone()[0]
        if not n or n!=raw:raise RuntimeError('Catalogue incomplet.')
        st=cat.stat();signature=[str(cat),st.st_size,st.st_mtime_ns,digest(world/'manifest.json')]
        idx=patch/'index.json'
        if idx.exists():
            p=load(idx)
            if p.get('format')!=FORMAT or p.get('source')!=signature:raise RuntimeError('Catalogue/monde différent. Ne pas réutiliser cette couche sans vérification.')
            done=p['tiles']
            for k,v in done.items():
                d=patch/'tiles'/k;src=world/'tiles'/k/'buildings.f32'
                if not (d/'style.bin').is_file() or (d/'style.bin').stat().st_size!=v['octets'] or not (d/'lieux.json').is_file() or src.stat().st_size!=v['mesh_bytes']:raise RuntimeError('Secteur de styles incomplet ou modifié : '+k)
        else:done={}
        todo=sorted(wanted-set(done),key=lambda k:tuple(map(int,k.split('_'))))
        if not backup.exists():shutil.copy2(game,backup)
        if digest(backup)!=ORIGINAL:raise RuntimeError('Sauvegarde moteur non conforme.')
        def checkpoint():save(idx,dict(format=FORMAT,source=signature,revision=uuid.uuid4().hex,tiles=done))
        start=time.monotonic()
        print('Secteurs sélectionnés :',', '.join(todo) if len(todo)<=12 else len(todo),flush=True)
        for i,key in enumerate(todo,1):
            src=world/'tiles'/key/'buildings.f32';data,names,stats=patch_sector(src,db,key)
            d=patch/'tiles'/key;d.mkdir(exist_ok=True)
            tmp=d/'style.tmp';tmp.write_bytes(data);os.replace(tmp,d/'style.bin');save(d/'lieux.json',names)
            done[key]={'octets':len(data),'mesh_bytes':src.stat().st_size,'stats':dict(stats)};checkpoint()
            print(f'[{i}/{len(todo)}] {key} | {stats["batiments_apparies"]} bâtiments | {stats["toits_modifies"]} triangles de toit | {len(data)/1024:.1f} Kio | {time.monotonic()-start:.0f} s',flush=True)
        if not idx.exists():checkpoint()
        stats=collections.Counter()
        for v in done.values():stats.update(v['stats'])
        save(patch/'rapport.json',{'secteurs':len(done),'total_secteurs':len(ids),'totaux':dict(stats),'style_octets':sum(v['octets'] for v in done.values()),'names_bytes':sum((patch/'tiles'/k/'lieux.json').stat().st_size for k in done),'notes':['Résultats de rapprochement avec les maillages, non un nouveau recensement.','Façades procédurales, couleurs de toit apparentes.','Géométrie, collisions et hauteurs du moteur inchangées.']})
        tmp=site/'game.js.batiments.tmp';shutil.copy2(newgame,tmp);os.replace(tmp,game)
        print('BATIMENTS VISUELS OK :',len(done),'secteurs actifs. Routes, ponts et tuiles originaux préservés.',flush=True)
    finally:
        if db:db.close()
        lock.unlink(missing_ok=True)
if __name__=='__main__':
    try:main()
    except KeyboardInterrupt:print('Interruption. Relancer la même commande pour reprendre.',file=sys.stderr);sys.exit(130)
    except Exception as e:print('ERREUR :',e,file=sys.stderr);sys.exit(1)
