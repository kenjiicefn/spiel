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

func open(cell: Vector2i):
	if not floor_cells.has(cell):
		var p = Vector2(cell) * STEP
		var inside = (p.x > 90 or (p.x > -5.7 and p.x < 11.7 and p.y >= -3.4 and p.y <= 9.2 or (p.y>=6.35 and p.y<=10.35 and p.x>=-20 and p.x<=14)))
		if service: inside=p.x> -9. and p.x<12. and p.y> -15. and p.y<9.
		floor_cells[cell] = inside and city.allowed(p)
	return floor_cells[cell]

func clear_line(a: Vector2, b: Vector2):
	var steps = maxi(1, ceili(a.distance_to(b) / (.055 if service else .09)))
	for i in range(steps + 1):
		if not city.allowed(a.lerp(b, float(i) / steps)): return false
	return true

# Leave space beside shortcuts so a different frame rate cannot clip a corner.
func shortcut(a,b):
	if !clear_line(a,b): return false
	var margin=(b-a).normalized().orthogonal()*.055
	return clear_line(a+margin,b+margin) and clear_line(a-margin,b-margin)

func path(points, seated_end=false):
	if not is_instance_valid(city): return points
	var key = str(points, seated_end)
	if routes.has(key): return routes[key]
	var result = solve(points, seated_end)
	routes[key] = result
	return result

func solve(points, seated_end, check_edges=false):
	var start = points.front()
	var end = points.back()
	# The chair lies inside the table group's collision box. Enter from behind it.
	var goal = points[-2] if seated_end else end
	if !city.allowed(goal) or !city.allowed(start):
		return [] if service else [start]
	if shortcut(start,goal):
		return [start,goal,end] if seated_end else [start,end]
	var first = Vector2i((start / STEP).round())
	var queue = [first]
	var parents = {first:first}
	var cursor = 0
	while cursor < queue.size():
		var cell = queue[cursor]
		cursor += 1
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
			for i in range(2,line.size()):
				if not shortcut(smooth.back(),line[i]): smooth.append(line[i-1])
			smooth.append(goal)
			for k in range(1,smooth.size()):
				# city.allowed already includes the body. Only grid neighbours
				# and the final chair approach may use that exact clearance.
				var a=smooth[k-1]
				var b=smooth[k]
				if !(clear_line(a,b) if a.distance_to(b)<=.36 else shortcut(a,b)):
					# Only rescan all edges if a thin obstacle crossed the coarse route.
					if !check_edges: return solve(points,seated_end,true)
					return [] if service else [start]
			if seated_end: smooth.append(end)
			return fillets(smooth,seated_end)
		for delta in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
			var next = cell + delta
			if not parents.has(next) and open(next):
				# Rounding to the grid must not move the start across a divider.
				if (check_edges or cell==first) and !clear_line(anchor,Vector2(next)*STEP): continue
				parents[next] = cell
				queue.append(next)
	# No shortcut through walls when all other exits are blocked.
	return [] if service else [start]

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
