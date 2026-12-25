extends RefCounted
# House recipes for espresso and latte. The classic recipe is neutral, every
# deviation can please or annoy the neighbourhood. Taste changes each week.
const ORDER=1030
const FIELDS=["Röstung","Stärke","Milch","Aroma"]
const OPTIONS=[["Hell","Klassisch","Dunkel"],["Mild","Normal","Kräftig"],["Vollmilch","Hafer","Mandel"],["Ohne","Vanille","Haselnuss","Karamell","Zimt"]]
const CLASSIC=[1,1,0,0]
const BEAN_CENTS=55
const MILK_CENTS=60
const EXTRA=[0,30,35]
const AROMA_CENTS=25

static func init(s): s.merge({"blend":[CLASSIC.duplicate(),CLASSIC.duplicate()],"blend_name":["",""],"blend_stats":[[0,0],[0,0]],"blend_cents":0})

static func recipe(s,kind): return s.blend[kind] if s.has("blend") else CLASSIC
static func classic(s,kind): return recipe(s,kind)==CLASSIC

static func title(s,kind,original):
	if !s.has("blend"): return original
	if s.blend_name[kind]!="": return s.blend_name[kind]
	if classic(s,kind): return original
	var r=s.blend[kind]
	var name=["","Hafer-","Mandel-"][r[2]]+original
	if r[3]: name=OPTIONS[3][r[3]]+"-"+name
	return name

static func action(s,i):
	var code=i-ORDER
	var kind=int(code/20)
	var field=int(code%20/5)
	var value=code%5
	if code<0 or kind>1 or value>=OPTIONS[field].size() or (kind==0 and field==2): return "Ungültige Auswahl"
	if s.blend[kind][field]==value: return ""
	s.blend[kind]=s.blend[kind].duplicate()
	s.blend[kind][field]=value
	s.blend_stats[kind]=[0,0]
	return "Rezept geändert · "+OPTIONS[field][value]

static func rename(s,kind,text):
	if kind<0 or kind>1: return
	s.blend_name[kind]=text.strip_edges().left(24)

# Stored ingredients per cup: a strong cup takes a second portion of beans.
static func parts(s,kind,base):
	return base+[0] if kind<2 and recipe(s,kind)[1]==2 else base

static func surcharge(s,kind):
	if kind>1: return 0
	var r=recipe(s,kind)
	return int(r[1]==2)+int(r[2]>0)+int(r[3]>0)

static func cents(s,kind):
	var r=recipe(s,kind)
	return EXTRA[r[2]]+(AROMA_CENTS if r[3] else 0)

static func cost(s,kind):
	return BEAN_CENTS*(2 if recipe(s,kind)[1]==2 else 1)+(MILK_CENTS if kind else 0)+cents(s,kind)

# This week's favourites in the order of FIELDS.
static func taste(s,kind):
	var week=floori((s.day-1)/7.)
	return [posmod(week*2+kind,3),posmod(week+kind*2+2,3),posmod(week+1,3),[2,1,3,4][week%4]]

static func fit(s,kind):
	var r=recipe(s,kind)
	var ideal=taste(s,kind)
	var points=0
	for k in 4:
		if r[k]==CLASSIC[k] or (k==2 and kind==0): continue
		if r[k]==ideal[k]: points+=1
		elif k<2: points-=1
	return points

static func demand(s):
	return clampf(1.-.03*(fit(s,0)+fit(s,1)),.88,1.12) if s.has("blend") else 1.

# Called for each cup sold. Returns the change of the guest's rating.
static func sold(s,kind):
	if kind>1 or !s.has("blend"): return 0
	var points=fit(s,kind)
	s.blend_stats[kind]=[s.blend_stats[kind][0]+1,s.blend_stats[kind][1]+clampi(3+points,1,5)]
	s.blend_cents+=cents(s,kind)
	return 1 if points>=2 else (-1 if points<0 else 0)

# Extra ingredients are paid once a day in full euros, the rest is carried over.
static func close(s):
	if !s.has("blend"): return 0
	var bill=floori(s.blend_cents/100.)
	s.blend_cents-=bill*100
	s.expenses+=bill
	s.money-=bill
	return bill

static func feedback(s,kind):
	var stats=s.blend_stats[kind]
	if classic(s,kind): return ["Der Klassiker schmeckt allen. Ein eigenes Rezept kann mehr einbringen."]
	if stats[0]<5: return ["Noch %d %s bis zu den ersten Meinungen."%[5-stats[0],"Tasse" if stats[0]==4 else "Tassen"]]
	var r=recipe(s,kind)
	var ideal=taste(s,kind)
	var lines=[]
	for k in 4:
		if k==2 and kind==0: continue
		var name=OPTIONS[k][r[k]]
		if r[k]==CLASSIC[k]: continue
		if r[k]==ideal[k]: lines.append("„%s ist genau richtig.“"%name)
		elif k<2: lines.append("„%s ist diese Woche nicht mein Fall.“"%name)
		else: lines.append("„%s ist okay, aber nichts Besonderes.“"%name)
	return lines
