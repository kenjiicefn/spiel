extends Node3D
# The old snack bar around the new café, see spielsystem/renovierung.gd.
# Models in tests/laden/altbau.py, one per job and piece.
const Reno=preload("res://spielsystem/renovierung.gd")
const Fit=preload("res://laden/einbau.gd")
const KINDS=["Fenster","Wand","Boden","Decke","Theke","Schild"]
# Where a piece is worked on, and its height.
const SPOTS=[
	[Vector3(-4,1.5,5.95),Vector3(-2,1.5,5.95),Vector3(2,1.5,5.95)],
	[Vector3(-5.9,1.8,-.2),Vector3(-5.9,1.8,.9),Vector3(-5.9,1.8,4.7)],
	[Vector3(-3.9,0,2.6),Vector3(0,0,2.6),Vector3(3.9,0,2.6)],
	[Vector3(-4,3.9,1.4),Vector3(0,3.9,1.4),Vector3(4,3.9,1.4)],
	[Vector3(-3,.5,-.3),Vector3(-.3,.5,-.3),Vector3(2.2,.5,-.3)],
	[Vector3(-4,4.3,6.3),Vector3(0,4.3,6.3),Vector3(4,4.3,6.3)]]
const WORK=1.5
var pieces={}
var falling=[]
var shown=null
var busy=-1
var work=0.
var aim=-1
var game

func refresh(s):
	var bought=s.get("home",{}).get("story",3)>2
	var now=range(6).map(func(j): return Reno.done(s,j))+[bought]
	if now==shown: return
	var first=shown==null
	shown=now
	for j in 6:
		for k in Reno.PIECES:
			var id=j*Reno.PIECES+k
			# Before the sale the estate agent has papered the windows, see stadt/wohnung.gd.
			if k>=now[j] and (j>0 or bought):
				if !pieces.has(id): pieces[id]=Fit.put(self,"Alt%s%d"%[KINDS[j],k])
			elif pieces.has(id):
				var node=pieces[id]
				pieces.erase(id)
				# Only what somebody has just torn off comes down.
				if first or !bought or k!=now[j]-1: node.queue_free()
				else: falling.append([node,0.,j])

func fall(dt):
	for f in falling.duplicate():
		f[1]+=dt
		if f[1]>.7:
			f[0].queue_free()
			falling.erase(f)
			continue
		if f[2]==2: f[0].scale.y=1.-f[1]/.7
		else:
			f[0].position.y=-9.*f[1]*f[1]
			f[0].position.z=(.5 if f[2]==5 else 0.)*f[1]

func update(g,dt):
	game=g
	fall(dt)
	aim=-1
	if shown==null or !g.playing or g.page!="" or g.build.active or g.lesson.active or g.seat_camera!=null or g.jump_height>0. or !(g.target in [-1,-2]) or Reno.left(g.state)==0 or !shown[6]:
		busy=-1
		return
	var eye=Vector3(g.pos.x,1.6,g.pos.y)
	var face=Vector3(-sin(g.yaw)*cos(g.pitch),sin(g.pitch),-cos(g.yaw)*cos(g.pitch))
	# A chair nearby keeps its turn unless somebody looks straight at the piece.
	var best=.8 if g.target==-1 else .93
	for j in 6:
		var k=Reno.done(g.state,j)
		if k>=Reno.PIECES or (j==5)!=(g.pos.y>6.1): continue
		var way=SPOTS[j][k]-eye
		if Vector2(way.x,way.z).length()>(3.4 if j==5 else 2.5): continue
		var score=way.normalized().dot(face)
		if score>best:
			best=score
			aim=j
	if busy>=0 and aim!=busy: busy=-1
	if aim<0: return
	g.target=-17
	g.hint.show()
	if busy>=0:
		work+=dt
		if work>=WORK:
			g.send(Reno.ORDER+busy)
			busy=-1
	g.hint.text="%s   ·   %d %%"%[g.tr(Reno.JOBS[aim][0]),roundi(minf(1.,work/WORK)*100)] if busy>=0 else "E   ·   "+g.tr(Reno.JOBS[aim][0])

func use():
	if aim<0 or busy>=0: return
	busy=aim
	work=0.
	game.sound.play("reissen" if aim<3 else "brett",.5)
