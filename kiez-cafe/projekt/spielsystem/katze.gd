extends RefCounted
# The stray cat Espresso from the small ads, see interface/zuhause.gd. Fed on
# four days it comes a little closer every time and then moves into the cafe.
# Shown by npc/tiere.gd.
const ORDER=1680
const PRICE=4
const TRUST=4
# It keeps guests company while somebody remembers the bowl.
const HUNGRY=2
static func init(s):
	s.merge({"cat":{}})
	s.cat.merge({"trust":0,"fed":0,"pet":0,"home":0})
static func lives_here(s): return s.get("cat",{}).get("home",0)>0
static func hungry(s): return s.day-s.get("cat",{}).get("fed",0)>=HUNGRY
static func around(s): return lives_here(s) or (s.day>=2 and s.get("weather",0)!=2)
static func demand(s): return .96 if lives_here(s) and !hungry(s) else 1.

static func hint(s):
	init(s)
	# It gets its name once it answers to it.
	var known=s.cat.trust>=TRUST-1
	if s.cat.fed!=s.day: return ("Espresso füttern   ·   %d €" if known else "Katze füttern   ·   %d €")%PRICE
	return "Espresso streicheln" if known else "Katze streicheln"

static func action(g,s,i):
	init(s)
	var c=s.cat
	if !around(s): return "Die Katze ist gerade nicht da"
	if i==ORDER:
		if c.fed==s.day: return "Die Katze ist satt"
		if s.money<PRICE: return "%d € fehlen"%(PRICE-s.money)
		g.biz.charge(s,PRICE)
		c.fed=s.day
		if c.home>0: return "Espresso frisst und schnurrt"
		c.trust+=1
		if c.trust<TRUST: return ["Die Katze frisst, lässt dich aber nicht aus den Augen","Morgen sitzt sie bestimmt ein Stück näher","Sie hört wirklich auf Espresso"][c.trust-1]
		c.home=s.day
		return "Espresso zieht ins Café ein"
	if i==ORDER+1:
		if c.trust<2: return "Noch lässt sie sich nicht anfassen"
		if c.pet==s.day: return "Ein tiefes Schnurren"
		c.pet=s.day
		for role in 4:
			if s.care if role==3 else s.crew[role]: s.morale[role]=mini(100,s.morale[role]+1)
		return "Ein tiefes Schnurren, das ganze Team lächelt"
	return "Ungültige Auswahl"

# Text messages: the owner answers once, later only the empty bowl reports.
static func news(s):
	if !lives_here(s): return []
	if s.day-s.cat.home<=1: return ["espresso%d"%s.cat.home,"Frau Lindner","Da ist er ja!","Mein Kater wohnt jetzt im Café? Er hat immer schon auf Espresso gehört. Behalten Sie ihn, ich komme auf einen Kaffee vorbei."]
	if hungry(s): return ["napf%d"%s.day,"Team","Der Napf ist leer","Espresso sitzt davor und schaut. Satt lockt er mehr Gäste ins Café."]
	return []
