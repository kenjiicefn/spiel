extends RefCounted

const REACH=9
const TOURS=10
static var Tours=load("res://spielsystem/touren.gd") if ResourceLoader.exists("res://spielsystem/touren.gd") else null
var selected=REACH

# Values that change while the overview is open.
func live(g):
	var data=g.biz.District
	if selected==TOURS: return [g.state.tour,ceili(g.state.tour_until-g.state.time),g.state.pantry,g.state.branch_goods,g.state.tours_today]
	if selected!=REACH or !data.has_method("factors"): return []
	return [data.factors(g.state),data.load_of(g.state),data.bottleneck(g.state)]
var product=0
var group=0
var days=1
var local=true

func pick(u,k):
	selected=k
	u.refresh()

func option(u,k):
	match k:
		0: product+=1
		1: group=(group+1)%3
		2: days=days%3+1
		3: local=!local
	u.refresh()

func page(u):
	var g=u.g
	var s=g.state
	var data=g.biz.District
	u.header("Im Viertel","Anfahrt ausbauen oder im Spiel für ein freigeschaltetes Produkt werben.")
	u.tab("Alle Projekte",1110,150,235,46,"projects",u.PAPER)
	var entries=range(9 if s.has("interior") else 8)
	if data.has_method("factors"): entries.push_front(REACH)
	elif selected==REACH: selected=0
	if Tours and s.has("tour"): entries.append(TOURS)
	for row in entries.size():
		var k=entries[row]
		var y=240+roundi(481./entries.size()*row)
		var text=data.PROJECTS[k][0] if k<7 else ["Werbung","Einrichtung","Reichweite","Lieferwagen und Filiale"][k-7]
		var done=k<7 and data.owns(s,k)
		u.btn(text,94,y,318,roundi(481./entries.size())-5,pick.bind(u,k),u.INK if selected==k else u.PAPER,17)
		if done: u.box(107,y+17,10,10,u.GOLD,5)
	u.box(430,240,914,481,u.PAPER,16)
	if selected==REACH:
		reach(u,data)
		return
	if selected==TOURS:
		fleet(u)
		return
	if selected==8:
		u.txt("Theke, Gästebad und Lager",460,251,820,49,26,u.INK)
		for k in 5:
			var item=data.INTERIOR[k]
			var y=313+k*78
			var done=bool(s.interior&(1<<k))
			var why="Eingerichtet" if done else ("Ab Stufe %d"%item[1] if u.P.rank(s)<item[1] else "")
			if !why and k>=2 and !(s.winter.fit&16): why="Lagerhalle fehlt"
			if !why and k>=3 and !(s.interior&(1<<(k-1))): why="Vorstufe fehlt"
			u.txt(item[0],462,y,492,34,21,u.INK)
			u.txt(["Kassengäste wechseln zwischen beiden Plätzen","Mehr Komfort und Attraktivität","Je Zutat · benötigt die Lagerhalle","Je Zutat · benötigt Stufe I","Je Zutat · benötigt Stufe II"][k],462,y+32,535,28,16,u.SOFT)
			u.btn(why if why else "Kaufen · %d €"%item[2],1002,y,300,53,g.send.bind(477+k),u.GREEN,17,why!="" or !g.can_manage(4) or s.money<item[2])
		return
	if selected==7:
		var choices=data.Shop.available(s)
		var item=choices[product%choices.size()]
		var price=30 if local else 90
		u.box(451,260,371,439,"e1ede7",14)
		u.txt(s.brand.left(24),465,274,340,44,21,u.GREEN,1)
		u.Preview.dish(u,item,505,326,252)
		u.txt(g.FOOD[item],460,588,350,48,25,u.INK,1)
		u.txt("Heute im Café · %d €"%g.biz.income(s,item),460,637,350,38,19,u.GREEN,1)
		var labels=[g.FOOD[item],data.GROUPS[group],str(days)+" Tag"+("e" if days>1 else ""),("Klein" if local else "Viertel")+" · %d €/Tag"%price]
		for k in 4:
			u.txt(["Motiv","Zielgruppe","Laufzeit","Budget"][k],845,269+k*63,124,45,17,u.SOFT)
			u.btn(labels[k]+"   ›",965,269+k*63,351,45,option.bind(u,k),"edf1ef",17)
		var msg="Nur im Spiel · %d € insgesamt. Wiederholungen wirken schwächer."%(price*days)
		if !s.campaign.is_empty(): msg="%s · noch %d Tage · %d €/Tag"%[g.FOOD[s.campaign[0]],s.campaign[2],s.campaign[3]]
		u.txt(msg,848,524,462,64,17,u.SOFT,0,true)
		var locked=!g.can_manage(1) or u.P.rank(s)<8 or s.money<price or !s.campaign.is_empty() or s.minute>=1200
		var title="Kampagne starten" if !locked else ("Bereits aktiv" if !s.campaign.is_empty() else ("Ab Stufe 8" if u.P.rank(s)<8 else "Budget oder Freigabe fehlt"))
		u.btn(title,846,597,469,49,g.send.bind(500+item+group*20+(days-1)*60+int(!local)*180),u.GREEN,18,locked)
		u.txt("Heute · %d Besucher · %d Verkäufe · %+d €"%[s.ad_today[0],s.ad_today[1],s.ad_today[3]-s.ad_today[2]],846,658,470,38,17,u.GREEN)
		return
	var project=data.PROJECTS[selected]
	var owned=data.owns(s,selected)
	u.box(450,262,432,429,"dae7df",14)
	if g.city.has_method("street_preview"):
		u.Preview.draw(u,g.city.street_preview(selected),456,274,420,386,1.08,6.6,.48,.56)
	var preview=s.duplicate()
	preview.district=s.district|(1<<selected)
	var change=100.*(data.demand(s)/data.demand(preview)-1.)
	var effect="Bereits gebaut" if data.owns(s,selected) else "Gäste pro Stunde aktuell  %+.1f %%"%change
	u.txt(effect,466,637,399,40,17,u.SOFT,1)
	u.txt(project[0],912,282,407,50,27)
	u.txt(project[6],912,335,401,61,19,u.SOFT,0,true)
	for j in 3:
		u.txt(["Attraktivität","Unterhalt / Tag","Kaufpreis"][j],913,414+j*46,244,36,18,u.SOFT)
		u.txt(["+%d"%project[4],"%d €"%project[3],"%d €"%project[2]][j],1160,414+j*46,147,36,19,u.INK,2)
	var why=""
	if owned: why="Gebaut"
	elif !g.can_manage(4): why="Baurecht fehlt"
	elif s.minute>=1200: why="Nächster Tag"
	elif project[5]>=0 and !data.owns(s,project[5]): why="Zuerst "+data.PROJECTS[project[5]][0]
	elif u.P.rank(s)<project[1]: why="Ab Stufe %d"%project[1]
	elif s.money<project[2]: why="%d € fehlen"%(project[2]-s.money)
	u.btn(why if why else "Bauen",912,570,397,54,g.send.bind(470+selected),u.GREEN,18,why!="")
	u.txt("Anfahrt gesamt · %d €/Tag"%data.upkeep(s),912,640,405,41,17,u.SOFT)

# Why guests come, and what keeps more of them away.
func reach(u,data):
	var s=u.g.state
	var list=data.factors(s)
	u.txt("Warum Gäste kommen",460,254,500,46,25)
	u.txt("%d Punkte"%data.appeal(s),1140,254,175,46,23,u.GREEN,2)
	for i in list.size():
		var y=304+i*mini(49,floori(250./list.size()))
		var points=list[i][1]
		u.txt(list[i][0],460,y,170,40,19)
		u.txt(list[i][2],622,y,342,40,16,u.SOFT)
		u.box(975,y+16,250,9,"e4ebe8",4)
		if points!=0: u.box(975,y+16,clampi(roundi(absf(points)*7.),6,250),9,u.GREEN if points>0 else "b4512f",4)
		u.txt(("%+d" if points else "%d")%points,1236,y,79,40,19,u.INK if points>=0 else "994320",2)
	var rating=float(s.stars_total)/s.ratings if s.ratings else 0.
	var notes=[
		["Bewertungen","%.1f von 5"%rating if s.ratings>4 else "Ab fünf Stimmen"],
		["Werbung","%d Besucher heute"%s.ad_today[0] if !s.campaign.is_empty() else "Keine Kampagne"],
		["Plätze","%d von %d belegt"%[data.load_of(s)[0],data.load_of(s)[1]]],
		["Unterhalt","%d € pro Tag"%data.upkeep(s)]]
	for i in 4:
		var x=460+i*216
		u.box(x,563,207,62,"f0f4f3",10)
		u.txt(notes[i][0],x+14,567,185,25,15,u.SOFT)
		u.txt(notes[i][1],x+14,591,190,29,17)
	var limit=data.bottleneck(s)
	u.box(460,637,855,69,u.INK,10)
	u.txt("Engpass",480,637,110,69,16,u.GOLD)
	u.txt(limit[0],590,637,270,69,19,u.PAPER)
	u.txt(limit[1],862,637,436,69,16,"b5d5c9",2)

# The van with its tours above, the branch in the west end below.
func fleet(u):
	var g=u.g
	var s=g.state
	var level=u.P.rank(s)
	u.txt("Eigener Lieferwagen",460,251,500,46,25)
	if !s.van:
		u.txt("Fährt bis zu drei Touren am Tag, nimmt Zutaten aus dem Lager mit und bringt Geld zurück.",460,297,540,56,17,u.SOFT,0,true)
		var why="Baurecht fehlt" if !g.can_manage(4) else ("Ab Stufe %d"%Tours.VAN[0] if level<Tours.VAN[0] else ("Nächster Tag" if s.minute>=1200. else ("%d € fehlen"%(Tours.VAN[1]-s.money) if s.money<Tours.VAN[1] else "")))
		u.btn(why if why else "Kaufen · %d €"%Tours.VAN[1],1042,268,273,54,g.send.bind(Tours.ORDER),u.GREEN,18,why!="")
	else:
		var text="Heute %d von %d Touren"%[s.tours_today,Tours.DAILY]
		if s.tour>=0: text="%s · zurück in %d s"%[Tours.TOURS[s.tour][0],maxi(0,ceili(s.tour_until-s.time))]
		u.txt(text,850,251,465,46,18,u.GREEN,2)
		u.box(460,300,855,8,"e4ebe8",4)
		if s.tour>=0: u.box(460,300,clampi(roundi(855.*inverse_lerp(s.tour_from,s.tour_until,s.time)),8,855),8,u.GOLD,4)
	for k in Tours.TOURS.size():
		var tour=Tours.TOURS[k]
		var y=(362 if !s.van else 316)+k*51
		var goods=[]
		for j in 4: goods.append("%d %s"%[tour[3][j],g.biz.ING[j]])
		u.txt(tour[0],460,y,225,45,18)
		u.txt("  ·  ".join(goods),690,y,325,45,15,u.SOFT)
		u.txt("+%d €"%tour[4] if k!=Tours.SUPPLY else "+%d Portionen"%Tours.LOAD,1010,y,117,45,16,u.GREEN,2)
		var why=Tours.refusal(g,s,k) if g.can_manage(1) else "Freigabe fehlt"
		if s.van: u.btn(why if why else "Losfahren",1142,y,173,43,g.send.bind(Tours.ORDER+1+k),u.GREEN,15 if why else 17,why!="")
	var y=586
	u.box(450,y-14,874,142,"eaf1ee",12)
	var stage=s.branch
	u.txt("Filiale Westend",465,y-8,330,40,22)
	var plan=Tours.forecast(s)
	var status="Eine leere Ladenfront wartet neben dem Buchhaus im Westen."
	if stage: status="%d von %d Portionen vor Ort · heute voraussichtlich %d verkauft, %d € Lohn, %+d €"%[s.branch_goods,Tours.STORE,plan[0],plan[2],plan[3]]
	if stage and !s.branch_goods: status="Ohne Ware bleibt die Filiale zu. Schick den Lieferwagen los."
	u.txt(status,465,y+31,840,34,17,u.SOFT)
	if stage>=Tours.BRANCH.size():
		u.txt("Voll ausgebaut · bis zu %d Gäste am Tag"%Tours.BRANCH[-1][3],465,y+74,840,40,18,u.GREEN)
		return
	var next=Tours.BRANCH[stage]
	u.txt("%s · bis zu %d Gäste am Tag"%[next[0] if stage else "Eröffnen",next[3]],465,y+74,520,40,18)
	var why=""
	if !g.can_manage(4): why="Baurecht fehlt"
	elif !s.van: why="Lieferwagen fehlt"
	elif level<next[1]: why="Ab Stufe %d"%next[1]
	elif s.minute>=1200.: why="Nächster Tag"
	elif s.money<next[2]: why="%d € fehlen"%(next[2]-s.money)
	u.btn(why if why else ("Ausbauen" if stage else "Eröffnen")+" · %d €"%next[2],1032,y+70,273,46,g.send.bind(Tours.ORDER+10+stage),u.GREEN,17,why!="")
