extends RefCounted
const Workshop=preload("res://spielsystem/werkstatt.gd")

const Recipe=preload("res://spielsystem/hausrezept.gd")
const Duties=preload("res://spielsystem/abgaben.gd")
const Coffee=preload("res://spielsystem/kaffee.gd")
const Concept=preload("res://spielsystem/konzept.gd")
const Stories=preload("res://spielsystem/geschichten.gd")
const Guests=preload("res://spielsystem/gaestegruppen.gd")
const Awards=preload("res://spielsystem/erfolge.gd")
const Style=preload("res://spielsystem/ambiente.gd")
const Events=preload("res://spielsystem/ereignisse.gd")
const Regulars=preload("res://spielsystem/stammgaeste.gd")
const SUPPLIERS=["Kiezmarkt","Großlager","Express"]
const PROJECTS=["Bäckerei","Lieferdienst","Catering","Filialbüro","Großbäckerei","Franchise-Lizenz","Gewerbeimmobilie","Café-Zentrale"]
const LEVELS=[22,26,30,36,42,54,60,64]
const COST=[900,1400,2000,4500,5200,9000,12000,28000]
const BENEFIT=["+1 € je Gebäck","Täglich 2 Brot für 34 €","3 Croissants für 45 €","Erlaubt bis zu 3 Filialen","Täglich Teig und 30 Filialportionen","Partner und 2 € je Verkauf","Keine Miete","Bis zu 6 Filialen, Ware −20 %"]
const LIFE=[14,2,3,5]
const SEASON=["Frühling","Sommer","Herbst","Winter"]
const Progress=preload("res://ausbau/progress.gd")

static func init(s):
	s.merge({"relief":0,"sanitation_day":-10,"map_orders":false,"roster":[0,0,0,0],"duty":[true,true,true,true],"lost":0,"lost_today":0,"complaints":0,"supplier":0,"debt":0,"wear":0,"uses":0,
		"lots":[[],[],[],[]],"network":0,"settled":0,"statement":[],"regulars":{},"refund":0,
		"weather":0,"team_energy":100,"training":0,"manager":false,"policy":0,"patience":0,"stars_total":0,"ratings":0})
	if !s.has("device_wear"):
		s.device_wear=[]
		s.device_wear.resize(10)
		s.device_wear.fill(s.wear)
	s.merge({"leave_until":[0,0,0,0],"morale":[85,85,85,85],"strain":[0,0,0,0],"sick":-1,"contracts":[0,0,0,0]})
	Events.init(s)
	Style.init(s)
	Duties.init(s)
	Recipe.init(s)
	Coffee.init(s)
	Concept.init(s)
	Stories.init(s)
	Guests.init(s)
	balance_stock(s)

static func has_site(s,i):
	return (s.network & (1<<i))!=0

static func season(s):
	return floori((s.day-1)/7.)%4

static func balance_stock(s):
	# A lot is [expiry day, quantity]. Consume the oldest deliveries first.
	for i in 4:
		var lots=s.lots[i]
		var missing=s.pantry[i]
		for lot in lots: missing-=lot[1]
		while missing<0 and !lots.is_empty():
			var used=mini(-missing,lots[0][1])
			lots[0][1]-=used
			missing+=used
			if lots[0][1]==0: lots.pop_front()
		if missing>0:
			var expiry=s.day+LIFE[i]+int(i==1 and s.permits[4])+int(Workshop.installed(s,31))
			if !lots.is_empty() and lots.back()[0]==expiry: lots.back()[1]+=missing
			else: lots.append([expiry,missing])

static func unit(s,i,base):
	var change=0 if s.day==1 else posmod(s.day*7+i*3,5)-2
	return maxi(1,base+change+[0,-1,2][s.supplier])

static func seconds(s):
	return [12,26,6][s.supplier]*(.5 if s.skills[7] else 1.)*Events.delivery(s)

static func limit(s):
	return (44+posmod((s.sold+s.lost)*17+s.day*11,29)+s.training*3+2*Progress.training_rank(s,3))*Events.patience(s)*Concept.patience(s)*Guests.patience(s)

static func customer(s):
	return (s.sold+s.lost)%12

# Stars from the cup itself come on top of the waiting time.
static func sale(s,item,amount,cup=0):
	var score=clampi(5-floori(5.*s.waiting/limit(s))+Recipe.sold(s,item)+cup,1,5)
	s.ratings+=1
	s.stars_total+=score
	Regulars.record(s,customer(s),item,score)
	if !s.regulars.has(customer(s)): s.regulars[customer(s)]=item
	if score<3:
		s.complaints+=1
		var credit=mini(amount,2)
		s.refund+=credit
		return credit
	return 0

static func demand(s):
	var factor=Events.demand(s)*Recipe.demand(s)*Concept.demand(s)
	if s.day%7==0: factor*=.72
	if season(s)==1 and s.terrace: factor*=.82
	if s.weather==2 and !s.terrace: factor*=1.14
	if s.day%5==0 and s.pricing==2: factor*=1.32
	if s.ratings>4: factor*=clampf(1.3-.08*s.stars_total/s.ratings,.9,1.22)
	return factor

# A well known café in a good street gets more expensive. The first days stay
# cheap, at level 30 it is some 50 € and at the very top 370 € a day.
static func rent_of(s):
	var fame=maxi(0,Progress.rank(s)-12)
	return 4+3*int(s.level)+2*int(s.terrace)+2*fame+floori(fame*fame/42.)

static func close(s):
	if s.settled>=s.day: return
	s.settled=s.day
	balance_stock(s)
	var rent=0 if has_site(s,6) else rent_of(s)
	var power=ceili(s.uses/6.)+Coffee.power(s)
	var water=ceili(s.uses/10.)
	var interest=ceili(s.debt*.03)
	var turnover=0
	for contract in [[1,8,2,34],[2,2,3,45]]:
		var id=contract[1]
		var reserved=s.counter_goods.count(id)+s.hands.values().count(id)
		if has_site(s,contract[0]) and s.stock[id]-reserved>=contract[2]:
			s.stock[id]-=contract[2]
			s.selects[id]=mini(s.selects[id],s.stock[id])
			turnover+=contract[3]
	s.sales+=turnover
	s.card+=turnover
	var retainers=s.contracts.count(1)*4
	s.payroll+=retainers
	s.money-=retainers
	var fees=rent+power+water+interest+int(s.manager)*6
	var due=ceili(maxi(s.ledger[0]+s.sales,0)*.12)
	var instalment=mini(s.relief,mini(maxi(s.money+turnover-fees-25,0),due))
	fees+=instalment
	s.relief-=instalment
	s.money+=turnover-fees
	s.expenses+=fees
	var spoiled=0
	for i in 4:
		var lots=s.lots[i]
		while !lots.is_empty() and lots[0][0]<=s.day+1:
			var qty=lots.pop_front()[1]
			s.pantry[i]-=qty
			spoiled+=qty
	s.last_instalment=instalment
	s.statement=[s.lost_today,s.complaints,s.refund,rent,power,water,interest,spoiled,turnover,fees]
	s.blend_bill=Recipe.close(s)
	Duties.close(s)
	s.lost_today=0
	s.complaints=0
	s.refund=0
	s.uses=0

static func action(g,s,i,actor):
	if actor!=1: return "Nur die Caféleitung"
	if i>=Events.ORDER and i<Events.ORDER+3: return Events.choose(g,s,i-Events.ORDER,actor)
	if i==Duties.ORDER: return Duties.toggle(s)
	if s.minute>=1200.: return "Erst den nächsten Tag starten"
	if i>=442 and i<452:
		var unit=i-442
		var wear=s.device_wear[unit]
		if !wear: return "Gerät bereits gewartet"
		if unit==3 and !s.oven or unit>=4 and !s.machines[unit-4]: return "Gerät fehlt"
		for item in s.jobs.size():
			if device(item)==unit and s.jobs[item]>0: return "Zubereitung abwarten"
		var cost=2+ceili(wear*.12)
		if s.money<cost: return "Guthaben zu niedrig"
		g.biz.charge(s,cost)
		s.device_wear[unit]=0
		s.wear=s.device_wear.max()
		return "Einzelwartung · %d €"%cost
	if i>=452 and i<456:
		var k=i-452
		if !(s.care if k==3 else s.crew[k]): return "Erst einstellen"
		if s.leave_until[k]>=s.day: return "Bereits im Urlaub"
		if k==0 and s.pickup>=0: return "Lieferung abwarten"
		if s.money<12: return "12 € Urlaubsgeld nötig"
		s.money-=12
		s.payroll+=12
		s.leave_until[k]=s.day+1
		schedule(s)
		return "Urlaub bis einschließlich Tag %d"%s.leave_until[k]
	if i>=430 and i<442:
		var k=(i-430)%4
		var hired=s.care if k==3 else s.crew[k]
		if !hired: return "Erst einstellen"
		if i<434:
			if s.stars[k]>=5: return "Höchste Qualifikation"
			var cost=s.stars[k]*35
			if s.money<cost: return "Zu wenig Geld"
			g.biz.charge(s,cost)
			s.stars[k]+=1
			s.morale[k]=mini(100,s.morale[k]+12)
			return "Befördert · Stufe %d"%s.stars[k]
		if i<438:
			if hired!=2: return "Vor der Kündigung pausieren"
			if s.get("outbox",[]).any(func(batch): return batch[2]==-k-1): return "Übergabe noch unterwegs"
			if k==3: s.care=0
			else: s.crew[k]=0
			s.leave_until[k]=0
			if s.sick==k: s.sick=-1
			s.contracts[k]=0
			s.roster[k]=0
			s.stars[k]=1
			s.morale[k]=85
			s.strain[k]=0
			return "Vertrag beendet"
		if s.contracts[k]>0: return "Festvertrag bereits aktiv"
		s.contracts[k]=1
		return "Festvertrag · 4 € pro Tag und bessere Erholung"
	if i==429:
		if s.money>=0 or s.day-s.sanitation_day<7: return "Sanierung derzeit nicht möglich"
		s.relief+=50-s.money
		s.money=50
		s.sanitation_day=s.day
		s.device_wear.fill(0)
		s.wear=0
		return "Sanierung · 12 % vom Tagesumsatz bis zur Rückzahlung"
	if i==424:
		if s.map_orders: return "Online-Einkauf bereits aktiv"
		if Progress.rank(s)<12 or s.money<240: return "Level 12 und 240 € benötigt"
		g.biz.charge(s,240)
		s.map_orders=true
		return "Online-Einkauf im Stadtplan aktiviert"
	if i>=425 and i<=428:
		if !s.map_orders: return "Online-Einkauf gesperrt"
		return g.biz.request(s,i-425)
	if i>=420 and i<424:
		var k=i-420
		if !(s.care if k==3 else s.crew[k]): return "Erst einstellen"
		s.roster[k]=(s.roster[k]+1)%4
		schedule(s)
		return SHIFTS[s.roster[k]]
	if i==400:
		s.supplier=(s.supplier+1)%3
		return SUPPLIERS[s.supplier]
	if i==401:
		if s.debt>=500: return "Kreditlimit erreicht"
		s.money+=100
		s.debt+=100
		return "100 € ausgezahlt · 3 % Tageszins"
	if i==402:
		var repay=mini(100,s.debt)
		if repay<=0 or s.money<repay: return "Tilgung nicht möglich"
		s.money-=repay
		s.debt-=repay
		return "%d € getilgt"%repay
	if i==403:
		if s.wear==0: return "Geräte bereits gewartet"
		var cost=5+floori(s.wear/5.)
		if s.money<cost: return "Guthaben zu niedrig"
		g.biz.charge(s,cost)
		s.device_wear.fill(0)
		s.wear=0
		return "Maschinen gewartet"
	if i==404:
		if s.training>=5 or s.money<60: return "Schulung nicht möglich"
		g.biz.charge(s,60)
		s.training+=1
		return "Team geschult"
	if i==405:
		if !s.manager and s.money<150: return "Guthaben zu niedrig"
		if !s.manager: g.biz.charge(s,150)
		s.manager=!s.manager
		return "Filialleitung aktiv" if s.manager else "Vertrag beendet"
	if i>=410 and i<418:
		var j=i-410
		if has_site(s,j) or Progress.rank(s)<LEVELS[j] or s.money<COST[j]: return "Noch nicht verfügbar"
		if j>0 and !has_site(s,j-1): return "Zuerst "+PROJECTS[j-1]
		g.biz.charge(s,COST[j])
		s.network|=1<<j
		return PROJECTS[j]+" eröffnet"
	return "Nicht verfügbar"

const SHIFTS=["Ganztags","Früh · 8–14","Spät · 14–20","Heute frei"]

static func schedule(s):
	for k in 4:
		var plan=s.roster[k]
		var scheduled=plan==0 or (plan==1 and s.minute<840.) or (plan==2 and s.minute>=840.)
		s.duty[k]=(scheduled and s.sick!=k and s.leave_until[k]<s.day) or (k==0 and s.pickup>=0)
	if !s.duty[3] and !s.care_job.is_empty():
		s.care_job=[]
		s.care_path=[]
		s.care_until=0.

static func device(item):
	if item>=8: return 4+int((item-8)/2)
	return item if item<4 else 2

static func rest(s):
	s.sick=-1
	Concept.rest(s)
	for k in 4:
		if !(s.care if k==3 else s.crew[k]): continue
		if s.leave_until[k]>0 and s.leave_until[k]>=s.day-1:
			s.morale[k]=mini(100,s.morale[k]+35)
			s.strain[k]=0
			continue
		var recovery=[5,12,12,30][s.roster[k]]+s.contracts[k]*8
		s.morale[k]=clampi(s.morale[k]+recovery-int(s.strain[k]/2),10,100)
		if s.morale[k]<40 and s.sick<0 and (s.day+k)%3==0:
			s.sick=k
			s.morale[k]+=24
		s.strain[k]=0
