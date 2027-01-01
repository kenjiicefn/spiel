extends RefCounted
# Settings, machines, beans and roaster of the two coffee stations.
const C=preload("res://spielsystem/kaffee.gd")
const TABS=["Abstimmen","Maschine","Mühle","Bohnen","Rösten"]

static func show(u,key,value):
	u.set_meta(key,value)
	u.refresh()

static func grade(q): return "1f6a50" if q>=72 else ("b8752b" if q>=40 else "9e372b")

static func choice(u,x,y,w,label,options,chosen,code,off,mark=-1):
	u.txt(label,x,y,200,30,18)
	var step=w/options.size()
	for k in options.size():
		var on=chosen==k
		var b=u.btn(options[k],x+k*step,y+34,step-8,48,u.g.send.bind(C.ORDER+code+k),u.GREEN if on else "e2ebe3",16,off)
		if on: b.disabled=false
		if k==mark: u.box(x+k*step+step*.5-24,y+86,40,4,u.GOLD,2)

static func page(u):
	var g=u.g
	var s=g.state
	var unit=u.get_meta("station",0)
	var view=u.get_meta("station_view",0)
	u.header("Kaffeestation","Guter Kaffee bringt bessere Bewertungen und mehr Trinkgeld. Bohne, Mühle, Maschine und Einstellung zählen zusammen.")
	for i in 2: u.btn(["Espresso","Latte"][i],1010+i*168,147,160,46,show.bind(u,"station",i),u.INK if i==unit else "e2ebe3",18)
	for i in TABS.size(): u.btn(TABS[i],94+i*152,247,144,46,show.bind(u,"station_view",i),u.GREEN if i==view else "e2ebe3",18)
	quality(u,s,unit)
	match view:
		0: settings(u,s,unit)
		1: machines(u,s,unit)
		2: mills(u,s,unit)
		3: beans(u,s,unit)
		4: roast(u,s)

# The right column stays in place on every tab.
static func quality(u,s,unit):
	var q=C.quality(s,unit)
	u.box(870,247,474,455,u.PAPER,18)
	u.txt("Qualität je Tasse",896,262,250,34,20)
	u.txt(str(q),1200,254,118,56,40,grade(q),2)
	u.txt(C.word(q),896,294,300,30,18,grade(q))
	u.box(896,334,422,8,"dfe7e3",4)
	if q>0: u.box(896,334,4.22*q,8,grade(q),4)
	var rows=C.factors(s,unit)
	for i in rows.size():
		var v=rows[i][1]
		u.txt(rows[i][0],896,354+i*32,250,30,17,u.SOFT)
		u.txt("%+d"%v if v else "0",1200,354+i*32,118,30,18,"9e372b" if v<0 else (u.GREEN if v>0 else u.SOFT),2)
	var tip=C.tip(q)
	var stars=C.stars(q)
	u.txt("Trinkgeld %s   ·   Bewertung %s"%["+%d €"%tip if tip else "normal","+1 Stern" if stars>0 else ("−1 Stern" if stars<0 else "normal")],896,586,422,30,17,u.GREEN if tip or stars>0 else u.INK)
	u.txt(C.notes(s,unit),896,618,422,64,17,u.SOFT,0,true)

static func settings(u,s,unit):
	var off=!u.g.can_manage(4)
	u.box(94,309,760,393,u.PAPER,18)
	var auto=s.mill[unit]==3
	var known=s.mill[unit]>=2
	choice(u,118,322,720.,"Mahlgrad",C.GRIND,C.grind(s,unit),30+unit*5,off or auto,C.ideal_grind(s,unit) if known else -1)
	var hint="Die Mühle regelt den Mahlgrad selbst." if auto else ("Der goldene Strich zeigt den besten Mahlgrad." if known else ("Es regnet, mahle etwas gröber als sonst." if s.weather==2 else "Zu bitter heißt gröber, zu sauer heißt feiner."))
	u.txt(hint,318,322,512,30,16,u.SOFT,2)
	choice(u,118,428,440.,"Kaffeemenge",C.DOSE,s.dose[unit],40+unit*3,off)
	if unit: choice(u,118,534,440.,"Milchschaum",C.FOAM,s.foam,50,off)
	u.Preview.dish(u,unit,625,418,150)
	u.btn("Eigenes Rezept abstimmen",580,572,250,44,func():
		u.set_meta("blend",unit)
		u.g.menu("hausrezept"),"e2ebe3",16)
	advice(u,s,unit,530 if !unit else 630)

# The next machine or grinder that makes this cup better, as a short way there.
static func next_step(s,unit):
	var best=[]
	for group in [[C.MACHINES,"brewer","brewer_own",1],[C.MILLS,"mill","mill_own",2]]:
		for i in group[0].size():
			var e=group[0][i]
			var gain=e[3]-group[0][s[group[1]][unit]][3]
			if gain<=0: continue
			var own=s[group[2]][unit]&(1<<i)
			var cost=0 if own else e[2]
			if best.is_empty() or cost*best[2]<best[1]*gain: best=[e[0],cost,gain,group[3],e[1],i]
	return best

static func advice(u,s,unit,y):
	var step=next_step(s,unit)
	u.box(118,y,440 if y<600 else 712,160 if y<600 else 60,"eef4f0",12)
	if step.is_empty():
		u.txt("Bessere Geräte gibt es nicht. Jetzt zählen Bohne und Einstellung.",136,y+6,400 if y<600 else 676,48,16,u.SOFT,0,true)
		return
	var text="Schon gekauft" if step[1]==0 else ("Ab Level %d"%step[4] if u.P.rank(s)<step[4] else u.look.grouped(step[1])+" €")
	if y<600:
		var model=load("res://produkte/bar/%s%s.scn"%["Siebtraeger" if step[3]==1 else "Muehle",str(step[5]) if step[5] else ""]).instantiate()
		u.Preview.draw(u,model,126,y+10,140,140,.33 if step[3]==1 else -.12,1.25 if step[3]==1 else .9,-.5,.2)
		u.txt(step[0],284,y+12,262,32,20)
		u.txt("Geschmack %+d"%step[2]+"   ·   "+text,284,y+46,262,30,16,u.SOFT)
		u.btn("Ansehen",284,y+100,256,44,show.bind(u,"station_view",step[3]),u.GREEN,17)
	else:
		u.txt(step[0],136,y+4,260,52,19)
		u.txt("Geschmack %+d"%step[2]+"   ·   "+text,400,y+4,250,52,16,u.SOFT)
		u.btn("Ansehen",664,y+9,152,42,show.bind(u,"station_view",step[3]),u.GREEN,17)

static func offers(u,s,unit,list,chosen,owned,code,lines,scene):
	var g=u.g
	var level=u.P.rank(s)
	for i in list.size():
		var x=94+i%2*384
		# Six machines share the space of four grinders, their button sits below the picture.
		var tight=list.size()>4
		var y=309+int(i/2)*(133 if tight else 200)
		var e=list[i]
		var has=s[owned][unit]&(1<<i)
		var on=s[chosen][unit]==i
		var order=C.ORDER+code+unit*4+i if i<4 else C.ORDER+8+unit+(i-4)*10
		var push=Rect2(x+10,y+88,146,32) if tight else Rect2(x+14,y+140,348,44)
		u.box(x,y,376,126 if tight else 193,u.PAPER,18)
		var model=load("res://produkte/bar/%s%s.scn"%[scene,"" if i==0 else str(i)]).instantiate()
		u.Preview.draw(u,model,x+(16 if tight else 8),y+(2 if tight else 10),128,88 if tight else 122,.33 if scene=="Siebtraeger" else -.12,1.45 if scene=="Siebtraeger" else .9,-.5,.2)
		u.txt(e[0],x+(166 if tight else 144),y+10,206 if tight else 226,32,18 if tight else 19)
		u.txt(lines.call(e),x+(166 if tight else 144),y+42,206 if tight else 224,78 if tight else 92,14 if tight else 15,u.SOFT,0,true)
		var why="" if has else ("Ab Level %d"%e[1] if level<e[1] else ("%d € fehlen"%(e[2]-s.money) if s.money<e[2] else ""))
		if on: u.txt("In Betrieb",push.position.x,push.position.y,push.size.x,push.size.y,16 if tight else 18,u.GREEN,1)
		else: u.btn(why if why else ("Anschließen" if has else "Kaufen   ·   %s €"%u.look.grouped(e[2])),push.position.x,push.position.y,push.size.x,push.size.y,g.send.bind(order),u.GREEN,14 if tight else 17,why!="" or !g.can_manage(4) or s.jobs[unit]>0)

static func machines(u,s,unit):
	offers(u,s,unit,C.MACHINES,"brewer","brewer_own",0,func(e):
		return "Geschmack %+d · Tempo %d %%\n%d Tassen · Strom +%d €/Tag\n%s"%[e[3],roundi(100./e[4]),e[8],e[5],u.tr("Stellt sich selbst ein") if e==C.MACHINES[C.AUTOMAT] else u.tr("Verschleiß %d %% · %d Min.")%[e[6],e[7]]],"Siebtraeger")

static func mills(u,s,unit):
	offers(u,s,unit,C.MILLS,"mill","mill_own",10,func(e): return "Geschmack %+d\n%s"%[e[3],e[4]],"Muehle")

static func beans(u,s,unit):
	var level=u.P.rank(s)
	for i in C.BEANS.size():
		var e=C.BEANS[i]
		var y=309+i*79
		var on=s.bean[unit]==i
		var own=i==C.HOUSE
		u.box(94,y,760,71,u.PAPER,16)
		u.txt(e[0],116,y+8,230,30,19)
		u.txt(e[6] if !own or !s.roaster else "%d Portionen · %s"%[s.roast[0],C.ROASTS[s.roast[2]]],116,y+37,300,26,15,u.SOFT)
		u.txt("Geschmack %+d"%(s.roast[1] if own else e[3]),420,y+8,200,28,16,u.GREEN)
		u.txt("Kein Aufpreis" if e[2]==0 else ("%+d Cent je Tasse"%e[2]),420,y+37,200,26,15,u.SOFT)
		var why="Ab Level %d"%e[1] if level<e[1] else ("Röster fehlt" if own and !s.roaster else ("Erst rösten" if own and s.roast[0]<=0 else ""))
		if on: u.txt("In der Mühle",640,y+12,198,46,17,u.GREEN,1)
		else: u.btn(why if why else "Auswählen",640,y+12,198,46,u.g.send.bind(C.ORDER+20+unit*5+i),u.GREEN,17,why!="" or !u.g.can_manage(4))

static func roast(u,s):
	var g=u.g
	u.box(94,309,760,393,u.PAPER,18)
	u.Preview.draw(u,load("res://produkte/bar/Roester.scn").instantiate(),106,322,250,300,.95,2.5,.5,.2)
	if !s.roaster:
		var why="Ab Level %d"%C.ROASTER[0] if u.P.rank(s)<C.ROASTER[0] else ("Lagerhalle fehlt" if !(s.winter.fit&16) else ("%d € fehlen"%(C.ROASTER[1]-s.money) if s.money<C.ROASTER[1] else ""))
		u.txt("Trommelröster",380,326,450,40,26)
		u.txt("Röste 40 Portionen für %d €. Wer die Bohnen im richtigen Moment ablässt, bekommt den besten Kaffee im Kiez. Der Röster steht in der Lagerhalle."%C.ROAST_PRICE,380,376,450,130,18,u.SOFT,0,true)
		u.btn(why if why else "Kaufen   ·   %s €"%u.look.grouped(C.ROASTER[1]),380,628,450,54,g.send.bind(C.ORDER+60),u.GREEN,19,why!="" or !g.can_manage(4))
		return
	var state=C.roast_state(s)
	if state<0:
		u.txt("Neue Röstung",380,326,450,40,26)
		u.txt("40 Portionen · %d € · Vorrat %d, Geschmack %+d"%[C.ROAST_PRICE,s.roast[0],s.roast[1]],380,368,450,32,17,u.SOFT)
		for k in 3:
			var y=412+k*66
			u.btn("%s   ·   %d Minuten"%[C.ROASTS[k],int(C.ROAST_TIME[k])],380,y,450,56,g.send.bind(C.ORDER+62+k),["b98552","7a4a2a","3c2418"][k],19,!g.can_manage(1) or s.money<C.ROAST_PRICE)
	else:
		var kind=s.roasting[0]
		u.txt("%s · Trommel läuft"%C.ROASTS[kind],380,326,450,40,26)
		u.txt("Lass die Bohnen ab, sobald der Balken im grünen Feld steht.",380,372,450,56,18,u.SOFT,0,true)
		# The scale ends where the beans burn.
		var full=C.ROAST_TIME[kind]+C.ROAST_BURNT
		u.box(380,448,450,34,"dfe7e3",10)
		u.box(380+450.*(C.ROAST_TIME[kind]-2.)/full,448,450.*4./full,34,"63b58f",6)
		u.box(380+450.*clampf((s.time-s.roasting[1])/full,0.,.99),440,5,50,u.INK,2)
		u.btn("Bohnen ablassen",380,510,450,64,g.send.bind(C.ORDER+65),u.GREEN,21,!g.can_manage(1))
	if s.roaster>1: u.txt("Die Steuerung stoppt von selbst.",380,640,450,40,17,u.GREEN)
	else:
		var why="Ab Level %d"%C.COMPUTER[0] if u.P.rank(s)<C.COMPUTER[0] else ("%d € fehlen"%(C.COMPUTER[1]-s.money) if s.money<C.COMPUTER[1] else "")
		u.btn(why if why else "Automatische Steuerung   ·   %d €"%C.COMPUTER[1],380,628,450,54,g.send.bind(C.ORDER+61),"e2ebe3",17,why!="" or !g.can_manage(4))
