"""Small water bead in millimetres. The fountain shader orients it along the jet."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
lathe(0,0,0,[(0,-39),(10,-29),(20,-13),(25,1),(24,13),(18,24),(9,30),(0,32)],"b8e4ed",12)
save("Tropfen")

# Cast centre bowl, stone plinth, double lip and fluted column.
stone,patina="C6B298","39766D"
def turn(profile,c,n=96):
    lathe(0,0,0,profile,c,n)
turn([(0,0),(2820,0),(2860,44),(2860,107),(2790,135),(2720,154),(2690,395),(2770,435),(2810,478),(2810,541),(2760,580),(2740,584),(2550,584),(2540,580),(2500,530),(2500,340),(0,340)],stone,140)
turn([(2710,350),(2720,370),(2720,391),(2690,403)],gold,140)
turn([(0,360),(596,360),(596,607),(532,668),(410,680),(371,745),(297,970),(305,1094),(492,1190),(915,1315),(1125,1490),(1150,1594),(1121,1650),(1010,1650),(973,1540),(0,1540)],patina)
turn([(1130,1545),(1163,1558),(1165,1590),(1141,1611)],gold)
turn([(0,1590),(274,1590),(240,1730),(136,1820),(111,2010),(150,2071),(0,2071)],stone)
for r,y in [(588,600),(408,686),(307,1088),(165,1810),(126,1992)]:
    turn([(r-20,y-12),(r+11,y-8),(r+12,y+7),(r-18,y+13)],gold)
for i in range(28):
    a=m.tau*i/28
    def point(r,y):return (m.sin(a)*r,y,m.cos(a)*r)
    tube([point(399,706),point(311,956),point(313,1072)],12,gold)
    tube([point(486,1180),point(905,1300),point(1120,1476)],16,"29564D")
    rod(point(2720,249),point(2763,249),45,patina,12)
    rod(point(2720,584),point(2548,584),2,"806F62",8)
    if i%2==0:
        rod(point(1120,1567),point(1195,1567),44,gold,16)
        rod(point(1194,1567),point(1200,1567),31,ink,16)
save("Marktbrunnen")
