extends RefCounted
# Title screen. One large way back into the café, a short list below, and the
# café itself fills the rest of the picture.
const X=92
const WIDE=436

static func shade(u):
	var grad=Gradient.new()
	grad.offsets=PackedFloat32Array([0.,.3,.52,1.])
	grad.colors=PackedColorArray([Color("08201cf4"),Color("08201cd9"),Color("08201c4d"),Color("08201c00")])
	var texture=GradientTexture2D.new()
	texture.gradient=grad
	texture.width=1024
	var rect=TextureRect.new()
	rect.texture=texture
	rect.mouse_filter=Control.MOUSE_FILTER_IGNORE
	var all=u.whole()
	u.place(rect,all.position.x,all.position.y,all.size.x,all.size.y)

# "Tag 12, Level 8, 4230 €" of a save.
static func summary(g,save):
	var level=g.Progress.rank(save) if save.has("skills") else 1
	return "Tag %d   ·   Level %d   ·   %d €"%[save.get("day",1),level,save.money]

static func link(u,t,y,cb):
	var b=u.btn(t,X-22,y,WIDE+22,46,cb,"20473e",24)
	b.alignment=HORIZONTAL_ALIGNMENT_LEFT
	b.add_theme_color_override("font_color",Color(u.PAPER))
	for key in ["font_hover_color","font_focus_color","font_pressed_color"]: b.add_theme_color_override(key,Color(u.GOLD))
	for key in ["normal","hover","pressed","focus"]:
		var look=StyleBoxFlat.new()
		look.bg_color=Color("ffffff00") if key=="normal" else Color("ffffff12")
		look.content_margin_left=22
		if key!="normal":
			look.border_color=Color(u.GOLD)
			look.border_width_left=5
		b.add_theme_stylebox_override(key,look)
	return b

# Button with a headline and one line of detail.
static func card(u,head,text,x,y,w,h,cb,tone,off=false):
	var b=u.btn("",x,y,w,h,cb,tone,20,off)
	var light=tone==u.GOLD
	b.add_theme_stylebox_override("normal",u.style(tone,12))
	b.add_theme_stylebox_override("hover",u.style(Color(tone).lightened(.12),12))
	b.add_theme_stylebox_override("pressed",u.style(Color(tone).darkened(.14),12))
	b.tooltip_text=""
	b.set_meta("titel",head)
	u.txt(head,x+24,y+h*.5-35,w-48,38,25,u.INK if light else u.PAPER)
	u.txt(text,x+24,y+h*.5+3,w-48,28,17,"3a3216" if light else u.MINT)
	return b

static func landing(u):
	var g=u.g
	shade(u)
	u.txt("Kiezkaffee",X-4,66,560,112,88,u.PAPER)
	var last=g.Titel.latest(g.Profiles)
	var y=212
	if last>=0:
		var save=g.Profiles.load_slot(last)
		var name=card(u,"Weiterspielen",str(save.get("brand","Café"))+"   ·   "+summary(g,save),X,y,WIDE,104,g.resume_last,u.GOLD)
		name.name="Weiterspielen"
	else: card(u,"Café eröffnen","Dein erstes eigenes Café am Marktplatz",X,y,WIDE,104,g.resume_last,u.GOLD)
	y+=134
	var rows=[["Café auswählen",g.choose_slot.bind(false)],["Mit Freunden spielen",g.menu.bind("freunde")],["Probeschicht",g.lesson.begin.bind(g)],["Meine Figur",g.menu.bind("figur")],["Einstellungen",g.menu.bind("options")],["Anleitung",g.menu.bind("handbook")]]
	for row in rows:
		link(u,row[0],y,row[1])
		y+=51
	u.btn("Beenden",X,700,120,44,g.quit,"17342d",17)
	u.language_button(X+130,700,120,44,"17342d")
	var version=str(ProjectSettings.get_setting("application/config/version")).trim_suffix("-test")
	u.txt(version,X+268,700,90,44,16,"8fa79d")
	# Steam brings its own updates and shows no test tools.
	if OS.has_feature("steam"): return
	u.tab("Admin",1126,722,90,40,"admin","17342dc0")
	u.btn("Update-ZIP öffnen",1226,722,180,40,preload("res://kern/update.gd").select.bind(g),"17342dc0",16)

static func friends(u):
	var g=u.g
	var dark="20473e"
	card(u,"Online","Freunde treten mit einem Code bei",92,262,428,92,g.menu.bind("lobby"),dark,!g.has_method("open_room"))
	card(u,"Im Heimnetz eröffnen","Du bist Host und speicherst das Café",92,368,428,92,g.choose_slot.bind(true),dark)
	card(u,"Im Heimnetz beitreten","Mit der lokalen IP des Hosts",92,474,428,92,g.menu.bind("join"),dark)
	u.tab("Zurück",92,634,428,52,"home",u.GOLD)

# One save on the page "Café auswählen".
static func save_row(u,i,save,y,w,cb):
	if save.is_empty(): return card(u,"Neues Café","Platz %d ist frei"%(i+1),92,y,w,78,cb,"17342d")
	return card(u,str(save.get("brand","Café")).left(18),summary(u.g,save),92,y,w,78,cb,"20473e")
