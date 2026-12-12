// Texte autonome, afișate în ghid. Materialele de referință rămân la titulari.
const notes=[
  [['main'], 'Cele două concerte din 10 și 11 iulie arată fațada în trepte, triunghiul central, soclul verde și scara către podium. Înălțimile și poziția turnurilor sunt estimate.'],
  [['arena'],'În montajul Arenei se disting discul și trei benzi orizontale pe fiecare parte. În fotografia aeriană Hype Play apar două insule circulare. Dimensiunile sunt estimate.'],
  [['central','essence'],'În montajul NIBIRU se văd acoperișul arcuit și turnurile. Suprapunerea scenei de vară peste Essence din iulie rămâne ipotetică.'],
  [['jocuri','gonflabile','tobogane','escalada','cupola'],'Fotografia aeriană și galeria Hype Play arată jocurile gonflabile, turnul de escaladă, pistele, cupola albă și echipamentele VR. Ordinea exactă a pistelor, distanțele și culorile de detaliu sunt estimate.'],
  [['fantana'],'În galeria NIBIRU 2026 se văd sfera ajurată, apa luminată în roz, jeturile albe și cele două copertine. Diametrul și animația sunt estimate.'],
  [['cinema'],'Lățimea publicată a ecranului este de 33 m. Fotografia din 2026 arată un ecran aproape plan, un fronton luminos, benzi roz și un pupitru. Curbura este estimată.'],
  [['umbrare','promenada','food','moda','terase'],'În survol și în galeria promenadei apar stâlpii cu pânze, vitrinele colorate și terasele. Planul oferă categorii comerciale. Succesiunea localurilor și mobilierul sunt aproximative.'],
  [['comedie'],'Galeria The Fool arată gradene de lemn, trepte galbene și pânze. Geometria amfiteatrului și numărul de locuri sunt estimări.'],
  [['planete'],'În panorama din 2026 se disting zece globuri pe două rânduri. Dimensiunile și identitatea globului roz sunt incerte.'],
  [['arcada','carusel','roata'],'Fotografiile organizatorului arată arcada cu benzi concentrice, turnul alb cu leagăne verzi și roata. Locul arcadei, înălțimile și cele 24 de cabine sunt ipoteze de filmare.'],
  [['tren','vele'],'Instalația apare în materialele organizatorului. Amplasamentul și dimensiunile sunt alese pentru filmare. Trenulețul este staționar.'],
  [['terenuri','sport'],'Clipul de activități arată două terenuri de padel albastre și un teren de baschet roz și negru. Paleta din iulie este incertă.'],
  [['camping','corturi'],'Planurile indică zona de camping. Corturile albe sunt interpretări după fotografiile de ofertă. Numărul și dispunerea nu sunt confirmate la fața locului.'],
  [['statiune','coasta','schitu','sud','lac','pod','carusele','forum','epava','obelisc','litoral'],'Țărmul este generalizat din imagini satelitare. Reperele au poziții aproximative. Clădirile și străzile sunt reprezentative, fără inventar individual.']
];
export function observation(key){
  return notes.find(([keys])=>keys.includes(key))?.[1] ??
    'Planurile ilustrate și filmările oferă repere pentru forma de ansamblu. Dimensiunile nucleului de 520 × 400 m și pozițiile din interior sunt estimate. Decorul nu este o hartă oficială.';
}
