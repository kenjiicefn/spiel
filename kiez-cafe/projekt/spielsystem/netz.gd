extends RefCounted
# Every shop beyond the main café: own branches with a manager, franchise
# partners under contract and the rival around the corner. One day is settled
# at once in close(), forecast() shows the same numbers beforehand.
const ORDER=1300
const Progress=preload("res://ausbau/progress.gd")
const Coffee=preload("res://spielsystem/kaffee.gd")
# Opening another café is a goal for the late game: it takes a well run first
# café, the branch office and a lot of money. Name, level, price, rent per day, guests per day, price level people
# accept, quality they expect, factor at the weekend, factor in the rain, people.
const PLACES=[
	["Westend",44,24000,36,76,1,45,1.1,.9,"Familien und Nachbarn aus dem Altbau"],
	["Bahnhof",58,48000,90,160,1,35,.75,1.15,"Pendelnde, die es eilig haben"],
	["Universität",50,30000,40,150,0,45,.45,1.,"Studierende mit wenig Geld"],
	["Büroviertel",66,60000,90,128,2,68,.3,1.1,"Anspruchsvolle Gäste, am Wochenende leer"],
	["Stadtpark",38,18000,28,76,1,50,1.7,.3,"Ausflügler, nur bei gutem Wetter"],
	["Altstadt",76,90000,130,150,2,75,1.35,.8,"Reisende, die das Besondere suchen"]]
const PRICE=[5,7,9]
const PRICES=["Günstig","Normal","Gehoben"]
const SIZES=["Kleiner Laden","Mit zweiter Theke","Großes Café"]
const SIZE_GUESTS=[.72,1.,1.3]
const SIZE_COST=[0.,.35,.5]
# The deposit covers so many days of rent and comes back when a shop is sold.
const DEPOSIT=60
# Days of building work, rent is due from the first one.
const WORKS=5
# What the first café has to prove, in stars, and a branch before partners come.
const STARS=4.
const PROOF=60
const STAFF=[2,3,5]
const PER_HEAD=36
const WAGE=19
# Wholesale price of a portion that the own van did not bring.
const GOODS=2.
# Name, skill from 1 to 5, wage, trait.
const LEADS=[["Mira Albers",2,24,0],["Jonas Petersen",2,22,1],["Leyla Demir",3,32,2],["Theo Brandt",3,30,3],["Nina Falk",4,42,1],["Samuel Okoro",4,44,0],["Ida Lorenz",5,56,3],["Marek Nowak",5,58,2]]
const TRAITS=[["Gastgeber","Der Ruf wächst schneller"],["Rechentalent","Wareneinkauf 15 % günstiger"],["Antreiber","Schafft 20 % mehr Gäste"],["Kaffeekenner","Bessere Qualität"]]
# Name, experience from 1 to 5, care from 0 to 2 that only an inspection shows,
# what they say about themselves.
const PARTNERS=[
	["Familie Yildiz",3,2,"Betreibt seit Jahren eine Bäckerei"],
	["Gastro Hansen",5,0,"Führt schon elf Läden"],
	["Pia Sommer",1,2,"Quereinsteigerin mit viel Herz"],
	["Lars Kern",3,0,"Will schnell wachsen"],
	["Duo Ferrara",4,1,"Zwei Brüder aus der Gastronomie"],
	["Awa Diallo",2,1,"War früher Schichtleitung"]]
const FEES=[5,9,13]
const RULES=["Locker","Klar","Streng"]
const CARE=["Nachlässig","Ordentlich","Sorgfältig"]
const CHECK=35
const QUIT=400
const RIVAL="Kaffeewerk Nord"
const TASTING=90
const TAKEOVER=[70,75000]
const RIVAL_LEVEL=12

static func empty(): return {"kind":0,"size":0,"lead":-1,"staff":0,"price":1,"rep":50,"partner":-1,"fee":1,"rules":1,"mood":70,"check":0,"seen":-1,"ready":0,"last":[]}

static func init(s):
	if !s.has("net"):
		var places=[]
		for p in PLACES: places.append(empty())
		s.net={"places":places,"brand":50,"auto":true,"news":[]}
		s.rival={"on":0,"price":1,"quality":52,"ad":0,"tasting":0}
		# Two projects of older saves were shops without a place.
		for old in [[8,4],[128,2]]:
			if s.network&old[0]: places[old[1]]=open_place(s,1)
	sync(s)

# The shop window in the west end and older saves only know the stage.
static func sync(s):
	var west=s.net.places[0]
	var stage=int(s.get("branch",0))
	if stage>0 and !west.kind:
		s.net.places[0]=open_place(s,stage)
	elif stage>0 and west.size!=stage:
		west.size=stage
		west.staff=clampi(west.staff,1,STAFF[stage-1])
	elif stage==0 and west.kind: s.net.places[0]=empty()

static func open_place(s,size):
	var place=empty()
	place.merge({"kind":1,"size":size,"staff":STAFF[size-1],"lead":free_lead(s)},true)
	return place

static func free_lead(s):
	for k in LEADS.size():
		if employed(s,k)<0 and Progress.rank(s)>=lead_level(k): return k
	return -1

static func lead_level(k): return 36+k*5
# The place where this manager works, or -1.
static func employed(s,k):
	for p in PLACES.size():
		if s.net.places[p].kind==1 and s.net.places[p].lead==k: return p
	return -1

static func count(s,kind): return s.net.places.filter(func(place): return place.kind==kind).size()
# Own branches allowed: three with the office, all with the headquarters.
static func most(s): return 6 if s.network&128 else (3 if s.network&8 else 0)
static func stars(s): return float(s.stars_total)/s.ratings if s.ratings>=20 else 0.
static func building(s,p): return s.net.places[p].kind==1 and s.day<s.net.places[p].get("ready",0)
static func deposit(p): return PLACES[p][3]*DEPOSIT

static func house(s): return (Coffee.quality(s,0)+Coffee.quality(s,1))/2.

# Quality of a shop. Own ones follow the manager, partners the contract.
static func quality(s,p):
	var place=s.net.places[p]
	if place.kind==1:
		if place.lead<0: return 34
		var lead=LEADS[place.lead]
		return clampi(roundi(22+lead[1]*8+.28*house(s)+(12 if lead[3]==3 else 0)),0,100)
	if place.kind==2:
		var partner=PARTNERS[place.partner]
		return clampi(roundi(20+partner[1]*7+partner[2]*9+place.rules*7+.15*house(s)-mini(24,maxi(0,s.day-place.check-2)*(3-partner[2]))),0,100)
	return 0

static func weekend(s): return s.day%7 in [0,6]

# Guests who would come today, before staff and goods set a limit.
static func demand(s,p):
	var data=PLACES[p]
	var place=s.net.places[p]
	var f=SIZE_GUESTS[place.size-1]
	f*=[1.25,1.16,1.,.74,.48][clampi(place.price-data[5],-2,2)+2]
	f*=.6+.008*place.rep
	f*=.88+.0024*s.net.brand
	if weekend(s): f*=data[7]
	if s.weather==2: f*=data[8]
	return roundi(data[4]*f)

# One day in one shop with this many portions in the shared store:
# [guests served, turned away, takings, rent, wages, goods bought, result, taken]
static func day(s,p,stock):
	var place=s.net.places[p]
	if !place.kind: return [0,0,0,0,0,0,0,0]
	if building(s,p): return [0,0,0,PLACES[p][3],0,0,-PLACES[p][3],0]
	var wish=demand(s,p)
	if place.kind==2:
		var served=roundi(wish*(.75+.05*PARTNERS[place.partner][1]))
		var income=served*PRICE[place.price]
		return [served,wish-served,income,0,0,0,roundi(income*FEES[place.fee]/100.),0]
	var lead=LEADS[place.lead] if place.lead>=0 else null
	var hands=roundi(place.staff*PER_HEAD*(.7 if !lead else (1.2 if lead[3]==2 else 1.)))
	var served=mini(wish,hands)
	var taken=mini(stock,served)
	if !s.net.auto: served=taken
	var bought=ceili((served-taken)*GOODS*(.85 if lead and lead[3]==1 else 1.)*(.8 if s.network&128 else 1.))
	var wages=place.staff*WAGE+(lead[2] if lead else 0)
	var income=served*PRICE[place.price]
	return [served,wish-served,income,PLACES[p][3],wages,bought,income-PLACES[p][3]-wages-bought,taken]

# The same for all shops, the store is shared in their order.
static func forecast(s):
	var stock=s.get("branch_goods",0)
	var out=[]
	for p in PLACES.size():
		out.append(day(s,p,stock))
		stock-=out[p][7]
	return out

# Reputation a shop is heading for.
static func aim(s,p,result):
	var place=s.net.places[p]
	var value=50+(quality(s,p)-PLACES[p][6])*1.1
	if result[0]+result[1]>0: value-=26.*result[1]/(result[0]+result[1])
	value-=9*maxi(0,place.price-PLACES[p][5])
	if place.kind==1 and place.lead>=0 and LEADS[place.lead][3]==0: value+=8
	return clampi(roundi(value),0,100)

static func tell(s,text):
	s.net.news.push_front("Tag %d · %s"%[s.day,text])
	s.net.news.resize(mini(s.net.news.size(),4))

# Runs before the daily statement. Returns [guests, takings, result].
static func close(s):
	init(s)
	var total=[0,0,0]
	var days=forecast(s)
	for p in PLACES.size():
		var place=s.net.places[p]
		if !place.kind: continue
		var result=days[p]
		s.branch_goods-=result[7]
		total[0]+=result[0]
		total[1]+=result[2] if place.kind==1 else result[6]
		total[2]+=result[6]
		if place.kind==1:
			s.payroll+=result[4]
			s.expenses+=result[3]+result[5]
		if building(s,p):
			place.last=result
			continue
		var goal=aim(s,p,result)
		var change=clampi(roundi((goal-place.rep)*.22),-7,7)
		if change==0 and goal!=place.rep: change=signi(goal-place.rep)
		place.rep=clampi(place.rep+change,0,100)
		place.last=result
		if place.kind==2: partner_day(s,p)
	s.money+=total[2]
	s.sales+=total[1]
	s.card+=total[1]
	brand(s)
	rival_day(s)
	return total

# A partner stays as long as fee, rules and business suit them.
static func partner_day(s,p):
	var place=s.net.places[p]
	place.mood=clampi(place.mood+[3,0,-3][place.fee]+[1,0,-2][place.rules]+(2 if place.rep>=50 else -2),0,100)
	if place.mood>0: return
	tell(s,"%s kündigt den Vertrag in %s"%[PARTNERS[place.partner][0],PLACES[p][0]])
	s.net.brand=maxi(0,s.net.brand-5)
	clear(s,p)

static func clear(s,p):
	s.net.places[p]=empty()
	if p==0: s.branch=0

# The name is worth what the shops make of it. Bad ones weigh double.
static func brand(s):
	var sum=0.
	var weight=0.
	for place in s.net.places:
		if !place.kind: continue
		var w=2. if place.rep<40 else 1.
		sum+=w*place.rep
		weight+=w
	if weight==0.: return
	var stars=20.*s.stars_total/s.ratings if s.ratings>4 else 60.
	s.net.brand=clampi(roundi(lerpf(s.net.brand,(sum+2.*stars)/(weight+2.),.25)),0,100)

# Points for the main café, shown under Reichweite.
static func brand_points(s):
	if !s.has("net") or count(s,1)+count(s,2)==0: return 0
	return clampi(roundi((s.net.brand-50)/5.),-8,8)

static func rival_points(s):
	var r=s.get("rival",{})
	if r.is_empty() or r.on<=0: return 0
	var pull=2.+(r.quality-house(s))/5.+(s.pricing-r.price)*4+(4 if r.ad>0 else 0)-(6 if r.tasting>0 else 0)
	return -clampi(roundi(pull),-5,12)

# The rival opens at level 12 and answers prices and quality every few days.
static func rival_day(s):
	var r=s.rival
	if r.on<0: return
	if !r.on:
		if Progress.rank(s)>=RIVAL_LEVEL:
			r.on=s.day
			tell(s,"%s eröffnet gegenüber vom Kiez"%RIVAL)
		return
	r.ad=maxi(0,r.ad-1)
	r.tasting=maxi(0,r.tasting-1)
	if (s.day-r.on)%4: return
	var mine=house(s)
	if s.pricing==2 and r.price>0:
		r.price-=1
		tell(s,"%s unterbietet deine Preise"%RIVAL)
	elif s.pricing==0 and r.price>0:
		r.price=0
		r.quality=maxi(35,r.quality-6)
		tell(s,"%s zieht im Preiskampf mit und spart am Kaffee"%RIVAL)
	elif s.pricing==1 and r.price==0:
		r.price=1
		tell(s,"%s hebt die Preise wieder an"%RIVAL)
	elif mine>r.quality+4 and r.quality<82:
		r.quality+=5
		tell(s,"%s kauft bessere Bohnen"%RIVAL)
	else:
		r.ad=3
		tell(s,"%s wirbt drei Tage lang"%RIVAL)

# Empty when this place can be taken by a branch or a partner.
static func refusal(s,p,partner=false):
	var data=PLACES[p]
	if s.net.places[p].kind: return "Bereits eröffnet"
	if s.minute>=1200.: return "Nächster Tag"
	if partner:
		if !(s.network&32): return "Franchise-Lizenz fehlt"
		if !s.net.places.any(func(place): return place.kind==1 and place.rep>=PROOF): return "Eigene Filiale mit Ruf %d nötig"%PROOF
		return ""
	if Progress.rank(s)<data[1]: return "Ab Stufe %d"%data[1]
	if !s.get("van",false): return "Lieferwagen fehlt"
	if count(s,1)>=most(s): return "Filialbüro fehlt" if most(s)==0 else "Café-Zentrale fehlt"
	if stars(s)<STARS: return "Dein Café braucht %d Sterne"%int(STARS)
	if s.money<data[2]: return "%d € fehlen"%(data[2]-s.money)
	return ""

static func upgrade_cost(s,p):
	var size=s.net.places[p].size
	return roundi(PLACES[p][2]*SIZE_COST[size]/50.)*50 if size<3 else 0

static func entry(p): return 800+roundi(PLACES[p][2]*.04/50.)*50

static func action(g,s,i,actor=1):
	if actor!=1: return "Nur die Caféleitung"
	if s.minute>=1200.: return "Erst den neuen Tag starten"
	var code=i-ORDER
	if code>=250: return general(g,s,code-250)
	if code>=240: return "Ungültige Auswahl"
	var p=int(code/20)%PLACES.size()
	var k=code%20
	var place=s.net.places[p]
	if code>=120: return franchise(g,s,p,k)
	if k==0:
		var why=refusal(s,p)
		if why: return why
		g.biz.charge(s,PLACES[p][2])
		s.net.places[p]=open_place(s,1)
		s.net.places[p].ready=s.day+WORKS
		if p==0: s.branch=1
		return "Umbau in %s · Eröffnung in %d Tagen"%[PLACES[p][0],WORKS]
	if place.kind!=1: return "Filiale fehlt"
	if building(s,p) and k in [1,16]: return "Umbau abwarten"
	if k==1:
		var cost=upgrade_cost(s,p)
		if place.size>=3: return "Voll ausgebaut"
		if s.money<cost: return "%d € fehlen"%(cost-s.money)
		g.biz.charge(s,cost)
		place.size+=1
		if p==0: s.branch=place.size
		return SIZES[place.size-1]
	if k<=4:
		place.price=k-2
		return "Preise · "+PRICES[place.price]
	if k==5 or k==6:
		place.staff=clampi(place.staff+(1 if k==6 else -1),1,STAFF[place.size-1])
		return "Team · %d Personen"%place.staff
	if k>=8 and k<16:
		var lead=k-8
		if Progress.rank(s)<lead_level(lead): return "Ab Stufe %d"%lead_level(lead)
		var other=employed(s,lead)
		if other==p: return ""
		# Two managers swap their shops.
		if other>=0: s.net.places[other].lead=place.lead
		place.lead=lead
		return "%s leitet jetzt %s"%[LEADS[lead][0],PLACES[p][0]]
	if k==16:
		var back=deposit(p)+roundi((PLACES[p][2]-deposit(p))*.3)
		s.money+=back
		clear(s,p)
		return "Filiale verkauft · +%d €"%back
	return "Ungültige Auswahl"

static func franchise(g,s,p,k):
	var place=s.net.places[p]
	if k<PARTNERS.size():
		var why=refusal(s,p,true)
		if why: return why
		if s.net.places.any(func(other): return other.partner==k): return "Führt schon einen Laden"
		var fresh=empty()
		fresh.merge({"kind":2,"size":2,"partner":k,"price":PLACES[p][5],"check":s.day},true)
		s.net.places[p]=fresh
		if p==0: s.branch=2
		s.money+=entry(p)
		s.sales+=entry(p)
		s.card+=entry(p)
		return "%s startet in %s · +%d €"%[PARTNERS[k][0],PLACES[p][0],entry(p)]
	if place.kind!=2: return "Partner fehlt"
	if k>=6 and k<9:
		place.fee=k-6
		return "Gebühr · %d %%"%FEES[place.fee]
	if k>=9 and k<12:
		place.rules=k-9
		return "Vorgaben · "+RULES[place.rules]
	if k==12:
		if place.check==s.day and place.seen>=0: return "Heute schon kontrolliert"
		if s.money<CHECK: return "Guthaben zu niedrig"
		g.biz.charge(s,CHECK)
		place.seen=quality(s,p)
		place.check=s.day
		place.mood=maxi(1,place.mood-3)
		return "%s · Qualität %d · %s"%[PLACES[p][0],place.seen,CARE[PARTNERS[place.partner][2]]]
	if k==13:
		if s.money<QUIT: return "%d € fehlen"%(QUIT-s.money)
		g.biz.charge(s,QUIT)
		clear(s,p)
		return "Vertrag beendet"
	return "Ungültige Auswahl"

static func general(g,s,k):
	var r=s.rival
	if k==0:
		s.net.auto=!s.net.auto
		return "Großhandel liefert, was fehlt" if s.net.auto else "Verkauft wird nur eigene Ware"
	if k==1:
		if r.on<=0: return "Keine Konkurrenz"
		if r.tasting>0: return "Die Verkostung läuft schon"
		if s.money<TASTING: return "Guthaben zu niedrig"
		g.biz.charge(s,TASTING)
		r.tasting=3
		return "Verkostung vor der Tür · drei Tage lang"
	if k==2:
		if r.on<=0: return "Keine Konkurrenz"
		if Progress.rank(s)<TAKEOVER[0]: return "Ab Stufe %d"%TAKEOVER[0]
		if s.money<TAKEOVER[1]: return "%d € fehlen"%(TAKEOVER[1]-s.money)
		g.biz.charge(s,TAKEOVER[1])
		r.on=-1
		tell(s,"%s gehört jetzt dir"%RIVAL)
		return "%s übernommen"%RIVAL
	return "Ungültige Auswahl"
