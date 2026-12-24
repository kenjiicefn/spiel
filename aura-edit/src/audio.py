"""Sound design laid under/over the original track. usage: audio.py track.mp3 out.wav"""
import sys,subprocess,numpy as np
SR=44100;START,END=13.0,45.66;g=lambda n:23.66+n/3
raw=subprocess.run(['ffmpeg','-v','error','-ss',str(START),'-t',str(END-START),'-i',sys.argv[1],'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True,check=True).stdout
m=np.frombuffer(raw,np.float32).reshape(-1,2).copy();N=len(m);t=START+np.arange(N)/SR
# undo the upload's fade-out (starts ~41.6 s) so the last hits stay heavy
m*=np.interp(t,[0,41.6,43,44.3,45,45.66],[1,1,1.25,1.7,2.0,2.4])[:,None]
fx=np.zeros((N,2),np.float32);r=np.random.default_rng(7)
def put(at,s,a=1,pan=0):
    i=int((at-START)*SR);j=max(0,-i);i=max(i,0);n=min(len(s)-j,N-i)
    if n>0: fx[i:i+n]+=(s[j:j+n,None]*a*np.array([1-max(pan,0),1+min(pan,0)])).astype(np.float32)
T=lambda d:np.arange(int(d*SR))/SR
def band(x,lo,hi):
    F=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/SR);F*=1/(1+np.exp(-(f-lo)/(lo*.1+5)))*1/(1+np.exp((f-hi)/(hi*.1+5)));return np.fft.irfft(F,len(x))
def boom(d=1.1,f0=120,f1=34):
    x=T(d);f=f1+(f0-f1)*np.exp(-x*16);return np.tanh(2.2*np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-x*3.6))+band(r.normal(size=len(x)),300,5000)*np.exp(-x*38)*.6
def whoosh(d=.35,lo=400,hi=6000):
    x=T(d);e=np.sin(np.pi*(x/d)**1.8)**2;return band(r.normal(size=len(x)),lo,hi)*e*1.3
def glass(d=1.0):
    x=T(d);s=band(r.normal(size=len(x)),2500,14000)*np.exp(-x*13)
    for _ in range(46):
        a=r.uniform(0,.5)**1.5;f=r.uniform(1800,9500);y=np.maximum(x-a,0);s+=.14*np.sin(2*np.pi*f*y)*np.exp(-y*r.uniform(18,60))*(x>a)
    return s
def riser(d):
    x=T(d);k=x/d;ph=np.cumsum(90*2**(k*3.6))/SR;return (np.sign(np.sin(2*np.pi*ph))*.25+band(r.normal(size=len(x)),1500,11000)*.8)*k**2.6
def tick(f=2400):
    x=T(.05);return np.sin(2*np.pi*f*x)*np.exp(-x*110)
def ding():
    x=T(.8);return sum(np.sin(2*np.pi*f*x)*a for f,a in((1320,.5),(2640,.25),(3960,.12)))*np.exp(-x*7)
def heart():
    x=T(.25);return np.sin(2*np.pi*(48+30*np.exp(-x*30))*x)*np.exp(-x*14)
for n in (-28,-24,-20,-16): put(g(n)-.2,whoosh(),.35);put(g(n),boom(.7),.42)
put(13,boom(1.2),.6)
for n,p in ((-28,-.2),(-24,.2),(-20,0)):
    for i in range(14): put(g(n)+.08+i*.036,tick(1500+i*90),.10,p)
    put(g(n)+.62,ding(),.16,p)
for i,x in enumerate((19.66,20.33,21.0,21.66,22.33)): put(x,boom(1.0,85,28),.5+.09*i)      # footsteps
put(20.6,riser(2.4),.42);put(23.13,whoosh(.3,2000,12000),.4)
put(g(0),boom(1.9,170,28),.95);put(g(0),glass(.7),.2)
for n in (3,5,8,13,16,21,35,37,41,41.5,42.25,43,44,45,46,47): put(g(n)-.13,whoosh(.2,900,8000),.3,.5 if n%2 else -.5)
for n in (11,14,17.5,19): put(g(n),glass(),.5);put(g(n),boom(.8),.4)
for n in (6,22,38,54,62): put(g(n),boom(1.3,80,26),.5)
for n in (24,25.5): put(g(n),boom(.6),.4);put(g(n)+.1,ding(),.13)
put(g(27),boom(1.4,150,28),.8)
put(g(30)+.28,whoosh(.4,80,900),.8);put(g(30)+.36,boom(.9,70,30),.55)
put(g(38)+.05,heart(),.7);put(g(38)+.36,heart(),.7)
for i in range(74): put(g(40)+i*.036,tick(900+i*28),.07)
put(g(46.6),riser(.46),.3)
for n in (32,48,56): put(g(n)-.2,whoosh(.25),.4);put(g(n),boom(1.4,150,28),.7)
put(g(64),boom(.8),.5)
# duck the track a hair under the biggest hits, glue with soft clip
duck=np.ones(N)
for n in (0,27,32,48,56): duck*=1-.35*np.exp(-np.maximum(t-g(n),0)*9)*(t>=g(n))
y=np.tanh((m*1.55*duck[:,None]+fx*.75)*1.05);y*=np.interp(t,[START,START+.004,45.45,45.66],[0,1,1,0])[:,None];y*=.94/abs(y).max()
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-',sys.argv[2]],input=y.astype(np.float32).tobytes(),check=True)
print('peak',abs(y).max(),'rms',[round(float(np.sqrt((y[i:i+SR*4]**2).mean())),2) for i in range(0,N,SR*4)])
