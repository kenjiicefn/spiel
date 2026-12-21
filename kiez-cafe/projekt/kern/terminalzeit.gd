extends RefCounted

# A receipt keeps its original start time when it moves up in the queue.
const STEP=1.65
const TAPS=3
const PAYMENT=STEP*TAPS
const SALE=PAYMENT+.45

static func phase(elapsed):
	return clampi(floori(elapsed/STEP),0,TAPS)

static func touch(elapsed):
	if elapsed<0. or elapsed>=PAYMENT: return 0.
	var fraction=fposmod(elapsed,STEP)/STEP
	return smoothstep(.16,.47,fraction)*(1.-smoothstep(.54,.84,fraction))
