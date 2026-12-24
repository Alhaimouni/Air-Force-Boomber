import pickle
from pack import *
import __main__
def normals(V,F):
    n=np.zeros_like(V); a,b,c=V[F[:,0]],V[F[:,1]],V[F[:,2]]; q=np.cross(b-a,c-a)
    for i in range(3): np.add.at(n,F[:,i],q)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
class Out:
    def __init__(s): s.b=bytearray()
    def put(s,a):
        while len(s.b)%4: s.b.append(0)
        o=len(s.b); s.b+=a.tobytes(); return [o,a.size]
def export(kinds,dst):
    B=Out(); J_={}; IM={}
    for kind in kinds:
        f=pickle.load(open(kind+'.pkl','rb')); X=f['X']; y0=f['base']; sc=.1 if f['him'] else .1/.935
        cv=lambda p:[round(float(p[0]*sc),5),round(float((p[1]-y0)*sc),5),round(float(p[2]*sc),5)]
        d=J_[kind]=dict(at={'hips':cv((X['upperleg01.L']+X['upperleg01.R'])/2+[0,.35,0]),'spine':cv(X['spine04']),'chest':cv(X['spine02']),'neck':cv(X['neck01']),'head':cv(X['head']),**{g:cv(X[m]) for g,m in [('armL','upperarm01.L'),('foreL','lowerarm01.L'),('handL','wrist.L'),('thighL','upperleg01.L'),('shinL','lowerleg01.L'),('footL','foot.L'),('toeL','toe2-1.L'),('fingL','finger3-1.L'),('tipL','finger3-2.L'),('thumbL','finger1-2.L')]}},eye=cv(X['eye.L']),parts={})
        for p in f['parts']:
            n=p['name']
            if kind=='haimouni' and n not in('cloth','shoes'): d['parts'][n]='pilot'; continue
            o=p['o']; F=p['F']; V=o['V']; N=normals(V,F[:,:,0]); key={}; idx=[]; src=[]; uv=[]
            for t,tu in zip(F[:,:,0].tolist(),p['uv'].tolist()):
                for v,u in zip(t,tu):
                    k=(v,round(u[0]*8192),round(u[1]*8192)); q=key.get(k)
                    if q is None: q=key[k]=len(src); src.append(v); uv.append(u)
                    idx.append(q)
            src=np.array(src); P=np.array([cv(v) for v in V[src]]); lo=P.min(0); rg=np.maximum(P.max(0)-lo,1e-6)
            W=o['W'][src]; I=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,I,1); w/=w.sum(1,keepdims=True); wq=np.floor(w*255).astype(int); wq[:,0]+=255-wq.sum(1); I=np.where(wq>0,I,0)
            assert len(src)<65536
            e=dict(n=len(src),lo=lo.round(5).tolist(),rg=rg.round(5).tolist(),pos=B.put(np.round((P-lo)/rg*65535).astype('<u2')),nor=B.put(np.round(N[src]*127).astype('i1')),uv=B.put(np.round(np.clip(np.array(uv),0,1)*65535).astype('<u2')),si=B.put(I.astype('u1')),sw=B.put(wq.astype('u1')),ix=B.put(np.array(idx,'<u2')),alpha=int(bool(p.get('alpha'))),img=kind+'_'+n)
            if n=='cloth' and kind=='yoshi': # how the skirt settles when she sits is worked out in the game
                e['skirt']=1
            if p.get('md'):
                e['md']={}
                for k,D in o['md'].items():
                    q=D[src]*sc; nz_=np.where(np.abs(q).max(1)>1e-5)[0]; m=np.abs(q).max(); e['md'][k]=[B.put(nz_.astype('<u2')),B.put(np.round(q[nz_]/m*127).astype('i1')),round(float(m),6)]
            im=p['im']; IM[kind+'_'+n]=webp(im,80 if n!='hair' else 72)
            if p.get('nrm'): IM[kind+'_'+n+'_n']=webp(load(p['nrm'],512).convert('RGB'),70); e['nrm']=1
            d['parts'][n]=e; print(kind,n,e['n'],len(idx)//3,len(IM[kind+'_'+n])//1024,'KB')
    js='// People: bodies, faces, hair and clothes, built by tools/people from MakeHuman assets (CC0, public domain). Generated file, do not edit.\nG.PEOPLE = '+json.dumps(dict(bones=GB,who=J_,img=IM,bin=base64.b64encode(bytes(B.b)).decode()),separators=(',',':'))+';\n'
    open(dst,'w').write(js); print(len(js)//1024,'KB total, geometry',len(B.b)//1024)
if __name__=='__main__': export(['pilot','haimouni','yoshi'],sys.argv[1])
