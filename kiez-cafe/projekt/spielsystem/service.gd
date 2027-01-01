extends RefCounted

const Shop = preload("res://spielsystem/sortiment.gd")
const Progress = preload("res://ausbau/progress.gd")
const BIN = Vector2(-6.15, 6.85)
const WALL = Vector2(5.83,-8.5)
const BOX = Vector2(3.2,-6.0)
const LIFE = 180.0

const Coffee=preload("res://spielsystem/kaffee.gd")
const Management=preload("res://spielsystem/management.gd")
static func init(s):
	if !s.has("fruit"): s.fruit=[0,0,0]
	Management.init(s)
	preload("res://spielsystem/viertel.gd").init(s)
	preload("res://spielsystem/touren.gd").init(s)
	preload("res://spielsystem/winter.gd").init(s)
	preload("res://spielsystem/sauber.gd").init(s)
	preload("res://spielsystem/zuhause.gd").init(s)
	preload("res://ausbau/ausbau.gd").prepare(s)
	if !s.has("wc_open"):
		s.wc_open=[true,true,true,true]
		for i in [0,2]:
			if s.table_pos[i]==null and s.table_rot[i]==0: s.table_rot[i]=1
	s.merge({"pickups":[],"snack_id":0,"kiosk_tail":[],"bath":[0,0,0,0,0,0],"menu_tv":false,"parallel_item":-1,"snack_until":0.,"kiosk_sales":0,"cups":[[],[]],"batch":[1,1],"waste":0,"empties":0,"trash_owner":0,
		"extra":[],"ledger":[0,0,0,0],"receipt":[],"cash":0,"card":0})
	if !s.has("on_tray"): s.on_tray=[s.stock[0]>0,s.stock[1]>0]
	if !s.has("tray_count"): s.tray_count=[mini(s.stock[0],3),mini(s.stock[1],3)]
	if !s.has("reviews"): s.reviews=[0,0,0,0,0]
	while s.tables.size()<15: s.tables.append(-1.)
	for i in 2:
		while s.cups[i].size()<s.stock[i]:
			s.cups[i].append([s.time+LIFE,s.cups[i].size()<s.selects[i]])

static func consume(s,i,count):
	if i>=2: return
	for j in count:
		if s.cups[i].is_empty(): break
		if s.cups[i].pop_front()[1]: s.selects[i]=maxi(0,s.selects[i]-1)

	s.tray_count[i]=mini(s.tray_count[i],s.cups[i].size())
	if s.cups[i].is_empty(): s.on_tray[i]=false

# Quality of the cup that is served next. Cups from older saves are average.
static func taste(s,i):
	return s.cups[i][0][2] if !s.cups[i].is_empty() and s.cups[i][0].size()>2 else 58

static func expire(s,overnight=false):
	for i in 2:
		while not s.cups[i].is_empty() and (overnight or s.cups[i][0][0]<=s.time):
			consume(s,i,1)
			s.stock[i]-=1
			s.waste+=1

static func complete(s,i):
	var amount=2 if s.bulk else 1
	if i<2:
		s.on_tray[i]=true
		amount=clampi(s.batch[i],1,4)
		s.tray_count[i]=amount
		s.batch[i]=1
		var plain=Coffee.finished(s,i,false)
		var best=Coffee.finished(s,i,s.precision[i])
		for j in amount: s.cups[i].append([s.time+Coffee.warm(s,i),s.precision[i] and j==0,best if j==0 else plain])
	if i>=8 and s.projects[5]: amount+=2
	s.stock[i]+=amount

static func batch(b,s,i,count):
	if i not in [0,1] or count<1 or count>Coffee.capacity(s,i): return "Diese Maschine schafft so viele Tassen nicht"
	if s.jobs[i]>0: return "Maschine belegt"
	var parts=Management.Recipe.parts(s,i,b.RECIPE[i])
	for ingredient in parts:
		if s.pantry[ingredient]<count*parts.count(ingredient): return "Zu wenig "+b.ING[ingredient]
	if Coffee.lacking(s,i,count): return Coffee.lacking(s,i,count)
	var result=b.brew(s,i)
	if s.jobs[i]>0:
		for ingredient in parts: s.pantry[ingredient]-=count-1
		Management.balance_stock(s)
		s.batch[i]=count
		if count>1: Coffee.brewed(s,i,count-1,s.brew_auto[i])
	return result

# Record the room as it was when each guest was served.
static func review(s,perfect):
	var decor=0
	var seats=0
	for loc in s.furniture:
		if loc>=0: decor+=1
	for piece in s.extra:
		if piece[1]==null: continue
		if piece[0] in [6,7,15,16,18]: seats+=1
		else: decor+=1
	var scores=[min(5,2+decor),clampi(5-ceili(maxf(0,s.waiting-12)/12),1,5),
		min(5,3+seats+int(perfect)),4]
	# Different guests prefer different records, including a quiet café.
	var preference=(s.reviews[0]+s.day)%4
	var distance=posmod(s.get("record_id",0)-preference,4)
	scores[3]=[5,4,3,4][distance]
	s.reviews[0]+=1
	for i in 4: s.reviews[i+1]+=scores[i]

static func close(s):
	if s.get("settled",0)>=s.day: return
	preload("res://spielsystem/viertel.gd").close(s)
	preload("res://spielsystem/touren.gd").close(s)
	Management.close(s)
	s.guard_summary=[s.get("guard_wages",0),s.get("guard_reports",0)]
	s.guard_active=false
	s.guard_reports=0
	s.guard_wages=0
	s.last_reviews=s.reviews.duplicate()
	s.reviews.fill(0)
	s.parallel_item=-1
	s.kiosk_tail.clear()
	s.pickups.clear()
	var a=s.ledger
	s.receipt=[s.day,a[0]+s.sales,a[1]+s.expenses,a[2]+s.payroll,a[3],s.waste,s.cash,s.card]
	s.ledger=[-s.sales,-s.expenses,-s.payroll,0]
	s.waste=0
	s.cash=0
	s.card=0

static func admin_base(g):
	g.shot=true
	g.start(false)
	var s=g.state
	s.fruit=[50,50,50]
	s.fruit_lots={}
	s.fruit_closed=0
	s.fruit_losses=[0,0,0]
	s.money=100000
	s.day=100
	s.xp_credit=Progress.threshold(100)
	s.skills.fill(1)
	for i in 4: s.skills[12+i]=Progress.MASTER[i][2]
	s.permits.fill(true)
	s.machines.fill(true)
	s.projects.fill(true)
	s.mastery=25
	s.academy=[5,5,5,5,5]
	s.break_room=3
	s.licences.fill(true)
	s.special_sales.fill(30)
	s.furniture.fill(-1)
	s.crew.fill(2)
	s.pantry.fill(250)
	for key in ["level","oven","fast","bulk","tips","terrace","strings"]: s[key]=true
	g.last_rank=100
	g.message("Testcafé  ·  Alle Geräte aktiv, Personal pausiert  ·  Ohne Speichern")

# The code opens a furnished, unsaved demonstration. Ordinary saves never call this.
static func admin(g):
	# All new counters, devices and applicants start at the highest level.
	admin_base(g)
	var s=g.state
	Management.Regulars.showcase(s)
	s.network=255
	s.map_orders=true
	s.training=5
	s.manager=true
	s.contracts.fill(1)
	s.morale.fill(100)
	s.strain.fill(0)
	s.device_wear.fill(0)
	s.wear=0
	s.sick=-1
	s.roster.fill(0)
	s.duty.fill(true)
	s.care=1
	s.stars.fill(5)
	preload("res://spielsystem/winter.gd").admin(s)
	# Activate every specialty team in the unsaved showcase.
	s.winter.staff.fill(31)
	s.winter.rest.fill(0)
	s.winter.sold=100
	s.goal_wins=15
	s.district=127
	s.interior=31
	s.van=true
	s.branch=3
	s.branch_goods=180
	# Fill the fully upgraded warehouse only in the unsaved admin café.
	var supply=preload("res://spielsystem/winter.gd")
	var amount=supply.capacity(s)
	s.pantry.fill(amount)
	s.winter.stock.fill(amount)
	s.lots=[[],[],[],[]]
	s.security=2
	s.exit_scan=true
	# Ceiling anchors, yaw and tilt in radians.
	s.cctv=[
		[Vector2(0,4.9),0.,-.48],[Vector2(3,-10.4),0.,-.54],
		[Vector2(-4.9,-3.9),-2.4,-.54],[Vector2(4.9,-3.6),2.45,-.58],
		[Vector2(10.9,4.8),.67,-.56],[Vector2(7,-3.8),-2.6,-.54],
		[Vector2(1,-6.1),-.6,-.75],[Vector2(4.9,-20.3),2.86,-.52]]
	s.reviews=[1,5,5,5,5]
	s.stars_total=5
	s.ratings=1
	s.menu_tv=true
	s.bath.fill(3)
	# Six owned decorations, including the usable record player. Keep both aisles clear.
	s.furniture=[0,1,6,3,4,6]
	s.free_pos[2]=Vector2(-5.4,4.35)
	s.free_pos[5]=Vector2(2.94,5.36)
	s.extra=[
		[14,Vector2(-1.84,3.9),0,-1],[14,Vector2(1.84,3.9),0,-1],
		# Keep the entire right approach to the gallery clear.
		[16,Vector2(7.5,-3.5),0,-1],
		[17,Vector2(8.,-1.75),0,-1],
		[8,Vector2(9.25,-4.),0,-1],
		[6,Vector2(96.4,3.54),0,11],[6,Vector2(100.65,3.54),0,12],
		[6,Vector2(105.25,3.54),0,13],[6,Vector2(109.35,3.54),0,14],
		[16,Vector2(97.2,-2.95),0,-1],[17,Vector2(97.2,-1.23),0,-1],
		[7,Vector2(95.47,-1.24),1,-1],[18,Vector2(98.67,-1.14),0,-1],
		[8,Vector2(95.18,-3.45),0,-1],[9,Vector2(99.18,-3.87),0,-1],
		[15,Vector2(103,-3.66),0,-1],[17,Vector2(103,-2.36),0,-1],
		[7,Vector2(101.65,-2.36),1,-1],[7,Vector2(104.35,-2.36),3,-1],
		[11,Vector2(100.38,-3.81),0,-1],[8,Vector2(104.58,-3.81),0,-1],
		[12,Vector2(106.33,-3.72),0,-1],[9,Vector2(108.12,-3.72),0,-1],
		[13,Vector2(106.24,-1.75),0,-1],[11,Vector2(110.74,1.52),0,-1]]
	s.stock.fill(3)
	s.on_tray.fill(true)
	s.tray_count.fill(3)
	s.selects.fill(3)
	s.crew.fill(1)
	s.cleaner=3
	s.pricing=2
	s.wc_open.fill(true)
	s.cellar_open=true
	s.kitchen_open=true
	init(s)
	g.build.sync_extra(g,true)
	g.pos=Vector2(0,5.48)
	g.yaw=0.
	g.pitch=-.12
	g.message("E am Terminal   ·   Galerie rechts hinten   ·   Ohne Speichern")
