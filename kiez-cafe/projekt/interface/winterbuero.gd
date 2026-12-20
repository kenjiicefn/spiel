extends RefCounted
const W=preload("res://spielsystem/winter.gd")
const SECTIONS=["Schichtplan","Spezialitäten","Technik & Räume","Vorräte","Kassen"]
const INFO=["Zwei zusätzliche Plätze je Bereich. Der Einsatzlohn steigt mit der Qualifikation.","Rezept freischalten und an den Spezialitätenkassen anbieten.","Das Lager wächst nach hinten. Der Lesesalon liegt über der Küche.","Plätze pro Zutat · 60 im Café, 120 mit Regallager, 300 mit Lagerhalle. Lieferungen reservieren Platz.","Hier kannst du selbst bedienen oder die Schichtteams arbeiten lassen."]

static func page(u):
	var s=u.g.state
	var w=s.winter
	var section=u.winter_tab
	u.header(SECTIONS[section],INFO[section])
	for i in SECTIONS.size():
		u.btn(SECTIONS[i],94+i*253,247,241,46,u.winter_select.bind(i,-1),u.GREEN if i==section else u.PAPER,18)
	match section:
		0:
			var r=u.winter_role
			for i in 4:
				u.btn(W.ROLES[i],94+i*317,312,302,43,u.winter_select.bind(0,i),u.GOLD if r==i else u.PAPER,18)
			u.txt(W.WORK[r]+"   ·   Prozentwert = Zuverlässigkeit ohne Verzögerung.",96,363,1230,42,19)
			for k in 5:
				var x=94+k*253
				var bit=1<<k
				var hired=w.staff[r]&bit
				var active=hired and !(w.rest[r]&bit)
				u.box(x,416,239,274,u.PAPER)
				u.Preview.face(u,5*r+k,x+9,424,79,true)
				u.txt(W.NAMES[r][k],x+94,426,132,34,21)
				u.txt("%d / 5 Sterne   ·   %d %%"%[k+1,80+5*k],x+91,465,145,27,15,u.GREEN)
				var perk=["+%d je Nachkauf"%maxi(0,k-1),"%.2f s Zubereitung"%(5.-(k+1)*.55),"+%d € Trinkgeld"%maxi(0,k-1),"%d s bis Folgeauftrag"%(6-k)][r]
				u.txt(perk,x+17,503,205,29,16,u.SOFT)
				u.txt("%d € pro Einsatz"%W.wage(k+1),x+17,533,205,29,17,u.SOFT)
				u.txt(("Im Dienst" if active else "Pausiert") if hired else "%d € einmalig"%W.price(k+1),x+17,568,205,34,18)
				u.btn(("Pausieren" if active else "Einsetzen") if hired else "Einstellen",x+16,619,207,49,u.g.send.bind(300+r*5+k),u.GREEN,18,!u.personnel_access() or (!hired and s.money<W.price(k+1)))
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
				u.btn("Aktiv" if known else "Noch %d Verkäufe"%left if left else ("Lizenz   %d €"%d[4] if ready else W.FIT[d[1]]),x+400,y+13,205,48,u.g.send.bind(350+i),u.GREEN,16,known or left>0 or !ready or !u.g.host or s.money<d[4])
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
				u.btn("Eingerichtet" if owned else ("Benötigt "+req if req else "Kaufen   ·   %d €"%W.COST[i]),x+117,y+60,277,47,u.g.send.bind(330+i),u.GREEN,17,owned or req!="" or !u.g.host or s.money<W.COST[i])
		3:
			for i in 8:
				var x=94+316*(i%4)
				var y=313+196*int(i/4)
				u.box(x,y,302,181,u.PAPER)
				u.Preview.stock(u,i,x+10,y+8,92)
				u.txt(W.ING[i],x+108,y+12,184,39,20)
				var amount=W.quantity(s,i)
				var cost=W.supply_price(s,i)
				var reserved= s.cargo[i] if i<4 and s.shipment>=0 else 0
				u.txt("%d / %d"%[W.count(s,i),W.capacity(s)]+("  ·  +%d"%reserved if reserved else ""),x+108,y+49,189,30,17,u.SOFT)
				u.meter(x+108,y+85,174,u.GREEN,clampf(float(W.count(s,i)+reserved)/W.capacity(s),0.,1.))
				var label="+%d   ·   %d €"%[amount,cost] if amount else ("Platz reserviert" if reserved else "Lager voll")
				u.btn(label,x+17,y+111,268,49,u.g.send.bind(370+i),u.GREEN,18,!amount or !u.g.host or s.money<cost)
		4:
			for i in 3:
				var x=94+422*i
				u.box(x,317,407,276,u.PAPER)
				u.txt("Kasse "+["I","II","III"][i],x+21,335,360,45,24)
				var id=w.orders[i]
				if id<0:
					u.txt("Noch gesperrt" if i>0 and !W.has(w,5+i) else "Wartet auf Bestellungen",x+21,403,360,54,19,u.SOFT)
					continue
				var stage=w.stage[i]
				var k=W.missing(s,id)
				u.txt(W.MENU[id][0],x+21,394,360,36,23,u.GREEN)
				u.txt(W.ING[k]+" fehlt" if stage==0 and k>=0 else ["Bestellt","In Arbeit","Abholbereit","Verkauft"][stage],x+21,440,360,37,18,u.SOFT)
				u.btn(["Zubereiten","In Arbeit","Kassieren","Reinigen"][stage],x+21,510,364,55,u.g.send.bind(380+i),u.GREEN,18,!s.open or !u.g.host or stage==1)
			u.txt("%d Verkäufe    /    Letzter Bon    %s"%[w.sold,w.receipt],97,623,1200,49,21)
