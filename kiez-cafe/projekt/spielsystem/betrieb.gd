extends RefCounted
const Workshop=preload("res://spielsystem/werkstatt.gd")
const District=preload("res://spielsystem/viertel.gd")
const Tours=preload("res://spielsystem/touren.gd")
const Visits=preload("res://spielsystem/besuche.gd")
const Local=preload("res://spielsystem/nachbarn.gd")
const Home=preload("res://spielsystem/zuhause.gd")
const Coffee=preload("res://spielsystem/kaffee.gd")
const Ausbau=preload("res://ausbau/ausbau.gd")
const Goal=preload("res://spielsystem/schichtziel.gd")
const Service=preload("res://spielsystem/service.gd")

const RangeShop=preload("res://spielsystem/sortiment.gd")
const Progress = preload("res://ausbau/progress.gd")
const PLANS=[
	["Westend","Röstdepot bei −36 m · 40 Bohnen für 20 €",4,160],
	["Osttor","Molkerei bei +42 m · 35 Milch für 32 €",6,280],
	["Lea · Reinigung","Räumt alle 20 s einen Tisch ab · 1 €",5,240],
	["Jan · Vertrieb","Versendet fertige Stadtaufträge · 5 €",9,520],
	["Kühlhaus","Zwei Milch extra je Milcheinkauf",3,130],
	["Hausmischung","Espresso und Latte bringen je 1 € mehr",8,420]]
const ING = ["Bohnen", "Milch", "Teig", "Käse"]
const RECIPE = [[0], [0, 1], [2], [2, 3],[2,1],[2,0],[2,1,3],[2,1,0],[2],[2,3],[2,1],[2,0],[1],[1,0],[2],[2,3],[1],[1,0],[2,3],[2,1,3]]
const PACKS = [
	["Wochenkorb", 22, [12, 6, 8, 4]],
	["Hausröstung", 9, [16, 0, 0, 0]], 
	["Frische Milch", 14, [0, 12, 0, 0]],
	["Backstube", 16, [0, 0, 14, 6]],
	["Große Lieferung", 59, [30, 18, 24, 12]],["Teiglinge",5,[0,0,9,0]],["Bergkäse",11,[0,0,0,10]],["Latte-Set",24,[14,14,0,0]]]
const TEAM = [
	["Mika", "Einkauf", 3, 90, "Bestellt bei knappem Vorrat und räumt Pakete ein. 2 € je Lieferung."], 
	["Noa", "Barista", 7, 190, "Bereitet die aktuelle Bestellung zu. 1 € pro Zubereitung."], 
	["Sam", "Service", 12, 290, "Kassiert fertige Bestellungen. 1 € pro Verkauf."]]
const EXPAND = [
	[7, "Kontaktgrill", "Toast für 7 € freischalten", 45, "oven"], 
	[8, "Profigeräte", "Zubereitungszeiten halbieren", 140, "fast"], 
	[6, "Nebenraum", "66 m² mehr Platz · +2 € pro Gast", 480, "level"], 
	[9, "Doppelportion", "Doppelte Portionen bei Speisen", 320, "bulk"],
	[10, "Premiumkarte", "Neue Karte · +1 € je Produkt", 260, "tips"], 
	[13, "Sommerterrasse", "Drei Außentische · +3 € pro Gast", 780, "terrace"]]
const ROUTE = [Vector3(4.94,0,-8.18),Vector3(5,0,-5),Vector3(4.78,0,-2.61), Vector3(4.55, 0, - 0.17), Vector3(2.1, 0, 0.68), Vector3(1.0, 0, 4.1), Vector3(0.32, 0, 5.55), Vector3(0.22, 0, 6.8), Vector3(-1.16, 0, 6.82)]
const M=preload("res://spielsystem/management.gd")
const TRIP = 10.0
# Time for one leg to the parcel and back.
static func trip(s): return (TRIP-.4*(s.stars[0]-1))*(.75 if M.Concept.talent(s,0,0,0) else 1.)
var game
func _init(parent):
	game = weakref(parent)
func defaults():
	return {"table_rot":[0,0,0,0],"table_pos":[null,null,null,null],"free_pos":[Vector2.ZERO,Vector2.ZERO,Vector2.ZERO,Vector2.ZERO,Vector2.ZERO,Vector2.ZERO],"turns":[0,0,0,0,0,0],"licences":[false,false,false,false],"furnishing":-1,"furniture":[-2,-2,-2,-2,-2,-2],"special_sales":[0,0,0,0],"requested":0,"cargo":[0,0,0,0],"package_name":"","permits":[false,false,false,false,false,false],"sweep":0.,"dispatch":0.,"layout":[0,0,0,0],"day":1,"minute":480.0,"arrive":6.0,"skills": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "xp_credit": 0, "curve": 1, "selects": [0, 0, 0, 0], "precision": [false, false, false, false], "lengths": [0.0, 0.0, 0.0, 0.0], "attempt": [false, false, false, false], "quality": 0, "carrier": 0, "courier_until": -100.0, "brand": "Kiez / Kaffee", "theme": 0, "evening": false, "strings": false, "tables": [-1.0, -1.0, -1.0, -1.0, -1.0, -1.0, -1.0, -1.0, -1.0, -1.0, -1.0], "visits": [[], [], [], [], [], [], [], [], [], [], [], []], "cleared": 0, "pantry": [9, 5, 6, 3], "crew": [0, 0, 0], "shipment": -1, "arrival": 0.0, "pickup": -1.0, "delivery_count": 0, "payroll": 0, "expenses": 0, "sales": 0, "bonus": 0, "shift": 1, "daily": 0, "report": [], "next_brew": 0.0, "next_sale": 0.0, "manual": 0, "staff_tasks": [0, 0, 0], "waiting": 0.0, "rush": 0, "pricing": 1}
func missing(s, i):
	var need=M.Recipe.parts(s,i,RECIPE[i])
	for j in need:
		if s.pantry[j]<need.count(j): return j
	return -1
const Supplies=preload("res://spielsystem/winter.gd")
func fits(s,units):
	for j in 4:
		if units[j]>Supplies.space(s,j): return false
	return true

func add_stock(s, units):
	for j in 4: s.pantry[j] += mini(units[j],Supplies.space(s,j))
	if s.permits[4] and units[1]>0: s.pantry[1]+=mini(2,Supplies.space(s,1))
	M.balance_stock(s)
func charge(s, amount):
	s.money -= amount
	s.expenses += amount
func wage(s, i, cost):
	s.money -= cost
	s.payroll += cost
	s.team_energy=maxi(0,s.team_energy-(1 if s.manager else 2))
	s.staff_tasks[i] += 1
	s.strain[i]+=1
func unit_price(i):
	var price=M.unit(game.get_ref().state,i,PACKS[i][1])
	var less=(.92 if M.Concept.talent(game.get_ref().state,0,0,1) else 1.)*M.Concept.Talk.cheaper(game.get_ref().state)
	return maxi(1,floori(price*less)) if less<1. else price
func delivery_fee(subtotal):
	if M.Concept.talent(game.get_ref().state,0,1,1): return 0
	return 2 if subtotal>0 and subtotal<20 else 0

func quote(cart):
	var pack=["Sammelbestellung",0,[0,0,0,0]]
	for i in cart.size():
		pack[1]+=unit_price(i)*cart[i]
		for j in 4: pack[2][j]+=cart[i]*PACKS[i][2][j]
	return pack
func request(s,index,cart=[]):
	if s.shipment != -1: return "Eine Lieferung ist schon unterwegs oder liegt bereit."
	if cart.size():
		if cart.size()!=PACKS.size(): return "Ungültige Artikel"
		for n in cart:
			if typeof(n)!=TYPE_INT or n<0 or n>9: return "Ungültige Menge"
		if cart[4] and !s.skills[6]: return "Großhandel gesperrt"
	var pack=quote(cart) if cart.size() else [PACKS[index][0],unit_price(index),PACKS[index][2]]
	if s.supplier==1 and pack[2].reduce(func(n,v): return n+v,0)<20: return "Großlager · mindestens 20 Einheiten"
	if !fits(s,pack[2]): return "Nicht genug Lagerplatz für diese Bestellung"
	if pack[1]<=0: return "Warenkorb leer"
	pack[1]+=delivery_fee(pack[1])
	if s.money < pack[1]: return "Nicht genug Geld für diese Bestellung"
	charge(s, pack[1])
	s.shipment = index
	s.cargo=pack[2].duplicate()
	s.package_name=pack[0]
	var seconds=M.seconds(s)
	s.arrival = s.time + seconds
	s.courier_until = s.arrival + 9.0
	return pack[0] + " bestellt   ·   Ankunft in %d s" % seconds
func receive(s):
	if s.shipment < 0 or s.time < s.arrival: return "Noch keine Lieferung vor der Tür"
	var pack=[s.package_name,0,s.cargo]
	# Honour orders paid for in older saves, even above the new limit.
	s.shipment=-1
	for j in 4: s.pantry[j]+=pack[2][j]
	if s.permits[4] and pack[2][1]>0: s.pantry[1]+=mini(2,Supplies.space(s,1))
	for j in 4:
		if pack[2][j]: s.pantry[j] += mini(Supplies.space(s,j),s.skills[14]+Progress.training_rank(s,2)+(2 if M.Concept.talent(s,0,1,0) else 0)+(2 if s.projects[0] else 0)+(6 if j==2 and s.projects[2] else 0))
	M.balance_stock(s)
	if s.furnishing>=0:
		s.furniture[s.furnishing]=-1
		s.furnishing=-1
	s.carrier = 0
	s.shipment = -1
	s.empties+=1
	s.delivery_count += 1
	return pack[0] + " eingeräumt"
func hire(s, k):
	var member = TEAM[k]
	if s.crew[k] > 0:
		if k == 0 and s.pickup >= 0: return "Mika ist noch unterwegs"
		s.crew[k] = 3 - s.crew[k]
		return member[0] + (" arbeitet wieder" if s.crew[k] == 1 else " macht Pause")
	if !s.skills[k]: return "Zuerst auf der Tafel freischalten"
	if s.day<[2,4,7][k]: return "Einstellung ab Tag %d"%[2,4,7][k]
	var fee=member[3]+(s.stars[k]-1)*20
	if s.money < fee: return "Nicht genug Geld für die Einstellung"
	charge(s,fee)
	s.crew[k] = 1
	return member[0] + " gehört jetzt zum Team"
func brew(s, i, automatic=false):
	if i>=8:
		if !Ausbau.station(s,i): return "Gerät zuerst kaufen"
		if s.jobs[i^1]>0: return "Gerät belegt"
	if i==2 or (i>=4 and i<8):
		for baking in [2,4,5,6,7]:
			if s.jobs[baking]>0 and ((baking<6)==(i<6)): return "Ofenfach belegt"
	if i>=4 and i<8 and !s.licences[i-4]: return "Rezept zuerst freischalten"
	if i == 3 and !s.oven: return "Kontaktgrill fehlt"
	if s.jobs[i] > 0:
		if i >= 2 or s.attempt[i]: return "Wird bereits zubereitet"
		s.attempt[i] = true
		var point = 1.0 - s.jobs[i] / maxf(0.01, s.lengths[i])
		if point >= 0.5 and point <= 0.82:
			s.precision[i] = true
			return "Perfekte Extraktion   ·   +2 € beim Verkauf"
		return "Standardextraktion   ·   Die Maschine läuft weiter"
	if i<2 and s.on_tray[i]: return "Erst die fertigen Tassen abstellen"
	if M.Events.power_cut(s): return "Stromausfall bis 14:30 Uhr"
	var j = missing(s, i)
	if j >= 0: return ING[j] + " fehlt   ·   Einkauf im Cafébüro"
	if Coffee.lacking(s,i): return Coffee.lacking(s,i)
	var unit=M.device(i)
	if s.device_wear[unit]>=100: return "Wartung im Kassenbuch erforderlich"
	s.uses+=1
	if unit>1 or Coffee.wears(s,unit): s.device_wear[unit]=mini(100,s.device_wear[unit]+1)
	s.wear=s.device_wear.max()
	for ing in M.Recipe.parts(s,i,RECIPE[i]): s.pantry[ing] -= 1
	M.balance_stock(s)
	s.jobs[i] = (2.0 if i < 2 else 4.0) * (0.5 if s.fast else 1.0)
	s.jobs[i] *= 1.0 - 0.03 * s.skills[13]
	if i<2:
		s.jobs[i]*=Coffee.speed(s,i)
		Coffee.brewed(s,i,1,automatic)
	if i>=8:
		s.jobs[i]=[9.,5.,6.,8.,4.,6.][int((i-8)/2)]*(.7 if s.projects[3] else 1.)
	if i in [2,4,5,6,7,8,9,14,15]: s.jobs[i]*=1.-.03*Progress.training_rank(s,1)
	if automatic:
		s.jobs[i]*=(1.-.07*(s.stars[1]-1))*(1.-s.training*.03)*(1.+(100-s.team_energy)*.004+(100-s.morale[1])*.002)
		s.silent_jobs[i]=true
	else:
		s.silent_jobs.erase(i)
		s.jobs[i]*=Home.pace(s)
	s.jobs[i]*=Workshop.prep(s,i)*M.Concept.prep(s,i,automatic)
	s.lengths[i] = s.jobs[i]
	s.precision[i] = false
	s.attempt[i] = false
	return game.get_ref().FOOD[i] + " in Arbeit"
# Dish name on menus, own recipes may carry their own.
func title(s,id):
	var name=game.get_ref().FOOD[id]
	return M.Recipe.title(s,id,name) if id<2 else name
func income(s, w):
	# The price on the card. What the café itself is worth comes as a tip.
	return game.get_ref().PRICE[w]+M.Recipe.surcharge(s,w)+int(M.has_site(s,0) and w in [2,3,4,5,6,7,8,9,14,15])+int(w>=8 and s.projects[4])+(mini(1,floori(s.special_sales[w-4]/10.)) if w>=4 else 0)+int(w<2 and s.permits[5])+int(s.tips)+s.pricing+M.Concept.price(s,w)
# Once per guest, on top of the bill.
static func tip(s):
	return M.Concept.tip(s,1+Local.tip(s)+Home.tip(s)+2*int(s.level)+3*int(s.terrace)+2*int(s.projects[1])+2*int(M.has_site(s,5))+floori(s.mastery/5.))
func interval(s):
	return [2.4, 4.0, 7.0][s.pricing]
func guest_card(s,index):
	var record=M.Regulars.card(s,index)
	return {"name":M.Regulars.NAMES[index],"visits":record[0],"stamps":record[1],"item":s.regulars.get(index,-1)}

func shift_goal(s):
	return Goal.summary(s)

# Only the primary dish gets a fresh side. Pay the bonus on a completed
# sale, so a failed handover or an abandoned order never consumes produce.
const Sides=preload("res://spielsystem/beilagen.gd")
const SIDE_NAMES=Sides.SIDE_NAMES
const SIDE_ORDER=860

static func fruit_for(s,item):
	return Sides.fruit_for(s,item)

func set_side(s,code):
	var item=int(code/4)
	var choice=code%4-1
	if !(s.get("fruit_menu") is Dictionary): s.fruit_menu={}
	s.fruit_menu[item]=choice
	var title=game.get_ref().FOOD[item] if item<20 else preload("res://spielsystem/winter.gd").MENU[item-20][0]
	return title+" · "+("Ohne Obst" if choice<0 else SIDE_NAMES[choice])

func fresh_side(s,item):
	return Sides.fresh_side(s,item)

func sell(s, auto, card=false, kiosk=false):
	var g = game.get_ref()
	if !s.open or s.time<s.arrive: return "Der nächste Gast kommt gleich"
	var w = g.wanted()
	if !g.Lounge.active(s).is_empty() and s.time<s.arrive+g.Lounge.Timing.SALE: return "Kartenzahlung läuft"
	var items = g.basket()
	# Validate the complete order before charging, including portions in other hands.
	for id in items:
		var usable=g.pass_desk.available(s,id)+s.counter_goods.count(id)
		if usable<items.count(id): return g.FOOD[id]+" fehlt"
	if security_event(s,2,items): return s.safety_news
	var previous_quality=s.quality
	var cup_stars=0
	var taste=-1
	var amount = g.offer()+tip(s)+M.Concept.service(s,items,int(s.sold))
	for item in items:
		s.stock[item] -= 1
		if item>=4: s.special_sales[item-4]+=1
		var excellent=s.selects[item]>0
		if item<2:
			excellent=not s.cups[item].is_empty() and s.cups[item][0][1]
			amount+=Coffee.tip(Service.taste(s,item))
			if item==items[0]:
				taste=Service.taste(s,item)
				cup_stars=Coffee.stars(taste)
			Service.consume(s,item,1)
		elif excellent: s.selects[item]-=1
		if excellent:
			s.quality += 1
			amount += 2
	var xp_bonus=Goal.record(s,items,!auto and !kiosk,s.quality-previous_quality)
	var result="   ·   Ziel erreicht +%d XP"%xp_bonus if xp_bonus else ""
	var side=fresh_side(s,items[0])
	if side>=0:
		amount+=3
		result+="   ·   "+["Apfel","Orange","Birne"][side]+" inklusive (+3 €)"
	for extra in [M.Guests.served(s,items,taste),M.Concept.taste(s,taste)]:
		cup_stars+=extra[0]
		amount+=extra[1]
	Service.review(s,s.quality>previous_quality)
	amount-=M.sale(s,items[0],amount,cup_stars)
	var station=g.Lounge.active(s)
	var origin=Vector2.ZERO if station.is_empty() else g.Lounge.customer(station)
	var next_item=s.parallel_item if !g.Lounge.active(s,true).is_empty() else -1
	if !station.is_empty():
		g.Lounge.archive(g,amount,"Ausgegeben")
		g.Lounge.ready(s,g.Lounge.number(s))
	s.parallel_item=s.kiosk_tail.pop_front() if next_item>=0 and !s.kiosk_tail.is_empty() else -1
	if next_item<0: s.kiosk_tail.clear()
	var promoted=s.ad_visit
	District.seen(s)
	s.ad_visit=false
	District.leave(s)
	s.sold += 1
	if items.size()==2 and g.guests.get("companions")!=null:
		g.guests.record(s,w,origin,items[1])
	else:
		g.guests.record(s,w,origin)
	var visit=s.visits[(s.sold+s.get("lost",0)-1)%12]
	if !visit.is_empty() and visit[1]>=0:
		if !s.has("fruit_sides"): s.fruit_sides={}
		if side<0: s.fruit_sides.erase(visit[1])
		else: s.fruit_sides[visit[1]]=[visit[0],side]
	s.daily += 1
	s.last = s.time
	if next_item>=0:
		# The second guest has already been walking and waiting in parallel.
		s.requested=next_item
		s.arrive+=1.
	else:
		next_guest(s)
	if kiosk:
		s.kiosk_sales+=1
		s.rush=0
	elif !auto:
		s.manual += 1
		if s.waiting <= 18:
			s.rush += 1
			amount += min(3, s.rush)
		else: s.rush = 0
	else:
		wage(s, 2, 1)
		s.rush = 0
	s.waiting = 0.0
	s.money += amount
	s.sales += amount
	if promoted:
		s.ad_today[1]+=1
		s.ad_today[3]+=amount
	if card or auto: s.card+=amount
	else: s.cash+=amount
	if !auto: g.sound.play("sale", 0.54)
	if s.daily == 10:
		var reward = 10 + 3*Progress.training_rank(s,0) + 2 * s.skills[12] + min(s.shift, 10) + s.manual * 2
		s.money += reward
		s.bonus += reward
		s.report = [s.shift, s.sales, s.expenses, s.payroll, reward, s.manual]
		s.ledger[0]+=s.sales
		s.ledger[1]+=s.expenses
		s.ledger[2]+=s.payroll
		s.ledger[3]+=reward
		s.daily = 0
		s.shift += 1
		s.manual = 0
		s.sales = 0
		s.expenses = 0
		s.payroll = 0
		g.save()
		return "Schicht geschafft!   +%d € Bonus" % reward + result
	return "Serviert   +%d €, davon %d € Trinkgeld"%[amount,tip(s)]+result
func next_guest(s):
	var choices=RangeShop.available(s)
	var favourite=s.regulars.get(M.customer(s),-1)
	s.requested=favourite if favourite in choices and M.Regulars.favourite_today(s,M.customer(s)) else choices.pick_random()
	M.Guests.next(s,choices)
	s.arrive=s.time+(interval(s)+randf_range(3.,16.))*M.demand(s)*District.demand(s)
	District.schedule(s)
	District.route(s)

# One opportunity per visit. Never deduct missing revenue from the till.
func log_guard(s,report):
	var log=s.get("guard_log",[])
	log.push_front("Tag %d  ·  %02d:%02d   %s"%[s.day,int(s.minute)/60,int(s.minute)%60,report])
	s.guard_log=log.slice(0,8)
	s.guard_reports=s.get("guard_reports",0)+1
	s.safety_news=report

func guard_step(s,dt):
	var shift=s.get("guard_shift",0)
	var scheduled=shift==0 or (shift==1 and s.minute<840) or (shift==2 and s.minute>=840)
	s.guard_active=s.get("security",0)>0 and s.open and scheduled and s.minute<1200
	if !s.guard_active: return
	var worked=s.get("guard_work",0.)+dt
	var interval_seconds=60.+6.*Progress.training_rank(s,4)
	var due=int(worked/interval_seconds)
	if due>0:
		if s.money<due:
			s.guard_active=false
			if !s.get("guard_unpaid",false): log_guard(s,"Dienst pausiert · Guthaben fehlt")
			s.guard_unpaid=true
			return
		s.guard_unpaid=false
		s.money-=due
		s.payroll+=due
		s.guard_wages=s.get("guard_wages",0)+due
		worked-=interval_seconds*due
	s.guard_work=worked
	# One stockroom check per afternoon. Never attribute a discrepancy to a person.
	if s.minute>=900 and s.get("guard_check",-1)!=s.day:
		s.guard_check=s.day
		s.safety_until=s.time+4.
		log_guard(s,"Lager · Türsignal geprüft, Fehlalarm" if s.day%3==0 else "Lager · Kontrollgang abgeschlossen")

func security_event(s,kind,items):
	var g=game.get_ref()
	if !g.host or g.lesson.active or !s.open or Progress.rank(s)<12: return false
	var visit=s.sold+s.lost
	if visit<10 or s.get("safety_visit",-1)==visit: return false
	var draw=posmod(visit*7+s.day*3,29)
	if draw!=(1 if kind==1 else 17): return false
	if !s.has("safety_stats"): s.safety_stats=[0,0,0]
	s.safety_visit=visit
	s.safety_until=s.time+4.
	var scanned=s.get("exit_scan",false)
	if scanned:
		s.scan_until=s.time+4.
		s.scan_count=s.get("scan_count",0)+1
		log_guard(s,"Ausgang · Ware ohne Bon" if kind==1 else "Ausgang · Zahlung offen")
	if s.get("security",0)>=(1 if scanned else kind) and s.get("guard_active",true):
		s.safety_stats[0]+=1
		log_guard(s,"Ausgabe · Abholung in Ruhe geklärt" if kind==1 else "Kasse · Zahlung nach Rückfrage bestätigt")
		g.message(s.safety_news)
		return false
	var value=g.offer()
	for id in items:
		s.stock[id]-=1
		if id<2: Service.consume(s,id,1)
		else: s.selects[id]=maxi(0,s.selects[id]-1)
	s.safety_stats[kind]+=1 if kind==1 else value
	log_guard(s,("Ausgabe · Bestand fehlt: "+g.FOOD[items[0]]) if kind==1 else ("Kasse · %d € offen"%value))
	abandon(g,s,true)
	g.message(s.safety_news)
	return true

func abandon(g,s,incident=false):
	var station=g.Lounge.active(s)
	if !station.is_empty(): g.Lounge.archive(g,0,"Storniert")
	var origin=Vector2.ZERO if station.is_empty() else g.Lounge.customer(station)
	s.visits[M.customer(s)]=[s.time,-1,s.requested,[Vector2.ZERO,0.],origin,true]
	s.ad_visit=false
	District.leave(s)
	s.lost+=1
	s.lost_today+=1
	if !incident:
		s.ratings+=1
		s.stars_total+=1
	s.rush=0
	s.waiting=0.
	s.counter_goods.clear()
	if s.parallel_item>=0 and !station.is_empty():
		s.requested=s.parallel_item
		s.parallel_item=s.kiosk_tail.pop_front() if !s.kiosk_tail.is_empty() else -1
		s.arrive+=1.
	else:
		s.kiosk_tail.clear()
		s.parallel_item=-1
		next_guest(s)
	if !incident: g.message("Zu lange gewartet · Gast gegangen")

func needs_help(s):
	if s.shipment>=0: return false
	var item=game.get_ref().wanted()
	if s.stock[item]>0 or s.jobs[item]>0: return false
	var ingredient=missing(s,item)
	if ingredient<0: return false
	return s.money<6

func action(s, i, actor = 1):
	if i in [Coffee.ORDER+70,Coffee.ORDER+71]: return Service.batch(self,s,i-Coffee.ORDER-70,4)
	if i>=Home.ORDER and i<Home.LAST: return Home.action(game.get_ref(),s,i,actor)
	if i>=Local.ORDER and i<Local.ORDER+3*Local.SHOPS.size(): return Local.action(game.get_ref(),s,i)
	if i>=M.Stories.ORDER and i<M.Stories.ORDER+24: return M.Stories.action(game.get_ref(),s,i)
	if i in [M.Concept.Cat.ORDER,M.Concept.Cat.ORDER+1]: return M.Concept.Cat.action(game.get_ref(),s,i)
	if i>=M.Concept.Reno.ORDER and i<M.Concept.Reno.ORDER+6: return M.Concept.Reno.action(game.get_ref(),s,i)
	if i>=M.Concept.Talk.ORDER and i<M.Concept.Talk.ORDER+3: return M.Concept.Talk.action(game.get_ref(),s,i)
	if i>=Tours.Net.Cities.ORDER and i<Tours.Net.Cities.LAST: return Tours.Net.Cities.action(game.get_ref(),s,i)
	if i>=M.Concept.ORDER and i<M.Concept.ORDER+40: return M.Concept.action(game.get_ref(),s,i)
	if i>=Tours.Net.ORDER and i<Tours.Net.ORDER+260: return Tours.Net.action(game.get_ref(),s,i)
	if i>=Tours.Net.HELP and i<Tours.Net.HELP+24: return Tours.Net.help(game.get_ref(),s,int((i-Tours.Net.HELP)/4),(i-Tours.Net.HELP)%4)
	if i>=Visits.ORDER and i<Visits.ORDER+12: return Visits.action(game.get_ref(),s,i)
	if i>=Coffee.ORDER and i<Coffee.ORDER+70: return Coffee.action(game.get_ref(),s,i)
	if i>=Tours.ORDER and i<Tours.ORDER+20: return Tours.action(game.get_ref(),s,i)
	if i>=SIDE_ORDER and i<SIDE_ORDER+140: return set_side(s,i-SIDE_ORDER)
	if i>=M.Recipe.ORDER and i<M.Recipe.ORDER+40: return M.Recipe.action(s,i)
	if i>=M.Style.ORDER and i<M.Style.ORDER+30: return M.Style.action(game.get_ref(),s,i)
	if i>=470: return District.action(game.get_ref(),s,i,actor)
	if i in [462,463,464,465]:
		if actor!=1 or !s.get("security",0): return "Nur mit Sicherheitsdienst im Hostbüro"
		s.guard_shift=i-462
		guard_step(s,0.)
		return "Dienstplan gespeichert"
	if i in [460,461]:
		var tier=i-460
		if actor!=1 or s.get("security",0)!=tier: return "Nur im Hostbüro verfügbar"
		if Progress.rank(s)<[12,20][tier]: return "Level noch nicht erreicht"
		var price=[180,360][tier]
		if s.money<price: return "Guthaben zu niedrig"
		charge(s,price)
		s.security=tier+1
		guard_step(s,0.)
		return ["Ladenschutz aktiv","Kassenschutz aktiv"][tier]
	if i>=400 and i<456: return M.action(game.get_ref(),s,i,actor)
	if i>=300 and i<393: return preload("res://spielsystem/winter.gd").action(s,i,actor)
	if i==230: return preload("res://spielsystem/sauber.gd").hire(s,actor)
	if i>=231 and i<=234 and actor==1:
		var role=i-231
		if (role==3 and s.care) or (role<3 and s.crew[role]): return "Bereits eingestellt"
		s.stars[role]=s.stars[role]%5+1
		return "Qualifikation: %d / 5"%s.stars[role]
	if i>=200 and i<212: return brew(s,i-192)
	if i>=190 and i<=193: return game.get_ref().guests.clean(s,i-179)
	if i==180: return sell(s,false,true)
	if i>=181 and i<=186: return Service.batch(self,s,int((i-181)/3),1+(i-181)%3)
	if i==187 and s.empties>0 and !s.trash_owner and !s.carrier:
		s.trash_owner=actor
		return "Leerkarton zum Container links vor dem Café bringen"
	if i==188 and s.trash_owner==actor:
		s.empties-=1
		s.trash_owner=0
		return "Karton entsorgt"
	if i in [187,188]: return "Keine freie Hand oder kein Karton"
	if i>=80: return RangeShop.action(self,s,i,actor)
	if i>=72 and i<78:
		var id=i-72
		var project=PLANS[id]
		if actor!=1 or s.permits[id]: return "Nicht verfügbar"
		if s.day<project[2] or Progress.points(s)<1: return "Tag oder Punkt fehlt"
		if s.money<project[3]: return "Guthaben zu niedrig"
		charge(s,project[3])
		s.permits[id]=true
		return project[0]+" freigeschaltet"
	if i in [78,79]:
		var j=i-78
		var cost=[20,32][j]
		if Supplies.space(s,j)<[40,35][j]: return "Zu wenig Lagerplatz"
		if !s.permits[j] or s.money<cost: return "Einkauf nicht möglich"
		charge(s,cost)
		add_stock(s,[40,0,0,0] if j==0 else [0,35,0,0])
		return "Großeinkauf eingeräumt"
	if i>=64 and i<72:
		if actor!=1: return "Nur der Host kann umbauen"
		var j=floori((i-64)/2.)
		if s.tables[j]>=0: return "Erst den Tisch frei machen"
		var value=clampi(s.layout[j]+(1 if i%2 else -1),-3,2)
		var p=Vector2((-1 if j%2==0 else 1)*(4.+value*.25),1.32 if j<2 else 4.37)
		if j%2==0: p.x+=.32
		var game_node=game.get_ref()
		for id in 6:
			if s.furniture[id]>=0:
				var pos=RangeShop.point(s,id)
				if abs(p.x-pos.x)<.96 and abs(p.y-pos.y)<1.43: return "Erst die Deko umstellen"
		var positions=[game_node.pos]
		for pose in game_node.poses.values(): positions.append(pose[0])
		for pt in positions:
			if abs(p.x-pt.x)<.81 and abs(p.y-pt.y)<1.32: return "Jemand steht im Weg"
		s.table_pos[j]=null
		s.table_rot[j]=1 if j%2==0 else 0
		s.layout[j]=value
		return "Tischgruppe versetzt"
	if i >= 48 and i < 64:
		if actor != 1: return "Nur der Host verteilt Punkte"
		return Progress.unlock(s, i - 48)
	var node = Progress.node(i)
	if node >= 0 and !s.skills[node]: return "Zuerst auf der Tafel freischalten"
	if i == 46:
		if s.carrier != actor: return "Kein Paket in der Hand"
		return receive(s)
	if i == 47:
		if s.carrier != actor: return "Kein Paket in der Hand"
		s.carrier = 0
		return "Paket steht wieder vor dem Eingang"
	if i >= 30 and i < 41: return game.get_ref().guests.clean(s, i - 30)
	if i in [41, 42, 43]:
		s.theme = i - 41
		return "Einrichtung aktualisiert"
	if i == 44:
		s.evening = !s.evening
		return "Abendlicht" if s.evening else "Tageslicht"
	if i == 45:
		if s.strings: return "Lichterketten sind montiert"
		if s.money < 24: return "Für die Lichterketten fehlen noch %d €" % (24 - s.money)
		charge(s, 24)
		s.strings = true
		return "Lichterketten montiert"
	if i in [0,1] and s.jobs[i]<=0 and s.on_tray[i]:
		s.on_tray[i]=false
		s.tray_count[i]=0
		return "Tassen abgestellt · Vorrat bleibt heiß"
	if i < 4: return brew(s, i)
	if i == 4: return sell(s, false)
	if i == 5: return request(s, 0)
	if i == 11:
		var losses=0
		var news=""
		if s.minute>=1200.:
			Service.expire(s,true)
			losses=Sides.overnight(s)
			s.day+=1
			District.activate(game.get_ref(),s)
			s.weather=posmod(s.day*7+M.season(s),3)
			M.rest(s)
			news=M.Events.morning(s)
			M.Concept.Talk.morning(s)
			s.team_energy=100
			Home.night(game.get_ref(),s)
			for k in 4:
				if s.roster[k]==3: s.roster[k]=0
			if M.has_site(s,4):
				s.pantry[2]+=mini(4,Supplies.space(s,2))
				if Tours.Net.count(s,1): s.branch_goods=mini(Tours.store(s),s.branch_goods+30)
			M.balance_stock(s)
			s.minute=480.
			s.evening=false
		s.waiting=0.
		s.open = !s.open
		if s.open: s.arrive=s.time+randf_range(5.,11.)
		if news!="": return "Geöffnet · "+news if losses==0 else "%d Stück Obst verdorben · %s"%[losses,news]
		if losses>0: return "Geöffnet · %d Stück Obst über Nacht verdorben"%losses
		return "Geöffnet" if s.open else "Bestellannahme pausiert"
	if i == 12 or i in [14, 15, 16]: return game.get_ref().trade(i)
	if i == 17:
		if s.trash_owner==actor: return "Erst den Karton entsorgen"
		if s.pickup >= 0: return "Mika übernimmt die Lieferung"
		if s.carrier or s.shipment < 0 or s.time < s.arrival: return "Keine Lieferung bereit"
		s.carrier = actor
		return "Paket aufgenommen   ·   Bring es zum Lagerregal"
	if i in [18, 19, 20]: return hire(s, i - 18)
	if i >= 21 and i <= 25: return request(s, i - 21)
	if i == 26:
		if !needs_help(s): return "Starthilfe aktuell nicht nötig"
		add_stock(s, [3, 2, 3, 2])
		return "Nachbarschaftshilfe   ·   Notvorrat erhalten"
	if i >= 27 and i <= 29:
		s.pricing = i - 27
		return "Preise aktualisiert"
	for upgrade in EXPAND:
		if i != upgrade[0]: continue
		if s[upgrade[4]]: return "Schon eingerichtet"
		if s.money < upgrade[3]: return "Noch %d € nötig" % (upgrade[3] - s.money)
		charge(s, upgrade[3])
		s[upgrade[4]] = true
		return upgrade[1] + " eingerichtet"
	return "Unbekannte Aktion"
# Separate take-away receipts never advance the main queue's rotating guest ID.
func express_sale(s,number,peer):
	var g=game.get_ref()
	var queue=s.get("express",[])
	if !g.host or !s.open or !(s.get("interior",0)&1) or queue.is_empty() or queue[0][0]!=number:
		return "Bon B bereits abgeschlossen"
	var id=queue[0][1]
	if s.time<queue[0][2]: return "Gast noch unterwegs"
	if peer==0:
		if !s.get("express_staff",false) or g.pass_desk.available(s,id)<=g.basket().count(id): return ""
	elif s.hands.get(peer,-1)!=id: return "Bitte "+g.FOOD[id]+" an Kasse B abgeben"
	if s.stock[id]<1: return "Kein Bestand"
	queue.pop_front()
	if !queue.is_empty(): queue[0][2]=maxf(queue[0][2],s.time+1.)
	if peer: s.hands.erase(peer)
	else: wage(s,2,1)
	var amount=income(s,id)+tip(s)
	var side=fresh_side(s,id)
	if side>=0: amount+=3
	s.stock[id]-=1
	if id<2:
		amount+=Coffee.tip(Service.taste(s,id))
		Service.consume(s,id,1)
	else: s.selects[id]=maxi(0,s.selects[id]-1)
	if id>=4: s.special_sales[id-4]+=1
	s.money+=amount
	s.sales+=amount
	s.card+=amount
	s.express_sold=s.get("express_sold",0)+1
	s.xp_credit+=1
	return "Kasse B · %s · +%d €"%[g.FOOD[id],amount]+(" · "+SIDE_NAMES[side] if side>=0 else "")

func express_step(s):
	var g=game.get_ref()
	if !s.open or !(s.get("interior",0)&1):
		if s.has("express"): s.express.clear()
		return
	if !s.has("express"): s.express=[]
	var queue=s.express
	if queue.is_empty() and g.Lounge.second_till(s): return
	s.express_staff=s.crew[2]==1 and s.duty[2] and (s.winter.staff[2]&~s.winter.rest[2])!=0
	if queue.size()<2 and s.time>=s.get("express_next",0.):
		s.express_serial=s.get("express_serial",0)+1
		var choices=RangeShop.available(s)
		queue.append([s.express_serial,choices.pick_random(),s.time+6.])
		s.express_next=s.time+maxf(8.,14.*District.demand(s))
	if queue.is_empty(): return
	var age=s.time-queue[0][2]
	if age>45.:
		queue.pop_front()
	elif age>=3. and s.express_staff: express_sale(s,queue[0][0],0)

# Only the host advances the two legs. Old saves used the clock alone.
func delivery_arrived(s,position):
	var duration=trip(s)
	var age=s.time-s.pickup
	if !s.has("parcel_loaded"):
		s.parcel_loaded=age>=duration
	if !s.parcel_loaded:
		if age>=duration and position.distance_to(ROUTE.back())<.12:
			s.parcel_loaded=true
			s.pickup=s.time-duration
		return false
	return age>=2.*duration and position.distance_to(ROUTE.front())<.12

func advance(s, dt):
	express_step(s)
	guard_step(s,dt)
	preload("res://spielsystem/tischruhe.gd").check(game.get_ref(),s)
	preload("res://spielsystem/winter.gd").advance(s,game.get_ref())
	var g = game.get_ref()
	Tours.step(g,s)
	Coffee.step(g,s)
	District.hold(s)
	var w = g.wanted()
	if s.minute<1200.:
		s.minute=minf(1200.,s.minute+dt)
		if s.minute>=1110. and s.minute-dt<1110.: s.evening=true
		M.Events.step(g,s)
		M.Awards.step(g,s)
		if s.minute>=1200.:
			M.Events.close(g,s)
			s.open=false
			Service.close(s)
			g.menu("abschluss")
			g.save()
	if !s.open or g.Lounge.active(s,true).is_empty():
		s.parallel_item=-1
		s.kiosk_tail.clear()
	elif s.parallel_item<0 and s.arrive-s.time<=4.:
		var choices=RangeShop.available(s)
		s.parallel_item=choices.pick_random()
		for slot in [2,3]:
			if !g.Lounge.active(s,slot).is_empty(): s.kiosk_tail.append(choices.pick_random())
	if s.open and s.time>=s.arrive:
		District.seen(s)
		s.waiting+=minf(dt,s.time-s.arrive)
		if s.waiting>=5. and g.pass_desk.available(s,w)>0 and security_event(s,1,[w]): return
		if s.waiting>=M.limit(s):
			abandon(g,s)
			return
	M.schedule(s)
	if s.manager and s.wear>=85 and s.money>=25: M.action(g,s,403,1)
	if s.duty[0] and s.crew[0] == 1 and !s.carrier:
		if s.pickup >= 0:
			if delivery_arrived(s,g.team.staff[0].position):
				var result = receive(s)
				s.staff_tasks[0] += 1
				s.pickup = -1.0
				s.erase("parcel_loaded")
				g.message("Mika   ·   " + result)
		elif s.shipment >= 0 and s.time >= s.arrival and s.money >= 2:
			s.pickup = s.time
			s.parcel_loaded=false
			s.money -= 2
			s.payroll += 2
		elif s.shipment < 0 and s.open and s.money >= unit_price(0)+delivery_fee(unit_price(0)) and (s.pantry[0] <= 2 or s.pantry[1] <= 1 or s.pantry[2] <= 2 or (s.oven and s.pantry[3] <= 1)):
			if fits(s,PACKS[0][2]):
				g.message("Mika   ·   " + request(s, 0))
			else:
				for k in 4:
					if s.pantry[k]<=2 and Supplies.space(s,k)>0:
						Supplies.action(s,370+k,1)
						break
	if s.duty[3]: preload("res://spielsystem/sauber.gd").step(g,s,dt)
	if s.open and s.permits[2] and s.time>=s.sweep:
		for j in s.tables.size():
			if !s.care_job.is_empty() and s.care_job[0]==j: continue
			if s.tables[j]>=0 and s.time-s.tables[j]>=23.:
				g.guests.clean(s,j)
				s.money-=1
				s.payroll+=1
				s.sweep=s.time+20.
				break
	if s.open and s.permits[3] and s.time>=s.dispatch:
		var task=g.job()
		if s.stock[task[1]]>=task[2]+1:
			s.money-=5
			s.payroll+=5
			s.dispatch=s.time+60.
			g.message(g.trade(12))
	if !s.open or s.time<s.arrive: return
	var pending = g.needs()
	if s.duty[1] and s.crew[1] == 1 and s.time >= s.next_brew and pending >= 0 and missing(s, pending) < 0 and s.money >= 1:
		if pending>=2 and s.get("rear_kitchen",false) and g.get("dispatch")!=null:
			var goal=g.dispatch.source(g,pending)
			var worker=g.team.staff[1].position
			if Vector2(worker.x,worker.z).distance_to(goal)>1.3: return
		brew(s,pending,true)
		if s.jobs[pending]>0: wage(s, 1, 1)
		s.next_brew = s.time + (3.0-.35*(s.stars[1]-1))*(.6 if M.Concept.talent(s,1,1,0) else 1.)
	if !g.Lounge.active(s).is_empty():
		if s.time>=s.arrive+g.Lounge.Timing.SALE and s.stock[w]:
			var result=sell(s,true,true,true)
			# Only guests nearby matter. On the market this read like a hint for the shop.
			if in_cafe(g.pos): g.message("Bestellterminal   ·   "+result)
		return
	if s.duty[2] and s.crew[2] == 1 and s.stock[w] and s.time - s.last >= interval(s) + 1.5-.25*(s.stars[2]-1) and s.time >= s.next_sale:
		s.next_sale = s.time + (100-s.morale[2])*.015 + (5.0-.65*(s.stars[2]-1))*(.9 if Workshop.installed(s,29) else 1.)*(.75 if M.Concept.talent(s,2,0,1) else 1.)
		var result = sell(s, true)
		if !s.daily: g.message(result)
func path_at(t):
	var f = clampf(t / TRIP, 0.0, 1.0) * (ROUTE.size() - 1)
	var j = mini(int(f), ROUTE.size() - 2)
	return ROUTE[j].lerp(ROUTE[j + 1], f - j)

static func in_cafe(p):
	return (absf(p.x)<15. and p.y<6.2) or (absf(p.x)>90. and p.x<300.)
