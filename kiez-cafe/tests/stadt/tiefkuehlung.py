"""Blender 4.3. Freezer and separate glazed lid frame in metres."""
from pathlib import Path
exec(Path(__file__).with_name('werk.py').read_text().split('box(0,.01,0,.49')[0])
ice='B9DEDF'
plum='782D49'
box(0,.093,0,2.13,.14,.77,dark,.026)
box(0,.371,0,2.24,.47,.86,white,.04)
box(0,.61,0,2.15,.026,.81,ice)
for sign in [-1,1]:
 box(0,.723,.39*sign,2.24,.326,.081,white,.012)
 box(0,.888,.39*sign,2.25,.04,.088,steel)
 box(sign*1.082,.723,0,.082,.326,.714,white)
 box(sign*1.082,.888,0,.095,.04,.72,steel)
 box(sign*1.114,.805,0,.029,.075,.85,green)
box(0,.807,.432,2.242,.077,.021,green)
box(-.19,.47,.434,1.66,.395,.024,plum,.01)
for y in [.29,.65]:box(-.19,y,.449,1.575,.009,.009,gold)
box(.87,.64,.438,.364,.152,.04,dark)
box(.83,.64,.462,.232,.093,.012,glass)
rod((1.007,.64,.45),(1.007,.64,.47),.024,'6DDDA4')
for i in range(9):box(.87,.231+.031*i,.432,.336,.014,.022,dark)
for x in [-.51,0,.51]:box(x,.732,0,.016,.238,.693,steel)
for i in range(8):
 for j in range(3):
  x=(i-3.5)*.255
  z=(j-1)*.224
  box(x,.709,z,.227,.169,.193,plum if i<4 else '3A3959',.023)
  box(x,.797,z,.218,.019,.182,white)
  for n in range(3):
   a=x+.052*(n-1)
   d=z+(.02 if n%2 else -.014)
   rod((a,.807,d),(a,.815,d),.033,red if i<4 else '48406E')
  box(x,.81,z+.064,.148,.005,.009,green)
save('eistruhe')
for sign in [-1,1]:
 box(0,0,sign*.354,1.05,.029,.031,dark)
 box(.51*sign,0,0,.029,.029,.68,steel)
for x in [-.115,.115]:rod((x,0,.326),(x,.055,.326),.012,steel)
rod((-.132,.055,.326),(.132,.055,.326),.018,green)
save('schiebeglas')
