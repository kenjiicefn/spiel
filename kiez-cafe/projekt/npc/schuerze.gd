extends RefCounted
const Craft=preload("res://kern/crafts.gd")

# Row height, half-width, depth and curvature of the wrap.
const ROWS=[[.73,.201,.166,.113],[.93,.19,.175,.1],[1.08,.177,.169,.085],[1.22,.13,.181,.044],[1.34,.113,.171,.035]]
static func point(row,x,h):
	return Vector3(row[1]*x,row[0]*h,row[2]-row[3]*x*x+.003*cos(13.*x))

static func fit(actor,h):
	var surface=SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var trim=Craft.new(actor,true)
	for j in range(1,ROWS.size()):
		for i in range(-10,10):
			var x=i*.1
			var a=point(ROWS[j-1],x,h)
			var b=point(ROWS[j-1],x+.1,h)
			var c=point(ROWS[j],x,h)
			var d=point(ROWS[j],x+.1,h)
			for v in [a,c,b,b,c,d]: surface.add_vertex(v)
			if j==1: trim.rod(a,b,.006,"bd925d")
			if j==2: trim.rod(c,d,.023,"986136")
			if i==-10: trim.rod(a,c,.007,"ba976c")
			if i==9: trim.rod(b,d,.007,"ba976c")
	surface.generate_normals()
	var cloth=MeshInstance3D.new()
	cloth.name="Schuerze"
	cloth.mesh=surface.commit()
	var mat=StandardMaterial3D.new()
	mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	mat.albedo_color=Color("164a40")
	mat.roughness=.94
	cloth.material_override=mat
	actor.add_child(cloth)
	for side in [-1,1]:
		var strap=[point(ROWS.back(),side,h),Vector3(side*.119,1.421*h,.087),Vector3(side*.125,1.46*h,-.013),Vector3(side*.13,1.37*h,-.11),Vector3(-side*.147,1.08*h,-.129)]
		for j in range(1,strap.size()): trim.rod(strap[j-1],strap[j],.023,"ab7042")
		trim.ball(strap[0]+Vector3(0,0,.009),Vector3.ONE*.016,"dbab63")
		var last=point(ROWS[2],side,h)
		for j in 12:
			var angle=(j+1)*PI/19.
			var p=Vector3(side*.188*cos(angle),1.08*h,-.153*sin(angle))
			trim.rod(last,p,.024,"986136")
			last=p
		trim.rod(last,last+Vector3(side*.041,-.133,.008),.018,"986136")
	trim.box(Vector3(0,1.24*h,.186),Vector3(.104,.04,.01),"edc580")
	trim.finish()
