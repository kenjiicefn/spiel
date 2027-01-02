extends Node3D
# Map of the country above the desk in the office. It hangs there once the head office
# runs, every licensed city raises its landmark with a cup for each open shop.
# Same models as the page "Andere Städte", see interface/staedte.gd.
const Fit=preload("res://ausbau/einbau.gd")
const C=preload("res://spielsystem/staedte.gd")
const MODEL="res://interface/modelle/Karte%s.res"
const ART=["Leipzig","Hamburg","Koeln","Stuttgart","Frankfurt","Muenchen"]
const SCALE=.145
var land
var shown=[]

func refresh(s):
	var now=[]
	if int(s.get("network",0))&128 or C.shops(s):
		for c in C.LIST.size(): now.append(C.data(s,c).shops)
	if now==shown: return
	shown=now
	for c in get_children(): c.free()
	if now.is_empty(): return
	Fit.put(self,"Landkartenrahmen")
	land=Node3D.new()
	add_child(land)
	# The country lies flat with north at -z, here it hangs with north at the top.
	land.rotation.x=PI/2
	land.scale=Vector3.ONE*SCALE
	land.position=Vector3(0,.02,.03)
	part("Land",Vector3.ZERO,1.)
	for k in now.size():
		if !now[k]: continue
		var spot=part(ART[k],Vector3.ZERO,1.6)
		spot.position=spot.mesh.get_meta("at")
		for i in now[k]:
			var a=TAU*i/maxi(now[k],6)+.5
			part("Becher",spot.position+Vector3(cos(a),0,sin(a))*.68,1.7)

func part(name,at,size):
	var m=MeshInstance3D.new()
	m.mesh=load(MODEL%name)
	m.material_override=preload("res://kern/farbe.gd").coat(true)
	m.position=at
	m.scale=Vector3.ONE*size
	land.add_child(m)
	return m
