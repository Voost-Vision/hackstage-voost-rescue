export const icons={
  medical:'<path stroke-width="4" d="M12 4v16M4 12h16"/>',
  security:'<path d="M12 2 3.8 5.5V11c0 5 4 9 8.2 11 4.2-2 8.2-6 8.2-11V5.5z"/><path d="m8 12 3 3 5-6"/>',
  focus:'<circle cx="12" cy="12" r="7.5"/><path d="M12 0v6m0 12v6M0 12h6m12 0h6"/><circle fill="currentColor" cx="12" cy="12" r="1.8"/>',
  sos:'<circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M8 7a6.4 6.4 0 0 0 0 10m8-10a6.4 6.4 0 0 1 0 10M5 4a10.5 10.5 0 0 0 0 16M19 4a10.5 10.5 0 0 1 0 16"/>',
  back:'<path d="m10 5-7 7 7 7M3 12h18"/>',
  eye:'<path d="M2 12Q12-4 22 12 12 28 2 12z"/><circle cx="12" cy="12" r="3"/>',
  people:'<circle cx="8" cy="8" r="3"/><path d="M2 19v-1a6 5 0 0 1 12 0v1M15 5a3 3 0 1 1 0 6m2 3q5 0 5 5"/>',
  map:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>',
  pin:'<path d="M4.6 9a7.4 7.4 0 1 1 14.8 0c0 5.1-7.4 13-7.4 13S4.6 14.1 4.6 9z"/><circle cx="12" cy="9" r="2.6"/>',
  phone:'<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
  reset:'<path d="M3 4v6h6M3 10a9 9 0 1 1 1 7"/>',
  route:'<circle cx="5" cy="6" r="3"/><circle cx="19" cy="18" r="3"/><path d="M8 6h9a3 3 0 1 1 0 6H7a3 3 0 1 0 0 6h9"/>',
};
export function icon(name){
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
}
export function addPanel(){
  document.getElementById('guide').insertAdjacentHTML('beforebegin',
    `<button id="sosMode" aria-pressed="false">${icon('sos')}<span>Simulare SOS</span></button>`);
  document.getElementById('stage').insertAdjacentHTML('beforeend',`
    <div id="sosMap" class="sosOnly">
      <canvas id="sosNetwork" aria-hidden="true"></canvas>
      <div id="sosMarkers"></div>
      <div id="sosReceipt" hidden><span id="sosPhase"></span><b id="sosTime"></b></div>
      <div id="sosChoose" hidden><b id="sosHint"></b><button id="sosCancel">Renunță</button></div>
      <div id="sosDock">
        <button id="sosCrowd">${icon('people')}Mulțime</button>
        <button id="sosPlan">${icon('map')}Plan</button>
        <button id="sosRoute" disabled>${icon('route')}Traseu</button>
        <button id="sosShow" aria-pressed="true" title="Arată sau ascunde toate corturile și marcajele lor">${icon('eye')}Corturi</button>
      </div>
    </div>`);
  document.body.insertAdjacentHTML('beforeend',`
    <section id="sosDesk" class="sosOnly" aria-label="Dispecerat de exercițiu">
      <div id="sosHead">
        <div><small>SIMULARE · PUNCTE FICTIVE</small><h1>Dispecerat SOS</h1></div>
        <button id="sosReset" aria-label="Reia exercițiul" title="Șterge alertele și reia exercițiul">${icon('reset')}</button>
      </div>
      <div id="sosActions">
        <button id="sosQuick">${icon('sos')}SOS în mulțime</button>
        <button id="sosPlace" aria-pressed="false">${icon('pin')}Alege locul</button>
      </div>
      <div id="sosTabs">
        <button id="sosAlerts" aria-pressed="true">Cazuri <span id="sosCount">0</span></button>
        <button id="sosPoints" aria-pressed="false">Corturi <span id="sosActive"></span></button>
        <button id="sosLink" role="switch" aria-checked="true" title="Întrerupe sau reia transmiterea">Releu <i></i></button>
      </div>
      <div id="sosScroll">
        <div id="sosCases">
          <div id="sosEmpty">
            <h2>Simulează un incident</h2>
            <p>Trimite un SOS de la un figurant sau alege un loc pe hartă. Vei vedea mesajul trecând prin relee până la un cort activ.</p>
            <div class="sosSteps">${icon('phone')}<i></i>${icon('sos')}<i></i>${icon('medical')}</div>
            <div class="sosNames"><span>Telefon</span><span>Relee</span><span>Dispecerat</span></div>
            <p>Apasă un marcaj ca să alegi dispeceratul. Poți opri releul în timpul probei.</p>
          </div>
          <div id="sosLive" hidden>
            <div id="sosList"></div>
            <div class="sosCard">
              <div id="sosTitle"></div>
              <div id="sosState" role="status"></div>
              <div id="sosProgress"><div></div></div>
              <div id="sosDetail"></div>
              <dl id="sosTimes">
                <dt>Primire la dispecerat</dt><dd id="sosReceived"></dd>
                <dt>Confirmare pe telefon</dt><dd id="sosReceiptTime"></dd>
                <dt>Reacția operatorului</dt><dd id="sosOperator"></dd>
                <dt>Preluare confirmată pe telefon</dt><dd id="sosAnswer"></dd>
              </dl>
              <button id="sosTake"></button>
              <div id="sosAssign" hidden>
                <label for="sosTeam">Alocare simulată</label>
                <div class="row"><select id="sosTeam"></select><button id="sosSendTeam">Alocă</button></div>
                <div id="sosTeams"></div>
              </div>
            </div>
            <h2>Telefoane simulate</h2>
            <div id="sosPhones"></div>
            <p>Timpii curg de la trimiterea SOS. Reacția operatorului se măsoară de la primire. Preluarea și alocarea nu confirmă sosirea.</p>
          </div>
        </div>
        <div id="sosStations" hidden>
          <div id="sosFilter">
            <label><input id="sosMedical" type="checkbox" checked> Medical</label>
            <label><input id="sosSecurity" type="checkbox" checked> Securitate</label>
            <label><input id="sosPins" type="checkbox" checked> Marcaje</label>
          </div>
          <div id="sosStationList"></div>
          <p>Ascunderea schimbă doar imaginea. Un cort oprit nu poate primi mesaje. Poți muta corturile libere pe platou.</p>
        </div>
        <div id="sosSettings">
          <label for="sosTarget">Dispecerat pentru următorul SOS</label>
          <select id="sosTarget"><option value="">Automat · cele mai puține legături</option></select>
          <details id="sosOptions">
            <summary>Parametrii simulării</summary>
            <label for="sosDelay">Durata unei legături, pe sens</label>
            <select id="sosDelay">
              <option value="250">0,25 s</option><option value="650" selected>0,65 s</option>
              <option value="1200">1,20 s</option><option value="2000">2,00 s</option>
            </select>
            <label><input type="checkbox" id="sosSupport" checked> Relee fictive de sprijin</label>
            <p>Fiecare legătură are maximum 28 m în model. Fără sprijin participă doar figuranții. Parametrii se aplică următorului SOS.</p>
            <label for="sosDensity">Figurație <output id="sosDensityValue"></output></label>
            <input id="sosDensity" type="range" min="0" max="100">
          </details>
          <div class="row"><button id="sosReport" disabled>Raport JSON</button><button id="sosRestart">Reia proba</button></div>
          <p>Exercițiu local, fără GPS sau transmisii radio. Duratele sunt simulate. Nu se contactează servicii de urgență.</p>
        </div>
      </div>
    </section>`);
}
