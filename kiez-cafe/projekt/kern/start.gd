extends Control

const GAME="res://game.tscn"
const CUP=preload("res://kern/ladetasse.png")
const TITLE=preload("res://fonts/fredoka.ttf")
const BODY=preload("res://fonts/nunito.ttf")
const GOLD=Color("f7c381")
const PAPER=Color("fff3dc")
var status="Spieldaten werden geladen"
var fraction=0.
var failed=false

func _ready():
	resized.connect(queue_redraw)
	set_process(false)
	begin()

func begin():
	failed=false
	fraction=0.
	status="Spieldaten werden geladen"
	queue_redraw()
	# Present the first frame before the loader starts resolving dependencies.
	await get_tree().process_frame
	if ResourceLoader.load_threaded_request(GAME,"PackedScene")!=OK:
		fail()
		return
	set_process(true)

func _process(_delta):
	var progress=[]
	var state=ResourceLoader.load_threaded_get_status(GAME,progress)
	if state==ResourceLoader.THREAD_LOAD_IN_PROGRESS:
		if progress:
			fraction=maxf(fraction,clampf(progress[0],0.,1.))
			queue_redraw()
		return
	set_process(false)
	if state!=ResourceLoader.THREAD_LOAD_LOADED:
		fail()
		return
	var packed=ResourceLoader.load_threaded_get(GAME)
	if !(packed is PackedScene):
		fail()
		return
	status="Das Café wird eingerichtet"
	fraction=1.
	queue_redraw()
	# Building the city in _ready must stay on the main thread.
	await get_tree().process_frame
	if get_tree().change_scene_to_packed(packed)!=OK: fail()

func fail():
	set_process(false)
	failed=true
	status="Laden fehlgeschlagen. Mit Enter erneut versuchen."
	queue_redraw()

func _unhandled_input(event):
	if failed and event.is_action_pressed("ui_accept"):
		get_viewport().set_input_as_handled()
		begin()

func _draw():
	draw_rect(Rect2(Vector2.ZERO,size),Color("10312b"))
	var factor=minf(size.x/1440.,size.y/810.)
	draw_set_transform(size*.5,0.,Vector2.ONE*factor)
	draw_string(BODY,Vector2(-518,-99),"B E R L I N   /   K I E Z K A F F E E",HORIZONTAL_ALIGNMENT_LEFT,-1,18,GOLD)
	draw_string(TITLE,Vector2(-523,10),"Kiezkaffee",HORIZONTAL_ALIGNMENT_LEFT,-1,108,PAPER)
	draw_rect(Rect2(-516,94,494,5),Color("386058"))
	draw_rect(Rect2(-516,94,494*fraction,5),GOLD)
	draw_string(BODY,Vector2(-516,146),status,HORIZONTAL_ALIGNMENT_LEFT,-1,22,PAPER)
	if !failed and fraction<1.:
		draw_string(BODY,Vector2(-132,146),"%d %%"%int(fraction*100),HORIZONTAL_ALIGNMENT_RIGHT,110,22,GOLD)
	draw_circle(Vector2(314,12),216,Color("0a241e"),true,-1,true)
	draw_texture_rect(CUP,Rect2(34,-276,552,552),false)
