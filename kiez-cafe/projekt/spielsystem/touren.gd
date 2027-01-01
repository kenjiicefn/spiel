extends RefCounted
# The café's own delivery van and the branch in the west end. The host decides,
# everything lives in plain state keys and reaches guests with the snapshot.
const Progress=preload("res://ausbau/progress.gd")
const Net=preload("res://spielsystem/netz.gd")
const ORDER=1100
const VAN=[22,2600]
const FUEL=3
const DAILY=3
# Name, level, seconds, beans/milk/dough/cheese, pay. The last one supplies the branch.
const TOURS=[
	["Frühstück fürs Büro",22,75.,[8,6,4,2],46],
	["Kuchen für die Werft",27,110.,[6,8,16,4],80],
	["Wochenmarkt Südstadt",34,150.,[18,14,20,12],142],
	["Ware für die Filialen",28,70.,[14,10,12,6],0],
	["Kantine der Klinik",40,130.,[24,18,12,16],160],
	["Festival am Fluss",46,190.,[30,22,34,18],210],
	["Hochzeit auf dem Land",55,210.,[20,26,40,30],255]]
const SUPPLY=3
const LOAD=60
const STORE=180
# The store grows with every further branch.
static func store(s): return STORE+60*maxi(0,Net.count(s,1)-1)

static func init(s):
	s.merge({"van":false,"tour":-1,"tour_until":0.,"tour_from":0.,"tours_today":0,"tours_done":0,"tours_pay":0,"branch":0,"branch_goods":0,"branch_result":[]})
	Net.init(s)

static func short(s,k):
	for i in 4:
		if s.pantry[i]<TOURS[k][3][i]: return i
	return -1

# Empty when the tour can start.
static func refusal(g,s,k):
	if !s.get("van",false): return "Lieferwagen fehlt"
	if s.tour>=0: return "Wagen unterwegs"
	if Progress.rank(s)<TOURS[k][1]: return "Ab Stufe %d"%TOURS[k][1]
	if k==SUPPLY and Net.count(s,1)==0: return "Filiale fehlt"
	if k==SUPPLY and s.branch_goods>=store(s): return "Filiallager ist voll"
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
	return "Ungültiger Auftrag"

static func finish(s):
	var k=s.tour
	s.tour=-1
	if k<0: return ""
	s.tours_done+=1
	if k==SUPPLY:
		s.branch_goods=mini(store(s),s.branch_goods+LOAD)
		return "Filialen beliefert · %d Portionen vor Ort"%s.branch_goods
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

# Runs before the daily statement, so tax and receipt include both.
static func close(s):
	init(s)
	finish(s)
	var day=Net.close(s)
	s.branch_result=[s.tours_today,s.tours_pay,day[0],day[2]]
	s.tours_today=0
	s.tours_pay=0
