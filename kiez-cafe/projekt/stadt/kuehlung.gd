extends RefCounted

const WIDTH=.92
const START=-27.52
var panels=[]
var active=-1
var target=-1
var amount=0.
var delay=0.
var queued=-1

func setup(shop):
	var glass=StandardMaterial3D.new()
	glass.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	glass.albedo_color=Color(.56,.85,.98,.14)
	glass.roughness=.12
	var pane=BoxMesh.new()
	pane.size=Vector3(.854,1.71,.006)
	pane.material=glass
	for side in [1,-1]:
		for i in 6:
			var door=preload("res://stadt/markt/kuehltuer.scn").instantiate()
			shop.add_child(door)
			door.position=Vector3(24-side*(1.55-.054*(i%2)),.996,START+WIDTH*(i+.5))
			door.rotation.y=side*PI/2.
			var window=MeshInstance3D.new()
			window.mesh=pane
			window.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			door.add_child(window)
			shop.Tag.label(door,"+4 °C",Vector3(-.309,.772,.017),.046)
			for mesh in door.find_children("*","MeshInstance3D",true,false):
				mesh.visibility_range_end=19.
			panels.append(door)

func aim(hit,x):
	if hit.z<START or hit.z>=START+6*WIDTH: return
	if (x==21.95 and hit.x>x+.43) or (x==26.05 and hit.x<x-.43):
		target=floori((hit.z-START)/WIDTH)+(6 if x>24 else 0)

func closed():
	return target>=0 and (target!=active or amount<.96)

func open():
	if active>=0 and active!=target:
		queued=target
		return
	queued=-1
	active=target
	delay=3.

func position_door(value):
	amount=value
	var direction=1 if active%2==0 else -1
	panels[active].position.z=START+WIDTH*(active%6+.5+direction*smoothstep(0.,1.,value))

func step(dt):
	if active>=0:
		delay=3. if target==active else maxf(0.,delay-dt)
		var goal=1. if delay>0 and queued<0 else 0.
		if amount!=goal: position_door(move_toward(amount,goal,dt*2.7))
		if amount<=0.:
			active=queued
			queued=-1
			delay=3.
	target=-1

func reset():
	queued=-1
	if active>=0: position_door(0.)
	active=-1
	target=-1
	delay=0.
