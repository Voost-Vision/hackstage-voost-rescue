# Voost Rescue Mesh · pachetul public al studioului

**Exercițiu · Reconstrucție 3D · Fără date radio**

[Acces la studio și comenzi](../README.md#studioul-public). Versiunea Cloudflare Workers Static Assets `5d475226-24fb-460f-9f97-ac070c08f094` din 12 decembrie 2026 folosește decorul extins și regia inclusă în pachet. Cele cinci intrări și descărcarea au același conținut HTML. Calea din adresă alege traseul la deschidere. Fișierul descărcat pornește în parc. Schimbarea configurației din panou păstrează traseul curent.

Din directorul `festival`, după instalarea dependențelor din fișierul de blocare, rulează `node publicare/pachet.mjs` pentru pregătire locală. Rezultatul este în `build/publicare/site`. Pachetul se reproduce fără acces la contul Cloudflare. Scriptul compară conținutul cu amprentele SHA-256 ale publicării. La o revizie, `node publicare/pachet.mjs --candidat` scrie separat în `build/publicare/candidat/` și afișează amprentele. Verifică fișierele și actualizează amprentele în `aprobat.json` înainte să pregătești pachetul public. Comanda separată `npm run deploy` din directorul generat verifică lista de fișiere și amprentele înaintea publicării. Folosește Wrangler din memoria locală npm și configurarea Cloudflare a gazdei la rulare.

`node publicare/verifica.mjs` deschide cele cinci adrese publice în Chrome pe Linux, verifică regia, descarcă studioul și compară octeții cu fișierul local. Apoi oprește accesul la rețea în contextul de test și verifică redarea și marcajul de exercițiu în modul de filmare. Proba folosește SwiftShader. Viteza pe un MacBook real rămâne de verificat.

În verificarea din 12 decembrie 2026, cele cinci trasee și descărcarea au răspuns HTTP 200, cu aceiași 853.990 de octeți după decompresie. Am comparat fiecare răspuns cu fișierul pregătit local. În Chrome am verificat și selecția după fragment de adresă, scara, cele 47 de poziții, trecerea între cele două configurații și încărcarea fișierului descărcat fără rețea. Doar HTML și regulile HTTP sunt incluse. Arhiva video, comparația cu satelitul și notițele de cercetare rămân locale.

OpenAI Codex a pregătit pachetul, regulile HTTP și probele la cererea lui Radu, din [materialele și componentele studioului](../README.md#origine-licențe-și-ai). [Wrangler 4.173.1](https://www.npmjs.com/package/wrangler/v/4.173.1), MIT sau Apache-2.0, este un instrument extern pentru publicare. [Cloudflare Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/) găzduiește fișierele. Indicația de neindexare lasă accesul public tuturor celor care au linkul.
