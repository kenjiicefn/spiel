"""Generate original mono effects. Run from projekt, then run klang_import.gd."""
from math import sin,exp,tau,tanh,pi
import wave,random,array,os
rng=random.Random(3107)
rate=32000
os.makedirs('/tmp/kiezton',exist_ok=True)
def tone(t,f,d):
    return sin(t*tau*f)*exp(-t/d) if t>=0 else 0
for name,length in [('holz',.29),('stein',.22),('weg',.33),('auf',.51),('zu',.52),('kasse',.24),('klack',.09),('feder',.5),('pfeil',.2),('hebel',.1),('reissen',1.45),('brett',1.45)]:
    data=[]
    low=0
    slow=0
    crack=0
    phase=0
    for i in range(round(rate*length)):
        t=i/rate
        noise=rng.uniform(-1,1)
        low+=.35*(noise-low)
        slow+=.12*(low-slow)
        if name=='glocke':
            x=sum(a*(tone(t,f,d)+.64*tone(t-.13,f*1.257,d*.72)) for a,f,d in [(1,1254,.37),(.48,1260,.29),(.34,2911,.21),(.18,4309,.12)])
        elif name in ['auf','zu']:
            u=t/.43
            a=.68 if name=='auf' else 1.
            x=(slow+low*.34)*(1+.3*sin(t*111))*max(0,sin(u*pi))+.18*tone(t,619,.024)+.3*tone(t,179,.045)
            x+=a*(tone(t-.418,105,.037)+.4*tone(t-.42,310,.026)+.23*tone(t-.43,988,.012))
        elif name=='mahlwerk':
            phase=tau*(143*t-4*exp(-t*14)+.13*sin(21*t))
            x=(.29*sin(phase)+.21*sin(phase*3)+.12*sin(phase*8)+low*.83+slow)*(1+.15*sin(92*t))*min(1,t*18,(length-t)*8)
        elif name=='kasse':
            x=tone(t,1230,.067)+.72*tone(t-.082,1640,.057)
        elif name=='klack':      # Two pool balls
            x=tone(t,2350,.011)+.6*tone(t,4100,.006)+.3*tone(t,980,.014)+.25*noise*exp(-t/.002)
        elif name=='feder':      # Bell of the pinball machine
            x=tone(t,1568,.12)+.5*tone(t,3140,.08)+.3*tone(t,4710,.04)+.5*tone(t,140,.02)
        elif name=='pfeil':      # Point into sisal
            x=.9*tone(t,168,.03)+.5*tone(t,410,.014)+1.6*low*exp(-t/.012)
        elif name=='hebel':      # Flipper coil
            x=tone(t,128,.018)+.7*tone(t,720,.006)+.8*low*exp(-t/.006)
        elif name=='reissen':    # Three pulls at old paper
            k=int(t/.47); u=(t-k*.47)/.47
            pull=max(0,sin(min(1,u*1.25)*pi))**.6*(.6+.2*k)
            if rng.random()<.012+.05*pull*u: crack=rng.uniform(.5,1.6)
            crack*=.93
            x=pull*((noise-low)*(.22+crack)+.5*(low-slow)*crack)
        elif name=='brett':      # A nail gives way, then the board drops
            u=min(1,t/.95)
            phase+=tau*(210+150*u+30*sin(t*17))/rate
            grip=max(0,sin(t*tau*13))**3
            x=(.35*sin(phase)+.25*sin(phase*2.7)+.5*(low-slow))*grip*sin(u*pi)*.8
            x+=1.5*tone(t-.96,190,.03)+.9*(noise-low)*exp(-abs(t-.96)/.012)*(t>.955)
            x+=sum(a*(tone(t-b,118,.05)+.5*tone(t-b,301,.03)) for a,b in [(1.,1.14),(.5,1.25),(.25,1.32)])
        else:
            f,d={'holz':(116,.055),'stein':(238,.034),'weg':(92,.042)}[name]
            x=tone(t,f,d)+.41*tone(t,f*1.88,d*.75)+.4*tone(t-.071,f*.9,.033)
            x+=low*exp(-t/.033)*1.5+(noise-low)*exp(-abs(t-.078)/.033)*(.53 if name=='weg' else .13)
        data.append(tanh(x)*min(1,t*350,(length-t)*60))
    peak=max(map(abs,data))
    with wave.open('/tmp/kiezton/'+name+'.wav','wb') as out:
        out.setparams((1,2,rate,0,'NONE',''))
        out.writeframes(array.array('h',(round(27000*x/peak) for x in data)).tobytes())
