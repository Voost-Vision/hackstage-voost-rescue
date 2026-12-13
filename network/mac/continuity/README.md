# Harta și lista din Chrome după o rundă lungă

În [demonstrația pe Mac](../README.md#pornește-stația), deschide **Listă**. Verifică numărul de lângă **Ultima alertă**. Apasă **Preiau cazul** pentru numărul dorit. Dacă telefonul completează cazul cu un punct, **Poziție după SOS** apare pe aceeași fișă, inclusiv în istoric. Dacă apare **Aștept stația locală…**, așteaptă revenirea listei și verifică starea cazului înainte de a apăsa din nou. O comandă ajunsă deja la stație poate fi executată chiar dacă răspunsul către listă s-a pierdut.

În **Hartă SOS**, o citire blocată lasă vizibilă ultima stare, etichetată **Stație indisponibilă**. Așteaptă restabilirea afișării. La mesajul **Preluare neconfirmată**, verifică numărul și starea cazului. Dacă harta nu se încarcă, fișa păstrează coordonatele primite și comanda de preluare. Un SOS primit în timpul unei preluări nu mută comanda pe alt caz.

## Probă offline

Din rădăcina proiectului, cu Python 3, Node.js și Google Chrome instalate local, rulează

```sh
python3 -B -m unittest -v network.mac.continuity.test_screen
```

Dacă executabilul se numește altfel decât `google-chrome`, indică-i calea în `VOOST_CHROME`. [Lansatorul](chrome-offline.sh) permite traficul local pe 127.0.0.1 și blochează rezoluția numelor externe. Proba pornește serviciul pe un port temporar și Chrome în profiluri de probă. La terminare închide serviciul și șterge profilurile. Fiecare rulare pornește cu date noi.

[Proba HTTP](test_screen.py) publică 500 de fișe deschise, alternând poziția cu lipsa ei. Corpul JSON de 118.861 de octeți era refuzat pe versiunea `7be5481`. Proba verifică citirea integrală, livrarea o singură dată a comenzii pentru ultima fișă și păstrarea stării după mesaje incorecte. Mai trimite ultimul octet al unei comenzi după 1,6 s și verifică refuzul ei în timp ce alte publicări și citiri reușesc.

[Proba în Chrome](round.mjs) încarcă în stație 1.000 de cazuri fictive deja preluate, 500 cu poziție și 500 fără. Două telefoane simulate trimit apoi câte o alertă nouă. A include o poziție sintetică, B trimite fără poziție.

1. Proba blochează publicarea și citirea listei, pe rând înainte de răspuns și la citirea JSON. Ambele revin singure. Lista arată 1.002 cazuri și marchează corect ultima alertă.
2. Pentru celălalt caz nou, o apăsare se pierde înainte de a ajunge la serviciu. La următoarea, serviciul trimite comanda spre stație, iar proba eliberează răspunsul după expirare. Ambele cazuri rămân deschise.
3. Cu releul simulat oprit, operatorul preia explicit cazul #1002. Ambele telefoane au doar primirea confirmată până la reconectare. La revenire repetă aceleași alerte. Rămân 1.002 cazuri, dintre care 1.001 preluate. Primele 1.000 rămân intacte.

| Ultima alertă | Telefonul A după revenire | Telefonul B după revenire |
| --- | --- | --- |
| A cu poziție | Alertă preluată | Alertă primită |
| B fără poziție | Alertă primită | Alertă preluată |

Pe Linux, la 12 decembrie 2026, cele patru probe din `694afac` au trecut, inclusiv ambele rânduri din tabel. Au trecut și cele 11 teste existente ale stației. Pentru a le rula împreună folosește

```sh
CHROME="$PWD/network/mac/continuity/chrome-offline.sh" python3 -B -m unittest -v network.mac.continuity.test_screen network.test_network
```

### Două alerte apropiate în timp

În integrare, [proba Chrome](round.mjs) verifică și harta, o dată cu A ales, apoi cu B. Se blochează citirea HTTP sau a corpului JSON, ignorând anularea. Într-o rundă modulul hărții lipsește, iar în cealaltă afișarea punctului e întreruptă. Proba cere să dispară marcajul vechi și să rămână disponibile coordonatele corecte și preluarea. După o apăsare pierdută, doar o nouă apăsare explicită retrimite comanda. Al doilea SOS sosește în timpul preluării primului. Rămân 1.002 cazuri, dintre care 1.001 preluate, cu confirmare de preluare numai pe telefonul ales.

Cele două runde cu hartă și cele două cu listă au trecut în Chrome pe Linux. Pe MacBook am verificat o copie separată a serviciului Python, cu 1.100 de fișe sintetice, hartă locală, o comandă de probă și puncte prezente sau absente. Acest serviciu temporar nu a folosit cazurile, posturile radio sau portul demonstrației.

## Limite și surse

- [Serviciul](../screen.py) acceptă pe `POST /screen` până la 1 MiB pentru întregul mesaj și cel mult 4.096 de fișe. Numărul care încape depinde de lungimea textelor și de poziții. La depășirea uneia dintre limite, serviciul refuză întreaga publicare. Ultima stare validă rămâne disponibilă până la două secunde de la primire. Stația își păstrează cazurile.
- [Publicarea și lista](../screen.js) și [harta](../board.js) folosesc [același termen de 1,4 s](../exchange.js) pentru fiecare schimb și ignoră răspunsurile întârziate. Serviciul verifică separat același termen de la începutul citirii corpului cererii. Publicarea și citirea se repetă. O preluare necesită o apăsare explicită. Serviciul păstrează o singură comandă în așteptare cel mult 1,5 s.
- HTTP și Chrome au rulat local. Proba lungă verifică lista cu istoric încărcat din stocare și două SOS-uri noi. WebKit, releul și telefoanele sunt simulate. Rămân de verificat împreună pe aparate actualizarea aplicației native, noua afișare și o rundă fizică lungă.
- OpenAI Codex (GPT-6.3 Astra) a scris în acest proiect modificările serviciului, ale listei, ale hărții și ale consolei, probele, datele sintetice și ghidul. Probele folosesc [Mesh](../../../web/mesh.js) și [instrumentul Chrome al proiectului](../../../tests/ui/chrome.mjs). Au rulat cu CPython 3.12.3 și biblioteca standard (PSF License Version 2), Node.js 26.14.0 (MIT și licențele componentelor incluse) și Google Chrome 158.0.8127.107 (licența Google Chrome). Nu s-au adăugat biblioteci sau date externe.
