extends RefCounted

const PRICE=320
const CATALOG=preload("res://spielsystem/sortiment.gd")
const FORM=preload("res://produkte/barista.gd")
const CRAFT=preload("res://kern/crafts.gd")
const GOLD="f0bf74"
const CREAM="fff4da"
var panels=[]
var rows=[]
var titles=[]
var subtitles=[]
var last=[]
var talents=[]
var level_text

static func buy(game):
	var s=game.state
	if !game.host or s.menu_tv or s.money<PRICE: return
	game.biz.charge(s,PRICE)
	s.menu_tv=true
	game.save()
	game.screens.refresh()
	game.message("Menü-TV installiert   ·   Grüne Punkte zeigen fertige Produkte")

static func label(node,p,size,col,alignment=HORIZONTAL_ALIGNMENT_LEFT):
	var l=Label3D.new()
	l.font=preload("res://fonts/nunito.ttf")
	l.font_size=72
	l.pixel_size=size/72.
	l.horizontal_alignment=alignment
	l.modulate=Color(col)
	l.outline_size=0
	l.position=p
	l.double_sided=false
	l.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	l.visibility_range_end=18.
	node.add_child(l)
	return l

static func fit(l,text,width,size):
	var length=l.font.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,l.font_size).x
	l.pixel_size=minf(size/l.font_size,width/maxf(1.,length))
	l.text=text

func build(city):
	for tv in [false,true]:
		var node=Node3D.new()
		city.add_child(node)
		node.position=Vector3(-.4,2.88,-4.47)
		node.visible=!tv
		panels.append(node)
		var a=CRAFT.new(node,true)
		var frame=preload("res://laden/blender/MenueTV.scn") if tv else preload("res://laden/blender/MenueHolz.scn")
		node.add_child(frame.instantiate())
		if tv:
			a.box(Vector3(0,0,.085),Vector3(4.46,1.46,.004),"102332",Vector3.ZERO,true)
			a.ball(Vector3(2.16,-.774,.075),Vector3(.026,.013,.012),"76ffbd",true)
		var accent="80ecd1" if tv else GOLD
		# Three coffee beans and a horizontal rule separate branding from the rows.
		for k in 3:
			var p=Vector3(-2.086+k*.075,.53+.034*(k%2),.107)
			a.shape("ball",p,Vector3(.067,.119,.021),accent,Vector3(0,0,-.52),true)
			a.rod(p+Vector3(-.019,-.034,.012),p+Vector3(.019,.034,.012),.007,"2c352a")
		titles.append(label(node,Vector3(-1.82,.534,.108),.176,CREAM))
		subtitles.append(label(node,Vector3(2.09,.53,.108),.087,accent,HORIZONTAL_ALIGNMENT_RIGHT))
		a.box(Vector3(0,.37,.1),Vector3(4.2,.009,.009),accent,Vector3.ZERO,true)
		var cols=4 if tv else 2
		var cell=4.32/cols
		var fields=[]
		for col in cols:
			var x=-2.16+col*cell
			if col>0: a.box(Vector3(x,-.155,.1),Vector3(.008,.897,.005),"45615e")
			for row in 5:
				var y=.236-row*.198
				var dot=label(node,Vector3(x+.043,y,.107),.075,accent)
				var product=label(node,Vector3(x+.229,y,.107),.1,CREAM)
				var price=label(node,Vector3(x+cell-.058,y,.107),.1,accent,HORIZONTAL_ALIGNMENT_RIGHT)
				var icon=Node3D.new()
				node.add_child(icon)
				icon.position=Vector3(x+.141,y-.016,.164)
				icon.scale=Vector3.ONE*.44
				icon.rotation.x=.83
				fields.append([dot,product,price,icon])
		rows.append(fields)
		a.finish()

const Specials=preload("res://spielsystem/winter.gd")
const Dispatch=preload("res://kern/ausgabe.gd")

static func special_price(s,j):
	var fruit=Specials.Sides.fruit_for(s,20+j)
	var extra=3 if fruit>=0 and s.get("fruit",[0,0,0])[fruit]>0 else 0
	return Specials.MENU[j][3]+extra

# Keep recipe IDs independent of page order and unlocked licences.
static func catalog(s,b,food):
	var entries=[]
	for id in CATALOG.available(s):
		var units=Dispatch.available(s,id) if s.has("hands") and s.has("counter_goods") else s.stock[id]
		entries.append([id,b.title(s,id) if b.has_method("title") else food[id],b.income(s,id),units>0])
	for j in Specials.MENU.size():
		if Specials.available(s,j):
			entries.append([20+j,Specials.MENU[j][0],special_price(s,j),Specials.missing(s,j)<0])
	return entries

func update(s,b,food):
	var current=int(s.menu_tv)
	var size=rows[current].size()
	var entries=catalog(s,b,food)
	var pages=[]
	for special in [false,true]:
		var group=entries.filter(func(entry):return (entry[0]>=20)==special)
		for start in range(0,group.size(),size): pages.append(group.slice(start,start+size))
	var page=floori(s.time/8.)%pages.size()
	var visible_items=pages[page]
	var data=[s.brand,current,page,pages.size(),visible_items]
	if data==last: return
	last=data
	panels[0].visible=!s.menu_tv
	panels[1].visible=s.menu_tv
	fit(titles[current],s.brand.to_upper(),2.46,.175)
	var caption="SPEZIALKASSE · GRÜN = ZUTATEN" if visible_items[0][0]>=20 else "THEKE · GRÜN = BEREIT"
	if pages.size()>1: caption+="   %d/%d"%[page+1,pages.size()]
	fit(subtitles[current],caption,1.36,.09)
	var count=visible_items.size()
	var columns=4 if current else 2
	var per_col=ceili(float(count)/columns)
	for i in rows[current].size():
		var trio=rows[current][i]
		var item=int(i/5)*per_col+i%5
		var show_row=i%5<per_col and item<count
		for l in trio: l.visible=show_row
		if !show_row: continue
		var entry=visible_items[item]
		var id=entry[0]
		var icon=trio[3]
		if icon.get_meta("dish",-1)!=id:
			for previous in icon.get_children():
				previous.hide()
				previous.queue_free()
			icon.set_meta("dish",id)
			icon.add_child(preload("res://produkte/teller.gd").make(id))
		trio[0].text="●"
		trio[0].modulate=Color("6dffb0" if entry[3] else "97a0aa")
		fit(trio[1],entry[1],.509 if current else 1.43,.1 if current else .126)
		fit(trio[2],"%d €"%entry[2],.247 if current else .38,.097 if current else .123)

var mastery_labels=[]
var xp_bar
var suggestion
func talent_board(city):
	var node=Node3D.new()
	city.add_child(node)
	node.position=Vector3(-5.747,2.1,-2.8)
	node.rotation.y=PI/2
	var a=CRAFT.new(node,true)
	var form=FORM.new(node)
	var stats=preload("res://ausbau/progress.gd")
	form.casing(Vector3.ZERO,Vector3(1.31,1.73,.064),.031,"ba8951",.76)
	form.casing(Vector3(0,0,.033),Vector3(1.276,1.692,.036),.017,"15272b",.3)
	form.casing(Vector3(0,0,.052),Vector3(1.205,1.608,.012),.005,"123932",.09)
	for side in [-1,1]:
		for y in [-.816,.816]:
			var screw=Vector3(side*.615,y,.052)
			a.shape("tube",screw,Vector3(.022,.007,.022),GOLD,Vector3(PI/2,0,0))
			a.box(screw+Vector3.BACK*.004,Vector3(.014,.003,.001),"614826",Vector3(0,0,.6))
		a.box(Vector3(.621*side,0,.053),Vector3(.004,1.4,.002),"87ffcc",Vector3.ZERO,true)
	label(node,Vector3(-.53,.695,.065),.075,GOLD).text="T A L E N T E"
	label(node,Vector3(.54,.693,.065),.045,CREAM,HORIZONTAL_ALIGNMENT_RIGHT).text="KIEZ    /    01"
	level_text=label(node,Vector3(-.53,.566,.065),.056,CREAM)
	a.box(Vector3(0,.485,.063),Vector3(1.06,.018,.004),"456059")
	xp_bar=CRAFT.new(node).box(Vector3(0,.485,.067),Vector3(1,.018,.003),"74efba",Vector3.ZERO,true)
	for j in 4:
		var y=.354-j*.183
		label(node,Vector3(-.53,y,.066),.064,CREAM).text=stats.PATHS[j]
		for k in 3:
			var p=Vector3(.015+.119*k,y,.065)
			a.shape("tube",p,Vector3(.081,.012,.081),"52716a",Vector3(PI/2,0,0))
			var dot=label(node,p+Vector3.BACK*.01,.069,"87ffcc",HORIZONTAL_ALIGNMENT_CENTER)
			dot.text="●"
			talents.append(dot)
		mastery_labels.append(label(node,Vector3(.536,y,.065),.051,GOLD,HORIZONTAL_ALIGNMENT_RIGHT))
		a.box(Vector3(0,y-.089,.064),Vector3(1.06,.003,.002),"47645a")
	suggestion=label(node,Vector3(-.53,-.431,.065),.052,"87ffcc")
	form.casing(Vector3(0,-.651,.066),Vector3(1.07,.154,.021),.01,"26534c",.15)
	label(node,Vector3(0,-.651,.082),.055,CREAM,HORIZONTAL_ALIGNMENT_CENTER).text="Klick  /  E     ·     Talente öffnen"
	a.finish()

func progress(s):
	var stats=preload("res://ausbau/progress.gd")
	var free=stats.points(s)
	var line="Level %d    /    %d Punkte"%[stats.rank(s),free]
	if level_text.text!=line: level_text.text=line
	var width=1.06*stats.fraction(s)
	xp_bar.visible=width>0
	xp_bar.scale.x=maxf(.001,width)
	xp_bar.position.x=(width-1.06)*.5
	for i in talents.size(): talents[i].visible=s.skills[i]>0
	for j in 4: mastery_labels[j].text="%d / %d"%[s.skills[12+j],stats.MASTER[j][2]]
	var hint="Alle Talente gemeistert"
	for i in 16:
		if stats.ready(s,i):
			var data=stats.NODES[i] if i<12 else stats.MASTER[i-12]
			hint=("Verfügbar   ·   " if free>0 else "Nächstes Ziel   ·   ")+data[0]
			break
	suggestion.text=hint

func visible_names():
	var result=[]
	for i in panels.size():
		if panels[i].visible:
			for trio in rows[i]:
				if trio[1].visible: result.append(trio[1].text)
	return result
