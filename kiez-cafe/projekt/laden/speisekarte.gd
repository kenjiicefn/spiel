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
		var m=FORM.new(node)
		m.casing(Vector3.ZERO,Vector3(4.62,1.61,.14),.054,"14191f" if tv else "784128",.28)
		m.casing(Vector3(0,0,.071),Vector3(4.52,1.51,.023),.011,"112336" if tv else "133931",.14)
		if tv:
			a.box(Vector3(0,0,.085),Vector3(4.46,1.46,.004),"102332",Vector3.ZERO,true)
			for side in [-1,1]:
				for k in 16:
					a.box(Vector3(side*(1.54+.033*k),-.776,.072),Vector3(.016,.006,.007),"455562")
			a.ball(Vector3(2.16,-.774,.075),Vector3(.026,.013,.012),"76ffbd",true)
		else:
			for side in [-1,1]:
				a.box(Vector3(0,side*.742,.085),Vector3(4.46,.013,.012),GOLD)
				for x in [-2.26,2.26]: a.ball(Vector3(x,side*.755,.079),Vector3.ONE*.028,GOLD)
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
				var product=label(node,Vector3(x+.119,y,.107),.1,CREAM)
				var price=label(node,Vector3(x+cell-.058,y,.107),.1,accent,HORIZONTAL_ALIGNMENT_RIGHT)
				fields.append([dot,product,price])
		rows.append(fields)
		a.finish()

func update(s,b,food):
	var ids=CATALOG.available(s)
	var current=int(s.menu_tv)
	var page=0 if current else int(s.time/8.)%ceili(ids.size()/10.)
	var data=[s.brand,current,page]
	for id in ids: data.append([id,b.income(s,id),bool(s.stock[id])])
	if data==last: return
	last=data
	panels[0].visible=!s.menu_tv
	panels[1].visible=s.menu_tv
	fit(titles[current],s.brand.to_upper(),2.46,.175)
	var caption="MENÜ   /   GRÜN = BEREIT" if current else "UNSERE KARTE"
	if !current and ids.size()>10: caption+="    %d / 2"%(page+1)
	fit(subtitles[current],caption,1.25,.09)
	var count=mini(rows[current].size(),ids.size()-10*page)
	var columns=4 if current else 2
	var per_col=ceili(float(count)/columns)
	for i in rows[current].size():
		var trio=rows[current][i]
		var item=int(i/5)*per_col+i%5
		var show_row=i%5<per_col and item<count
		for l in trio: l.visible=show_row
		if !show_row: continue
		var id=ids[item+page*10]
		trio[0].text="●"
		trio[0].modulate=Color(("6dffb0" if s.stock[id] else "53697a") if current else GOLD)
		fit(trio[1],food[id],.602 if current else 1.53,.1 if current else .126)
		fit(trio[2],"%d €"%b.income(s,id),.247 if current else .38,.097 if current else .123)

func talent_board(city):
	var node=Node3D.new()
	city.add_child(node)
	node.position=Vector3(-5.747,2.1,-2.8)
	node.rotation.y=PI/2
	var a=CRAFT.new(node,true)
	FORM.new(node).casing(Vector3.ZERO,Vector3(1.31,1.73,.064),.031,"143831",.1)
	var title=label(node,Vector3(-.525,.672,.045),.092,GOLD)
	title.text="T A L E N T E"
	level_text=label(node,Vector3(-.522,.508,.045),.066,CREAM)
	for j in 4:
		var y=.294-j*.221
		var l=label(node,Vector3(-.52,y,.046),.076,CREAM)
		l.text=preload("res://ausbau/progress.gd").PATHS[j]
		for k in 3:
			var p=Vector3(.174+.142*k,y,.053)
			a.shape("tube",p,Vector3(.099,.017,.099),"63543e",Vector3(PI/2,0,0))
			var dot=label(node,p+Vector3.BACK*.015,.081,GOLD,HORIZONTAL_ALIGNMENT_CENTER)
			dot.text="●"
			talents.append(dot)
	for y in [.412,-.526]: a.box(Vector3(0,y,.046),Vector3(1.05,.007,.008),GOLD)
	label(node,Vector3(-.52,-.665,.046),.06,GOLD).text="E    /    Punkte verteilen"
	a.finish()

func progress(s):
	var stats=preload("res://ausbau/progress.gd")
	var line="Level %d    /    %d Punkte"%[stats.rank(s),stats.points(s)]
	if level_text.text!=line: level_text.text=line
	for i in talents.size(): talents[i].visible=s.skills[i]>0

func visible_names():
	var result=[]
	for i in panels.size():
		if panels[i].visible:
			for trio in rows[i]:
				if trio[1].visible: result.append(trio[1].text)
	return result
