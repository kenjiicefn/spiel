from PIL import Image,ImageDraw,ImageFont
import math,random
random.seed(3)
def text(y,s,size,col,face='Sans-Bold'):
 d.text((256,y),s,font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVu'+face+'.ttf',size),fill=col,anchor='mm')
for i,(name,subtitle,c,weight) in enumerate([
 ('Hafer','BARISTA','#327786','1 L'),('Vollmilch','3,8 % FETT','#40567b','1 L'),('Sierra','ESPRESSO','#85351b','500 g'),('Monte','FILTERKAFFEE','#183e36','500 g'),('Weizen','TYPE 550','#b27224','1 kg'),('Dinkel','TYPE 630','#744434','1 kg')]):
 im=Image.new('RGB',(512,768),'#fff2d6');d=ImageDraw.Draw(im)
 d.rectangle((0,0,512,112),c);text(58,'K I E Z   /   N° 0'+str(i+1),32,'ivory')
 text(204,name,84,c,'Serif-Bold');text(294,subtitle,34,c)
 # The waves meet again at the side seams of the bag.
 for k in range(4):
  d.polygon([(x,[480,555,630,684][k]+(55 if k<3 else 12)*math.sin(x*math.tau/512+k*2)) for x in range(513)]+[(512,768),(0,768)], [c,'#deb073','#ffdb95',c][k])
 for j in range(3):
  x=176+j*80;y=432-44*(j%2)
  if i//2==1:
   d.ellipse((x-34,y-55,x+34,y+55),'#442116');d.line([(x+7*math.sin(a*.06),y+a) for a in range(-50,51)],'#d09956',5)
  else:
   d.line((x,y-50,x,y+80),'#703c1b',5)
   for a in range(5):
    u=x+(-12 if a%2 else 12);v=y-50+a*20
    d.ellipse((u-10,v-17,u+10,v+17),'#e79931','#703c1b',3)
 text(732,weight,39,'ivory')
 im.save('ware/pack%d.png'%i)
im=Image.new('RGB',(512,512),'#f8edd3');d=ImageDraw.Draw(im)
def p(a,r): return 256+math.cos(a)*r,256+math.sin(a)*r
for k in range(61):
 a=math.radians(135+k*4.5)
 d.line([p(a,218),p(a,183 if k%5==0 else 202)],'#a02d15' if k>49 else '#242424',6 if k%5==0 else 3)
 if k%10==0:d.text(p(a,147),str(k//5),font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',37),fill='#242424',anchor='mm')
text(345,'BAR',28,'#242424');d.line([p(0,0),p(0,198)],'#b73118',10);d.ellipse((237,237,275,275),'black')
im.save('ware/dial.png')
