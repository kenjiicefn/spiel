extends RefCounted

const SUPPLIERS=["Kiezmarkt","Großlager","Express"]
const PROJECTS=["Bäckerei","Lieferdienst","Catering","Zweite Filiale","Großbäckerei","Franchise","Gewerbeimmobilie","Café-Kette"]
const LEVELS=[26,32,38,41,56,66,76,90]
const COST=[480,650,850,1800,3200,4500,6500,8500]
const BENEFIT=["+1 € je Gebäck","Täglich 2 Brot für 34 €","3 Croissants für 45 €","40 € pro Tag mit Service","4 Teig täglich","2 € je Verkauf","Keine Miete","Doppelte Filialeinnahmen"]
const LIFE=[14,2,3,5]
const SEASON=["Frühling","Sommer","Herbst","Winter"]
const Progress=preload("res://ausbau/progress.gd")

static func init(s):
	s.merge({"relief":0,"sanitation_day":-10,"map_orders":false,"roster":[0,0,0,0],"duty":[true,true,true,true],"lost":0,"lost_today":0,"complaints":0,"supplier":0,"debt":0,"wear":0,"uses":0,
		"lots":[[],[],[],[]],"network":0,"settled":0,"statement":[],"regulars":{},"refund":0,
		"weather":0,"team_energy":100,"training":0,"manager":false,"policy":0,"patience":0,"stars_total":0,"ratings":0})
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
			var expiry=s.day+LIFE[i]+int(i==1 and s.permits[4])
			if !lots.is_empty() and lots.back()[0]==expiry: lots.back()[1]+=missing
			else: lots.append([expiry,missing])

static func unit(s,i,base):
	var change=0 if s.day==1 else posmod(s.day*7+i*3,5)-2
	return maxi(1,base+change+[0,-1,2][s.supplier])

static func seconds(s):
	return [12,26,6][s.supplier]*(.5 if s.skills[7] else 1.)

static func limit(s):
	return 44+posmod((s.sold+s.lost)*17+s.day*11,29)+s.training*3

static func customer(s):
	return (s.sold+s.lost)%12

static func sale(s,item,amount):
	var score=clampi(5-floori(5.*s.waiting/limit(s)),1,5)
	s.ratings+=1
	s.stars_total+=score
	if !s.regulars.has(customer(s)): s.regulars[customer(s)]=item
	if score<3:
		s.complaints+=1
		var credit=mini(amount,2)
		s.refund+=credit
		return credit
	return 0

static func demand(s):
	var factor=1.
	if s.day%7==0: factor*=.72
	if season(s)==1 and s.terrace: factor*=.82
	if s.weather==2 and !s.terrace: factor*=1.14
	if s.day%5==0 and s.pricing==2: factor*=1.32
	if s.ratings>4: factor*=clampf(1.3-.08*s.stars_total/s.ratings,.9,1.22)
	return factor

static func close(s):
	if s.settled>=s.day: return
	s.settled=s.day
	balance_stock(s)
	var rent=0 if has_site(s,6) else 4+3*int(s.level)+2*int(s.terrace)
	var power=ceili(s.uses/6.)
	var water=ceili(s.uses/10.)
	var interest=ceili(s.debt*.03)
	var turnover=0
	if has_site(s,3) and ((s.crew[2]==1 and s.roster[2]!=3) or s.manager): turnover+=80 if has_site(s,7) else 40
	for contract in [[1,8,2,34],[2,2,3,45]]:
		var id=contract[1]
		var reserved=s.counter_goods.count(id)+s.hands.values().count(id)
		if has_site(s,contract[0]) and s.stock[id]-reserved>=contract[2]:
			s.stock[id]-=contract[2]
			s.selects[id]=mini(s.selects[id],s.stock[id])
			turnover+=contract[3]
	s.sales+=turnover
	s.card+=turnover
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
	s.lost_today=0
	s.complaints=0
	s.refund=0
	s.uses=0

static func action(g,s,i,actor):
	if actor!=1: return "Nur die Caféleitung"
	if s.minute>=1200.: return "Erst den nächsten Tag starten"
	if i==429:
		if s.money>=0 or s.day-s.sanitation_day<7: return "Sanierung derzeit nicht möglich"
		s.relief+=50-s.money
		s.money=50
		s.sanitation_day=s.day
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
		s.duty[k]=plan==0 or (plan==1 and s.minute<840.) or (plan==2 and s.minute>=840.) or (k==0 and s.pickup>=0)
	if !s.duty[3] and !s.care_job.is_empty():
		s.care_job=[]
		s.care_path=[]
		s.care_until=0.
