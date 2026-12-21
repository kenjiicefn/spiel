extends SceneTree
const Clock=preload("res://kern/terminalzeit.gd")
func _initialize():
	for fps in [15,30,60,120]:
		var taps=[0,0,0]
		var last=0.
		for frame in ceili(Clock.SALE*fps):
			var t=float(frame)/fps
			var now=Clock.touch(t)
			if now>.66 and last<=.66: taps[Clock.phase(t)]+=1
			last=now
		assert(taps==[1,1,1] and last==0.)
	print("TERMINALZEIT OK")
	quit()
