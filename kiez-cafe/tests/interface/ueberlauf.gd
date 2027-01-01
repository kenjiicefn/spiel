extends SceneTree
# Every menu page in a new café and in a finished one: no text wider than its
# field, no button under the message line or on top of another button.
const PAGES="freunde finden technik phone terminalbons teamroom security figur admin coffee oven pay abschluss stamm ereignis erfolge abgaben hausrezept karriere marktkorb rechte wartung schichten leitung stellplan machines estate bath terminal production moebel desktop desk atelier depot board layout projects recipes buy team expand decor finance journal market viertel zuhause anzeige kaufvertrag titelseite handbook table_menu home slots pause options lobby join"
var faults=[]
var checked=0
func _initialize(): run.call_deferred()
func text_fault(node):
	var font=node.get_theme_font("font")
	var size=node.get_theme_font_size("font_size")
	var room=node.get_meta("field",node.size)
	var wrap=node is Label and node.autowrap_mode!=TextServer.AUTOWRAP_OFF
	var need=font.get_multiline_string_size(node.tr(node.text) if node.auto_translate_mode!=Node.AUTO_TRANSLATE_MODE_DISABLED else node.text,HORIZONTAL_ALIGNMENT_LEFT,room.x if wrap else -1.,size)
	if !wrap and need.x>room.x+1.5: return "Breite %d > %d"%[need.x,room.x]
	if need.y>room.y+size*.45: return "Höhe %d > %d"%[need.y,room.y]
	return ""
func look(g,page,stage):
	var buttons=[]
	for node in g.panel.find_children("*","Control",true,false):
		if !node.is_visible_in_tree(): continue
		if (node is Label or node is Button) and node.text!="":
			checked+=1
			var fault=text_fault(node)
			if fault!="": faults.append([stage,page,fault,node.text.replace("\n"," | ").left(70)])
		if node is Button and node.get_parent()==g.panel:
			var rect=Rect2(node.position,node.size)
			if rect.end.y>766.5 or rect.end.x>1441. or rect.position.x<-1.: faults.append([stage,page,"Rand "+str(rect),node.text.left(40)])
			for other in buttons:
				var shared=rect.intersection(other[0])
				if shared.size.x>3. and shared.size.y>3.: faults.append([stage,page,"Überdeckt "+str(shared),node.text.left(40)+" / "+other[1]])
			buttons.append([rect,node.text.left(40)])
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	# The check itself has to notice a sentence that is far too long.
	g.menu("home")
	var long=g.screens.btn("Dieser Satz passt niemals auf so einen kleinen Knopf",500,750,90,42,func(): pass)
	look(g,"probe","probe")
	assert(faults.size()>=2)
	assert(long.get_theme_font_size("font_size")<19 and g.screens.fitting(g.screens.F,"Kurz",90,42,19,false)==19)
	faults.clear()
	for stage in ["neu","fertig","english"]:
		if stage=="fertig": g.Service.admin(g)
		if stage=="english":
			g.Sprache.gaps={}
			g.Sprache.use("en")
		g._process(.02)
		for page in PAGES.split(" "):
			if page=="production": g.target=51
			g.menu(page)
			if page=="production": g.target=0
			look(g,page,stage)
		for tab in 5:
			g.menu("winter")
			g.screens.winter_select(tab,0)
			look(g,"winter%d"%tab,stage)
		# Every chapter of the regulars' stories.
		var tales=g.biz.M.get_script_constant_map().get("Stories")
		if stage!="neu" and tales!=null:
			for guest in 12:
				for chapter in 3:
					g.state.stories={guest:[chapter,-1,""]}
					g.screens.inspect_guest(guest)
					look(g,"geschichte%d.%d"%[guest,chapter],stage)
				g.state.stories={guest:[1,g.state.day,tales.LIST[guest][0][2][2]]}
				g.screens.inspect_guest(guest)
				look(g,"danach%d"%guest,stage)
	if g.Sprache.gaps!=null:
		for sign in g.find_children("*","Label3D",true,false): sign.tr(sign.text)
	print("GEPRUEFT ",checked)
	if g.Sprache.gaps and OS.get_environment("ZEIGEN")!="":
		for text in g.Sprache.gaps: print("LUECKE ",text.c_escape(),"  =>  ",g.Sprache.gaps[text].c_escape())
	for f in faults: print("FEHLER ",f)
	if OS.get_environment("ZEIGEN")=="": assert(faults.is_empty())
	print("UEBERLAUF OK")
	g.queue_free()
	quit()
