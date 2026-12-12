"""Planșă de selecție locală din cadrele decodate. Funcționează și offline."""
from base64 import b64encode
from pathlib import Path
from io import BytesIO

from PIL import Image

PAGE = """<!doctype html>
<html lang="ro"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Voost Rescue Mesh · Două propuneri de film</title>
<style>
*{box-sizing:border-box}
body{margin:0;color:var(--foreground, #747783);font:14px var(--font-sans,system-ui)}
nav{display:flex;align-items:center;gap:6px;margin-bottom:10px}
button{color:inherit;font:inherit;cursor:pointer;background:transparent;border:1px solid var(--border,#9494a7);border-radius:8px;padding:7px 13px}
button:hover{border-color:#e36b52}
nav [aria-pressed=true]{background:var(--foreground,#24253b);color:var(--background,#fff);border-color:transparent}
output{margin-left:auto;font-variant-numeric:tabular-nums;font-size:13px;text-align:right}
main{width:100%;aspect-ratio:16/9;border-radius:10px;overflow:hidden}
main,button.still{background-repeat:no-repeat;background-size:300% 400%}
#strip{display:grid;grid-template-columns:repeat(6,1fr);gap:7px;margin-top:10px}
button.still{padding:0;aspect-ratio:16/9;border:0;border-radius:5px}
button.still[aria-pressed=true]{outline:2px solid #ec7755;outline-offset:1px}
@media(max-width:500px){#strip{grid-template-columns:repeat(4,1fr)}button{padding:6px 9px}output{font-size:11px}}
</style>
<nav><button aria-pressed="true">Festival</button><button aria-pressed="false">Nocturn</button><output></output></nav>
<main role="img"></main>
<div id="strip"></div>
<script>
const sources=['FESTIVAL_DATA','NOCTURN_DATA'];
const moments=['01,75','07,17','11,75','17,00','19,54','21,42','24,58','27,08','29,92','34,63','38,13','41,50'];
const captions=['Scena','Fără semnal','În așteptare','Releul','Primul salt','Spre dispecerat','Operatorul','Două alerte','Primirea','Preluarea','Ambele telefoane','Finalul'];
const cuts=document.querySelectorAll('nav button'),screenFrame=document.querySelector('main');
const strip=document.querySelector('#strip'),time=document.querySelector('output');
let cut=0,frame=0;
function place(el,k){
  el.style.backgroundImage='url("data:image/jpeg;base64,'+sources[cut]+'")';
  el.style.backgroundPosition=(k%3)*50+'% '+(Math.floor(k/3)*100/3)+'%';
  el.setAttribute('aria-label',captions[k]+' · '+moments[k]+' s');
}
function show(){
  place(screenFrame,frame);
  time.textContent=moments[frame]+' s  /  44 s';
  cuts.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===cut)));
  Array.from(strip.children).forEach((el,k)=>{place(el,k);el.setAttribute('aria-pressed',String(k===frame));});
}
cuts.forEach((b,k)=>b.onclick=()=>{cut=k;show();});
captions.forEach((title,k)=>{
  const b=document.createElement('button');b.title=title;b.className='still';b.onclick=()=>{frame=k;show();};
  strip.appendChild(b);
});
show();
</script></html>"""


def sprite(name):
    with Image.open(f"build/voost-{name}-cadre.jpg") as source:
        buf = BytesIO()
        source.save(buf, format="JPEG", quality=86, subsampling=0)
        return b64encode(buf.getvalue()).decode("ascii")


Path("build/cadre.html").write_text(
    PAGE.replace("FESTIVAL_DATA", sprite("festival")).replace("NOCTURN_DATA", sprite("nocturn"))
)
