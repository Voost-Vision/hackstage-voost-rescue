# Dispecerat pe PC · Exercițiu prin IP și Bluetooth

Folosește numai alerte fictive. Exercițiul nu contactează serviciile de urgență. Poți testa pe un singur PC, fără internet, fără instalare de pachete și fără telefoane fizice.

**Pentru harta SOS în Chrome pe MacBook**, urmează [ghidul stației prin Bluetooth](mac/README.md). Acest montaj are un singur operator, un capăt Sunmi **Mac BLE** și o pagină locală pe portul 8788. Pornește separat montajul de mai jos numai când testezi și IP.

## Pornire pe PC

Din rădăcina proiectului, cu Python 3 și un browser cu Web Crypto, Web Locks, stocare locală și `AbortSignal.timeout`, rulează

```sh
python3 network/server.py
```

- Deschide **http://127.0.0.1:8788/** în browser pe PC. Folosește adresa exactă afișată la pornire. Ține fila deschisă.
- Adresa de bază pentru clienți este **http://127.0.0.1:8787**. Implicit ambele porturi acceptă doar conexiuni pe PC. Pe un telefon, 127.0.0.1 ar indica telefonul însuși.
- Poți schimba porturile cu `--console-port` și `--port`. Cu valoarea `0` sistemul alege un port liber. Păstrează același port al consolei și același profil de browser pentru a relua o rundă.

### Releu Bluetooth opțional

IP pornește automat, inclusiv fără Web Bluetooth sau dacă refuzi accesul. Pentru BLE, folosește un PC cu Bluetooth și un browser cu Web Bluetooth activ, de exemplu Chrome. În aceeași filă de pe portul 8788, apasă **Conectează releul** și alege dispozitivul care anunță serviciul din [contract](../docs/TRANSPORT.md). Așteaptă **Bluetooth · Releu conectat**. Consola ocupă rolul 2. Folosește telefoane cu rolurile separate A și B. Modul grupat Android ocupă deja rolul dispeceratului.

Arată fiecărui participant doar propriul cod. Același cod funcționează pe ambele căi. Releul nu are nevoie de coduri. Folosește doar această consolă pentru rundă. Ea încarcă din `desktop/` doar adaptorul [transport.js](../desktop/transport.js), disponibil exclusiv pe portul local al operatorului.

**Deconectează releul** lasă IP activ. La o întrerupere involuntară, browserul reîncearcă după 1, 2, 4, 8, apoi 16 secunde între încercări. Folosește **Oprește reconectarea** pentru a alege alt releu. După reîncărcarea paginii, selectează din nou releul.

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

## Demonstrație într-un minut prin IP

1. Arată fiecărui participant doar codul său de 16 cifre din consolă. Configurează în ambii clienți de probă aceeași adresă de bază a serviciului pentru telefoane.
2. Închide fila consolei. Trimite alerta A. Observă perioada fără confirmare. Redeschide consola în același profil și așteaptă confirmarea primirii pe A.
3. Trimite B de la același reper fictiv. Așteaptă primirea pe B. Oprește încercările pe A după primire. Apasă **Preiau cazul A** în consolă. Verifică pe A că ultima confirmare este încă primirea.
4. Reia aceeași alertă pe A. Verifică ambele telefoane. Numai A are preluarea confirmată, B are doar primirea. La dispecerat rămân două cazuri. Preluarea nu dovedește sosirea ajutorului.

### Varianta cu ambele căi

1. Într-o rundă nouă, conectează releul. Folosește doi clienți care pot repeta **același pachet** prin IP și prin BLE. Trimite simultan A și B de la același reper fictiv. Verifică două cazuri în consolă și primirea pe ambele telefoane.
2. Întrerupe releul și oprește temporar încercările pe telefoane. Apasă **Preiau cazul B**. Până la un nou răspuns, ambele telefoane trebuie să arate doar primirea.
3. Restabilește legătura și reia aceleași cereri. Doar B trebuie să confirme preluarea. A rămâne la primire. Verifică ambele telefoane și cele două cazuri din consolă. Pentru verificarea independentă a răspunsurilor pe fiecare cale, folosește proba automată de mai jos.

### Resetare

Oprește încercările pe telefoane. Apasă **Resetare** în consolă și confirmă cât timp serviciul este pornit. Se deconectează releul, se golesc cozile IP și se șterg cazurile și codurile acestui profil. Pagina generează două coduri noi. Resetează și clienții. Oprește serviciul cu Ctrl+C. Oprirea singură păstrează datele din browser.

## Ce transmite serviciul

Clienții folosesc [contractul pachetului](../docs/TRANSPORT.md). Trimite `POST /v1/alert/0` pentru A sau `POST /v1/alert/1` pentru B, cu `Content-Type: text/plain`, `Content-Length: 64` și exact cele 64 de caractere ASCII Base64 ale pachetului criptat, fără ghilimele sau linie nouă.

| Răspuns | Ce face telefonul |
| --- | --- |
| 202, corp gol | Repetă același pachet. Primirea la dispecerat rămâne neconfirmată. |
| 200, text/plain, 64 de caractere | Verifică răspunsul cu `Mesh.Phone.confirm`. După primire continuă încercările pentru preluare. |
| 400 sau 404 | Verifică formatul, antetele și ruta. Nu afișa o confirmare. |

Serverul ține în RAM câte 32 de pachete distincte pentru fiecare telefon, cu răspunsul atașat dacă există. O copie identică actualizează momentul ultimei încercări. La umplere este înlocuit pachetul cu încercarea cea mai veche. După 150 s de inactivitate, intrarea expiră la următorul acces. Sunt cel mult 16 conexiuni în lucru pe port. La întrerupere sau supraîncărcare clientul poate pierde o încercare.

Consola verifică serviciul la 500 ms. Numai portul local al consolei oferă pagina și schimbul de pachete prin `POST /v1/desk` cu originea paginii. Serverul nu primește codurile și nu decriptează alertele. Browserul folosește `Mesh.Desk` pentru a verifica și salva fiecare caz înainte să dea un răspuns. Identificatorul și slotul disting cazurile, chiar după repornirea serviciului. La preluare sau redeschidere, consola cere din nou pachetele și produce răspunsuri actualizate. Serviciul schimbă identificatorii temporari ai pachetelor și ignoră răspunsurile întârziate asociate celor vechi.

Pachetele BLE intră direct în același `Mesh.Desk` din filă, cu aceleași două coduri și aceleași cazuri. Răspunsul pleacă pe calea cererii, pe slotul primit. La fiecare cerere BLE validă, consola pregătește o confirmare cu starea curentă, inclusiv în timpul unei întreruperi IP. Pe fișa de simulare apare reperul fictiv. În rolul individual pe Android, cu permisiune și exclusiv prin BLE, telefonul include automat un singur punct real. SOS-ul pleacă și când poziția întârzie. Telefonul are 30 s de la SOS pentru a pregăti un singur punct. Îl poate trimite pentru [aceeași fișă](../docs/TRANSPORT.md#un-punct-după-sos) până la 120 s de la SOS, cât timp aplicația rămâne în prim-plan. [Harta locală pentru operator](mac/README.md) folosește poziția primită și poate funcționa fără acces la internet.

Un răspuns IP deja pregătit poate fi livrat când fila este închisă. Cazurile noi și actualizările au nevoie de fila activă. O preluare salvată în timpul unei întreruperi devine vizibilă pe telefon după revenirea conexiunii și o nouă încercare. Verifică pe telefon dacă a primit confirmarea. Conectarea releului sau scrierea pe legătura BLE nu dovedește primirea pe telefon.

Folosește un singur operator pe un PC de încredere. O a doua filă în același profil este blocată. Alte profiluri au coduri independente și pot perturba runda. Cazurile și codurile rămân lizibile în stocarea locală a browserului. Aplicațiile locale au acces la portul consolei. HTTP simplu lasă vizibile metadatele și permite copierea pachetelor criptate. Nu folosi date reale.

## Probe și măsurători

Din rădăcina proiectului rulează

```sh
python3 -B network/test_network.py
```

Suita pornește serviciile doar pe loopback, pe porturi temporare. Testul cap-coadă folosește Node.js cu Web Crypto și fetch, două instanțe `Mesh.Phone` și același cod `Station` cu `Mesh.Desk` ca pagina. Simulează acțiunile operatorului, persistența și pauzele. Controlează explicit schimburile HTTP. Nu așteaptă intervalul real al browserului sau al clientului Android.

Raportul JSON folosește un singur ceas monoton și milisecunde. Trimiterea, primirea pe PC și preluarea pe PC sunt raportate față de trimiterea inițială A. Duratele până la confirmări pornesc de la trimiterea fiecărui telefon. Reacția operatorului și întoarcerea confirmării sunt separate. `null` indică un eveniment neobservat până la finalul perioadei indicate. Raportul include prima încercare A fără răspuns, confirmările greșite și cazurile în plus.

În proba IP cu raport JSON, A și B au confirmat primirea, doar A a confirmat preluarea, fără cazuri suplimentare. Probele anterioare ale consolei IP au inclus blocarea celei de-a doua file și HTTPS pe loopback cu un certificat temporar de test, validat de client.

Pentru a include și pagina reală în Chrome fără interfață, indică executabilul instalat local.

```sh
CHROME=google-chrome python3 -B network/test_network.py
```

[Proba paginii](test_browser.cjs) folosește profiluri temporare și două telefoane `Mesh.Phone` simulate. Prima rundă dezactivează Web Bluetooth. În a doua, un **releu GATT simulat** în pagină livrează notificări și primește scrierile adaptorului. HTTP rulează pe loopback. A și B trimit simultan. Fiecare repetă propriul pachet pe ambele căi. Verificăm separat răspunsurile folosind câte o copie a stării de la trimitere. În ambele runde au rămas două cazuri și numai B a confirmat preluarea, inclusiv după reîncărcare. Proba include refuzul accesului, reconectarea automată, întreruperea schimbului IP în filă, afișarea ca text a unei descrieri fictive simulate și resetarea.

În această integrare nu am testat BLE fizic, selecția unui dispozitiv real, telefoane fizice, LAN, internet sau certificatul organizatorului. Proba GATT verifică mesajele și stările. Timpii sintetici din raportul IP nu estimează latența radio sau acoperirea într-un festival.

## Surse și contribuții

- Codul din acest director, interfața, probele și ghidul au fost create în proiect cu OpenAI Codex. Scenariul și distincția dintre primire și preluare provin din documentele proiectului.
- Integrarea extinde consola IP din `3b02089`. Folosim direct [web/mesh.js](../web/mesh.js) din `0f2ba92`, [web/style.css](../web/style.css) din `adb9399` și [desktop/transport.js](../desktop/transport.js) din `6b61bed`, conform [contractului](../docs/TRANSPORT.md) la `1a572c8`. Proba Chrome folosește același mecanism de automatizare locală ca [proba desktop](../desktop/tests/browser.test.cjs) din `ae8756b`. Pachetele și alertele de test sunt generate local, cu reperele fictive ale proiectului.
- Mediul verificat a inclus Python 3.12.3 și biblioteca sa standard (PSF License Version 2), cu OpenSSL 3.0.13 (Apache-2.0) pentru TLS. Proba automată folosește modulele integrate din Node.js 26.14.0 (MIT pentru proiectul Node.js). Proba paginii a folosit Google Chrome 158.0.8127.107 instalat local. Nu redistribuim aceste instrumente. Nu am adăugat biblioteci sau date externe.
