extends RefCounted
const FRUIT_FOR={2:0,10:0,12:1,16:1,5:2,11:2}
const SIDE_NAMES=["Apfel","Orange","Birne"]


static func fruit_for(s,item):
	var choices=s.get("fruit_menu",{})
	if choices is Dictionary:
		var choice=choices.get(item,null)
		if choice is int and choice>=-1 and choice<3: return choice
	return FRUIT_FOR.get(item,-1)

static func fresh_side(s,item):
	var fruit=fruit_for(s,item)
	if fruit<0 or s.get("fruit",[0,0,0])[fruit]<=0: return -1
	consume(s,fruit,1)
	return fruit

# Batches are ordered by purchase day. Old saves and stock received today
# have no batch yet. Count that difference once, before selling or sleeping.
const LIFE=[5,4,3]

static func shelf_life(s,kind):
	return LIFE[kind]+(2 if s.get("winter",{}).get("fit",0)&1 else 0)

static func batches(s,kind):
	var lots=s.get("fruit_lots",{}).get(kind,[]).duplicate(true)
	var left=s.get("fruit",[0,0,0])[kind]
	var day=s.get("day",1)
	var valid=[]
	for lot in lots:
		if left<=0: break
		if lot[0]>day or lot[1]<=0: continue
		lot[1]=mini(left,lot[1])
		valid.append(lot)
		left-=lot[1]
	if left>0:
		if valid and valid.back()[0]==day: valid.back()[1]+=left
		else: valid.append([day,left])
	return valid

static func due(s,kind):
	var limit=s.get("day",1)+1-shelf_life(s,kind)
	var count=0
	for lot in batches(s,kind):
		if lot[0]<=limit: count+=lot[1]
	return count

static func consume(s,kind,n):
	if n<=0: return
	var lots=batches(s,kind)
	while n>0 and lots:
		var take=mini(n,lots[0][1])
		lots[0][1]-=take
		s.fruit[kind]-=take
		n-=take
		if lots[0][1]==0: lots.pop_front()
	if !s.has("fruit_lots"): s.fruit_lots={}
	s.fruit_lots[kind]=lots

static func overnight(s):
	if s.get("fruit_closed",0)>=s.day: return 0
	s.fruit_closed=s.day
	var losses=[0,0,0]
	var total=0
	for kind in 3:
		losses[kind]=due(s,kind)
		total+=losses[kind]
		consume(s,kind,losses[kind])
		# Stamp even untouched stock before the day advances.
		if !s.has("fruit_lots"): s.fruit_lots={}
		s.fruit_lots[kind]=batches(s,kind)
	s.fruit_losses=losses
	return total
