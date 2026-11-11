import sys
sys.path.insert(0,'/home/user/spiel/proj/src')
import render
from PIL import Image
render.prepare_clips(__import__('timeline').build(6,'A')); render._init(6,'A','/home/user/spiel/proj/tag-06/audio/timing-A.json')
ep=render.EP
for s in ep['shots']: print(s['id'],round(s['t0'],1),round(s['dur'],1))
ts=[float(x) for x in sys.argv[2:]]
ims=[render.render_frame(ep,render.CAPS,t).resize((360,640)) for t in ts]
cols=6; rows=(len(ims)+cols-1)//cols
sh=Image.new('RGB',(360*cols,640*rows))
for i,im in enumerate(ims): sh.paste(im,((i%cols)*360,(i//cols)*640))
sh.save(sys.argv[1])
