"""Reînregistrare opțională, doar în limita creditelor incluse. Păstrează dublele existente."""
from pathlib import Path
import base64, json, os, requests, wave

script = {
 'liceu': 'În ziua aceea, aflase că intrase la liceul pe care și-l dorea.',
 'seara': 'Seara, la Beach, Please, s-a rănit grav. Avea cincisprezece ani.',
 'singur': 'A povestit că s-a ridicat singur și a mers să ceară ajutor unui agent de pază.',
 'daca': 'Dar dacă nu se putea ridica?',
 'imagine': 'Imaginează-ți că, în mijlocul mulțimii, prietenul tău se prăbușește.',
 'aici': 'Hei, mă auzi? Sunt aici. Rămân cu tine.',
 'sos': 'N-ai semnal la telefon. Ții apăsat pe butonul S O S.',
 'mesh': 'Cu Vust Rescue Mesh, telefoanele voluntarilor din apropiere duc alerta, din om în om, până la dispecerat.',
 'primita': 'Afli când a ajuns.',
 'operator': 'Am primit alerta. Preiau eu cazul.',
 'raspuns': 'Și afli când un om a preluat cazul.',
 'fara': 'Dar dacă n-ai telefonul la tine?',
 'gest': 'Ridici brațele și le încrucișezi deasupra capului.',
 'camera': 'Vust Ics caută gestul în imaginile camerelor de la festival.',
 'drona': 'În simularea noastră, o dronă transmite imagini de sus.',
 'verifica': 'Un operator vede zona semnalată și verifică ce se întâmplă.',
 'persoana': 'Pentru cei de pe scenă, e o mare de oameni. Pentru tine, e prietenul tău.',
 'raman': 'Sunt aici. Rămân cu tine.',
 'final': 'Vust. Viața, pe primul loc.'
}
effects = {
 'multime': (11,'Wide stereo, immense open air summer music festival audience at night. A swell of excited distant cheering, whoops, many voices. No music, no words.'),
 'coasta': (8,'Gentle waves lapping onto a sandy seashore in summer, intimate stereo field recording, light wind, no birds, no music.'),
 'rotor': (5,'Small camera quadcopter flies close overhead, four propellers buzzing, approaches and recedes. Isolated stereo flyby, clean.'),
 'bataie': (5,'Inside the chest, isolated deep heartbeat, warm organic double thumps with silent spaces, steady, slightly fast. Absolutely no music.'),
 'susur': (8,'Outdoor festival audience voices heard through a wall, muffled, barely audible low boom of distant bass. Dreamlike crowd texture, no words.')}
folder=Path('build/audio')
def dubla(k):
    if k in ['aici','operator','raman'] or k in effects:return folder
    if k in ['mesh','primita','seara']:return Path('build/eng')
    return Path('build/ro')

def generate():
    folder.mkdir(exist_ok=True,parents=True)
    s=requests.Session()
    s.headers['xi-api-key']=os.environ['ELEVENLABS_API_KEY']
    base='https://api.elevenlabs.io/v1/'
    quota=s.get(base+'user/subscription',timeout=15)
    quota.raise_for_status()
    q=quota.json()
    if q['character_limit']-q['character_count']<5000: raise SystemExit('Verifică bugetul inclus')
    for i,k in enumerate([*script,*effects]):
        dest=dubla(k)/(k+'.wav')
        dest.parent.mkdir(parents=True,exist_ok=True)
        if dest.exists():continue
        if k in effects:
            seconds,text=effects[k]
            route='sound-generation'
            data=dict(model_id='eleven_text_to_sound_v3',duration_seconds=seconds,text=text,prompt_influence=.46)
        else:
            voice='t4BC7dZYcd5rQUJlgolT' if k in ['aici','raman'] else '8nBBDfYxYXmDNaqTCxPH' if k=='operator' else '3z9q8Y7plHbvhDZehEII'
            route=f'text-to-speech/{voice}/with-timestamps'
            data=dict(text=script[k],model_id='eleven_multilingual_v2',seed=855+i,
                voice_settings=dict(stability=.46,similarity_boost=.79,style=.23,speed=.97,use_speaker_boost=True))
            if dubla(k)!=folder:
                seed=2199+['mesh','seara','verifica','primita'].index(k) if dubla(k).name=='eng' else 7101+i
                data=dict(text=script[k].replace('cincisprezece','15'),model_id='eleven_v3',language_code='ro',seed=seed,
                     voice_settings=dict(stability=.5,similarity_boost=.85,speed=.98))
        r=s.post(base+route,params=dict(output_format='pcm_44100'),json=data,timeout=90)
        if not r.ok:
            print(k,r.status_code,r.json().get('detail',{}).get('status'));break
        if k in script:
            info=r.json()
            pcm=base64.b64decode(info['audio_base64'])
            dest.with_suffix('.json').write_text(json.dumps(info['alignment'],ensure_ascii=False))
        else:pcm=r.content
        with wave.open(str(dest),'wb') as w:
            w.setparams((2 if k in effects else 1,2,44100,0,'NONE','none'))
            w.writeframes(pcm)
        print(k,round(len(pcm)/88200,2),r.headers.get('character-cost'),flush=True)
if __name__=='__main__':generate()
