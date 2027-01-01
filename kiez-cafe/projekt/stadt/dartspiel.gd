extends "res://stadt/spieltisch.gd"
# Three visits with three darts each. The hand sways, holding calms it for a moment.
const RING=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5]
# Bull, outer bull, triple and double, metres on the board of tests/stadt/anschaffungen.py.
const BULL=[.0135,.03]
const TRIPLE=[.11,.1225]
const DOUBLE=[.2,.2145]
const DARTS=9
const FLIGHT=.3
const CALM=1.5

var target=Vector2.ZERO
var ring
var stuck=[]
var thrown=0
var flying
var from=Vector3.ZERO
var to=Vector2.ZERO
var air=0.
var wait=0.
var visit=0

func _ready():
	ring=bit("Zielring")
	ring.hide()

func begin():
	super.begin()
	for d in stuck: d.queue_free()
	stuck=[]
	if flying!=null: flying.queue_free()
	flying=null
	thrown=0
	visit=0
	wait=0.
	target=Vector2(.05,-.05)

static func points(p):
	var far=p.length()
	if far<=BULL[0]: return [50,"Volltreffer"]
	if far<=BULL[1]: return [25,"Bull"]
	if far>DOUBLE[1]: return [0,"Daneben"]
	var n=RING[int(fposmod(atan2(p.x,p.y)/TAU*20.+.5,20.))]
	if far>=TRIPLE[0] and far<=TRIPLE[1]: return [n*3,"Triple %d"%n]
	if far>=DOUBLE[0]: return [n*2,"Doppel %d"%n]
	return [n,str(n)]

# Free it wanders, held it settles, held too long the arm gets tired.
func sway():
	var wide=.034
	if held>=0.: wide=lerpf(.034,.004,smoothstep(0.,.9,held))+.05*smoothstep(CALM,CALM+1.4,held)
	return Vector2(sin(clock*2.1)+.6*sin(clock*3.7+1.),cos(clock*1.7)+.6*sin(clock*3.1))*wide*.62

func look(move):
	target=(target+Vector2(move.x,-move.y)*.00055).limit_length(.3)

func let_go(_time):
	if flying!=null or wait>0. or thrown>=DARTS: return
	to=target+sway()
	flying=bit("Pfeil")
	from=Vector3(.22,-.24,1.45)
	flying.position=from
	air=0.
	heard.append("click")

func step(dt):
	if flying!=null:
		air=minf(1.,air+dt/FLIGHT)
		var end=Vector3(to.x,to.y,.072)
		var was=flying.position
		flying.position=from.lerp(end,air)+Vector3(0,.16*air*(1.-air)*4.*.5,0)
		var way=flying.position-was
		# The model points along -z.
		if way.length()>.0001: flying.look_at_from_position(flying.global_position,flying.global_position+global_basis*way)
		if air>=1.: land()
	elif wait>0.:
		wait-=dt
		if wait<=0.:
			if thrown>=DARTS: finish()
			else:
				for d in stuck: d.queue_free()
				stuck=[]
				visit=0
	ring.visible=flying==null and wait<=0. and mode=="run"
	var at=target+sway()
	ring.position=Vector3(at.x,at.y,.085)

func land():
	var hit=points(to)
	flying.position=Vector3(to.x,to.y,.072)
	flying.rotation=Vector3(-.09+dice.randf()*.06,dice.randf_range(-.05,.05),dice.randf()*TAU)
	stuck.append(flying)
	flying=null
	thrown+=1
	visit+=hit[0]
	score+=hit[0]
	heard.append("pfeil")
	say(hit[1])
	if thrown%3==0:
		wait=1.5
		if visit>=100: heard.append("sale")

func eye(): return Transform3D(Basis(),Vector3(0,.01,.82))
func facts(): return ["Pfeil %d von %d"%[mini(thrown+1,DARTS),DARTS],"Diese Runde   %d"%visit]
func keys(): return "Maus   ·   Zielen        E halten   ·   Ruhig zielen        Loslassen   ·   Werfen"
