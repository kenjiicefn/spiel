extends Node3D
# Animals of the quarter: dogs on the lead of passers-by, pigeons on the square and
# the cat Espresso. Blender models from tests/npc/tiere.py. Dogs and pigeons are
# scenery and belong to every player alone, the cat lives in the saved state.
const Paint=preload("res://kern/farbe.gd")
const Cat=preload("res://spielsystem/katze.gd")
# Shoulder height, half width and length of the breeds in tiere.py.
const BREEDS=[[.47,.108,.58],[.21,.075,.56],[.30,.082,.36]]
# Passer and breed.
const WALKS=[[1,0],[4,2],[5,1]]
# Each flock changes between two places when somebody comes too close.
const FLOCKS=[[9,[Vector2(24,24.2),Vector2(29.6,33.4)]],[4,[Vector2(12.9,10.3),Vector2(5.2,9.6)]]]
const SHY=2.7
const FLIGHT=3.6
# The cat comes closer with every meal. Inside it has a basket by the window.
const SPOTS=[Vector3(9.3,0,7.),Vector3(6.6,0,6.95),Vector3(3.6,0,6.95),Vector3(1.75,0,6.95)]
const BASKET=Vector3(2.15,0,5.5)
const BOWL=Vector3(2.72,0,5.12)
# A little above life size, so that it can be read from standing height.
const SIZE=1.25
static var meshes={}
var g
var dogs=[]
var birds=[]
var flocks=[]
var cat={}
var clock=0.
var stroke=0.
var mark=""

static func part(parent,kind,at=Vector3.ZERO,far=38.):
	if !meshes.has(kind): meshes[kind]=load("res://npc/tiere/%s.res"%kind)
	var node=MeshInstance3D.new()
	node.name=kind
	node.mesh=meshes[kind]
	node.material_override=Paint.of(node.mesh)
	node.position=at
	node.visibility_range_end=far
	parent.add_child(node)
	return node

func setup(game):
	g=game
	for walk in WALKS: dogs.append(dog(walk[0],walk[1]))
	for k in FLOCKS.size():
		flocks.append({"at":0,"air":-1.})
		for j in FLOCKS[k][0]: birds.append(bird(k,j))
	var n=Node3D.new()
	n.name="Espresso"
	add_child(n)
	n.scale=Vector3.ONE*SIZE
	cat={"node":n,"body":part(n,"Katze"),"head":part(n,"KatzeKopf",Vector3(0,.235,.05)),"tail":part(n,"KatzeSchwanz",Vector3(.04,0,-.11)),
		"sleep":part(self,"KatzeSchlaeft",BASKET+Vector3(0,.08,0)),"basket":part(self,"Katzenkorb",BASKET),"bowl":part(self,"Napf"),"food":part(self,"Futter")}
	for kind in ["basket","bowl","food"]: cat[kind].scale=Vector3.ONE*SIZE

func dog(owner_id,k):
	var n=Node3D.new()
	n.name="Hund%d"%k
	add_child(n)
	var h=BREEDS[k][0]
	var w=BREEDS[k][1]
	var z=BREEDS[k][2]/2.
	var y=h-w*.25
	var hip=h-w*.35
	# The trunk turns around the shoulders, so a sitting dog keeps its front feet.
	var pivot=Vector3(0,hip,z*.56)
	var trunk=Node3D.new()
	n.add_child(trunk)
	trunk.position=pivot
	part(trunk,"Hund%dRumpf"%k,-pivot)
	var legs=[]
	for s in [-1,1]:
		legs.append(part(n,"Hund%dBeinV"%k,Vector3(s*w*.55,hip,z*.56)))
		legs.append(part(trunk,"Hund%dBeinH"%k,Vector3(s*w*.55,hip,-z*.66)-pivot))
	var head=part(trunk,"Hund%dKopf"%k,Vector3(0,y+w*1.25,z*.98)-pivot)
	var tail=part(trunk,"Hund%dSchwanz"%k,Vector3(0,y+w*.5,-z*1.05)-pivot)
	var lead=part(self,"Leine")
	lead.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return {"node":n,"trunk":trunk,"legs":legs,"head":head,"tail":tail,"lead":lead,"owner":owner_id,"size":h,"hip":hip,"collar":Vector3(0,y+w*.92,z*.9)-pivot,"step":0.,"pace":0.,"sit":0.}

func bird(k,j):
	var n=Node3D.new()
	n.name="Taube%d"%j
	add_child(n)
	n.scale=Vector3.ONE*(1.12+.03*(j%4))
	var b={"node":n,"flock":k,"id":j,"head":part(n,"TaubeKopf",Vector3(0,.142,.058),30.),"wings":[part(n,"TaubeL",Vector3(.026,.1,.02),60.),part(n,"TaubeR",Vector3(-.026,.1,.02),60.)],"wait":randf()*3.,"way":Vector2.ZERO}
	part(n,"Taube",Vector3.ZERO,45.)
	n.position=nest(b)
	n.rotation.y=j*2.1
	return b

# Loosely scattered, the same for every visit.
func nest(b):
	var place=FLOCKS[b.flock][1][flocks[b.flock].at]
	var spread=Vector2.from_angle(b.id*2.39996)*(.35+.42*sqrt(b.id))
	return Vector3(place.x+spread.x,0,place.y+spread.y)

func update(dt):
	clock+=dt
	var story=g.home.story()>2
	var away=g.pos.x>90. or g.pos.x< -90.
	for k in flocks.size(): flock(k,dt,away)
	show_cat(dt,story and !away)
	touch()

# After the people have taken their step.
func follow(dt):
	for d in dogs: walk_dog(d,dt,g.pos.x>90. or g.pos.x< -90.)

func walk_dog(d,dt,away):
	var human=g.passers[d.owner] if d.owner<g.passers.size() else null
	var n=d.node
	n.visible=human!=null and !away
	d.lead.visible=n.visible
	if !n.visible: return
	var since=g.beat.step("hund%d"%d.owner,human.position,dt)
	if since==0. and dt>0.: return
	var still=human.motion<.2
	# In front while walking, next to the feet at a shop window.
	var spot=human.position+human.global_basis.orthonormalized()*(Vector3(.62,0,.12) if still else Vector3(.3,0,1.05))
	var old=n.position
	n.position=spot if old.distance_to(spot)>3. else old.lerp(spot,1.-exp(-4.*since))
	n.position.y=0.
	var moved=n.position-old
	var run=moved.length() if moved.length()<1. else 0.
	d.pace=lerpf(d.pace,clampf(run/maxf(since,.001)/.9,0.,1.),1.-exp(-9.*since))
	var goal=atan2(moved.x,moved.z) if run>.25*since else human.rotation.y
	n.rotation.y=lerp_angle(n.rotation.y,goal,1.-exp(-6.*since))
	d.step=fposmod(d.step+run/(d.size*1.9)*TAU,TAU)
	d.sit=move_toward(d.sit,1. if still and d.pace<.15 else 0.,since*1.5)
	var sit=smoothstep(0.,1.,d.sit)
	d.trunk.rotation.x=-.52*sit
	d.trunk.position.y=d.hip+.008*absf(sin(d.step))*d.pace
	for i in 4:
		# Diagonal pairs, as in a trot.
		var swing=sin(d.step+(PI if i in [1,2] else 0.))*.52*d.pace
		d.legs[i].rotation.x=swing-(.5*sit if i%2 else 0.)
		d.legs[i].scale.y=1.-.32*sit*float(i%2)
	var look=sin(clock*.43+d.owner)*.5
	d.head.rotation=Vector3(.5*sit-.25*sit*absf(sin(clock*.2+d.owner))+.05*sin(d.step*2.)*d.pace,look*(.35+.65*sit),.16*sit*signf(look)*smoothstep(.3,.45,absf(look)))
	d.tail.rotation.y=sin(clock*(9. if sit>.5 else 6.)+d.owner)*(.5 if sit>.5 else .3)
	# The hand with the lead, unless it holds an umbrella.
	if human.raised<=0.:
		human.fabric.set_shader_parameter("grip_tool",true)
		human.pose_hand(Vector4(.2,.93 if !human.small() else .86,.24,1.))
	var palm=human.fabric.get_shader_parameter("reach")
	var from=human.to_global(Vector3(palm.x,palm.y-.02,palm.z+.02))
	var to=d.trunk.to_global(d.collar+Vector3(0,.02,0))
	var gap=to-from
	d.lead.position=from
	d.lead.basis=Basis.looking_at(gap,Vector3.UP,true)*Basis.from_scale(Vector3(1.,clampf(1.9-gap.length(),.15,1.),gap.length()))

func flock(k,dt,away):
	var f=flocks[k]
	var here=Vector3(FLOCKS[k][1][f.at].x,0,FLOCKS[k][1][f.at].y)
	# At night and in the rain they sit under some roof.
	var out=!away and g.state.minute<1200 and g.state.get("weather",0)!=2
	var since=g.beat.step("tauben%d"%k,here,dt) if f.air<0. else dt
	if f.air<0. and out and Vector2(here.x,here.z).distance_to(g.pos)<SHY+.8 and g.pos.y>6.4:
		f.air=0.
		f.at=1-f.at
		for b in birds:
			if b.flock!=k: continue
			b.from=b.node.position
			b.lag=.5*fposmod(b.id*.618,1.)
	if f.air>=0.: f.air+=dt
	for b in birds:
		if b.flock!=k: continue
		b.node.visible=out
		if !out or (since==0. and dt>0.): continue
		if f.air>=0.: fly(b,f.air-b.lag)
		else: peck(b,since)
	if f.air>FLIGHT+.6: f.air=-1.

func fly(b,t):
	var n=b.node
	var goal=nest(b)
	var q=clampf(t/FLIGHT,0.,1.)
	var air=sin(PI*q)
	var side=Vector3(goal.z-b.from.z,0,b.from.x-goal.x)*.18*sin(PI*q)*(1.+.25*sin(b.id*3.))
	var old=n.position
	n.position=b.from.lerp(goal,smoothstep(0.,1.,q))+side+Vector3.UP*(4.3+.35*(b.id%3))*pow(air,.8)
	var way=n.position-old
	if Vector2(way.x,way.z).length()>.002: n.rotation.y=atan2(way.x,way.z)
	n.rotation.x=-.5*cos(PI*q)*minf(1.,air*3.)
	var open=q>0. and q<1.
	for i in 2:
		var s=1. if i==0 else -1.
		b.wings[i].visible=open
		b.wings[i].rotation=Vector3(0,0,s*(.15+.95*sin(clock*34.+b.id*2.)))
	b.head.rotation.x=0.
	if !open:
		n.position=goal if q>=1. else b.from
		n.rotation.x=0.

func peck(b,dt):
	var n=b.node
	for wing in b.wings: wing.visible=false
	b.wait-=dt
	if b.wait<0.:
		b.wait=randf_range(1.2,4.5)
		# A few steps, never far from its own spot.
		var home=nest(b)
		b.way=Vector2(home.x-n.position.x,home.z-n.position.z)+Vector2.from_angle(randf()*TAU)*randf_range(.1,.55) if randf()<.6 else Vector2.ZERO
	var aside=Vector2.ZERO
	for w in g.errands.walkers:
		var gap=Vector2(n.position.x-w.actor.position.x,n.position.z-w.actor.position.z)
		if gap.length_squared()<.42: aside+=gap.normalized()
	if aside!=Vector2.ZERO: b.way=aside.normalized()*.5
	var step=b.way.limit_length(dt*(.9 if aside!=Vector2.ZERO else .28))
	b.way-=step
	n.position+=Vector3(step.x,0,step.y)
	if step.length()>.0005:
		n.rotation.y=lerp_angle(n.rotation.y,atan2(step.x,step.y),1.-exp(-9.*dt))
		b.head.rotation.x=0.
		b.head.position.z=.058+.012*sin(clock*16.+b.id)
	else:
		# Down to a crumb and up again.
		var dip=pow(maxf(0.,sin(clock*2.1+b.id*1.7)),6.)
		b.head.position=Vector3(0,.142-.075*dip,.058+.03*dip)
		b.head.rotation.x=1.1*dip

func asleep(): return Cat.lives_here(g.state) and !Cat.hungry(g.state) and (int(g.state.minute/75.)%3!=0 or g.state.minute>1140)
func place():
	var s=g.state
	if Cat.lives_here(s): return BASKET if asleep() else BOWL+Vector3(0,0,.34)
	return SPOTS[clampi(s.get("cat",{}).get("trust",0)-int(s.get("cat",{}).get("fed",0)==s.day),0,3)]

func show_cat(dt,out):
	var s=g.state
	var indoors=Cat.lives_here(s)
	var here=out and Cat.around(s)
	var nap=here and asleep()
	cat.node.visible=here and !nap
	cat.sleep.visible=nap
	cat.basket.visible=out and indoors
	cat.bowl.visible=here and (indoors or s.get("cat",{}).get("fed",0)==s.day)
	cat.food.visible=cat.bowl.visible and s.get("cat",{}).get("fed",0)==s.day
	if !here: return
	stroke=maxf(0.,stroke-dt)
	var spot=place()
	cat.bowl.position=BOWL if indoors else spot+Vector3(0,0,.34)
	cat.food.position=cat.bowl.position
	if nap:
		cat.sleep.scale=Vector3(1.,1.+.022*sin(clock*1.7),1.)*SIZE
		return
	var n=cat.node
	n.position=spot
	# It follows whoever comes near with the eyes.
	var gap=Vector3(g.pos.x,g.eye.y if g.get("eye") is Vector3 else 1.6,g.pos.y)-spot
	var near=Vector2(gap.x,gap.z).length()<4.5
	var turn=PI if indoors else 0.
	n.rotation.y=turn
	var look=clampf(wrapf(atan2(gap.x,gap.z)-turn,-PI,PI),-1.1,1.1) if near else .6*sin(clock*.37)
	var up=-clampf(atan2(gap.y-.28,Vector2(gap.x,gap.z).length()),0.,.7) if near else 0.
	var q=1.-exp(-5.*dt)
	cat.head.rotation=Vector3(lerpf(cat.head.rotation.x,up,q),lerpf(cat.head.rotation.y,look,q),lerpf(cat.head.rotation.z,.28*sin(clock*5.) if stroke>0. else 0.,q))
	cat.tail.rotation.y=.35*sin(clock*(1.3 if stroke<=0. else 3.))
	cat.body.scale=Vector3(1.,1.+.008*sin(clock*2.4),1.)

# Feeding and stroking with E.
func touch():
	mark=""
	if !(cat.node.visible or cat.sleep.visible) or !g.playing or g.page!="" or g.build.active or g.lesson.active or g.seat_camera!=null or g.target!=-1: return
	var spot=place()
	var d=Vector2(spot.x,spot.z)-g.pos
	if d.length()>1.7 or (d.length()>.4 and d.normalized().dot(Vector2(-sin(g.yaw),-cos(g.yaw)))<.72) or g.pitch>-.12: return
	# Not through the window.
	if Cat.lives_here(g.state)!=(g.pos.y<6.1): return
	g.target=-16
	mark=Cat.hint(g.state)
	g.hint.text="E   ·   "+mark
	g.hint.show()

func use():
	if mark=="": return
	stroke=2.4
	g.send(Cat.ORDER+int(g.state.cat.fed==g.state.day))
