extends SceneTree
# Writes torso and sleeve triangles of both body shapes as JSON for gepaeck.py.
# From projekt: OUT=<folder> godot --headless -s ../tests/npc/rumpf.gd
func _initialize():
	for k in 2:
		var m=load("res://npc/atelier/%d.scn"%k).instantiate().get_node("Body").mesh
		var out={"v":[],"a":[],"i":[]}
		for q in m.get_surface_count():
			var a=m.surface_get_arrays(q); var n=out.v.size()
			for j in a[0].size(): out.v.append([snappedf(a[0][j].x,.0001),snappedf(a[0][j].y,.0001),snappedf(a[0][j].z,.0001)]); out.a.append(snappedf(1.-a[4][j].y,.01))
			for j in a[12]: out.i.append(n+j)
		FileAccess.open(OS.get_environment("OUT")+"/rumpf%d.json"%k,FileAccess.WRITE).store_string(JSON.stringify(out))
		print(k," ",out.v.size()," ",out.i.size()/3)
	quit()
