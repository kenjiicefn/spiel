extends RefCounted
# Wall paint, wallpaper and flooring. Index 0 always follows the chosen style.
const ORDER=1000
const WALLS=[["Passend zum Stil",""],["Salbei","7d9a84"],["Creme","d8c9ad"],["Senf","bd8e40"],["Altrosa","b0776f"],["Petrol","1f5561"],["Aubergine","4a2f47"],["Graphit","34383b"]]
const FLOORS=[["Nussdiele","6e4632"],["Helle Eiche","b48a5c"],["Räuchereiche","3c2a22"],["Fischgrät","9a6d44"],["Schachbrett","d9d1bf"],["Terrazzo","c9c0b0"]]
const LOGOS=["Ohne","Tasse","Bohne","Croissant","Blatt","Stern","Herz"]
const PAPERS=["Glatt","Streifen","Rauten","Blattwerk"]
const PAPER=16
const PAPER_PRICE=60
const WALL_PRICE=45
const FLOOR_PRICE=120

static func init(s): s.merge({"wall":0,"floor":0,"logo":0,"paper":0})

static func action(g,s,i):
	var k=i-ORDER
	if k>=0 and k<WALLS.size(): return apply(g,s,"wall",k,WALLS[k][0],WALL_PRICE)
	k-=10
	if k>=0 and k<FLOORS.size(): return apply(g,s,"floor",k,FLOORS[k][0],FLOOR_PRICE)
	k=i-ORDER-PAPER
	if k>=0 and k<PAPERS.size():
		# Bare walls again cost nothing.
		return apply(g,s,"paper",k,PAPERS[k],PAPER_PRICE if k else 0)
	k=i-ORDER-10
	# The emblem costs nothing, like the name.
	k-=10
	if k>=0 and k<LOGOS.size():
		s.logo=k
		return "Logo · "+LOGOS[k]
	return "Ungültige Auswahl"

static func apply(g,s,key,k,title,price):
	if s[key]==k: return title+" ist schon da"
	if s.money<price: return "Noch %d € nötig"%(price-s.money)
	g.biz.charge(s,price)
	s[key]=k
	return {"wall":"Wände gestrichen · ","floor":"Boden verlegt · ","paper":"Tapete · "}[key]+title

# Values for the surface shader. A negative red keeps the paint of the style.
static func paint(s):
	var k=s.get("wall",0)
	if k<=0 or k>=WALLS.size(): return Vector3(-1,-1,-1)
	var c=Color(WALLS[k][1])
	return Vector3(c.r,c.g,c.b)
