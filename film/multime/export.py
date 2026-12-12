"""Ambalează imaginea, sunetul și subtitrările. Se rulează după montaj.mjs."""
from pathlib import Path
import subprocess as sp
import sys,json,hashlib
from editie import mesh,original,jury,duration,name,folder as cache
folder=Path(sys.argv[1]) if len(sys.argv)>1 else cache/'livrare'
folder.mkdir(exist_ok=True,parents=True)
base=folder/name
srt=base.with_suffix('.ro.srt')
film=base.with_suffix('.mp4')
def timestamp(t):
    s,ms=divmod(round(t*1000),1000)
    return f'00:{s//60:02}:{s%60:02},{ms:03}'
cues=json.loads((cache/'replici.json').read_text())
parts={
'liceu': [(0,'În ziua aceea, aflase că intrase\nla liceul pe care și-l dorea.')],
'seara': [(0,'Seara, la Beach, Please!\ns-a rănit grav.'),(2.63,'Avea 15 ani.')],
'singur': [(0,'A povestit că s-a ridicat singur'),(2.16,'și a mers să ceară ajutor\nunui agent de pază.')],
'imagine':[(0,'Imaginează-ți că, în mijlocul mulțimii,\nprietenul tău se prăbușește.')],
'aici':[(0,'Hei, mă auzi?\nSunt aici. Rămân cu tine.')],
'sos':[(0,'N-ai semnal la telefon.'),(1.85,'Ții apăsat pe butonul SOS.')],
'mesh':[(0,'Cu Voost Rescue Mesh,'),(1.61,'telefoanele voluntarilor din apropiere'),(3.84,'duc alerta, din om în om,\npână la dispecerat.')],
'operator':[(0,'Am primit alerta. Preiau eu cazul.')],
'gest':[(0,'Ridici brațele și le încrucișezi\ndeasupra capului.')],
'camera':[(0,'Voost X caută gestul în imaginile\ncamerelor de la festival.')],
'drona':[(0,'În simularea noastră, o dronă\ntransmite imagini de sus.')],
'verifica':[(0,'Un operator vede zona semnalată\nși verifică ce se întâmplă.')],
'persoana':[(0,'Pentru cei de pe scenă,\ne o mare de oameni.'),(3.36,'Pentru tine, e prietenul tău.')]}
if jury:
    parts.update({
      'varsta':[(0,'Avea 15 ani.'),(1.72,'Rănit la festival, s-a ridicat singur'),(4.52,'și a mers să ceară ajutor.')],
      'langa':[(0,'Imaginează-ți că e prietenul tău.'),(2.21,'Cum ceri ajutor fără să-l lași singur?')],
      'relee':[(0,'Cu Voost Rescue Mesh,'),(1.42,'telefoanele voluntarilor din jur'),(3.43,'pot duce alerta până la dispecerat.')],
      'operator':[(0,'Am primit alerta.'),(1.18,'Preiau eu cazul.')],
      'semn':[(0,'Ridici brațele în X, deasupra capului.'),(2.78,'Și ții semnul.')],
      'persoana':[(0,'Pentru cei de pe scenă,\ne o mare de oameni.'),(3.10,'Pentru tine, e prietenul tău.')]})
if mesh:
    parts.update({
      'sosire':[(0,'Mai întâi, pe telefonul tău apare o veste.'),(2.97,'Alerta a ajuns la dispecerat.')],
      'inapoi':[(0,'Acum, confirmarea lui face\ndrumul înapoi, prin mulțime.')],
      'ramai':[(0,'Și tu n-ai plecat nicio clipă de lângă el.')]})
if mesh or original:
    from editie import long_lines
    from muzica_mesh import starts
    assert [c[3] for c in cues]==list(starts if mesh else long_lines)
split=[]
for idx,(start,end,txt,k) in enumerate(cues):
    nxt=cues[idx+1][0] if idx+1<len(cues) else duration-.55
    pieces=parts.get(k,[(0,txt)])
    for i,(offset,s) in enumerate(pieces):
        till=start+pieces[i+1][0]-.05 if i+1<len(pieces) else min(end+.22,nxt-.08)
        assert 0<start+offset<till<duration and max(map(len,s.splitlines()))<=44
        split.append((start+offset,till,s))
srt.write_text(''.join(f'{i+1}\n{timestamp(t)} --> {timestamp(e)}\n{s}\n\n' for i,(t,e,s) in enumerate(split)),encoding='utf-8')
def ff(*args):sp.run(['ffmpeg','-v','error','-y',*args],check=True)
credit=('Exercițiu fictiv. Decor Beach, Please! 2026 estimativ. '
  'Mărturie din iulie 2025, Turnul Sfatului / Știrile Pro TV. '
  '© ESA WorldCover project 2021 v200 CC BY 4.0. Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. '
  'Contains modified Copernicus Sentinel data (2026). © OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright. '
  'Grafică și muzică originale cu OpenAI Codex. Voci sintetice și efecte ElevenLabs.')
if jury or original:
    from subtitrare import layout
    layout(cache,split)
if '--srt' in sys.argv:sys.exit(0)
title='Rămân cu tine | Voost Rescue Mesh'
if not mesh and not original:title+=' + Voost X'
ff('-i',cache/'imagine.mp4','-i',cache/'master.wav','-i',srt,
   '-map','0:v:0','-map','1:a:0','-map','2:s:0','-c:v','copy','-c:a','aac','-b:a','256k','-c:s','mov_text',
   '-metadata:s:a:0','language=ron','-metadata:s:s:0','language=ron','-metadata:s:s:0','handler_name=Română','-disposition:s:0','0',
   '-metadata','title='+title,'-metadata','artist=Voost Vision','-metadata','comment='+credit,'-movflags','+faststart',film)
def verify(f):
    streams=json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-of','json',f]))['streams']
    video,audio,sub=streams
    assert (video['codec_name'],video['width'],video['height'],video['pix_fmt'],video['avg_frame_rate'],int(video['nb_frames']))==('h264',1920,1080,'yuv420p','24/1',duration*24)
    assert audio['channels']==2 and audio['sample_rate']=='48000' and audio['codec_name']=='aac'
    assert sub['codec_name']=='mov_text' and sub['tags']['language']=='ron'
    assert all(abs(float(item['duration'])-duration)<.04 for item in [audio,video])
    ff('-xerror','-i',f,'-map','0:v','-map','0:a','-f','null','-')
    print(f.name,f.stat().st_size,hashlib.file_digest(f.open('rb'),'sha256').hexdigest())
verify(film)

if jury or original:
    copy=folder/(base.name+'-subtitrat-720p.mp4')
    ff('-i',film,'-map','0:v','-map','0:a','-vf',f'scale=1280:720:flags=lanczos,ass={cache}/scena.ass',
       '-c:v','libx264','-preset','veryfast','-threads','5','-crf','20','-c:a','copy','-movflags','+faststart',copy)
    ff('-xerror','-i',copy,'-f','null','-')
    print(copy.name,copy.stat().st_size,hashlib.file_digest(copy.open('rb'),'sha256').hexdigest())
