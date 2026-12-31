extends SceneTree
# Every product of the depot can be reached on foot from the entrance, in a
# small and in a fully extended café.
const STEP=.05
const START=Vector2(24,-19)

func _initialize(): run.call_deferred()

func walk(city):
	var seen={Vector2i.ZERO:true}
	var open=[Vector2i.ZERO]
	while !open.is_empty():
		var a=open.pop_back()
		for d in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
			var b=a+d
			var p=START+Vector2(b)*STEP
			if seen.has(b) or p.x<18.2 or p.x>29.8 or p.y< -29.8 or p.y> -18.8 or !city.allowed(p): continue
			seen[b]=true
			open.append(b)
	return seen

func offered(shop,seen,spot,look,wanted):
	# Any reachable place close to the goods will do, looking straight at them.
	for x in range(-4,5):
		for y in range(-4,5):
			var cell=Vector2i(((spot-START)/STEP).round())+Vector2i(x,y)
			if !seen.has(cell): continue
			var g=shop.game
			g.pos=START+Vector2(cell)*STEP
			var to=Vector3(look.x-g.pos.x,look.y-1.64,look.z-g.pos.y)
			g.yaw=atan2(-to.x,-to.z)
			g.pitch=atan2(to.y,Vector2(to.x,to.z).length())
			shop.update(.016)
			if shop.selected==wanted: return true
	return false

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	for full in [false,true]:
		if full: g.Service.admin(g)
		else: g.start(false)
		g._process(.01)
		var seen=walk(g.city)
		for side in [-1,1]:
			for i in 3:
				var x=24.+side*(2.33+i*1.21)
				assert(offered(g.shops,seen,Vector2(x,-28.35),Vector3(x,1.1,-29.1),108+i),"Obst %d %d"%[side,i])
			# The aisle between the two racks, looking at either of them.
			for face in [2.05,5.25]:
				for z in [-27.,-25.,-23.]:
					var x=24.+side*(3.65)
					assert(offered(g.shops,seen,Vector2(x,z),Vector3(24.+side*face,1.2,z),102),"Regal %s %s %s"%[side,face,z])
	print("DEPOTGAENGE OK")
	quit()
