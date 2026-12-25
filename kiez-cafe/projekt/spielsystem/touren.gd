extends RefCounted
# The café's own delivery van and the branch in the west end. The host decides,
# everything lives in plain state keys and reaches guests with the snapshot.
const Progress=preload("res://ausbau/progress.gd")
const ORDER=1100
const VAN=[22,2600]
const FUEL=3
const DAILY=3
# Name, level, seconds, beans/milk/dough/cheese, pay. The last one supplies the branch.
const TOURS=[
	["Frühstück fürs Büro",22,75.,[8,6,4,2],46],
	["Kuchen für die Werft",27,110.,[6,8,16,4],80],
	["Wochenmarkt Südstadt",34,150.,[18,14,20,12],142],
	["Ware für die Filiale",45,70.,[14,10,12,6],0]]
const SUPPLY=3
const LOAD=60
const STORE=180
# Name, level, price, guests per day, daily wages.
const BRANCH=[
	["Filiale Westend",45,9500,30,24],
	["Zweite Kaffeestation",52,3600,48,34],
	["Längere Öffnungszeiten",60,5400,72,46]]
const PRICE=7

static func init(s):
	s.merge({"van":false,"tour":-1,"tour_until":0.,"tour_from":0.,"tours_today":0,"tours_done":0,"tours_pay":0,"branch":0,"branch_goods":0,"branch_result":[]})

static func short(s,k):
	for i in 4:
		if s.pantry[i]<TOURS[k][3][i]: return i
	return -1

# Empty when the tour can start.
static func refusal(g,s,k):
	if !s.get("van",false): return "Lieferwagen fehlt"
	if s.tour>=0: return "Wagen unterwegs"
	if Progress.rank(s)<TOURS[k][1]: return "Ab Stufe %d"%TOURS[k][1]
	if k==SUPPLY and !s.branch: return "Filiale fehlt"
	if k==SUPPLY and s.branch_goods>=STORE: return "Filiale ist voll"
	if s.minute>=1200.: return "Nächster Tag"
	if s.tours_today>=DAILY: return "Heute %d Touren gefahren"%DAILY
	var i=short(s,k)
	if i>=0: return "%s fehlt"%g.biz.ING[i]
	if s.money<FUEL: return "Tankgeld fehlt"
	return ""

static func action(g,s,i):
	var k=i-ORDER
	if k==0:
		if s.van: return "Der Lieferwagen gehört euch schon"
		if s.minute>=1200.: return "Erst den neuen Tag starten"
		if Progress.rank(s)<VAN[0] or s.money<VAN[1]: return "Stufe oder Guthaben fehlt"
		g.biz.charge(s,VAN[1])
		s.van=true
		return "Lieferwagen gekauft · Er steht in der Depotgasse"
	if k>=1 and k<=TOURS.size():
		k-=1
		var why=refusal(g,s,k)
		if why: return why
		for j in 4: s.pantry[j]-=TOURS[k][3][j]
		g.biz.M.balance_stock(s)
		g.biz.charge(s,FUEL)
		s.tour=k
		s.tour_from=s.time
		s.tour_until=s.time+TOURS[k][2]
		s.tours_today+=1
		return "%s · Rückkehr in %d s"%[TOURS[k][0],int(TOURS[k][2])]
	if k>=10 and k<10+BRANCH.size():
		k-=10
		if s.branch>k: return "Bereits eröffnet"
		if s.branch<k: return "Zuerst "+BRANCH[k-1][0]
		if !s.van: return "Erst einen Lieferwagen kaufen"
		if s.minute>=1200.: return "Erst den neuen Tag starten"
		if Progress.rank(s)<BRANCH[k][1] or s.money<BRANCH[k][2]: return "Stufe oder Guthaben fehlt"
		g.biz.charge(s,BRANCH[k][2])
		s.branch=k+1
		return BRANCH[k][0]+" eröffnet"
	return "Ungültiger Auftrag"

static func finish(s):
	var k=s.tour
	s.tour=-1
	if k<0: return ""
	s.tours_done+=1
	if k==SUPPLY:
		s.branch_goods=mini(STORE,s.branch_goods+LOAD)
		return "Filiale beliefert · %d Portionen vor Ort"%s.branch_goods
	var pay=TOURS[k][4]
	s.money+=pay
	s.sales+=pay
	s.card+=pay
	s.tours_pay+=pay
	return "%s geliefert · +%d €"%[TOURS[k][0],pay]

static func step(g,s):
	if s.get("tour",-1)>=0 and s.time>=s.tour_until:
		g.message(finish(s))
		g.save()

# Portions, takings, wages and net for one day at the branch.
static func forecast(s):
	if !s.get("branch",0): return [0,0,0,0]
	var level=BRANCH[s.branch-1]
	var sold=mini(s.branch_goods,level[3])
	var wages=level[4] if sold else 0
	return [sold,sold*PRICE,wages,sold*PRICE-wages]

# Runs before the daily statement, so tax and receipt include both.
static func close(s):
	init(s)
	finish(s)
	var day=forecast(s)
	s.branch_goods-=day[0]
	s.money+=day[3]
	s.sales+=day[1]
	s.card+=day[1]
	s.payroll+=day[2]
	s.branch_result=[s.tours_today,s.tours_pay,day[0],day[3]]
	s.tours_today=0
	s.tours_pay=0
