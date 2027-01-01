extends RefCounted

# Specialty orders have their own tills. Never change the legacy guest index s.sold.
const ROLES=["Einkauf","Küche","Service","Reinigung"]
const NAMES=[["Toni","Kim","Omar","Lou","Alva"],["Finn","Ari","Emil","Ada","Nuri"],["Bo","Jasmin","Eli","Liv","Ben"],["Lina","Tom","Ava","Rami","Sina"]]
const WORK=["Füllt fehlende Zutaten nach","Bereitet Bestellungen zu","Kassiert fertige Bestellungen","Reinigt die Stationen"]
# Every applicant has one habit that shows at work, per area and level.
enum {SWIFT,THRIFTY,WARM,CAREFUL,EAGER}
const HABITS=["Flink: beginnt 0,6 s früher","Sparsam: 1 € weniger je Einsatz","Herzlich: 1 € Trinkgeld je Einsatz","Umsichtig: braucht nie einen zweiten Anlauf","Ehrgeizig: 1 XP je Einsatz"]
const HABIT=[[CAREFUL,THRIFTY,EAGER,SWIFT,THRIFTY],[EAGER,SWIFT,WARM,CAREFUL,THRIFTY],[CAREFUL,WARM,EAGER,THRIFTY,SWIFT],[EAGER,THRIFTY,SWIFT,CAREFUL,THRIFTY]]
const PAST=[
	["Hat im Kiosk der Eltern jedes Regal selbst sortiert.","Fährt nebenbei Lastenrad und kennt jeden Großhändler.","Führt Listen für alles und will bald ein Lager leiten.","War Radkurier und ist immer schon unterwegs.","Hat zwanzig Jahre für ein Hotel eingekauft."],
	["Erste Stelle nach der Schule, brennt für guten Kaffee.","Stand drei Sommer lang in einem Imbiss am See.","Kocht für die halbe Nachbarschaft und lacht dabei viel.","Kommt aus der Konditorei und wiegt alles zweimal ab.","Kommt aus der Sterneküche und wirft nichts weg."],
	["Rechnet im Kopf schneller als die Kasse.","Kennt nach einer Woche jeden Stammgast beim Namen.","Studiert abends und nimmt jede Schicht mit.","Hat einen kleinen Laden geführt und jeden Cent gezählt.","Hat auf einem Ausflugsschiff bedient, auch bei Sturm."],
	["Sucht einen festen Platz und packt überall mit an.","Repariert lieber den Besen, als einen neuen zu kaufen.","Läuft Marathon, das merkt man beim Wischen.","Hat im Krankenhaus gelernt, was sauber heißt.","Hat ein ganzes Theater in Schuss gehalten."]
]
const FIT=["Kühlschrank","Matcha-Station","Kuchenvitrine","Heißgetränke-Bar","Lagerhalle","Lesesalon","Kasse II","Kasse III","Winterbeleuchtung"]
const COST=[280,380,460,520,900,1600,780,1100,95]
const REQUIRE=[-1,0,0,0,-1,-1,5,6,-1]
const ING=["Bohnen","Vollmilch","Teig","Käse","Haferdrink","Mandeldrink","Matcha","Beeren"]
# Express prices per ten portions, rounded once for the whole purchase.
const SUPPLY=[12,14,10,16,18,20,24,17]

static func capacity(s):
	if s.has("winter") and has(s.winter,4):
		var fit=s.get("interior",0)
		return 900 if fit&16 else (650 if fit&8 else (450 if fit&4 else 300))
	return 120 if s.projects[0] else 60

static func space(s,k):
	var reserved=s.cargo[k] if k<4 and s.shipment>=0 else 0
	return maxi(0,capacity(s)-count(s,k)-reserved)

static func quantity(s,k):
	return mini(space(s,k),10 if has(s.winter,4) else 6)

static func supply_price(s,k):
	return ceili(quantity(s,k)*SUPPLY[k]/10.)

# Name, device, recipe, sale, unlock
const MENU=[
	["Matcha Latte",1,[6,1],7,45],["Iced Matcha",1,[6,4],8,80],
	["Himbeertorte",2,[2,7,1],9,95],["Käsekuchen",2,[2,3],8,75],
	["Mokkakuchen",2,[2,0,1],9,110],["Cortado",3,[0,1],6,60],
	["Haferlatte",3,[0,4],7,85],["Mandelmokka",3,[0,5],8,120],
	["Cold Brew",0,[0,0],6,40],["Beerenfrappé",0,[7,1],8,65],
	["Beerenlatte",3,[0,4,7],10,110,5],
	["Mokka-Beerentorte",2,[2,0,1,7],13,185,15],
	["Eis-Matcha Mandel",1,[6,5,6],14,290,30],
	["Matcha-Mandeltorte",2,[2,6,5,3],17,460,60],
	["Doppelter Mandelmokka",3,[0,0,5,1],19,720,100]]

static func remaining(w,id):
	return maxi(0,MENU[id][5]-w.sold) if MENU[id].size()>5 else 0

static func init(s):
	if s.has("winter"):
		if !s.winter.has("ready"): s.winter.ready=[0,0,0]
		return
	s.winter={"ready":[0,0,0],"fit":0,"recipes":0,"stock":[0,0,0,0],"staff":[0,0,0,0],"rest":[0,0,0,0],"orders":[-1,-1,-1],"stage":[0,0,0],"due":[0.,0.,0.],"sold":0,"receipt":"","cursor":0}
static func admin(s):
	init(s)
	var w=s.winter
	w.fit=(1<<FIT.size())-1
	w.recipes=(1<<MENU.size())-1
	w.stock.fill(50)
	w.staff.fill(24)
	w.rest.fill(0)
static func has(w,id):
	return id<0 or (w.fit & (1<<id))!=0
# Every week one person per role is looking for work and asks for less.
const KEEN=.6
static func keen(s,role): return hash([floori(s.get("day",1)/7.),role])%5
static func asking(s,role,k): return roundi(price(k+1)*(KEEN if keen(s,role)==k else 1.))
static func price(tier):
	return 45+15*tier*tier
static func wage(tier):
	return 1+int(tier/2)
static func habit(role,k): return HABIT[role][k]
static func shift_cost(role,k): return maxi(1,wage(k+1)-int(habit(role,k)==THRIFTY))
static func count(s,k):
	return s.pantry[k] if k<4 else s.winter.stock[k-4]
static func add(s,k,n):
	if k<4:
		s.pantry[k]+=n
		if s.has("lots"): preload("res://spielsystem/management.gd").balance_stock(s)
	else: s.winter.stock[k-4]+=n
static func available(s,id):
	return id>=0 and id<MENU.size() and s.has("winter") and (s.winter.recipes&(1<<id))!=0 and has(s.winter,MENU[id][1])

static func prepared(s,id):
	return id>=5 and id<=7 and s.winter.get("ready",[0,0,0])[id-5]>0

static func use(s,id):
	if prepared(s,id): s.winter.ready[id-5]-=1
	else:
		for k in MENU[id][2]: add(s,k,-1)

static func missing(s,id):
	if prepared(s,id): return -1
	for k in MENU[id][2]:
		if count(s,k)<MENU[id][2].count(k): return k
	return -1
static func buy(s,price_eur):
	if s.money<price_eur: return false
	s.money-=price_eur
	s.expenses+=price_eur
	return true
static func action(s,i,actor):
	if actor!=1: return "Nur im Hostbüro"
	init(s)
	var w=s.winter
	if i>=300 and i<320:
		var r=int((i-300)/5)
		var k=(i-300)%5
		var bit=1<<k
		var active=w.staff[r] & ~w.rest[r]
		if !(active&bit) and active and (active&(active-1)): return "Erst eine der beiden Schichten pausieren"
		if w.staff[r]&bit:
			w.rest[r]^=bit
			return "Dienstplan aktualisiert"
		if !buy(s,asking(s,r,k)): return "Zu wenig Geld"
		w.staff[r]|=bit
		return NAMES[r][k]+" eingestellt"
	if i>=330 and i<330+FIT.size():
		var j=i-330
		if has(w,j): return "Bereits vorhanden"
		if j==4 and !s.projects[0]: return "Zuerst Regallager bauen"
		if j==5 and !s.projects[1]: return "Zuerst Galerie bauen"
		if !has(w,REQUIRE[j]): return FIT[REQUIRE[j]]+" fehlt"
		if !buy(s,COST[j]): return "Zu wenig Geld"
		w.fit|=1<<j
		return FIT[j]+" eingerichtet"
	if i>=350 and i<350+MENU.size():
		var j=i-350
		if w.recipes&(1<<j): return "Bereits aktiv"
		if remaining(w,j)>0: return "Noch %d Spezialitäten verkaufen"%remaining(w,j)
		if !has(w,MENU[j][1]): return FIT[MENU[j][1]]+" fehlt"
		if !buy(s,MENU[j][4]): return "Zu wenig Geld"
		w.recipes|=1<<j
		return MENU[j][0]+" freigeschaltet"
	if i>=370 and i<378:
		var k=i-370
		var amount=quantity(s,k)
		if !amount: return ING[k]+" · Lager voll oder reserviert"
		if !buy(s,supply_price(s,k)): return "Zu wenig Geld"
		add(s,k,amount)
		return ING[k]+" eingelagert"
	if i>=390 and i<393:
		var j=i-390
		if !available(s,5+j): return "Zuerst Rezept freischalten"
		if w.ready[j]>=8: return "Ablage voll"
		for k in MENU[5+j][2]:
			if count(s,k)<1: return ING[k]+" fehlt"
		for k in MENU[5+j][2]: add(s,k,-1)
		w.ready[j]+=1
		return MENU[5+j][0]+" vorbereitet"
	if i>=380 and i<383:
		var lane=i-380
		if !s.open or w.orders[lane]<0: return "Keine offene Bestellung"
		var k=missing(s,w.orders[lane])
		if w.stage[lane]==0 and k>=0: return ING[k]+" fehlt"
		return process_order(s,lane,0)
	return "Nicht verfügbar"

const Sides=preload("res://spielsystem/beilagen.gd")

# Keep the charged total stable on each paid screen even after the last fruit is used.
static func till_total(s,lane):
	var w=s.winter
	var id=w.orders[lane]
	if id<0: return 0
	if w.stage[lane]==3: return w.get("paid_totals",{}).get(lane,MENU[id][3])
	var fruit=Sides.fruit_for(s,20+id)
	return MENU[id][3]+(3 if fruit>=0 and s.get("fruit",[0,0,0])[fruit]>0 else 0)

static func process_order(s,lane,tier):
	var w=s.winter
	var dish=MENU[w.orders[lane]]
	match w.stage[lane]:
		0:
			use(s,w.orders[lane])
			w.stage[lane]=1
			w.due[lane]=s.time+5.-tier*.55
			if lane>0 and w.orders[lane] not in [5,6,7,14]:
				# One kitchen pass serves both upstairs tills. Store tickets in the save.
				if !w.has("lift"): w.lift=[]
				if w.lift.is_empty(): w.lift_tick=s.time
				w.lift.append([lane,w.orders[lane],w.due[lane],0])
				w.due[lane]+=10.
			return "In Arbeit"
		1: return "Noch in Arbeit"
		2:
			var price=till_total(s,lane)
			var side=Sides.fresh_side(s,20+w.orders[lane])
			if !w.has("paid_totals"): w.paid_totals={}
			w.paid_totals[lane]=price
			if !w.has("paid_sides"): w.paid_sides={}
			w.paid_sides[lane]=side
			s.money+=price
			s.sales+=price
			s.card+=price
			# Only completed sales count. The same receipt cannot trigger a second award.
			s.xp_credit+=3 if dish.size()>5 else 1
			w.sold+=1
			w.receipt=dish[0]+"  ·  "+ING[dish[2][-1]]+"  ·  %d €"%price
			if side>=0: w.receipt+=" · "+Sides.SIDE_NAMES[side]
			if w.sold%10==0:
				s.xp_credit+=20
				w.receipt+="  ·  10er-Serie +20 XP"
			w.stage[lane]=3
			w.due[lane]=s.time+8.
			return w.receipt
		3:
			w.orders[lane]=-1
			w.stage[lane]=0
			w.due[lane]=s.time+maxf(2.,7.-tier)
	return "Station bereit"

# Per-role strengths scale with the applicant. Inexperienced staff occasionally
# need another moment, but never waste ingredients or lose an order.
static func delay(w,lane,role,tier):
	var cycle=(w.sold*3+lane*7+role*13)%20
	return 2. if cycle<5-tier and habit(role,tier-1)!=CAREFUL else 0.

static func lift_step(g,s,dt):
	var w=s.get("winter",{})
	if !s.open or w.get("lift",[]).is_empty(): return
	var ticket=w.lift.front()
	var lane=ticket[0]
	if w.orders[lane]!=ticket[1] or w.stage[lane]!=1:
		w.lift.pop_front()
		return
	var pickup=Vector2(1.71,-7.93)
	var drop=Vector2(1.71,-5.98)
	var pos=w.get("porter",pickup)
	var target=drop if ticket[3]==1 else pickup
	var step=pos.move_toward(target,dt*1.14)
	if !g or g.team.routes.clear_line(pos,step):
		w.porter=step
	elif !pos.is_equal_approx(target):
		var path=g.team.routes.path([pos,target])
		if path.size()>1:
			var next=pos.move_toward(path[1],dt*1.14)
			if g.team.routes.clear_line(pos,next): w.porter=next
	if !w.get("porter",pos).is_equal_approx(target): return
	if ticket[3]==0 and s.time>=ticket[2]:
		ticket[3]=1
	elif ticket[3]==1:
		w.due[lane]=s.time+3.
		w.lift.pop_front()

static func advance(s,g=null):
	if !s.open or !s.has("winter"): return
	var w=s.winter
	if w.recipes==0: return
	if !w.get("lift",[]).is_empty():
		var elapsed=maxf(0.,s.time-w.get("lift_tick",s.time))
		w.lift_tick=s.time
		lift_step(g,s,elapsed)
	var busy=[0,0,0,0]
	for lane in 3:
		if lane>0 and !has(w,5+lane): continue
		if w.orders[lane]<0:
			if s.time<w.due[lane]: continue
			for n in MENU.size():
				var j=w.cursor
				w.cursor=(j+1)%MENU.size()
				if w.recipes&(1<<j):
					w.orders[lane]=j
					w.due[lane]=s.time+5.
					break
			continue
		if w.stage[lane]==1 and w.get("lift",[]).any(func(job): return job[0]==lane):
			w.due[lane]=maxf(w.due[lane],s.time+3.1)
			continue
		if w.stage[lane]==1 and s.time>=w.due[lane]:
			w.stage[lane]=2
			w.due[lane]=s.time+4.
		var k=missing(s,w.orders[lane])
		var role=[0 if k>=0 else 1,-1,2,3][w.stage[lane]]
		if role<0: continue
		for t in range(5,0,-1):
			var bit=1<<(t-1)
			if !(w.staff[role]&bit) or (w.rest[role]|busy[role])&bit: continue
			busy[role]|=bit
			var manner=habit(role,t-1)
			if s.time<w.due[lane]-.65*t-(.6 if manner==SWIFT else 0.)+delay(w,lane,role,t): break
			var cost=shift_cost(role,t-1)
			if role==0 and !quantity(s,k): break
			if s.money<cost+(supply_price(s,k) if role==0 else 0): break
			if role==0:
				action(s,370+k,1)
				if t>=3: add(s,k,mini(space(s,k),t-2))
				w.due[lane]=s.time+5.
			else:
				process_order(s,lane,t)
				if role==2 and t>=3:
					var tip=t-2
					s.money+=tip
					s.sales+=tip
					s.card+=tip
					w.receipt+="  ·  +%d € Trinkgeld"%tip
			if manner==EAGER: s.xp_credit+=1
			if manner==WARM:
				s.money+=1
				s.sales+=1
				s.card+=1
			# Payroll is separate from supplies in both shift and day reports.
			s.money-=cost
			s.payroll+=cost
			break
