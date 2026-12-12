// Texte autonome, afișate în ghid. Materialele de referință rămân la titulari.
const notes=[
  [['apus'],'Direcția este estimată din șase perspective ale umbrei de pe pavaj la est de umbrar. Înălțimea soarelui este o alegere pentru decor. Nu știm ora filmării.'],
  [['terasa','lamele','pergola'],'În patru vederi ale survolului se văd copertinele, pergola portocalie și pavilionul argintiu. Am triangulat muchii de sus. Mobilierul, vitrinele și spațiile interioare sunt interpretări originale.'],
  [['nocturna','fileu'],'Camere estimate la 10,08 și 12,84 s din filmarea terenurilor. Distribuția luminii este ajustată pe 150 de zone de pardoseală din primul cadru. Verificarea folosește 240 de zone din al doilea cadru. Reglajul este relativ. Expunerea originală și intensitățile în lux sunt necunoscute.'],
  [['martor'],'Cadru 372, la 12,40 s în survolul NIBIRU. Reperele aurii sunt citiri manuale. Proiecția a fost ajustată pe alte opt cadre. Scara presupune terenuri de 10 × 20 m. Eroarea locală în pixeli nu indică precizia geografică a întregului decor.'],
  [['main'], 'Cele două concerte din 10 și 11 iulie arată fațada în trepte, triunghiul central, soclul verde și scara către podium. Înălțimile și poziția turnurilor sunt estimate.'],
  [['arena'],'În montajul Arenei se disting discul și trei benzi orizontale pe fiecare parte. În fotografia aeriană Hype Play apar două insule circulare. Dimensiunile sunt estimate.'],
  [['central','essence'],'În montajul NIBIRU se văd acoperișul arcuit și turnurile. Suprapunerea scenei de vară peste Essence din iulie rămâne ipotetică.'],
  [['pante','piste','portaluri','rodeo','jocuri','gonflabile','tobogane','escalada','cupola'],'Fotografia aeriană și galeria Hype Play arată jocurile gonflabile, turnul de escaladă, pistele, cupola albă și echipamentele VR. Ordinea exactă a pistelor, distanțele și culorile de detaliu sunt estimate.'],
  [['fantana'],'În galeria NIBIRU 2026 se văd sfera ajurată, apa luminată în roz, jeturile albe și cele două copertine. Diametrul și animația sunt estimate.'],
  [['cinema'],'Lățimea publicată a ecranului este de 33 m. Fotografia din 2026 arată un ecran aproape plan, un fronton luminos, benzi roz și un pupitru. Curbura este estimată.'],
  [['umbrare','promenada','food','moda','terase'],'În survol și în galeria promenadei apar stâlpii cu pânze, vitrinele colorate și terasele. Planul oferă categorii comerciale. Am estimat cotele a șapte zone de acoperiș în două serii de câte nouă cadre. Succesiunea localurilor și mobilierul rămân aproximative.'],
  [['comedie'],'Galeria The Fool arată gradene de lemn, trepte galbene și pânze. Geometria amfiteatrului și numărul de locuri sunt estimări.'],
  [['planete'],'În panorama din 2026 se disting zece globuri pe două rânduri. Opt centre sunt triangulate din survol. Celelalte două și identitatea globului roz sunt incerte.'],
  [['roata'],'Am identificat 20 de cabine în fotografiile din 2026. Din patru vederi ale survolului estimăm butucul la 13,15 m și diametrul dintre suspensii la 21,64 m, cu scara dedusă din terenuri. Instalația din iulie rămâne ipotetică.'],
  [['vele'],'Cota acoperișului albastru rezultă la aproximativ 7 m în reperul terenurilor. Forma velelor și mobilierul sunt interpretări din clipul comercial.'],
  [['tiroliana'],'Montaj fictiv după planul din iulie. Am ascuns instalația în parc pentru că nu am putut identifica turnurile în survolul de vară.'],
  [['arcada','carusel'],'Fotografiile organizatorului arată arcada cu benzi concentrice, turnul alb cu leagăne verzi și roata. Am estimat zece brațe cu locuri duble. Înălțimile rămân aproximative.'],
  [['tren'],'Instalația apare în materialele organizatorului. Amplasamentul și dimensiunile sunt alese pentru filmare. Trenulețul este staționar.'],
  [['terenuri','sport'],'Clipul de activități arată două terenuri de padel albastre și un teren de baschet roz și negru. Configurația folosește un spațiu de 2,92 m între terenuri, dedus condiționat din dimensiunile standard. Paleta din iulie este incertă.'],
  [['camping','corturi'],'Planul indică zona de camping din iulie. În 12 cadre din survolul de vară se vede teren deschis spre nord. Am păstrat corturile doar la festival. Numărul și dispunerea lor sunt ipoteze.'],
  [['statiune','coasta','schitu','sud','lac','pod','carusele','forum','epava','obelisc','litoral'],'Țărmul este generalizat din imagini satelitare. Reperele au poziții aproximative. Clădirile și străzile sunt reprezentative, fără inventar individual.']
];
export function observation(key){
  return notes.find(([keys])=>keys.includes(key))?.[1] ??
    'Planurile ilustrate și filmările oferă repere pentru forma de ansamblu. Dimensiunile nucleului de 520 × 400 m și pozițiile din interior sunt estimate. Decorul nu este o hartă oficială.';
}
