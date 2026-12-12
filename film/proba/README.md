# Două alerte. O singură preluare.

Film de 38 de secunde pentru Voost Rescue Mesh. **EXERCIȚIU** apare pe toată durata filmului. Grafica explică traseul în timp comprimat. Dovezile despre produs sunt decupajele din cele șapte capturi de la [proba fizică din 12 decembrie 2026](../../docs/PROBE.md#două-alerte-de-pe-două-aparate-o-singură-preluare-pe-calculator), versiunea `fe19b40`.

[Poster](poster.jpg) · [Film local](build/voost-proba.mp4) · [Planșă de verificare](build/cadre.jpg) · [Surse și licențe](SURSE.md)

## Pentru proiecție

Redă MP4-ul pe tot ecranul, în format 16:9. Imaginea este H.264 High 4.1, 1920 × 1080 la 24 cadre/s, YUV 4:2:0 BT.709. Pista AAC stereo de 48 kHz conține muzică și efecte de montaj. Toate informațiile apar și în scris.

La secunda 19, oprește filmul ca să compari primirea pe cele două telefoane. La secunda 23, stația arată două cazuri distincte și o singură preluare. La secunda 31, compară ultima etapă din fiecare captură. Doar Motorola arată că operatorul a preluat cazul. Preluarea nu confirmă sosirea ajutorului.

## Ce arată montajul

| Secunde | Imagine și sens |
| --- | --- |
| 0–4 | Două fire de lumină introduc cele două alerte. Verdele urmărește A, violetul urmărește B. |
| 4–8 | Pe [Motorola A](../../docs/probe-ble/first-A.png) livrarea este încă neconfirmată. |
| 8–12 | [Sunmi V2 B](../../docs/probe-ble/relay-B.png) activează releul prin acordul de retransmitere. Captura precedă transmiterea pachetelor. B trimite și propria alertă. |
| 12–17 | Schema urmărește A → B prin BLE fără asociere, apoi ambele alerte de la B la MacBook prin HTTP pe USB. |
| 17–21 | În pauza USB, BLE rămâne conectat. [A](../../docs/probe-ble/paused-A.png) și [B](../../docs/probe-ble/paused-B.png) arată doar primirea. |
| 21–25,5 | Operatorul de test preia A în pauză. [Captura finală a consolei](../../docs/probe-ble/station.png) arată rezultatul acțiunii. Butonul consolei a fost comandat din terminal. |
| 25,5–28,5 | Schema ilustrează întoarcerea confirmării după întreruperea USB de 22,43 s. |
| 28,5–34 | [A](../../docs/probe-ble/after-A.png) are preluarea la 55,6 s de la trimiterea sa. [B](../../docs/probe-ble/final-B.png) are doar primirea, inclusiv la 120,0 s de la trimiterea sa. Cele două capturi finale provin din momente diferite. |
| 34–38 | Limita confirmării rămâne explicită. |

Orele și duratele provin din proba documentată. Lungimile secvențelor, culorile, semnalele animate și sunetele sunt alegeri de montaj. Aplicația lui A folosea numai ruta BLE, iar conexiunea celulară a aparatului a rămas neschimbată. Ultima legătură a folosit USB. Proba nu măsoară Wi-Fi, acoperire de festival sau viteză relativă între rute. Datele de poziție erau fictive.

## Reproducere locală

Pe Linux x86-64, cu pachetele din [SURSE.md](SURSE.md), din rădăcina depozitului rulează

```bash
./film/proba/produce.sh
```

Scriptul nu descarcă nimic. Limitează procesarea și procesele fiice la cel mult trei procesoare logice. Verifică sursele, compilează stratul de lumină în `build/`, randează și codifică secvența, generează `poster.jpg` din cadrul de la 2 s, sintetizează sunetul, combină pistele și verifică exportul. MP4-ul și intermediarii din `build/` sunt ignorați de Git. Opțiunea `sunet` refolosește pista video existentă după o modificare a partiturii. Pentru verificarea unui export existent rulează

```bash
./film/proba/produce.sh verifica
```

[Raportul probei de montaj](PROBA.md) distinge verificarea capturilor de o nouă rulare a produsului.
