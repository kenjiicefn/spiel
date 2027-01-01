extends RefCounted

const PATHS = ["Personal", "Küche", "Einkauf", "Gastraum"]
const NODES = [
	["Mika", "Einkauf einstellen · 90 €", 18], 
	["Noa", "Barista einstellen · 190 €", 19], 
	["Sam", "Service einstellen · 290 €", 20], 
	["Kontaktgrill", "Toast anbieten · 45 €", 7], 
	["Profigeräte", "Doppeltes Tempo · 140 €", 8], 
	["Doppelportion", "Speisen doppelt · 320 €", 9],
	["Großhandel", "Große Lieferung · 39 €", 25], 
	["Expresskurier", "Lieferzeit 6 statt 12 s", -1], 
	["Marktvertrag", "2 € Rabatt pro Markteinkauf", -1], 
	["Nebenraum", "66 m² mehr Platz · 480 €", 6], 
	["Sommerterrasse", "Drei Außentische · 780 €", 13], 
	["Premiumkarte", "Je Produkt +1 € · 260 €", 10]]
const MASTER = [
	["Teamgeist", "+2 € Schichtbonus je Rang", 8], 
	["Feinschliff", "3 % schneller je Rang", 8], 
	["Zugabe", "+1 je bestellter Zutat pro Rang", 7], 
	["Gastlichkeit", "+1 € je Tisch und Rang", 8]]
static func threshold(rank):
	# Every step costs twenty experience more than the last, so the first levels
	# come quickly and the last ones take as long as the money for them.
	return (rank - 1) * (30 + 10 * (rank - 2))
# Saves from the time when a step cost only ten more keep the level they had.
static func keep_level(s):
	var n = 1
	var total = earned(s) + s.xp_credit
	while n < 100 and total >= n * (30 + 5 * (n - 1)): n += 1
	s.xp_credit += maxi(0, threshold(n) - total)
static func earned(s):
	return 10 * s.sold + 20 * (s.shift - 1) + 5 * s.cleared + 25 * s.runs
static func xp(s):
	return mini(threshold(100), earned(s) + s.xp_credit)
static func rank(s):
	var n = 1
	var total = xp(s)
	while n < 100 and total >= threshold(n + 1): n += 1
	return n
static func points(s):
	var count = rank(s) - 1
	for value in s.skills: count -= value
	return count-s.permits.count(true)-s.get("mastery",0)-training_total(s)
static func status(s):
	var n = rank(s)
	return "Level 100   ·   Maximum" if n == 100 else "Level %d   ·   %d / %d XP" % [n, xp(s) - threshold(n), threshold(n + 1) - threshold(n)]
static func fraction(s):
	var n = rank(s)
	return 1.0 if n == 100 else float(xp(s) - threshold(n)) / (threshold(n + 1) - threshold(n))
static func node(action):
	for j in NODES.size():
		if NODES[j][2] == action: return j
	return -1
static func ready(s, index):
	if index < 12: return !s.skills[index]
	var col = index - 12
	for j in 3:
		if !s.skills[col * 3 + j]: return false
	return s.skills[index] < MASTER[col][2]
static func unlock(s, index):
	if index < 0 or index >= 16 or !ready(s, index): return "Nicht verfügbar"
	if points(s) <= 0: return "Du brauchst einen weiteren Punkt"
	s.skills[index] += 1
	return (NODES[index][0] if index < 12 else MASTER[index - 12][0]) + " freigeschaltet"
static func migrate(s):
	for i in 3: s.skills[i] = int(s.crew[i] > 0)
	for pair in [[3, "oven"], [4, "fast"], [5, "bulk"], [9, "level"], [10, "terrace"], [11, "tips"]]:
		if s[pair[1]]: s.skills[pair[0]] = 1
	var used = s.skills.count(1)
	s.xp_credit = maxi(0, threshold(used + 1) - earned(s))

# Profiles from before the academy keep their full balance.
const TRACKS=[
	["Service","+3 € je Schicht"],
	["Backstube","−3 % Backzeit"],
	["Logistik","+1 je Lieferzutat"],
	["Raumkomfort","+2 s Geduld"],
	["Sicherheit","+6 s je Wachlohn"]]

static func training_rank(s,i):
	var values=s.get("academy",[])
	if i<0 or i>=TRACKS.size() or !(values is Array) or i>=values.size(): return 0
	return clampi(int(values[i]),0,5) if typeof(values[i]) in [TYPE_INT,TYPE_FLOAT] else 0

static func training_total(s):
	var total=0
	for i in TRACKS.size(): total+=training_rank(s,i)
	return total

static func target_level(s,i):
	return 76+5*training_rank(s,i)+i

static func train(s,i):
	if i<0 or i>=TRACKS.size() or training_rank(s,i)>=5: return false
	if rank(s)<target_level(s,i) or points(s)<1: return false
	var values=[]
	for j in TRACKS.size(): values.append(training_rank(s,j))
	values[i]+=1
	s.academy=values
	return true
