extends Node3D
# Working door of a shop next door: two Blender leaves in front of a small lobby.
const Kit=preload("res://stadt/bausatz.gd")
var city
var leaves=[]
var open=0.

func build(street,foot,accent):
	city=street
	position=foot
	Kit.single(self,"Windfang")
	for side in 2:
		var hinge=Node3D.new()
		add_child(hinge)
		hinge.position=Vector3(1.91*side-.955,0,.22)
		Kit.single(hinge,"Tuerfluegel%d"%side,Vector3.ZERO,0.,accent)
		leaves.append(hinge)

func wanted():
	var game=city.get_parent()
	if !game or game.get("people")==null: return false
	for person in game.people:
		# Whoever just walks past on the pavement keeps the door shut.
		var way=person.position-position
		if person.visible and absf(way.x)<.8 and way.z> -2.1 and way.z<1.6: return true
	return false

func _process(dt):
	var goal=float(wanted())
	if open==goal: return
	open=move_toward(open,goal,dt*2.4)
	var angle=1.66*smoothstep(0.,1.,open)
	leaves[0].rotation.y=angle
	leaves[1].rotation.y=-angle
