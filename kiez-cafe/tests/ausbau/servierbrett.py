import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *

# Walnut board with flush brass stringing and two raised carrying handles.
box(0,7,0,456,14,274,wood,6)
for i,tone in enumerate(["954f2a","99542e","a25a31","94502c","a25b33","9b5731","984d2a"]):
    box(0,14,i*36-108,430,3,35.9,tone,1)
for side in [-1,1]:
    box(0,15,side*129,437,3,2,gold,1)
    box(0,17,side*134,451,10,6,wood,2)
    box(side*219,15,0,2,3,258,gold,1)
    box(side*224,17,0,7,10,268,wood,2)
    for z in [-56,56]:
        rod((side*222,18,z),(side*222,40,z),3,gold)
    rod((side*222,40,-59),(side*222,40,59),4,gold)
    rod((side*222,40,-39),(side*222,40,39),6,green)
save("Servierbrett")
