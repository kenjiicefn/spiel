extends RefCounted
const Workshop=preload("res://spielsystem/werkstatt.gd")
const Progress=preload("res://ausbau/progress.gd")
const Shop=preload("res://spielsystem/sortiment.gd")
const Local=preload("res://spielsystem/nachbarn.gd")
const Net=preload("res://spielsystem/netz.gd")
# Title, unlock, investment, daily upkeep, appeal, prerequisite, preview.
const PROJECTS=[
	["Zwei Stellplätze",6,240,2,4,-1,"Anfahrt mit dem Auto"],
	["Fahrradbügel",8,165,1,3,0,"Vier Plätze für Fahrräder"],
	["Licht & Grün",11,310,2,4,0,"Leuchten und Pflanzkübel"],
	["Zweite Parkzone",15,540,4,5,0,"Zwei weitere Stellplätze"],
	["Bushaltestelle",18,1200,7,9,-1,"Linie 14 im 90-Sekunden-Takt"],
	["Wartehäuschen",21,540,3,5,4,"Glasdach und Leselicht"],
	["Dichterer Takt",25,890,6,6,4,"Ein Bus alle 60 Sekunden"]]
const GROUPS=["Nachbarschaft","Berufstätige","Wochenendgäste"]

const INTERIOR=[["Zweite Thekenkasse",12,680],["Dusch-WCs für Gäste",20,1400],["Hochregale · 450 je Sorte",28,1950],["Hochregale · 650 je Sorte",42,3800],["Hochregale · 900 je Sorte",58,6900]]

static func init(s):
	s.merge({"interior":0,"district":0,"campaign":[],"ad_today":[0,0,0,0],"ad_result":[],"ad_visit":false,"ad_seen":false,"ad_repeats":0,"ad_previous":-1,"ad_last_day":-10,"travel":{},"parking_until":[0.,0.,0.,0.],"coming":{}})

static func owns(s,i):
	return bool(s.get("district",0)&(1<<i))

static func upkeep(s):
	var cost=0
	for i in PROJECTS.size():
		if owns(s,i): cost+=PROJECTS[i][3]
	return cost

# What draws people in, in points. The office shows the same list.
static func factors(s):
	var access=0
	for i in PROJECTS.size():
		if owns(s,i): access+=PROJECTS[i][4]
	var deco=0
	for f in s.furniture:
		if f>=0: deco+=1
	var comfort=0
	var kinds={}
	for f in s.extra:
		if f[1]==null: continue
		if COMFORT.has(f[0]): comfort+=COMFORT[f[0]]
		else: deco+=1
		kinds[f[0]]=true
	# A varied room beats many copies of the same piece.
	deco=mini(11,deco)+mini(3,floori(kinds.size()/3.))
	var dirty=mini(22,s.crumbs.size()*3+s.tables.filter(func(t): return t>=0 and s.time-t>=23.).size()*2)
	return [
		["Anfahrt",access,"Stellplätze, Fahrradbügel und Linie 14"],
		["Einrichtung",deco,"Deko und Vielfalt, höchstens 14"],
		["Terrasse",int(s.terrace)*4,"Plätze an der Straße"],
		["Gästebad",5 if s.get("interior",0)&2 else 0,"Dusch-WCs"],
		["Sauberkeit",-dirty-mini(12,4*s.get("wc_dirty",{}).size()),"Krümel, volle Tische und benutzte WCs"],
		["Sitzkomfort",mini(10,comfort),"Sessel, Sofas und Hocker, höchstens 10"],
		["Marke",Net.brand_points(s),"Ruf deiner Filialen und Partner"],
		["Konkurrenz",Net.rival_points(s),"Preise und Kaffee im Vergleich"],
		["Nachbarn",Local.points(s),"Sträuße, Bücher und Platten der Läden nebenan"],
		["Bekanntheit",known(s),"Ein Punkt je 40 Verkäufe, höchstens 20"]]

static func known(s): return mini(20,int(s.sold/40.))
# More hands behind the counter let more of the interest through the door.
static func most(support): return .12+.09*support

# Upholstered pieces of the furniture range and their points.
const COMFORT={7:2,15:3,16:4,17:1,18:1}

# Points a further piece would bring, shown before buying.
static func gain(s,kind):
	var after=s.duplicate()
	after.extra=s.extra.duplicate()
	after.extra.append([kind,Vector2.ZERO,0])
	return appeal(after)-appeal(s)

static func gain_text(s,kind):
	var points=gain(s,kind)
	return "+%d %s"%[points,"Sitzkomfort" if COMFORT.has(kind) else "Einrichtung"] if points else "Wirkung bereits voll"

static func appeal(s):
	var points=0
	for entry in factors(s): points+=entry[1]
	return points

# Occupied tables, waiting guests and staff behind the tills.
static func load_of(s):
	var busy=0
	for t in s.tables:
		if t>=0: busy+=1
	# Multiple human players at the same table use one service slot.
	var human_tables={}
	for key in s.get("sitting",{}).values():
		if key.begins_with("table") or key.begins_with("other"):
			var j=int(key.substr(5))
			if j>=0 and j<s.tables.size() and s.tables[j]<0: human_tables[j]=true
	busy+=human_tables.size()
	var support=int(s.crew[1]==1 and s.duty[1])+int(s.crew[2]==1 and s.duty[2])
	for unit in s.extra:
		if unit[0]==14 and unit[1]!=null: support+=1
	if s.get("interior",0)&1: support+=1
	var queue=int(s.get("parallel_item",-1)>=0)+s.get("kiosk_tail",[]).size()
	return [busy,Workshop.capacity(s),support,queue]

# The one thing that holds back more guests right now.
static func bottleneck(s):
	if !s.open: return ["Laden geschlossen","Öffne unter Heute, damit Gäste kommen."]
	var now=load_of(s)
	if now[0]>=now[1]: return ["Alle Plätze belegt","Räume Tische ab oder stelle weitere auf."]
	if now[0]>=now[1]-1: return ["Nur noch ein Platz frei","Weitere Tische bringen mehr Laufkundschaft."]
	if now[3]>now[2]: return ["Schlange zu lang","Mehr Personal, Terminals oder die zweite Kasse helfen."]
	if s.minute>=1170.: return ["Kurz vor Ladenschluss","Ab 19:30 Uhr kommen weniger Gäste."]
	if appeal(s)*.009>most(now[2]): return ["Kasse und Personal","Es kämen mehr Gäste, als ihr bedienen könnt."]
	return ["Kein Engpass","Jede neue Attraktion bringt direkt mehr Gäste."]

static func demand(s):
	var now=load_of(s)
	var busy=now[0]
	var capacity=now[1]
	var support=now[2]
	var queue=now[3]
	var load=maxi(0,queue-support)
	var interest=appeal(s)*.009
	if !s.get("campaign",[]).is_empty() and s.ad_today[2]>0:
		interest+=(.09 if s.campaign[3]==90 else .045)/(1.+.4*s.ad_repeats)
	var boost=minf(most(support),interest)-.085*load
	# Wind down gradually over the last half hour before 20:00.
	boost-=.25*clampf((s.minute-1170.)/30.,0.,1.)
	if busy>=capacity: return 1.35
	if busy>=capacity-1: boost=minf(0.,boost)
	return clampf(1.-boost,.42,1.3)

static func action(g,s,i,actor):
	if actor!=1: return "Nur die Caféleitung"
	if s.minute>=1200: return "Erst den neuen Tag starten"
	if i>=477 and i<482:
		var k=i-477
		var project=INTERIOR[k]
		if s.interior&(1<<k): return "Bereits eingerichtet"
		if Progress.rank(s)<project[1] or s.money<project[2]: return "Stufe oder Guthaben fehlt"
		if k>=2 and !(s.winter.fit&16): return "Erst Lagerhalle kaufen"
		if k>=3 and !(s.interior&(1<<(k-1))): return "Erst vorherige Regalstufe kaufen"
		g.biz.charge(s,project[2])
		s.interior|=1<<k
		return project[0]+" eingerichtet"
	if i>=470 and i<470+PROJECTS.size():
		var j=i-470
		var p=PROJECTS[j]
		if owns(s,j): return "Bereits gebaut"
		if Progress.rank(s)<p[1] or s.money<p[2]: return "Stufe oder Guthaben fehlt"
		if p[5]>=0 and !owns(s,p[5]): return "Zuerst "+PROJECTS[p[5]][0]
		g.biz.charge(s,p[2])
		s.district|=1<<j
		return p[0]+" eröffnet"
	if i<500 or i>=860: return "Ungültiger Auftrag"
	if !s.campaign.is_empty() or s.ad_today[2]>0: return "Heute läuft schon eine Aktion"
	if Progress.rank(s)<8: return "Ab Level 8"
	var code=i-500
	var item=code%20
	if item not in Shop.available(s): return "Produkt nicht freigeschaltet"
	var group=int(code/20)%3
	var days=1+int(code/60)%3
	var budget=30 if code<180 else 90
	if s.money<budget: return "Nicht genug Geld für den ersten Tag"
	s.ad_repeats=mini(4,s.ad_repeats+1) if s.ad_previous==item and s.day-s.ad_last_day<=2 else 0
	s.ad_previous=item
	s.campaign=[item,group,days,budget]
	return activate(g,s)

static func activate(g,s):
	if s.campaign.is_empty(): return ""
	var price=s.campaign[3]
	if s.money<price:
		s.campaign=[]
		return "Aktion beendet · Tagesbudget fehlt"
	g.biz.charge(s,price)
	s.ad_today[2]=price
	s.ad_last_day=s.day
	return "Kampagne läuft · %d € Tagesbudget"%price

static func schedule(s):
	s.ad_visit=false
	s.ad_seen=false
	if !s.open or s.campaign.is_empty() or !s.ad_today[2]: return
	var group=s.campaign[1]
	var peak=group==0 or (group==1 and s.minute<690) or (group==2 and s.day%7 in [0,6])
	var chance=(.49 if s.campaign[3]==90 else .26)* (1. if peak else .61)/(1.+.4*s.ad_repeats)
	if s.get("parallel_item",-1)<0 and randf()<chance and demand(s)<=1. and s.campaign[0] in Shop.available(s):
		s.requested=s.campaign[0]
		s.arrive=s.time+maxf(5.,(s.arrive-s.time)*.55)
		s.ad_visit=true

static func seen(s):
	if s.ad_visit and !s.ad_seen:
		s.ad_seen=true
		s.ad_today[0]+=1

static func close(s):
	var price=upkeep(s)
	s.expenses+=price
	s.money-=price
	s.ad_result=s.ad_today.duplicate()
	s.ad_result.append(price)
	s.ad_today=[0,0,0,0]
	s.ad_visit=false
	if !s.campaign.is_empty():
		s.campaign[2]-=1
		if s.campaign[2]<=0: s.campaign=[]
		else: s.ad_repeats=mini(4,s.ad_repeats+1)

# Walks from out of sight to a waiting spot beside the entrance: from the side
# street in the east, or along the pavement from below the railway. The lanes stay
# clear of trees, bins and the bus shelter.
const WALK=1.55
const LINES=[
	[Vector2(17.2,-9),Vector2(17.2,8.9),Vector2(16.4,9.65),Vector2(2.7,9.65),Vector2(1.65,8.35)],
	[Vector2(-70,8.35),Vector2(-2.2,8.35)],
	[Vector2(-70,8.35),Vector2(-9.3,8.35),Vector2(-8.5,9.05)],
	[Vector2(17.2,-9),Vector2(17.2,8.9),Vector2(16.4,9.65),Vector2(13.7,9.65),Vector2(13,9.05)],
	[Vector2(-24,4.1),Vector2(-24,8.35),Vector2(-2.2,8.35)],
	[Vector2(-36,4.1),Vector2(-36,8.35),Vector2(-9.3,8.35),Vector2(-8.5,9.05)]]
# These guests browse the book shop or the studio before and after their coffee.
const SHOPS={2:5,5:4,8:4,11:5}
# They leave the shop when somebody from the end of the street would pass it.
static func browse(line): return (length(LINES[line-3])-length(LINES[line]))/WALK if line>3 else 0.

static func length(line):
	var total=0.
	for i in range(1,line.size()): total+=line[i-1].distance_to(line[i])
	return total

# True for guests who share a round at the terminals and never get a call of their own.
static func shares(s,serial):
	var capacity=mini(4,2*load("res://spielsystem/lounge.gd").stations(s).size())
	return capacity>0 and serial%(capacity*2)>0 and serial%(capacity*2)<capacity

static func rides(s,serial):
	if shares(s,serial): return false
	return (owns(s,0) and serial%3==1) or (owns(s,4) and serial%6==2)

# The same twelve people come back. Let them leave the street first.
static func away(s,key):
	var visit=s.visits[key]
	if visit.is_empty(): return s.time
	var loft=visit.size()>3 and visit[3][0].x>90
	return maxf(s.time,visit[0]+(73. if loft else (50. if visit[1]>=0 else 26.)))

# Still on the way home to the west: such a guest turns round there and must
# not come back from the opposite side.
static func leaving(s,key):
	return !s.visits[key].is_empty() and away(s,key)+28.>s.time

static func lane(s,key,wish):
	var line=[1,1,2,2][wish] if leaving(s,key) else wish
	return line+3 if line in [1,2] and SHOPS.get(key,-1)==line+3 else line

# Still on the way back to the bus, or waiting for the next one.
static func at_stop(s,key):
	var trip=s.get("travel",{}).get(key,[])
	var visit=s.visits[key]
	if trip.is_empty() or visit.is_empty() or trip[0].y<=10. or trip[1]>visit[0]: return false
	return s.time<away(s,key)+12.+(60. if owns(s,6) else 90.)

# A car waits for its guest, however long the queue or the stay takes.
static func hold(s):
	var latest={}
	for key in s.get("travel",{}):
		var trip=s.travel[key]
		if trip[2]>=0 and (!latest.has(trip[2]) or s.travel[latest[trip[2]]][1]<trip[1]): latest[trip[2]]=key
	for bay in latest:
		var key=latest[bay]
		var trip=s.travel[key]
		var visit=s.visits[key]
		var stays=key==int(s.sold+s.lost)%12 or expected(s,key)
		if !visit.is_empty() and visit[0]>=trip[1]:
			var loft=visit.size()>3 and visit[3][0].x>90
			stays=s.time<visit[0]+(52. if loft else (29. if visit[1]>=0 else 6.))+(absf(trip[0].x+2.2)+2.)/1.35+4.2
		if stays and s.parking_until[bay]>s.time: s.parking_until[bay]=maxf(s.parking_until[bay],s.time+6.)

# Came by bus or car for a visit that is still ahead.
static func expected(s,key):
	var trip=s.get("travel",{}).get(key,[])
	return trip.size()==3 and posmod(key-int(s.sold+s.lost),12)<=AHEAD and trip[1]>s.time-240. and (s.visits[key].is_empty() or trip[1]>s.visits[key][0])

# When somebody has left the street after the last visit, back in the bus or
# car, in a shop or at the end of the road.
static func gone(s,key):
	var visit=s.visits[key]
	if visit.is_empty(): return 0.
	var trip=s.get("travel",{}).get(key,[])
	if trip.size()==3 and trip[1]<=visit[0]:
		var kerb=away(s,key)+(absf(trip[0].x+2.2)+2.)/1.35
		# The car has to be out of sight before its owner comes again.
		return maxf(kerb+5.,s.parking_until[trip[2]]+16.) if trip[2]>=0 else kerb+12.+(60. if owns(s,6) else 90.)
	return away(s,key)+50.

static func rode(s,key):
	var trip=s.get("travel",{}).get(key,[])
	return trip.size()==3 and !s.visits[key].is_empty() and trip[1]<=s.visits[key][0]

# Sets out on foot. Who left by car or bus last time gets home first, the old
# trip is kept that long.
static func walk_in(s,key,start,line):
	s.coming[key]=[start,line]
	if !rode(s,key): return
	s.coming[key]=[maxf(start,gone(s,key)),line,s.travel[key]]
	s.travel.erase(key)

# A seat in the next bus or a free bay, early enough for a turn at this time.
# Returns the trip, or null while it is too soon to decide.
static func seat(s,key,k,due):
	var t=s.time
	if gone(s,key)>t: return []
	if owns(s,4):
		var period=60. if owns(s,6) else 90.
		var stop=floorf((t-11.35)/period+1.)*period+11.35
		if stop>t+.6 and stop<=due+2. and !s.travel.values().any(func(trip): return absf(trip[1]-stop)<.1): return [Vector2(8.4,10.22),stop,-1]
	if owns(s,0):
		for i in (4 if owns(s,3) else 2):
			if s.parking_until[i]>t: continue
			if k>2: return null
			s.parking_until[i]=t+71.
			return [Vector2([-3.1,3.1,-13.6,-19.][i],9.88),t+7.,i]
	return []

# The next guests set out early, so nobody has to appear at the door. Six, or
# the long way to the door would limit every café to forty guests a day.
const AHEAD=6
static func prepare(s):
	var serial=int(s.sold+s.lost)
	if !s.has("coming"): s.coming={}
	for key in s.coming.keys():
		if posmod(key-serial,12)>AHEAD: s.coming.erase(key)
	for k in range(1,AHEAD+1):
		var key=(serial+k)%12
		if s.coming.has(key) or expected(s,key) or at_stop(s,key): continue
		# First the way home with the car or the bus, decided late if it drags on.
		if rode(s,key) and gone(s,key)>s.time and (k>2 or s.time<gone(s,key)-20.): continue
		# Near their turn they should stand at the door already.
		var due=s.arrive+5.*maxi(0,k-3)
		if rides(s,serial+k):
			var trip=seat(s,key,k,due)
			if trip==null: continue
			if !trip.is_empty():
				s.travel[key]=trip
				continue
		# Two guests from the same direction keep some distance.
		var line=lane(s,key,key%4)
		var start=away(s,key)+1.7*int(key%4 in [2,3])+browse(line)
		# The waiting spots beside the door are for the next four.
		if k>3: start=maxf(start,due-length(LINES[line])/WALK-4.)
		walk_in(s,key,start,line)
		s.travel.erase(key)

# Reserve the physical bay while the visitor is inside. Indices are the same
# twelve rotating guest IDs used by the checkout, including lost visits.
static func route(s):
	var serial=int(s.sold+s.lost)
	var key=serial%12
	var t=s.time
	if !s.has("coming"): s.coming={}
	var period=60. if owns(s,6) else 90.
	var phase=fposmod(t,period)
	var trip=s.travel[key] if expected(s,key) else []
	if trip.is_empty() and !s.coming.has(key):
		if owns(s,4) and phase<11. and phase>=3.:
			trip=[Vector2(8.4,10.22),t+11.35-phase,-1]
		elif owns(s,0) and serial%3==1:
			for i in (4 if owns(s,3) else 2):
				if s.parking_until[i]>t: continue
				trip=[Vector2([-3.1,3.1,-13.6,-19.][i],9.88),t+7.,i]
				s.parking_until[i]=t+71.
				break
	if trip.is_empty():
		if !s.coming.has(key):
			# No bus and no free bay. Walk in from the nearer side street.
			var taken=s.coming.values().any(func(c): return c[1]==0)
			var line=lane(s,key,3 if taken else 0)
			walk_in(s,key,away(s,key)+browse(line),line)
		var line=LINES[s.coming[key][1]]
		trip=[line.back(),s.coming[key][0]+length(line)/WALK,-1,s.coming[key][1]]
	s.travel[key]=trip
	s.arrive=maxf(s.arrive,maxf(t,trip[1])+5.+(2.6 if trip[2]>=0 or trip[0].y>10. else 0.)+trip[0].distance_to(Vector2(0,6.65))/1.6)
	prepare(s)

static func leave(s):
	var trip=s.get("travel",{}).get((s.sold+s.lost)%12,[])
	if !trip.is_empty() and trip[2]>=0:
		s.parking_until[trip[2]]=s.time+42.+absf(trip[0].x)/1.4
