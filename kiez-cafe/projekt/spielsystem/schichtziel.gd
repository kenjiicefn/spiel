extends RefCounted

# Orders at the three specialist tills have their own progression.
const TASKS=["Persönlich bedienen","Binnen 18 s bedienen","Verschiedene Produkte","Perfekte Portionen"]
const TARGET=[3,6,3,2]

static func current(s):
	return posmod(s.shift-1,4)

static func start(s):
	if s.get("goal_shift",-1)==s.shift: return
	s.goal_shift=s.shift
	s.goal_count=0
	s.goal_items=[]
	s.goal_paid=false

static func record(s,items,manual,precise):
	start(s)
	var id=current(s)
	if s.goal_paid: return 0
	match id:
		0: s.goal_count+=int(manual)
		1: s.goal_count+=int(s.waiting<=18.)
		2:
			for item in items:
				if item not in s.goal_items: s.goal_items.append(item)
			s.goal_count=s.goal_items.size()
		3: s.goal_count+=precise
	if s.goal_count<TARGET[id]: return 0
	s.goal_paid=true
	s.goal_wins=s.get("goal_wins",0)+1
	var xp=50 if s.goal_wins%5==0 else 15
	s.xp_credit+=xp
	return xp

static func summary(s):
	var id=current(s)
	var current_shift=s.get("goal_shift",-1)==s.shift
	var wins=s.get("goal_wins",0)
	var count=s.get("goal_count",0) if current_shift else 0
	var paid=current_shift and s.get("goal_paid",false)
	return [TASKS[id],mini(count,TARGET[id]),TARGET[id],paid,50 if (wins+int(!paid))%5==0 else 15,wins]
