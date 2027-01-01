extends RefCounted
# Living: five homes on the left, the chosen one on the right. Also the newspaper,
# the contract and the quiet card that is shown at home.
const H=preload("res://spielsystem/zuhause.gd")
const SERIF=preload("res://fonts/serif.ttf")
const PATH="res://stadt/wohnungen/"
# Height of the middle, span, turn and tilt of each piece in its small picture.
const VIEW=[[.5,2.9,.55,.5],[1.05,3.1,.5,.35],[1.05,3.,.5,.35],[.5,2.9,.5,.45],[.55,2.2,.5,.45],[1.05,2.7,.5,.3],[.95,2.3,.3,.2],[0.,2.9,.35,.95]]
const SPAN=[[.32,1.],[-.05,3.],[.05,1.5],[1.1,3.],[.5,1.7],[.55,2.],[.55,2.2],[1.3,2.6],[1.3,3.4],[1.35,3.5],[1.,3.1],[1.1,3.3],[.45,2.9],[.9,3.],[1.15,3.3],[0.,1.],[.85,2.],[1.02,2.5],[.95,2.5],[.45,2.7],[.55,2.3],[1.2,2.9],[.62,2.6],[.5,4.7],[.95,3.4]]
# Where the picture of a whole home is taken from: x, z, turn, pitch.
const EYE=[[2.7,2.9,.78,-.12],[3.6,3.6,.78,-.1],[5.3,4.6,.72,-.08],[5.6,3.4,.9,-.08],[7.6,5.6,.84,-.08]]

static func show(u,key,value):
	if key=="home_at": u.set_meta("home_look",false)
	u.set_meta(key,value)
	u.refresh()

static func model(name):
	var part=MeshInstance3D.new()
	part.mesh=load(PATH+name+".res")
	part.material_override=preload("res://kern/farbe.gd").coat()
	return part

static func euro(u,v): return u.look.grouped(v)+" €"

static func page(u):
	var g=u.g
	var s=g.state
	var at=H.data(s).at
	var shown=clampi(u.get_meta("home_at",at),0,4)
	u.header("Zuhause","Wer gut wohnt, gut isst und gut schläft, arbeitet am nächsten Tag schneller.")
	u.txt("Arbeitsqualität heute",900,142,300,26,16,u.SOFT,2)
	u.txt("%d %%"%H.form(s),1214,136,130,40,29,tone(u,H.form(s)),2)
	u.meter(1010,182,334,tone(u,H.form(s)),H.form(s)/100.)
	for h in 5:
		var y=240+h*98
		var on=h==shown
		u.btn("",94,y,318,89,show.bind(u,"home_at",h),u.INK if on else u.PAPER,17).tooltip_text=H.HOMES[h][0]
		u.txt(H.HOMES[h][0],112,y+9,284,32,21,u.PAPER if on else u.INK)
		u.txt(H.HOMES[h][1],112,y+38,284,22,14,"b5d5c9" if on else u.SOFT)
		u.txt("Hier wohnst du" if h==at else ("Gehört dir" if H.owned(s,h) else euro(u,H.HOMES[h][3])),112,y+60,170,22,15,u.GOLD if on else u.GREEN)
		if !H.owned(s,h): u.txt("Ab Stufe %d"%H.HOMES[h][2],262,y+60,134,22,15,"b5d5c9" if on else u.SOFT,2)
	u.box(430,240,914,481,u.PAPER,16)
	if str(u.get_meta("home_look",""))=="zock": gaming(u,s)
	elif shown==at and !u.get_meta("home_look",false): furnish(u,s)
	else: estate(u,s,shown)

static func tone(u,v): return u.GREEN if v>=60 else ("b8752b" if v>=40 else "9e372b")

static func furnish(u,s):
	var g=u.g
	var h=H.data(s).at
	u.txt(H.HOMES[h][0],456,250,330,44,27)
	u.txt(H.WORDS[h],456,290,470,26,16,u.SOFT)
	u.btn("Nach Hause gehen" if !g.home.inside() else "Du bist zu Hause",1116,250,204,42,g.home.visit,u.GOLD,18,g.home.inside())
	u.btn("Ansehen",1002,250,106,42,show.bind(u,"home_look",true),"e2ebe3",17)
	u.btn("Zockerecke",740,250,140,42,show.bind(u,"home_look","zock"),u.GREEN,17)
	if H.data(s).get("post",{}): u.btn("Briefe",888,250,106,42,drawer.bind(u),"e2ebe3",17)
	for k in 8:
		var x=450+k%4*221
		var y=326+k/4*128
		var now=H.grade(s,k)
		u.box(x,y,213,120,"f0f4f4",12)
		var view=VIEW[k]
		u.Preview.draw(u,model(H.MODELS[k]+str(now)),x+4,y+4,84,76,view[0],view[1],view[2],view[3])
		u.txt(H.GRADES[now][k],x+87,y+6,124,44,14,u.INK,0,true)
		for i in H.HOMES[h][5]+1: u.box(x+91+i*25,y+58,21,6,u.GREEN if i<=now else "d3dcd9",3)
		var why=H.refusal_item(s,k)
		var next=mini(H.data(s).items[k]+1,3)
		u.btn(why if why else "%s   %s"%[u.tr(H.GRADES[next][k]),euro(u,H.COST[k][next])],x+7,y+82,199,32,g.send.bind(H.ORDER+10+k),u.GREEN if why=="" else "e2ebe3",13,why!="" or !g.can_manage(1)).clip_text=true
	var extras=H.extras_of(h)
	for k in 5:
		var n=extras[k]
		var x=450+k*177
		u.box(x,584,170,123,"f0f4f4",12)
		u.Preview.draw(u,model(H.ART[n]),x+4,588,76,78,SPAN[n][0],SPAN[n][1],.45,.3)
		u.txt(H.EXTRAS[n][0],x+82,590,84,72,14,u.INK,0,true)
		var why=H.refusal_extra(s,n)
		u.btn(why if why else euro(u,H.EXTRAS[n][1]),x+7,670,156,31,g.send.bind(H.extra_order(n)),u.GREEN if why=="" else "e2ebe3",14,why!="" or !g.can_manage(1)).clip_text=true

# The gaming corner: what stands there on the left, the five parts on the right.
static func gaming(u,s):
	var g=u.g
	var z=H.corner(s)
	var own=H.parts(s)
	u.txt("Zockerecke",456,250,330,44,27)
	u.txt("Ein paar Runden Kiezkurier machen den Kopf frei, der Stream bringt Sponsoren.",456,290,580,26,15,u.SOFT)
	u.btn("Möbel",1194,250,126,42,show.bind(u,"home_look",false),"e2ebe3",17)
	u.btn("Losspielen",1040,250,146,42,begin.bind(u),u.GOLD,18,!H.can_play(s) or !g.home.inside())
	u.box(450,330,410,286,"1d2230",14)
	if own.max()==0: u.txt("Noch leer. Rechner, Bildschirm und Tastatur reichen für die erste Runde.",490,436,330,80,18,"c9cede",1,true)
	else: corner_view(u,own,z.tone,450,330,410,286)
	u.txt("Lichtfarbe",456,626,130,26,15,u.SOFT)
	for k in 6:
		var tone=g.home.Corner.TONES[k]
		var on=z.tone==k
		u.box(592+k*45,624,38,30,u.INK if on else "f0f4f4",10)
		u.btn("",595+k*45,627,32,24,g.send.bind(H.ORDER+110+k),tone if tone else "e8e4da",12,!g.can_manage(1)).tooltip_text=H.COLORS[k]
		if tone=="":
			for i in 5: u.box(598+k*45+i*5.4,631,5.4,16,g.home.Corner.TONES[i],0)
	var facts=[["Rekord",u.look.grouped(z.best)],["Follower",u.look.grouped(z.fans)],["Sponsoren am Tag",euro(u,H.sponsors(s))]]
	for i in 3:
		u.txt(facts[i][0],456+i*136,662,132,22,14,u.SOFT)
		u.txt(facts[i][1],456+i*136,680,132,32,21,u.INK)
	for k in 5:
		var y=330+k*76
		u.box(872,y,458,70,"f0f4f4",12)
		u.txt(H.CORNER[k],888,y+5,250,22,14,u.SOFT)
		u.txt(H.GEAR[k][own[k]-1] if own[k] else "Noch nichts",888,y+23,250,26,16,u.INK if own[k] else u.SOFT).clip_text=true
		for i in H.room_for(H.data(s).at): u.box(888+i*29,y+54,25,6,u.GREEN if i<own[k] else "d3dcd9",3)
		var why=H.refusal_part(s,k)
		var next=mini(z.parts[k],3)
		if z.parts[k]<4 and why!="Erst umziehen": u.txt(H.GEAR[k][next],1144,y+5,178,22,13,u.SOFT,1).clip_text=true
		u.btn(why if why else euro(u,H.PRICE[k][next]),1144,y+27,178,35,g.send.bind(H.ORDER+104+k),u.GREEN if why=="" else "e2ebe3",15,why!="" or !g.can_manage(1))

static func begin(u):
	u.g.resume()
	u.g.home.to_corner()

static func corner_view(u,own,tone,x,y,w,h):
	var holder=SubViewportContainer.new()
	holder.mouse_filter=Control.MOUSE_FILTER_IGNORE
	u.place(holder,x,y,w,h)
	var view=SubViewport.new()
	view.size=Vector2i(w,h)
	view.own_world_3d=true
	view.render_target_update_mode=SubViewport.UPDATE_WHEN_VISIBLE if tone==5 else SubViewport.UPDATE_ONCE
	view.msaa_3d=Viewport.MSAA_4X
	holder.add_child(view)
	var art=u.g.home.Corner.build(own,tone)
	view.add_child(art)
	if art.has_meta("screen"):
		var game=u.g.home.Arcade.new()
		view.add_child(game)
		game.setup(own[1]-1,2,H.corner(u.g.state).best)
		art.get_meta("screen").set_shader_parameter("picture",game.get_texture())
		if !own[0]: art.get_meta("screen").set_shader_parameter("dark",1.)
		# The small picture needs the big one first.
		view.render_target_update_mode=SubViewport.UPDATE_WHEN_VISIBLE
	var air=WorldEnvironment.new()
	air.environment=Environment.new()
	air.environment.background_mode=Environment.BG_COLOR
	air.environment.background_color=Color("1d2230")
	view.add_child(air)
	for e in [[Vector3(1.9,2.3,2.6),2.6,"ffe6c4"],[Vector3(-2.,1.9,1.9),1.9,"b9c8ff"]]:
		var lamp=OmniLight3D.new()
		view.add_child(lamp)
		lamp.position=e[0]
		lamp.omni_range=8.
		lamp.light_energy=e[1]
		lamp.light_color=Color(e[2])
	var camera=Camera3D.new()
	view.add_child(camera)
	var big=own[1]>2 or own[4]>2
	camera.fov=60
	camera.position=Vector3(1.7,1.75,4.1) if big else Vector3(1.3,1.5,3.2)
	camera.look_at(Vector3(.12,.98 if big else .68,.3))
	camera.current=true

static func estate(u,s,h):
	var g=u.g
	var at=H.data(s).at
	u.txt(H.HOMES[h][0],456,250,420,44,27)
	u.txt(H.WORDS[h],456,290,560,26,16,u.SOFT)
	scene(u,s,h,448,328,560,378)
	var rows=[["Wohnkomfort","+%d"%H.HOMES[h][6]],["Nebenkosten am Tag",euro(u,H.HOMES[h][4])],["Möbel bis",["","Ordentlich","Schön","Luxus"][H.HOMES[h][5]]]]
	for i in rows.size():
		u.txt(rows[i][0],1030,332+i*38,190,32,17,u.SOFT)
		u.txt(rows[i][1],1180,332+i*38,140,32,18,u.INK,2)
	u.txt("Nur hier möglich",1030,446,290,26,15,u.SOFT)
	var extras=H.extras_of(h)
	for k in 5:
		u.txt(H.EXTRAS[extras[k]][0],1030,472+k*26,200,26,16).clip_text=true
		u.txt(euro(u,H.EXTRAS[extras[k]][1]),1210,472+k*26,110,26,15,u.SOFT,2)
	if h==at:
		u.btn("Einrichten",1030,646,290,56,show.bind(u,"home_look",false),u.GOLD,19)
		return
	u.txt("Deine Möbel ziehen mit um.",1030,612,290,30,15,u.SOFT)
	var why=H.refusal(s,h)
	u.btn(why if why else ("Umziehen" if H.owned(s,h) else "Kaufen   ·   "+euro(u,H.HOMES[h][3])),1030,646,290,56,move.bind(u,h),u.GREEN,19,why!="" or !g.can_manage(1))

static func move(u,h):
	u.set_meta("home_look",false)
	u.g.send(H.ORDER+h)
	u.refresh()

# One picture of the furnished rooms, taken with the player's own furniture.
static func scene(u,s,h,x,y,w,d):
	var holder=SubViewportContainer.new()
	holder.mouse_filter=Control.MOUSE_FILTER_IGNORE
	u.place(holder,x,y,w,d)
	var view=SubViewport.new()
	view.size=Vector2i(w,d)
	view.own_world_3d=true
	view.transparent_bg=true
	view.render_target_update_mode=SubViewport.UPDATE_ONCE
	view.msaa_3d=Viewport.MSAA_4X
	holder.add_child(view)
	var plan=load(PATH+"Wohnung%d.res"%h).get_meta("plan")
	view.add_child(model("Wohnung%d"%h))
	var outside=model("Aussicht%d"%h)
	var light=ShaderMaterial.new()
	light.shader=preload("res://stadt/ausblick.gdshader")
	outside.material_override=light
	view.add_child(outside)
	for k in 8:
		var part=model(H.MODELS[k]+str(mini(H.data(s).items[k],H.HOMES[h][5])))
		view.add_child(part)
		part.position=Vector3(plan.slots[k][0],0,plan.slots[k][1])
		part.rotation.y=plan.slots[k][2]
	var extras=H.extras_of(h)
	for k in 5:
		if !H.has_extra(s,extras[k]): continue
		var part=model(H.ART[extras[k]])
		view.add_child(part)
		part.position=Vector3(plan.extras[k][0],plan.extras[k][1],plan.extras[k][2])
		part.rotation.y=plan.extras[k][3]
	for e in plan.lamps:
		var lamp=OmniLight3D.new()
		view.add_child(lamp)
		lamp.position=Vector3(e[0],e[1],e[2])
		lamp.omni_range=7.5
		lamp.light_energy=e[3]*1.1
		lamp.light_color=Color(e[4])
	var air=WorldEnvironment.new()
	air.environment=Environment.new()
	air.environment.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	air.environment.ambient_light_color=Color("fff1dc")
	air.environment.ambient_light_energy=.55
	view.add_child(air)
	var camera=Camera3D.new()
	view.add_child(camera)
	camera.fov=68
	camera.position=Vector3(EYE[h][0],1.75,EYE[h][1])
	camera.rotation=Vector3(EYE[h][3],EYE[h][2],0)
	camera.current=true

# ------------------------------------------------------------ the story

static func write(u,text,x,y,w,h,size,tint="2b2620",align=0,wrap=false):
	var label=u.txt(text,x,y,w,h,size,tint,align,wrap)
	label.add_theme_font_override("font",SERIF)
	label.add_theme_font_size_override("font_size",size)
	return label

static func rule(u,x,y,w,h=1): u.box(x,y,w,h,"2b2620",0)

# The morning paper, one advertisement is circled in red.
static func paper(u):
	u.box(262,58,916,700,"efe7d3",4)
	write(u,"Kiez-Anzeiger",292,76,856,74,54,"2b2620",1)
	rule(u,292,152,856,2)
	write(u,"Kleinanzeigen",292,156,300,28,17)
	write(u,"Ausgabe Lindenviertel",848,156,300,28,17,"2b2620",2)
	rule(u,292,186,856)
	var small=[
		["Zu verschenken","Klavier, leicht verstimmt, vierter Stock ohne Aufzug."],
		["Katze gesucht","Hört auf Espresso. Oder auch nicht."],
		["Kellerzimmer","Trocken bei Sonnenschein. Nur an ruhige Leute."],
		["Nachhilfe","Milchschaum für Anfänger. Mitzubringen: Geduld."]]
	for i in 4:
		write(u,small[i][0],300,204+i*134,250,30,21)
		write(u,small[i][1],300,234+i*134,246,84,17,"4a443b",0,true)
		if i<3: rule(u,300,326+i*134,246)
	u.box(572,200,576,454,"c8402f",16)
	u.box(576,204,568,446,"f8f2e2",13)
	var front=Node3D.new()
	front.add_child(model("Leerstand"))
	front.get_child(0).position=Vector3(-.3,0,-6.3)
	u.Preview.draw(u,front,590,214,540,196,2.05,4.3,-.1,.06)
	write(u,"Ladenlokal zu verkaufen",600,418,520,46,31)
	write(u,"Lindenstraße, 84 m², große Fenster, Theke und alte Espressomaschine sind noch drin. Der Vorbesitzer hat aufgegeben. Sofort frei.",600,466,520,92,19,"4a443b",0,true)
	rule(u,600,566,520)
	write(u,"12.000 €",600,574,230,62,40,"a8321f")
	write(u,"Besichtigung heute, Frau Brandt wartet vor der Tür.",836,576,286,58,17,"4a443b",2,true)
	u.btn("Anzeige ausreißen",742,674,406,60,cut.bind(u),u.GREEN,20)
	u.btn("Weglegen",572,674,160,60,u.g.resume,"e2ebe3",18)

static func cut(u):
	var g=u.g
	g.set_meta("anzeige",true)
	g.resume()
	g.message("12.000 €. Genau so viel liegt in der Keksdose, und 60 € dazu.")
	g.sound.play("letter",.6)

# The contract for the shop.
static func contract(u):
	var g=u.g
	u.box(300,64,840,690,"f6f0e1",4)
	u.Preview.face(u,31,962,84,150,false,5)
	write(u,"Kaufvertrag",350,92,560,66,46)
	write(u,"Ladenlokal Lindenstraße 1, mit Theke, Backofen und Espressomaschine",350,160,590,56,20,"4a443b",0,true)
	rule(u,350,240,740)
	write(u,"„Der Letzte hat nach drei Monaten zugemacht. Ich sag’s Ihnen nur.“",350,252,740,40,20,"6b5a3c")
	var rows=[["Dein Erspartes",euro(u,H.SAVINGS),"2b2620"],["Kaufpreis","−"+euro(u,H.SHOP),"a8321f"],["Bleibt für Bohnen, Milch und Miete",euro(u,H.SAVINGS-H.SHOP),"2b2620"]]
	for i in 3:
		write(u,rows[i][0],350,312+i*52,480,44,23,"4a443b")
		write(u,rows[i][1],830,312+i*52,260,44,26,rows[i][2],2)
		if i==1: rule(u,350,414,740)
	write(u,"Gekauft wie gesehen. Die Wohnung bleibt, wie sie ist: feucht und umsonst. Ab heute verdienst du dein Geld selbst.",350,484,740,62,19,"4a443b",0,true)
	rule(u,350,628,330)
	write(u,"Unterschrift",350,632,330,26,16,"6b5a3c")
	u.btn("Unterschreiben",720,590,370,64,g.home.signed,u.GREEN,22)
	u.btn("Noch kurz überlegen",720,666,370,48,g.resume,"e2ebe3",17)

# The last letter turns the page: the same paper as on the first morning, now with
# the own shop on the front and somebody else's advertisement circled in red.
const ENDING=[[6,["Onkel Heinz hat das Geld aus der Keksdose nie zurückgenommen.","Onkel Heinz sitzt jeden Morgen um acht am selben Platz."]],
	[2,["Das Rezept von Emil Sanders Frau steht bis heute auf der Karte.","Emil Sander hat sein Rezept zurück und kommt trotzdem jeden Tag."]],
	[10,["An der Spüle steht R. Wenzel, früher Café Royal. Immer pünktlich.","R. Wenzel, früher Café Royal, trinkt hier abends den letzten Kaffee."]],
	[9,["Der Apfelbaum im Garten trägt.","Vom Gartenfest spricht die Straße noch immer."]]]
static func front(u):
	var g=u.g
	var s=g.state
	var told=H.Post.answered(s)
	if !told.has(11): return g.menu("")
	u.box(262,58,916,700,"efe7d3",4)
	write(u,"Kiez-Anzeiger",292,76,856,74,54,"2b2620",1)
	rule(u,292,152,856,2)
	write(u,"Titelseite",292,156,300,28,17)
	write(u,"Ausgabe Lindenviertel",848,156,300,28,17,"2b2620",2)
	rule(u,292,186,856)
	photo(u,292,200,560,260)
	write(u,"Aus dem Keller ganz nach oben",292,468,566,50,34)
	write(u,"Vor %d Tagen stand das Eckhaus in der Lindenstraße leer. Heute ist das %s aus dem Viertel nicht mehr wegzudenken: %s Bestellungen gingen seitdem über den Tresen."%[s.day,s.brand,u.look.grouped(s.sold)],292,520,560,84,19,"3c352b",0,true)
	var lines=[]
	for e in ENDING: if told.has(e[0]): lines.append(u.tr(e[1][told[e[0]][1]]))
	write(u," ".join(lines),292,606,560,136,18,"4a443b",0,true)
	u.box(874,200,1,540,"2b2620",0)
	var cat=s.get("cat",{}).get("home",0)>0
	var small=[
		["Katze gefunden" if cat else "Katze gesucht","Hört auf Espresso. Wohnt jetzt im Café." if cat else "Hört noch immer auf Espresso. Oder auch nicht."],
		["Klavier","Abgeholt. Der vierte Stock bedankt sich."],
		["Kellerzimmer","Vergeben, an eine ruhige Person mit großen Plänen."]]
	for i in 3:
		write(u,small[i][0],894,200+i*96,250,30,21)
		write(u,small[i][1],894,228+i*96,250,58,17,"4a443b",0,true)
		rule(u,894,290+i*96,254)
	# The red circle has moved on.
	u.box(886,500,270,166,"c8402f",16)
	u.box(890,504,262,158,"f8f2e2",13)
	write(u,"Ladenlokal gesucht",904,512,236,32,23)
	write(u,"Klein genügt, darf ranzig sein. 12.060 € liegen in einer Keksdose. Lina, 19.",904,546,236,106,18,"4a443b",0,true)
	u.btn("Weiter geht’s",886,682,270,56,u.g.resume,u.GREEN,20)

# The real shop as it stands right now, seen from across the street.
static func photo(u,x,y,w,d):
	var holder=SubViewportContainer.new()
	holder.mouse_filter=Control.MOUSE_FILTER_IGNORE
	u.place(holder,x,y,w,d)
	var view=SubViewport.new()
	view.size=Vector2i(w,d)
	view.render_target_update_mode=SubViewport.UPDATE_ONCE
	view.msaa_3d=Viewport.MSAA_4X
	view.world_3d=u.g.get_world_3d()
	holder.add_child(view)
	var camera=Camera3D.new()
	view.add_child(camera)
	camera.fov=60
	camera.position=Vector3(2.9,1.75,10.9)
	camera.look_at_from_position(camera.position,Vector3(-.9,2.6,5.),Vector3.UP)
	camera.current=true

# A letter, either the one on the mat or one from the drawer.
static func letter(u):
	var g=u.g
	var s=g.state
	var post=H.Post
	var told=post.answered(s)
	var known=told.keys()
	var fresh=post.open(s)
	if fresh>=0 and g.home.inside(): known.append(fresh)
	if known.is_empty(): return g.menu("")
	var at=g.get_meta("brief",-1)
	if !(at in known): at=known[-1]
	g.set_meta("brief",at)
	var e=post.LIST[at]
	u.box(300,64,840,690,"f6f0e1",4)
	u.Preview.draw(u,model(e[3]),900,80,206,196,({"Abwasch":.1,"Zeitung":.02,"Keksdose":.12,"Kueche1":1.05,"Heizluefter":.25,"Kleiderhaufen":.15}).get(e[3],.6),({"Abwasch":1.,"Kueche1":3.6,"Zeitung":.6,"Keksdose":.55,"Heizluefter":.8,"Kleiderhaufen":1.3,"Goldbar":3.2,"Kamin":2.8,"Bett1":3.6,"Schreibtisch2":2.2}).get(e[3],1.6),.5,.4)
	write(u,e[0],350,96,540,30,20,"6b5a3c")
	write(u,e[1],350,126,540,66,44)
	if told.has(at): write(u,"Beantwortet an Tag %d"%told[at][0],350,194,540,28,17,"6b5a3c")
	rule(u,350,284,740)
	write(u,e[2],350,304,740,226,24,"3c352b",0,true)
	if told.has(at):
		rule(u,350,560,740)
		var mine=e[4+told[at][1]]
		write(u,"Deine Antwort",350,572,740,26,17,"6b5a3c")
		write(u,mine[0],350,598,740,36,24)
		write(u,mine[2],350,636,740,30,19,"4a443b")
		if at==11: u.btn("Zeitung aufschlagen",720,690,190,44,g.menu.bind("titelseite"),u.GREEN,16)
	else:
		for k in 2:
			var option=e[4+k]
			var cost=post.Stories.price(g,s,option)
			var why=post.refusal(g,s,at,k)
			var button=u.btn(option[0],350+k*375,566,365,62,answer.bind(u,at,k),u.GREEN if why=="" else "e2ebe3",19,why!="" or !g.can_manage(1))
			button.clip_text=true
			write(u,why if why else (euro(u,cost) if cost else "Kostet nichts"),350+k*375,632,365,28,17,"6b5a3c",1)
	var place=known.find(at)
	if known.size()>1:
		u.btn("Älterer Brief",350,690,170,44,turn.bind(u,known[maxi(0,place-1)]),"e2ebe3",16,place==0)
		u.btn("Neuerer Brief",530,690,170,44,turn.bind(u,known[mini(known.size()-1,place+1)]),"e2ebe3",16,place==known.size()-1)
	u.btn("Weglegen",920,690,170,44,g.resume,"e2ebe3",16)

static func turn(u,id):
	u.g.set_meta("brief",id)
	u.refresh()

static func answer(u,id,k):
	u.g.sound.play("letter",.6)
	u.g.send(H.ORDER+H.Post.FIRST+id*2+k)
	if id==11 and H.Post.answered(u.g.state).has(11): u.g.menu("titelseite")
	else: u.refresh()

static func drawer(u):
	u.g.set_meta("brief",-1)
	u.g.menu("brief")

# The bar of an evening task: three moves, the golden field and the running marker.
static func moves(u,home):
	var look=u.look
	var beat=home.get("beat")
	if home.busy<0 or beat==null or beat.is_empty(): return
	var t=home.goals[home.busy][5]-40
	look.glass(Rect2(500,560,440,118),20)
	look.put(home.MOVES[t][beat[0]],526,600,24,look.PAPER,290)
	look.put("E",914,600,20,look.GOLD,0.,2,u.TITLE)
	look.fill(Rect2(526,622,388,16),Color(1,1,1,.13),8)
	look.fill(Rect2(526+388*(home.FIELD[beat[0]]-home.SPAN),622,388*home.SPAN*2,16),Color(look.GOLD,.9),8)
	look.fill(Rect2(523+388*beat[1],614,6,32),Color("9fe0b8") if beat[3]>0. else (Color("e88b76") if beat[3]<0. else Color.WHITE),3)
	for k in 3: look.fill(Rect2(526+k*24,654,18,5),look.GOLD if k<beat[2] else Color(1,1,1,.2),2)

# ------------------------------------------------------------ over the running game

# Dart, pinball and pool: points on the left, who to beat on the right.
static func table(u,t,k):
	var look=u.look
	var s=u.g.state
	var best=H.sport(s).best[k]
	look.glass(Rect2(24,24,300,142),20)
	look.put(H.GAMES[k][0],46,58,19,look.MUTED,256)
	look.put(look.grouped(t.score),46,106,42,look.PAPER,256,0,u.TITLE)
	var facts=t.facts()
	look.put(facts[0],46,146,16,look.PAPER,140)
	look.put(facts[1],302,146,16,look.GOLD,130,2)
	look.glass(Rect2(1116,24,300,142),20)
	for i in 3:
		var e=H.GAMES[k][2][2-i]
		var beaten=maxi(best,t.score)>=e[1]
		look.put(e[0],1138,54+i*26,16,look.GOLD if beaten else look.PAPER,150)
		look.put(look.grouped(e[1]),1394,54+i*26,16,look.GOLD if beaten else look.PAPER,0.,2)
	look.fill(Rect2(1138,122,256,1),Color(1,1,1,.16),0)
	look.put("Dein Rekord",1138,148,16,look.MUTED,150)
	look.put(look.grouped(best),1394,148,16,look.PAPER,0.,2)
	if t.note_time>0. and t.mode=="run":
		var wide=look.wide(u.tr(t.note),30,u.TITLE)+64.
		look.glass(Rect2(720-wide*.5,98,wide,62),18)
		look.put(t.note,720,140,30,look.GOLD,0.,1,u.TITLE)
	if t.mode!="run":
		look.glass(Rect2(500,640,440,104),20)
		look.put("Bereit?" if t.mode=="title" else look.grouped(t.score),720,684,30,look.GOLD,0.,1,u.TITLE)
		look.put(u.g.controls.named(u.tr("E   ·   Noch eine Runde" if t.mode=="over" else "E   ·   Anfangen")+"        "+u.tr("Esc   ·   Aufhören")),720,722,17,look.PAPER,0.,1)
	else:
		var keys=u.g.controls.keys
		var line=u.tr(t.keys())
		if "%s" in line: line=line%[OS.get_keycode_string(keys[2]),OS.get_keycode_string(keys[3])]
		line=u.g.controls.named(line)
		var wide=look.wide(line,17)+56.
		look.glass(Rect2(720-wide*.5,744,wide,42),14)
		look.put(line,720,771,17,look.PAPER,0.,1)
	if k==2 and t.held>=0.:
		look.glass(Rect2(560,690,320,34),12)
		look.bar(576,703,288,8,t.power,look.GOLD)
	if k==1 and t.held>=0. and t.waiting:
		look.glass(Rect2(560,690,320,34),12)
		look.bar(576,703,288,8,t.pull(),look.GOLD)

static func hud(u):
	var g=u.g
	if g.home.sitting:
		if g.home.get("table")!=null: table(u,g.home.table,g.home.match_no)
		return
	var s=g.state
	var look=u.look
	var home=g.home
	if home.wake>=0.:
		if home.line!="":
			var wide=look.wide(u.tr(home.line),22)+64.
			look.glass(Rect2(720-wide*.5,610,wide,58),18)
			look.put(home.line,720-wide*.5+32,646,22,look.PAPER)
		look.put("F1   Vorgeschichte überspringen",1416,790,15,look.MUTED,0.,2)
		return
	if home.story()<3:
		var task=home.task()
		look.glass(Rect2(24,24,372,104),20)
		look.put(task[0],46,62,22,look.PAPER,328)
		look.put(task[1],46,94,17,look.GOLD,328)
		look.put("F1   Vorgeschichte überspringen",1416,790,15,look.MUTED,0.,2)
		if home.story()>0: look.put(look.grouped(s.money)+" €",1416,58,26,look.GOLD,0.,2,u.TITLE)
	else:
		var rest=H.rested(s)
		var open=0
		for t in H.TASKS.size(): open+=int(!H.did(s,t))
		look.glass(Rect2(24,24,372,118),20)
		if H.evening(s):
			look.put("Feierabend",46,60,22,look.PAPER,200)
			look.put("%d %%"%rest,374,60,24,look.GOLD,0.,2,u.TITLE)
			look.put("Arbeitsqualität morgen",46,88,16,look.MUTED,328)
			look.bar(46,100,328,6,rest/100.,look.GOLD)
			look.put("Noch %d Aufgaben vor dem Schlafen"%open if open else "Alles erledigt, ab ins Bett",46,128,15,look.PAPER,328)
		else:
			look.put(H.mood(s) if s.minute<=481. else H.HOMES[H.data(s).at][0],46,60,22,look.PAPER,250)
			look.put("%d %%"%H.form(s),374,60,24,look.GOLD,0.,2,u.TITLE)
			look.put("Arbeitsqualität heute",46,88,16,look.MUTED,328)
			look.bar(46,100,328,6,H.form(s)/100.,look.GOLD)
			look.put("Der Tag beginnt, wenn du das Haus verlässt" if s.minute<=481. else "Abends kochen, duschen, aufräumen, schlafen",46,128,15,look.PAPER,328)
		look.purse(u.size.x-look.LEFT-look.RIGHT,s,u.P)
		if g.screens.phone.available(s): g.screens.phone.hud(u)
	moves(u,home)
	look.prompt(u.get_process_delta_time())
	look.aim()
