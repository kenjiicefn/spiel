extends RefCounted
# Machines, grinders, beans and the settings of the two coffee stations. A cup
# has a quality from 0 to 100. With the first machine, the house blend and a
# grind close to the ideal it stays in the neutral band, so nothing is lost by
# ignoring all of this.
const ORDER=1200
const Concept=preload("res://spielsystem/konzept.gd")
const Progress=preload("res://ausbau/progress.gd")
# Name, level, price, quality, time, power per day, wear in percent, minutes the
# cups stay hot, cups per brew, description.
const MACHINES=[
	["Kiezia Zwei",1,0,0,1.,0,100,180,3,"Solide Grundausstattung"],
	["Bottega Handhebel",12,680,15,1.3,0,60,180,3,"Bester Geschmack, braucht Ruhe"],
	["Tempo Linea",18,980,5,.7,3,80,180,4,"Vier Tassen in Rekordzeit"],
	["Aurora Doppelkessel",32,2600,13,.8,4,40,300,4,"Stark in allem, frisst Strom"],
	["Volta Automat",25,1750,-2,.85,3,70,200,4,"Stellt Mahlgrad, Menge und Schaum selbst ein"],
	["Corona Belle Époque",48,6400,20,.72,6,30,400,4,"Das Prunkstück, kaum Verschleiß"]]
# This one corrects wrong settings by itself.
const AUTOMAT=4
# Name, level, price, quality, description.
const MILLS=[
	["Scheibenmühle",1,0,0,"Mahlt, was du einstellst"],
	["Konus K60",8,190,5,"Gleichmäßiges Mahlgut"],
	["Präzision E80",16,460,8,"Zeigt dir den besten Mahlgrad"],
	["Autograd",28,1200,8,"Stellt sich selbst auf Bohne und Wetter ein"]]
# Name, level, surcharge in cents per portion, quality, ideal grind 0-4 from
# coarse to fine, ideal dose, taste.
const BEANS=[
	["Hausmischung",1,0,0,2,1,"Rund und verlässlich"],
	["Nachtschicht",5,-20,-6,1,2,"Kräftig, günstig, etwas bitter"],
	["Santos",10,12,5,2,1,"Nuss und Schokolade"],
	["Yirga",20,38,11,3,1,"Blumig und fein"],
	["Eigene Röstung",24,0,0,2,1,"Direkt aus deinem Röster"]]
const HOUSE=4
const GRIND=["Sehr grob","Grob","Mittel","Fein","Sehr fein"]
const DOSE=["16 g","18 g","20 g"]
const FOAM=["Flüssig","Cremig","Fest"]
# Full milk likes it creamy, oat runs best thin, almond needs a firm foam.
const FOAM_FOR=[1,0,2]
const ROASTER=[24,1900]
const COMPUTER=[36,800]
const ROASTS=["Hell","Mittel","Dunkel"]
const ROAST_TIME=[34.,44.,54.]
const ROAST_BURNT=12.
const ROAST_PRICE=14
const ROAST_YIELD=40
const WORN=40

static func init(s):
	s.merge({"brewer":[0,0],"brewer_own":[1,1],"mill":[0,0],"mill_own":[1,1],"bean":[0,0],"grind":[2,2],"dose":[1,1],"foam":1,"shot":[[],[]],"brew_auto":[false,false],
		"roaster":0,"roast":[0,0,1],"roasting":[]})

static func machine(s,unit): return MACHINES[s.get("brewer",[0,0])[unit]]
static func corrects(s,unit): return s.get("brewer",[0,0])[unit]==AUTOMAT
static func mill(s,unit): return MILLS[s.get("mill",[0,0])[unit]]
static func bean(s,unit): return BEANS[s.get("bean",[0,0])[unit]]

# Own beans follow their roast: light ones want a finer grind, dark ones a coarser.
static func ideal_grind(s,unit):
	var best=bean(s,unit)[4]
	if s.bean[unit]==HOUSE: best=3-s.roast[2]
	# Ground coffee swells on rainy days.
	if s.get("weather",0)==2: best-=1
	return clampi(best,0,4)

static func grind(s,unit): return ideal_grind(s,unit) if s.mill[unit]==3 else s.grind[unit]
static func ideal_foam(s): return FOAM_FOR[s.blend[1][2]] if s.has("blend") else 1
static func bean_quality(s,unit): return s.roast[1] if s.bean[unit]==HOUSE else bean(s,unit)[3]

# Every part that makes a cup better or worse, the menu shows the same list.
static func factors(s,unit):
	var wear=s.device_wear[unit]
	var off=[absi(grind(s,unit)-ideal_grind(s,unit)),absi(s.dose[unit]-bean(s,unit)[5]),absi(s.foam-ideal_foam(s)) if unit else 0]
	if corrects(s,unit): off=[0,0,0]
	var out=[["Maschine",machine(s,unit)[3]],["Mühle",mill(s,unit)[3]],["Bohne",bean_quality(s,unit)],["Mahlgrad",-8*off[0]],["Menge",-5*off[1]]]
	if unit: out.append(["Milchschaum",-5*off[2]])
	out.append(["Verschleiß",-ceili(maxi(0,wear-WORN)*.5)])
	return out

static func quality(s,unit,perfect=false,automatic=false):
	var sum=58
	for entry in factors(s,unit): sum+=entry[1]
	if perfect: sum+=12
	if automatic: sum+=2*(s.stars[1]-1)+s.get("training",0)
	sum+=Concept.quality(s,automatic)
	return clampi(sum,0,100)

# What a cup of this quality changes: stars of the guest and tip in euros.
static func stars(q): return 1 if q>=82 else (-1 if q<40 else 0)
static func tip(q): return 2 if q>=88 else (1 if q>=72 else 0)
static func word(q): return "Außergewöhnlich" if q>=88 else ("Sehr gut" if q>=72 else ("Gut" if q>=52 else ("Mäßig" if q>=40 else "Enttäuschend")))

static func speed(s,unit):
	return machine(s,unit)[4]*(1.+maxi(0,s.device_wear[unit]-WORN)*.004)

static func capacity(s,unit): return machine(s,unit)[8]
static func warm(s,unit): return float(machine(s,unit)[7])

# Better machines do not wear with every brew.
static func wears(s,unit):
	var share=machine(s,unit)[6]*(.7 if Concept.talent(s,3,1,0) else 1.)*Concept.Talk.wear(s)
	return fposmod(s.uses*share,100.)<share

static func power(s):
	var sum=0
	for unit in 2: sum+=machine(s,unit)[5]
	return sum+(2 if s.get("roaster",0) else 0)

static func cents(s,unit): return bean(s,unit)[2]+(8 if s.dose[unit]==2 else (-6 if s.dose[unit]==0 else 0))

# Reason why this station cannot brew with its beans, or an empty text.
static func lacking(s,unit,count=1):
	if unit<2 and s.get("bean",[0,0])[unit]==HOUSE and s.roast[0]<count: return "Eigene Röstung leer"
	return ""

# Called for every brew with the number of cups in it.
static func brewed(s,unit,count,automatic):
	s.brew_auto[unit]=automatic
	if s.bean[unit]==HOUSE: s.roast[0]=maxi(0,s.roast[0]-count)
	s.blend_cents+=cents(s,unit)*count

# Quality of the finished cup and the notes for the barista.
static func finished(s,unit,perfect):
	var q=quality(s,unit,perfect,s.brew_auto[unit])
	if corrects(s,unit):
		s.shot[unit]=[q,27,0]
		return q
	var off=grind(s,unit)-ideal_grind(s,unit)
	s.shot[unit]=[q,27+6*off+3*(s.dose[unit]-bean(s,unit)[5]),off]
	return q

# Reads like a barista tasting: running time and what to change.
static func notes(s,unit):
	var shot=s.shot[unit]
	if shot.is_empty(): return "Noch keine Tasse mit dieser Einstellung."
	var text="Letzter Bezug %d Sekunden · "%shot[1]
	if shot[2]>0: return text+"Zu bitter. Mahle gröber."
	if shot[2]<0: return text+"Zu sauer. Mahle feiner."
	if !corrects(s,unit) and s.dose[unit]!=bean(s,unit)[5]: return text+("Etwas dünn. Nimm mehr Kaffee." if s.dose[unit]<bean(s,unit)[5] else "Sehr schwer. Nimm weniger Kaffee.")
	if unit and !corrects(s,unit) and s.foam!=ideal_foam(s): return text+("Der Schaum fällt zusammen." if s.foam<ideal_foam(s) else "Der Schaum ist zu fest.")
	if s.device_wear[unit]>WORN: return text+"Die Maschine braucht Wartung."
	return text+"Sauber eingestellt."

static func roast_state(s):
	# Progress from 0 to 1 at the ideal point, above it the beans get darker.
	if s.roasting.is_empty(): return -1.
	return (s.time-s.roasting[1])/ROAST_TIME[s.roasting[0]]

static func drop(g,s):
	var kind=s.roasting[0]
	var late=s.time-s.roasting[1]-ROAST_TIME[kind]
	var q=clampi(18-roundi(absf(late)*1.6),-8,18)
	s.roasting=[]
	var room=g.biz.Supplies.space(s,0)
	var gain=mini(ROAST_YIELD,room)
	# What is left of the last batch is mixed in.
	var left=s.roast[0]
	s.roast=[left+gain,roundi((left*s.roast[1]+gain*q)/float(maxi(1,left+gain))),kind]
	s.pantry[0]+=gain
	g.biz.M.balance_stock(s)
	return "%s geröstet · Qualität %+d · %d Portionen"%[ROASTS[kind],q,gain]

static func step(g,s):
	# Beans that were used elsewhere are gone here as well.
	s.roast[0]=mini(s.roast[0],s.pantry[0])
	# Nobody stands still because the own beans ran out.
	for unit in 2:
		if s.bean[unit]==HOUSE and s.roast[0]<=0 and s.jobs[unit]<=0:
			s.bean[unit]=0
			g.message("Eigene Röstung leer · Weiter mit der Hausmischung")
	if s.get("roasting",[]).is_empty(): return
	var over=s.time-s.roasting[1]-ROAST_TIME[s.roasting[0]]
	if over>=(-1. if s.roaster>1 else ROAST_BURNT): g.message(drop(g,s))

static func buy(g,s,unit,index,list,chosen,owned):
	if index>=list.size(): return "Ungültige Auswahl"
	if s[chosen][unit]==index: return ""
	if s.jobs[unit]>0: return "Zubereitung abwarten"
	var entry=list[index]
	if !(s[owned][unit]&(1<<index)):
		if Progress.rank(s)<entry[1]: return "Ab Level %d"%entry[1]
		if s.money<entry[2]: return "%d € fehlen"%(entry[2]-s.money)
		g.biz.charge(s,entry[2])
		s[owned][unit]|=1<<index
		if chosen=="brewer":
			s.device_wear[unit]=0
			s.wear=s.device_wear.max()
	s[chosen][unit]=index
	s.shot[unit]=[]
	return entry[0]+" angeschlossen"

static func action(g,s,i):
	var code=i-ORDER
	if code<8: return buy(g,s,int(code/4),code%4,MACHINES,"brewer","brewer_own")
	# The fifth and sixth machine came later, one number per station.
	if code in [8,9,18,19]: return buy(g,s,code%10-8,4+int(code/10),MACHINES,"brewer","brewer_own")
	if code>=10 and code<18: return buy(g,s,int((code-10)/4),(code-10)%4,MILLS,"mill","mill_own")
	if code>=20 and code<30:
		var unit=int((code-20)/5)
		var kind=(code-20)%5
		if Progress.rank(s)<BEANS[kind][1]: return "Ab Level %d"%BEANS[kind][1]
		if kind==HOUSE and !s.roaster: return "Erst einen Röster kaufen"
		s.bean[unit]=kind
		s.shot[unit]=[]
		return BEANS[kind][0]+" in der Mühle"
	if code>=30 and code<40:
		var unit=int((code-30)/5)
		s.grind[unit]=(code-30)%5
		s.shot[unit]=[]
		return "Mahlgrad · "+GRIND[s.grind[unit]]
	if code>=40 and code<46:
		s.dose[int((code-40)/3)]=(code-40)%3
		s.shot[int((code-40)/3)]=[]
		return "Menge · "+DOSE[(code-40)%3]
	if code>=50 and code<53:
		s.foam=code-50
		s.shot[1]=[]
		return "Milchschaum · "+FOAM[s.foam]
	if code in [60,61]:
		var data=[ROASTER,COMPUTER][code-60]
		if s.roaster>code-60: return "Bereits aufgestellt"
		if s.roaster<code-60: return "Erst einen Röster kaufen"
		if Progress.rank(s)<data[0]: return "Ab Level %d"%data[0]
		if !(s.winter.fit&16): return "Erst Lagerhalle kaufen"
		if s.money<data[1]: return "%d € fehlen"%(data[1]-s.money)
		g.biz.charge(s,data[1])
		s.roaster+=1
		return ["Der Röster steht im Lager","Die Steuerung stoppt jetzt von selbst"][code-60]
	if code>=62 and code<65:
		if !s.roaster: return "Erst einen Röster kaufen"
		if !s.roasting.is_empty(): return "Die Trommel läuft schon"
		if g.biz.M.Events.power_cut(s): return "Stromausfall bis 14:30 Uhr"
		if g.biz.Supplies.space(s,0)<ROAST_YIELD: return "Zu wenig Lagerplatz"
		if s.money<ROAST_PRICE: return "Guthaben zu niedrig"
		g.biz.charge(s,ROAST_PRICE)
		s.roasting=[code-62,s.time]
		return "Röstung läuft · %s"%ROASTS[code-62]
	if code==65: return "Die Trommel ist leer" if s.roasting.is_empty() else drop(g,s)
	return "Ungültige Auswahl"
