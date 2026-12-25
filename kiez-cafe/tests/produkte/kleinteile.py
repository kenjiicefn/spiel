"""Small product parts in metres: loaves, extraction, gauge face, glass.
Run: KIEZ_OUT=/tmp/teile python kleinteile.py [Name ...], import see Kleinteile.md."""
import sys, os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","laden"))
from einbau import *
import bausatz

def mix(a,c,t): t=max(0,min(1,t)); return tuple(x+(y-x)*t for x,y in zip(a,c))
def rgb(h): return tuple(int(h[i:i+2],16) for i in(0,2,4))
def smooth(a,c,x): t=max(0,min(1,(x-a)/(c-a))); return t*t*(3-2*t)
def hexa(c,q=9): return "".join("%02x"%max(0,min(255,round(round(v/q)*q))) for v in c)
def surface(us,vs,point,tone,mat,wrap=False,q=9):
    """Grid of points, coloured face by face."""
    P=[point(u,v) for u in us for v in vs]; n=len(vs)
    k=len(bausatz.verts); t=stack[-1]; bausatz.verts.extend(t@Vector(p) for p in P)
    for i in range(len(us)-1):
        for j in range(n if wrap else n-1):
            l=(j+1)%n; u=(us[i]+us[i+1])/2; v=vs[j]+(vs[1]-vs[0])/2
            bausatz.faces.append((k+i*n+l,k+(i+1)*n+l,k+(i+1)*n+j,k+i*n+j)); bausatz.tones.append(hexa(tone(u,v),q)+mat)
def laib(kind):
    stick=kind==15; slim=kind>=14; radius=.019 if stick else(.024 if slim else .056); height=.017 if stick else(.024 if slim else .034)
    def taper(u): return m.sqrt(max(.0001,1-abs(u)**(6 if slim else 3.5)))
    def cut(u,a): t=(u+1)/2; return max(0,m.sin(m.tau*(t*5+.14*m.sin(a))))**9*max(0,m.cos(a))
    def fold(u,a): return m.cos(3*(a+m.tau*(u+1)/2*1.65))
    def point(u,a):
        r=taper(u)*((1+.139*fold(u,a)) if stick else 1-.14*cut(u,a)); return (u*.097,max(.001,height*(1+m.cos(a)*r)),radius*r*m.sin(a))
    def tone(u,a):
        c=mix(rgb("ad4e19"),rgb("e69a3c"),.5+.45*m.cos(a))
        if stick:
            c=mix(c,rgb("ffce56"),smooth(-.4,.84,fold(u,a)))
            if fold(u,a)<-.52: c=tuple(v*.76 for v in c)
        else: c=mix(c,rgb("ffe3a2"),cut(u,a))
        return c
    surface([-1+i/32 for i in range(65)],[m.tau*j/28 for j in range(28)],point,tone,"/plain",True)
def melted(u,v):
    t=m.sqrt(max(0,1-abs(u)**4)); rip=.95+.043*m.sin(u*17+v*3)+.026*m.cos(u*34-v); z=.047*v*t*rip; x=u*.086
    y=.034+.035*m.sqrt(max(0,1-(z/.056)**2))*m.sqrt(max(0,1-abs(x/.097)**3.5)); return (x,y+.0025+.001*m.sin(u*13+v*8)-.006*abs(v)**7,z)
def seed(x,y,z,a,b2,c,tone,yaw,pitch=0):
    with at(x,y,z,yaw,pitch): ball(0,0,0,a/2,b2/2,c/2,tone,8,5)
def gebaeck(k):
    q=random.Random(k)
    for p in range(2 if k==15 else 1):
        dz=(p-.5)*.05 if k==15 else 0
        with at(0,0,dz): laib(k)
        if k==15:
            for j in range(18):
                x=(j-8.5)*.0096; az=m.sin(j*3.7+p)*.78; r=m.sqrt(1-abs(x/.097)**6)*(1+.139*m.cos(3*(az+m.tau*(x/.194+.5)*1.65))); seed(x,.017*(1+r*m.cos(az)),dz+.019*r*m.sin(az),.007,.0026,.004,["f9da8f","a14716","f89b25"][j%3]+"/plain",j*.6,az)
    if k==9:
        surface([(i-24)/24 for i in range(49)],[(j-12)/12 for j in range(25)],melted,lambda u,v:mix(rgb("ffcc54"),rgb("ac4415"),smooth(.41,1,m.sin(14*u+m.cos(7*v))*m.cos(9*v+m.sin(u*11)))),"/enamel",q=12)
        for i in range(28):
            x,y,z=melted(m.sin(i*12.32)*.86,m.cos(i*7.4)*.84); seed(x,y+.0005,z,.009,.004,.006,["ffd56c","ef9d32"][i%2]+"/plain",i)
            if i%2: box(x,y+.0027,z,.009,.0012,.0022,"457138/plain",.0004,turn=i*.7,roll=.15)
    elif k!=15:
        for j in range(16 if k==8 else 12):
            z=m.sin(j*1.8)*.013; h=.024 if k==14 else .034; x=(j-7.5 if k==8 else j-5.5)*.011; y=h*(1+m.sqrt(1-abs(x/.097)**(6 if k==14 else 3.5))*m.sqrt(1-(z/(.024 if k==14 else .056))**2)); seed(x,y-.001,z,.008,.003,.004,"f5d399/plain",j)
def zifferblatt():
    lathe_f(0,0,-.0005,.0265,.0008,"f7f0dd/plain",40)
    for i in range(21): a=2.2-4.4*i/20; l=.0045 if i%5==0 else .0026; box(.0225*m.sin(a),.0225*m.cos(a),.0006,.0007,l,.0004,"1b2a2c/plain",0,roll=-a)
    for i in range(7): a=-1.3-.13*i; box(.0188*m.sin(-a),.0188*m.cos(a),.0006,.0025,.0013,.0004,"c4442f/plain",0,roll=a)
    text("bar",0,-.0125,.0006,.008,"1b2a2c/plain",.0003); text("9",0,.0125,.0006,.0065,"1b2a2c/plain",.0003)
def spiegel(milk):
    c="c68a52" if milk else "8f461b"; lathe(0,.139,0,[(.064,0),(.064,.003),(.0605,.0021),(0,.002)],c+"/enamel",40)
jobs={**{"Gebaeck%d"%k:(lambda k=k:gebaeck(k)) for k in(8,9,14,15)},"Zifferblatt":zifferblatt,"Kaffeespiegel0":lambda:spiegel(0),"Kaffeespiegel1":lambda:spiegel(1),
 "Scheibe":lambda:box(0,0,0,1,1,1,"ffffff/base",0),"Auslauf":lambda:lathe(0,-.008,0,[(.0036,0),(.0052,.001),(.006,.006),(.006,.016),(0,.016)],"99948c/metal",20),
 "Strahl":lambda:lathe(0,-.5,0,[(0,0),(.0016,0),(.0021,.4),(.0029,1),(0,1)],"8a451b/enamel",14),"Tropfen":lambda:lathe(0,-.0035,0,[(0,0),(.0022,.0008),(.003,.0022),(.0022,.0043),(.0007,.0068),(0,.007)],"693012/enamel",12),
 **{"Blase%d"%k:(lambda k=k:ball(0,0,0,.0012+.00035*k,.0007,.0012+.00035*k,"f3ddae/enamel",10,6)) for k in range(3)},
 "Kaffee":lambda:lathe(0,-.0015,0,[(0,0),(.0605,0),(.061,.003),(.0585,.0024),(0,.0024)],"5e2c14/enamel",40),"Schaum":lambda:lathe(0,-.0005,0,[(0,0),(.0588,0),(.059,.0006),(.056,.001),(0,.001)],"d89248/enamel",40),
 "Welle":lambda:tube([(.0165*m.cos(m.tau*i/36),0,.0165*m.sin(m.tau*i/36)) for i in range(37)],.0005,"d89248/enamel",7,caps=False),"Wolke":lambda:ball(0,0,0,.5,.5,.5,"ffffff/base",18,11)}
if __name__=="__main__":
    names=sys.argv[1:] or list(jobs)
    if names==["list"]: print(" ".join(jobs)); sys.exit()
    for n in names: R.seed(sum(map(ord,n))); jobs[n](); save(n)

