extends RefCounted

# Sample the same walkable floor as the player. Keep routes until a furnishing changes.
const STEP = 0.2
var city
var service=false
var layout=""
var revision=0
var snapshot=[]
var routes = {}
var floor_cells = {}
# Raster shared by everybody who walks here. Only used while a search is running.
const Ground=preload("res://npc/boden.gd")
var ground

func refresh(state, tables, angles):
	# Staff pass empty table arrays, so include the actual movable tables as well.
	# Snapshot nested arrays only on changes, including in-place scanner edits.
	var key=[state.extra,state.furniture,state.free_pos,tables,angles,state.level,
		state.terrace,state.machines,state.projects,state.sites,state.get("fixtures",{}),
		state.get("district",0),state.get("turns",[]),state.get("table_pos",[]),
		state.get("table_rot",[]),state.get("layout",[]),state.get("permits",[]),
		state.get("kitchen_open",false),state.get("wc_open",[]),state.get("interior",0)]
	if is_instance_valid(city) and city.get("passage")!=null:
		key.append(city.passage.contains(Vector2(-5.15,-5)))
	if is_instance_valid(city) and city.get("wing")!=null:
		var bath=city.wing.bath
		key.append(bath.control.passable())
		key.append(bath.second.passable())
	if is_instance_valid(city) and city.get("doors")!=null:
		# The sliding leaves can still be moving after the flag changed.
		key.append(city.doors.opening.duplicate())
	if key!=snapshot:
		snapshot=key.duplicate(true)
		revision+=1
		layout=str(revision)
		routes.clear()
		floor_cells.clear()
		if is_instance_valid(city) and city.has_method("hold"): Ground.of(city).sync(state)
	elif is_instance_valid(city) and city.has_meta("boden"): Ground.of(city).settle()
	if service and is_instance_valid(city) and city.has_meta("boden"): Ground.of(city).warm()

# For whoever moves something without telling the state.
func forget():
	routes.clear()
	floor_cells.clear()
	if is_instance_valid(city) and city.has_meta("boden"): Ground.of(city).clear()

func open(cell: Vector2i):
	if not floor_cells.has(cell):
		var p = Vector2(cell) * STEP
		var inside = (p.x > 90 or (p.x > -5.7 and p.x < 11.7 and p.y >= -3.4 and p.y <= 9.2 or (p.y>=6.35 and p.y<=10.35 and p.x>=-20 and p.x<=14)))
		if service: inside=p.x> -9. and p.x<12. and p.y> -15. and p.y<9.
		floor_cells[cell] = inside and (ground.spot(p) if ground!=null else city.allowed(p))
	return floor_cells[cell]

func clear_line(a: Vector2, b: Vector2):
	var steps = maxi(1, ceili(a.distance_to(b) / (.055 if service else .09)))
	# Spread samples first: a wall in the way shows up after a few of them.
	if ground!=null:
		# Looking the squares up here saves a call for each sample.
		for offset in [0,4,2,6,1,3,5,7]:
			for i in range(offset,steps+1,8):
				var p=a.lerp(b,float(i)/steps)
				var x=floori((p.x-Ground.ORIGIN.x)/Ground.FINE)
				var y=floori((p.y-Ground.ORIGIN.y)/Ground.FINE)
				if x>=0 and y>=0 and x<Ground.COLUMNS and y<Ground.ROWS and ground.squares[y*Ground.COLUMNS+x]==Ground.FREE: continue
				if !ground.allowed(p): return false
		return true
	for offset in [0,4,2,6,1,3,5,7]:
		for i in range(offset,steps+1,8):
			if not city.allowed(a.lerp(b, float(i) / steps)): return false
	return true

# First point of the line where nobody can stand, or null.
func stumble(a,b):
	var steps=maxi(1,ceili(a.distance_to(b)/(.055 if service else .09)))
	for i in steps+1:
		if not city.allowed(a.lerp(b,float(i)/steps)): return a.lerp(b,float(i)/steps)
	return null

# Leave space beside shortcuts so a different frame rate cannot clip a corner.
func shortcut(a,b):
	if !clear_line(a,b): return false
	var margin=(b-a).normalized().orthogonal()*.055
	return clear_line(a+margin,b+margin) and clear_line(a-margin,b-margin)

# Last point of the line in straight reach of the given one. Reaches out in
# doubling steps and closes in by halves instead of trying every point.
func farthest(line,at):
	var near=at+1
	var far=line.size()
	var stride=2
	while near+stride<far and shortcut(line[at],line[near+stride]):
		near+=stride
		stride*=2
	far=mini(far,near+stride)
	while far-near>1:
		var middle=(near+far)>>1
		if shortcut(line[at],line[middle]): near=middle
		else: far=middle
	return near

func path(points, seated_end=false):
	if not is_instance_valid(city): return points
	var key = str(points, seated_end)
	if routes.has(key): return routes[key]
	var result = solve(points, seated_end)
	routes[key] = result
	return result

func solve(points, seated_end):
	# Collect the furniture once for the whole search, see city.gd.
	var still=city.has_method("hold")
	if still:
		city.hold()
		ground=Ground.of(city)
	var result=search(points,seated_end)
	# The raster is only a shortcut. The finished route is walked once for real.
	for attempt in 4:
		if ground==null: break
		var bump=null
		for i in range(1,result.size()-int(seated_end)):
			bump=stumble(result[i-1],result[i])
			if bump!=null: break
		if bump==null: break
		if attempt<3: ground.mark(Rect2(bump,Vector2.ZERO).grow(.12))
		else: ground=null
		result=search(points,seated_end)
	ground=null
	if still: city.release()
	return result

func search(points, seated_end, check_edges=false):
	var start = points.front()
	var end = points.back()
	# The chair lies inside the table group's collision box. Enter from behind it.
	var goal = points[-2] if seated_end else end
	if !city.allowed(goal) or !city.allowed(start):
		return [] if service else [start]
	if shortcut(start,goal):
		return [start,goal,end] if seated_end else [start,end]
	var first = Vector2i((start / STEP).round())
	if enclosed(goal,first,start.distance_to(goal)): return [] if service else [start]
	# Steps towards the goal stay in this round, detours wait for the next one.
	# So the floor is only searched around the obstacles, not in every corner.
	var aim = Vector2i((goal / STEP).round())
	var round_now = [first]
	var round_next = []
	var parents = {first:first}
	var cost = {first:0}
	var done = {}
	while !round_now.is_empty() or !round_next.is_empty():
		if round_now.is_empty():
			round_now=round_next
			round_now.reverse()
			round_next=[]
		var cell = round_now.pop_back()
		if done.has(cell): continue
		done[cell]=true
		var pos = Vector2(cell)*STEP
		var anchor=start if cell==first else pos
		if anchor.distance_to(goal)<.36 and clear_line(anchor,goal):
			var line = [goal]
			while cell != first:
				line.append(Vector2(cell)*STEP)
				cell = parents[cell]
			line.append(start)
			line.reverse()
			var smooth = [start]
			var at = 0
			while at<line.size()-1:
				var next=farthest(line,at)
				# city.allowed already includes the body. Only grid neighbours
				# and the final chair approach may use that exact clearance.
				var a=line[at]
				var b=line[next]
				if next==at+1 and !(clear_line(a,b) if a.distance_to(b)<=.36 else shortcut(a,b)):
					# Only rescan all edges if a thin obstacle crossed the coarse route.
					if !check_edges: return search(points,seated_end,true)
					return [] if service else [start]
				smooth.append(b)
				at=next
			if seated_end: smooth.append(end)
			return fillets(smooth,seated_end)
		var way = aim-cell
		var price = cost[cell]+1
		# The longer remaining side comes last and is tried first.
		for delta in ([Vector2i.UP,Vector2i.DOWN,Vector2i.LEFT,Vector2i.RIGHT] if absi(way.x)>absi(way.y) else [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]):
			var next = cell + delta
			if !done.has(next) and price<cost.get(next,1<<30) and open(next):
				# Rounding to the grid must not move the start across a divider.
				if (check_edges or cell==first) and !clear_line(anchor,Vector2(next)*STEP): continue
				parents[next] = cell
				cost[next] = price
				if delta.x*way.x+delta.y*way.y>0: round_now.append(next)
				else: round_next.append(next)
	# No shortcut through walls when all other exits are blocked.
	return [] if service else [start]

# A chair pushed into a corner can leave a free spot nobody gets to. Looking
# around the goal first tells so before the whole house has been searched.
func enclosed(goal,first,distance):
	if distance<1.: return false
	var seen={}
	var queue=[]
	var middle=Vector2i((goal/STEP).round())
	for x in range(-2,3):
		for y in range(-2,3):
			var cell=middle+Vector2i(x,y)
			var spot=Vector2(cell)*STEP
			if spot.distance_to(goal)<.36 and open(cell) and clear_line(spot,goal):
				seen[cell]=true
				queue.append(cell)
	var cursor=0
	while cursor<queue.size():
		if queue.size()>160: return false
		for delta in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
			var next=queue[cursor]+delta
			if next==first: return false
			if !seen.has(next) and open(next):
				seen[next]=true
				queue.append(next)
		cursor+=1
	return true

# Only round a bend if the entire curve stays inside the same walkable floor.
func fillets(line,seated_end):
	if line.size()<3: return line
	var result=[line.front()]
	for i in range(1,line.size()-1):
		var pivot=line[i]
		var incoming=pivot-line[i-1]
		var outgoing=line[i+1]-pivot
		var r=minf(.37,.32*minf(incoming.length(),outgoing.length()))
		if r<.05 or (seated_end and i==line.size()-2):
			result.append(pivot)
			continue
		var a=pivot-incoming.normalized()*r
		var b=pivot+outgoing.normalized()*r
		var curve=[a]
		for k in range(1,6):
			var t=k*.2
			var q=a.lerp(pivot,t).lerp(pivot.lerp(b,t),t)
			if !shortcut(curve.back(),q):
				curve.clear()
				break
			curve.append(q)
		if curve.is_empty(): result.append(pivot)
		else: result.append_array(curve)
	result.append(line.back())
	return result
