# Dispecerat pe PC · Exercițiu de rețea

Folosește numai alerte fictive. Exercițiul nu contactează serviciile de urgență. Poți testa pe un singur PC, fără internet, fără instalare de pachete și fără telefoane fizice.

## Pornire pe PC

Din rădăcina proiectului, cu Python 3 și un browser cu Web Crypto, Web Locks, stocare locală și `AbortSignal.timeout`, rulează

```sh
python3 network/server.py
```

- Deschide **http://127.0.0.1:8788/** în browser pe PC. Folosește adresa exactă afișată la pornire. Ține fila deschisă.
- Adresa de bază pentru clienți este **http://127.0.0.1:8787**. Implicit ambele porturi acceptă doar conexiuni pe PC. Pe un telefon, 127.0.0.1 ar indica telefonul însuși.
- Poți schimba porturile cu `--console-port` și `--port`. Cu valoarea `0` sistemul alege un port liber. Păstrează același port al consolei și același profil de browser pentru a relua o rundă.

### Wi-Fi privat și HTTPS opționale

Pentru a conecta telefoane din rețeaua de exercițiu, organizatorul poate alege explicit adresa IPv4 privată a PC-ului. Exemplul presupune că PC-ul are adresa 192.168.10.8. Înlocuiește-o cu cea din rețeaua de probă.

```sh
python3 network/server.py --lan 192.168.10.8
```

Adresa pentru telefoane devine `http://192.168.10.8:8787`. Sunt acceptate numai adrese locale și clienți din intervalele 10.0.0.0/8, 172.16.0.0/12 și 192.168.0.0/16 în modul LAN. Folosește o rețea privată controlată. Unele dispozitive refuză HTTP simplu.

Pentru HTTPS, adaugă ambele fișiere PEM furnizate de organizator. Păstrează cheia privată pe PC, în afara proiectului. Certificatul trebuie să acopere adresa sau numele folosit de client, iar telefonul trebuie să aibă încredere în lanțul de certificate.

```sh
python3 network/server.py --lan 192.168.10.8 --cert /cale/lant.pem --key /cale/cheie.pem
```

În acest caz folosește `https://192.168.10.8:8787` dacă certificatul acoperă IP-ul. Poți omite `--lan` pentru HTTPS pe loopback. Consola rămâne pe HTTP la 127.0.0.1, pe portul ei separat. Serviciul nu oferă acces public sau o cale prin internet. Nu redirecționa porturile.

## Demonstrație într-un minut

1. Arată fiecărui participant doar codul său de 16 cifre din consolă. Configurează în ambii clienți de probă aceeași adresă de bază a serviciului pentru telefoane.
2. Închide fila consolei. Trimite alerta A. Observă perioada fără confirmare. Redeschide consola în același profil și așteaptă confirmarea primirii pe A.
3. Trimite B de la același reper fictiv. Așteaptă primirea pe B. Oprește încercările pe A după primire. Apasă **Preiau cazul A** în consolă. Verifică pe A că ultima confirmare este încă primirea.
4. Reia aceeași alertă pe A. Verifică ambele telefoane. Numai A are preluarea confirmată, B are doar primirea. La dispecerat rămân două cazuri. Preluarea nu dovedește sosirea ajutorului.

Pentru o rundă nouă, oprește încercările pe telefoane. Apasă **Resetare** în consolă și confirmă cât timp serviciul este pornit. Se golesc cozile și se șterg cazurile și codurile acestui profil. Pagina generează două coduri noi. Resetează și clienții. Oprește serviciul cu Ctrl+C. Oprirea singură păstrează datele din browser.

## Ce transmite serviciul

Clienții folosesc [contractul pachetului](../docs/TRANSPORT.md). Trimite `POST /v1/alert/0` pentru A sau `POST /v1/alert/1` pentru B, cu `Content-Type: text/plain`, `Content-Length: 64` și exact cele 64 de caractere ASCII Base64 ale pachetului criptat, fără ghilimele sau linie nouă.

| Răspuns | Ce face telefonul |
| --- | --- |
| 202, corp gol | Repetă același pachet. Primirea la dispecerat rămâne neconfirmată. |
| 200, text/plain, 64 de caractere | Verifică răspunsul cu `Mesh.Phone.confirm`. După primire continuă încercările pentru preluare. |
| 400 sau 404 | Verifică formatul, antetele și ruta. Nu afișa o confirmare. |

Serverul ține în RAM câte 32 de pachete distincte pentru fiecare telefon, cu răspunsul atașat dacă există. O copie identică actualizează momentul ultimei încercări. La umplere este înlocuit pachetul cu încercarea cea mai veche. După 150 s de inactivitate, intrarea expiră la următorul acces. Sunt cel mult 16 conexiuni în lucru pe port. La întrerupere sau supraîncărcare clientul poate pierde o încercare.

Consola verifică serviciul la 500 ms. Numai portul local al consolei oferă pagina și schimbul de pachete prin `POST /v1/desk` cu originea paginii. Serverul nu primește codurile și nu decriptează alertele. Browserul folosește `Mesh.Desk` pentru a verifica și salva fiecare caz înainte să dea un răspuns. Identificatorul și slotul disting cazurile, chiar după repornirea serviciului. La preluare sau redeschidere, consola cere din nou pachetele și produce răspunsuri actualizate. Serviciul schimbă identificatorii temporari ai pachetelor și ignoră răspunsurile întârziate asociate celor vechi.

Un răspuns deja pregătit poate fi livrat când fila este închisă. Cazurile noi și actualizările au nevoie de fila activă. O preluare salvată în timpul unei întreruperi devine vizibilă pe telefon după revenirea conexiunii și o nouă încercare. Confirmarea văzută pe telefon se verifică acolo.

Folosește un singur operator pe un PC de încredere. O a doua filă în același profil este blocată. Alte profiluri au coduri independente și pot perturba runda. Cazurile și codurile rămân lizibile în stocarea locală a browserului. Aplicațiile locale au acces la portul consolei. HTTP simplu lasă vizibile metadatele și permite copierea pachetelor criptate. Nu folosi date reale.

## Probe și măsurători

Din rădăcina proiectului rulează

```sh
python3 -B network/test_network.py
```

Suita pornește serviciile doar pe loopback, pe porturi temporare. Testul cap-coadă folosește Node.js cu Web Crypto și fetch, două instanțe `Mesh.Phone` și același cod `Station` cu `Mesh.Desk` ca pagina. Simulează acțiunile operatorului, persistența și pauzele. Controlează explicit schimburile HTTP. Nu așteaptă intervalul real al browserului sau al clientului Android.

Raportul JSON folosește un singur ceas monoton și milisecunde. Trimiterea, primirea pe PC și preluarea pe PC sunt raportate față de trimiterea inițială A. Duratele până la confirmări pornesc de la trimiterea fiecărui telefon. Reacția operatorului și întoarcerea confirmării sunt separate. `null` indică un eveniment neobservat până la finalul perioadei indicate. Raportul include prima încercare A fără răspuns, confirmările greșite și cazurile în plus.

În proba locală, A și B au confirmat primirea, doar A a confirmat preluarea, fără cazuri suplimentare. Am verificat separat în Chrome pe PC preluarea prin buton, reîncărcarea, blocarea celei de-a doua file și resetarea. Am verificat și transportul HTTPS pe loopback cu un certificat temporar de test, validat de client. Nu am testat LAN, internet, Bluetooth, telefoane fizice sau certificatul organizatorului. Timpii sintetici nu estimează performanța într-un festival.

## Surse și contribuții

- Codul din acest director, interfața, probele și ghidul au fost create în proiect cu OpenAI Codex. Scenariul și distincția dintre primire și preluare provin din documentele proiectului.
- Folosim direct [web/mesh.js](../web/mesh.js) din `0f2ba92` și [web/style.css](../web/style.css) din `adb9399`. Pachetele și alertele de test sunt generate local, cu reperele fictive ale proiectului.
- Mediul verificat a inclus Python 3.12.3 și biblioteca sa standard (PSF License Version 2), cu OpenSSL 3.0.13 (Apache-2.0) pentru TLS. Proba automată folosește modulele integrate din Node.js 26.14.0 (MIT pentru proiectul Node.js). Proba paginii a folosit Google Chrome 158.0.8127.107 instalat local. Nu redistribuim aceste instrumente. Nu am adăugat biblioteci sau date externe.
