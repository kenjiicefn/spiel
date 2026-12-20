extends RefCounted

# Guest numbers are the stable indices of the twelve original café customers.
const NAMES=["Benno","Frida","Cem","Yara","Hannes","Malin","Ravi","Ida","Theo","Esra","Anton","Vera"]
const LEVELS=[3,7,12]
const REWARDS=[25,50,100]

static func card(s,index):
	return s.get("loyalty",{}).get(index,[0,0])

static func favourite_today(s,index):
	# A fresh choice per visit, independent of how many other people were served.
	var history=card(s,index)
	return history[0]%3==1 or (history[1]>=7 and history[0]%3==2)

static func record(s,index,item,stars):
	if !s.has("loyalty"): s.loyalty={}
	var history=card(s,index)
	history[0]+=1
	s.loyalty[index]=history
	if stars<4 or s.regulars.get(index,-1)!=item or history[1]>=LEVELS[-1]: return 0
	history[1]+=1
	var tier=LEVELS.find(history[1])
	if tier<0: return 0
	var bonus=REWARDS[tier]
	s.xp_credit+=bonus
	s.loyalty_news=[index,bonus,s.time+4.]
	return bonus

static func showcase(s):
	s.loyalty={}
	for i in NAMES.size():
		s.loyalty[i]=[30,LEVELS[-1]]
		s.regulars[i]=i%20
