extends RefCounted
# Everything that floats over the running game: order, money, prompts, toasts.
# One quiet dark glass, one accent for money, keys that look like keys.
const Preview=preload("res://interface/vorschau.gd")
const PAPER=Color("fffaf0")
const MUTED=Color("a9bdb4")
const GOLD=Color("ffc46b")
const MINT=Color("a5e0c0")
const RED=Color("ff7d66")
const GLASS=Color(.05,.105,.096,.9)
const INK=Color("14211f")
const LEFT=24.
const WIDTH=372.
const RIGHT=316.
const FLOOR=700.

var u
var glasses={}
var plate
var plate_id=-1
var shown=""
var fade=0.
var parsed={}
var splitter=RegEx.create_from_string("\\s*·\\s*|\\s+/\\s+|\\s{3,}")
var counted=RegEx.create_from_string("^([^0-9]+?) ([0-9]+)$")
var priced=RegEx.create_from_string("^[+−-]?\\d+ €$")

func setup(screens):
	u=screens
	# The label keeps the wording for the game, this file draws it.
	u.g.hint.self_modulate.a=0.
	plate=SubViewport.new()
	plate.size=Vector2i(128,128)
	plate.own_world_3d=true
	plate.transparent_bg=true
	plate.render_target_update_mode=SubViewport.UPDATE_DISABLED
	plate.msaa_3d=Viewport.MSAA_4X
	u.add_child(plate)

# ---------------------------------------------------------------- pieces

func glass(rect,radius=18,tone=GLASS,canvas=null):
	var key=[radius,tone]
	if !glasses.has(key):
		var s=StyleBoxFlat.new()
		s.bg_color=tone
		s.set_corner_radius_all(radius)
		s.corner_detail=12
		s.set_border_width_all(1)
		s.border_color=Color(1.,1.,1.,.09)
		s.shadow_color=Color(0.,0.,0.,.16)
		s.shadow_size=10
		s.shadow_offset=Vector2(0,3)
		glasses[key]=s
	(canvas if canvas else u).draw_style_box(glasses[key],rect)

func bar(x,y,w,h,share,tone):
	fill(Rect2(x,y,w,h),Color(1.,1.,1.,.14),h*.5)
	if share>0.: fill(Rect2(x,y,maxf(h,w*minf(1.,share)),h),tone,h*.5)

func fill(rect,tone,radius):
	var key=["fill",tone,int(radius)]
	if !glasses.has(key):
		var s=StyleBoxFlat.new()
		s.bg_color=tone
		s.set_corner_radius_all(int(radius))
		glasses[key]=s
	u.draw_style_box(glasses[key],rect)

func wide(text,size,font=null): return (font if font else u.F).get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,size).x

# Baseline text. Shrinks a little before it is cut.
func put(text,x,y,size,tone,room=0.,align=0,font=null):
	var face=font if font else u.F
	text=u.tr(text)
	if room>0.:
		while size>12 and wide(text,size,face)>room: size-=1
	var w=wide(text,size,face)
	if align==2: x-=minf(w,room) if room>0. else w
	elif align==1: x-=w*.5
	u.draw_string(face,Vector2(x,y),text,HORIZONTAL_ALIGNMENT_LEFT,room if room>0. and w>room else -1,size,tone)
	return w

func cap_width(key,h): return maxf(h,wide(key,h*.5)+h*.55)

# A key as it looks on the keyboard. Returns its width.
func keycap(key,x,y,h,strong=true):
	var w=cap_width(key,h)
	var radius=h*.27
	fill(Rect2(x,y+h*.07,w,h),Color("c9b48c") if strong else Color(0.,0.,0.,.35),radius)
	fill(Rect2(x,y,w,h),PAPER if strong else Color(1.,1.,1.,.2),radius)
	put(key,x+w*.5,y+h*.5+h*.19,int(h*.52),INK if strong else PAPER,0.,1)
	return w

# ---------------------------------------------------------------- the prompt

func is_key(token):
	if token.length()==1 and token==token.to_upper() and token.to_lower()!=token: return true
	return u.g.controls.pad and token.length()<=12 and u.g.controls.button_names().has(token)

# "E · Name   48 € · Note\nLager 0 · Korb 1\nR · Farbe" becomes named parts.
func parse(text):
	var out={"keys":[],"title":"","price":"","sub":[],"stats":[],"actions":[],"notes":[]}
	var lines=text.split("\n",false)
	for n in lines.size():
		var tokens=[]
		var from=0
		for hit in splitter.search_all(lines[n]):
			tokens.append(lines[n].substr(from,hit.get_start()-from))
			from=hit.get_end()
		tokens.append(lines[n].substr(from))
		var waiting=[]
		var acting=false
		for token in tokens:
			token=token.strip_edges()
			if token=="": continue
			var space=token.find(" ")
			var last=token.rfind(" ")
			if is_key(token):
				waiting.append(token)
				continue
			if space>0 and is_key(token.left(space)):
				waiting.append(token.left(space))
				token=token.substr(space+1)
				token=token.left(1).to_upper()+token.substr(1)
			elif last>0 and is_key(token.substr(last+1)):
				waiting.append(token.substr(last+1))
				continue
			var number=counted.search(token)
			if out.title=="":
				out.title=token
				out.keys=waiting
			elif !waiting.is_empty() and (n>0 or !out.keys.is_empty()):
				out.actions.append([waiting[0],token,""])
				acting=true
			elif n==0:
				if !waiting.is_empty(): out.keys=waiting
				if priced.search(token) and out.price=="": out.price=token
				else: out.sub.append(token)
			elif number: out.stats.append([number.get_string(1),number.get_string(2)])
			elif acting and out.actions[-1][2]=="": out.actions[-1][2]=token
			else: out.notes.append(token)
			waiting=[]
		if !waiting.is_empty() and out.keys.is_empty(): out.keys=waiting
	return out

func prompt(dt):
	var text=u.tr(u.g.hint.text) if u.g.hint.visible else ""
	if text=="":
		shown=""
		fade=maxf(0.,fade-dt*7.)
		return
	if text!=shown:
		var before=parsed.get("title","")
		parsed=parse(text)
		shown=text
		if parsed.title!=before: fade=minf(fade,.35)
	fade=minf(1.,fade+dt*7.)
	draw_prompt(parsed)

func draw_prompt(p):
	const PAD=20.
	var side=0.
	for key in p.keys: side+=cap_width(key,40.)+8.
	if side>0.: side+=8.
	var sub=" · ".join(p.sub)
	var price=wide(p.price,30,u.TITLE) if p.price!="" else 0.
	var head=side+maxf(wide(p.title,23),wide(sub,16))+(price+34. if price else 0.)
	var stats=0.
	for s in p.stats: stats+=maxf(wide(s[0],14),wide(s[1],21))+26.
	var acts=0.
	for a in p.actions: acts+=cap_width(a[0],28.)+10.+wide(a[1],16)+(wide(a[2],16)+10. if a[2]!="" else 0.)+24.
	var second=stats+acts-(26. if stats and !acts else 24. if acts else 0.)+(12. if stats and acts else 0.)
	var notes=0.
	for line in p.notes: notes=maxf(notes,wide(line,16))
	var w=clampf(maxf(head,maxf(second,notes))+2.*PAD,0.,900.)
	var h=66.
	if second>0.: h+=62. if stats else 50.
	h+=24.*p.notes.size()+(8. if p.notes else 0.)
	var x=roundf(u.size.x*.5-w*.5)
	var y=roundf(FLOOR-h+(1.-fade)*10.)
	glass(Rect2(x,y,w,h),20)
	var left=x+PAD
	for key in p.keys: left+=keycap(key,left,y+12.,40.)+8.
	if side>0.: left+=8.
	var room=w-2.*PAD-side-(price+34. if price else 0.)
	if sub=="": put(p.title,left,y+41.,23,PAPER,room)
	else:
		put(p.title,left,y+31.,22,PAPER,room)
		put(sub,left,y+52.,16,MINT,room)
	if price: put(p.price,x+w-PAD,y+43.,30,GOLD,0.,2,u.TITLE)
	var row=y+66.
	if second>0.:
		u.draw_line(Vector2(x+PAD,row),Vector2(x+w-PAD,row),Color(1.,1.,1.,.12),1.)
		left=x+PAD
		for s in p.stats:
			put(s[1],left,row+28.,21,PAPER)
			put(s[0],left,row+47.,14,MUTED)
			left+=maxf(wide(s[0],14),wide(s[1],21))+26.
		# Extra keys keep to the right edge.
		left=x+w-PAD-acts+24. if stats else x+PAD
		var middle=row+(31. if stats else 25.)
		for a in p.actions:
			left+=keycap(a[0],left,middle-14.,28.,false)+10.
			left+=put(a[1],left,middle+6.,16,PAPER)
			if a[2]!="": left+=10.+put(a[2],left+10.,middle+6.,16,GOLD)
			left+=24.
		row+=62. if stats else 50.
	elif !p.notes.is_empty(): row-=4.
	for line in p.notes:
		put(line,x+PAD,row+17.,16,MINT,w-2.*PAD)
		row+=24.

# ---------------------------------------------------------------- corners

func dish(id):
	if plate_id==id: return
	plate_id=id
	for old in plate.get_children():
		plate.remove_child(old)
		old.queue_free()
	var art=preload("res://produkte/teller.gd").make(id)
	plate.add_child(art)
	var tall=id in [0,1,12,13,16,17]
	Preview.stage(plate,.092 if tall else .04,.36 if tall else .33,.52 if tall else .86)
	art.rotation.y=.37
	plate.render_target_update_mode=SubViewport.UPDATE_ONCE

func order(title,info,tone,price,share,id):
	glass(Rect2(LEFT,24,WIDTH,88),20)
	var centre=Vector2(LEFT+48,68)
	u.draw_circle(centre,32,Color(1.,1.,1.,.07),true,-1.,true)
	if id>=0:
		dish(id)
		u.draw_texture_rect(plate.get_texture(),Rect2(centre-Vector2(31,31),Vector2(62,62)),false)
	else: cup(centre,tone)
	if share>=0.:
		u.draw_arc(centre,34,0,TAU,64,Color(1.,1.,1.,.14),4,true)
		if share>0.: u.draw_arc(centre,34,-PI*.5,-PI*.5+TAU*minf(1.,share),64,RED if share<.2 else MINT,4,true)
	var room=WIDTH-104-(74 if price!="" else 18)
	put(title,LEFT+98,62,23,PAPER,room)
	put(info,LEFT+98,88,16,tone,WIDTH-116)
	if price!="": put(price,LEFT+WIDTH-20,63,25,GOLD,0.,2,u.TITLE)

func cup(c,tone):
	u.draw_arc(c+Vector2(-2,-3),11,0,PI,20,tone,3,true)
	u.draw_line(c+Vector2(-14,-3),c+Vector2(10,-3),tone,3,true)
	u.draw_arc(c+Vector2(10,1),5,-PI*.5,PI*.5,12,tone,2.5,true)
	u.draw_line(c+Vector2(-13,13),c+Vector2(9,13),tone,3,true)

# One or two lines with a coloured dot in front.
func strip(y,title,info,tone):
	var h=60. if info!="" else 42.
	glass(Rect2(LEFT,y,WIDTH,h),15)
	u.draw_circle(Vector2(LEFT+21,y+(22. if info!="" else 21.)),4.5,tone,true,-1.,true)
	put(title,LEFT+38,y+27.,17,PAPER,WIDTH-56)
	if info!="": put(info,LEFT+38,y+48.,15,tone,WIDTH-56)
	return y+h+8.

func purse(x,s,P):
	glass(Rect2(x,24,RIGHT,104),20)
	put(grouped(s.money)+" €",x+20,63,30,GOLD if s.money>=0 else RED,178,0,u.TITLE)
	put("%02d:%02d"%[int(s.minute/60),int(s.minute)%60],x+RIGHT-20,57,22,PAPER,0.,2)
	put("Tag %d"%s.day,x+RIGHT-20,77,15,MUTED,0.,2)
	var level=P.rank(s)
	var w=put("Level %d"%level,x+20,101,16,PAPER)
	if P.points(s)>0: w+=12.+put("%d P."%P.points(s),x+32+w,101,16,GOLD)
	if level<100: put("%d / %d XP"%[P.xp(s)-P.threshold(level),P.threshold(level+1)-P.threshold(level)],x+RIGHT-20,101,15,MUTED,0.,2)
	else: put("Maximum",x+RIGHT-20,101,15,MUTED,0.,2)
	bar(x+20,111,RIGHT-40,5,P.fraction(s),MINT)

static func grouped(value):
	var text=str(absi(int(value)))
	var out=""
	while text.length()>3:
		out="."+text.right(3)+out
		text=text.left(-3)
	return ("−" if value<0 else "")+text+out

func goal(x,y,entry):
	glass(Rect2(x,y,RIGHT,60),15)
	put(entry[0],x+20,y+27,17,PAPER,RIGHT-120)
	put(("Geschafft" if entry[3] else "+%d XP"%entry[4]),x+RIGHT-20,y+27,16,GOLD,0.,2)
	var n=int(entry[2])
	if n<=10 and n>0:
		var w=(RIGHT-40.-5.*(n-1))/n
		for i in n: fill(Rect2(x+20+i*(w+5.),y+41,w,6),GOLD if i<entry[1] else Color(1.,1.,1.,.16),3)
	else: bar(x+20,y+41,RIGHT-40,6,float(entry[1])/maxi(1,n),GOLD)
	return y+68.

func regular(x,y,name,note,amount):
	glass(Rect2(x,y,RIGHT,42),15)
	var w=put(name,x+20,y+27,17,PAPER)
	put(note,x+30+w,y+27,15,MUTED,RIGHT-110-w)
	put(amount,x+RIGHT-20,y+27,16,GOLD,0.,2)
	return y+50.

# Small line right above the prompt.
func line(y,text,tone=PAPER):
	var w=wide(u.tr(text),17)+40.
	glass(Rect2(u.size.x*.5-w*.5,y,w,40),15)
	put(text,u.size.x*.5,y+26,17,tone,0.,1)

func extraction(ratio,title,tone):
	var x=u.size.x*.5-220.
	glass(Rect2(x,540,440,82),18)
	put(title,x+22,571,18,tone,396)
	bar(x+22,590,396,12,0.,MINT)
	fill(Rect2(x+22+198,590,127,12),MINT,6)
	u.draw_circle(Vector2(x+22+clampf(ratio,0.,1.)*396,596),11,INK,true,-1.,true)
	u.draw_circle(Vector2(x+22+clampf(ratio,0.,1.)*396,596),8,GOLD,true,-1.,true)

# Keys with their meaning in one centred row.
func keys(entries,y):
	var total=0.
	var row=[]
	for e in entries:
		var key=u.g.controls.named(u.tr(e[0]),true)
		var word=u.tr(e[1])
		row.append([key,word])
		total+=cap_width(key,30.)+10.+wide(word,16)+26.
	var x=u.size.x*.5-(total-26.)*.5
	glass(Rect2(x-20,y,total+14,54),18)
	for e in row:
		x+=keycap(e[0],x,y+11,30.)+10.
		x+=put(e[1],x,y+33,16,PAPER)+26.

func phone(count):
	var key=u.g.controls.named("H").replace(u.tr("Kreuz oben"),"↑")
	var w=30.+cap_width(key,26.)+wide(u.tr("Handy"),16)+(34. if count else 6.)
	var x=u.size.x-24.-w
	var y=u.size.y-66.
	glass(Rect2(x,y,w,42),15)
	var left=x+12.+keycap(key,x+12.,y+7.,26.,false)+9.
	left+=put("Handy",left,y+26.,16,PAPER)
	if count:
		u.draw_circle(Vector2(left+20,y+21),11,Color("e2543f"),true,-1.,true)
		put(str(mini(count,99)),left+20,y+26,14,PAPER,0.,1)

func aim():
	var mid=u.size*.5
	u.draw_circle(mid,3.6,Color(0.,0.,0.,.35),true,-1.,true)
	u.draw_circle(mid,2.2,PAPER,true,-1.,true)

# Toasts are as wide as their text.
func toast(note):
	if !note.visible: return
	var menu=u.g.page!=""
	var w=clampf(wide(u.tr(note.text),17 if menu else 19)+56.,180.,980.)
	note.size=Vector2(w,38 if menu else 48)
	note.position=Vector2(roundf(720.-w*.5),766 if menu else 718)
