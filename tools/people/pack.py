from people import *
def L(im): return np.asarray(im.convert('L')).astype(float)/255
def flat(tex,F,u,S,V): return raster(u[F[:,:,1]],F,S,V)
def cloth(kind,f,n,o):
    F=o['F'];u=o['uv'];S=1024; Pp=f['P']; R=o['R']; nrm=None
    if kind=='yoshi':
        c=comps(F); big=np.argmax(np.bincount(c)); F=F[c==big]; o['F']=F
    pos,m=flat(None,F,u,S,R[F[:,:,0]]); x,y,z=pos[...,0],pos[...,1],pos[...,2]; hip=Pp[J['upperleg01.L____head']].mean(0)[1]; neck=Pp[J['neck01____head']].mean(0)
    weave=1+.05*(noise(S,512,3)-.5)+.07*(noise(S,40,4)-.5)
    if kind=='pilot':
        g=L(load('outfit_male_casualsuit01.jpg',S)); blur=np.asarray(Image.fromarray((g*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(26)))/255.
        d=np.clip((g-blur)/np.maximum(blur,.12),-.5,.5); im=lin(OLIVE)*(1+.75*d)[...,None]*weave[...,None]
        torn=(y<-4.6)&(g>.36); im[torn]=lin(OLIVE)*.95
        sh=lambda a,q,k: im.__setitem__(Ellipsis,im*(1-k*a[...,None])+np.array(q)*k*a[...,None]); box=lambda x0,x1,y0,y1:np.maximum(np.maximum(x0-x,x-x1),np.maximum(y0-y,y-y1))
        front=z>np.where(y>0,.3,.0); e=lambda d,w:np.clip(1-np.abs(d)/w,0,1)
        sh(e(x,.055)*front*(y>hip-.3)*(y<neck[1]+.3),lin(0x2b2d20),.8); sh(e(x,.018)*front*(y>hip-.3),lin(0xb5a878),.75)
        ch=neck[1]-1.75
        for s in(-1,1):
            b=box(*sorted((s*.45,s*1.35)),ch-.8,ch+.35); sh(e(b,.035)*front,lin(0x23261a),.6); a=np.abs((y-(ch+.2))-s*(x-s*.9)*.35); sh(e(a,.03)*front*(b<0),lin(0xb5a878),.7)
            t=box(*sorted((s*.55,s*1.65)),hip-3.3,hip-1.9); sh(e(t,.035)*(z>0),lin(0x23261a),.6); sh(e(y-(hip-2.15),.03)*(z>0)*(t<0),lin(0xb5a878),.6)
        nm=box(.5,1.3,ch+.55,ch+.82)
        sh(((nm<0)&front).astype(float),lin(0x14150f),1); sh(((np.abs(nm+.03)<.012)&front).astype(float),lin(0xc9b25a),1); sh(((np.abs(y-(ch+.685))<.035)&(np.abs(x-.9)<.28)&(np.sin(x*46)>-.2)&front).astype(float),lin(0xc9b25a),.9)
        r=np.hypot(x+.9,y-(ch+.75)); sh(((r<.3)&front).astype(float),lin(0x20457f),1); sh((e(r-.28,.03)*front),lin(0xd6c070),1); sh(((np.abs(x+.9+(y-ch-.75)*.25)<.05)&(r<.2)&front).astype(float),lin(0xe8e8e8),1)
        A1=np.array([Pp[J['upperarm01.L____head']].mean(0),Pp[J['lowerarm01.L____head']].mean(0)]); c=A1[0]*.55+A1[1]*.45
        for s in(-1,1):
            r=np.hypot(y-c[1]-.05,z-c[2]); hit=(np.sign(x)==s)&(np.abs(x)>c[0]-.1)&(r<.36); top=hit&(np.abs(x)>c[0]+.0)
            sh(top.astype(float),lin(0x8d2b2b if s>0 else 0x2a3c66),1); sh((top&(r>.31)).astype(float),lin(0xd6c070),1); sh((top&(np.abs(y-c[1]-.05+(z-c[2])*.4*s)<.06)&(r<.25)).astype(float),lin(0xe8e2d0),1)
        nrm='outfit_male_casualsuit01_normal.jpg'
    elif kind=='haimouni':
        c=comps(F); jmp=np.zeros(len(F))
        for k in np.unique(c): jmp[c==k]=R[F[c==k][:,:,0]][...,1].mean()>hip+.6
        fl,_=raster(u[F[:,:,1]],F,S,np.repeat(jmp[:,None,None],3,1)); fl=fl[...,0]>.5
        src=np.asarray(load('outfit_male_casualsuit02.jpg',S)).astype(float); sd=L(load('outfit_male_casualsuit02_solid.jpg',S)); sd=sd/sd[m].mean()
        rib=1+.10*np.sin(np.arctan2(z,x)*150)*(np.abs(x)<2.0) ; low=y<(R[F[jmp>0][:,:,0]][...,1].min()+.55); knit=1+.05*np.sin(x*70)*np.sin(y*70)
        J1=lin(0x2c5743)*np.where(low,rib,knit)[...,None]*(sd**1.4)[...,None]*weave[...,None]
        im=np.where(fl[...,None],J1,src*np.array([.72,.78,.92])*.8); nrm='outfit_male_casualsuit02_normal.jpg'
    else:
        g=L(load('outfit_aethelraed_flapper_dress_solid.jpg',S)); im=lin(0xa82436)*(g/g[m].mean())[...,None]*weave[...,None]
    im=bleed(np.clip(im,0,255),m); I=Image.fromarray(np.clip(im,0,255).astype(np.uint8)); return I,nrm
def skin(kind,f,o,head):
    F=o['F']; src=np.asarray(Image.open(T+f['sk']).convert('RGB')).astype(float); hw=o['W'][F[:,:,0]][:,:,[GI['head'],GI['neck']]].sum(2).max(1); F=F[hw>.02] if head else F[hw<=.02]
    im,N=repack(F,o['uv'],src,1024 if head else 768,.9 if head else .62)
    H,Wd=im.shape[:2]; S=1024
    if f['him']:
        im=im*np.array([.86,.80,.74]); 
    else: im=im*np.array([.985,.94,.90])
    if head and f['him']: # stubble, where a beard grows
        q=N.copy(); pp=f['P'][F[:,:,0]]; pos=np.zeros((H,Wd,3))
        U2=np.stack([q[...,0],q[...,1]],-1); Smax=max(H,Wd); sc=np.array([Wd/Smax,H/Smax]); pr,mk=raster(U2*sc,F,Smax,pp); off=Smax-H; pos=pr[off:,:Wd]; mk=mk[off:,:Wd]
        x,y,z=np.abs(pos[...,0]),pos[...,1],pos[...,2]; P=f['P']; mouth=P[J['oris05____head']].mean(0) if 'oris05____head' in J else None; eye=P[J['eye.L____head']].mean(0); my=eye[1]-.78
        a=ss(eye[1]-.62,eye[1]-.85,y+np.clip(.62-z*.45,0,.4)*-.5)*ss(eye[1]-1.5,eye[1]-1.2,y)*ss(.12,.4,z-eye[2]+1.15); lips=np.exp(-((x/.3)**2+((y-my)/.1)**2)*1.2); a=a*(1-np.clip(lips*1.6,0,1)); r=np.random.RandomState(2).rand(H,Wd); d=a*(.30+.34*(r>.55)); im=np.where(mk[...,None],im*(1-d[...,None])+np.array([48,36,30])*d[...,None],im)
        f['dbg']=(mouth,eye)
    if head: # the hair grows out of the skin: short soft strands fade in towards the edge of the hair
        from scipy.spatial import cKDTree
        h=f['O'][f['names'][2]]; Hv=h['R'][h['F'][:,:,0]].astype(float); Hv=np.concatenate([Hv.reshape(-1,3),Hv.mean(1),(Hv[:,0]+Hv[:,1])/2,(Hv[:,1]+Hv[:,2])/2,(Hv[:,0]+Hv[:,2])/2]); Smax=max(H,Wd); sc=np.array([Wd/Smax,H/Smax]); pr,mk=raster(N*sc,F,Smax,f['P'][F[:,:,0]]); off=Smax-H; pr=pr[off:,:Wd]; mk=mk[off:,:Wd]>0
        d=np.full((H,Wd),9.); d[mk]=cKDTree(Hv).query(pr[mk])[0]; eye=f['P'][J['eye.L____head']].mean(0); up=ss(eye[1]+.25,eye[1]+.5,pr[...,1]) if not f['him'] else np.maximum(ss(eye[1]+.35,eye[1]+.6,pr[...,1]),ss(eye[2]-.75,eye[2]-1.0,pr[...,2])*ss(eye[1]-1.3,eye[1]-1.0,pr[...,1]))
        r=np.random.RandomState(4).rand(H,Wd); st=np.asarray(Image.fromarray((r*255).astype(np.uint8)).resize((Wd,H//5),Image.BILINEAR).resize((Wd,H),Image.BICUBIC)).astype(float)/255; a=np.clip((1-ss(.0,.13,d+(st-.5)*.12))*up,0,1)[...,None]*.88
        im=im*(1-a)+(np.array([24,18,15]) if f['him'] else np.array([62,38,26]))*a
    msk=raster(N*np.array([Wd/max(H,Wd),H/max(H,Wd)]),F,max(H,Wd),np.zeros((len(F),3,1)))[1][max(H,Wd)-H:,:Wd]
    im=bleed(im,msk,10); return Image.fromarray(np.clip(im,0,255).astype(np.uint8)),F,N
def finish(kind,preview=None):
    f=fig(kind); O=f['O']; ps=[]; hip=f['X']['upperleg01.L'][1]
    base=min(o['V'][o['F'][:,:,0]][...,1].min() for o in O.values())
    def add(name,F,uv,o,im,**k): ps.append(dict(name=name,F=F,uv=uv,o=o,im=im,**k))
    cn=f['names'][0]; o=O[cn]
    if kind=='yoshi':
        k=o['V'][:,1]<hip; o['V'][k,1]=hip+(o['V'][k,1]-hip)*.80
        b=O['body']; yy=b['V'][b['F'][:,:,0]][...,1]; ax=np.abs(b['V'][b['F'][:,:,0]][...,0]); aw=b['W'][:,[GI[q] for q in('armL','foreL','handL','armR','foreR','handR','fingL','tipL','thumbL','fingR','tipR','thumbR')]].sum(1)[b['F'][:,:,0]].min(1); b['F']=b['F'][~((yy.min(1)>-4.3)&(yy.max(1)<hip+1.5)&(aw<.3))]
    im,nr=cloth(kind,f,cn,o); add('cloth',o['F'],o['uv'][o['F'][:,:,1]],o,im,nrm=nr)
    s=f['names'][1]; o=O[s]; F=o['F']
    si=load(s and O[s]['mat']['diffuse'],512).convert('RGB')
    if kind=='yoshi': # shoes without the socks
        c=comps(F); 
        sock=[k for k in np.unique(c) if o['R'][F[c==k][:,:,0]][...,1].max()>-6.4]; F=F[~np.isin(c,sock)]
        si=Image.fromarray(np.clip((np.asarray(si).astype(float).mean(2,keepdims=True)*1.5+22)*np.array([1.0,.22,.26]),0,255).astype(np.uint8))
    if f['him']: # dark socks
        q=np.asarray(si).astype(float); g=q.mean(2,keepdims=True); sat=(q.max(2,keepdims=True)-q.min(2,keepdims=True)); w=np.clip((g-105)/30,0,1)*np.clip((60-sat)/25,0,1); si=Image.fromarray((q*(1-w)+g*np.array([.17,.18,.2])*w).astype(np.uint8))
    add('shoes',F,o['uv'][F[:,:,1]],o,si)
    for h in(True,False): im,F,N=skin(kind,f,O['body'],h); add('head' if h else 'skin',F,N,O['body'],im,md=h)
    o=O[f['names'][2]]; hi=load(o['mat']['diffuse'],1024); A=np.asarray(hi).astype(float); g=A[...,:3].mean(2,keepdims=True); hc=np.array([.30,.235,.20])*g*1.15+np.array([10,8,7]) if f['him'] else A[...,:3]*np.array([.95,.86,.80])
    hi=Image.fromarray(np.concatenate([np.clip(hc,0,255),A[...,3:]],2).astype(np.uint8)); add('hair',o['F'],o['uv'][o['F'][:,:,1]],o,hi,alpha=1)
    # brows and lashes share one small sheet
    a,b=O[f['names'][3]],O[f['names'][4]]; sh=Image.new('RGBA',(512,512),(0,0,0,0)); UU=[]
    for i,q in enumerate((a,b)):
        t=load(q['mat']['diffuse'],512); uu=q['uv'][q['F'][:,:,1]]; y0,y1=max(0,uu[...,1].min()-.01),min(1,uu[...,1].max()+.01); c=t.crop((0,int((1-y1)*512),512,int((1-y0)*512))).resize((512,256),Image.LANCZOS); sh.paste(c,(0,256*i)); v=uu.copy(); v[...,1]=(uu[...,1]-y0)/(y1-y0)*.5+(.5 if i==0 else 0); UU.append(v)
    B=np.asarray(sh).astype(float); al=B[...,3:]; k=np.array([34,24,18]) if f['him'] else np.array([52,32,22]); sh=Image.fromarray(np.concatenate([np.ones_like(B[...,:3])*k,np.clip(al*1.15,0,255)],2).astype(np.uint8))
    nv=len(a['V']); Fb=b['F'].copy(); Fb[:,:,0]+=nv; m=dict(V=np.concatenate([a['V'],b['V']]),W=np.concatenate([a['W'],b['W']]),md={k:np.concatenate([a['md'][k],b['md'][k]]) for k in a['md']}); add('fur',np.concatenate([a['F'],Fb]),np.concatenate(UU),m,sh,alpha=1,md=True)
    o=O['eyes_high-poly']; ei=np.asarray(load('eyes_brown.png',1024).convert('RGB')).astype(float); g=ei.mean(2,keepdims=True); ei=ei*.55+g*.45; ei*=np.array([1,.93,.86]) if f['him'] else np.array([1.0,.95,.9]); 
    I=Image.fromarray(np.clip(ei,0,255).astype(np.uint8)); add('eyes',o['F'],o['uv'][o['F'][:,:,1]],o,I.resize((384,384),Image.LANCZOS))
    f['parts']=ps; f['base']=base; return f
if __name__=='__main__':
    import pickle
    k=sys.argv[1]; f=finish(k); pickle.dump(f,open(k+'.pkl','wb')); out=[]
    for p in f['parts']:
        n=k+'_'+p['name']+'.png'; p['im'].save('tex/'+n); F=p['F']; U=p['uv'].reshape(-1,2); G=np.stack([F[:,:,0],np.arange(len(U)).reshape(-1,3)],2)
        out.append(part(p['o']['V'],G,U,n,alpha=bool(p.get('alpha')),two=p['name'] not in('head','skin'),nrm=p.get('nrm'))); print(p['name'],len(F),p['im'].size)
    y=8.1 if f['him'] else 6.8; json.dump(dict(cols=4,view=dict(d=34,fov=32,y=.4),figs=[dict(parts=out),dict(parts=out,view=dict(a=.45,y=y,d=16,fov=14)),dict(parts=out,view=dict(a=0,y=y,d=16,fov=14)),dict(parts=out,view=dict(a=3.6))]),open(k+'.json','w'))
