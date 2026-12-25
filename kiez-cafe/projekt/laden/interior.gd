extends RefCounted
# Thin entry points for older callers, the shapes are Blender models.
const Fit=preload("res://laden/einbau.gd")

static func booth(g,x,z): Fit.put(g.holder,"Tisch0" if x<0 else "Tisch1",Vector3(x,0,z))

static func foliage(): return Fit.mesh("Blatt")

# Small extras of the former street script, today part of the city models.
static func market(_g,_x,_z,_tone): pass
static func street(_g,_x,_z): pass

static func stock(pack,i,j,bag):
	if i==0 or i==2:
		var texture=load("res://ware/pack"+str((2 if i==0 else 4)+j%2)+".png")
		var n=preload("res://produkte/barista.gd").new(pack).part(bag,Vector3.ZERO,texture)
		n.scale=Vector3(.188,.331,.156)
		n.rotation.y=.076*sin(j*4.)
	else: Fit.put(pack,"Milchkarton" if i==1 else "Kaesestapel")
