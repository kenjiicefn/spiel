extends RefCounted

var page=0
var live=[]
var rows=[]
var indicator
var cooldown=0.
const PER_PAGE=7

func turn(u,direction):
	page+=direction
	update(u,1.)

func show_page(u):
	page=0
	live.clear()
	rows.clear()
	u.box(70,49,1300,698,u.BG,16)
	u.txt("Terminalbons",107,63,560,60,34)
	u.tab("‹  Team-PC",1001,73,170,45,"teamroom")
	u.btn("Schließen",1184,73,150,45,u.g.resume,u.INK,17)
	for i in 4:
		var x=105+i*310
		u.box(x,140,298,166,u.INK,10)
		live.append([u.txt("",x+16,150,270,33,19,u.GOLD),u.txt("",x+16,186,270,59,17,u.PAPER,0,true),u.txt("",x+16,253,270,37,17,u.MINT)])
	u.txt("Letzte Bestellungen",107,316,480,53,24)
	indicator=u.txt("",880,319,228,48,17,u.SOFT,2)
	u.btn("‹",1130,323,90,40,turn.bind(u,-1),u.INK,22)
	u.btn("›",1233,323,90,40,turn.bind(u,1),u.INK,22)
	var columns=[116,302,466,918,1204]
	var widths=[176,158,442,270,110]
	for j in 5: u.txt(["Tag und Uhrzeit","Platz und Bon","Artikel","Status","Summe"][j],columns[j],374,widths[j],30,15,u.SOFT,2 if j==4 else 0)
	for i in PER_PAGE:
		var y=408+44*i
		if i%2==0: u.box(105,y,1226,44,u.PAPER,5)
		var cells=[]
		for j in 5: cells.append(u.txt("",columns[j],y,widths[j],44,17,u.INK,2 if j==4 else 0))
		rows.append(cells)
	update(u,1.)

func update(u,dt):
	cooldown-=dt
	if cooldown>0.: return
	cooldown=.12
	var g=u.g
	var by_address={}
	for i in 4:
		var order=g.Lounge.receipt(g,i)
		if order: by_address[order.station]=order
	for i in 4:
		var address=["T1A","T1B","T2A","T2B"][i]
		var order=by_address.get(address,{})
		live[i][0].text=address+("    /    #"+str(order.number) if order else "")
		live[i][1].text=order.items if order else "Keine Bestellung"
		live[i][2].text="%s   ·   %d €"%[order.status,order.amount] if order else "—"
	var history=g.state.get("terminal_log",[])
	var pages=maxi(1,ceili(float(history.size())/PER_PAGE))
	page=clampi(page,0,pages-1)
	indicator.text="Seite %d / %d"%[page+1,pages] if history else "Noch keine Bons"
	for i in PER_PAGE:
		var index=page*PER_PAGE+i
		var text=["","","","",""]
		if index<history.size():
			var entry=history[index]
			text=["Tag %d   %02d:%02d"%[entry.day,int(entry.minute/60),entry.minute%60],"%s    #%s"%[entry.station,entry.number],entry.items,entry.status,"%d €"%entry.amount]
		for j in 5: rows[i][j].text=text[j]
