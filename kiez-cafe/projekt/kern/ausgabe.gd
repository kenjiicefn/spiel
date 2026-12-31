extends RefCounted

const Plate=preload("res://produkte/teller.gd")
var models={}
var hand_model
var shown=-1
var places=[]
var aim_id=-1
var aim_batch=-1

static func reserved(s,id):
	var n=s.hands.values().count(id)+s.counter_goods.count(id)
	for batch in s.get("outbox",[]):
		if batch[0]==id and batch[2]>0 and s.hands.get(batch[2])==id: n-=1
	return n

static func available(s,id):
	return s.stock[id]-reserved(s,id)

static func ready(g):
	var s=g.state
	for id in g.basket():
		if s.counter_goods.count(id)<g.basket().count(id) or s.stock[id]<g.basket().count(id): return false
	return true

static func reconcile(g):
	var s=g.state
	if s.get("counter_ticket",-1)!=s.sold or !s.open:
		s.counter_goods.clear()
		s.counter_ticket=s.sold
	for id in s.counter_goods.duplicate():
		if s.stock[id]<s.counter_goods.count(id) or id not in g.basket(): s.counter_goods.erase(id)
	for peer in s.hands.keys():
		var id=s.hands[peer]
		if available(s,id)<0: s.hands.erase(peer)

static func shelf(id):
	# Two rows on the serving tray.
	if id<4: return Vector3(.135+id*.195,1.076,-1.0)
	if id<8: return Vector3(.135+(id-4)*.195,1.076,-1.205)
	return Vector3(-3.85+((id-8)%6)*.32,1.056,-1.24+floori((id-8)/6.)*.345)

# Served dishes stand on the free counter between the tray and the guest.
static func handed(k): return Vector3(.36+.3*k,1.056,-.64)

static func offset(g):
	var delta=g.state.get("fixtures",{}).get(11,[Vector2(-.4,-1)])[0]-Vector2(-.4,-1)
	return Vector3(delta.x,0,delta.y)

static func source_near(g,id,p):
	var point=shelf(id)+offset(g)
	if p.distance_to(Vector2(point.x,point.z))<2.6: return true
	if id<2 and g.on_work_side(p): return p.distance_to(g.POINTS[0])<2.6 or p.distance_to(g.POINTS[1])<2.6
	return false

static func transfer(g,peer,p,id):
	var s=g.state
	reconcile(g)
	var result=g.dispatch.interact(g,peer,p,id)
	if result!="": return result
	if id==-1:
		s.hands.erase(peer)
		return "Zurückgelegt"
	if id==-2:
		if p.distance_to(g.POINTS[3])>2.65: return "Näher an die Kasse gehen"
		var held=s.hands.get(peer,-1)
		if held<0: return "Nimm zuerst ein Produkt"
		if !s.open or s.time<s.arrive: return "Noch keine Bestellung"
		if s.counter_goods.count(held)>=g.basket().count(held): return "Nicht bestellt   ·   Q zurücklegen"
		s.hands.erase(peer)
		s.counter_goods.append(held)
		return g.FOOD[held]+" abgestellt"
	if id<0 or id>=g.FOOD.size() or !source_near(g,id,p): return "Zu weit weg"
	if s.hands.has(peer) or s.carrier==peer or s.trash_owner==peer: return "Hände belegt"
	if available(s,id)<=0: return "Kein Vorrat"
	s.hands[peer]=id
	if id<2: s.on_tray[id]=false
	return g.FOOD[id]+"   ·   An der Kasse abstellen"

func render(g):
	var s=g.state
	var held=s.hands.get(g.multiplayer.get_unique_id(),-1)
	if shown!=held:
		if is_instance_valid(hand_model): hand_model.queue_free()
		shown=held
		if held>=0:
			hand_model=Plate.make(held)
			g.cam.add_child(hand_model)
			hand_model.position=Vector3(.228,-.212,-.425)
			hand_model.scale=Vector3.ONE*.72
	if is_instance_valid(hand_model): hand_model.visible=g.playing and g.page==""
	for id in g.FOOD.size():
		var visible=s.open and s.time>=s.arrive and id in g.basket() and available(s,id)>0
		if id<4: g.team.served[id].visible=visible
		elif id<8: g.team.specials[id-4].visible=visible
		else:
			if visible and !models.has(id):
				var plate=Plate.make(id)
				g.add_child(plate)
				plate.position=shelf(id)
				models[id]=plate
			if models.has(id):
				models[id].position=shelf(id)+offset(g)
				models[id].visible=visible
	while places.size()>s.counter_goods.size():
		places.pop_back().queue_free()
	for k in s.counter_goods.size():
		var id=s.counter_goods[k]
		if k<places.size() and places[k].get_meta("dish")==id:
			places[k].position=handed(k)+offset(g)
			continue
		var dish=Plate.make(id)
		dish.set_meta("dish",id)
		g.add_child(dish)
		dish.position=handed(k)+offset(g)
		if k<places.size():
			places[k].queue_free()
			places[k]=dish
		else: places.append(dish)

func focus(g):
	aim_id=-1
	var dir=-g.cam.global_basis.z
	aim_batch=-1
	if g.pos.y< -5.49 and g.pos.x<0:
		var nearest=.139
		var queue=g.state.get("outbox",[])
		for index in queue.size():
			var batch=queue[index]
			var id=batch[0]
			if batch[2]!=0 or g.dispatch.source(g,id).distance_to(g.pos)>=1.9: continue
			var targets=[]
			if id<8:
				targets.append(g.dispatch.plate_point(g,id))
			else:
				var tray=g.city.wing.output[int((id-8)/2)][id%2]
				for dish in tray.get_children():
					if dish.is_visible_in_tree(): targets.append(dish.global_position)
			for point in targets:
				var delta=point+Vector3.UP*.054-g.cam.global_position
				var depth=delta.dot(dir)
				var miss=(delta-dir*depth).length()
				if depth>0 and depth<2.6 and miss<nearest:
					nearest=miss
					aim_id=id
					aim_batch=index
		return aim_id
	var best=.13
	for id in g.FOOD.size():
		if available(g.state,id)<=0 or !g.state.open or g.state.time<g.state.arrive or id not in g.basket(): continue
		var points=[shelf(id)+offset(g)+Vector3.UP*.075]
		if id<2 and g.state.on_tray[id] and g.on_work_side(g.pos):
			var cup=Vector3(g.FRONT[id].x,1.26,-4.186)
			points.append(cup)
		for p in points:
			var delta=p-g.cam.global_position
			var depth=delta.dot(dir)
			if depth<=0 or depth>2.55: continue
			var miss=(delta-dir*depth).length()
			if miss<best:
				best=miss
				aim_id=id
	return aim_id
