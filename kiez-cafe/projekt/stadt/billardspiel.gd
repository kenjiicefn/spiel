extends "res://stadt/spieltisch.gd"
# Fifteen balls, ten shots. Every ball in a pocket is a point, shots left over at the end
# count too. Lengths in metres on the table of tests/stadt/anschaffungen.py, x is the long side.
const R=.03
const HIGH=.81
const LONG=1.02
const DEEP=.5
const HOLES=[Vector2(-1.06,-.55),Vector2(0,-.56),Vector2(1.06,-.55),Vector2(-1.06,.55),Vector2(0,.56),Vector2(1.06,.55)]
const MOUTH=[.085,.075]
const SHOTS=10
const ROLL=.42
const FAST=4.4
const TICK=1./360.

var spot=[]
var speed=[]
var gone=[]
var part=[]
var cue
var line
var ghost
var path
var turn=0.
var shots=0
var power=0.
var rolling=false
var left_over=0.
var dropped=0
var quiet=0.
var view=Transform3D()
var sank=[]

func _ready():
	for k in 16: part.append(bit("Billardkugel%d"%k))
	cue=bit("Queue")
	line=bit("Ziellinie")
	path=bit("Ziellinie")
	ghost=bit("Zielkugel")
	rack()
	place()

func rack():
	spot=[Vector2(-.5,0)]
	for j in 5:
		for k in j+1: spot.append(Vector2(.45+j*R*1.76,(k-j*.5)*R*2.04))
	# The eight in the middle, the others in any order.
	var mix=range(1,16)
	for i in range(14,0,-1):
		var k=dice.randi()%(i+1)
		var was=mix[i]
		mix[i]=mix[k]
		mix[k]=was
	var eight=mix.find(8)
	mix[eight]=mix[4]
	mix[4]=8
	var put=spot.duplicate()
	for i in 15: spot[mix[i]]=put[i+1]
	speed=[]
	gone=[]
	sank=[]
	for k in 16:
		speed.append(Vector2.ZERO)
		gone.append(false)
		part[k].basis=Basis.from_euler(Vector3(dice.randf()*TAU,dice.randf()*TAU,0))
		part[k].show()

func begin():
	super.begin()
	dice.randomize()
	rack()
	turn=0.
	shots=0
	rolling=false
	place()

func place():
	for k in 16:
		if gone[k]: part[k].hide()
		else: part[k].position=Vector3(spot[k].x,HIGH,spot[k].y)

func look(move): if !rolling: turn+=move.x*(.0022 if held<0. else .0008)
func aiming(): return Vector2(cos(turn),sin(turn))

func let_go(_time):
	if rolling: return
	speed[0]=aiming()*(.35+power*power*FAST)
	rolling=true
	quiet=0.
	left_over=0.
	dropped=0
	shots+=1
	power=0.
	heard.append("klack")

func step(dt):
	if rolling:
		left_over+=dt
		while left_over>=TICK and rolling:
			left_over-=TICK
			tick()
		spin(dt)
		place()
		if !rolling: settle()
	else:
		power=pingpong(held*.8,1.) if held>=0. else 0.
	var ready=!rolling and mode=="run"
	cue.visible=ready
	line.visible=ready
	ghost.visible=ready
	path.visible=ready
	if ready: show_aim()

func tick():
	var busy=false
	for i in 16:
		if gone[i] or speed[i]==Vector2.ZERO: continue
		busy=true
		spot[i]+=speed[i]*TICK
		speed[i]=speed[i].move_toward(Vector2.ZERO,ROLL*TICK)
		var in_hole=-1
		for h in 6:
			if spot[i].distance_to(HOLES[h])<MOUTH[int(h%3==1)]: in_hole=h
		if in_hole>=0:
			sink(i)
			continue
		# No cushion in front of a pocket.
		if absf(spot[i].y)>DEEP and absf(spot[i].x)>.045:
			spot[i].y=signf(spot[i].y)*DEEP
			speed[i].y*=-.78
		if absf(spot[i].x)>LONG:
			spot[i].x=signf(spot[i].x)*LONG
			speed[i].x*=-.78
		for j in 16:
			if j==i or gone[j]: continue
			var gap=spot[j]-spot[i]
			var far=gap.length_squared()
			if far>=4.*R*R or far==0.: continue
			var d=sqrt(far)
			var way=gap/d
			var hit=(speed[i]-speed[j]).dot(way)
			spot[j]+=way*(2.*R-d)*.5
			spot[i]-=way*(2.*R-d)*.5
			if hit<=0.: continue
			speed[i]-=way*hit*.96
			speed[j]+=way*hit*.96
			if hit>.25 and heard.size()<2: heard.append("klack")
	rolling=busy

func sink(i):
	gone[i]=true
	speed[i]=Vector2.ZERO
	part[i].hide()
	heard.append("holz")
	if i>0:
		dropped+=1
		score+=1
		sank.append(i)

func settle():
	if gone[0]:
		gone[0]=false
		part[0].show()
		# Back on its spot, or the next free place behind it.
		var back=Vector2(-.5,0)
		while range(1,16).any(func(k): return !gone[k] and spot[k].distance_to(back)<2.*R): back.x-=.02
		spot[0]=back
		shots+=1
		say("Weiße versenkt, ein Stoß weg")
		place()
	elif dropped>1: say("%d Kugeln auf einmal"%dropped)
	elif dropped==1: say("Versenkt")
	if sank.size()==15:
		score+=maxi(0,SHOTS-shots)
		finish()
	elif shots>=SHOTS: finish()

func spin(dt):
	for k in 16:
		var v=speed[k]
		if v.length()>.001: part[k].basis=(Basis(Vector3(v.y,0,-v.x).normalized(),v.length()*dt/R)*part[k].basis).orthonormalized()

# First thing on the way of the white ball: [distance, ball or -1].
func reach():
	var d=aiming()
	var from=spot[0]
	var best=10.
	var who=-1
	if d.x!=0.: best=minf(best,(signf(d.x)*LONG-from.x)/d.x)
	if d.y!=0.: best=minf(best,(signf(d.y)*DEEP-from.y)/d.y)
	for k in range(1,16):
		if gone[k]: continue
		var gap=spot[k]-from
		var along=gap.dot(d)
		var off=gap.length_squared()-along*along
		if along<=0. or off>=4.*R*R: continue
		var t=along-sqrt(4.*R*R-off)
		if t<best:
			best=t
			who=k
	return [maxf(0.,best),who]

func show_aim():
	var d=aiming()
	var hit=reach()
	line.position=Vector3(spot[0].x+d.x*R,HIGH-R+.004,spot[0].y+d.y*R)
	line.rotation.y=-turn
	line.scale=Vector3(maxf(.001,hit[0]-R),1,1)
	var at=spot[0]+d*hit[0]
	ghost.position=Vector3(at.x,HIGH-R+.004,at.y)
	# A short line shows where the ball in front will go.
	path.visible=hit[1]>=0
	if hit[1]>=0:
		var way=(spot[hit[1]]-at).normalized()
		path.position=Vector3(spot[hit[1]].x+way.x*R,HIGH-R+.004,spot[hit[1]].y+way.y*R)
		path.rotation.y=-way.angle()
		path.scale=Vector3(.05+.17*absf(way.dot(d)),1,1)
	var back=R+.02+power*.24
	cue.position=Vector3(spot[0].x-d.x*back,HIGH+.01,spot[0].y-d.y*back)
	cue.rotation=Vector3(0,-turn,0)

# Behind the white ball, a little wider while the balls roll.
func eye():
	var d=aiming()
	var at=Vector3(spot[0].x,HIGH,spot[0].y) if !rolling else Vector3(0,HIGH,0)
	var back=Vector3(d.x,0,d.y)
	var pos=at-back*(.62 if !rolling else 1.35)+Vector3(0,.42 if !rolling else .72,0)
	var to=Transform3D(Basis(),pos).looking_at(at+back*(.42 if !rolling else .05),Vector3.UP)
	view=view.interpolate_with(to,.09) if view!=Transform3D() else to
	return view
func facts(): return ["Stoß %d von %d"%[mini(shots+1,SHOTS),SHOTS],"Noch %d Kugeln"%(15-sank.size())]
func keys(): return "Maus   ·   Zielen        E halten   ·   Kraft        Loslassen   ·   Stoßen"
