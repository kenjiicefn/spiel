extends RefCounted

const STORES=["Wohnwerk","Bauhof","Depot"]
static func lines(shop):
	var units={}
	for id in shop.cart: units[id]=units.get(id,0)+1
	return units

static func pass_info(shop):
	if !shop.has_method("refresh_boards") or shop.active_store<0: return []
	if shop.boards.size()<=shop.active_store: return []
	var info=shop.boards[shop.active_store].text.split("\n")
	if info.size()<2: return []
	if info[-1]=="Stempel erhalten": return [info[0],"Heute erledigt"]
	return [info[0],"  ·  ".join(info.slice(1))]

static func hud(u,shop,x):
	var look=u.look
	var amount=shop.total(shop.cart)
	var over=amount>u.g.state.money
	var units=lines(shop)
	var count=mini(4,units.size())
	var keys=units.keys()
	keys.reverse()
	var y=136.
	var w=look.RIGHT
	var saved=shop.saving(u.g.state.day,shop.cart)
	look.glass(Rect2(x,y,w,140+count*27+(22 if saved else 0)),20)
	look.put(STORES[shop.active_store],x+20,y+33,19,look.PAPER,190)
	look.put("%d / 12"%shop.cart.size(),x+w-20,y+33,16,look.MUTED,0.,2)
	for k in count:
		var id=keys[k]
		var row=y+63+27*k
		look.put("%d ×"%units[id],x+20,row,16,look.MUTED)
		look.put(shop.title(id),x+52,row,16,look.PAPER,w-140)
		look.put("%d €"%(units[id]*shop.cost(id)),x+w-20,row,16,look.PAPER,0.,2)
	var edge=y+50+count*27
	u.draw_line(Vector2(x+20,edge),Vector2(x+w-20,edge),Color(1.,1.,1.,.14))
	if saved:
		look.put("Tagesrabatt",x+20,edge+22,15,look.MINT)
		look.put("−%d €"%saved,x+w-20,edge+22,15,look.MINT,0.,2)
		edge+=22
	look.put("Geld fehlt" if over else "Gesamt",x+20,edge+31,18,look.RED if over else look.PAPER)
	look.put("%d €"%amount,x+w-20,edge+34,26,look.RED if over else look.GOLD,0.,2,u.TITLE)
	var left=x+20.
	for e in [["C","Korb öffnen"],["G","Letztes zurück"]]:
		left+=look.keycap(u.g.controls.named(e[0]),left,edge+50,24.,false)+8.
		left+=look.put(e[1],left,edge+67,15,look.MUTED)+18.
	var info=pass_info(shop)
	if !info.is_empty():
		look.glass(Rect2(x,edge+98,w,64),15)
		look.put(info[0],x+20,edge+125,16,look.GOLD,w-40)
		look.put(info[1],x+20,edge+148,14,look.MUTED,w-40)

static func limited(game,id):
	var shop=game.shops
	if shop.has_method("at_limit"): return shop.at_limit(id)
	return id<100 and game.build.count(game.state,id)+shop.cart.count(id)>=game.build.limit(game.state)

static func adjust(u,id,delta):
	var shop=u.g.shops
	if shop.pending or !shop.cart.has(id): return
	if delta<0:
		shop.cart.remove_at(shop.cart.rfind(id))
	elif shop.cart.size()<12 and u.g.can_manage(1):
		if limited(u.g,id): return
		shop.cart.append(id)
	if shop.cart.is_empty(): u.g.resume()
	else: u.refresh()

static func page(u):
	var game=u.g
	var shop=game.shops
	var units=lines(shop)
	var total=shop.total(shop.cart)
	u.box(145,48,1150,713,u.BG,22)
	u.txt(STORES[shop.active_store]+"    /    Einkaufskorb",186,78,770,58,32)
	u.btn("Weiter einkaufen",1003,82,250,51,game.resume,u.INK,18)
	u.txt("Mengen ändern und an der Ladenkasse mit E bezahlen. Bis dahin wird nichts abgebucht.",186,147,1056,38,19,u.SOFT)
	var k=0
	for id in units:
		var x=185+545*int(k/6)
		var y=205+68*(k%6)
		u.box(x,y,526,59,u.PAPER,9)
		if id<0:
			var paint=shop.shade(id)
			u.box(x+13,y+15,19,29,game.build.PAINT[paint],5)
			u.txt(shop.title(shop.base_kind(id)).split(" · ")[0],x+42,y+3,196,26,16)
			u.txt(game.build.FINISHES[paint],x+42,y+28,196,25,15,u.SOFT)
		else: u.txt(shop.title(id),x+12,y+5,226,49,17)
		u.btn("−",x+245,y+8,43,43,adjust.bind(u,id,-1),u.INK,21)
		u.txt(str(units[id]),x+288,y+7,49,45,19,u.INK,1)
		var full=shop.cart.size()>=12 or limited(game,id)
		u.btn("+",x+337,y+8,43,43,adjust.bind(u,id,1),u.GREEN,21,full or !game.can_manage(1))
		u.txt("%d €"%(units[id]*shop.cost(id)),x+388,y+7,122,44,19,u.GREEN,2)
		k+=1
	var info=pass_info(shop)
	if !info.is_empty():
		u.txt(info[0]+"     "+info[1],188,607,701,22,15,u.GREEN)
		u.txt("Jeder 5. Stempel bringt 12 XP",895,607,351,22,15,u.SOFT,2)
	u.box(185,631,1070,91,u.INK,12)
	u.txt("%d / 12   ·   %d €"%[shop.cart.size(),total],207,647,405,54,24,u.GOLD)
	var saved=shop.saving(game.state.day,shop.cart)
	if saved: u.txt("Tagesrabatt   −%d €"%saved,578,647,278,54,19,u.MINT)
	var balance=game.state.money-total
	u.txt(("Verbleiben   %d €"%balance) if balance>=0 else ("Es fehlen   %d €"%-balance),627,647,597,54,21,u.MINT if balance>=0 else "ff9478",2)
