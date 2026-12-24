import sys,os
from body import *
T=A+'textures/'
def man(P=None): return morph(P0,{'macrodetails/caucasian-male-young':1,'macrodetails/universal-male-young-averagemuscle-averageweight':1,'macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions':.6})
def woman(): return morph(P0,{'macrodetails/caucasian-female-young':1,'macrodetails/universal-female-young-averagemuscle-averageweight':.7,'macrodetails/universal-female-young-averagemuscle-minweight':.3,'macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions':.6})
UV=BA['uvs'].reshape(-1,2)
def part(V,F,uv,tex,**k):
    key={};pos=[];uvs=[];ix=[]
    for v,u in F.reshape(-1,2).tolist():
        q=key.get((v,u))
        if q is None: q=key[(v,u)]=len(pos); pos.append(V[v]); uvs.append(uv[u])
        ix.append(q)
    return dict(pos=np.round(np.array(pos),4).ravel().tolist(),uv=np.round(np.array(uvs),5).ravel().tolist(),idx=ix,tex=tex,src=[a for a,b in key],**k)
BF=np.concatenate([BA['faceVerts'].reshape(-1,4),BA['faceUVs'].reshape(-1,4)],1)
def body(P,dele,skin):
    ok=BA['regions']!=255; ok=ok.copy(); ok[np.array(sorted(dele),int)]=False
    q=BF[ok[BF[:,:4]].all(1)]
    F=[]
    for r in q: F+= [(r[0],r[4],r[1],r[5],r[2],r[6]),(r[0],r[4],r[2],r[6],r[3],r[7])]
    return part(P,np.array(F).reshape(-1,3,2),UV,skin)
def figure(P,skin,items):
    dele=set();out=[]
    for n,tex in items:
        m,a,V,r,w=fit(P,n); dele|=set(a['deleteVerts'].tolist()); mt=m.get('material') or {'diffuse':tex,'alpha':'opaque'}
        f=tris(a); u=a['uvs'].reshape(-1,2)
        if n.startswith('eyes_'): q=u[f[:,:,1]].mean(1); f=f[~((q[:,0]>.85)&(q[:,1]<.15))]
        out.append(part(V,f,u,tex or mt['diffuse'],alpha=mt['alpha']!='opaque',two=True,nrm=mt.get('normal'),name=n))
    return [body(P,dele,skin)]+out
