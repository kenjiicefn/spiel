"""Finishes the generated recordings: trims, filters, levels and closes loops.
Run: python mischen.py <folder with the mp3 files> <output folder>"""
import subprocess,sys,numpy as np
SRC,OUT=sys.argv[1:3]
def read(n,rate=44100,ch=1):
    raw=subprocess.run(['ffmpeg','-v','error','-i',f'{SRC}/{n}.mp3','-ac',str(ch),'-ar',str(rate),'-f','f32le','-'],capture_output=True,check=True).stdout
    return np.frombuffer(raw,np.float32).reshape(-1,ch).astype(float)
def write(n,a,rate=44100,q=4):
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(rate),'-ac',str(a.shape[1]),'-i','-','-c:a','libvorbis','-q:a',str(q),'-map_metadata','-1','-fflags','+bitexact','-flags:a','+bitexact',f'{OUT}/{n}.ogg'],input=a.astype(np.float32).tobytes(),check=True)
def band(a,low,high,rate=44100):
    f=np.fft.rfft(a,axis=0);h=np.fft.rfftfreq(len(a),1/rate)[:,None]+1e-6
    return np.fft.irfft(f/np.sqrt(1+(low/h)**6)/np.sqrt(1+(h/high)**8),len(a),axis=0)
def rms(a): return np.sqrt((a**2).mean())
def peak(a,db): return a*10**(db/20)/np.abs(a).max()
def level(a,db):
    a=a*10**(db/20)/rms(a)
    return np.tanh(a*1.05)/1.05                       # soft ceiling
def trim(a,gate=.03,before=.004,rate=44100):
    k=np.nonzero(np.abs(a).max(1)>gate*np.abs(a).max())[0][0]
    return a[max(0,k-int(before*rate)):]
def fade(a,sec,rate=44100,start=.002):
    a=a.copy();n=min(len(a),int(sec*rate));a[-n:]*=np.linspace(1,0,n)[:,None]**1.5
    k=int(start*rate);a[:k]*=np.linspace(0,1,k)[:,None];return a
def loop(a,sec,rate=44100):
    n=int(sec*rate);t=np.linspace(0,np.pi/2,n)[:,None]
    head=a[:n]*np.sin(t)+a[-n:]*np.cos(t)            # equal power, tail runs into the head
    return np.concatenate([head,a[n:-n]])
def shot(src,out,db,low=70,high=12000,length=None,end=.12,gate=.03):
    a=trim(band(read(src),low,high),gate)
    if length: a=a[:int(length*44100)]
    write(out,fade(peak(a,db),end))
def bed(src,out,db,low,high,sec=1.,ch=2): write(out,level(loop(band(read(src,ch=ch),low,high),sec),db),q=3)
def pitch(a,semi):
    f=2**(semi/12);x=np.arange(0,len(a)-1,f);return np.interp(x,np.arange(len(a)),a[:,0])[:,None]

shot('espresso','espresso',-4,90,9000,end=.3); shot('milch','milch',-7,140,9000,end=.35,gate=.12)
shot('mahlwerk','mahlwerk',-5,90,9000,end=.3); shot('glocke','glocke',-6,300,14000,end=.3)
shot('ofen','ofen',-6,120,10000,end=.4); shot('geschirr','geschirr',-7,120,12000,length=.75,end=.15); shot('paket','paket',-8,70,8000,length=.5,end=.15)
shot('click','click',-12,150,10000,length=.16,end=.08,gate=.08)
shot('letter','letter',-9,150,11000,end=.2); shot('sale','sale',-7,140,12000,end=.25,gate=.12)
note=peak(trim(band(read('finish'),120,12000)),-10)     # one kalimba note becomes a rising chord
tune=np.zeros((int(2.3*44100),1))
for at,semi in [(0,0),(.13,4),(.26,7),(.42,12)]:
    n=pitch(note,semi);k=int(at*44100);n=n[:len(tune)-k];tune[k:k+len(n)]+=n
write('finish',fade(peak(tune,-7),.5))
bed('stimmen2','stimmen',-24,140,7500); bed('voegel','voegel',-27,350,11000); bed('stadt','stadt',-26,70,6000); bed('abend','abend',-28,70,9000); bed('brunnen','brunnen',-24,150,9000,ch=1)
for n,db in [('sternentanz',-21),('fensterplatz',-21),('markt',-21),('feierabend',-21)]:
    a=read('m_'+n,ch=2);a=a[:np.nonzero(np.abs(a).max(1)>.004)[0][-1]+1]
    write(n,fade(level(band(a,32,16000),db),2.6 if n in('markt','feierabend') else 1.,start=.02),q=3)
