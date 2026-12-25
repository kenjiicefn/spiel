"""Seamless rain loop, original. Run from projekt with numpy, then regen_import.gd.
KIEZ_OUT names the folder for the temporary wave file."""
import numpy as np,wave,os
rng=np.random.default_rng(4114)
rate=24000
n=rate*6
freq=np.fft.rfftfreq(n,1/rate)
# Shaped in the frequency domain, so the end meets the start.
shape=1/(1+(freq/2600)**2)*(freq/(freq+260))
bed=np.fft.irfft(shape*np.exp(1j*rng.uniform(0,2*np.pi,len(freq)))*len(freq)**.5,n)
bed/=np.abs(bed).max()
swell=1+.12*np.sin(2*np.pi*np.arange(n)/n)+.07*np.sin(6*np.pi*np.arange(n)/n+1)
x=bed*swell*.6
for k in range(620):
    at=rng.integers(n)
    f=rng.uniform(900,3900)
    d=rng.uniform(.002,.007)
    t=np.arange(int(d*rate*7))/rate
    x[(at+np.arange(len(t)))%n]+=rng.uniform(.06,.34)**1.4*np.sin(2*np.pi*f*t*(1+6*t))*np.exp(-t/d)
x=np.tanh(x*1.1)
x*=.82/np.abs(x).max()
out=os.environ.get("KIEZ_OUT","/tmp/kiezton")
os.makedirs(out,exist_ok=True)
with wave.open(out+"/regen.wav","wb") as w:
    w.setparams((1,2,rate,0,"NONE",""))
    w.writeframes((x*32767).astype("<i2").tobytes())
