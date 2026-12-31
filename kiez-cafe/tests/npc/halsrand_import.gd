extends SceneTree
# The shoulders rose through the roll collar and ended there in open corners.
# Every point of the body beside the collar now lies just inside of it.
# From projekt, after kragen_import: godot --headless -s ../tests/npc/halsrand_import.gd
# Rings of kragen.py up to the fold: height, half width, back, front, in metres.
const RINGS=[
	[[1.472,.124,-.078,.084],[1.488,.106,-.071,.086],[1.503,.089,-.064,.086],[1.518,.078,-.06,.084],[1.527,.074,-.057,.081]],
	[[1.33,.114,-.082,.06],[1.346,.094,-.075,.062],[1.361,.077,-.068,.063],[1.375,.066,-.061,.063],[1.383,.062,-.057,.061]]]
const DIP=[.02,.016]
const INSIDE=.003

# How far out a point lies: 1 on the collar, more outside, 0 where there is none.
static func outward(p,small):
	var rings=RINGS[small]
	var s=0.
	var ring=[]
	for step in 4:
		var y=p.y+DIP[small]*pow(maxf(0.,s),2.)
		if y<rings[0][0] or y>rings[-1][0]: return [0.,0.]
		for j in range(1,rings.size()):
			if y>rings[j][0]: continue
			var t=inverse_lerp(rings[j-1][0],rings[j][0],y)
			ring=[]
			for k in 4: ring.append(lerpf(rings[j-1][k],rings[j][k],t))
			break
		var q=Vector2(p.x/ring[1],(p.z-(ring[2]+ring[3])/2.)/((ring[3]-ring[2])/2.))
		if q.length()<.001: return [0.,0.]
		s=q.normalized().y
	var flat=Vector2(p.x/ring[1],(p.z-(ring[2]+ring[3])/2.)/((ring[3]-ring[2])/2.))
	return [flat.length(),(ring[2]+ring[3])/2.,ring[0]-rings[0][0]]

func _initialize():
	for id in 19:
		var path="res://npc/atelier/%d.scn"%id
		var scene=load(path).instantiate()
		var body=scene.get_node("Body")
		var arrays=body.mesh.surface_get_arrays(0)
		var v=arrays[Mesh.ARRAY_VERTEX]
		var surfaces=body.mesh.get("_surfaces")
		var bytes=surfaces[0].vertex_data
		assert(!(surfaces[0].format&Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES))
		var moved=0
		var widest=0.
		for i in v.size():
			if arrays[Mesh.ARRAY_TEX_UV][i].y<.5: continue
			var place=outward(v[i],id%2)
			if place[0]<.9 or place[0]>1.35: continue
			# The lowest ring lies on the shoulder, there the body may show.
			var inner=1.-INSIDE/.09
			var aim=lerpf(place[0],minf(place[0],inner),smoothstep(0.,.008,place[2]))
			var f=aim/place[0]
			if f>.9995: continue
			var goal=Vector3(v[i].x*f,v[i].y,place[1]+(v[i].z-place[1])*f)
			widest=maxf(widest,goal.distance_to(v[i]))
			for axis in 3: bytes.encode_float(i*12+axis*4,goal[axis])
			moved+=1
		print(id," bewegt ",moved," bis ",snappedf(widest*1000.,.1)," mm")
		surfaces[0].vertex_data=bytes
		var mesh=ArrayMesh.new()
		mesh.set("_surfaces",surfaces)
		mesh.set_meta("kleidung",1)
		body.mesh=mesh
		var pack=PackedScene.new()
		assert(pack.pack(scene)==OK)
		assert(ResourceSaver.save(pack,path,ResourceSaver.FLAG_COMPRESS)==OK)
		scene.free()
	quit()
