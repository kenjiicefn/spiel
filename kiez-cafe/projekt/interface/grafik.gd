extends RefCounted

static func select(u,value,key):
	u.g.preference(value,key)
	u.refresh()

static func show(u):
	var g=u.g
	var profiles=g.Graphics
	var i=profiles.index(g.options)
	var limit=profiles.limit(g.options)
	var dark="20473e"
	u.box(581,58,804,690,"0c2723f5",26)
	u.txt("B I L D   /   L E I S T U N G",624,101,650,44,19,u.GOLD)
	u.txt("Grafikprofil",624,170,600,65,41,u.PAPER)
	for j in 4:
		u.btn(profiles.NAMES[j],624+182*j,253,172,49,select.bind(u,j,"graphics"),u.GOLD if i==j else dark,18)
	u.box(624,324,718,114,"173a32",12)
	var data=[["3D-Auflösung","%d %%"%roundi(profiles.SCALE[i]*100)],["Kantenglättung",["Aus","Aus","2× MSAA","4× MSAA"][i]],["Sonnenschatten","Aus" if i==0 else "%d m"%profiles.RANGE[i]]]
	for j in 3:
		u.txt(data[j][0],651+j*235,339,207,32,16,u.MINT)
		u.txt(data[j][1],651+j*235,372,207,44,24,u.PAPER)
	u.txt("Bildratenlimit",624,461,488,43,24,u.PAPER)
	for j in profiles.LIMITS.size():
		var fps=profiles.LIMITS[j]
		u.btn("Offen" if !fps else str(fps),624+121*j,519,113,46,select.bind(u,fps,"fps_limit"),u.GOLD if limit==fps else dark,18)
	u.txt("F3   ·   Bildrate und Bildzeiten im Spiel einblenden",624,591,718,37,18,u.MINT)
	u.txt("Änderungen werden sofort gespeichert. Bei Rucklern zuerst das Grafikprofil reduzieren. Das Menü bleibt scharf.",624,638,711,68,17,u.PAPER,0,true)
