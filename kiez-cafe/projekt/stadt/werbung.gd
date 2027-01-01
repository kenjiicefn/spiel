extends Node3D
# While a campaign runs its posters hang in the frames on the main street,
# see spielsystem/viertel.gd. Models in tests/stadt/werbung.py.
const FOLDER="res://stadt/ereignisse/Plakat%s.res"
const MOTIF=["Espresso","Latte","Croissant","Toast","Donut","Muffin","Torte","Torte","Brot","Brot","Waffel","Waffel","Eis","Eis","Brot","Brot","Shake","Shake","Panino","Panino"]
# The frame at the corner first, the big budget pays for all three.
const FRAMES=[Vector3(16,0,19.32),Vector3(-16,0,19.32),Vector3(37,0,19.32)]
var shown=[]

static func wanted(s):
	var ad=s.get("campaign",[])
	if ad.is_empty() or !s.get("ad_today",[0,0,0,0])[2]: return []
	return [MOTIF[ad[0]],"streifen%d"%ad[1],3 if ad[3]==90 else 1]

func step(s):
	var now=wanted(s)
	if now==shown: return
	shown=now
	for c in get_children(): c.queue_free()
	if now.is_empty(): return
	for k in now[2]:
		for name in [now[0],now[1]]:
			var sheet=MeshInstance3D.new()
			sheet.mesh=load(FOLDER%name)
			sheet.material_override=preload("res://kern/farbe.gd").of(sheet.mesh)
			sheet.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			sheet.position=FRAMES[k]
			sheet.visibility_range_end=70.
			add_child(sheet)
