import re,os
wood=set('a76b44 ce9d71 623f2a ac7046 925738 885132 a86b40 b87947 b27b51 945b37 ad724a b97c4a 977456 78492b 724123 64402a 6f4831 5a4635 bd976a 784128 b38354 6d4630 8d5b39 925634 815332 a36840 704327 704326 935f3e 936343'.split())
metal=set('d09b54 c8b596 dbab63 b89557 dcb570 d2a569 aabbbb b4c1be c1c5c6 c4cac8 9ea5a6 c6c6b7 cfa36a b9c3c0 bbbbbb d1cbc6 939697 adbfbb 69777b 899999 b3bbbd 788384 cfa771 667474 839891 777974 8b9296 aab4b6'.split())
cloth=set('94472f 22554f 2c6862 184940 296054 365762 b15d44 877459 427563 46516b 863f4e 365c51 b58747 59423b 42536b 926149 8c525a 2c3643 254037'.split())
def settings(name):
 r=re.search(r'[a-fA-F0-9]{6}',name)
 if not r:return None
 c=r.group().lower()
 if c in wood:return 'Holz',.45,0
 if c in metal:return 'Metall',.3,.77
 if c in cloth:return 'Stoff',.79,0
 if c in ('fff4da','fff0ce','fff1d2','fff4db','fff7e6','fff8ed','f8edd6'):return 'Glasur',.21,0
 if c in ('eee1c9','ece6d8','687574','b7ab96','cbbda9','eee3cc','d4c8ad'):return 'Putz',.81,0
 if '+' in name:return 'Lack',.26,.59
 if c in ('101113','202226','222729','1c2a2a','142329','1e2526','292b2e','434447'):return 'Gehäuse',.39,.09
 return 'Matt',.54,0
def polish():
 import bpy as b
 for m in list(b.data.materials):
  if not m.use_nodes or m.get('Finish') or not m.users:continue
  info=settings(m.name)
  if not info:continue
  typ,rough,met=info
  nodes=m.node_tree.nodes;link=m.node_tree.links.new
  p=nodes.get('Principled BSDF')
  if not p:continue
  q=p.inputs
  if q['Alpha'].default_value<.98 or q['Base Color'].is_linked:continue
  m['Finish']=typ;q['Roughness'].default_value=rough;q['Metallic'].default_value=met
  if typ=='Lack':q['Coat Weight'].default_value=.31
  if typ=='Stoff':q['Sheen Weight'].default_value=.19
  if typ in ['Matt','Glasur','Lack']:continue
  coord=nodes.new('ShaderNodeTexCoord');coord.location=(-1100,-40)
  if typ=='Holz':
   t=nodes.new('ShaderNodeTexImage');t.location=(-850,-60);t.image=b.data.images.load(os.path.abspath('Quellen/Eiche.png'),check_existing=True);t.projection='BOX';t.projection_blend=.16
   link(coord.outputs['Generated'],t.inputs[0])
   mix=nodes.new('ShaderNodeMixRGB');mix.location=(-420,300);mix.blend_type='MULTIPLY';mix.inputs[0].default_value=.45;mix.inputs[1].default_value=q['Base Color'].default_value;link(t.outputs[0],mix.inputs[2]);link(mix.outputs[0],q['Base Color'])
  else:
   t=nodes.new('ShaderNodeTexNoise');t.location=(-800,-60);t.inputs['Scale'].default_value=155 if typ=='Stoff' else 98;t.inputs['Detail'].default_value=2
   link(coord.outputs['Generated'],t.inputs[0])
  bump=nodes.new('ShaderNodeBump');bump.location=(-260,-230);bump.inputs['Strength'].default_value=.24;bump.inputs['Distance'].default_value=.00012 if typ in ['Gehäuse','Metall'] else .00085
  link(t.outputs[0],bump.inputs['Height']);link(bump.outputs[0],q['Normal'])
 b.ops.file.pack_all()
