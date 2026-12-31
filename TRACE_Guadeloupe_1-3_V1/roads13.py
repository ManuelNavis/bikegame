import array, math, sys
import numpy as np
S=1000/3
RES=334
from PIL import Image, ImageDraw
def clamp(x,a,b):return max(a,min(b,x))
def rgba(c):return tuple(n/255 for n in c)
def lineparts(g):
    return [g['coordinates']] if g['type']=='LineString' else g['coordinates'] if g['type']=='MultiLineString' else []
PAVED={'Route à 1 chaussée','Route à 2 chaussées','Rond-point','Bretelle','Type autoroutier'}
def classify(p):
    nature=p.get('nature') or ''
    if p.get('fictif') or nature in ('Escalier','Bac ou liaison maritime'):return None
    asphalt=nature in PAVED or 'Route à' in nature
    fallback={'Type autoroutier':7.5,'Bretelle':4.,'Route à 2 chaussées':7.,'Route empierrée':3.5,'Sentier':1.2,'Chemin':1.8}
    try:w=float(p.get('largeur_de_chaussee') or 0)
    except (ValueError,TypeError):w=0
    if not math.isfinite(w) or w<=0:w=fallback.get(nature,5.5 if asphalt else 1.8)
    return asphalt,clamp(w,1,14)
def play_width(w,asphalt=True):
    return clamp(float(w)*.78,4.2 if asphalt else 1.7,11 if asphalt else 4.5)
def tri(mesh,a,b,c,color,kind):
    pts=[a,b,c]
    if kind in (1,2,8):
        if any(max(p[axis] for p in pts)<0 or min(p[axis] for p in pts)>S for axis in (0,2)):return
        if not all(0<=p[0]<=S and 0<=p[2]<=S for p in pts):
            for axis,limit,sign in ((0,0,1),(0,S,-1),(2,0,1),(2,S,-1)):
                clipped=[]
                for p,q in zip(pts,pts[1:]+pts[:1]):
                    pi=(p[axis]-limit)*sign>=0;qi=(q[axis]-limit)*sign>=0
                    if pi:clipped.append(p)
                    if pi!=qi:
                        f=(limit-p[axis])/(q[axis]-p[axis])
                        clipped.append(tuple(p[k]+(q[k]-p[k])*f for k in range(3)))
                pts=clipped
                if len(pts)<3:return
    for i in range(1,len(pts)-1):
        for p in (pts[0],pts[i],pts[i+1]):mesh.extend([*p,*color,0,0,kind])
def quad(mesh,a,b,c,d,color,kind):
    tri(mesh,a,b,c,color,kind);tri(mesh,a,c,d,color,kind)
def generate(tx,tz,h_global,routes):
    def h(x,z):return h_global(tx+x,tz+z)
    def local(p):return ((float(p[0])-625000)/3-tx,(1830000-float(p[1]))/3-tz)
    def inbounds(pts,margin=15):
        return bool(pts and min(p[0] for p in pts)<S+margin and max(p[0] for p in pts)>-margin and min(p[1] for p in pts)<S+margin and max(p[1] for p in pts)>-margin)
    paved=Image.new('L',(RES,RES),0);other=Image.new('L',(RES,RES),0)
    draw_paved=ImageDraw.Draw(paved);draw_other=ImageDraw.Draw(other)
    mesh=array.array('f'); roadmeta=[]
    for f in routes:
        p=f['properties'];nature=p.get('nature','') or ''
        c=classify(p)
        if c is None:continue
        asphalt,width=c
        width=play_width(width,asphalt)
        try:bridge=float(p.get('position_par_rapport_au_sol') or 0)>0
        except (ValueError,TypeError):bridge=False
        level=str(p.get("position_par_rapport_au_sol") or "").lower()
        if bridge or any(v in level for v in ("pont","viaduc","surélev")):continue
        if level.startswith("-") or "tunnel" in level or "souterrain" in level:continue
        lift=.20 if asphalt else .20
        for part in lineparts(f['geometry']):
            pts=[(*local(a),float(a[2]) if len(a)>2 and a[2] is not None else -1000) for a in part]
            if not inbounds(pts):continue
            pts=[a for i,a in enumerate(pts) if i==0 or math.hypot(a[0]-pts[i-1][0],a[1]-pts[i-1][1])>.03]
            if len(pts)<2:continue
            # Arrondir les angles courts, sans déplacer le centre de plus de 0,7 m.
            if len(pts)>2:
                rounded=[pts[0]]
                for a,b,c in zip(pts,pts[1:],pts[2:]):
                    la=math.hypot(b[0]-a[0],b[1]-a[1]);lb=math.hypot(c[0]-b[0],c[1]-b[1])
                    cut=min(.8,la*.18,lb*.18)
                    if cut<.08:rounded.append(b);continue
                    p0=tuple(b[j]+(a[j]-b[j])*cut/la for j in range(3));p2=tuple(b[j]+(c[j]-b[j])*cut/lb for j in range(3))
                    for t in (0,.5,1):
                        rounded.append(tuple((1-t)**2*p0[j]+2*t*(1-t)*b[j]+t*t*p2[j] for j in range(3)))
                rounded.append(pts[-1]);pts=rounded
            roadmeta.append({'p':[[round(a[0],1),round(a[1],1)] for a in pts],'w':round(width,1),'a':asphalt})

            # adaptive subdivision to conform to actual 5 m terrain
            samples=[]
            for a,b in zip(pts,pts[1:]):
                length=math.hypot(b[0]-a[0],b[1]-a[1])
                # Finer samples only when the terrain is irregular along the segment.
                if length>3.0:
                    za,zb=h(a[0],a[1]),h(b[0],b[1])
                    zm=h((a[0]+b[0])/2,(a[1]+b[1])/2)
                    step=2.0 if abs(zm-(za+zb)/2)>.35 or abs(zb-za)/length>.18 else 3.5
                else:step=3.5
                n=max(1,math.ceil(length/step))
                for i in range(n):
                    t=i/n;samples.append(tuple(a[j]+(b[j]-a[j])*t for j in range(3)))
            samples.append(pts[-1])
            col=rgba((72,75,76) if asphalt else (137,118,86))
            distance_along=[0.]
            for a,b in zip(samples,samples[1:]):distance_along.append(distance_along[-1]+math.hypot(a[0]-b[0],a[1]-b[1]))
            def surf(x,z,alt,raise_y=.18):
                ground=h(x,z)
                return (x,max(ground,alt) + raise_y if bridge and -20<alt<2000 and alt-ground<35 else ground+raise_y,z)
            for i,a in enumerate(samples[:-1]):
                b=samples[i+1]; dx=b[0]-a[0];dz=b[1]-a[1];l=math.hypot(dx,dz)
                if l<.05:continue
                if max(a[0],b[0])<-15 or min(a[0],b[0])>S+15 or max(a[1],b[1])<-15 or min(a[1],b[1])>S+15:continue
                nx=-dz/l; nz=dx/l
                # tangent averaging at corners reduces gaps
                def lateral(j,cc):
                    v=samples[j];a=samples[max(0,j-1)];b=samples[min(len(samples)-1,j+1)]
                    dx1,dz1=v[0]-a[0],v[1]-a[1];dx2,dz2=b[0]-v[0],b[1]-v[1]
                    l1,l2=math.hypot(dx1,dz1),math.hypot(dx2,dz2)
                    if l1<.001:dx1,dz1,l1=dx2,dz2,l2
                    if l2<.001:dx2,dz2,l2=dx1,dz1,l1
                    n1=(-dz1/max(.001,l1),dx1/max(.001,l1));n2=(-dz2/max(.001,l2),dx2/max(.001,l2))
                    mx,mz=n1[0]+n2[0],n1[1]+n2[1];ml=math.hypot(mx,mz)
                    if ml<.01:return n2[0]*cc,n2[1]*cc
                    mx,mz=mx/ml,mz/ml
                    scale=min(1.25,1/max(.1,mx*n2[0]+mz*n2[1]))
                    return mx*cc*scale,mz*cc*scale
                def edge(j,offset,raise_y=lift):
                    v=samples[j];ex,ez=lateral(j,offset)
                    return surf(v[0]+ex,v[1]+ez,v[2],raise_y)
                def roadquad(a,b,c,d,col,kind):
                    quad(mesh,a,b,c,d,col,kind)
                # Raster follows the actual ribbon instead of a separate wide centerline.
                mask=draw_paved if asphalt else draw_other
                mask.polygon([(q[0]*RES/S,q[2]*RES/S) for q in (edge(i,-width/2),edge(i,width/2),edge(i+1,width/2),edge(i+1,-width/2))],fill=255)
                # Subdiviser la largeur afin de mieux épouser la triangulation du MNT.
                n=2
                for k in range(n):
                    lo=-width/2+width*k/n;hi=-width/2+width*(k+1)/n
                    roadquad(edge(i,lo),edge(i,hi),edge(i+1,hi),edge(i+1,lo),col,1)
                d=distance_along[i]
                mark=asphalt and width>=5 and d>6 and d<distance_along[-1]-7
                if asphalt and not bridge:
                    shoulder=.65 if p.get('urbain') and width>=5 else .38
                    sc=rgba((150,146,130) if p.get('urbain') and width>=5 else (112,102,81))
                    for sign in (-1,1):
                        e=sign*width/2;f=e+sign*shoulder
                        quad(mesh,edge(i,e,.17),edge(i,f,.10),edge(i+1,f,.10),edge(i+1,e,.17),sc,8)
                if mark and d%10<3.6 and nature!='Bretelle':
                    roadquad(edge(i,-.055,lift+.055),edge(i,.055,lift+.055),edge(i+1,.055,lift+.055),edge(i+1,-.055,lift+.055),rgba((231,229,212)),2)
                if mark and width>=6.5:
                    for side in (-1,1):
                        e=side*(width/2-.20)
                        roadquad(edge(i,e-.045,lift+.055),edge(i,e+.045,lift+.055),edge(i+1,e+.045,lift+.055),edge(i+1,e-.045,lift+.055),rgba((224,223,208)),2)
                # junction caps maintain coverage at polyline endpoints
                if asphalt and (i==0 or i==len(samples)-2):
                    j=i if i==0 else i+1
                    v=samples[j];r=width*.48
                    center=surf(v[0],v[1],v[2],lift)
                    mask.ellipse(tuple(q*RES/S for q in (v[0]-r,v[1]-r,v[0]+r,v[1]+r)),fill=255)
                    for k in range(8):
                        aa=k*math.tau/8;bb=(k+1)*math.tau/8
                        tri(mesh,center,surf(v[0]+math.cos(aa)*r,v[1]+math.sin(aa)*r,v[2],lift),surf(v[0]+math.cos(bb)*r,v[1]+math.sin(bb)*r,v[2],lift),col,1)
    occ=np.zeros((RES,RES),np.uint8)
    occ[np.asarray(other)>0]=1;occ[np.asarray(paved)>0]=2
    if sys.byteorder!='little':mesh.byteswap()
    return mesh.tobytes(),occ,roadmeta
