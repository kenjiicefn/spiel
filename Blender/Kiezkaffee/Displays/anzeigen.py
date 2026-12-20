from pathlib import Path
import subprocess
for i,art in enumerate(['Verkauf','Lager','Kasse']):
 a=['<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">']
 def rect(x,y,w,h,c,r=0):a.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="#{c}"/>')
 def label(x,y,t,k=28,c='273934',bold=0):a.append(f'<text x="{x}" y="{y}" font-family="DejaVu Sans" font-size="{k}" fill="#{c}" font-weight="{700 if bold else 400}">{t}</text>')
 def path(p,c,w):a.append(f'<polyline points="{p}" fill="none" stroke="#{c}" stroke-width="{w}" stroke-linejoin="round"/>')
 rect(0,0,1920,1080,'edf0ef');rect(0,0,1920,46,'17201f')
 label(25,30,'Kiezkaffee     Datei     Bearbeiten     Ansicht     Fenster     Hilfe',18,'eff2f1');label(1630,30,'WLAN       Mo.  08.06.     16:42',17,'eff2f1')
 rect(0,46,298,1034,'203532');label(36,127,'Kiezkaffee',34,'ffffff',1);label(38,166,'Filiale 01    /    Berlin',19,'b1c9be')
 for j,n in enumerate(['Verkauf','Lager','Kasse','Produkte','Personal','Abrechnung','Einstellungen']):
  y=255+j*76
  if i==j:rect(14,y-43,268,64,'3e6057',8)
  rect(38,y-20,20,20,'c39b65' if i==j else '95b2a8',4);label(80,y,n,24,'edf3ee',j==i)
 label(34,1027,'Team  ·  Frühschicht',20,'c1d9cf')
 label(357,151,['Tagesumsatz','Warenbestand','Offene Bons'][i],49,'1e3532',1)
 label(1498,146,'Montag, 8. Juni 2026',26,'596c65')
 for j,(n,v) in enumerate([[('Umsatz','1.842,50 €'),('Bestellungen','246'),('Ø Bon','7,49 €')],[('Artikel','8'),('Nachbestellen','2'),('Letzte Lieferung','14:15')],[('In Arbeit','5'),('Abholbereit','2'),('Wartezeit','4 Min.')]][i]):
  x=356+j*509;rect(x,215,478,173,'ffffff',10);label(x+32,269,n,25,'63736e');label(x+30,345,v,47,'203932',1)
 rect(356,425,1496,590,'ffffff',10)
 if i==0:
  label(395,493,'Umsatz je Stunde',30,'233735',1)
  for j in range(5):
   y=575+j*86;rect(513,y,1280,2,'e6e9e9');label(397,y+8,str(400-j*100)+' €',21,'70817a')
  for j,l in enumerate(['08','09','10','11','12','13','14','15','16']):
   label(544+j*145,962,l+':00',20,'5a6863')
   rect(538+j*145,919-[56,135,174,88,103,158,188,171,122][j],38,[56,135,174,88,103,158,188,171,122][j],'cecac0',4)
   h=[87,158,261,116,132,195,286,220,130][j];rect(581+j*145,919-h,38,h,'307763',4)
  label(1351,491,'Vortag         Heute',23,'485b53');rect(1318,471,20,20,'cecac0');rect(1491,471,20,20,'307763')
 else:
  heads=['Artikel','Bestand','Soll','Auslastung','Status'] if i==1 else ['Bon','Tisch','Artikel','Summe','Status']
  for x,t in zip([395,784,1042,1255,1606],heads):label(x,487,t,24,'576c62',1)
  for j,n in enumerate(['Kaffeebohnen','Vollmilch','Teig','Käse','Haferdrink','Mandeldrink','Matcha','Beeren']):
   y=546+59*j;rect(390,y-36,1421,1,'d7deda');p=[86,47,55,18,72,48,66,21][j]
   vals=[n,str(p),'100','',('Bestellen' if p<25 else 'Verfügbar')] if i==1 else ['#'+str(248-j),str(3+j),str(1+j%4),str((j+2)*2)+',50 €','Offen' if j<5 else 'Abholbereit']
   for x,t in zip([395,784,1042,1255,1606],vals):label(x,y,t,23,'a64620' if p<25 and i==1 else '273934')
   if i==1:rect(1255,y-15,240,12,'e6eeea',5);rect(1255,y-15,p*2.4,12,'c67237' if p<25 else '327b63',5)
 a.append('</svg>');p=Path(__file__).parent/(art+'.svg');p.write_text(''.join(a));subprocess.run(['inkscape',str(p),'-o',str(p.with_suffix('.png'))],check=True)
