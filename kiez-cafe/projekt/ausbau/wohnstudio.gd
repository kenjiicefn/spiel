extends RefCounted
const ITEMS=[["Lesesessel · Petrol",68],["Messinglampe",39],["Kiez-Bibliothek",86],["Kuchenvitrine",112],["Olivenbaum",58],["Schallplattenbar",95],["Mosaikpodest",32],["Touch-Bestellterminal",2400],["Samtsofa · Petrol",185],["Ecksofa · Terrakotta",365],["Lounge-Couchtisch",89],["Polsterhocker",59],["Vertäfelte Trennwand",95],["Sprossenfenster",115],["Offener Durchgang",85],["Thekenmodul",145],["Schirmlampe",65],["Farn im Terrakottatopf",48],["Bogenleuchte",89],["Bar · Messing",215],["Spülstation · Stahl",310],["Backtisch · Eiche",175],["Kassenmöbel · Graphit",460],["Kassenmöbel · Kirschrot",520],["Vorratswand · Emaille",235],
	["Tresen · Salbei",115],["Eckmodul · Salbei",75],["Tortenetagere",265],["Kaffeebar · Röstdosen",185],["Geschirrschrank",155],["Kräutertheke",125]]

# Entries 7–37 are saved by catalogue index. Keep the active terminal script.
static var models={}
static func make(id):
	if id==10: return display_case()
	if id==14: return preload("res://spielsystem/lounge.gd").make(id)
	var k=id-7
	if !models.has(k): models[k]=load("res://ausbau/atelier/%d.scn"%k)
	var n=models[k].instantiate()
	if id in [8,23,25]:
		var lamp=OmniLight3D.new()
		lamp.position={8:Vector3.UP*1.41,23:Vector3.UP*1.78,25:Vector3(.3,1.19,0)}[id]
		lamp.light_energy={8:.57,23:.77,25:.84}[id]
		lamp.light_color=Color("ffdbad")
		lamp.omni_range=3.6 if id==23 else 2.3
		n.add_child(lamp)
	return n

# Decorative samples only. Recipes and stock still belong to the service counter.
static func display_case():
	var unit=preload("res://ausbau/atelier/Konditorei.scn").instantiate()
	unit.add_child(preload("res://ausbau/atelier/Sicherheitsglas.scn").instantiate())
	var cakes=[2,3,4,11,13]
	for k in cakes.size():
		var plate=preload("res://produkte/spezial.gd").make(cakes[k])
		plate.position=Vector3(.289*(k-1),.811,.098) if k<3 else Vector3(.38*(k-3.5),1.100,.046)
		plate.scale=Vector3.ONE*(1.12 if k<3 else 1.41)
		unit.add_child(plate)
	return unit
