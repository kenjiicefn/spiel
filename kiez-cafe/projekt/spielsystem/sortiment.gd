extends RefCounted

# Item name, required sales, licence cost, ingredients shown on the oven.
const COSTS=[12,19,38,7,8,8,11]
const BUNDLES=[[0,6,6,0],[6,6,8,2],[9,12,16,6],[8,0,0,0],[0,6,0,0],[0,0,10,0],[0,0,0,8]]
const TREATS=[
	["Donut",4,60,"Teig + Milch"],
	["Muffin",18,170,"Teig + Bohnen"],
	["Beerentorte",45,360,"Teig + Milch + Käse"],
	["Mokka-Tarte",90,680,"Teig + Milch + Bohnen"]]
const DECOR=[["Messingleuchte",28],["Olivenbaum",42],["Vinylregal",68],["Blumensäule",88],["Standuhr",135],["Mini-Brunnen",245]]
const SITES=["Fenster links","Fenster rechts","Westwand","Ostseite","Neben der Bar","Lesenische"]
const POINTS=[Vector2(-1.92,5.55),Vector2(1.92,5.55),Vector2(-5.43,2.88),Vector2(5.43,2.88),Vector2(-5.49,-1.47),Vector2(5.44,.43)]

static func migrate(s):
	for key in ["stock","jobs","selects","lengths","precision","attempt"]:
		while s[key].size()<8: s[key].append(false if key in ["precision","attempt"] else 0)

static func available(s):
	var ids=[0,1,2]
	if s.oven: ids.append(3)
	for j in 4:
		if s.licences[j]: ids.append(4+j)
	for k in 6:
		if s.machines[k]: ids.append_array([8+2*k,9+2*k])
	return ids

static func action(b,s,i,actor):
	if i>=84 and i<88: return b.brew(s,i-80)
	if i>=88 and i<88+BUNDLES.size():
		if !b.fits(s,BUNDLES[i-88]): return "Zu wenig Lagerplatz"
		var price=COSTS[i-88]
		if s.money<price: return "Zu wenig Guthaben"
		b.charge(s,price)
		b.add_stock(s,BUNDLES[i-88])
		return "Markteinkauf im Lager"
	if actor!=1: return "Der Host richtet das Café ein"
	if i>=80 and i<84:
		var j=i-80
		var t=TREATS[j]
		if s.licences[j] or s.sold<t[1] or s.money<t[2]: return "Lizenz noch nicht verfügbar"
		b.charge(s,t[2])
		s.licences[j]=true
		return t[0]+" auf der Karte"
	if i>=100 and i<106:
		var j=i-100
		if s.shipment!=-1: return "Erst das aktuelle Paket einräumen"
		if s.furniture[j]!=-2 or s.money<DECOR[j][1]: return "Bestellung nicht möglich"
		b.charge(s,DECOR[j][1])
		s.furnishing=j
		s.shipment=0
		s.cargo=[0,0,0,0]
		s.package_name=DECOR[j][0]
		s.arrival=s.time+(6 if s.skills[7] else 12)
		s.courier_until=s.arrival+9.
		return s.package_name+" bestellt"
	if i>=152 and i<158:
		var j=i-152
		if s.furniture[j]<0: return "Erst platzieren"
		s.turns[j]=(s.turns[j]+1)%4
		return "Um 90° gedreht"
	if i>=110 and i<152:
		var j=floori((i-110)/7.)
		var site=(i-110)%7-1
		if s.furniture[j]==-2: return "Noch nicht geliefert"
		if site>=0:
			var error=placement_error(b.game.get_ref(),j,POINTS[site])
			if error!="": return error
		s.furniture[j]=site
		return "Eingelagert" if site<0 else SITES[site]
	return "Unbekannte Aktion"

static func point(s,j):
	var loc=s.furniture[j]
	return s.free_pos[j] if loc==6 else POINTS[loc]

static func placement_error(game,j,p):
	var s=game.state
	if game.pos.distance_to(p)<.62: return "Bitte einen Schritt zur Seite"
	for pose in game.poses.values():
		if pose[0].distance_to(p)<.62: return "Jemand steht im Weg"
	for i in 6:
		if i!=j and s.furniture[i]>=0 and point(s,i).distance_to(p)<.82: return "Platz belegt"
	for chair in game.guests.TABLES.slice(0,8 if s.level else 4):
		var index=game.guests.TABLES.find(chair)
		var side=absf(sin(game.guests.angles[index]))>.5
		if abs(p.x-chair.x)<(1.47 if side else .96) and abs(p.y-chair.y)<(.96 if side else 1.47): return "Tisch und Stühle brauchen Platz"
	return ""

static func check(game,j,p):
	var s=game.state
	if !game.host or (j<6 and s.furniture[j]<-1): return "Nur gelieferte Möbel können aufgestellt werden"
	if p.x< -5.5 or p.x>(11.5 if s.level else 5.5) or p.y<.75 or p.y>5.5: return "Außerhalb des Gastraums"
	if abs(p.x)<1.45 or (p.x>5.45 and p.y<1.): return "Durchgang freihalten"
	for pot in game.city.pots:
		if !pot.visible: continue
		var plant=Vector2(pot.position.x,pot.position.z)
		if p.distance_to(plant)<.77: return "Pflanze im Weg"
	return placement_error(game,j,p)
