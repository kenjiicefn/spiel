extends RefCounted

const CUTS=[preload("res://npc/atelier/apfel.scn"),preload("res://npc/atelier/orange.scn"),preload("res://npc/atelier/birne.scn")]
var plates={}

func update(j,s,age,dish,angle):
	var side=s.get("fruit_sides",{}).get(j,[])
	var kind=-1
	if side.size()==2 and s.tables[j]>=0 and side[0]==s.tables[j] and age>=9.:
		kind=side[1]
	var plate=plates.get(j)
	if plate and plate.get_meta("kind")!=kind:
		plate.queue_free()
		plates.erase(j)
		plate=null
	if kind<0 or kind>=CUTS.size(): return
	if !plate:
		plate=Node3D.new()
		plates[j]=plate
		plate.set_meta("kind",kind)
		dish.get_parent().add_child(plate)
		plate.add_child(preload("res://npc/atelier/obstteller.scn").instantiate())
		for i in 2:
			var cut=CUTS[kind].instantiate()
			plate.add_child(cut)
			cut.rotation.y=PI*i
			cut.position=Vector3(0,.008,.004 if i==0 else -.004)
	plate.rotation.y=angle
	plate.position=dish.position+Vector3(-.198,0,.082).rotated(Vector3.UP,angle)
	# Match the two bites, leaving the porcelain until the table is cleared.
	plate.get_child(1).visible=age<9.84
	plate.get_child(2).visible=age<17.44
