"""Tests autonomes sans données utilisateur : largeur, seam, masque et Q16."""
import sys,tempfile, pathlib, math
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]))
import numpy as np
from roads13 import generate,play_width,S,RES
from generer_13 import packed,PACKED,sample,STEP
assert 4.2<=play_width(6,True)<=11
assert play_width(1,False)==1.7
assert abs(S*3-1000)<1e-8
# Synthetic IGN road crossing the boundary of adjacent sectors.
road={'properties':{'nature':'Route à 1 chaussée','largeur_de_chaussee':6,'position_par_rapport_au_sol':'0'},'geometry':{'type':'LineString','coordinates':[[625000+850,1830000-500],[625000+1150,1830000-500]]}}
h=lambda x,z: x*.03
r1,m1,_=generate(0,0,h,[road]);r2,m2,_=generate(S,0,h,[road])
row=int((500/3)*RES/S)
assert np.all(m1[row,-5:]==2) and np.all(m2[row,:5]==2)
w=np.count_nonzero(m1[:,RES-2]==2)*S/RES
assert 3.5<=w<=7.5,w
a=np.frombuffer(r1,dtype='<f4').reshape(-1,9)
assert np.all(a[:,0]>=-.0001) and np.all(a[:,0]<=S+.0001)
b=np.frombuffer(r2,dtype='<f4').reshape(-1,9)
assert np.all(b[:,0]>=-.0001) and np.all(b[:,0]<=S+.0001)
g=np.tile(np.arange(101)*STEP*.03,(101,1))
assert math.isclose(sample(g,10,10),.3,abs_tol=1e-6)
with tempfile.TemporaryDirectory() as d:
 p=pathlib.Path(d)/'q'
 packed(p,r1);q=np.fromfile(p,dtype=PACKED)
 assert p.stat().st_size==len(a)*14
 assert np.max(np.abs(q['pos']/np.array([64,32,64])-a[:,:3]))<=.016
 assert np.all(q['kind']==a[:,8])
print('OK : largeur, raccord, masque, pente et quantification Q16.')
