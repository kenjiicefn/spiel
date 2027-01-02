extends RefCounted
# What people wear besides jumper and trousers, by season. Coats when it is
# cold, skirts and dresses, short sleeves in summer. Each face keeps its
# wardrobe, so regulars stay recognisable. Models: tests/npc/garderobe.py.
const Model=preload("res://npc/modell.gd")
const COATS=["b08a5b","2c3440","5b3a34","3e4a3f","6a6f76","8c3b2e"]
const SKIRTS=["6d3f35","2f4038","39435c","8a6a3c","4b3348","74402f"]
const TIGHTS=["1d1f26","3a2626","2a2f2b"]
const SPRING=0
const SUMMER=1
const AUTUMN=2
const WINTER=3

# The season everybody dresses for. Set by the people in the street, who know
# the calendar. Until then all figures keep the clothes they were built with.
static var now=-1

static func season(s): return floori((s.get("day",1)-1)/7.)%4

# Which cut a figure wears: "", "Mantel", "Rock" or "Kleid".
static func cut(small,look,time):
	var pick=posmod(look,6)
	if time==WINTER: return "Mantel" if pick!=3 else ""
	if small and pick in [0,4]: return "Rock"
	if small and pick==2: return "Kleid"
	if time!=SUMMER and pick in [1,5]: return "Mantel"
	return ""

# The cut repeats every six figures, the colour must not follow the same beat.
static func shade(list,look): return Color(list[posmod(hash(look*31+7),list.size())])

static func dress(actor,look,time):
	if actor.wearing==time: return
	actor.wearing=time
	var cloth=actor.fabric
	if actor.own_style==null:
		actor.own_style=[cloth.get_shader_parameter("style"),cloth.get_shader_parameter("jeans"),cloth.get_shader_parameter("coat"),cloth.get_shader_parameter("vest")]
	var own=actor.own_style
	if actor.garment:
		actor.remove_child(actor.garment)
		actor.garment.queue_free()
		actor.garment=null
	var small=actor.small()
	var kind=cut(small,look,time)
	var style=own[0] if own[0]!=null else 0
	# Nobody wears a quilted vest over short sleeves.
	if time==SUMMER and style in [2,4]: style=[0,1,3][posmod(look,3)]
	if kind=="Kleid" and style in [2,4]: style=0
	cloth.set_shader_parameter("summer",time==SUMMER)
	cloth.set_shader_parameter("slim",kind in ["Rock","Kleid"])
	cloth.set_shader_parameter("style",5 if kind=="Mantel" else style)
	cloth.set_shader_parameter("coat",shade(COATS,look) if kind=="Mantel" else own[2])
	cloth.set_shader_parameter("vest",own[2] if kind=="Mantel" else own[3])
	cloth.set_shader_parameter("skirt",shade(SKIRTS,look))
	# Bare legs on warm days, tights otherwise.
	var legs=own[1]
	if kind in ["Rock","Kleid"]: legs=cloth.get_shader_parameter("skin") if time==SUMMER else Color(TIGHTS[posmod(look,TIGHTS.size())])
	cloth.set_shader_parameter("jeans",legs)
	if kind=="": return
	actor.garment=Model.put(actor,"%s%d"%[kind,1 if small else 0],Vector3.ZERO,cloth)
	actor.garment.visibility_range_end=60.
