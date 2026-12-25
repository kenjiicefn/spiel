extends RefCounted
# Weekly profit tax and voluntary business insurance.
const ORDER=409
const WEEK=7
const RATE=.1
const ALLOWANCE=100
const PREMIUM=4
const WAIT=2
const EXCESS=10

static func init(s): s.merge({"tax_base":0,"insured":0,"duties":[0,0],"tax_last":[0,0]})

static func due_day(s): return ceili(s.day/float(WEEK))*WEEK
static func tax(s): return floori(maxi(0,s.tax_base-ALLOWANCE)*RATE)
static func covered(s): return s.insured>0 and s.day>=s.insured

static func toggle(s):
	if s.insured>0:
		s.insured=0
		return "Versicherung gekündigt"
	s.insured=s.day+WAIT
	return "Versichert ab Tag %d · %d € je Tag"%[s.insured,PREMIUM]

# What the café pays for a sudden damage.
static func damage(s,amount): return mini(amount,EXCESS) if covered(s) else amount

# Runs once per day, before the receipt is written.
static func close(s):
	var premium=PREMIUM if s.insured>0 else 0
	s.expenses+=premium
	s.money-=premium
	s.tax_base+=s.ledger[0]+s.sales-s.ledger[1]-s.expenses-s.ledger[2]-s.payroll
	var levy=0
	if s.day%WEEK==0:
		levy=tax(s)
		s.tax_last=[s.tax_base,levy]
		s.tax_base=0
		s.expenses+=levy
		s.money-=levy
	s.duties=[levy,premium]
