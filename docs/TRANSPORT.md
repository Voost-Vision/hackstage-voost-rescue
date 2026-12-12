# Contract tehnic de lucru pentru prototip

Punctele terminale folosesc `web/mesh.js`. Porturile 0 și 1 sunt telefoanele A și B, portul 2 este dispeceratul. Releul redirecționează exclusiv între 0 sau 1 și 2, în ambele sensuri. Un pachet este un șir Base64 de 64 de caractere ASCII, expresia `[A-Za-z0-9+/]{62}==`. Câmpul `slot` este 0 sau 1. Un telefon poate trimite doar pe propriul slot. Dispeceratul răspunde pe slotul primit. Mesajele se pot pierde. Telefonul repetă cererea cu același identificator pentru a obține ambele confirmări.

## Extensie BLE pentru legătura cu releul Android

Serviciul anunțat de releu are UUID `63c31e00-0b15-4f20-99e9-2b473c4e6300`. Caracteristica de scriere cu răspuns are UUID `63c31e01-0b15-4f20-99e9-2b473c4e6300`. Caracteristica de notificări are UUID `63c31e02-0b15-4f20-99e9-2b473c4e6300` cu CCCD standard. Fără nume sau adrese în aplicație.

Clientul central se abonează la notificări, apoi scrie cei doi octeți `[0xF0, port]` pentru a înregistra rolul. Pentru fiecare mesaj, în ordine, trimite patru fragmente prin scriere cu răspuns. În sens invers, releul trimite aceleași patru fragmente prin notificări către clientul destinație. Un fragment conține `[slot, index]` urmat de 16 octeți din șirul ASCII. Indexul ia valorile 0, 1, 2, 3. Nu se intercalează mesaje pe aceeași conexiune. Indexul 0 începe un mesaj nou. O discontinuitate anulează asamblarea. Mesajele incomplete se uită la deconectare. Releul rămâne opac și nu confirmă niciodată primirea la dispecerat.

## Interfața paginii locale cu gazda

Aplicația mobilă încarcă `web/index.html`, `web/mesh.js`, `web/app.js` și `web/style.css`, cu Web Crypto și stocare locală. Înainte de pornirea paginii, gazda expune `window.Voost.configure(role)` și `window.Voost.send(port, slot, packet)`. Rolurile 0, 1, 2 sunt terminalele, 3 este releul, 4 grupează cele trei terminale pentru proba Android cu două dispozitive, iar −1 închide legăturile. Pe iOS, `window.Voost.ios = true` ascunde proba cu roluri grupate BLE. `setRelay(boolean)` activează ori oprește retransmiterea cu acord, independent de client. `setRoute(endpoint)` configurează ruta opțională pe telefon și releu. Gazda trimite `meshRelay(enabled,mask,count,state)` și `meshNetwork(state)` separat de starea clientului BLE. Pagina expune `window.meshFrame(port, slot, packet)` și `window.meshLink(mask, count, status)`. Masca are bitul fiecărui port conectat, contorul indică pachete retransmise, iar starea este una dintre `ready`, `dial`, `listen`, `disabled`, `retry`, `permission` sau `unsupported`. Configurarea și transmiterea sunt asincrone și nu returnează valori.

## Probă BLE cu două dispozitive Android

În această probă, când toate cele trei porturi sunt libere, un singur client se poate înregistra cu `[0xF0, 4]`. Telefonul găzduiește ambele identități și stația. Același canal GATT transportă toate fragmentele. Primul octet păstrează slotul în bitul 0, iar bitul 1 indică sensul de la stație spre participant. Releul extern face conversia în ambele sensuri. Clientul nu livrează nimic local, iar în această probă ruta IP directă este dezactivată. Un releu conectat la trei terminale separate continuă să folosească formatul obișnuit.

## Poziția fictivă în pachet

Blocul de 18 octeți al cererii conține 16 octeți de identificator aleator și doi octeți de date. În fiecare dintre ultimii doi octeți, biții 0 și 1 păstrează reperul, respectiv motivul. Biții 2 și 3 ai primului aleg unul din patru profiluri, inclusiv doar reperul. Biții 4–7 ai primului octet și bitul 2 al celui de-al doilea codifică poziția X din grilă, iar biții 3–7 ai celui de-al doilea codifică Y. Întreaga grilă este fictivă, 32 × 32 celule la pas de 2 m. Reperul se află la (16, 16). Precizia și vechimea sunt presetări la momentul trimiterii. Coordonatele se raportează doar la reperul inventat și nu se actualizează.

Mesajul se cifrează integral cu AES-GCM, inclusiv grila. Formatul păstrează cele patru fragmente BLE și identificatorul la reluare. Alertele vechi cu reper și motiv rămân lizibile. Pentru profilurile noi actualizează și dispeceratul. Releul nu are nevoie de modificări. Acest protocol de exercițiu nu transmite poziția reală.
