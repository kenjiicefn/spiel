"""Blender 4.3. Reuse the workshop material and export helpers."""
from pathlib import Path
exec(Path(__file__).with_name('werk.py').read_text().split('box(0,.01,0,.49')[0])
yellow='F4A820'
box(0,0,0,3.8,1.56,.055,dark)
for y in [-.76,.76]:
 box(0,y,.048,3.81,.06,.085,yellow)
for x in [-1.46,-.73,0,.73,1.46]:
 for y in [-.49,.18]:
  box(x,y,.115,.61,.038,.226,steel)
 # cordless drills
 box(x,.35,.129,.19,.32,.11,yellow,.034)
 box(x,.234,.13,.31,.095,.16,dark,.023)
 box(x,.531,.13,.4,.185,.16,yellow,.052)
 rod((x+.165,.53,.13),(x+.28,.53,.13),.064,dark)
 rod((x+.28,.53,.13),(x+.347,.53,.13),.016,steel)
 for n in range(3): box(x-.123+n*.033,.53,.211,.012,.08,.008,dark)
 for side in [-1,1]:
  a=x+.148*side
  rod((a,-.47,.139),(a,-.151,.139),.114,white)
  rod((a,-.41,.139),(a,-.21,.139),.116,green if side==1 else red)
  rod((a,-.17,.139),(a,-.145,.139),.123,steel)
  box(a,-.314,.254,.114,.071,.01,white)
save('werkzeug')
box(0,0,0,3.75,1.6,.062,green)
for y in [-.73,-.03,.674]:
 box(0,y,.135,3.75,.066,.288,oak)
 box(0,y,.28,3.74,.024,.016,gold)
for row in range(2):
 for i in range(14):
  x=(i-6.5)*.255
  y=row*.7-.69
  c=[red,glass,white,oak][(i//4+row)%4]
  box(x,y+.24,.146,.204,.46,.165,c,.031)
  box(x,y+.48,.146,.204,.064,.043,c)
  box(x,y+.26,.231,.142,.2,.012,white if c!=white else green)
  rod((x,y+.276,.238),(x,y+.276,.246),.045,gold)
  box(x,y+.208,.241,.096,.012,.012,gold)
save('roesterei')
