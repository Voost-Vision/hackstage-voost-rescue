# Roadmap de probă

Propuneri de lucru pentru demonstrație, distincte de [deciziile confirmate](adr/). Fiecare etapă se verifică prin ce văd participantul și operatorul.

1. **Calea minimă.** Oprește releul. Trimite o alertă fără conexiune directă, apoi pornește releul. La primire întrerupe legătura, preia cazul și restabilește traseul. Confirmările se văd separat, cu un singur caz la dispecerat.
2. **Dispozitive și fundal.** După acordul inițial, testează retransmiterea cu aplicația în prim-plan, în fundal și cu ecranul blocat. Verifică separat oprirea forțată, repornirea, economisirea bateriei și retragerea permisiunilor. Înregistrează modelul, versiunea și starea observată. Încearcă Android, iOS și stația de calculator, inclusiv o combinație între platforme.
3. **Rute disponibile.** Încearcă internetul când stația este accesibilă, rețeaua locală Wi-Fi fără internet și Bluetooth direct la un releu. Încearcă un releu cu acces la internet și trasee cu mai multe relee. Dacă două copii ajung pe căi diferite, dispeceratul păstrează un singur caz. O rețea fără acces la stație nu produce o confirmare.
4. **Locul participantului.** Arată operatorului reperul, precizia și vechimea unei poziții fictive, inclusiv absența poziției. Verifică să nu ajungă în clar la releu. Pentru o utilizare reală rămân de discutat acordul pentru poziție, păstrarea datelor, eroarea în interior și raportarea unei poziții vechi.
5. **Aglomerație și reziliență.** Variază independent internetul, Wi-Fi și Bluetooth, apoi pierderile și întreruperile la dus sau la întoarcere. Include 1.000 și 2.000 de persoane simulate. Telefoanele fără aplicație nu retransmit. Separă sarcina de trafic simulată de măsurarea interferențelor în sală. La fiecare probă notează ambele confirmări, durata fără răspuns, duplicatele și confirmările greșite.
6. **Probă de acceptare.** Două persoane la același reper. Operatorul preia doar A. Redă o copie întârziată, urmărește ambele telefoane și verifică numărul de cazuri. Repetă pe o versiune fixă și consemnează separat pașii fizici, grupați și simulați.

Toate probele folosesc numai date fictive. Exercițiul nu trimite o echipă reală și nu contactează servicii de urgență.
