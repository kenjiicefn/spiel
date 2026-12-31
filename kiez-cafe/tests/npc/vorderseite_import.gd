extends SceneTree
# Knitwear hides the muscles below it: evens out the front of the pullover over
# about three centimetres, the broad form of chest and belly stays.
# From projekt, after saum_import: godot --headless -s ../tests/npc/vorderseite_import.gd
# then normalen_import.gd
const CELL=.02
const LIFT=.006

static func around(grid,p,radius):
	var out=[]
	var c=Vector2i((Vector2(p.x,p.y)/CELL).floor())
	var n=ceili(radius/CELL)
	for dx in range(-n,n+1):
		for dy in range(-n,n+1): out.append_array(grid.get(c+Vector2i(dx,dy),[]))
	return out

func _initialize():
	for id in 19:
		var path="res://npc/atelier/%d.scn"%id
		var scene=load(path).instantiate()
		var body=scene.get_node("Body")
		var a=body.mesh.surface_get_arrays(0)
		var v=a[Mesh.ARRAY_VERTEX]
		var uv=a[Mesh.ARRAY_TEX_UV]
		var idx=a[Mesh.ARRAY_INDEX]
		var small=id%2==1
		var wide=.03 if small else .04
		var hem=.815 if small else .885
		var top=1.24 if small else 1.38
		var side=.12 if small else .145
		var front=range(v.size()).filter(func(i): return uv[i].y>.99 and roundi(uv[i].x*12.)==1 and v[i].z>.0 and v[i].y>hem and v[i].y<top+.03)
		# One sample per spot, so that dense folds do not weigh more.
		var spots={}
		for i in front:
			var k=Vector2i((Vector2(v[i].x,v[i].y)/.006).round())
			if !spots.has(k) or v[i].z>spots[k].z: spots[k]=v[i]
		var grid={}
		for p in spots.values():
			var c=Vector2i((Vector2(p.x,p.y)/CELL).floor())
			if !grid.has(c): grid[c]=[]
			grid[c].append(p)
		var goal={}
		for i in front:
			var p=v[i]
			var f=smoothstep(hem+.03,hem+.08,p.y)*(1.-smoothstep(top-.1,top-.01,p.y))*(1.-smoothstep(side-.05,side,absf(p.x)))
			if f<=0.: continue
			# Fit a plane, a plain mean would shrink the curved form.
			var w=0.; var m=Vector3.ZERO; var near=[]
			for q in around(grid,p,wide*2.):
				var d=Vector2(q.x-p.x,q.y-p.y).length_squared()
				if d>wide*wide*4.: continue
				var g=exp(-d/(wide*wide)); w+=g; m+=q*g; near.append([q,g])
			m/=w
			var xx=0.; var xy=0.; var yy=0.; var xz=0.; var yz=0.
			for n in near:
				var d=n[0]-m
				xx+=n[1]*d.x*d.x; xy+=n[1]*d.x*d.y; yy+=n[1]*d.y*d.y; xz+=n[1]*d.x*d.z; yz+=n[1]*d.y*d.z
			var det=xx*yy-xy*xy
			if det<1e-12: continue
			var sx=(xz*yy-yz*xy)/det; var sy=(yz*xx-xz*xy)/det
			var z=m.z+sx*(p.x-m.x)+sy*(p.y-m.y)
			goal[i]=Vector3(p.x,p.y,p.z+clampf(z-p.z,-.02,LIFT)*f)
		var surfaces=body.mesh.get("_surfaces")
		var bytes=surfaces[0].vertex_data
		var count=surfaces[0].vertex_count
		assert(!(surfaces[0].format&Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES))
		var stride=(bytes.size()-count*12)/count
		var most=0.
		for i in goal:
			most=maxf(most,absf(goal[i].z-v[i].z))
			v[i]=goal[i]
			bytes.encode_float(i*12+8,v[i].z)
		var light={}
		for t in range(0,idx.size(),3):
			var p=v[idx[t]]
			if p.z<-.02 or p.y<hem-.05 or p.y>top+.08 or uv[idx[t]].y<.99: continue
			var face=(v[idx[t+2]]-p).cross(v[idx[t+1]]-p)
			var c=(p+v[idx[t+1]]+v[idx[t+2]])/3.
			var k=Vector2i((Vector2(c.x,c.y)/CELL).floor())
			if !light.has(k): light[k]=[]
			light[k].append([c,face])
		for i in goal:
			var n=Vector3.ZERO
			for other in around(light,v[i],CELL): n+=other[1]*maxf(0.,1.-other[0].distance_to(v[i])/CELL)
			if n==Vector3.ZERO: continue
			var f=smoothstep(hem+.03,hem+.08,v[i].y)*(1.-smoothstep(top-.1,top-.01,v[i].y))*(1.-smoothstep(side-.05,side,absf(v[i].x)))
			var old=a[Mesh.ARRAY_NORMAL][i]
			var o=old.lerp(n.normalized(),f).normalized().octahedron_encode()
			bytes.encode_u16(count*12+i*stride,roundi(o.x*65535.))
			bytes.encode_u16(count*12+i*stride+2,roundi(o.y*65535.))
		surfaces[0].vertex_data=bytes
		var mesh=ArrayMesh.new()
		mesh.set("_surfaces",surfaces)
		mesh.set_meta("kleidung",1)
		body.mesh=mesh
		print("%d Punkte %d, höchstens %.1f mm"%[id,goal.size(),most*1000.])
		var pack=PackedScene.new()
		assert(pack.pack(scene)==OK)
		assert(ResourceSaver.save(pack,path,ResourceSaver.FLAG_COMPRESS)==OK)
		scene.free()
	quit()
