extends Node3D
# Board in the left shop window: every extra of the chosen direction shows one
# piece, from inside and from the street. Models in tests/laden/schaufenster.py.
const Fit=preload("res://laden/einbau.gd")
const AT=Vector3(-4.,1.16,5.765)
const STEP=.63
var shown=null
var pieces=[]

static func list(s):
	var kind=int(s.get("concept",0))
	if !kind: return []
	return range(3).filter(func(k): return int(s.concept_up[kind-1])&(1<<k)).map(func(k): return [kind,k])

func refresh(s):
	var now=list(s)
	if now==shown: return
	shown=now
	position=AT
	visible=!now.is_empty()
	for part in pieces: part.queue_free()
	pieces.clear()
	if !visible: return
	pieces.append(Fit.put(self,"Richtungsbord"))
	for e in now: pieces.append(Fit.put(self,"Richtung%d%d"%e,Vector3((e[1]-1)*STEP,0,0)))
