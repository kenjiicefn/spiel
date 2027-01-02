extends Node3D
# One framed relief beside the office door for every company step that is bought,
# see PROJECTS in spielsystem/management.gd. Models in tests/ausbau/raeume.py.
const Fit=preload("res://ausbau/einbau.gd")
const COUNT=8
var shown=-1

func refresh(s):
	var now=int(s.get("network",0))
	if now==shown: return
	shown=now
	for c in get_children(): c.free()
	for k in COUNT:
		if now&(1<<k): Fit.put(self,"Firma%d"%k,Vector3(0,2.2-int(k/2)*.41,.25-k%2*.5),PI/2).scale=Vector3.ONE*.82
