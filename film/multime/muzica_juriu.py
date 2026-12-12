"""Montajul vocilor și partitura originală pentru 60 de secunde."""
import math
import numpy as np
from voci_juriu import script, dubla, folder

starts={'varsta':.29, 'daca':7.14, 'langa':9.39, 'sos':14.68, 'relee':18.96,
        'operator':25.02, 'fara':30.10, 'semn':32.10, 'camera':36.73,
        'drona':40.94, 'verifica':44.66, 'persoana':48.46, 'raman':54.25, 'final':56.33}

def edit(key,sound,rate):
    def join(a,b,c):
        left=sound[round(a*rate):round(b*rate)].copy()
        right=sound[round(c*rate):].copy()
        n=round(.018*rate)
        left[-n:]*=np.linspace(1,0,n)
        right[:n]*=np.linspace(0,1,n)
        return np.concatenate([left,right])
    if key=='langa':return join(.924,3.10,3.86)
    if key=='persoana':return join(0,3.05,3.68)
    stop={'varsta':6.56,'operator':2.48,'raman':1.58}.get(key)
    return sound[:round(stop*rate)] if stop else sound

def ambience(ambient):
    ambient('coasta',0,-32,.29,4.24)
    ambient('multime',.3,-34.5,2.52,4.5,5200)
    ambient('bataie',6.34,-27,.58,.82)
    ambient('susur',7.9,-39,.85,1.8,960)
    ambient('bataie',10.34,-30,.31,1.18)
    ambient('multime',14.28,-38,3.61,1.45,2700)
    ambient('susur',24,-40,1.63,2.41,1250)
    ambient('multime',29.5,-35,1.85,2.58,4500)
    ambient('rotor',39.97,-34,.94,1.37)
    ambient('susur',41.47,-38,1.2,2,1460)
    ambient('multime',44.97,-33,3.78,4.01,3800)
    ambient('bataie',50.79,-32,1.27,.9)
    ambient('coasta',54.76,-38,1.25,1.23)

def arpeggios(pad,note,pulse,progression,rests):
    for i,(at,end,ch) in enumerate(progression):
        d=end-at
        pad(at-.72,ch,d+1.86,-30+(2.2 if i>=6 else 0))
        beats=round(d/.5)
        for j in range(beats):
            k=j%8
            note(at+d*j/beats,ch[[1,2,3,2,4,2,3,2][k]]+(12 if k in [1,3,6] else 0),
                 -40+(2 if not k%4 else 0),.5*math.sin(.77*k+1),1.69)
            if i not in rests and k in [0,3,4,6]:pulse(at+d*j/beats,ch[0]-12,-31.6,.6)
        if i>=6:note(at+.01,ch[-1]+12,-35,.18,3.68)

def ending(pad,note):
    for a,m in [(51.68,69),(53.6,64),(55.94,65),(56.19,69),(56.49,72),(58.38,77)]:
        note(a,m,-33,.25*math.sin(a),min(3.4,60-a))
    pad(55.48,[41,48,53,57,60,69],4.48,-27)

def compose(pad,note,pulse,sweep,hit):
    # Leagă două planuri îndepărtate prin același motiv de pian.
    for at,ch,d,level in [(0,[38,45,53,64],4.63,-32),(2.55,[34,41,50,57],4.27,-31),
                          (8.66,[38,45,53],4.25,-34),(10.9,[34,41,53,57],4.73,-34)]:
        pad(at,ch,d,level)
    for at,m in [(.09,69),(1.83,64),(3.25,62),(4.68,58),(5.48,65),(9.25,50),(11.79,57),(13.23,64)]:
        note(at,m,-34,.31*math.sin(at),2.48)
    for i in range(7):pulse(3.25+.46*i,29,-30+.5*math.sin(i),.43)
    for a in [2.67,6.12,8.56,11.06,13.94,18.27,21.54,23.96,25.39,27.28,29.3,31.29,34.65,39.9,42.23,43.84,46.6,47.87,50.83,55.36]:
        sweep(a,1.19,-34,.26*math.sin(a))
    for a,m in [(3.25,34),(6.75,26),(9.25,26),(14.5,29),(19,34),(24.5,29),(30,26),(32,34),
                (35.25,29),(40.5,36),(42.75,34),(44.5,36),(48.5,29),(56,29)]:
        hit(a,m,-32 if a==6.75 else -30)
    progression=[
        (14.5,19,[38,45,53,57,64]), (19,22.25,[34,41,50,57,62]),
        (22.25,24.5,[41,48,53,60,69]), (24.5,28,[36,43,52,55,62]),
        (28,30,[41,48,53,57,60]), (30,32,[38,45,53,60,65]),
        (32,35.25,[34,41,50,57,65]), (35.25,40.5,[41,48,57,60,65]),
        (40.5,44.5,[36,43,55,60,64]), (44.5,48.5,[34,41,50,57,62]),
        (48.5,51.5,[41,48,53,57,60,69])]
    arpeggios(pad,note,pulse,progression,rests=(3,4))
    # Impulsuri distincte la plecare, la relee și la ambele confirmări.
    for a,m,pan in [(18.47,76,-.15),(19.14,74,.48),(20.06,77,-.27),(21.28,81,-.31),(22.94,84,-.43),
                    (24.06,84,-.38),(24.57,81,-.25),(27.97,76,-.18),(28.13,81,.16),
                    (34.68,74,.22),(36.62,77,.18),(36.82,81,.33),(44.62,77,0)]:
        note(a,m,-36,pan,1.08,True)
    ending(pad,note)

envelope=([0,5.8,6.85,8.86,9.44,25,26.3,27.6,28,51.26,52.4,55.54,56.17,59.9],
          [.91,.98,.08,.13,.95,.9,.45,.51,1.1,1.09,.32,.23,1,0])
