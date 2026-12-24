import sys,io,base64
from figs import *
from PIL import Image,ImageFilter
Image.MAX_IMAGE_PIXELS=None
A0=.49; BN={b['name']:b for b in BM['bones']}; J=BM['joints']; ORDER=[]
def _v(n):
    if n in ORDER: return
    p=BN[n]['parent']
    if p: _v(p)
    ORDER.append(n)
for n in BN: _v(n)
NB=[b['name'] for b in BM['bones']]
WM=np.zeros((len(P0),len(NB)))
for i in range(len(P0)):
    a,b=BA['wOff'][i],BA['wOff'][i+1]; WM[i,BA['wBone'][a:b]]=BA['wVal'][a:b]
WM/=np.maximum(WM.sum(1,keepdims=True),1e-9)
# the game's bones
GB=['hips','spine','chest','neck','head','armL','foreL','handL','thighL','shinL','footL','armR','foreR','handR','thighR','shinR','footR','toeL','toeR','fingL','tipL','thumbL','fingR','tipR','thumbR']
GI={n:i for i,n in enumerate(GB)}
def gmap(n):
    s='' ; m=n
    if n.endswith('.L') or n.endswith('.R'): s=n[-1]; m=n[:-2]
    if m in('root','pelvis'): return [('hips',1)]
    if m=='spine05': return [('hips',.55),('spine',.45)]
    if m in('spine04',): return [('spine',1)]
    if m=='spine03': return [('spine',.5),('chest',.5)]
    if m in('spine02','spine01','breast'): return [('chest',1)]
    if m=='clavicle': return [('chest',.92),('arm'+s,.08)]
    if m=='shoulder01': return [('chest',.5),('arm'+s,.5)]
    if m.startswith('upperarm'): return [('arm'+s,1)]
    if m=='lowerarm01': return [('fore'+s,1)]
    if m=='lowerarm02': return [('fore'+s,.75),('hand'+s,.25)]
    if m=='wrist' or m.startswith('metacarpal'): return [('hand'+s,1)]
    if m.startswith('finger1'): return [('thumb'+s,1)] if m!='finger1-1' else [('thumb'+s,.8),('hand'+s,.2)]
    if m.startswith('finger'): return [('fing'+s if m.endswith('-1') else 'tip'+s,1)]
    if m=='neck01': return [('chest',.35),('neck',.65)]
    if m=='neck02': return [('neck',1)]
    if m=='neck03': return [('neck',.6),('head',.4)]
    if m.startswith('upperleg'): return [('thigh'+s,1)]
    if m.startswith('lowerleg'): return [('shin'+s,1)]
    if m=='foot': return [('foot'+s,1)]
    if m.startswith('toe'): return [('toe'+s,1)]
    return [('head',1)]
MM=np.zeros((len(NB),len(GB)))
for i,n in enumerate(NB):
    for g,w in gmap(n): MM[i,GI[g]]+=w
GW=WM@MM
def nz(v): return v/np.linalg.norm(v)
def align(a,b):
    a,b=nz(a),nz(b); c=np.cross(a,b); d=a@b
    if np.linalg.norm(c)<1e-9: return np.eye(3)
    K=np.array([[0,-c[2],c[1]],[c[2],0,-c[0]],[-c[1],c[0],0]]); return np.eye(3)+K+K@K/(1+d)
def rot(ax,t):
    ax=nz(ax);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def basis(d,a): d=nz(d); a=nz(a-(a@d)*d); return np.stack([d,a,np.cross(d,a)],1)
def pose(P):
    jt=lambda n:P[J[n]].mean(0); H={b:jt(BN[b]['head']) for b in NB}; Tl={b:jt(BN[b]['tail']) for b in NB}
    R={};X={}; AD=[np.sin(A0),-np.cos(A0),0]
    for n in ORDER:
        p=BN[n]['parent']; G=R[p] if p else np.eye(3); X[n]=X[p]+G@(H[n]-H[p]) if p else H[n].copy(); s=n[-2:]; sd=1 if s=='.L' else -1; m=n[:-2]
        def to(v0,t): return align(G@v0,np.array(t,float))@G
        if s in('.L','.R'):
            ad=np.array([AD[0]*sd,AD[1],0])
            if m=='upperleg01': G=to(H['lowerleg01'+s]-H[n],[.022*sd,-1,.01])
            elif m=='lowerleg01': G=to(H['foot'+s]-H[n],[.016*sd,-1,-.045])
            elif m=='foot': v=H['toe2-1'+s]-H[n]; G=rot(np.array([0,1.,0]),np.arctan2(.13*sd,1)-np.arctan2(v[0],v[2]))
            elif m=='upperarm01': G=to(H['lowerarm01'+s]-H[n],ad)
            elif m=='lowerarm01': G=to(H['wrist'+s]-H[n],ad)
            elif m in('lowerarm02','wrist'):
                hd=H['finger3-1'+s]-H['wrist'+s]; ac=H['finger2-1'+s]-H['finger5-1'+s]; t=basis(ad,np.array([0,0,1.]))@basis(hd,ac).T
                if m=='wrist': G=t
                else:
                    q=t@G.T; e=np.array([0,0,1.]); u=q@e; u=u-(u@ad)*ad; an=np.arctan2(np.cross(e,u)@ad,e@u); G=rot(ad,an*.55)@G
            elif m.startswith('finger') and m[6]!='1':
                f=int(m[6]);k=int(m[8]); G=rot(np.array([0,0,1.]),-sd*np.radians([14,24,14][k-1]*(1+.13*(f-2))))@G
            elif m=='finger1-1': G=rot(np.array([0,0,1.]),-sd*.18)@rot(np.array([0,1.,0])*1.,sd*.12)@G
        R[n]=G
    def move(Q,W):
        V=np.zeros_like(Q)
        for i,n in enumerate(NB):
            w=W[:,i]; k=w>0; V[k]+=w[k,None]*((Q[k]-H[n])@R[n].T+X[n])
        return V
    return move,X
def islands(F):
    par={}
    def f(a):
        while par.setdefault(a,a)!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for t in F[:,:,1].tolist():
        a=f(t[0]); par[f(t[1])]=a; par[f(t[2])]=a
    return np.array([f(t) for t in F[:,0,1].tolist()])
def raster(uv,F3,S,attr): # per-texel attribute (positions); returns map and mask
    out=np.zeros((S,S,attr.shape[-1]));msk=np.zeros((S,S),bool)
    q=np.stack([uv[...,0]*S-.5,(1-uv[...,1])*S-.5],-1)
    for t in range(len(q)):
        a,b,c=q[t]; x0,y0=np.floor(q[t].min(0)).astype(int)-1; x1,y1=np.ceil(q[t].max(0)).astype(int)+1
        x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,S-1),min(y1,S-1)
        if x1<x0 or y1<y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(d)<1e-9: continue
        l1=((X-a[0])*(c[1]-a[1])-(Y-a[1])*(c[0]-a[0]))/d; l2=((b[0]-a[0])*(Y-a[1])-(b[1]-a[1])*(X-a[0]))/d; l0=1-l1-l2; k=(l0>-.02)&(l1>-.02)&(l2>-.02)
        if not k.any(): continue
        v=l0[...,None]*attr[t,0]+l1[...,None]*attr[t,1]+l2[...,None]*attr[t,2]; out[Y[k],X[k]]=v[k]; msk[Y[k],X[k]]=True
    return out,msk
def bleed(im,m,n=6):
    im=im.astype(float).copy(); m=m.copy()
    for _ in range(n):
        s=np.zeros_like(im);c=np.zeros(m.shape)
        for dy,dx in((0,1),(0,-1),(1,0),(-1,0)):
            mm=np.roll(m,(dy,dx),(0,1)); s+=np.roll(im,(dy,dx),(0,1))*mm[...,None]; c+=mm
        k=(~m)&(c>0); im[k]=s[k]/c[k][:,None]; m|=k
    im[~m]=im[m].mean(0); return im
def webp(im,q=82,alpha=False):
    b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6,alpha_quality=85); return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()

ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def comps(F): # connected pieces of cloth
    par={}
    def f(a):
        while par.setdefault(a,a)!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for t in F[:,:,0].tolist():
        a=f(t[0]); par[f(t[1])]=a; par[f(t[2])]=a
    return np.array([f(t) for t in F[:,0,0].tolist()])
def noise(S,k,seed=1):
    r=np.random.RandomState(seed); im=Image.fromarray((r.rand(k,k)*255).astype(np.uint8)).resize((S,S),Image.BICUBIC); return np.asarray(im)/255.
def load(f,S=None):
    im=Image.open(T+f)
    if S: im=im.convert('RGBA' if f.endswith('png') else 'RGB').resize((S,S),Image.LANCZOS)
    return im
def lin(h): return np.array([h>>16&255,h>>8&255,h&255],float)
def repack(F,uv,src,W,k=1.): # only the parts of the sheet that are used, moved together
    S=src.shape[0]; I=islands(F); U=uv[F[:,:,1]].copy(); box=[]
    for i in np.unique(I):
        q=U[I==i].reshape(-1,2); x0,y0=q.min(0)*S-4; x1,y1=q.max(0)*S+4; box.append([i,x0,y0,(x1-x0)*k,(y1-y0)*k])
    box.sort(key=lambda b:-b[4]); x=y=h=0; pos={}
    for i,x0,y0,w,hh in box:
        w,hh=int(np.ceil(w)),int(np.ceil(hh))
        if x+w>W: x=0;y+=h;h=0
        pos[i]=(x,y,x0,y0,w,hh); x+=w;h=max(h,hh)
    Hh=y+h; Hh=int(np.ceil(Hh/64)*64); out=np.zeros((Hh,W,3)); N=np.zeros_like(U); im=Image.fromarray(src.astype(np.uint8))
    for i,(x,y,x0,y0,w,hh) in pos.items():
        crop=im.transform((w,hh),Image.AFFINE,(1/k,0,x0,0,1/k,S-y0-hh/k),Image.BICUBIC); out[Hh-y-hh:Hh-y,x:x+w]=np.asarray(crop)
        m=I==i; N[m]=np.stack([(U[m][...,0]*S-x0)*k+x,(U[m][...,1]*S-y0)*k+y],-1)/[W,Hh]
    return out,N
