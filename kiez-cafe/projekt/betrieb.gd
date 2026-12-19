extends RefCounted

const Progress = preload("res://progress.gd")
const ING = ["Bohnen", "Milch", "Teig", "Käse"]
const RECIPE = [[0], [0, 1], [2], [2, 3]]
const PACKS = [
	["Wochenkorb", 18, [12, 6, 8, 4]], 
	["Hausröstung", 9, [16, 0, 0, 0]], 
	["Frische Milch", 6, [0, 12, 0, 0]], 
	["Backstube", 9, [0, 0, 14, 6]], 
	["Große Lieferung", 39, [30, 18, 24, 12]]]
const TEAM = [
	["Mika", "Einkauf", 3, 32, "Bestellt bei knappem Vorrat und räumt Pakete ein. 2 € je Lieferung."], 
	["Noa", "Barista", 7, 65, "Bereitet die aktuelle Bestellung zu. 1 € pro Zubereitung."], 
	["Sam", "Service", 12, 99, "Kassiert fertige Bestellungen. 1 € pro Verkauf."]]
const EXPAND = [
	[7, "Kontaktgrill", "Toast für 8 € freischalten", 35, "oven"], 
	[8, "Profigeräte", "Zubereitungszeiten halbieren", 50, "fast"], 
	[6, "Nebenraum", "66 m² mehr Platz · +2 € pro Gast", 85, "level"], 
	[9, "Doppelportion", "Zwei Produkte je Rezept", 95, "bulk"], 
	[10, "Premiumkarte", "Neue Preise · +2 € pro Gast", 70, "tips"], 
	[13, "Sommerterrasse", "Drei Außentische · +3 € pro Gast", 110, "terrace"]]
const ROUTE = [Vector3(4.94, 0, -3.18), Vector3(4.55, 0, - 0.17), Vector3(2.1, 0, 0.68), Vector3(1.0, 0, 4.1), Vector3(0.32, 0, 5.55), Vector3(0.22, 0, 6.8), Vector3(-1.16, 0, 6.82)]
const TRIP = 7.0
var game
func _init(parent):
	game = weakref(parent)
func defaults():
	return {"skills": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "xp_credit": 0, "selects": [0, 0, 0, 0], "precision": [false, false, false, false], "lengths": [0.0, 0.0, 0.0, 0.0], "attempt": [false, false, false, false], "quality": 0, "carrier": 0, "courier_until": -100.0, "brand": "Kiez / Kaffee", "theme": 0, "evening": false, "strings": false, "tables": [-1.0, -1.0, -1.0, -1.0, -1.0, -1.0, -1.0, -1.0, -1.0, -1.0, -1.0], "visits": [[], [], [], [], [], [], [], [], [], [], [], []], "cleared": 0, "pantry": [9, 5, 6, 3], "crew": [0, 0, 0], "shipment": -1, "arrival": 0.0, "pickup": -1.0, "delivery_count": 0, "payroll": 0, "expenses": 0, "sales": 0, "bonus": 0, "shift": 1, "daily": 0, "report": [], "next_brew": 0.0, "next_sale": 0.0, "manual": 0, "staff_tasks": [0, 0, 0], "waiting": 0.0, "rush": 0, "pricing": 1}
func missing(s, i):
	for j in RECIPE[i]:
		if s.pantry[j] <= 0: return j
	return -1
func add_stock(s, units):
	for j in 4: s.pantry[j] += units[j]
func charge(s, amount):
	s.money -= amount
	s.expenses += amount
func wage(s, i, cost):
	s.money -= cost
	s.payroll += cost
	s.staff_tasks[i] += 1
func request(s, index):
	if s.shipment != -1: return "Eine Lieferung ist schon unterwegs oder liegt bereit."
	var pack = PACKS[index]
	if s.money < pack[1]: return "Nicht genug Geld für diese Bestellung"
	charge(s, pack[1])
	s.shipment = index
	var seconds = 6 if s.skills[7] else 12
	s.arrival = s.time + seconds
	s.courier_until = s.arrival + 9.0
	return pack[0] + " bestellt   ·   Ankunft in %d s" % seconds
func receive(s):
	if s.shipment < 0 or s.time < s.arrival: return "Noch keine Lieferung vor der Tür"
	var pack = PACKS[s.shipment]
	add_stock(s, pack[2])
	for j in 4:
		if pack[2][j]: s.pantry[j] += s.skills[14]
	s.carrier = 0
	s.shipment = -1
	s.delivery_count += 1
	return pack[0] + " eingeräumt"
func hire(s, k):
	var member = TEAM[k]
	if s.crew[k] > 0:
		if k == 0 and s.pickup >= 0: return "Mika ist noch unterwegs"
		s.crew[k] = 3 - s.crew[k]
		return member[0] + (" arbeitet wieder" if s.crew[k] == 1 else " macht Pause")
	if !s.skills[k]: return "Zuerst auf der Tafel freischalten"
	if s.money < member[3]: return "Nicht genug Geld für die Einstellung"
	charge(s, member[3])
	s.crew[k] = 1
	return member[0] + " gehört jetzt zum Team"
func brew(s, i):
	if i == 3 and !s.oven: return "Kontaktgrill fehlt"
	if s.jobs[i] > 0:
		if i >= 2 or s.attempt[i]: return "Wird bereits zubereitet"
		s.attempt[i] = true
		var point = 1.0 - s.jobs[i] / maxf(0.01, s.lengths[i])
		if point >= 0.5 and point <= 0.82:
			s.precision[i] = true
			return "Perfekte Extraktion   ·   +2 € beim Verkauf"
		return "Standardextraktion   ·   Die Maschine läuft weiter"
	var j = missing(s, i)
	if j >= 0: return ING[j] + " fehlt   ·   Einkauf im Cafébüro"
	for ing in RECIPE[i]: s.pantry[ing] -= 1
	s.jobs[i] = (2.0 if i < 2 else 4.0) * (0.5 if s.fast else 1.0)
	s.jobs[i] *= 1.0 - 0.03 * s.skills[13]
	s.lengths[i] = s.jobs[i]
	s.precision[i] = false
	s.attempt[i] = false
	return game.get_ref().FOOD[i] + " in Arbeit"
func income(s, w):
	return game.get_ref().PRICE[w] + (2 if s.tips else 0) + (2 if s.level else 0) + (3 if s.terrace else 0) + [0, 1, 3][s.pricing]
func interval(s):
	return [2.4, 4.0, 7.0][s.pricing]
func sell(s, auto):
	var g = game.get_ref()
	if !s.open or s.time - s.last < interval(s): return "Der nächste Gast kommt gleich"
	var w = g.wanted()
	var items = g.basket()
	if !s.stock[w]: return g.FOOD[w] + " fehlt"
	var amount = g.offer()
	for item in items:
		s.stock[item] -= 1
		if s.selects[item] > 0:
			s.selects[item] -= 1
			s.quality += 1
			amount += 2
	s.sold += 1
	g.guests.record(s, w)
	s.daily += 1
	s.last = s.time
	if !auto:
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
	g.sound.play("sale", 0.54)
	if s.daily == 10:
		var reward = 10 + 2 * s.skills[12] + min(s.shift, 10) + s.manual * 2
		s.money += reward
		s.bonus += reward
		s.report = [s.shift, s.sales, s.expenses, s.payroll, reward, s.manual]
		s.daily = 0
		s.shift += 1
		s.manual = 0
		s.sales = 0
		s.expenses = 0
		s.payroll = 0
		g.save()
		return "Schicht geschafft!   +%d € Bonus" % reward
	return "Serviert   +%d €" % amount
func action(s, i, actor = 1):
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
	if i < 4: return brew(s, i)
	if i == 4: return sell(s, false)
	if i == 5: return request(s, 0)
	if i == 11:
		s.open = !s.open
		return "Geöffnet" if s.open else "Bestellannahme pausiert"
	if i == 12 or i in [14, 15, 16]: return game.get_ref().trade(i)
	if i == 17:
		if s.pickup >= 0: return "Mika übernimmt die Lieferung"
		if s.carrier or s.shipment < 0 or s.time < s.arrival: return "Keine Lieferung bereit"
		s.carrier = actor
		return "Paket aufgenommen   ·   Bring es zum Lagerregal"
	if i in [18, 19, 20]: return hire(s, i - 18)
	if i >= 21 and i <= 25: return request(s, i - 21)
	if i == 26:
		if s.money >= 6 or s.shipment >= 0 or missing(s, game.get_ref().wanted()) < 0: return "Starthilfe aktuell nicht nötig"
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
func advance(s, dt):
	var g = game.get_ref()
	var w = g.wanted()
	if s.open and s.time - s.last >= interval(s): s.waiting += dt
	if s.crew[0] == 1 and !s.carrier:
		if s.pickup >= 0:
			if s.time - s.pickup >= TRIP * 2:
				var result = receive(s)
				s.staff_tasks[0] += 1
				s.pickup = -1.0
				g.message("Mika   ·   " + result)
		elif s.shipment >= 0 and s.time >= s.arrival and s.money >= 2:
			s.pickup = s.time
			s.money -= 2
			s.payroll += 2
		elif s.shipment < 0 and s.open and s.money >= 20 and (s.pantry[0] <= 2 or s.pantry[1] <= 1 or s.pantry[2] <= 2 or (s.oven and s.pantry[3] <= 1)):
			g.message("Mika   ·   " + request(s, 0))
	if !s.open: return
	var pending = g.needs()
	if s.crew[1] == 1 and s.time >= s.next_brew and pending >= 0 and missing(s, pending) < 0 and s.money >= 1:
		brew(s, pending)
		wage(s, 1, 1)
		s.next_brew = s.time + 3.0
	if s.crew[2] == 1 and s.stock[w] and s.time - s.last >= interval(s) + 1.5 and s.time >= s.next_sale:
		s.next_sale = s.time + 5.0
		var result = sell(s, true)
		if !s.daily: g.message(result)
func path_at(t):
	var f = clampf(t / TRIP, 0.0, 1.0) * (ROUTE.size() - 1)
	var j = mini(int(f), ROUTE.size() - 2)
	return ROUTE[j].lerp(ROUTE[j + 1], f - j)
