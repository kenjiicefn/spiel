extends "res://stadt/spieltisch.gd"
# The pinball machine Kaffeefahrt. The ball rolls on the field of the cabinet, x to the
# right and z towards the player, metres from the middle. tests/stadt/hausspiele.py reads
# PLAN from this file, so rails, cups and targets stand where the ball meets them.
const PLAN={"rails":[[0.262,-0.34,0.262,0.61],[-0.31,0.35,-0.155,0.452],[0.262,0.35,0.107,0.452]],"kickers":[[-0.245,0.17,-0.17,0.345],[0.197,0.17,0.122,0.345]],"backs":[[-0.245,0.17,-0.245,0.29],[-0.245,0.29,-0.17,0.345],[0.197,0.17,0.197,0.29],[0.197,0.29,0.122,0.345]],"cups":[[-0.135,-0.27],[0.095,-0.29],[-0.02,-0.11]],"targets":[[-0.31,-0.1],[-0.31,0.02],[0.262,-0.1],[0.262,0.02]],"pivots":[[-0.155,0.462],[0.107,0.462]]}
const SIDE=.31
const TOP=-.3
const BALL=.015
const CUP=.045
const ARM=.103
const REST=.5
const LIFT=-.52
const SWING=17.
const PULL=1.15
const TICK=1./900.
const START=Vector2(.286,.565)
const BALLS=3
# Floor of the field in the cabinet, the same tilt as in the model.
const FLOOR=Vector3(0,.101,0)

var ball=START
var speed=Vector2.ZERO
var waiting=true
var gate=false
var balls=BALLS
var angle=[REST,REST]
var up=[false,false]
var turning=[0.,0.]
var lit=[false,false,false,false]
var times=1
var calm=0.
var left_over=0.
var pulse=[0.,0.,0.]
var hit_wait=[0.,0.,0.,0.]
var field
var arms=[]
var cups=[]
var lamps=[]
var steel
var knob

func _ready():
	field=Node3D.new()
	add_child(field)
	field.transform=Transform3D(Basis(Vector3.RIGHT,.105),Vector3(0,.84,.74))
	for k in 2:
		arms.append(bit("FlipperArm",field))
		arms[k].position=FLOOR+Vector3(PLAN.pivots[k][0],0,PLAN.pivots[k][1])
	for e in PLAN.cups:
		cups.append(bit("FlipperBecher",field))
		cups[-1].position=FLOOR+Vector3(e[0],0,e[1])
	for k in 4:
		lamps.append(bit("FlipperLicht%d"%k,field))
		lamps[k].hide()
	steel=bit("FlipperKugel",field)
	knob=bit("FlipperZug",field)
	place()

func begin():
	super.begin()
	balls=BALLS
	times=1
	lit=[false,false,false,false]
	serve()

func serve():
	ball=START
	speed=Vector2.ZERO
	waiting=true
	gate=false
	calm=0.

func button(which,down):
	if mode!="run":
		super.button(which,down)
		return
	if waiting and which in ["fire","click"]:
		super.button(which,down)
		return
	held=-1.
	if which in ["left","click","fire"]: flip(0,down)
	if which in ["right","click2","fire"]: flip(1,down)
func flip(k,down):
	if down and !up[k]: heard.append("hebel")
	up[k]=down

func pull(): return clampf(held/.9,0.,1.) if held>=0. else 0.
func let_go(time):
	if !waiting: return
	speed.y=-(1.25+1.35*clampf(time/.9,0.,1.))
	waiting=false
	heard.append("zu")

func gain(points):
	score+=points*times

func step(dt):
	left_over+=dt
	while left_over>=TICK and mode=="run":
		left_over-=TICK
		tick()
	for k in 3: pulse[k]=maxf(0.,pulse[k]-dt*5.)
	for k in 4: hit_wait[k]=maxf(0.,hit_wait[k]-dt)
	place()

func place():
	steel.position=FLOOR+Vector3(ball.x,BALL,ball.y)
	steel.visible=mode!="over"
	arms[0].rotation.y=-angle[0]
	arms[1].rotation.y=-(PI-angle[1])
	for k in 3: cups[k].scale=Vector3.ONE*(1.+.14*pulse[k])
	for k in 4: lamps[k].visible=lit[k]
	knob.position=Vector3(0,0,pull()*.06)

func tick():
	for k in 2:
		var to=LIFT if up[k] else REST
		var next=move_toward(angle[k],to,SWING*TICK*(1. if up[k] else .6))
		turning[k]=(next-angle[k])/TICK
		angle[k]=next
	if waiting: return
	speed.y+=PULL*TICK
	speed*=1.-.06*TICK
	ball+=speed*TICK
	# The arch on top, straight sides below.
	if ball.y<TOP:
		var from=ball-Vector2(0,TOP)
		if from.length()>SIDE-BALL:
			var n=-from.normalized()
			ball=Vector2(0,TOP)-n*(SIDE-BALL)
			bounce(n,.25)
	elif absf(ball.x)>SIDE-BALL:
		var n=Vector2(-signf(ball.x),0)
		ball.x=-n.x*(SIDE-BALL)
		bounce(n,.45)
	# Once the ball is out of the lane the gate shuts.
	if !gate and ball.x<.2: gate=true
	for e in PLAN.rails: wall(e,.4)
	for e in PLAN.backs: wall(e,.4)
	if gate: wall([.262,-.34,SIDE,-.4],.4)
	for e in PLAN.kickers:
		if wall(e,.4):
			var n=(Vector2(e[3],-e[2]) - Vector2(e[1],-e[0])).normalized()
			if n.dot(ball-Vector2(e[0],e[1]))<0.: n=-n
			if speed.dot(n)>.06 and ball.y<.36:
				speed+=n*maxf(0.,1.05-speed.dot(n))
				gain(10)
				heard.append("klack")
	for k in 3:
		var n=ball-Vector2(PLAN.cups[k][0],PLAN.cups[k][1])
		if n.length()<CUP+BALL:
			n=n.normalized()
			ball=Vector2(PLAN.cups[k][0],PLAN.cups[k][1])+n*(CUP+BALL)
			speed-=n*minf(0.,speed.dot(n))
			speed+=n*(1.15+.25*dice.randf())
			pulse[k]=1.
			gain(50)
			heard.append("feder")
	for k in 4:
		var at=Vector2(PLAN.targets[k][0],PLAN.targets[k][1])
		if hit_wait[k]>0. or absf(ball.y-at.y)>.04 or absf(ball.x-at.x)>BALL+.014: continue
		var n=Vector2(-signf(at.x),0)
		ball.x=at.x+n.x*(BALL+.014)
		bounce(n,.6)
		hit_wait[k]=.3
		target(k)
	for k in 2: arm(k)
	if speed.length()>3.4: speed=speed.normalized()*3.4
	if ball.x>.262 and ball.y>START.y and !gate:
		serve()
		return
	# A ball that found a place to rest gets a push.
	calm=calm+TICK if speed.length()<.03 else 0.
	if calm>1.5:
		speed=Vector2(dice.randf_range(-.4,.4),-.6)
		calm=0.
	if ball.y>.64: lost()

func target(k):
	heard.append("klack")
	gain(200)
	if lit[k]: return
	lit[k]=true
	if lit.all(func(e): return e):
		lit=[false,false,false,false]
		gain(2000)
		times=mini(5,times+1)
		say("KIEZ komplett, alles ×%d"%times,2.2)
		heard.append("sale")

func lost():
	balls-=1
	up=[false,false]
	if balls<=0:
		finish()
		return
	say("Noch 1 Kugel" if balls==1 else "Noch %d Kugeln"%balls)
	serve()

# n points away from the surface.
func bounce(n,spring,moving=Vector2.ZERO):
	var into=(speed-moving).dot(n)
	if into<0.: speed-=n*into*(1.+spring)

func wall(e,spring):
	var a=Vector2(e[0],e[1])
	var near=Geometry2D.get_closest_point_to_segment(ball,a,Vector2(e[2],e[3]))
	var gap=ball-near
	var far=gap.length()
	if far>=BALL+.005 or far==0.: return false
	var n=gap/far
	ball=near+n*(BALL+.005)
	bounce(n,spring)
	return true

func arm(k):
	var root=Vector2(PLAN.pivots[k][0],PLAN.pivots[k][1])
	var a=angle[k] if k==0 else PI-angle[k]
	var spin=turning[k] if k==0 else -turning[k]
	var tip=root+Vector2(cos(a),sin(a))*ARM
	var near=Geometry2D.get_closest_point_to_segment(ball,root,tip)
	var gap=ball-near
	var far=gap.length()
	var thick=lerpf(.014,.008,near.distance_to(root)/ARM)
	if far>=BALL+thick or far==0.: return
	var n=gap/far
	ball=near+n*(BALL+thick)
	var r=near-root
	bounce(n,.3,Vector2(-r.y,r.x)*spin)

func eye(): return Transform3D(Basis(),Vector3(0,1.6,1.44)).looking_at(Vector3(0,.84,.84),Vector3.UP)
func facts(): return ["Kugel %d von %d"%[mini(BALLS-balls+1,BALLS),BALLS],"Alles ×%d"%times if times>1 else ""]
func keys():
	if waiting and mode=="run": return "E halten und loslassen   ·   Kugel abschießen"
	return "%s und %s oder Maustasten   ·   Flipper"
