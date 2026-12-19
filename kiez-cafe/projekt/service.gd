extends RefCounted

const Shop = preload("res://sortiment.gd")
const Progress = preload("res://progress.gd")
const BIN = Vector2(-4.65, 6.85)
const WALL = Vector2(5.83,-8.5)
const BOX = Vector2(3.2,-6.0)
const LIFE = 180.0

static func init(s):
	preload("res://ausbau.gd").prepare(s)
	s.merge({"snack_until":0.,"kiosk_sales":0,"cups":[[],[]],"batch":[1,1],"waste":0,"empties":0,"trash_owner":0,
		"extra":[],"ledger":[0,0,0,0],"receipt":[],"cash":0,"card":0})
	while s.tables.size()<15: s.tables.append(-1.)
	for i in 2:
		while s.cups[i].size()<s.stock[i]:
			s.cups[i].append([s.time+LIFE,s.cups[i].size()<s.selects[i]])

static func consume(s,i,count):
	if i>=2: return
	for j in count:
		if s.cups[i].is_empty(): break
		if s.cups[i].pop_front()[1]: s.selects[i]=maxi(0,s.selects[i]-1)

static func expire(s,overnight=false):
	for i in 2:
		while not s.cups[i].is_empty() and (overnight or s.cups[i][0][0]<=s.time):
			consume(s,i,1)
			s.stock[i]-=1
			s.waste+=1

static func complete(s,i):
	var amount=2 if s.bulk else 1
	if i<2:
		amount*=s.batch[i]
		s.batch[i]=1
		for j in amount: s.cups[i].append([s.time+LIFE,s.precision[i] and j==0])
	if i>=8 and s.projects[5]: amount+=2
	s.stock[i]+=amount

static func batch(b,s,i,count):
	if s.jobs[i]>0: return "Maschine belegt"
	for ingredient in b.RECIPE[i]:
		if s.pantry[ingredient]<count: return "Zu wenig "+b.ING[ingredient]
	var result=b.brew(s,i)
	if s.jobs[i]>0:
		for ingredient in b.RECIPE[i]: s.pantry[ingredient]-=count-1
		s.batch[i]=count
	return result

static func close(s):
	var a=s.ledger
	s.receipt=[s.day,a[0]+s.sales,a[1]+s.expenses,a[2]+s.payroll,a[3],s.waste,s.cash,s.card]
	s.ledger=[-s.sales,-s.expenses,-s.payroll,0]
	s.waste=0
	s.cash=0
	s.card=0

static func admin(g):
	g.shot=true
	g.start(false)
	var s=g.state
	s.money=100000
	s.day=100
	s.xp_credit=Progress.threshold(75)
	s.skills.fill(1)
	for i in 4: s.skills[12+i]=Progress.MASTER[i][2]
	s.permits.fill(true)
	s.machines.fill(true)
	s.projects.fill(true)
	s.mastery=25
	s.licences.fill(true)
	s.special_sales.fill(30)
	s.furniture.fill(-1)
	s.crew.fill(2)
	s.pantry.fill(250)
	for key in ["level","oven","fast","bulk","tips","terrace","strings"]: s[key]=true
	g.last_rank=75
	g.message("Testcafé  ·  Alle Geräte aktiv, Personal pausiert  ·  Ohne Speichern")
