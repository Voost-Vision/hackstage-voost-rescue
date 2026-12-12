# Voost Rescue Mesh · pachetul public al studioului

**Exercițiu · Reconstrucție 3D · Fără date radio**

[Acces la studio și comenzi](../README.md#studioul-public). Versiunea Cloudflare Workers Static Assets `64e868b0-c4e4-491d-bc2e-264f1bba3b8b` din 12 decembrie 2026 folosește decorul din `9c4b00a` și regia inclusă în pachet. Cele trei intrări și descărcarea au același conținut HTML. Calea din adresă alege traseul la deschidere. Fișierul descărcat pornește în parc. Schimbarea configurației din panou păstrează traseul curent.

Din directorul `festival`, după instalarea dependențelor din fișierul de blocare, rulează `node publicare/pachet.mjs` pentru pregătire locală. Rezultatul este în `build/publicare/site`. Pachetul se reproduce fără acces la contul Cloudflare. Scriptul compară conținutul cu amprentele SHA-256 ale publicării. La o revizie, verifică modificările și actualizează amprentele pentru fișierele revizuite. Comanda separată `npm run deploy` din directorul generat verifică lista de fișiere și amprentele înaintea publicării. Folosește Wrangler din memoria locală npm și configurarea Cloudflare a gazdei la rulare.

`node publicare/verifica.mjs` deschide cele trei adrese publice în Chrome pe Linux, verifică regia, descarcă studioul și compară octeții cu fișierul local. Apoi oprește accesul la rețea în contextul de test și verifică redarea și marcajul de exercițiu în modul de filmare. Proba folosește SwiftShader. Viteza pe un MacBook real rămâne de verificat.

OpenAI Codex a pregătit pachetul, regulile HTTP și probele la cererea lui Radu, din [materialele și componentele studioului](../README.md#origine-licențe-și-ai). [Wrangler 4.173.1](https://www.npmjs.com/package/wrangler/v/4.173.1), MIT sau Apache-2.0, este un instrument extern pentru publicare. [Cloudflare Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/) găzduiește fișierele. Indicația de neindexare lasă accesul public tuturor celor care au linkul.
