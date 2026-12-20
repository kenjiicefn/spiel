from pathlib import Path
import struct,json,os
from Oberflaechen import settings
def align(data,fill=b'\0'):return data+fill*((-len(data))%4)
def chunk(t,data):return struct.pack('<I4s',len(data),t)+data
def finish(file):
 raw=file.read_bytes()
 size=struct.unpack_from('<I',raw,12)[0]
 g=json.loads(raw[20:20+size])
 if g['asset'].get('extras',{}).get('atelier'):return
 buf=bytearray(raw[28+size:])
 def add(data,target=None):
  idx=len(g['bufferViews']);v={'buffer':0,'byteLength':len(data),'byteOffset':len(buf)}
  if target:v['target']=target
  g['bufferViews'].append(v);buf.extend(align(data));return idx
 woodids=set()
 for j,m in enumerate(g.get('materials',[])):
  info=settings(m.get('name',''))
  if not info or m.get('alphaMode','OPAQUE')!='OPAQUE':continue
  kind,rough,metal=info;p=m.setdefault('pbrMetallicRoughness',{})
  if 'baseColorTexture' in p or 'metallicRoughnessTexture' in p:continue
  p.update(roughnessFactor=rough,metallicFactor=metal)
  if kind=='Holz':woodids.add(j)
 if woodids:
  image=len(g.setdefault('images',[]));texture=len(g.setdefault('textures',[]))
  g['images'].append(dict(mimeType='image/png',name='Eiche',bufferView=add(Path('Quellen/Eiche.png').read_bytes())))
  g['textures'].append(dict(source=image))
  for j in woodids:
   p=g['materials'][j]['pbrMetallicRoughness'];p['baseColorTexture']={'index':texture}
   f=p.get('baseColorFactor',[1.,1.,1.,1.]);p['baseColorFactor']=[min(1,x*y) for x,y in zip(f,[1.34,2.95,6.35,1])]
  seen={}
  def read(idx):
   a=g['accessors'][idx];v=g['bufferViews'][a['bufferView']]
   assert a['componentType']==5126 and a['type']=='VEC3'
   return [struct.unpack_from('<fff',buf,v.get('byteOffset',0)+a.get('byteOffset',0)+k*v.get('byteStride',12)) for k in range(a['count'])]
  for mesh in g['meshes']:
   for p in mesh['primitives']:
    if p.get('material') not in woodids:continue
    a=p['attributes'];key=(a['POSITION'],a.get('NORMAL'))
    if key not in seen:
     vs=read(key[0]);ns=read(key[1]) if key[1]!=None else [(0,1,0)]*len(vs)
     mi=list(map(min,zip(*vs)));ma=list(map(max,zip(*vs)))
     uv=bytearray()
     for pos,norm in zip(vs,ns):
      h=max(range(3),key=lambda j:abs(norm[j]));axes=[j for j in range(3) if j!=h]
      axes.sort(key=lambda j:mi[j]-ma[j])
      uv.extend(struct.pack('<ff',*[(pos[j]-mi[j])/max(.001,ma[j]-mi[j]) for j in axes]))
     seen[key]=len(g['accessors']);g['accessors'].append(dict(bufferView=add(uv,34962),componentType=5126,count=len(vs),type='VEC2'))
    a['TEXCOORD_0']=seen[key]
 g['asset'].setdefault('extras',{})['atelier']=True
 g['buffers'][0]['byteLength']=len(buf)
 body=chunk(b'JSON',align(json.dumps(g,separators=(',',':'),ensure_ascii=False).encode(),b' '))+chunk(b'BIN\0',buf)
 temp=file.with_suffix('.tmp');temp.write_bytes(struct.pack('<4sII',b'glTF',2,len(body)+12)+body);temp.replace(file)
if __name__=='__main__':
 for file in sorted(Path('GLB').glob('*.glb')):finish(file)
