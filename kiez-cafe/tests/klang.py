"""Generate the three original mono motor loops (numpy)."""
from pathlib import Path
import wave
import numpy as np

OUT = Path(__file__).resolve().parents[1] / "projekt/audio"
rate = 32000
t = np.arange(4*rate) / rate
tau = 2*np.pi

def write(name, samples):
    with wave.open(str(OUT / (name+".wav")), "wb") as file:
        file.setparams((1, 2, rate, 0, "NONE", ""))
        file.writeframes((samples*(26500/max(abs(samples)))).astype("<i2").tobytes())

for k, rpm in enumerate([61, 83, 106]):
    phase = tau*rpm*t + 1.8*np.sin(tau*t*.5) + .4*np.sin(tau*t*1.25)
    motor = sum(weight*np.sin(m*phase+.3*m) for m,weight in [(1,.69),(2,.4),(3,.22),(4,.1),(5,.06)])
    pulse = 1+.08*np.sin(tau*2.5*t)+.035*np.sin(tau*11*t)
    write("verkehr"+str(k), motor*pulse)
