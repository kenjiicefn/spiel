extends Node3D
# The wall of keepsakes: what the player went through with the team, see
# spielsystem/anliegen.gd. Models in tests/laden/andenken.py.
const Fit=preload("res://laden/einbau.gd")
# Small guest room: the slatted wall. Extended: the bricks above the work islands.
const SPOTS=[[Vector3(5.795,1.5,1.8),-PI/2,1.25],[Vector3(8.82,1.86,-4.79),0.,1.12]]
# Pieces that stand on the shelf, the others hang above it.
const STANDING=[0,3,4,5,6,7,8,9,10]
const HANGING=[1,2,15,11,12,13,14]
var shelf
var pieces={}
var shown=null

static func list(s): return s.get("bond",{}).get("keep",[])

func refresh(s):
	var now=[list(s).duplicate(),bool(s.level)]
	if now==shown: return
	shown=now
	visible=!now[0].is_empty()
	if !visible: return
	if shelf==null: shelf=Fit.put(self,"AndenkenRegal")
	var spot=SPOTS[int(now[1])]
	position=spot[0]
	rotation.y=spot[1]
	scale=Vector3.ONE*spot[2]
	for id in now[0]:
		if pieces.has(id): continue
		var at=Vector3.ZERO
		if id in STANDING: at=Vector3(-1.44+.36*STANDING.find(id),0,0)
		else: at=Vector3(-1.38+.46*HANGING.find(id),.58,0)
		pieces[id]=Fit.put(self,"Andenken%d%d"%[int(id/4),int(id)%4],at)
