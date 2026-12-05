import sys, time, render3 as R
from PIL import Image
ts=[float(x) for x in sys.argv[2:]]
ims=[]
for t in ts:
    t0=time.time(); s=R.render_frame(int(round(t*R.FPS))); s.write_to_png('st/tmp.png')
    im=Image.open('st/tmp.png').convert('RGB').resize((432,768)); ims.append(im); print(t, round(time.time()-t0,2),flush=True)
cols=min(5,len(ims)); rows=(len(ims)+cols-1)//cols
sh=Image.new('RGB',(cols*432,rows*768))
for i,im in enumerate(ims): sh.paste(im,((i%cols)*432,(i//cols)*768))
sh.save(sys.argv[1])
