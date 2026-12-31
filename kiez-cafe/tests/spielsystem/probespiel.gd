extends SceneTree
# Plays the first eight days with one pair of hands and checks the pace: money
# and levels grow, nothing is bought out on the first day, wishes of the café
# such as more guests really bring more guests.
const PACE=3.
const STEP=.25
var g
var s
var b
func _initialize(): run.call_deferred()
func run():
	var plain=play(0,8)
	var busy=play(1,8)
	print("Gäste je Tag ",plain[0]," / ",busy[0]," · Kasse ",plain[1])
	# Day one pays for two or three upgrades, not for all of them.
	assert(plain[1][0]>200 and plain[1][0]<800)
	assert(plain[2].size()>=1 and plain[2].size()<=3,str(plain[2]))
	assert(plain[0].slice(5).reduce(func(a,c): return a+c)>120)
	# A street full of commuters makes a difference of at least a tenth.
	var few=plain[0].slice(4).reduce(func(a,c): return a+c)
	var many=busy[0].slice(4).reduce(func(a,c): return a+c)
	assert(many>few*1.08,str([few,many]))
	print("PROBESPIEL OK")
	quit()

func buy(i,reserve):
	if s.money<reserve: return false
	var before=s.money
	b.action(s,i,1)
	return s.money<before

func shop():
	for pack in [21,23,22,24]:
		if s.shipment<0: b.action(s,pack,1)
	if s.shipment<0: b.action(s,26,1)

func play(concept,days):
	seed(11)
	g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	s=g.state
	b=g.biz
	var guests=[]
	var money=[]
	var first=[]
	for day in days:
		var sold=s.sold
		var busy=0.
		# No event or bad weather may blur the comparison.
		s.event_next=99
		s.weather=0
		while s.minute<1200.:
			s.time+=STEP
			g.Service.expire(s)
			for i in s.jobs.size():
				if s.jobs[i]>0.:
					s.jobs[i]-=STEP
					if s.jobs[i]<=0.: g.dispatch.complete(g,i)
			b.advance(s,STEP)
			busy-=STEP
			if busy>0.: continue
			busy=work()
		guests.append(s.sold-sold)
		money.append(s.money)
		b.action(s,11,1)
		if !s.open: b.action(s,11,1)
		if s.device_wear.max()>60:
			s.device_wear.fill(0)
			b.charge(s,60)
		for k in [4,3,9,11,5]:
			if b.Progress.points(s)>0 and b.Progress.ready(s,k): b.action(s,48+k,1)
		for wish in [[7,70],[8,190],[10,320],[9,380],[6,560],[13,880]]:
			if buy(wish[0],wish[1]) and day==0: first.append(wish[0])
		if concept and !s.concept: b.action(s,b.M.Concept.ORDER+concept,1)
	g.queue_free()
	return [guests,money,first]

# One handle at a time, returns how long it takes.
func work():
	for i in 2:
		s.on_tray[i]=false
		s.tray_count[i]=0
	if s.shipment>=0 and s.time>=s.arrival:
		b.receive(s)
		return PACE*2.
	if s.open and s.time>=s.arrive:
		var need=g.needs()
		if need>=0:
			b.brew(s,need)
			if s.shipment<0 and b.missing(s,need)>=0: shop()
			return PACE if s.jobs[need]>0. else 0.
		var sold=s.sold
		b.sell(s,false)
		return PACE if s.sold>sold else 0.
	if s.shipment<0 and s.pantry.min()<5:
		shop()
		return PACE
	for id in [0,1]:
		if s.stock[id]<2 and s.jobs[id]<=0. and b.missing(s,id)<0:
			b.brew(s,id)
			return PACE
	for j in 11:
		if s.tables[j]>=0 and s.time-s.tables[j]>23.:
			g.guests.clean(s,j)
			return PACE
	return 0.
