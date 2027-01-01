extends RefCounted
const W=preload("res://spielsystem/winter.gd")
const SECTIONS=["Bewerbungen","Spezialitäten","Geräte & Räume","Vorräte","Kassen"]
const INFO=["Zwei zusätzliche Plätze je Bereich. Der Einsatzlohn steigt mit der Qualifikation.","Rezept freischalten und an den Spezialitätenkassen anbieten.","Das Lager wächst nach hinten. Der Lesesalon liegt über der Küche.","Expresskauf · Reservierte Plätze sind für Lieferungen vorgemerkt. Gesamtpreis auf volle Euro aufgerundet.","Hier kannst du selbst bedienen oder die Schichtteams arbeiten lassen."]

static func page(u):
	var s=u.g.state
	var w=s.winter
	var section=u.winter_tab
	if section==0:
		u.work.applicants(u)
		return
	if section==3:
		u.work.stock(u)
		return
	u.header(SECTIONS[section],INFO[section])
	var notes={1:"Verkauf   ·   Kasse I im Erdgeschoss   /   Kassen II und III im Lesesalon nach Ausbau",2:"Neue Stationen eröffnen weitere Rezepte und Arbeitsplätze.",4:"Aktive Kassen und laufende Aufträge"}
	u.box(94,247,1252,46,"e1efea",9)
	u.txt(notes[section],114,247,1190,46,17,u.GREEN)
	match section:
		1:
			if W.MENU.size()>10:
				u.btn("Klassiker" if u.recipe_page else "Hauskarte ›",1085,149,251,48,u.turn_recipes,u.GOLD,18)
				u.txt("%d verkauft  ·  10er-Bonus in %d"%[w.sold,10-w.sold%10],716,151,350,46,18,u.GREEN)
			for i in range(u.recipe_page*10,mini(W.MENU.size(),u.recipe_page*10+10)):
				var x=94+636*(i%2)
				var y=310+81*int((i%10)/2)
				var d=W.MENU[i]
				var ingredients=[]
				for k in W.ING.size():
					var n=d[2].count(k)
					if n>0: ingredients.append(("%d × "%n if n>1 else "")+W.ING[k])
				u.box(x,y,620,74,u.PAPER)
				u.Preview.dish(u,20+i,x+6,y+1,72)
				u.txt(d[0]+"   ·   %d €"%d[3],x+84,y+2,315,34,18)
				u.txt(" + ".join(ingredients),x+84,y+33,311,39,14,u.SOFT,0,true)
				var ready=W.has(w,d[1])
				var known=w.recipes&(1<<i)
				var left=maxi(0,d[5]-w.sold) if d.size()>5 else 0
				u.btn("Aktiv" if known else "Noch %d Verkäufe"%left if left else ("Lizenz   %d €"%d[4] if ready else W.FIT[d[1]]),x+400,y+13,205,48,u.g.send.bind(350+i),u.GREEN,16,known or left>0 or !ready or !u.g.can_manage(1) or s.money<d[4])
			if u.recipe_page:
				u.box(94,575,1254,116,u.INK)
				u.txt("Hauskarte    /    3 XP pro Verkauf",118,588,1170,45,24,u.GOLD)
				u.txt("Alle zehn Spezialitäten gibt es zusätzlich 20 XP. Verkäufe an allen drei Spezialitätenkassen zählen zusammen.",118,637,1185,37,18,u.PAPER)
		2:
			for i in W.FIT.size():
				var x=94+422*(i%3)
				var y=310+135*int(i/3)
				u.box(x,y,408,125,u.PAPER)
				if i<4:
					var item=u.g.city.winterbar.units[i].duplicate(0)
					u.Preview.draw(u,item,x+8,y+7,103,103,1.12 if i==0 else .36,2.6 if i==0 else 1.15,-.31,.23)
				else:
					u.Preview.fitting(u,[9,7,14,14,8][i-4],x+8,y+8,102)
				u.txt(W.FIT[i],x+117,y+9,280,38,20)
				var need=W.REQUIRE[i]
				var req="" if W.has(w,need) else W.FIT[need]
				if i==4 and !s.projects[0]: req="Regallager"
				if i==5 and !s.projects[1]: req="Galerie"
				var owned=W.has(w,i)
				u.btn("Eingerichtet" if owned else ("Benötigt "+req if req else "Kaufen   ·   %d €"%W.COST[i]),x+117,y+60,277,47,u.g.send.bind(330+i),u.GREEN,17,owned or req!="" or !u.g.can_manage(1) or s.money<W.COST[i])
		4:
			for i in 3:
				var x=94+422*i
				u.box(x,317,407,276,u.PAPER)
				u.txt("Kasse "+["I   ·   Erdgeschoss","II   ·   Lesesalon","III   ·   Lesesalon"][i],x+21,335,360,45,24)
				var id=w.orders[i]
				if id<0:
					u.txt("Gibt es unter Ausbau, Geräte & Räume" if i>0 and !W.has(w,5+i) else "Wartet auf Bestellungen",x+21,403,360,54,19,u.SOFT)
					continue
				var stage=w.stage[i]
				var k=W.missing(s,id)
				u.Preview.dish(u,20+id,x+279,391,106)
				u.txt(W.MENU[id][0]+" · %d €"%W.till_total(s,i),x+21,394,256,36,20,u.GREEN)
				u.txt(W.ING[k]+" fehlt" if stage==0 and k>=0 else ["Bestellt","In Arbeit","Abholbereit","Verkauft"][stage],x+21,440,256,37,18,u.SOFT)
				u.btn(["Zubereiten","In Arbeit","Kassieren","Reinigen"][stage],x+21,510,364,55,u.g.send.bind(380+i),u.GREEN,18,!s.open or !u.g.can_manage(1) or stage==1)
			u.txt("%d Spezialitäten verkauft"%w.sold,114,620,470,45,21)
			if w.receipt!="": u.txt("Letzter Bon    %s"%w.receipt,600,620,730,45,18,u.SOFT,2)
