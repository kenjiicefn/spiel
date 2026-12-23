extends RefCounted

var selected=0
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
	var owned=data.owns(s,selected) if selected<7 else false
	for k in (9 if s.has("interior") else 8):
		var y=240+53*k
		var text=data.PROJECTS[k][0] if k<7 else ("Werbung" if k==7 else "Einrichtung")
		var done=k<7 and data.owns(s,k)
		u.btn(text,94,y,318,48,pick.bind(u,k),u.INK if selected==k else u.PAPER,17)
		if done: u.box(107,y+21,10,10,u.GOLD,5)
	u.box(430,240,914,481,u.PAPER,16)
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
