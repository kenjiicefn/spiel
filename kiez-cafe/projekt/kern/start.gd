extends Control

const GAME="res://game.tscn"
const CUP=preload("res://kern/ladetasse.png")
# The engine finishes shaders with an include only while the main thread draws
# frames. Loaded here first, closing the window never waits for the loader.
const SHADERS=[
	"res://kern/lack.gdshader",
	"res://kern/lack_offen.gdshader",
	"res://sight.gdshader",
	"res://sight_modell.gdshader",
	"res://sight_offen.gdshader",
	"res://stadt/bausatz.gdshader",
	"res://stadt/bausatz_baum.gdshader",
	"res://stadt/bausatz_offen.gdshader"
]
const TITLE=preload("res://fonts/fredoka.ttf")
const BODY=preload("res://fonts/nunito.ttf")
const GOLD=Color("f7c381")
const PAPER=Color("fff3dc")
var status="Spieldaten werden geladen"
var fraction=0.
var failed=false
var thread=Thread.new()
var shaders=[]

func _ready():
	preload("res://kern/sprache.gd").setup()
	resized.connect(queue_redraw)
	set_process(false)
	for path in SHADERS:
		if ResourceLoader.exists(path): shaders.append(load(path))
	begin()

func begin():
	failed=false
	fraction=0.
	status="Spieldaten werden geladen"
	queue_redraw()
	# Present the first frame before the loader starts resolving dependencies.
	await get_tree().process_frame
	if thread.start(load_groups)!=OK:
		fail()
		return
	set_process(true)

# Keep each group alive until game.tscn owns its dependencies. A single
# worker avoids duplicate loads of shared GDScript preloads.
const GROUPS=[
	["res://ausbau/ausbau.gd","Laden und Einrichtung"],
	["res://laden/city.gd","Straßen und Geschäfte"],
	["res://npc/guests.gd","Gäste und Personal"],
	["res://interface/screens.gd","Menüs und Anzeigen"],
	[GAME,"Spielszene"]
]

func load_groups():
	var resources=[]
	for i in GROUPS.size():
		show_group.call_deferred(i)
		var resource=load(GROUPS[i][0])
		if !resource: return null
		resources.append(resource)
	return resources.back()

func show_group(i):
	if !is_processing(): return
	status=GROUPS[i][1]
	fraction=float(i)/GROUPS.size()
	queue_redraw()

func _exit_tree():
	preload("res://kern/sprache.gd").release()
	if thread.is_started(): thread.wait_to_finish()

func _process(_delta):
	if thread.is_alive(): return
	set_process(false)
	var packed=thread.wait_to_finish()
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
	draw_string(BODY,Vector2(-516,146),tr(status),HORIZONTAL_ALIGNMENT_LEFT,-1,22,PAPER)
	if !failed and fraction<1.:
		draw_string(BODY,Vector2(-132,146),"%d / %d"%[1+roundi(fraction*GROUPS.size()),GROUPS.size()],HORIZONTAL_ALIGNMENT_RIGHT,110,22,GOLD)
	draw_circle(Vector2(314,12),216,Color("0a241e"),true,-1,true)
	draw_texture_rect(CUP,Rect2(34,-276,552,552),false)
