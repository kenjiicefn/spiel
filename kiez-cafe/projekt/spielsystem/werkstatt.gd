extends RefCounted

# A placed workshop item contributes once. Two register colours share the
# same benefit. Old saves and pieces still in the inventory cost nothing.
const EFFECTS=[
	"−10 % Zeit für Kaffee",
	"−20 % Reinigungszeit",
	"−10 % Backzeit",
	"−10 % Kassenpause",
	"−10 % Kassenpause",
	"+1 Tag für neue Vorräte"]

static func installed(s,kind):
	for entry in s.get("extra",[]):
		if entry[1]!=null and (entry[0]==kind or (kind==29 and entry[0]==30)): return true
	return false

static func prep(s,item):
	if item in [0,1] and installed(s,26): return .90
	if item in [2,3,4,5,6,7,8,9,10,11,14,15] and installed(s,28): return .90
	return 1.

static func capacity(s):
	var packed=s.get("fixtures",{})
	var count=0
	for j in 11:
		if j>=4 and j<8 and !s.level: continue
		if j>=8 and !s.terrace: continue
		if !packed.has(20006+j if j<4 else 30000+j): count+=1
	for unit in s.extra:
		if unit[1]!=null and unit[0]==6: count+=1
	return count
