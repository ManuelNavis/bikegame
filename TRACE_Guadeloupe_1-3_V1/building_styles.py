import hashlib,json,os,re,unicodedata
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
