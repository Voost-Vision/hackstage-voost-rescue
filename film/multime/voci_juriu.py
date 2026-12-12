"""Replicile suplimentare ale montajului de un minut."""
from pathlib import Path
import base64, json, os, requests, wave
import voci

folder=Path('build/juriu')
extra={
    'varsta': 'Avea 15 ani. Rănit la festival, s-a ridicat singur și a mers să ceară ajutor.',
    'langa': 'Acum, imaginează-ți că e prietenul tău. Cum ceri ajutor fără să-l lași singur?',
    'relee': 'Cu Vust Rescue Mesh, telefoanele voluntarilor din jur pot duce alerta până la dispecerat.',
    'semn': 'Ridici brațele în X, deasupra capului. Și ții semnul.',
}
script={**voci.script,**extra}
def dubla(k):
    return folder/'duble' if k in extra else voci.dubla(k)
def record(lines=extra,path=dubla,seed=2642):
    session=requests.Session()
    session.headers['xi-api-key']=os.environ['ELEVENLABS_API_KEY']
    base='https://api.elevenlabs.io/v1/'
    q=session.get(base+'user/subscription',timeout=15)
    q.raise_for_status()
    quota=q.json()
    if quota['character_limit']-quota['character_count']<5000:
        raise SystemExit('Verifică bugetul inclus')
    for i,(k,txt) in enumerate(lines.items()):
        dest=path(k)/(k+'.wav')
        dest.parent.mkdir(parents=True,exist_ok=True)
        if dest.exists():continue
        model=dict(text=txt,model_id='eleven_v3',language_code='ro',seed=seed+i,
          voice_settings=dict(stability=.5,similarity_boost=.85,speed=.98))
        r=session.post(base+'text-to-speech/3z9q8Y7plHbvhDZehEII/with-timestamps',
           params=dict(output_format='pcm_44100'),json=model,timeout=90)
        r.raise_for_status()
        info=r.json()
        pcm=base64.b64decode(info['audio_base64'])
        dest.with_suffix('.json').write_text(json.dumps(info['alignment'],ensure_ascii=False))
        with wave.open(str(dest),'wb') as w:
            w.setparams((1,2,44100,0,'NONE','none'))
            w.writeframes(pcm)
        print(k,round(len(pcm)/88200,2),r.headers.get('character-cost'),flush=True)
if __name__=='__main__':record()
