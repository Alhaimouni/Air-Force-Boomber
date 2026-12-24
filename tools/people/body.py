from pk import *
BM,BA=pack('base.pack'); TM,TA=pack('targets.pack')
P0=BA['positions'].reshape(-1,3).astype(float)
def dec(lo,hi): return (lo.astype(np.uint16)|(hi.astype(np.uint16)<<8)).astype(np.int16).astype(float)
def target(n):
    o,c,s=TM['targets'][n]; sl=slice(o,o+c)
    return np.cumsum(TA['idx'][sl].astype(int)), np.stack([np.cumsum(dec(TA[a+'lo'][sl],TA[a+'hi'][sl]).astype(int)).astype(np.int16).astype(float) for a in 'xyz'],1)*s
def morph(P,ws):
    P=P.copy()
    for n,w in ws.items():
        if w: i,d=target(n); np.add.at(P,i,d*w)
    return P
def fit(P,name):
    m,a=pack('proxies/'+name+'.pack'); r=a['refs'].reshape(-1,3); w=a['weights'].reshape(-1,3); o=a['offsets'].reshape(-1,3).astype(float)
    s=[abs(P[q[0]][i]-P[q[1]][i])/q[2] for i,q in enumerate(m['scale'])]
    return m,a,(P[r]*w[:,:,None]).sum(1)+o*np.array(s),r,w
def tris(a):
    out=[];k=0
    fs=a.get('faceSizes'); fv=a['faceVerts']; fu=a['faceUVs']
    if fs is None: fs=np.full(len(fv)//4,4)
    pad=len(fv)==4*len(fs)
    for i,n in enumerate(int(q) for q in fs):
        s=4 if pad else n
        v=fv[k:k+s]; u=fu[k:k+s]; k+=s
        out.append((v[0],u[0],v[1],u[1],v[2],u[2])); 
        if n==4 and v[3]!=v[0]: out.append((v[0],u[0],v[2],u[2],v[3],u[3]))
    return np.array(out).reshape(-1,3,2)
