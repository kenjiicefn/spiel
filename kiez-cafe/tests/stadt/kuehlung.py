"""Depot sliding case, metre units, door centre origin. Run in Blender 4.3."""
from pathlib import Path
exec(Path(__file__).with_name('werk.py').read_text().split('box(0,.01,0,.49')[0])
for side in [-1,1]:
 box(side*.442,0,0,.037,1.81,.036,dark)
 box(side*.442,0,.018,.012,1.79,.005,steel)
 box(0,side*.881,0,.889,.048,.036,green)
 box(0,side*.85,.005,.868,.009,.012,steel)
 for y in [-.878,.878]:
  rod((side*.419,y,.017),(side*.419,y,.022),.005,steel)
# Recessed grip, seal and thermometer panel
box(.39,0,.004,.067,.453,.024,steel,.01)
box(.39,0,.016,.045,.409,.008,dark)
box(.407,0,.02,.012,.391,.009,steel)
box(-.309,.772,0,.223,.126,.024,dark,.009)
box(-.309,.772,.012,.198,.101,.006,glass)
rod((-.186,.779,.002),(-.186,.779,.018),.009,gold)
save('kuehltuer')
