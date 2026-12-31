extends RefCounted
# Menus with a gamepad: the shoulder buttons turn the areas and pages of the
# office, and the marked button survives when a page draws itself anew.
const EDGE=.55
var page=""
var place=Vector2.ZERO
var held={}
var settling=false

func setup(u): u.get_viewport().gui_focus_changed.connect(remember.bind(u))

func remember(control,u):
	if control is Button and u.root.is_ancestor_of(control):
		page=u.g.page
		place=control.get_global_rect().get_center()

# Which way a shoulder button or trigger turns: [step, whole areas]. Empty if none.
func turning(event):
	if event is InputEventJoypadButton and event.pressed:
		if event.button_index==JOY_BUTTON_LEFT_SHOULDER: return [-1,true]
		if event.button_index==JOY_BUTTON_RIGHT_SHOULDER: return [1,true]
	if event is InputEventJoypadMotion and event.axis in [JOY_AXIS_TRIGGER_LEFT,JOY_AXIS_TRIGGER_RIGHT]:
		var down=event.axis_value>EDGE
		var fresh=down and !held.get(event.axis,false)
		held[event.axis]=down
		if fresh: return [-1 if event.axis==JOY_AXIS_TRIGGER_LEFT else 1,false]
	return []

func handle(u,event):
	var way=turning(event)
	if way.is_empty() or u.g.lesson.active: return false
	var work=u.work
	var area=work.group(work.current)
	if area<0 or u.g.page in ["","home","options","pause"]: return false
	var pages=work.PAGES[area]
	if way[1]: work.go(u,work.PAGES[posmod(area+way[0],work.PAGES.size())][0][0])
	else:
		var now=0
		for i in pages.size(): if pages[i][0]==work.current: now=i
		work.go(u,pages[posmod(now+way[0],pages.size())][0])
	return true

static func open_buttons(u):
	return u.root.find_children("*","Button",true,false).filter(func(b): return b.is_visible_in_tree() and !b.disabled and b.focus_mode!=Control.FOCUS_NONE and !b.is_queued_for_deletion())

# Called after every page change, waits until the new buttons have their place.
func after(u):
	if !u.g.controls.pad or u.g.page=="" or settling: return
	settling=true
	settle.call_deferred(u)

func settle(u):
	settling=false
	if !is_instance_valid(u) or !u.is_inside_tree() or !u.g.controls.pad or u.g.page=="" or u.get_viewport().gui_get_focus_owner()!=null: return
	var target=choose(u)
	if target: target.grab_focus()

# The same spot as before on the same page, the first button of the content on
# a new one. Tabs and the close button only when there is nothing else.
func choose(u):
	var buttons=open_buttons(u)
	if buttons.is_empty(): return null
	var spot=place if page==u.g.page else null
	var best=null
	var least=INF
	for b in buttons:
		var at=b.get_global_rect().get_center()
		var score=at.distance_to(spot) if spot!=null else at.y*4.+at.x+(9000. if u.work.group(u.work.current)>=0 and at.y-u.g.ui.offset.y<131. else 0.)
		if score<least:
			least=score
			best=b
	return best

func legend(u):
	if !u.g.controls.pad or u.work.group(u.work.current)<0: return
	u.txt("LB / RB   Bereich      LT / RT   Seite      A   Wählen      B   Schließen",94,768,1250,34,17,u.PAPER,1)
