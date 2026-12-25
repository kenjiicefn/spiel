extends RefCounted

const Fit=preload("res://laden/einbau.gd")
const GOODS=["BOHNEN","MILCH","TEIG","KÄSE"]
const TYPES=["Bohnen","Milch","Teig","Kaese"]
const MODELS={
	"Bohnen":preload("res://laden/vorrat/Bohnen.scn"),
	"Milch":preload("res://laden/vorrat/Milch.scn"),
	"Teig":preload("res://laden/vorrat/Teig.scn"),
	"Kaese":preload("res://laden/vorrat/Kaese.scn"),
	"FrachtBohnen":preload("res://laden/vorrat/FrachtBohnen.scn"),
	"FrachtMilch":preload("res://laden/vorrat/FrachtMilch.scn"),
	"FrachtTeig":preload("res://laden/vorrat/FrachtTeig.scn"),
	"FrachtKaese":preload("res://laden/vorrat/FrachtKaese.scn"),
	"Palette":preload("res://laden/vorrat/Palette.scn"),
	"Hochregal":preload("res://laden/vorrat/Hochregal.scn"),
	"Annahme":preload("res://laden/vorrat/Annahme.scn"),
	"Tor":preload("res://laden/vorrat/Tor.scn"),
	"Karton":preload("res://laden/vorrat/Karton.scn"),
}

static func mount(parent,key,p):
	var part=MODELS[key].instantiate()
	parent.add_child(part)
	part.position=p
	return part

static func rack(c,x):
	mount(c,"Hochregal",Vector3(x,0,-7.54))
	for i in 4:
		var y=.14+.65*i
		c.signpost("0%d    /    %s"%[i+1,GOODS[i]],x,y,-5.796,.052)
		for j in 5:
			if j==2 and y>1.: continue
			c.display.carton(c,Vector3(x,y+.275,-8.79+j*.624),i)
		if i>0: Fit.put(c,"Regallicht",Vector3(x,y-.049,-7.54))
	c.signpost("A  /  01" if x<1 else "B  /  02",x,2.51,-5.788,.132)

static func portal(_c,_a,store):
	mount(store,"Tor",Vector3(4.48,0,-9.84))
	Fit.put(store,"Tormarkierung")

static func dock(c):
	mount(c,"Annahme",Vector3(1.71,0,-9.49))
	c.signpost("WARENEINGANG",3.215,1.68,-8.85,.107,PI/2)
	for j in 6:
		var y=.131+j*.46
		if j<4: c.signpost(GOODS[j],1.71,y,-9.053,.066)
		if j>0: Fit.put(c,"Annahmelicht",Vector3(1.71,y-.052,-9.176))
	c.signpost("VORRAT",1.71,2.27,-9.016,.134)

static func delivery(n,p,i):
	mount(n,"Palette",p)
	mount(n,"Fracht"+TYPES[i],p)
	preload("res://laden/arbeitsplatz.gd").label(n,GOODS[i],p+Vector3(0,.311,.39),.104)
