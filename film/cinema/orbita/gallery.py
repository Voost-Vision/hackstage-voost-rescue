"""Previzualizare autonomă din cadrele filmului decodat."""
from base64 import b64encode
from pathlib import Path

page = """<!doctype html>
<html lang="ro"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Voost Rescue Mesh · Exercițiu · Simulare 3D</title>
<style>
*{box-sizing:border-box}
body{margin:0;font:14px var(--font-sans,system-ui);color:var(--foreground,#8292a8)}
main,button{background-repeat:no-repeat;background-size:300% 400%;aspect-ratio:16/9}
main{width:100%;border-radius:11px}
nav{display:grid;grid-template-columns:repeat(6,1fr);gap:7px;margin:3px 1px}
button{width:100%;padding:0;border:none;border-radius:5px;cursor:pointer}
button[aria-pressed=true],button:focus-visible{outline:2px solid #ff8167;outline-offset:1px}
div{display:flex;align-items:center;gap:9px;margin:10px 0;font-weight:600}
output{margin-left:auto;font-size:13px;font-variant-numeric:tabular-nums}
@media(max-width:520px){nav{grid-template-columns:repeat(4,1fr)}div{font-size:12px}output{font-size:11px}}
</style>
<main role="img"></main>
<div><span></span><output></output></div>
<nav aria-label="Alege un cadru din film"></nav>
<script>
const sheet='data:image/jpeg;base64,SPRITE';
const titles=['Festivalul','Scena principală','Două secunde pe SOS','Ambele alerte așteaptă',
  'Releu voluntar','Alertele merg la dispecerat','Două cazuri distincte','Confirmările se întorc',
  'Ambele alerte primite','Operatorul a preluat doar A','Releul revine','Numai A vede preluarea'];
const frames=[48,116,211,311,402,516,581,654,701,828,854,921];
const nav=document.querySelector('nav'),stage=document.querySelector('main');
function put(el,i){
  el.style.backgroundImage='url("'+sheet+'")';
  el.style.backgroundPosition=(i%3)*50+'% '+(Math.floor(i/3)*100/3)+'%';
  el.setAttribute('aria-label',titles[i]);
}
function select(i){
  put(stage,i);
  document.querySelector('span').textContent=titles[i];
  document.querySelector('output').textContent=(frames[i]/24).toFixed(2).replace('.',',')+' s / 44 s';
  [...nav.children].forEach((el,k)=>el.setAttribute('aria-pressed',String(i===k)));
}
titles.forEach((v,i)=>{
  const b=document.createElement('button');b.title=v;put(b,i);b.onclick=()=>select(i);nav.appendChild(b);
});
select(5);
</script></html>"""
sheet = Path("build/voost-beach-please-cadre.jpg")
sheet.with_suffix(".html").write_text(page.replace("SPRITE", b64encode(sheet.read_bytes()).decode()))
