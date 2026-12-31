extends RefCounted

# The café floor as a raster. A route asks for thousands of points, most of them
# far from any obstacle. Once a square and its rim are known to be free, nobody
# has to ask the city about it again until a piece of furniture moves.
const FINE=.05
const ORIGIN=Vector2(-12,-16)
const COLUMNS=520
const ROWS=560
enum {UNKNOWN,FREE,TAKEN,EDGE,LIVE}
# Pavement in front of the door, guest room and terrace, then the rooms at the back.
const ROOMS=[Rect2i(60,446,452,72),Rect2i(125,238,350,272),Rect2i(60,20,420,218)]
const PACE=80
var city
var points=PackedByteArray()
var squares=PackedByteArray()
var key=[]
var unsettled=false
var fresh=true
var cursor=0
var obstacles=null

static func of(city):
	if !city.has_meta("boden"):
		var ground=new()
		ground.city=weakref(city)
		ground.clear()
		city.set_meta("boden",ground)
	return city.get_meta("boden")

func clear():
	cursor=0
	obstacles=null
	points.resize(COLUMNS*ROWS)
	points.fill(UNKNOWN)
	squares.resize(COLUMNS*ROWS)
	squares.fill(UNKNOWN)
	# Doors move while people walk, their surroundings are always asked for live.
	var home=city.get_ref()
	if home.get("doors")!=null:
		for centre in home.doors.centres: mark(Rect2(centre,Vector2.ZERO).grow(1.1))
	mark(Rect2(-5.15,-5.1,0,0).grow(.8))

func mark(rect):
	var from=Vector2i(((rect.position-ORIGIN)/FINE).floor()).clamp(Vector2i.ZERO,Vector2i(COLUMNS-1,ROWS-1))
	var to=Vector2i(((rect.end-ORIGIN)/FINE).ceil()).clamp(Vector2i.ZERO,Vector2i(COLUMNS-1,ROWS-1))
	for y in range(from.y,to.y+1):
		for x in range(from.x,to.x+1): squares[y*COLUMNS+x]=LIVE

# Everything that can stand on the floor, without the doors.
func sync(state):
	var now=[state.extra,state.furniture,state.free_pos,state.level,state.terrace,state.machines,state.projects,
		state.sites,state.get("fixtures",{}),state.get("district",0),state.get("turns",[]),state.get("table_pos",[]),
		state.get("table_rot",[]),state.get("layout",[]),state.get("permits",[]),state.get("interior",0),
		state.get("winter",{}).get("fit",0),state.get("oven",false),state.get("vault",0)]
	if now==key: return
	key=now.duplicate(true)
	clear()
	unsettled=true

# The models follow the new state one step later, so look once more after that.
func settle():
	if !unsettled: return
	unsettled=false
	clear()
	if !fresh: return
	# The first guests arrive seconds after loading and need the pavement at once.
	fresh=false
	warm(ROOMS[0].get_area())

func point(x,y):
	var at=y*COLUMNS+x
	if points[at]==UNKNOWN:
		# Same sum as the search grid, which touches table edges to the millimetre.
		var place=Vector2(x-240,y-320)*FINE
		if x%4==0 and y%4==0: place=Vector2((x-240)>>2,(y-320)>>2)*.2
		points[at]=FREE if city.get_ref().allowed(place) else TAKEN
	return points[at]

# Free if all four corners are free. The corner of an obstacle may still reach in
# by less than a raster step, wege.gd finds that when it walks the route.
func judge(x,y):
	var at=y*COLUMNS+x
	var free=int(points[at]==FREE)+int(points[at+1]==FREE)+int(points[at+COLUMNS]==FREE)+int(points[at+COLUMNS+1]==FREE)
	var kind=FREE if free==4 else (TAKEN if free==0 else EDGE)
	squares[at]=kind
	return kind

func allowed(p):
	var x=floori((p.x-ORIGIN.x)/FINE)
	var y=floori((p.y-ORIGIN.y)/FINE)
	if x<0 or y<0 or x>=COLUMNS or y>=ROWS: return city.get_ref().allowed(p)
	var kind=squares[y*COLUMNS+x]
	if kind==UNKNOWN and x<COLUMNS-1 and y<ROWS-1 and points[y*COLUMNS+x]!=UNKNOWN and points[y*COLUMNS+x+1]!=UNKNOWN and points[(y+1)*COLUMNS+x]!=UNKNOWN and points[(y+1)*COLUMNS+x+1]!=UNKNOWN: kind=judge(x,y)
	return kind==FREE if kind==FREE or kind==TAKEN else city.get_ref().allowed(p)

# Fills the raster a few points per frame, so that no route has to wait for it.
func warm(count=PACE):
	var total=0
	for room in ROOMS:
		if cursor<total+room.get_area():
			var home=city.get_ref()
			if obstacles==null:
				home.hold()
				obstacles=home.held
			home.held=obstacles
			for k in mini(count,total+room.get_area()-cursor):
				var at=cursor-total
				point(room.position.x+at%room.size.x,room.position.y+floori(at/float(room.size.x)))
				cursor+=1
			home.release()
			return true
		total+=room.get_area()
	return false

# A single point of the search grid, which lies on the raster.
func spot(p):
	var x=roundi((p.x-ORIGIN.x)/FINE)
	var y=roundi((p.y-ORIGIN.y)/FINE)
	if x<0 or y<0 or x>=COLUMNS or y>=ROWS or squares[y*COLUMNS+x]==LIVE: return city.get_ref().allowed(p)
	return point(x,y)==FREE
