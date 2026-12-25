"""From projekt: blender -b -t 3 -P ../tests/spielsystem/kiosk.py
godot --headless --script ../tests/spielsystem/kiosk_import.gd
Blender 4.3, mm, local Y up in Godot."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
# Two-sided kiosk, front and rear touch planes start at +/- 86 mm.
box(0,26,0,610,52,500,ink,23)
box(0,51,0,545,9,434,gold,4)
# Both sides are customer sides. Keep the stand centred, narrower than the
# housing and below the card reader, never in front of a display.
box(0,424,0,243,778,108,steel,38)
for face in [-1,1]:
    box(0,407,face*52,184,625,12,ink,5)
    for x in range(-72,73,18):
        box(x,407,face*58,7,603,4,'41534d',2)
    for x in [-255,255]:
        rod((x,49,face*216),(x,55,face*216),9,steel,16)
box(0,1373,0,625,1212,139,ivory,52)
for face in [-1,1]:
    box(0,1470,62*face,571,937,43,ink,19)
    for side in [-1,1]:
        box(290*side,1470,66*face,12,980,14,gold,5)
        for k in range(6):
            rod(((153+12*k)*side,1955,68*face),((153+12*k)*side,1955,74*face),3,ink,12)
    box(0,1951,72*face,98,22,12,ink,4)
    rod((0,1951,77*face),(0,1951,82*face),6,'8ceacc',16)
save('DoppelTerminal')
