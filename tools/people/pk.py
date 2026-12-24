import struct,gzip,json,numpy as np
import os; A=os.environ.get('MH_ASSETS','assets').rstrip('/')+'/' # the assets folder of the npm package ara3d-data
def pack(f):
    d=open(A+f,'rb').read()
    if d[:2]==b'\x1f\x8b': d=gzip.decompress(d)
    n=struct.unpack('<I',d[4:8])[0]; h=json.loads(d[8:8+n]); o=8+n
    T={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Uint16Array':'<u2','Int16Array':'<i2','Int8Array':'i1','Int32Array':'<i4'}
    return h['meta'],{a['name']:np.frombuffer(d,T[a['type']],a['length'],o+a['offset']) for a in h['arrays']}
