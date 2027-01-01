extends RefCounted

# People on the market square run errands: they look at the flowers, stand at
# the fountain, meet for a chat and disappear into one of the three shops.
# Every errand hangs on the free ring around the fountain.
const CENTRE=Vector2(24,31)
const RING=4.45
# [way from the ring, where to look, seconds, kind]
const LOOK=0
const CHAT=1
const INSIDE=2
static var errands=[]
var walkers=[]
var chance=RandomNumberGenerator.new()

static func plan():
	if !errands.is_empty(): return errands
	for side in [-1.,1.]:
		# Two places in front of each stall.
		var stall=Vector2(24+side*5.65,24.5)
		var front=Vector2(-side*.58,.81)
		for q in [-.42,.42]: errands.append([[stall+front*1.72+front.orthogonal()*q],stall,9.,LOOK])
		errands.append([[Vector2(24+side*3.1,31)],CENTRE,7.,LOOK])
		errands.append([[Vector2(24,31+side*3.1)],CENTRE,7.,LOOK])
		# Somebody waits, somebody else joins in.
		var a=Vector2(24+side*5.7,32.1)
		var b=Vector2(24+side*5.7,33.)
		errands.append([[a],b,16.,CHAT])
		errands.append([[b],a,16.,CHAT])
		errands.append([[Vector2(24+side*2.5,34.9),Vector2(24+side*2.5,35.85)],Vector2(24+side*2.5,37.),8.,LOOK])
	for x in [14.,24.,34.]:
		var way=[Vector2(x,35.6),Vector2(x,37.25)]
		if x!=24.:
			var s=signf(x-24.)
			way=[Vector2(24+s*3.5,34.72),Vector2(x-s*1.1,34.72)]+way
		for s in [-1.,1.]:
			errands.append([way+[Vector2(x+s*2.8,37.6),Vector2(x+s*2.95,39.3)],Vector2(x+s*4.4,39.3),11.,INSIDE])
			errands.append([way+[Vector2(x+s*2.8,37.6),Vector2(x+s*2.95,41.6)],Vector2(x+s*4.4,41.6),11.,INSIDE])
	return errands

func enter(actors):
	plan()
	chance.seed=7
	for i in actors.size():
		var start=i*4%errands.size()
		walkers.append({"actor":actors[i],"errand":start,"from":start,"route":[],"gone":0.,"wait":i*1.9,"aside":0.,"dir":Vector2.ZERO,"pace":chance.randf_range(.72,.95)})
		var at=errands[start][0].back()
		actors[i].position=Vector3(at.x,0,at.y)
		turn(walkers[i])

func turn(walker):
	var actor=walker.actor
	var to=errands[walker.errand][1]-Vector2(actor.position.x,actor.position.z)
	actor.rotation.y=atan2(to.x,to.y)

# Back to the ring, the shorter way round and out again. Two errands in the
# same shop meet at their last common corner instead.
static func route(from,to):
	var back=errands[from][0]
	var out=errands[to][0]
	var shared=0
	while shared<mini(back.size(),out.size()) and back[shared]==out[shared]: shared+=1
	var line=[]
	for i in range(back.size()-1,maxi(shared-1,0)-1,-1): line.append(back[i])
	if shared==0:
		var a=(back[0]-CENTRE).angle()
		var turn_by=angle_difference(a,(out[0]-CENTRE).angle())
		var steps=maxi(1,ceili(absf(turn_by)/.3))
		for i in steps+1: line.append(CENTRE+Vector2.from_angle(a+turn_by*i/steps)*RING)
	for i in range(shared,out.size()): line.append(out[i])
	return line

func next(walker):
	var free=[]
	for i in errands.size():
		# A place stays taken until the last one has really walked away.
		if walkers.any(func(other): return other.errand==i or (other.from==i and !other.route.is_empty() and other.gone<3.)): continue
		# Joining somebody who already waits comes first.
		var partner=errands[i][3]==CHAT and walkers.any(func(other): return errands[other.errand][3]==CHAT and errands[other.errand][0].back()==errands[i][1])
		for n in (10 if partner else 1): free.append(i)
	var goal=free[chance.randi()%free.size()]
	walker.route=route(walker.errand,goal)
	walker.gone=0.
	walker.from=walker.errand
	walker.errand=goal
	walker.wait=errands[goal][2]*chance.randf_range(.7,1.4)

static func along(line,gone):
	for i in range(1,line.size()):
		var piece=line[i-1].distance_to(line[i])
		if gone<piece: return [line[i-1].lerp(line[i],gone/piece),(line[i]-line[i-1])/piece]
		gone-=piece
	return []

func step(g,dt):
	var eye=Vector2(g.cam.position.x,g.cam.position.z) if g.cam else Vector2.INF
	for walker in walkers:
		var actor=walker.actor
		var inside=actor.position.z>36.4
		if walker.route.is_empty():
			walker.wait-=dt
			turn(walker)
			actor.walk(dt,0.)
			var kind=errands[walker.errand][3]
			var partner=kind==CHAT and walkers.any(func(other): return other!=walker and other.route.is_empty() and errands[other.errand][0].back()==errands[walker.errand][1])
			var beat=fposmod(g.tick*.19+float(walker.errand%2)*.5,1.)
			actor.express(.65 if partner else .35,1. if partner and beat<.44 else 0.,dt)
			if walker.wait<=0.: next(walker)
		else:
			var here=Vector2(actor.position.x,actor.position.z)
			var at=along(walker.route,walker.gone)
			if at.is_empty(): at=[walker.route.back(),at_end(walker.route)]
			# Step to the right of whoever comes, slow down right behind them.
			var near=INF
			var side=1.
			var polite=false
			for other in walkers:
				if other==walker: continue
				var there=Vector2(other.actor.position.x,other.actor.position.z)
				var gap=ahead(here,at[1],there)
				if gap>=near: continue
				near=gap
				# Two who meet both keep right. Around anybody else the free side is best.
				# One of the two lets the other pass.
				var meets=!other.route.is_empty() and other.dir.dot(at[1])<.3
				polite=meets and gap<1.1 and walkers.find(other)<walkers.find(walker)
				side=1. if meets or (there-here).dot(at[1].orthogonal())>=0. else -1.
			var player=ahead(here,at[1],eye)
			if player<near:
				near=player
				side=1. if (eye-here).dot(at[1].orthogonal())>=0. else -1.
			walker.dir=at[1]
			var wish=.52*side*clampf((2.6-near)/.8,0.,1.)
			walker.aside=move_toward(walker.aside,wish,dt*(.9 if near<INF else .35))
			if here.distance_to(at[0])<.9: walker.gone+=walker.pace*dt*(.12 if polite else .35 if near<.8 else 1.)
			at=along(walker.route,walker.gone)
			if at.is_empty(): at=[walker.route.back(),at_end(walker.route)]
			var left=at[0].distance_to(walker.route.back())
			var spot=at[0]-at[1].orthogonal()*walker.aside*clampf(left/.8,0.,1.)
			if !g.city.allowed(spot): spot=at[0]
			# Never jump back onto the line, a step has human length.
			# Nobody comes closer than an arm's length.
			for other in walkers:
				if other==walker: continue
				var gap=spot-Vector2(other.actor.position.x,other.actor.position.z)
				if gap.length()<.62: spot+=(gap.normalized() if gap.length()>.01 else at[1])*(.62-gap.length())
			spot=free_step(g.city,here,spot,at[0],maxf(walker.pace*1.5*dt,.002))
			var moved=spot-here
			if moved.length_squared()>.0000001: actor.rotation.y=atan2(moved.x,moved.y)
			actor.position=Vector3(spot.x,0,spot.y)
			actor.express(.45,0.,dt)
			actor.walk(dt,walker.pace)
			if walker.gone>=length(walker.route) and here.distance_to(walker.route.back())<.03:
				walker.route=[]
				walker.aside=0.
		actor.pose_hand(Vector4.ZERO)
		actor.shelter(g.state,!inside,dt)

# One step towards the wish, otherwise back to the line or along the edge.
static func free_step(city,here,wish,line,reach):
	for goal in [wish,line,Vector2(line.x,here.y),Vector2(here.x,line.y)]:
		var spot=here.move_toward(goal,reach)
		if city.allowed(spot): return spot
	return here

static func at_end(line): return (line[-1]-line[-2]).normalized()

static func length(line):
	var sum=0.
	for i in range(1,line.size()): sum+=line[i-1].distance_to(line[i])
	return sum

# Distance to somebody in front, or INF.
static func ahead(here,dir,other):
	var to=other-here
	if !to.is_finite() or to.length_squared()>7. or to.dot(dir)<=.1: return INF
	if absf(to.dot(dir.orthogonal()))>.75: return INF
	return to.length()
