extends RefCounted

const Fit=preload("res://ausbau/einbau.gd")

static func decorate(gallery):
	# A continuous view to the street, with separate panes and opening lights.
	for i in 9: Fit.pane(gallery,Vector3(-5.+2.*i,1.9,5.953),Vector3(1.91,2.64,.012))

static func doorway(_city,stairs):
	# A glass door fixed at 90 degrees, along the rear wall of the landing.
	for floor_id in 2:
		var leaf=Node3D.new()
		leaf.name="OffeneGlastuer%d"%floor_id
		stairs.add_child(leaf)
		leaf.position=Vector3(12,4.6*floor_id,-3.58)
		Fit.pane(leaf,Vector3(.707,1.3,0),Vector3(1.29,2.39,.018))
		Fit.put(leaf,"Glastuer%d"%floor_id)
	Fit.put(stairs,"Wegweiser")
