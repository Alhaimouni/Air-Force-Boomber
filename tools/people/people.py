from build import *
OLIVE=0x5a6040
def fig(kind):
    him=kind!='yoshi'
    if him:
        P=morph(man(),{'macrodetails/caucasian-male-old':0,'chin/chin-width-incr':.25,'nose/nose-hump-incr':.3,'nose/nose-scale-depth-incr':.15,'cheek/l-cheek-bones-incr':.3,'cheek/r-cheek-bones-incr':.3,'head/head-fat-incr':.12,'mouth/mouth-angles-up':.35,'eyes/l-eye-height2-decr':.2,'eyes/r-eye-height2-decr':.2,'neck/neck-scale-horiz-incr':.3})
    else:
        P=morph(woman(),{'mouth/mouth-angles-up':.55,'head/head-oval':.4,'eyes/l-eye-scale-incr':.35,'eyes/r-eye-scale-incr':.35,'eyebrows/eyebrows-angle-up':.35,'chin/chin-width-decr':.4,'nose/nose-scale-horiz-decr':.3,'nose/nose-hump-decr':.4,'mouth/mouth-lowerlip-volume-incr':.3,'mouth/mouth-upperlip-volume-incr':.3,'cheek/l-cheek-volume-incr':.25,'cheek/r-cheek-volume-incr':.25})
    E='expression/units/caucasian/'
    MT={'blink':{E+'eye-left-closure':1,E+'eye-right-closure':1},'talk':{E+'mouth-open':.55},'smile':{E+'mouth-corner-puller':.7,E+'mouth-retraction':.25,E+'eye-left-slit':.25,E+'eye-right-slit':.25}}
    move,X=pose(P); MP={k:morph(P,v) for k,v in MT.items()}
    sk='skin_young_caucasian_male.jpg' if him else 'skin_young_caucasian_female.jpg'
    names=dict(pilot=['outfit_male_casualsuit01','shoes_shoes04','hair_short01','eyebrows_eyebrow001','eyelashes_eyelashes01'],haimouni=['outfit_male_casualsuit02','shoes_shoes01','hair_short01','eyebrows_eyebrow001','eyelashes_eyelashes01'],yoshi=['outfit_aethelraed_flapper_dress','shoes_shoes03','hair_long01','eyebrows_eyebrow010','eyelashes_eyelashes02'])[kind]
    dele=set(); O={}
    for n in names+['eyes_high-poly']:
        m,a,Q,r,w=fit(P,n); dele|=set(a['deleteVerts'].tolist()); W=np.einsum('ij,ijk->ik',w,WM[r]); W=np.maximum(W,0); W/=W.sum(1,keepdims=True); F=tris(a); u=a['uvs'].reshape(-1,2)
        if n.startswith('eyes_'): q=u[F[:,:,1]].mean(1); F=F[~((q[:,0]>.85)&(q[:,1]<.15))]
        if 'dress' in n:
            c=comps(F); 
            for k in np.unique(c): print('piece',k,(c==k).sum(),Q[F[c==k][:,:,0]].reshape(-1,3).min(0).round(1),Q[F[c==k][:,:,0]].reshape(-1,3).max(0).round(1))
            hy=X['upperleg01.L'][1]; HL=NB.index('upperleg01.L');HR=NB.index('upperleg01.R'); PV=NB.index('root')
            t=1-ss(-1.8,.6,Q[:,1]-P[J['upperleg01.L____head']].mean(0)[1]); lr=ss(-1.1,1.1,Q[:,0]); arm=np.abs(Q[:,0])>1.75+0*t; k=t>0; k&=~(arm&(Q[:,1]>0))
            N=np.zeros_like(W); N[:,HL]=t*lr*.9; N[:,HR]=t*(1-lr)*.9; kn=P[J['lowerleg01.L____head']].mean(0)[1]; b_=.62*(1-ss(kn-.9,kn+.35,Q[:,1])); SL=NB.index('lowerleg01.L');SR=NB.index('lowerleg01.R'); N[:,SL]=N[:,HL]*b_; N[:,SR]=N[:,HR]*b_; N[:,HL]*=1-b_; N[:,HR]*=1-b_; N+=W*(1-t)[:,None]; N[:,PV]+=.1*t; W[k]=N[k]/N[k].sum(1,keepdims=True)
        md={k:fit(mp,n)[2] for k,mp in MP.items()} if ('eyelash' in n or 'eyebrow' in n) else {}
        O[n]=dict(V=move(Q,W),W=W@MM,F=F,uv=u,mat=m.get('material'),R=Q,md={k:move(v,W)-move(Q,W) for k,v in md.items()})
    if him: # one body under both sets of clothes
        d2=set()
        for n in (['outfit_male_casualsuit02','shoes_shoes01'] if kind=='pilot' else ['outfit_male_casualsuit01','shoes_shoes04']): d2|=set(fit(P,n)[1]['deleteVerts'].tolist())
        dele&=d2
    else: dele={v for v in dele if P[v,1]>-4.0 or P[v,1]<-7.45}
    ok=BA['regions']!=255; ok[np.array(sorted(dele),int)]=False; q=BF[ok[BF[:,:4]].all(1)]
    F=np.array([f for r in q for f in ((r[0],r[4],r[1],r[5],r[2],r[6]),(r[0],r[4],r[2],r[6],r[3],r[7]))]).reshape(-1,3,2); V=move(P,WM)
    O['body']=dict(V=V,W=GW,F=F,uv=UV,R=P,md={k:move(v,WM)-V for k,v in MP.items()})
    return dict(P=P,X=X,O=O,names=names,sk=sk,him=him)
if __name__=='__main__':
    figs_=[]
    for k in ['pilot','haimouni','yoshi']:
        f=fig(k); ps=[]
        for n,o in f['O'].items():
            tex={'body':f['sk'],'eyes_high-poly':'eyes_brown.png'}.get(n) or o['mat']['diffuse']
            ps.append(part(o['V'],o['F'],o['uv'],tex,alpha='hair' in n or 'eye' in n and n!='eyes_high-poly',two=n!='body',nrm=(o.get('mat') or {}).get('normal')))
            print(k,n,len(o['F']),o['V'][o['F'][:,:,0]].reshape(-1,3).min(0).round(2),o['V'][o['F'][:,:,0]].reshape(-1,3).max(0).round(2))
        figs_+=[dict(parts=ps),dict(parts=ps,view=dict(y=8.0 if f['him'] else 6.7,d=9.5,fov=18,a=.45))]
    json.dump(dict(figs=figs_,cols=6,view=dict(d=34,fov=32,y=.4)),open('a.json','w'))
