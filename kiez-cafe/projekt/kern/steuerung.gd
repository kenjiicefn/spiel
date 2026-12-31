extends RefCounted

const LABELS=["Vorwärts","Zurück","Links","Rechts","Sprint","Sprung"]
const DEFAULT=[KEY_W,KEY_S,KEY_A,KEY_D,KEY_SHIFT,KEY_SPACE]
const RESERVED=[KEY_B,KEY_C,KEY_E,KEY_F,KEY_G,KEY_K,KEY_L,KEY_M,KEY_P,KEY_Q,KEY_R,KEY_T,KEY_V,KEY_X,KEY_Z]
const PAD={JOY_BUTTON_A:KEY_E,JOY_BUTTON_B:KEY_ESCAPE,JOY_BUTTON_X:KEY_SPACE,JOY_BUTTON_Y:KEY_M,JOY_BUTTON_BACK:KEY_TAB,JOY_BUTTON_START:KEY_ESCAPE,JOY_BUTTON_RIGHT_SHOULDER:KEY_R,
	JOY_BUTTON_DPAD_RIGHT:KEY_F,JOY_BUTTON_DPAD_DOWN:KEY_G,JOY_BUTTON_DPAD_LEFT:KEY_Q,JOY_BUTTON_DPAD_UP:KEY_H,JOY_BUTTON_LEFT_STICK:KEY_B,JOY_BUTTON_RIGHT_STICK:KEY_C}
# While furniture is being moved the same buttons do what the builder needs.
const PAD_BUILD={JOY_BUTTON_X:KEY_X,JOY_BUTTON_DPAD_LEFT:KEY_Q,JOY_BUTTON_DPAD_RIGHT:KEY_T,JOY_BUTTON_DPAD_DOWN:KEY_F,JOY_BUTTON_DPAD_UP:KEY_Z}
# Key names in the hints and the button that does the same.
const PAD_NAMES={"E":"A","F":"Kreuz rechts","G":"Kreuz unten","Q":"Kreuz links","H":"Kreuz oben","R":"RB","V":"L-Stick","B → Tab":"L-Stick → Back","C":"R-Stick","M":"Y","Esc":"B","Tab":"Back"}
const PAD_NAMES_BUILD={"Klick oder E":"A","Click or E":"A","E or click":"A","Click":"A","R or mouse wheel":"RB","E oder Klick":"A","Klick":"A","E":"A","R oder Mausrad":"RB","R":"RB","Esc":"B","X":"X","F":"Kreuz unten","Q / T":"Kreuz links / rechts","Z":"Kreuz oben","Tab":"Back","V / B":"B"}
const RELAYED=71
var keys=DEFAULT.duplicate()
var editing=false
var capture=-1
var notice=""
var device=-1
var stick_moving=false
# True while the last input came from the gamepad. Hints name its buttons then.
var pad=false
static var patterns={}

static func valid(code):
	if typeof(code)!=TYPE_INT or code in RESERVED: return false
	return (code>=KEY_A and code<=KEY_Z) or (code>=KEY_0 and code<=KEY_9) or code in [KEY_LEFT,KEY_RIGHT,KEY_UP,KEY_DOWN,KEY_SHIFT,KEY_SPACE,KEY_CTRL,KEY_ALT,KEY_HOME,KEY_END,KEY_PAGEUP,KEY_PAGEDOWN]

func read(options):
	var saved=options.get_value("game","movement",DEFAULT)
	keys=DEFAULT.duplicate()
	if !(saved is Array) or saved.size()!=DEFAULT.size(): return
	for code in saved:
		if !valid(code) or saved.count(code)!=1: return
	keys=saved.duplicate()

func label(i):
	return OS.get_keycode_string(keys[i])

func directions():
	return "%s %s %s %s"%[label(0),label(2),label(1),label(3)]

func tab(g):
	editing=!editing
	capture=-1
	notice=""
	g.screens.refresh()

func listen(g,i):
	capture=i
	notice="Taste drücken   ·   Esc bricht ab"
	g.screens.refresh()

func reset(g):
	capture=-1
	notice="Standardbelegung wiederhergestellt"
	g.preference(DEFAULT.duplicate(),"movement")
	g.screens.refresh()

# The key press a gamepad button stands for.
func relay(g,button):
	var code=PAD_BUILD.get(button,PAD.get(button,0)) if g.build.active else PAD.get(button,0)
	if !code: return []
	if code==KEY_SPACE: code=keys[5]
	var events=[]
	for down in [true,false]:
		var e=InputEventKey.new()
		e.device=RELAYED
		e.keycode=code
		e.pressed=down
		events.append(e)
	return events

# Swaps the key names in a hint for gamepad buttons. Takes and returns shown text.
# Everything a button of the gamepad is called on screen.
func button_names():
	var out={}
	for name in PAD_NAMES.values()+PAD_NAMES_BUILD.values(): out[tr(name)]=true
	return out

func named(text,building=false):
	if !pad: return text
	var table=PAD_NAMES_BUILD if building else PAD_NAMES
	if !patterns.has(building):
		var names=table.keys()
		names.sort_custom(func(a,b): return a.length()>b.length())
		patterns[building]=RegEx.create_from_string("(?<![\\p{L}\\p{N}])(%s)(?![\\p{L}\\p{N}])"%"|".join(names))
	var out=""
	var from=0
	for hit in patterns[building].search_all(text):
		out+=text.substr(from,hit.get_start()-from)+tr(table[hit.get_string()])
		from=hit.get_end()
	return out+text.substr(from)

func handle(g,e):
	if e is InputEventJoypadMotion and absf(e.axis_value)>.22:
		device=e.device
		pad=true
	elif e is InputEventJoypadButton:
		device=e.device
		pad=true
	elif e is InputEventMouseButton or (e is InputEventMouseMotion and e.relative.length()>3.) or (e is InputEventKey and e.device!=RELAYED): pad=false
	if capture<0 or g.page!="options" or !(e is InputEventKey): return false
	if !e.pressed or e.echo: return true
	var code=e.keycode
	if code==KEY_ESCAPE:
		capture=-1
		notice=""
	elif !valid(code): notice="Taste reserviert   ·   Andere Taste wählen"
	elif code in keys and keys[capture]!=code: notice="Bereits belegt für "+LABELS[keys.find(code)]
	else:
		keys[capture]=code
		notice=LABELS[capture]+" gespeichert"
		capture=-1
		g.preference(keys.duplicate(),"movement")
	g.screens.refresh()
	return true

static func stick(v):
	var radius=v.length()
	if radius<=.18: return Vector2.ZERO
	return v.normalized()*pow(clampf((radius-.18)/.82,0.,1.),1.45)

func vector(g,dt):
	var movement=Vector2(float(Input.is_key_pressed(keys[3]))-float(Input.is_key_pressed(keys[2])),float(Input.is_key_pressed(keys[1]))-float(Input.is_key_pressed(keys[0])))
	var sprint=Input.is_key_pressed(keys[4])
	if device>=0:
		if device not in Input.get_connected_joypads(): device=-1
		else:
			movement+=stick(Vector2(Input.get_joy_axis(device,JOY_AXIS_LEFT_X),Input.get_joy_axis(device,JOY_AXIS_LEFT_Y)))
			var look=stick(Vector2(Input.get_joy_axis(device,JOY_AXIS_RIGHT_X),Input.get_joy_axis(device,JOY_AXIS_RIGHT_Y)))
			g.yaw-=look.x*2.85*dt
			g.pitch=clampf(g.pitch-look.y*2.1*dt,-1.35,1.35)
			sprint=sprint or Input.is_joy_button_pressed(device,JOY_BUTTON_LEFT_SHOULDER)
	return movement.limit_length().rotated(-g.yaw)*dt*(5 if sprint else 3)
