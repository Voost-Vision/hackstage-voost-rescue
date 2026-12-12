"""Partitură, sincronizare și mix stereo pentru filmele la 24 cadre pe secundă."""
import math,json
import numpy as np
from scipy import signal,ndimage
from scipy.io.wavfile import read,write
from editie import jury,mesh,original,folder,long_lines
if jury:
 if mesh:import muzica_mesh as short
 else:import muzica_juriu as short
 script,dubla,starts=short.script,short.dubla,short.starts
 duration=60
else:
 from voci import script,dubla
 duration=84
fs=44100
rng=np.random.default_rng(42)
N=duration*fs
sfx,score,vo=[np.zeros((N,2),np.float32) for _ in range(3)]
if jury:marks=list(starts.values())
else:
 marks=[.86,5.08,10.36,16.79,20.23,24.94,28.06,32.36,40.20,42.03,45.31,49.29,52.26,55.97,60.25,64.22,68.53,74.97,78.61]
 starts=dict(zip(script,marks,strict=True))
 if original:
  starts={key:starts[key] for key in long_lines}
  marks=list(starts.values())
def grid(d):return np.arange(round(fs*d))/fs
def gain(d):return 10**(d/20)
def rms(x):return np.sqrt((x*x).mean()+1e-12)
def taper(t,d,a,r):return np.minimum(1,t/a)*np.clip((d-t)/r,0,1)
def filt(x,hz,kind='lowpass',n=2):
 return signal.sosfilt(signal.butter(n,hz,kind,fs=fs,output='sos'),x,axis=0)
def put(dest,x,at,db,pan=0):
 i=round(at*fs);x=x[:N-i]
 if len(x)==0:return
 x=x*(gain(db)/rms(x))
 if x.ndim==1:x=x[:,None]
 dest[i:i+len(x)]+=x*np.array([math.sqrt(1-pan),math.sqrt(1+pan)])
def wav(k):
 rate,x=read(dubla(k)/(k+'.wav'))
 assert rate==fs
 return x.astype('float32')/32768
def ambient(k,at,db,fade=.5,decay=1,lp=None):
 x=wav(k)
 if lp:x=filt(x,lp)
 d=len(x)/fs
 put(sfx,x*taper(grid(d),d,fade,decay)[:,None],at,db)
def space(dest,length,mix,hz):
 t=grid(length)
 for channel in range(2):
  ir=filt(rng.normal(size=len(t)),hz)*np.exp(-6*t/length)*np.minimum(1,t/.085)
  ir[:int(.028*fs)]=0
  ir/=np.sqrt((ir*ir).sum())
  dest[:,channel]+=signal.oaconvolve(dest[:,channel],ir)[:N]*mix
# Voce apropiată și o scurtă replică la dispecerat.
duck=np.zeros(N,np.float32)
cues=[]
for k,at in starts.items():
 x=wav(k)
 if jury:x=short.edit(k,x,fs)
 x=filt(x,85,'highpass')
 if k=='operator':x=filt(x,4800)
 slow=np.sqrt(np.maximum(1e-6,ndimage.uniform_filter1d(x*x,size=4620)))
 x/=np.maximum(1,slow/(rms(x)*1.1))**.61
 d=len(x)/fs
 assert at+d<next((m for m in marks if m>at),duration),(k,at,d)
 x*=taper(grid(d),d,.009,.038)
 put(vo,x,at,-19.8 if k in ['aici','raman'] else -20.6, .055 if k=='operator' else -.045 if k in ['aici','raman'] else 0)
 duck[int(at*fs):int((at+d)*fs)]=1
 s=script[k].replace('S O S','SOS').replace('Vust Ics','Voost X').replace('Vust','Voost').replace('Beach, Please,','Beach, Please!')
 if jury and k=='langa':s=s.replace('Acum, imaginează','Imaginează')
 offset=19.5 if original and at>=68.5 else 0
 cues.append([at-offset,at+d-offset,s,k])
(folder/'replici.json').write_text(json.dumps(cues,ensure_ascii=False,indent=2))
space(vo,.92,.029,5100)
# Marea lasă loc publicului. Auzul se restrânge în momentul întrebării.
if jury:short.ambience(ambient)
else:
 ambient('coasta',0,-32,.7,3.8)
 ambient('multime',4.72,-32,2.4,2.3)
 ambient('susur',14.21,-39,1,1.8,1300)
 ambient('bataie',15.17,-26,.65,.6)
 ambient('bataie',20.17,-30,.6,1.6)
 ambient('susur',22.24,-39,1,1.7)
 ambient('multime',29.5,-39,2,1.9,2200)
 ambient('susur',44.3,-37,1.4,1)
 ambient('multime',49.1,-34,1.75,2.8,3200)
 if not original:ambient('rotor',59.46,-34,1.05,1)
 ambient('multime',63.09,-36,1.9,1.9,2900)
 ambient('susur',68.76,-38,1,2.9)
 ambient('bataie',70.77,-32,1.67,1.48)
 ambient('coasta',76,-36,1.3,1.9)
TAU=math.tau
def hz(m):return 440*2**((m-69)/12)
def note(at,m,level,pan=.0,d=3.25,bell=False):
 t=grid(d);f=hz(m);x=t*0
 for i,a in enumerate([1,.39,.2,.11,.08,.04,.019] if not bell else [1,.23,.052,.09]):
  p=i+1
  phase=TAU*f*p*(1+.00013*p*p)*t
  x+=a*(np.sin(phase)+.43*np.sin(phase*(1+.0017)))*np.exp(-t*(1+.37*p)*(1.12 if bell else .89))
 x+=.023*filt(rng.normal(size=len(t)),3200)*np.exp(-t*39)
 x*=taper(t,d,.009 if bell else .005,.53)
 put(score,x,at,level,pan)
def pad(at,chord,d,db):
 t=grid(d);osc=np.zeros((len(t),2))
 for j,m in enumerate(chord):
  for c in range(2):
   p=TAU*hz(m)*t*(1+(c*2-1)*.00173)+.165*np.sin(t*(3.46+.47*j)+c)+rng.uniform(0,6.28)
   y=np.sin(p)+.255*np.sin(2*p)+.14*np.sin(3*p)+.047*np.sin(4*p)+.023*np.sin(6*p)
   osc[:,c]+=y*(.95+.13*np.sin(4*t+j+c))*(1-.09*j)
 env=np.sin(np.clip(t/d,0,1)*np.pi)**.85
 put(score,osc*env[:,None],at,db)
def pulse(at,m,db,d=.36):
 t=grid(d)
 p=TAU*(hz(m)*t+1.57*(1-np.exp(-49*t)))
 put(score,(np.sin(p)+.16*np.sin(p*2))*np.exp(-t*6.2)*taper(t,d,.005,.14),at,db)
def sweep(at,length,db,pan=.24):
 t=grid(length);s=np.sin(t/length*np.pi)**3
 y=rng.normal(size=(len(t),2))
 y=filt(y,790)+.066*filt(y,5100)
 put(sfx,y*s[:,None],at,db,pan)
def hit(at,m,db):
 t=grid(2.6);p=TAU*(hz(m)*t+1.47*(1-np.exp(-21*t)))
 y=np.sin(p)+.28*np.sin(p*2)+.133*filt(rng.normal(size=len(t)),410)
 put(score,np.tanh(y*1.22)*np.exp(-t*2.35)*taper(t,2.6,.01,.46),at,db)
if jury:short.compose(pad,note,pulse,sweep,hit)
else:
 # Tema în re reia motivul la – mi – re.
 for at,ch,level in [(0,[38,45,53,64],-32),(3.46,[34,41,50,57],-30),(7.5,[41,48,57,65],-31),(11,[36,43,52,62],-33),
  (18.7,[38,45,53],-34),(22.5,[34,41,53,57],-36),(26.42,[36,43,52,62],-34)]:
  pad(at,ch,5.68,level)
 for at,m in [(.2,69),(2.4,64),(4.36,62),(5.07,58),(8,65),(10.2,69),(11.62,67),(14.07,64),(20.12,50),(23,57),(24.5,62),(27.87,64)]:
  note(at,m,-35 if at>14 else -33,.36*math.sin(at))
 for n in range(14):pulse(7.98+.49*n,29,-29+.5*math.sin(n),.42)
 for a in [4.1,7.26,14.4,19.1,27.22,31.54,36.3,39.2,43.97,48.08,51.25,55.03,59.42,63.41,67.57,71.69,76.1]:
  sweep(a,1.29,-34 if a<7 else -33,.23*math.sin(a))
 for a,m in [(5,34),(8,29),(15.48,26),(20,26),(28,29),(32.5,34),(40,29),(49,26),(52,34),(56,29),(60,36),(64,34),(68.5,29),(77,29)]:
  hit(a,m,-32 if a==15.48 else -30)
 chords=[[38,45,53,57,64],[34,41,50,57,62],[41,48,53,60,69],[36,43,52,55,62],[38,45,53,60,65],[34,41,50,57,65],[41,48,57,60,65],[36,43,55,60,64],[34,41,50,57,62],[36,43,52,55,64],[41,48,53,57,60]]
 for i,ch in enumerate(chords):
  at=28+4*i
  pad(at-.97,ch,6.61,-30+(2 if i in (6,7,8,9) else 0))
  for j in range(8):
   note(at+.5*j,ch[[1,2,3,2,4,2,3,2][j]]+(12 if j in [1,3,6] else 0),-40+(2 if not j%4 else 0),.46*math.sin(.77*j+1),1.78)
   if i not in (3,4) and j in [0,3,4,6]:pulse(at+.5*j,ch[0]-12,-31.6,.6)
  if i in (6,7,8,9,10):note(at+.01,ch[-1]+12,-35,.18,4)
 for a,m in [(31.99,76),(33.59,74),(35.27,77),(37.46,81),(39.32,84),(40.02,84),(40.2,81),(44.89,76),(45.08,81),(54.68,74),(56.55,77),(64.51,77),(64.72,81)]:
  note(a,m,-37,.42*math.cos(a),1.08,True)
 for a,m in [(72.62,69),(74,64),(76.91,65),(77.16,69),(77.43,72),(81.48,77)]:note(a,m,-33,.25*math.sin(a),3.7)
 pad(75.84,[41,48,53,57,60,69],7.65,-27.5)
space(score,3.35,.15,3700)
duck=ndimage.uniform_filter1d(duck,size=21500)
if jury:score*=np.interp(grid(duration),*short.envelope)[:,None]
else:score*=np.interp(grid(duration),[0,14.75,15.6,19.48,20.2,72.4,73.6,76.48,77.2,83.8],[.87,.93,.1,.17,.87,1,.29,.26,1,0])[:,None]
score*=np.power(.65,duck[:,None])
for name,z in [('voci',vo),('efecte',sfx),('partitura',score),('mix',vo+score+sfx)]:
 y=filt(z,30,'highpass')*taper(grid(duration),duration,.15,.93)[:,None]
 if original:
  # Păstrăm întreaga introducere. Leagă cele două ambianțe înainte de replica de la 49,03 s.
  a,b,n=round(49*fs),round(68.5*fs),round(.5*fs)
  blend=np.linspace(0,math.pi/2,n)[:,None]
  y=np.concatenate([y[:a-n],y[a-n:a]*np.cos(blend)+y[b-n:b]*np.sin(blend),y[b:]])
 print(name,round(20*np.log10(rms(y)),1),round(np.max(abs(y)),2))
 write(folder/(name+'.wav'),fs,y.astype('float32'))
