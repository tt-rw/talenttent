




const PB_DOELEN = [['band', 'Band'], ['jammen', 'Jammen'], ['invallen', 'Invallen'], ['projecten', 'Projecten']];
const PB_LEEFTIJDEN = ['13-15', '16-18', '19-24', '25-34', '35+'];
const PB_SPELER = {
  'Achtergrondzang': 'achtergrondzanger', 'Akoestische gitaar': 'gitarist', 'Basgitaar': 'bassist', 'Cello': 'cellist',
  'Conga / Bongo': 'percussionist', 'DJ / Electronica': 'DJ', 'Drums': 'drummer', 'Elektrische gitaar': 'gitarist',
  'Keyboard': 'toetsenist', 'Mondharmonica': 'mondharmonicaspeler', 'Percussie overig': 'percussionist', 'Piano': 'pianist',
  'Saxofoon': 'saxofonist', 'Songwriting': 'songwriter', 'Tamboerijn': 'percussionist', 'Trompet': 'trompettist',
  'Ukulele': 'ukulelespeler', 'Viool': 'violist', 'Zang': 'zanger'
};
const PB_STRAAL_STANDAARD = 25;
const PB_DAG = 24 * 3600 * 1000;

let pbTab = 'alle';
let pbLaag = null;
let pbLijst = [];
let pbOpen = null;
let pbMijn = [];
let pbFilters = { soort: '', doel: '', instrument: '' };
let pbFiltersOpen = false;
let pbVolgnr = 0;
let pbForm = null;
let pbVanBand = null;
let pbVanBuiten = false;

function pbHoofd(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }



const PB_ZANG = ['Zang', 'Achtergrondzang'];
const PB_ZANG_VORMEN = { gezocht: [['zanger', 'Zanger'], ['zangeres', 'Zangeres'], ['beide', 'Zanger of zangeres']],
                         beschikbaar: [['zanger', 'Zanger'], ['zangeres', 'Zangeres']] };
function pbHeeftZang(instrumenten) { return (instrumenten || []).some(i => PB_ZANG.includes(i)); }
function pbSpeler(instrument, zangVorm) {
  const naam = PB_SPELER[instrument] || instrument.toLowerCase();
  if (!PB_ZANG.includes(instrument)) return naam;
  if (zangVorm === 'zangeres') return naam + 'es';
  if (zangVorm === 'beide') return `${naam} of ${naam}es`;
  return naam;
}


function pbSpelers(instrumenten, elk, zangVorm) {
  if (elk || !instrumenten || !instrumenten.length) return 'muzikanten';
  const namen = [...new Set(instrumenten.map(i => pbSpeler(i, zangVorm)))];
  if (namen.length === 1) return namen[0];
  return namen.slice(0, -1).join(', ') + ' of ' + namen[namen.length - 1];
}


function pbTitel(o) {
  const wie = pbSpelers(o.instrumenten, o.elk_instrument, o.zang_vorm);
  const naam = o.naam || '';
  if (o.soort === 'beschikbaar') return `${naam} is beschikbaar als ${wie}`;
  return wie === 'muzikanten' ? `${naam} zoekt muzikanten` : `${naam} zoekt een ${wie}`;
}


function pbTitelKort(o) {
  return pbHoofd(pbSpelers(o.instrumenten, o.elk_instrument, o.zang_vorm)) + (o.soort === 'beschikbaar' ? ' beschikbaar' : ' gezocht');
}
function pbTitelHTML(o, klasse) {
  return `<span class="${klasse || 'result-row-naam'} pb-titel" data-kort="${escHtml(pbTitelKort(o))}">${escHtml(pbTitel(o))}</span>`;
}

function pbTitelsPassen(root) {
  (root || document).querySelectorAll('.pb-titel[data-kort]').forEach(t => {
    if (t.scrollWidth > t.clientWidth + 1 && t.textContent !== t.dataset.kort) t.textContent = t.dataset.kort;
  });
}

function pbInstrumentKlein(i) { return !i ? '' : /^[A-Z]{2}/.test(i) ? i : i.charAt(0).toLowerCase() + i.slice(1); }




function pbRegelHTML(o, metAfstand) {
  const voor = [o.plaatser_naam, o.soort === 'beschikbaar' ? '' : pbInstrumentKlein(o.plaatser_instrument)].filter(Boolean);
  const na = [(o.genres || [])[0], o.band_id ? '' : (o.leeftijd != null ? `${o.leeftijd} jaar` : ''), metAfstand === false ? '' : afstandTekst(o.km)].filter(Boolean);
  return `<span class="pb-regel-kort">${escHtml(voor.join(' · '))}</span>${na.length ? `<span class="pb-regel-vast">${voor.length ? '&nbsp;·&nbsp;' : ''}${escHtml(na.join(' · '))}</span>` : ''}`;
}

const PB_GEZAMENLIJK = 'Gezamenlijke nummers:';
function pbGedeeldTekst(o) {
  const n = o.gedeeld;
  return `${PB_GEZAMENLIJK} ${n}`;
}

function pbDoelenTekst(doelen) { return PB_DOELEN.filter(([w]) => (doelen || []).includes(w)).map(x => x[1]).join(' · '); }

function pbDatum(iso) {
  const d = new Date(iso);
  const opties = { day: 'numeric', month: 'long' };
  if (d.getFullYear() !== new Date().getFullYear()) opties.year = 'numeric';
  return d.toLocaleDateString('nl-NL', opties);
}
function pbDagenOver(o) { return Math.max(0, Math.ceil((new Date(o.loopt_tot) - Date.now()) / PB_DAG)); }
function pbLeeftijdTekst(o) {
  if (o.band_id) {
    if (o.leden_min == null) return '';
    return o.leden_min === o.leden_max ? `leden ${o.leden_min} jaar` : `leden ${o.leden_min}–${o.leden_max} jaar`;
  }
  return o.leeftijd != null ? `${o.leeftijd} jaar` : '';
}


function pbVoorWie(o) {
  const alle = PB_LEEFTIJDEN, g = alle.filter(x => (o.leeftijden || []).includes(x));
  if (!g.length || g.length === alle.length) return 'Elke leeftijd';
  const van = x => parseInt(x, 10), tot = x => x === '35+' ? null : parseInt(x.split('-')[1], 10);
  const stukken = [];
  for (let i = 0; i < g.length;) {
    let j = i;
    while (j + 1 < g.length && alle.indexOf(g[j + 1]) === alle.indexOf(g[j]) + 1) j++;
    stukken.push([van(g[i]), tot(g[j])]);
    i = j + 1;
  }
  if (stukken.length === 1 && stukken[0][1] === null) return `Vanaf ${stukken[0][0]} jaar`;
  return stukken.map(([a, b]) => b === null ? `${a}+` : `${a}–${b}`).join(' en ') + ' jaar';
}


const PB_MIJ = { instrumenten: [], instrumentenNiveau: [], bands: [], leeftijd: null, naam: '', foto: '', plaats: '', voor: null };



let pbMijVolg = 0;
function pbMijVerouderd() { pbMijVolg++; PB_MIJ.voor = null; }

async function pbMijLaden() {
  if (!currentUser || !hasOwnProfile) return;
  const wie = gebruikerId();
  if (PB_MIJ.voor === wie) return;
  const volg = pbMijVolg;
  try {
    const mid = await getMyMusicianId();
    if (gebruikerId() !== wie || !mid) return;
    const [ik, instr, geb, bands] = await Promise.all([
      db.from('musicians').select('weergavenaam, username, avatar_url, city').eq('id', mid).maybeSingle(),
      db.from('musician_instruments').select('instrument, niveau').eq('musician_id', mid),
      db.rpc('tt_get_my_birth_date'),
      db.from('bands').select('id, name, city, soort, avatar_url, band_members(musician_id, status, rollen)').eq('founder_id', mid)
    ]);
    if (gebruikerId() !== wie || volg !== pbMijVolg) return;
    const mis = [ik, instr, geb, bands].find(r => r.error);
    if (mis) throw mis.error;
    PB_MIJ.naam = ik.data ? (ik.data.weergavenaam || ik.data.username || '') : '';
    PB_MIJ.foto = ik.data ? ik.data.avatar_url : '';
    PB_MIJ.plaats = ik.data ? ik.data.city : '';
    PB_MIJ.instrumenten = (instr.data || []).map(x => x.instrument);
    PB_MIJ.instrumentenNiveau = instr.data || [];
    PB_MIJ.leeftijd = geb.data ? calcAgeFromISO(geb.data) : null;
    PB_MIJ.bands = bands.data || [];
    const leden = [...new Set(PB_MIJ.bands.flatMap(b => (b.band_members || []).filter(x => x.status === 'bevestigd').map(x => x.musician_id)))];
    if (leden.length) {
      const { data: ages } = await db.rpc('tt_musicians_ages', { ids: leden });
      if (gebruikerId() !== wie || volg !== pbMijVolg) return;
      const per = Object.fromEntries((ages || []).map(a => [a.id, a.age]));
      PB_MIJ.bands.forEach(b => {
        const l = (b.band_members || []).filter(x => x.status === 'bevestigd').map(x => per[x.musician_id]).filter(x => x != null);
        b.leden_min = l.length ? Math.min(...l) : null; b.leden_max = l.length ? Math.max(...l) : null;
      });
    }
    if (volg === pbMijVolg) PB_MIJ.voor = wie;
  } catch (e) { if (gebruikerId() === wie) logCaught('pbMijLaden', e); }
}


function openPrikbord(tab) {
  openZoekScherm('prikbord', { geenZoek: true });
  pbMijLaden().then(() => { if (pbTab === 'alle' && !pbLaag) pbTekenLijst(); });
  pbZetTab(tab || 'alle');
}

const PB_DUIDING = {
  alle: 'Oproepen van anderen.',
  mijn: 'Jouw oproepen. Tik op een oproep voor de reacties.',
  reacties: 'Oproepen waarop je reageerde. Tik op een oproep voor je bericht.'
};
function pbZetTab(tab) {
  pbTab = tab;
  pbLaag = null;
  pbVanBuiten = false;
  ['mijn', 'reacties'].forEach(t => {
    const b = document.getElementById('pbTab-' + t);
    if (b) { b.classList.toggle('active', t === tab); b.setAttribute('aria-pressed', t === tab ? 'true' : 'false'); }
  });

  const duiding = document.getElementById('pbDuiding');
  if (duiding) duiding.textContent = PB_DUIDING[tab] || '';
  bezoekerZetten();
  pbToonLaag();
  if (tab === 'alle') { pbInitFilters(); pbOnthoudHerstellen().finally(pbLaden); }
  if (tab === 'mijn') { pbMijnLaden(); pbTegelGetal(); }
  if (tab === 'reacties') pbReactiesLaden();
}

function pbToonLaag() {
  const vakken = { lijst: !pbLaag, oproep: pbLaag === 'oproep', plaatsen: pbLaag === 'plaatsen' || pbLaag === 'voorbeeld' };
  const el = id => document.getElementById(id);
  el('pbLijstScherm').style.display = vakken.lijst ? 'block' : 'none';
  el('pbOproepScherm').style.display = vakken.oproep ? 'block' : 'none';
  el('pbPlaatsenScherm').style.display = vakken.plaatsen ? 'block' : 'none';
  el('pbFormVak').style.display = pbLaag === 'plaatsen' ? 'block' : 'none';
  el('pbVoorbeeldVak').style.display = pbLaag === 'voorbeeld' ? 'block' : 'none';
  ['pbAlleVak', 'pbMijnVak', 'pbReactiesVak'].forEach((id, i) => {
    el(id).style.display = ['alle', 'mijn', 'reacties'][i] === pbTab ? 'block' : 'none';
  });
  if (typeof werkTerugKnopBij === 'function') werkTerugKnopBij();
  window.scrollTo({ top: 0, behavior: 'instant' });
  pbTitelsPassen();
}



function pbWissel(tab) {
  if (tab === 'mijn' && pbTab !== 'mijn' && pbNieuwGetal > 0) pbNieuwsteOpenen = true;
  pbZetTab(pbTab === tab ? 'alle' : tab);
}



let pbNieuwGetal = 0;
let pbNieuwsteOpenen = false;
let pbOpenNaLaden = null;
function pbTegelTik() {
  if (pbNieuwGetal > 0 && currentUser && hasOwnProfile) { pbNieuwsteOpenen = true; openPrikbord('mijn'); return; }
  openPrikbord();
}

function pbNieuwsteKandidaat(ids) {
  let beste = null;
  pbMijn.filter(m => !ids || ids.includes(m.oproep.id)).forEach(m => (m.reacties || []).forEach(r => {
    if (r.nieuw && (!beste || new Date(r.created_at) > new Date(beste.r.created_at))) beste = { o: m.oproep, r };
  }));
  return beste;
}
function pbNieuwsteTonen() {
  const ids = pbOpenNaLaden;
  pbNieuwsteOpenen = false; pbOpenNaLaden = null;

  const n = pbNieuwsteKandidaat(ids) || (ids && pbMijn.filter(m => ids.includes(m.oproep.id)).map(m => ({ o: m.oproep }))[0]);
  if (!n) return;
  pbMijnOpen = n.o.id;
  pbKandidaatOpen = null;
  pbMijnTekenen();
  const kaart = document.getElementById('pbMijn-' + n.o.id);
  if (kaart) kaart.scrollIntoView({ block: 'nearest' });
}


function pbVraagBijWeg(weg) {
  if ((pbLaag !== 'plaatsen' && pbLaag !== 'voorbeeld') || !pbFormHeeftInvoer() || pbPlaatsen.bezig()) return false;
  const nieuw = !pbForm.id;
  vraagOpslaanBijTerug(nieuw ? 'Oproep plaatsen?' : 'Wijzigingen opslaan?', nieuw ? 'Plaatsen' : 'Opslaan', nieuw ? 'Niet plaatsen' : 'Niet opslaan',
    () => { if (pbLaag === 'plaatsen') pbNaarVoorbeeld(); else pbPlaatsen(); },
    () => { pbLaag = null; pbVanBand = null; pbVanBuiten = false; pbForm = null; pbToonLaag(); weg(); });
  return true;
}


function pbTerug() {
  if (pbLaag === 'voorbeeld') { pbLaag = 'plaatsen'; pbToonLaag(); return true; }
  if (pbLaag === 'plaatsen') {
    const dicht = () => {
      pbLaag = null; pbVanBand = null;
      if (pbVanBuiten) { pbVanBuiten = false; zoekSchermTerug(); return; }
      pbToonLaag();
    };
    if (pbFormHeeftInvoer()) {
      if (pbForm.id) vraagOpslaanBijTerug('Wijzigingen opslaan?', 'Opslaan', 'Niet opslaan', () => pbNaarVoorbeeld(), dicht);
      else vraagOpslaanBijTerug('Oproep plaatsen?', 'Plaatsen', 'Niet plaatsen', () => pbNaarVoorbeeld(), dicht);
      return true;
    }
    if (pbVanBuiten) { pbVanBuiten = false; pbLaag = null; pbVanBand = null; return false; }
    dicht(); return true;
  }
  if (pbLaag === 'oproep') {
    if (pbVanBuiten) { pbVanBuiten = false; pbLaag = null; return false; }
    pbLaag = null; pbToonLaag(); return true;
  }
  return false;
}


function pbInitFilters() {
  if (CHOICE_FIELDS.pbStraal) return;
  initWheelField({
    id: 'pbStraal', fieldId: 'pbStraalField', menuId: 'pbStraalMenu', inputs: ['pbStraal'],
    rijen: STRAAL_RIJEN, value: [PB_STRAAL_STANDAARD], clearTo: [PB_STRAAL_STANDAARD],
    isActief: (v) => Number(v[0]) !== PB_STRAAL_STANDAARD, format: (v) => `${v[0]} km`, onChange: pbLaden
  });
  const keuze = (id, rijen, sleutel) => initChoiceField({
    id, fieldId: id + 'Field', menuId: id + 'Menu',
    rijen: () => rijen.map(([w, t]) => ({ t, gekozen: pbFilters[sleutel] === w })),
    kies: (i) => { const w = rijen[i][0]; pbFilters[sleutel] = pbFilters[sleutel] === w ? '' : w; pbFiltersBijwerken(); },
    ververs: () => {
      const r = rijen.find(x => x[0] === pbFilters[sleutel]);
      const el = document.getElementById(id + 'Field');
      zetVeldTekst(el.querySelector('.wheel-field-label'), r ? r[1] : LEEG_VELD);
      el.classList.toggle('is-set', !!pbFilters[sleutel]);
    }
  });
  keuze('pbSoort', [['gezocht', 'Gezocht'], ['beschikbaar', 'Beschikbaar']], 'soort');
  keuze('pbDoel', PB_DOELEN, 'doel');
  keuze('pbInstrument', INSTRUMENTS.map(i => [i, i]), 'instrument');
}

function pbFiltersBijwerken() {
  ['pbSoort', 'pbDoel', 'pbInstrument'].forEach(refreshChoiceField);
  const n = ['soort', 'doel', 'instrument'].filter(k => pbFilters[k]).length;
  document.getElementById('pbFiltersTekst').textContent = n ? `Filters (${n})` : 'Filters';
  pbTekenLijst();
  pbOnthoudBijwerken();
}

function togglePbFilters() {
  pbFiltersOpen = !pbFiltersOpen;
  document.getElementById('pbFilterVak').hidden = !pbFiltersOpen;
  const k = document.getElementById('pbFiltersKnop');
  k.setAttribute('aria-expanded', pbFiltersOpen ? 'true' : 'false');
  k.classList.toggle('open', pbFiltersOpen);
}

function pbWissen() {
  pbFilters = { soort: '', doel: '', instrument: '' };
  pbFiltersBijwerken();
}

async function pbLaden() {
  const nr = ++pbVolgnr;
  const vak = document.getElementById('pbResultaat');
  if (!pbLijst.length) ladenTonen(vak);
  try {
    const plaats = document.getElementById('pbPlaats').value;
    const [vertrek] = await Promise.all([zoekVertrekpunt(plaats), currentUser && hasOwnProfile && !myMusicianId ? getMyMusicianId() : null]);
    const straal = Number(document.getElementById('pbStraal').value) || PB_STRAAL_STANDAARD;
    const { data, error } = await db.rpc('tt_prikbord', { p_lat: vertrek.lat, p_lng: vertrek.lng, p_straal_km: straal });
    if (nr !== pbVolgnr) return;
    if (error) throw error;
    pbVertrek = Object.assign({ tekst: plaats }, vertrek);
    pbLijst = data || [];
    pbTekenLijst();
    pbOnthoudBijwerken();
  } catch (e) {
    if (nr !== pbVolgnr) return;
    logCaught('pbLaden', e);
    vak.innerHTML = foutStaatHTML(e, 'het prikbord laden', 'pbLaden()');
  }
}




function pbNaBlokkade(id) {
  if (pbLaag === 'oproep' && pbOpen && pbOpen.plaatser_id === id && blokkeerIkZelf(id)) { pbLaag = null; pbToonLaag(); }
  if (document.getElementById('pbResultaat').innerHTML.trim()) pbLaden();
  if (huidigeView !== 'search' || zoekScherm !== 'prikbord') return;
  if (pbTab === 'mijn') pbMijnLaden();
  if (pbTab === 'reacties') pbReactiesLaden();
}

let pbPlaatsTimer = null;
function pbPlaatsInvoer() { clearTimeout(pbPlaatsTimer); pbPlaatsTimer = setTimeout(pbLaden, 500); }




function pbVanMij(o) { return !!myMusicianId && o.plaatser_id === myMusicianId; }
function pbGefilterd() {
  const f = pbFilters;
  let rijen = pbLijst.filter(o => !pbVanMij(o) &&
    (!f.soort || o.soort === f.soort) && (!f.doel || (o.doelen || []).includes(f.doel))
    && (!f.instrument || o.elk_instrument || (o.instrumenten || []).includes(f.instrument)));

  const nieuw = o => new Date(o.verlengd_op || o.geplaatst_op).getTime();
  rijen.sort((a, b) => nieuw(b) - nieuw(a));
  return rijen;
}

function pbRijHTML(o) {




  const gedeeld = o.gedeeld && !o.eigen ? `<div class="pb-rij-gedeeld">${escHtml(pbGedeeldTekst(o))}</div>` : '';
  return `
    <div class="result-row pb-rij" onclick="pbOpenOproep('${jsAttr(o.id)}')">
      <div class="result-row-top">
        <div class="result-row-avatar${o.band_id ? ' result-vierkant' : ''}">${fotoHTML(o.foto, o.naam) || ZONDER_FOTO_HTML}</div>
        <div class="result-row-main">
          <div class="result-row-name pb-eenregel">${pbTitelHTML(o)}</div>
          <div class="result-row-meta pb-eenregel">${pbRegelHTML(o)}</div>
          ${gedeeld}
        </div>
      </div>
    </div>`;
}

function pbTekenLijst() {
  const vak = document.getElementById('pbResultaat');
  if (!vak) return;
  const rijen = pbGefilterd();
  if (!rijen.length) {
    const metFilters = ['soort', 'doel', 'instrument'].some(k => pbFilters[k]);
    vak.innerHTML = metFilters
      ? emptyStateHTML('Geen oproepen met deze filters', 'Zet een filter uit of vergroot je straal.')
      : emptyStateHTML('Nog geen oproepen bij jou in de buurt', 'Plaats de eerste: wie zoek je, of waarvoor ben je beschikbaar?');
    return;
  }
  vak.innerHTML = `<div class="results-header"><span class="results-count">${rijen.length === 1 ? '1 oproep' : rijen.length + ' oproepen'}</span></div>`
    + `<div class="results-list">${rijen.map(pbRijHTML).join('')}</div>`;
  pbTitelsPassen(vak);
}


function pbOpenOproep(id) {
  const o = pbLijst.find(x => x.id === id) || (pbMijn.find(x => x.oproep.id === id) || {}).oproep;
  if (!o) return;
  pbOpen = o;
  pbLaag = 'oproep';
  document.getElementById('pbOproepInhoud').innerHTML = pbOproepHTML(o, false);
  pbToonLaag();
}

function pbOproepHTML(o, voorbeeld) {

  const wieKort = [o.plaatser_naam, o.soort === 'beschikbaar' ? '' : pbInstrumentKlein(o.plaatser_instrument)].filter(Boolean).join(' · ');
  const wieVast = [pbLeeftijdTekst(o), o.plaats, voorbeeld ? '' : afstandTekst(o.km)].filter(Boolean).join(' · ');
  const wie = `<span class="pb-regel-kort">${escHtml(wieKort)}</span>${wieVast ? `<span class="pb-regel-vast">${wieKort ? '&nbsp;·&nbsp;' : ''}${escHtml(wieVast)}</span>` : ''}`;


  const doelRegel = (o.genres || []).map(escHtml).join(' · ');
  const waarvoor = pbDoelenTekst(o.doelen).toLowerCase();

  const datum = `Geplaatst op ${pbDatum(o.verlengd_op || o.geplaatst_op || new Date().toISOString())}`;
  const feiten = [
    ['Leeftijd', escHtml(pbVoorWie(o))]
  ];
  if (o.band_id && o.band_soort) feiten.push(['Muziek', escHtml({ eigen: 'Eigen nummers', covers: 'Coverband', beide: 'Eigen nummers en covers' }[o.band_soort] || '')]);


  const koppen = pbVakKoppen(!!o.band_id, o.soort);
  const vakken = (waarvoor ? `<p class="pb-oproep-tekst pb-waarvoor"><strong>${o.soort === 'beschikbaar' ? 'Beschikbaar voor' : 'Gezocht voor'}:</strong> ${escHtml(waarvoor)}</p>` : '') + PB_VAK_TOON.map(k => (o.vakken || {})[k] ? `<div class="pb-vak-kop">${escHtml(koppen[k])}</div><p class="pb-oproep-tekst">${escHtml(o.vakken[k])}</p>` : '').join('');
  let knop = '';
  if (!voorbeeld) {


    const delen = eigen => eigen
      ? `<button type="button" class="btn btn-primary pb-knop" onclick="pbDelen('${jsAttr(o.id)}')">Deel je oproep</button>`
      : `<button type="button" class="btn btn-ghost pb-knop" onclick="pbDelen('${jsAttr(o.id)}')">Deel deze oproep</button>`;


    if (pbVanMij(o)) knop = delen(true) + (pbTab === 'mijn' ? '' : `<button type="button" class="btn btn-ghost pb-knop" onclick="pbOpenMijn('${jsAttr(o.id)}')">Bekijk de reacties</button>`);
    else if (o.eigen) knop = delen(true);


    else if (!currentUser || !hasOwnProfile) knop = `<button type="button" class="btn btn-primary pb-knop" onclick="profielKeuzeOpen({ soort: 'oproep', id: '${jsAttr(o.id)}' })">${o.soort === 'beschikbaar' ? 'Stuur een bericht' : 'Reageren'}</button>`;
    else if (o.soort === 'beschikbaar') knop = `<button type="button" class="btn btn-primary pb-knop" data-bericht-id="${escHtml(o.plaatser_id)}" onclick="pbBerichtOproep('${jsAttr(o.id)}')">Stuur een bericht</button>`;
    else if (o.gereageerd) knop = `<button type="button" class="btn btn-primary pb-knop" disabled>Je hebt gereageerd</button>`;
    else knop = `<button type="button" class="btn btn-primary pb-knop" id="pbReagerenKnop" onclick="pbReagerenOpen()">Reageren</button>`;
    if (!pbVanMij(o) && !o.eigen) knop += delen(false);
  }
  return `
    <div class="pb-oproep">
      <div class="pb-oproep-kop" ${voorbeeld ? '' : `onclick="${o.band_id ? `openBandScherm('${jsAttr(o.band_id)}')` : `openProfielScherm('${jsAttr(o.plaatser_id)}')`}"`}>
        <div class="result-row-avatar pb-oproep-foto${o.band_id ? ' result-vierkant' : ''}">${fotoHTML(o.foto, o.naam) || ZONDER_FOTO_HTML}</div>
        <div class="pb-oproep-wie">
          <div class="pb-oproep-titel pb-eenregel">${pbTitelHTML(o, 'pb-oproep-titel-tekst')}</div>
          ${doelRegel ? `<div class="result-row-meta">${doelRegel}</div>` : ''}
          <div class="result-row-meta pb-eenregel">${wie}</div>
        </div>
      </div>
      <div class="pb-vakken">${vakken}</div>
      <dl class="pb-feiten">${feiten.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
      ${o.gedeeld && !o.eigen ? `<p class="pb-oproep-gedeeld">${escHtml(pbGedeeldTekst(o))}</p>` : ''}
      ${o.media_gewenst && o.soort === 'gezocht' ? '<p class="pb-oproep-media">Graag met een video of link.</p>' : ''}
      <p class="pb-oproep-datum">${datum}</p>
      ${knop}
    </div>`;
}


async function pbOpenBandOproep(bandId, instrument) {
  try {
    const { data: id, error } = await db.rpc('tt_band_oproep', { p_band: bandId, p_instrument: instrument });
    if (error) throw error;
    if (!id) { openBandScherm(bandId); return; }
    const { data, error: e2 } = await db.rpc('tt_prikbord', { p_lat: null, p_lng: null, p_straal_km: 100, p_id: id });
    if (e2) throw e2;
    if (!data || !data.length) { openBandScherm(bandId); return; }
    pbOpenVanBuiten(data[0]);
  } catch (e) {
    logCaught('pbOpenBandOproep', e);
    openBandScherm(bandId);
  }
}




async function pbDelen(id) {
  const o = pbOpen && pbOpen.id === id ? pbOpen : null;
  if (o) await shareProfile('oproep', id, pbTitel(o));
}

function pbKaart(o) {
  const wie = pbSpelers(o.instrumenten, o.elk_instrument, o.zang_vorm);
  const doelen = pbDoelenTekst(o.doelen).toLowerCase().split(' · ').filter(Boolean);
  if (doelen.length) doelen[0] = pbHoofd(doelen[0]);
  return { id: o.id, naam: o.naam || '', regel: [...(o.genres || []), o.plaats].filter(Boolean), wat: doelen,
           pil: o.soort === 'beschikbaar' ? `Beschikbaar als ${wie}` : `Zoekt ${wie}` };
}

function pbOpenVanBuiten(o) {
  pbLijst = pbLijst.filter(x => x.id !== o.id).concat(o);
  if (huidigeView !== 'search') showView('search', 'behoud');
  openZoekScherm('prikbord', { geenZoek: true, direct: true });
  pbTab = 'alle';
  pbMijLaden();
  pbOpenOproep(o.id);
  pbVanBuiten = true;
}






async function pbEmailWacht(wat) {
  const wacht = await emailWachtOpBevestiging();
  if (wacht) showToast(emailBevestigMelding(wacht, wat));
  return !!wacht;
}

async function pbBerichtOproep(id) {
  const o = pbLijst.find(x => x.id === id) || pbOpen;
  if (!o) return;
  if (await pbEmailWacht('een bericht sturen')) return;
  gesprekTekstKlaar(o.plaatser_id, o.naam, PB_TT.bericht.replace('{naam}', o.naam), o.id);
}


let pbReactieOp = null;
let pbBoodschapVoor = null;
async function pbReagerenOpen() {
  const o = pbOpen;
  if (!o) return;
  if (await pbEmailWacht('reageren')) return;

  if (!pbOpen || pbOpen.id !== o.id || pbLaag !== 'oproep' || huidigeView !== 'search') return;
  pbReactieOp = o;
  const vak = document.getElementById('pbReagerenInhoud');


  const naamPlaatser = o.naam || '';
  document.getElementById('pbReagerenSub').innerHTML = `<p class="pb-eenregel">Oproep: ${escHtml(pbTitel(o))}</p><p>${escHtml(naamPlaatser)} ziet je profiel${o.gedeeld ? ' en jullie gezamenlijke nummers' : ''}.</p>`;

  if (pbBoodschapVoor !== o.id) document.getElementById('pbBoodschap').value = '';
  pbBoodschapVoor = o.id;
  vak.innerHTML = '';
  ladenTonen(vak);
  document.getElementById('pbReagerenModal').classList.add('visible');
  syncModalScrollLock();
  try {
    const mid = await getMyMusicianId();
    await pbMijLaden();
    const { data: media } = await db.from('musician_media').select('media_type').eq('musician_id', mid).in('media_type', ['video', 'link']).limit(1);
    if (pbBoodschapVoor !== o.id) return;
    const heeftMedia = !!(media && media.length);
    const naam = o.band_id ? o.naam : (o.naam || '');
    vak.innerHTML = `
      ${pbEersteAfspraakTonen() ? `
        <div class="melding pb-afspraak-melding">
          <div class="melding-kop">De eerste afspraak</div>
          <div class="melding-tekst">${escHtml(PB_TIPS.eersteAfspraak)}</div>
        </div>` : ''}
      ${o.media_gewenst && !heeftMedia ? `
        <div class="melding pb-media-melding">
          <div class="melding-kop">${escHtml(naam)} ziet graag een video of link</div>
          <div class="melding-tekst">Je kunt ook zonder reageren.</div>
          <div class="knoppen-stapel"><button type="button" class="btn btn-ghost" onclick="pbMediaToevoegen()">Video of link toevoegen</button></div>
        </div>` : ''}`.trim();
  } catch (e) {
    logCaught('pbReagerenOpen', e);
    vak.innerHTML = '';
  }
}
function pbReagerenSluiten() { document.getElementById('pbReagerenModal').classList.remove('visible'); syncModalScrollLock(); }
function pbMediaToevoegen() { pbReagerenSluiten(); if (typeof openTegelScreenVanuit === 'function') openTegelScreenVanuit('mediahoek'); else showView('profieltegels'); }

async function pbReagerenVersturen() {
  const o = pbReactieOp, wie = gebruikerId();
  if (!o) return;
  const tekst = document.getElementById('pbBoodschap').value;
  if (showFieldErrors([bioVoorbeeldFout('pbBoodschap', 'reactie')])) return;
  const { error } = await db.rpc('tt_oproep_reageren', { p_oproep: o.id, p_boodschap: tekst });
  if (gebruikerId() !== wie) return;
  if (error) { showToast(friendlyErrorMessage(error, 'je reactie versturen')); return; }
  o.gereageerd = true;

  if (pbBoodschapVoor === o.id) { pbReagerenSluiten(); pbBoodschapVoor = null; }
  if (pbOpen && pbOpen.id === o.id) {
    pbOpen.gereageerd = true;
    document.getElementById('pbOproepInhoud').innerHTML = pbOproepHTML(pbOpen, false);
  }
  showToast('Reactie verstuurd. Het antwoord vind je in Berichten.');
}


const PB_TIPS = {

  eersteAfspraak: 'Ken je elkaar nog niet? Spreek dan af op een plek waar ook anderen zijn, zoals een oefenruimte of muziekschool.'
};

function pbEersteAfspraakTonen() { return PB_MIJ.leeftijd != null && PB_MIJ.leeftijd <= 21; }



const PB_LEES_DIT_EERST = [
  ['Weet wat je zoekt', 'Welk instrument, welk niveau, en waarvoor: jammen, een vaste band, invallen of een project. Vraag een niveau dat bij jou of je band past, en zeg eerlijk wat jij of jullie willen bereiken.'],
  ['Laat je energie zien', 'Rustig, gezellig of fanatiek: vertel het. Schrijf zoals je praat. Dan leest het fijn en reageren mensen die bij je passen.'],
  ['Zet je media klaar', 'Een filmpje, een demo of een link op je profiel zegt meer dan veel woorden.'],
  ['Wees concreet', 'Noem dagen, plaatsen en kosten. Wie twijfelt, reageert niet.'],
  ['Denk aan wie reageert', 'Die is misschien ook wat zenuwachtig. Maak de eerste stap klein en duidelijk. Een goede klik is net zo belangrijk als goed samen spelen.'],
  ['Hou het kort', 'Een paar zinnen per vak is meestal genoeg.']
];







const PB_VAK_SLEUTELS = ['wie', 'wil', 'zoek', 'waar', 'verder'];
const PB_VAK_TOON = ['wie', 'wil', 'zoek', 'waar', 'kennis', 'verder'];
const PB_VAK_MAX = 600;
const PB_VAK_TELLER = 480;
function pbVakKoppen(band, soort) {
  const k = band ? ['Wie zijn we', 'Wat willen we', 'Wie zoeken we', 'Wanneer en waar', 'Kennismaken', 'Verder nog']
    : ['Wie ben ik', 'Wat wil ik', soort === 'beschikbaar' ? 'Wat zoek ik' : 'Wie zoek ik', 'Wanneer en waar', 'Kennismaken', 'Verder nog'];
  return Object.fromEntries(PB_VAK_TOON.map((s, i) => [s, k[i]]));
}
const PB_VOORBEELDEN = {





  band: {
    wie: ['Coverband', 'Band met eigen nummers', 'Beginnende band'],
    vakken: {
      wie: { tips: ['Welke muziek maken jullie? Een paar artiesten als voorbeeld maken het meteen duidelijk.', 'Wie zitten er in de band, en hoe oud zijn jullie ongeveer?', 'Vertel het gewoon zoals jullie het tegen een vriend zouden zeggen.', 'Staat er een demo of opname bij Onze media? Dan hoort iemand meteen hoe jullie klinken.'],
        vb: ['Wij zijn een coverband van vier scholieren tussen 16 en 18 uit Den Haag: zang, gitaar, drums en keyboard. We spelen pop en rock die iedereen kent, van Coldplay tot Doe Maar.',
          'We zijn een rockband van drie muzikanten van 17 tot 19 uit Delft. We schrijven eigen nummers, met Arctic Monkeys en Royal Blood als inspiratie.',
          'We zijn een punkband met gitaar, bas en zang, alle drie 15 jaar. We werken aan onze eerste eigen nummers.'] },
      wil: { tips: ['Waar hebben jullie zin in: optreden, eigen nummers maken of vooral samen spelen?', 'Wat ligt er al: nummers, een set, een oefenruimte?', 'Hoe eerlijker je het vertelt, hoe makkelijker je mensen vindt die er net zo in staan.'],
        vb: {
          band: ['We willen graag een vaste set van tien nummers en daarmee spelen op schoolfeesten en open podia.',
            'Er liggen zes eigen nummers die bijna klaar zijn. Dit jaar willen we een demo opnemen en optreden in jongerencentra.',
            'We willen samen beter worden en dit jaar ons eerste optreden doen, misschien op het schoolfeest.'],
          jammen: ['Naast de repetities jammen we graag eens met nieuwe mensen. Gewoon voor de lol, en wie weet wat eruit komt.',
            'We jammen vaak om ideeën voor nieuwe nummers te vinden. Een extra muzikant brengt altijd nieuwe ideeën mee.',
            'We willen graag vaker jammen, met iemand erbij die het ook leuk vindt om te leren.'],
          invallen: ['Voor een paar optredens zoeken we iemand die wil invallen. Onze vaste drummer kan er even niet bij zijn.',
            'Onze bassist gaat een paar maanden op reis. Zo lang zoeken we iemand die wil invallen.',
            'Voor het schoolfeest zoeken we iemand die een keer wil invallen.'],
          projecten: ['We doen mee aan een talentenjacht en zoeken voor dat project een extra muzikant.',
            'We willen een demo van drie nummers opnemen en zoeken daarvoor iemand die mee wil spelen.',
            'Op de eindavond van school willen we een paar nummers spelen, en daar zoeken we iemand bij.'] } },
      zoek: { tips: ['Wie zouden jullie graag tegenkomen: welk instrument, en ongeveer welk niveau?', 'Hoe gaat het er bij jullie aan toe? Een goede klik telt net zo zwaar als goed spelen.', 'Wat hopen jullie: elke week samen spelen, of af en toe?'],
        vb: {
          band: ['Een bassist die zijn instrument goed kent en het leuk vindt om elke week te repeteren. Meezingen is mooi meegenomen.',
            'Een drummer die strak speelt, goed luistert en zin heeft om mee te schrijven aan eigen nummers.',
            'Een drummer die net als wij nog leert. Afspraken nakomen vinden we net zo belangrijk als techniek.'],
          jammen: ['Een muzikant die zin heeft om een keer mee te jammen. Welk instrument maakt niet zoveel uit.',
            'Een toetsenist of saxofonist die het leuk vindt om te experimenteren.',
            'Iemand die het leuk vindt om rustig samen te spelen en nog wil leren, net als wij.'],
          invallen: ['Een drummer die onze nummers een paar keer wil meespelen. De setlist sturen we van tevoren.',
            'Een bassist die een paar maanden wil invallen en het leuk vindt om eigen nummers te spelen.',
            'Iemand die een keer wil meespelen op het schoolfeest. We oefenen de nummers vooraf samen.'],
          projecten: ['Een zanger of zangeres voor de talentenjacht. We oefenen er een paar weken samen voor.',
            'Een toetsenist die drie nummers mee wil opnemen. Het project duurt ongeveer een maand.',
            'Een gitarist die mee wil doen aan de eindavond van school. We spelen er twee nummers.'] } },
      waar: { tips: ['Op welke dag en waar repeteren jullie, bijvoorbeeld zaterdagmiddag in Den Haag-Zuid?', 'Hoe vaak spelen jullie samen, en hoe lang?', 'Zijn er kosten, zoals de huur van de oefenruimte? Dan is het fijn om dat meteen te weten.'],
        vb: ['Elke zaterdagmiddag van 13.00 tot 16.00 uur in een oefenruimte in Den Haag-Zuid. De huur delen we samen.',
          'Elke vrijdagavond in de oefenruimte van het jongerencentrum in Delft. Daar staat een drumstel klaar.',
          'Elke woensdag na school, van 16.00 tot 18.00 uur, in het jongerencentrum in Rijswijk.'] },
      verder: { tips: ['Een keer samen spelen zegt vaak meer dan veel berichten.', 'Een kleine eerste stap werkt goed, zoals één nummer samen spelen.', 'Het is fijn om het contact eerst via de app te houden. Je e-mailadres of telefoonnummer kun je later nog geven.', 'Is er iets wat al vaststaat, of iets wat iemand kan meenemen? Dan kun je dat hier kwijt.'],
        vb: ['Stuur ons gerust een berichtje via de app. Misschien kunnen we dan een keer een paar nummers samen spelen. Ken je iemand die erbij past? Dan vinden we het fijn als je de oproep deelt.',
          'Heb je een filmpje of opname? Dan horen we graag hoe je klinkt. Daarna kunnen we een keer samen spelen en kijken of het klikt.',
          'Lijkt het je leuk? Stuur ons een berichtje. Je bent welkom in de oefenruimte; alleen je stokken hoef je mee te nemen.'] }
    }
  },
  ik: {
    wie: ['Colin, gitarist', 'Dylan, beginnende drummer', 'Lisa, zangeres'],
    vakken: {
      wie: { tips: ['Wat speel je, en hoe lang al?', 'Hoe oud ben je ongeveer, en in welke plaats woon je?', 'Van welke artiesten of bands ben je fan? Dat zegt vaak al veel.', 'Staat er een filmpje of opname in Je mediahoek? Dan hoort iemand meteen hoe je klinkt.'],
        vb: ['Ik ben Colin, 17, uit Den Haag. Ik speel al vier jaar gitaar, vooral rock en indie. Arctic Monkeys en Royal Blood draai ik grijs.',
          'Ik ben Dylan, 15, en ik woon in Rijswijk. Ik drum sinds een jaar en heb les op de muziekschool. Pop en punk vind ik het leukst.',
          'Ik ben Lisa, 19, uit Leiden. Ik zing soul en pop en speel een beetje piano. Ik heb drie jaar in een koor gezongen.'] },
      wil: { tips: ['Waar heb je zin in: optreden, eigen nummers maken of gewoon lekker samen spelen?', 'Hoeveel tijd heb je ervoor, naast school of werk?', 'Hoe eerlijker je het vertelt, hoe makkelijker je mensen vindt die er net zo in staan.'],
        vb: {
          band: ['Ik zou graag in een band spelen die eigen nummers maakt. Optreden lijkt me echt gaaf. Ik oefen veel en heb tijd voor één repetitie per week.',
            'Ik zou het leuk vinden om in een band te spelen en samen beter te worden. Optreden mag later, als we er klaar voor zijn.',
            'Ik zing graag in een band, met covers of eigen nummers. Eén keer per week repeteren past goed bij mij.'],
          jammen: ['Ik heb zin om gewoon een keer te jammen, zonder vaste afspraken. Lekker spelen en kijken waar het heen gaat.',
            'Ik wil graag vaker samen spelen, want alleen thuis drummen is best saai. Een keer jammen met anderen lijkt me heel leuk.',
            'Ik zou het leuk vinden om af en toe te jammen. Een paar nummers samen spelen en zingen, zonder druk.'],
          invallen: ['Ik val graag in als een band een gitarist mist. Ik leer nummers vrij snel en sta graag op een podium.',
            'Ik zou graag een keer invallen, om ervaring op te doen. Als het eerst bij een repetitie kan, vind ik dat fijn.',
            'Ik val graag in als zangeres, bij een optreden of een repetitie. Met een setlist vooraf oefen ik de nummers thuis.'],
          projecten: ['Ik zou graag meedoen aan een project, zoals een opname of een optreden op een festival. Iets met een begin en een eind.',
            'Een kort project lijkt me een mooie eerste stap, bijvoorbeeld een paar nummers opnemen voor school.',
            'Ik doe graag mee aan een los project, zoals een opname of een avond met covers. Ik zing ook graag de tweede stem.'] } },
      zoek: { tips: ['Wie zou je graag tegenkomen: welk instrument, en ongeveer welk niveau?', 'Een goede klik is net zo belangrijk als goed spelen. Wat voor iemand past bij jou?', 'Wat vind je fijn: elke week afspreken, of af en toe?'],
        vb: {
          band: ['Een bassist en een drummer om samen een band te beginnen. Het fijnst is als je al een tijdje speelt en net zoveel zin hebt als ik.',
            'Andere beginners die ook een band willen. Je hoeft nog niet goed te zijn; we leren het samen.',
            'Een gitarist of pianist om een band mee te beginnen. Als je goed luistert en eerlijk zegt wat je vindt, klikt het vast.'],
          jammen: ['Mensen om een keer mee te jammen, een drummer of een bassist bijvoorbeeld. Niveau maakt niet zoveel uit, plezier wel.',
            'Iemand die het leuk vindt om rustig samen te spelen. Een gitarist of bassist die ook nog leert, zou top zijn.',
            'Een gitarist of pianist om af en toe mee te jammen. Een paar bekende nummers samen spelen lijkt me al heel leuk.'],
          invallen: ['Iemand die bij een optreden in maart op drums wil invallen. Het gaat om tien nummers die we vooraf samen doornemen.',
            'Een gitarist die een paar keer wil invallen bij ons schoolbandje. Zo horen we hoe het samen klinkt.',
            'Iemand die bij een paar optredens op piano wil invallen. De nummers krijg je van tevoren, zodat je rustig kunt oefenen.'],
          projecten: ['Een drummer om een paar eigen nummers mee op te nemen. Het is een project van een paar weken.',
            'Een bassist en een gitarist voor een schoolproject. We spelen samen twee nummers op de eindavond.',
            'Een gitarist voor een klein project: een paar covers opnemen en online zetten.'] } },
      zoekBeschikbaar: { tips: ['Wat voor groep zou je leuk vinden: welke muziek, welke leeftijd, welk niveau?', 'Wat breng je mee? Denk aan een eigen versterker of een plek om te oefenen.', 'Bij wat voor sfeer voel je je thuis: rustig, gezellig of fanatiek?'],
        vb: {
          band: ['Een band die eigen nummers maakt, met muzikanten tussen 16 en 20. Ik heb een eigen versterker en denk graag mee over nummers.',
            'Een band met beginners die geduld heeft. Ik kom elke week en oefen thuis.',
            'Een band die een zangeres zoekt, het liefst met soul of pop. Ik leer snel nieuwe nummers.'],
          jammen: ['Een paar muzikanten om af en toe mee te jammen. Rock of indie vind ik het leukst, maar ik sta overal voor open.',
            'Mensen die het leuk vinden om samen te jammen, ook als het nog niet perfect klinkt.',
            'Een gitarist of pianist om samen te jammen, zonder vaste afspraken. Soul en pop vind ik het leukst.'],
          invallen: ['Bands die soms een gitarist missen. Bij een optreden of repetitie val ik graag in.',
            'Een band waar ik af en toe mag invallen, om ervaring op te doen. Ik leer de nummers graag thuis van tevoren.',
            'Bands die soms een zangeres nodig hebben, voor een repetitie of een optreden.'],
          projecten: ['Een leuk project, zoals een opname of een optreden op een festival. Ik denk graag mee over de nummers en heb een eigen versterker.',
            'Een project om ervaring op te doen, bijvoorbeeld een opname of een schoolavond. Ik oefen thuis elke dag, dus ik ben er klaar voor.',
            'Een project waarvoor een zangeres nodig is, zoals een opname of een themavond. Ik zing ook graag de tweede stem.'] } },
      waar: { tips: ['Op welke dagen kun je meestal, en hoe ver wil je reizen?', 'Heb je een favoriete plek om te oefenen, of zoek je die nog?', 'Zijn er kosten, zoals de huur van een oefenruimte? Dan is het fijn om dat meteen te weten.'],
        vb: ['Ik kan meestal op zaterdag en zondag. Met de fiets of de tram kom ik overal in Den Haag.',
          'Woensdagmiddag en in het weekend kan ik het best. Rijswijk of Delft is voor mij makkelijk te bereiken. Een oefenruimte heb ik nog niet.',
          'Ik kan vaak op doordeweekse avonden, in Leiden en omgeving. Als we een oefenruimte huren, deel ik de kosten graag.'] },
      verder: { tips: ['Een keer samen spelen zegt vaak meer dan veel berichten.', 'Een kleine eerste stap werkt goed, zoals één nummer samen spelen.', 'Het is fijn om het contact eerst via de app te houden. Je e-mailadres of telefoonnummer kun je later nog geven.', 'Is er iets wat al vaststaat, of iets wat je zelf meeneemt? Dan kun je dat hier kwijt.'],
        vb: ['Lijkt het je leuk? Stuur gerust een berichtje hier in de app. Misschien kunnen we dan een keer samen spelen en kijken of het klikt. Mijn gitaar en versterker neem ik zelf mee.',
          'Op mijn profiel staat een filmpje van mij achter het drumstel. Lijkt het je leuk, dan spelen we misschien een keer één nummer samen. In de zomervakantie ben ik drie weken weg.',
          'Ik kom graag een keer langs bij een repetitie. Na afloop kijken we samen of het klikt. Ik kan ook de tweede stem zingen.'] }
    }
  }
};

function pbVakInhoud(sleutel) {
  const f = pbForm || {};
  const soort = f.wie && f.wie !== 'ik' ? 'band' : 'ik';
  const set = PB_VOORBEELDEN[soort];
  const vak = set.vakken[soort === 'ik' && sleutel === 'zoek' && f.soort === 'beschikbaar' ? 'zoekBeschikbaar' : sleutel];
  const tips = vak.tips.concat(sleutel === 'verder' && pbEersteAfspraakTonen() ? [PB_TIPS.eersteAfspraak] : []);

  const doel = (f.doelen || []).find(d => vak.vb[d]) || 'band';
  return { tips, vb: Array.isArray(vak.vb) ? vak.vb : vak.vb[doel], wie: set.wie, alle: pbAlleVoorbeelden(vak) };
}


function pbAlleVoorbeelden(vak) { return Array.isArray(vak.vb) ? vak.vb : Object.values(vak.vb).flat(); }

function pbLeesDitEerst() {
  voorbeeldBladOpen('Lees dit eerst', `<ol class="pb-tips">${PB_LEES_DIT_EERST.map(([k, t]) => `<li><strong>${escHtml(k)}.</strong> ${escHtml(t)}</li>`).join('')}</ol>`);
}
function pbVoorbeeldenOpen(i) {
  const sleutel = PB_VAK_SLEUTELS[i];
  const v = pbVakInhoud(sleutel);
  const koppen = pbVakKoppen(pbForm.wie !== 'ik', pbForm.soort);
  voorbeeldBladOpen(koppen[sleutel], voorbeeldenHTML(v.tips, v.wie, v.vb, n => `pbVoorbeeldGebruiken(${i},${n})`));
}
function pbVoorbeeldGebruiken(i, n) {
  const sleutel = PB_VAK_SLEUTELS[i];
  const tekst = pbVakInhoud(sleutel).vb[n];
  const t = document.getElementById('pbVak-' + sleutel);
  const zet = () => {
    t.value = tekst; pbForm.vakken[sleutel] = tekst;
    voorbeeldBladSluiten(); veldGroeit(t); clearFieldError(t); pbVakTeller(sleutel);
    t.focus(); t.setSelectionRange(t.value.length, t.value.length);
  };
  if (t.value.trim() && t.value.trim() !== tekst) showConfirm('Je tekst in dit vak wordt vervangen door het voorbeeld.', zet, 'Vervangen', false, 'Annuleren', 'Tekst vervangen?');
  else zet();
}
function pbVakTeller(sleutel) {
  updateCharCounter('pbVak-' + sleutel, 'pbVakTeller-' + sleutel, PB_VAK_MAX, PB_VAK_TELLER);
}
function pbVakInvoer(el, sleutel) {
  pbForm.vakken[sleutel] = el.value; veldGroeit(el); clearFieldError(el); pbVakTeller(sleutel);
}



function pbLegeForm() {
  return { wie: 'ik', soort: 'gezocht', doelen: [], instrumenten: [], elk: false, zangVorm: '', genres: [],
           leeftijden: [], plaats: '', straal: null, vakken: {}, media: false, kaderGezien: false };
}

function pbOproepenVol(mijn) {
  return grensBereikt((mijn || []).length, GRENZEN.oproepen, `Maximum van ${GRENZEN.oproepen} oproepen bereikt.`);
}

async function pbPlaatsenStart(vanBand) {
  if (!currentUser || !hasOwnProfile) { profielKeuzeOpen({ soort: 'plaatsen' }); return; }
  if (await pbEmailWacht('een oproep plaatsen')) return;



  const telling = Promise.race([vraagNu(db.rpc('tt_mijn_oproepen')), new Promise(k => setTimeout(() => k({}), 1000))]);
  await pbMijLaden();
  if (pbOproepenVol((await telling).data)) return;
  pbForm = pbLegeForm();
  pbVanBand = vanBand || null;
  if (pbVanBand) { pbForm.wie = pbVanBand.band_id; pbForm.doelen = ['band']; pbForm.instrumenten = pbVanBand.instrumenten.slice(0, 1); }
  pbEigenPlaats(pbForm);
  pbLaag = 'plaatsen';
  pbTekenForm();
  pbToonLaag();
  pbVakkenGroeien();
}




function pbFormSleutel(f) {
  return JSON.stringify([f.wie, f.soort, f.doelen.slice().sort(), f.instrumenten, !!f.elk, f.zangVorm || '', f.genres,
    f.leeftijden.slice().sort(), f.plaats.trim(), f.straal || null, PB_VAK_SLEUTELS.map(k => (f.vakken[k] || '').trim()), !!f.media]);
}


function pbFormKnopTekst(f) {
  if (f.id) return 'Opslaan';
  return f.kaderGezien ? 'Toch plaatsen' : 'Oproep plaatsen';
}



function pbAutoPlaats(f) {
  const band = f.wie !== 'ik' ? pbBeheerdeBands().find(b => b.id === f.wie) : null;
  return ((band ? band.city : PB_MIJ.plaats) || '').trim();
}
function pbEigenPlaats(f) {
  if (f.id || (f.plaats.trim() && f.plaats.trim() !== f.autoPlaats)) return;
  f.autoPlaats = pbAutoPlaats(f);
  f.plaats = f.autoPlaats;
}
function pbIsEigenPlaats(f) { return !f.id && !!f.autoPlaats && f.plaats.trim() === f.autoPlaats; }
function pbFormHeeftInvoer() {
  if (!pbForm) return false;
  const f = pbForm;
  if (f.id) return pbFormSleutel(f) !== f.begin;
  return !!(f.leeftijden.length || f.genres.length || (f.plaats.trim() && !pbIsEigenPlaats(f)) || f.straal || PB_VAK_SLEUTELS.some(k => (f.vakken[k] || '').trim())
    || (!pbVanBand && (f.doelen.length || f.instrumenten.length)));
}



function pbKnoppen(naam, keuzes, huidig, uit) {
  return `<div class="segmented-control segmented-vol pb-keuzes" data-naam="${naam}">` + keuzes.map(([w, t]) =>
    `<button type="button" class="segmented-btn${huidig === w ? ' selected' : ''}" aria-pressed="${huidig === w ? 'true' : 'false'}" ${uit && uit(w) ? 'disabled aria-disabled="true"' : ''} onclick="pbKies('${naam}','${jsAttr(w)}')">${escHtml(t)}</button>`).join('') + '</div>';
}

function pbBeheerdeBands() { return (PB_MIJ.bands || []); }






function pbMijnLeeftijd() { return PB_MIJ.leeftijd == null ? 99 : PB_MIJ.leeftijd; }
function pbLeeftijdenVoorOpslaan(f) { return PB_LEEFTIJDEN.filter(x => f.leeftijden.includes(x)); }
function pbGroepen() {
  const l = pbMijnLeeftijd();
  if (l < 16) return ['13-15', '16-18'];
  return l >= 19 ? PB_LEEFTIJDEN.filter(g => g !== '13-15') : PB_LEEFTIJDEN.slice();
}

function pbKeuzeveldHTML(id, label, veldId) {
  return `<div class="field" id="${veldId}"><label>${label}</label><div class="menu-anchor">
    <div class="wheel-field" id="${id}Field" aria-label="${label}"><span class="wheel-field-label"></span></div>
    <div class="choice-menu menu-breed" id="${id}Menu" role="listbox" aria-label="${label}"></div></div></div>`;
}




function pbZangVeldHTML(f) {
  return pbKeuzeveldHTML('pbFZang', f.soort === 'beschikbaar' ? 'Je bent beschikbaar als' : 'Je zoekt een', 'pbVeldZang');
}
function pbZangVeld() {
  const f = pbForm;
  const keuzes = () => PB_ZANG_VORMEN[f.soort];
  const el = document.getElementById('pbFZangField');
  if (el) el.ttKeuzeVeld = null;
  initChoiceField({
    id: 'pbFZang', fieldId: 'pbFZangField', menuId: 'pbFZangMenu',
    rijen: () => keuzes().map(([w, t]) => ({ t, gekozen: f.zangVorm === w })),
    kies: (i) => { const w = keuzes()[i][0]; f.zangVorm = f.zangVorm === w ? '' : w; refreshChoiceField('pbFZang');
      clearFieldError(document.getElementById('pbFZangField')); },
    ververs: () => { const k = keuzes().find(([w]) => w === f.zangVorm);
      pbVeldTekst('pbFZang', k ? k[1] : '', keuzes().map(x => x[1]).slice(0, 2).join(' · ') + (keuzes().length > 2 ? '…' : '')); }
  });
}

function pbTekenForm() {
  const f = pbForm;
  const bands = pbBeheerdeBands();
  const band = f.wie !== 'ik';
  const koppen = pbVakKoppen(band, f.soort);
  const html = `
    ${bands.length ? pbKeuzeveldHTML('pbFWie', 'Wie plaatst?', 'pbVeldWie') : ''}
    <div class="field">${pbKnoppen('soort', [['gezocht', 'Gezocht'], ['beschikbaar', 'Beschikbaar']], f.soort, w => band && w === 'beschikbaar')}</div>
    ${pbKeuzeveldHTML('pbFDoel', f.soort === 'beschikbaar' ? 'Waarvoor ben je beschikbaar?' : 'Waarvoor zoek je een muzikant?', 'pbVeldDoel')}
    ${pbKeuzeveldHTML('pbFInstrument', 'Instrument', 'pbVeldInstrument')}
    ${pbHeeftZang(f.instrumenten) ? pbZangVeldHTML(f) : ''}
    ${pbKeuzeveldHTML('pbFGenre', 'Genre', 'pbVeldGenre')}
    ${pbKeuzeveldHTML('pbFLeeftijden', 'Welke leeftijd zoek je?', 'pbVeldLeeftijden')}
    <div class="field" id="pbVeldPlaats"><div class="filter-row-city">
      <div class="city-search-wrap frc-plaats"><label for="pbFPlaats">Plaats</label>
        <input type="text" id="pbFPlaats" placeholder="Bijv. Den Haag" autocomplete="off" value="${escHtml(f.plaats)}" oninput="pbForm.plaats=this.value; clearFieldError(this)"></div>
      <div class="frc-straal"><label>Afstand</label><div class="menu-anchor">
        <div class="wheel-field" id="pbFAfstandField" aria-label="Afstand"><span class="wheel-field-label"></span></div>
        <div class="choice-menu" id="pbFAfstandMenu" role="listbox" aria-label="Afstand"></div></div></div>
    </div></div>
    ${PB_VAK_SLEUTELS.map((k, i) => `<div class="field">
      <div class="label-rij zoek-label-rij"><label for="pbVak-${k}">${escHtml(koppen[k])}</label>
        <button type="button" class="zoek-filters-knop pb-voorbeelden-knop" onclick="pbVoorbeeldenOpen(${i})" aria-label="Voorbeelden bij ${escHtml(koppen[k])}">Voorbeelden</button></div>
      <textarea id="pbVak-${k}" class="pb-vak" maxlength="${PB_VAK_MAX}" rows="3" oninput="pbVakInvoer(this,'${k}')">${escHtml(f.vakken[k] || '')}</textarea>
      <div class="teken-teller" id="pbVakTeller-${k}" hidden></div></div>`).join('')}
    <div class="field"><label class="zoek-onthoud${f.soort === 'beschikbaar' ? ' pb-uit' : ''}"><input type="checkbox" id="pbMedia" ${f.media ? 'checked' : ''} ${f.soort === 'beschikbaar' ? 'disabled' : ''} onchange="pbForm.media=this.checked"><span>Graag met een video of link</span></label></div>
    ${f.kaderGezien ? PB_KADER_HTML : ''}
    <button type="button" class="btn btn-primary pb-knop" id="pbNaarVoorbeeldKnop" onclick="pbNaarVoorbeeld()">${pbFormKnopTekst(f)}</button>`;
  document.querySelector('#pbFormVak .scherm-titel').textContent = f.id ? 'Oproep aanpassen' : 'Oproep plaatsen';
  document.getElementById('pbFormInhoud').innerHTML = html;
  pbFormVelden();
  PB_VAK_SLEUTELS.forEach(pbVakTeller);
}


const PB_KADER_HTML = `<div class="melding pb-kader" id="pbKader" role="alert"><div class="melding-kop">Je oproep is nog niet compleet</div>
  <div class="melding-tekst">Een volledige oproep zorgt voor betere reacties.</div></div>`;
function pbVakkenGroeien() { PB_VAK_SLEUTELS.forEach(k => veldGroeit(document.getElementById('pbVak-' + k))); }

function pbFormVelden() {
  const f = pbForm;
  const instrKeuzes = () => (f.soort === 'beschikbaar' ? PB_MIJ.instrumenten : ['Elk instrument'].concat(INSTRUMENTS));
  ['pbFWie', 'pbFDoel', 'pbFInstrument', 'pbFGenre', 'pbFLeeftijden', 'pbFAfstand', 'pbFZang'].forEach(id => {
    const el = document.getElementById(id + 'Field');
    if (el) el.ttKeuzeVeld = null;
  });


  const wieKeuzes = () => [['ik', PB_MIJ.naam || 'Ik'], ...pbBeheerdeBands().map(b => [b.id, b.name])];
  initChoiceField({
    id: 'pbFWie', fieldId: 'pbFWieField', menuId: 'pbFWieMenu',
    rijen: () => wieKeuzes().map(([w, t]) => ({ t, gekozen: f.wie === w })),
    kies: (i) => { const w = wieKeuzes()[i][0]; if (w !== f.wie) pbKies('wie', w); },
    ververs: () => { const k = wieKeuzes().find(([w]) => w === f.wie); pbVeldTekst('pbFWie', k ? k[1] : '', 'Kies wie plaatst'); }
  });


  initChoiceField({
    id: 'pbFDoel', fieldId: 'pbFDoelField', menuId: 'pbFDoelMenu', meer: true,
    rijen: () => PB_DOELEN.map(([w, t]) => ({ t, gekozen: f.doelen.includes(w) })),
    kies: (i) => { const w = PB_DOELEN[i][0]; f.doelen = f.doelen.includes(w) ? f.doelen.filter(x => x !== w) : f.doelen.concat(w);
      refreshChoiceField('pbFDoel'); clearFieldError(document.getElementById('pbFDoelField')); pbDubbelWeg(); },
    ververs: () => pbVeldTekst('pbFDoel', pbDoelenTekst(f.doelen), 'Band · Jammen · Invallen…')
  });
  initChoiceField({
    id: 'pbFInstrument', fieldId: 'pbFInstrumentField', menuId: 'pbFInstrumentMenu',
    rijen: () => instrKeuzes().map(t => ({ t, gekozen: t === 'Elk instrument' ? f.elk : f.instrumenten.includes(t) })),
    kies: (i) => { pbKiesInstrument(instrKeuzes()[i]); },
    ververs: () => pbVeldTekst('pbFInstrument', f.elk ? 'Elk instrument' : f.instrumenten.join(', '), 'Kies een instrument')
  });


  initChoiceField({
    id: 'pbFGenre', fieldId: 'pbFGenreField', menuId: 'pbFGenreMenu', meer: true, kop: 'Kies hoogstens 3',
    rijen: () => GENRES.map(t => ({ t, gekozen: f.genres.includes(t) })),
    kies: (i) => { const g = GENRES[i];
      if (f.genres.includes(g)) f.genres = f.genres.filter(x => x !== g);
      else if (f.genres.length < 3) f.genres = f.genres.concat(g);
      refreshChoiceField('pbFGenre'); },
    ververs: () => pbVeldTekst('pbFGenre', f.genres.join(', '), 'Kies hoogstens 3')
  });

  const groepen = pbGroepen();
  f.leeftijden = f.leeftijden.filter(g => groepen.includes(g));
  initChoiceField({
    id: 'pbFLeeftijden', fieldId: 'pbFLeeftijdenField', menuId: 'pbFLeeftijdenMenu', meer: true,
    rijen: () => groepen.map(g => ({ t: g + ' jaar', gekozen: f.leeftijden.includes(g) })),
    kies: (i) => { pbKiesLeeftijd(groepen[i]); },
    ververs: () => pbVeldTekst('pbFLeeftijden', PB_LEEFTIJDEN.filter(g => f.leeftijden.includes(g)).join(', ') + (f.leeftijden.length ? ' jaar' : ''), 'Elke leeftijd')
  });


  initChoiceField({
    id: 'pbFAfstand', fieldId: 'pbFAfstandField', menuId: 'pbFAfstandMenu',
    rijen: () => STRAAL_STAPPEN.map(km => ({ t: `${km} km`, gekozen: f.straal === km })),
    kies: (i) => { const km = STRAAL_STAPPEN[i]; f.straal = f.straal === km ? null : km; refreshChoiceField('pbFAfstand'); },
    ververs: () => { const el = document.getElementById('pbFAfstandField'); if (el) zetVeldTekst(el.querySelector('.wheel-field-label'), f.straal ? `${f.straal} km` : LEEG_VELD); }
  });  if (pbHeeftZang(f.instrumenten)) pbZangVeld();
}

function pbVeldTekst(id, tekst, leeg) {
  const el = document.getElementById(id + 'Field');
  if (!el) return;
  const l = el.querySelector('.wheel-field-label');
  l.textContent = tekst || leeg;
  l.classList.toggle('leeg', !tekst);
}

function pbKies(naam, w) {
  const f = pbForm;
  if (naam === 'wie') { f.wie = w; if (w !== 'ik') { f.soort = 'gezocht'; } pbEigenPlaats(f); }
  if (naam === 'soort') { f.soort = w; f.instrumenten = []; f.elk = false; f.zangVorm = ''; if (w === 'beschikbaar') f.media = false; }
  const y = window.scrollY;
  pbTekenForm();
  pbVakkenGroeien();
  window.scrollTo({ top: y, behavior: 'instant' });
}
function pbKiesInstrument(w) {
  const f = pbForm;
  const zangVoor = pbHeeftZang(f.instrumenten);

  if (w === 'Elk instrument') { f.elk = true; f.instrumenten = []; }
  else { f.elk = false; f.instrumenten = [w]; }
  refreshChoiceField('pbFInstrument');
  clearFieldError(document.getElementById('pbFInstrumentField'));
  f.dubbel = false;

  if (zangVoor !== pbHeeftZang(f.instrumenten)) {
    if (!pbHeeftZang(f.instrumenten)) f.zangVorm = '';
    const oud = document.getElementById('pbVeldZang');
    if (oud) oud.remove();
    if (pbHeeftZang(f.instrumenten)) { document.getElementById('pbVeldInstrument').insertAdjacentHTML('afterend', pbZangVeldHTML(f)); pbZangVeld(); }
  }
}
function pbKiesLeeftijd(g) {
  const f = pbForm;
  f.leeftijden = f.leeftijden.includes(g) ? f.leeftijden.filter(x => x !== g) : f.leeftijden.concat(g);
  refreshChoiceField('pbFLeeftijden');
  clearFieldError(document.getElementById('pbFLeeftijdenField'));
}




function pbFormFouten() {
  const f = pbForm;
  const fouten = [];
  if (!f.doelen.length) fouten.push(['pbFDoelField', 'Kies waarvoor']);
  if (!f.elk && !f.instrumenten.length) fouten.push(['pbFInstrumentField', 'Kies een instrument']);

  else if (f.instrumenten.length > 1) fouten.push(['pbFInstrumentField', 'Kies één instrument']);
  if (pbHeeftZang(f.instrumenten) && !f.zangVorm) fouten.push(['pbFZangField', f.soort === 'beschikbaar' ? 'Kies zanger of zangeres' : 'Kies zanger, zangeres of allebei']);
  PB_VAK_SLEUTELS.forEach(k => {
    const t = (f.vakken[k] || '').trim();
    if (t.length > PB_VAK_MAX) fouten.push(['pbVak-' + k, `Maak deze tekst korter: hoogstens ${PB_VAK_MAX} tekens`]);
    else if (t && pbVakInhoud(k).alle.includes(t)) fouten.push(['pbVak-' + k, f.wie !== 'ik' ? 'Pas het voorbeeld aan, zodat het over jullie gaat' : 'Pas het voorbeeld aan, zodat het over jou gaat']);
  });
  return fouten;
}

function pbVoorbeeldOproep() {
  const f = pbForm;
  const band = f.wie !== 'ik' ? pbBeheerdeBands().find(b => b.id === f.wie) : null;
  const vakken = {};
  PB_VAK_SLEUTELS.forEach(k => { const t = (f.vakken[k] || '').trim(); if (t) vakken[k] = t; });
  return {
    soort: f.soort, doelen: PB_DOELEN.map(x => x[0]).filter(w => f.doelen.includes(w)), instrumenten: f.instrumenten, elk_instrument: f.elk,
    zang_vorm: pbHeeftZang(f.instrumenten) ? f.zangVorm || null : null, genres: f.genres.slice(),
    leeftijden: pbLeeftijdenVoorOpslaan(f), vakken, media_gewenst: f.media, geplaatst_op: new Date().toISOString(),
    band_id: band ? band.id : null, naam: band ? band.name : (PB_MIJ.naam || ''), plaatser_naam: PB_MIJ.naam || '',
    plaatser_instrument: pbMijnInstrument(band), foto: band ? band.avatar_url : PB_MIJ.foto,
    leeftijd: band ? null : PB_MIJ.leeftijd, leden_min: band ? band.leden_min : null, leden_max: band ? band.leden_max : null,
    plaats: f.plaats.trim() || (band ? band.city : PB_MIJ.plaats), band_soort: band ? band.soort : null
  };
}


function pbMijnInstrument(band) {
  const rollen = band && ((band.band_members || []).find(x => x.musician_id === myMusicianId) || {}).rollen;
  if (rollen && rollen.length) return rollen[0];
  return (PB_MIJ.instrumentenNiveau || []).slice().sort((a, b) => (b.niveau || 0) - (a.niveau || 0) || a.instrument.localeCompare(b.instrument))
    .map(x => x.instrument)[0] || '';
}





function pbDubbeleOproep(f) {
  const band = f.wie !== 'ik' ? f.wie : null;
  const m = pbMijn.find(({ oproep: o }) => o.id !== f.id && (o.status || 'open') === 'open' && new Date(o.loopt_tot) > Date.now()
    && o.soort === f.soort && (o.doelen || []).some(d => f.doelen.includes(d)) && (band ? o.band_id === band : !o.band_id)
    && ((f.elk && o.elk_instrument) || (o.instrumenten || []).some(i => f.instrumenten.includes(i))));
  return m ? m.oproep : null;
}
function pbDubbelTekst(o) { return `Je hebt al de oproep "${pbTitel(o)}". Pas die aan bij Mijn oproepen.`; }
function pbDubbelWeg() {
  if (!pbForm || !pbForm.dubbel) return;
  pbForm.dubbel = false;
  clearFieldError(document.getElementById('pbFInstrumentField'));
}

async function pbNaarVoorbeeld() {
  const f = pbForm;

  const weg = () => pbForm !== f || pbLaag !== 'plaatsen';
  const mijnVraag = vraagNu(db.rpc('tt_mijn_oproepen'));
  const fouten = pbFormFouten();
  const { data: mijn, error: mijnFout } = await mijnVraag;
  if (weg()) return;
  if (mijnFout) logCaught('pbNaarVoorbeeld', mijnFout);
  else pbMijn = mijn || [];
  if (!f.id && pbOproepenVol(pbMijn)) return;


  let plaats, plek;
  do {
    plaats = f.plaats;
    plek = plaats.trim() && !pbIsEigenPlaats(f) ? await resolveSearchOrigin(plaats) : null;
    if (weg()) return;
  } while (f.plaats !== plaats);
  f.lat = plek ? plek.lat : null; f.lng = plek ? plek.lng : null;
  if (plek && plek.fout) { showToast(friendlyErrorMessage(null, 'je plaats opzoeken')); return; }
  if (plek && plek.lat == null) fouten.push(['pbFPlaats', 'Deze plaats herkennen we niet.']);
  const dubbel = !fouten.some(([id]) => id === 'pbFInstrumentField') && pbDubbeleOproep(f);

  if (dubbel) { fouten.splice(fouten.length && fouten[0][0] === 'pbFDoelField' ? 1 : 0, 0, ['pbFInstrumentField', pbDubbelTekst(dubbel)]); f.dubbel = true; }
  if (fouten.length) {
    fouten.forEach(([id, t]) => setFieldError(document.getElementById(id), t));
    document.getElementById(fouten[0][0]).scrollIntoView({ block: 'center' });
    return;
  }
  if (!f.kaderGezien && PB_VAK_SLEUTELS.slice(0, 4).some(k => !(f.vakken[k] || '').trim())) {
    f.kaderGezien = true;
    const knop = document.getElementById('pbNaarVoorbeeldKnop');
    knop.insertAdjacentHTML('beforebegin', PB_KADER_HTML);
    knop.textContent = pbFormKnopTekst(f);
    document.getElementById('pbKader').scrollIntoView({ block: 'center' });
    return;
  }
  document.getElementById('pbVoorbeeldInhoud').innerHTML = pbOproepHTML(pbVoorbeeldOproep(), true);


  document.getElementById('pbPlaatsenKnop').textContent = 'Plaatsen';
  pbLaag = 'voorbeeld';
  pbToonLaag();
}

async function pbPlaatsen() {
  const f = pbForm;
  const o = pbVoorbeeldOproep();
  const p = {
    soort: f.soort, doelen: o.doelen, instrumenten: f.instrumenten, elk_instrument: f.elk, zang_vorm: o.zang_vorm, genres: o.genres,
    leeftijden: o.leeftijden, vakken: o.vakken, media_gewenst: f.media,
    plaats: pbIsEigenPlaats(f) ? '' : f.plaats.trim(), lat: f.lat, lng: f.lng, straal_km: f.straal
  };
  if (f.wie !== 'ik') p.band_id = f.wie;


  if (f.id) p.id = f.id;


  else p.nieuw_id = ttNieuwNummer();
  const { error } = await db.rpc('tt_oproep_opslaan', { p });
  if (error && /al een oproep/.test(error.message || '')) {

    const { data: mijn } = await vraagNu(db.rpc('tt_mijn_oproepen'));
    if (mijn) pbMijn = mijn;
    const dubbel = pbDubbeleOproep(f);
    pbLaag = 'plaatsen'; pbToonLaag();
    const veld = document.getElementById('pbFInstrumentField');
    setFieldError(veld, dubbel ? pbDubbelTekst(dubbel) : error.message);
    f.dubbel = true;
    veld.scrollIntoView({ block: 'center' });
    return;
  }
  if (error) { showToast(friendlyErrorMessage(error, 'je oproep plaatsen')); return; }
  pbForm = null; pbVanBand = null;
  showToast(f.id ? 'Je oproep is aangepast.' : 'Je oproep staat op het prikbord.');
  pbZetTab('mijn');
}


function pbVraagOproepVoorRol(bandId, instrumenten) {
  instrumenten = instrumenten.slice(0, 1);
  const band = (PB_MIJ.bands || []).find(b => b.id === bandId);
  const naam = band ? band.name : 'jullie band';
  const wie = pbSpelers(instrumenten, false).toLowerCase();
  showConfirm(`Dan zien muzikanten bij jou in de buurt dat ${naam} een ${wie} zoekt, en kunnen ze reageren.`, () => {
    showView('search', 'behoud');
    openZoekScherm('prikbord', { geenZoek: true, direct: true });
    pbPlaatsenStart({ band_id: bandId, instrumenten }).then(() => { pbVanBuiten = true; });
  }, 'Oproep plaatsen', false, 'Nee, dank je', 'Ook een oproep op het prikbord?');
}




const PB_PIJL_OMLAAG = '<svg class="zoek-filters-pijl" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
let pbMijnOpen = null;
let pbKandidaatOpen = null;
async function pbMijnLaden() {
  const vak = document.getElementById('pbMijnLijst');
  if (!currentUser || !hasOwnProfile) { vak.innerHTML = emptyStateHTML('Nog geen profiel', 'Met een profiel plaats je een oproep.', 'Profiel aanmaken', "showView('register')", true); return; }
  if (!pbMijn.length) ladenTonen(vak);
  const wie = gebruikerId();
  const { data, error } = await db.rpc('tt_mijn_oproepen');
  if (gebruikerId() !== wie) return;
  if (error) { pbNieuwsteOpenen = false; pbOpenNaLaden = null; logCaught('pbMijnLaden', error); vak.innerHTML = foutStaatHTML(error, 'je oproepen laden', 'pbMijnLaden()'); return; }
  pbMijn = data || [];
  if (pbNieuwsteOpenen || pbOpenNaLaden) { pbNieuwsteTonen(); if (pbMijnOpen) return; }
  pbMijnTekenen();
}
function pbMijnTekenen() {
  const vak = document.getElementById('pbMijnLijst');
  if (!vak) return;

  if (!pbMijn.length) { vak.innerHTML = emptyStateHTML('Nog geen oproepen', 'Zoek je iemand, of ben je beschikbaar?'); return; }
  vak.innerHTML = pbMijn.map(pbMijnHTML).join('');
  pbTitelsPassen(vak);
  pbRasterPassen(vak);
}




const PB_MAAND_KORT = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
function pbVerlengTekst(o) {
  if (pbDagenOver(o) <= 10) return 'Verlengen kan nu';
  const d = new Date(new Date(o.loopt_tot).getTime() - 10 * PB_DAG);
  return `Verlengen vanaf ${d.getDate()} ${PB_MAAND_KORT[d.getMonth()]}`;
}




function pbRasterPassen(root) {
  (root || document).querySelectorAll('.pb-knoppen-raster').forEach(r => {
    const knoppen = [...r.children];
    knoppen.forEach(b => b.classList.remove('pb-knop-vol'));
    const past = b => b.scrollWidth <= b.clientWidth && b.getBoundingClientRect().height <= 46;
    for (let i = knoppen.length % 2; i < knoppen.length; i += 2) {
      const paar = knoppen.slice(i, i + 2);
      if (paar.some(b => !past(b))) paar.forEach(b => b.classList.add('pb-knop-vol'));
    }
  });
}
function pbKnoppenRaster(knoppen) {
  return `<div class="pb-mijn-knoppen pb-knoppen-raster">${knoppen.join('')}</div>`;
}



function pbMijnTitelHTML(o) {
  if (o.band_id) return pbTitelHTML(o);
  const kort = escHtml(pbTitelKort(o));
  return `<span class="result-row-naam pb-titel" data-kort="${kort}">${kort}</span>`;
}
function pbMijnHTML(m) {
  const o = m.oproep;
  const reacties = m.reacties || [];
  const open = pbMijnOpen === o.id;

  const telling = !reacties.length ? 'Nog geen reacties' : reacties.length === 1 ? '1 reactie' : `${reacties.length} reacties`;


  const nieuw = reacties.filter(r => r.nieuw).length;
  const verlengen = pbDagenOver(o) <= 10;
  return `
    <div class="result-row pb-kaart-oproep${open ? ' open' : ''}" id="pbMijn-${escHtml(o.id)}">
      <div class="pb-klap" role="button" tabindex="0" aria-expanded="${open}" onclick="pbMijnKlap('${jsAttr(o.id)}')">
        <div class="result-row-top">
          <div class="result-row-main">
            <div class="result-row-name pb-eenregel">${pbMijnTitelHTML(o)}${nieuw ? `<span class="pb-getal">${nieuw}</span>` : ''}<span class="pb-pijl">${PB_PIJL_OMLAAG}</span></div>
            <div class="result-row-meta pb-eenregel"><span class="pb-regel-kort">${escHtml(telling)}</span><span class="pb-rechts">${escHtml(pbVerlengTekst(o))}</span></div>
          </div>
        </div>
      </div>
      ${open ? `<div class="pb-open">
        ${reacties.length ? `<div class="pb-kandidaten">${reacties.map(r => pbReactieHTML(o, r)).join('')}</div>` : ''}
        ${pbKnoppenRaster([
          `<button type="button" class="btn btn-ghost" onclick="pbOproepBekijken('${jsAttr(o.id)}')">Oproep bekijken</button>`,
          verlengen ? `<button type="button" class="btn btn-ghost" onclick="pbVerlengen('${jsAttr(o.id)}')">Verlengen</button>` : '',
          `<button type="button" class="btn btn-ghost" onclick="pbAanpassen('${jsAttr(o.id)}')">Aanpassen</button>`,
          `<button type="button" class="btn btn-ghost" onclick="pbVerwijderen('${jsAttr(o.id)}')">Verwijderen</button>`].filter(Boolean))}</div>` : ''}
    </div>`;
}

function pbMijnKlap(id) {
  pbMijnOpen = pbMijnOpen === id ? null : id;
  pbKandidaatOpen = null;
  pbMijnTekenen();
}












function pbReactieHTML(o, r) {
  const wie = [r.leeftijd != null ? r.leeftijd + ' jaar' : '', afstandTekst(r.km)].filter(Boolean).map(escHtml).join(' · ');
  const rechts = r.status === 'uitgenodigd'
    ? '<span class="pb-rechts">Uitgenodigd</span>'
    : `<button type="button" class="zoek-filters-knop pb-uitnodigen" onclick="event.stopPropagation(); pbUitnodigen('${jsAttr(r.id)}','${jsAttr(r.musician_id)}','${jsAttr(r.naam)}','${jsAttr(o.id)}')">Uitnodigen</button>`;
  const open = pbKandidaatOpen === r.id;
  const extra = [r.media ? (r.media.type === 'video' ? 'Video' : 'Link') : '',
    r.gedeeld ? (r.gedeeld === 1 ? '1 gezamenlijk nummer' : `${r.gedeeld} gezamenlijke nummers`) : ''].filter(Boolean).join(' · ');
  const d = new Date(r.created_at);
  const wanneer = `${dagLabel(d)} ${d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}`;
  return `
    <div class="pb-kandidaat${open ? ' open' : ''}" role="button" tabindex="0" onclick="pbKandidaatKlap('${jsAttr(r.id)}','${jsAttr(o.id)}')">
      <div class="result-row-top">
        <div class="result-row-main">
          <div class="result-row-name pb-eenregel"><span class="result-row-naam">${escHtml(r.naam)}</span>${r.nieuw ? '<span class="pb-nieuw">Nieuw</span><span class="pb-getal">1</span>' : ''}</div>
          <div class="result-row-meta pb-eenregel"><span class="pb-regel-kort">${wie}</span></div>
        </div>
        ${rechts}
      </div>
      ${open ? `<div class="pb-kandidaat-vak">
        ${extra ? `<p class="pb-extra">${escHtml(extra)}</p>` : ''}
        ${r.boodschap ? `<div class="pb-ballon"><div class="message-bubble other">${escHtml(r.boodschap)}<span class="message-bubble-time">${escHtml(wanneer)}</span></div></div>` : ''}
        <button type="button" class="stille-link pb-profiel" onclick="event.stopPropagation(); openProfielScherm('${jsAttr(r.musician_id)}')">Profiel bekijken</button>
        ${r.status === 'uitgenodigd' ? `<button type="button" class="btn btn-ghost pb-gesprek-knop" onclick="event.stopPropagation(); openMessageComposer('${jsAttr(r.musician_id)}','${jsAttr(r.naam)}')">Naar het gesprek</button>` : ''}
      </div>` : ''}
    </div>`;
}

function pbKandidaatKlap(reactieId, oproepId) {
  pbKandidaatOpen = pbKandidaatOpen === reactieId ? null : reactieId;
  const m = pbMijn.find(x => x.oproep.id === oproepId);
  const r = m && (m.reacties || []).find(x => x.id === reactieId);
  if (r && r.nieuw) {
    r.nieuw = false;
    db.rpc('tt_reactie_gezien', { p_reactie: reactieId }).then(({ error }) => {
      if (error) logCaught('pbKandidaatKlap', error); else pbTegelGetal();
    });
  }
  pbMijnTekenen();
}

function pbOpenMijn(id) { pbMijnOpen = id || null; pbZetTab('mijn'); }





async function pbUitnodigen(reactieId, musicianId, naam, oproepId) {
  const m = pbMijn.find(x => x.oproep.id === oproepId);
  if (!m) return;
  if (await pbEmailWacht('iemand uitnodigen')) return;
  const tekst = (m.oproep.band_id ? PB_TT.uitnodigenBand : PB_TT.uitnodigen).replace('{naam}', naam);
  gesprekTekstKlaar(musicianId, naam, tekst, oproepId, reactieId);
}

async function pbNaUitnodigen(reactieId) {
  const { error } = await db.rpc('tt_reactie_uitnodigen', { p_reactie: reactieId });
  if (error) { logCaught('pbNaUitnodigen', error); return; }
  pbMijn.forEach(m => (m.reacties || []).forEach(r => { if (r.id === reactieId) r.status = 'uitgenodigd'; }));
  if (pbTab === 'mijn') pbMijnTekenen();
}

async function pbVerlengen(id) {
  const { error } = await db.rpc('tt_oproep_verlengen', { p_id: id });
  if (error) { showToast(friendlyErrorMessage(error, 'de oproep verlengen')); return; }
  showToast('Verlengd. Je oproep staat weer bovenaan.');
  pbMijnLaden();
}

async function pbAanpassen(id) {
  await pbMijLaden();
  const m = pbMijn.find(x => x.oproep.id === id);
  if (!m) return;
  const o = m.oproep;
  pbForm = Object.assign(pbLegeForm(), { id: o.id, wie: o.band_id || 'ik', soort: o.soort, doelen: (o.doelen || []).slice(),
    instrumenten: (o.instrumenten || []).slice(), elk: o.elk_instrument, zangVorm: o.zang_vorm || '', genres: (o.genres || []).slice(),
    leeftijden: (o.leeftijden || []).slice(), plaats: o.plaats || '', straal: o.straal_km || null,
    vakken: Object.assign({}, o.vakken || {}), media: o.media_gewenst });
  const v = pbForm.vakken;
  if (v.kennis) { v.verder = [v.kennis, v.verder].filter(Boolean).join('\n\n'); delete v.kennis; }
  pbLaag = 'plaatsen';
  pbTekenForm();
  pbForm.begin = pbFormSleutel(pbForm);
  pbToonLaag();
  pbVakkenGroeien();
}






let pbWegKeuze = null;
function pbWegZin() {
  const m = pbMijn.find(x => x.oproep.id === pbWegKeuze.oproep);
  const kandidaten = (m && m.reacties) || [];
  if (!kandidaten.length) return 'Er zijn geen reacties. Je oproep verdwijnt.';
  if (pbWegKeuze.gekozen == null) return 'Kies wie het is geworden.';
  const gekozen = kandidaten.find(r => r.musician_id === pbWegKeuze.gekozen);
  const rest = kandidaten.filter(r => r !== gekozen).map(r => r.naam);
  const zin = rest.length ? `${opsommingNL(rest)} ${rest.length > 1 ? 'krijgen' : 'krijgt'} een vriendelijk bericht van TalentTent.` : '';

  return [gekozen ? `Het gesprek met ${gekozen.naam} opent met een bericht dat klaarstaat; pas het aan en verstuur het.` : '', zin, 'Je oproep sluit meteen.'].filter(Boolean).join(' ');
}
function pbVerwijderen(id) {
  const m = pbMijn.find(x => x.oproep.id === id);
  if (!m) return;
  const kandidaten = m.reacties || [];
  pbWegKeuze = { oproep: id, gekozen: null };
  document.getElementById('pbWegKop').textContent = kandidaten.length ? 'Wie is het geworden?' : 'Oproep verwijderen?';
  document.getElementById('pbWegKeuzes').innerHTML = kandidaten.length ? [...kandidaten.map(r => [r.musician_id, r.naam]), ['', 'Niemand']].map(([w, t]) =>
    `<button type="button" class="segmented-btn pb-weg-keuze" aria-pressed="false" data-w="${escHtml(w)}" onclick="pbWegKies(this)">${escHtml(t)}</button>`).join('') : '';
  pbWegBijwerken();
  document.getElementById('pbWegBlad').classList.add('visible');
  syncModalScrollLock();
}
function pbWegKies(knop) { pbWegKeuze.gekozen = knop.dataset.w; pbWegBijwerken(); }
function pbWegBijwerken() {
  document.querySelectorAll('#pbWegKeuzes .pb-weg-keuze').forEach(b => {
    const aan = b.dataset.w === pbWegKeuze.gekozen;
    b.classList.toggle('selected', aan); b.setAttribute('aria-pressed', aan ? 'true' : 'false');
  });
  document.getElementById('pbWegZin').textContent = pbWegZin();
  const m = pbMijn.find(x => x.oproep.id === pbWegKeuze.oproep);
  document.getElementById('pbWegKnop').disabled = !!(m && (m.reacties || []).length) && pbWegKeuze.gekozen == null;
}
function pbWegSluiten() { document.getElementById('pbWegBlad').classList.remove('visible'); syncModalScrollLock(); }
async function pbWegBevestigen() {
  const k = pbWegKeuze;
  if (!k) return;
  const m = pbMijn.find(x => x.oproep.id === k.oproep);
  const gekozen = k.gekozen ? (m.reacties || []).find(r => r.musician_id === k.gekozen) : null;
  const { error } = await db.rpc('tt_oproep_sluiten', { p_id: k.oproep, p_reden: gekozen ? 'gevonden' : 'verwijderd', p_gekozen: gekozen ? gekozen.musician_id : null });
  if (error) { showToast(friendlyErrorMessage(error, 'de oproep verwijderen')); return; }
  pbWegSluiten();
  pbWegKeuze = null; pbMijnOpen = null;
  if (!gekozen) { showToast('Je oproep is verwijderd.'); pbMijnLaden(); pbTegelGetal(); return; }


  const tekst = m.oproep.soort === 'beschikbaar' ? PB_TT.gekozenBeschikbaar
    : (m.oproep.band_id ? PB_TT.gekozenBand : PB_TT.gekozen).replace('{naam}', gekozen.naam);


  pbMijn = pbMijn.filter(x => x.oproep.id !== k.oproep);
  pbMijnTekenen();
  pbTegelGetal();
  gesprekTekstKlaar(gekozen.musician_id, gekozen.naam, tekst);
}





let pbReacties = [];
let pbReactieOpen = null;
async function pbReactiesLaden() {
  const vak = document.getElementById('pbReactiesLijst');
  if (!currentUser || !hasOwnProfile) { vak.innerHTML = emptyStateHTML('Nog geen profiel', 'Met een profiel reageer je op een oproep.', 'Profiel aanmaken', "showView('register')", true); return; }
  if (!pbReacties.length) ladenTonen(vak);
  const wie = gebruikerId();
  const { data, error } = await db.rpc('tt_mijn_reacties');
  if (gebruikerId() !== wie) return;
  if (error) { logCaught('pbReactiesLaden', error); vak.innerHTML = foutStaatHTML(error, 'je reacties laden', 'pbReactiesLaden()'); return; }
  pbReacties = data || [];
  pbReactiesTekenen();
}


function pbWatTitel(o) {
  const wie = pbSpelers(o.instrumenten, o.elk_instrument, o.zang_vorm);
  if (o.soort === 'beschikbaar') return `Beschikbaar als ${wie}`;
  return wie === 'muzikanten' ? 'Zoekt muzikanten' : `Zoekt een ${wie}`;
}
function pbReactiesTekenen() {
  const vak = document.getElementById('pbReactiesLijst');
  if (!vak) return;
  if (!pbReacties.length) { vak.innerHTML = emptyStateHTML('Nog geen reacties', 'Tik op een oproep en kies Reageren.', 'Alle oproepen', "pbZetTab('alle')", true); return; }
  vak.innerHTML = pbReacties.map(r => {
    const o = r.oproep;
    const isOpen = o.status === 'open';
    const stand = !isOpen ? 'Gesloten' : r.status === 'uitgenodigd' ? 'Je bent uitgenodigd' : 'Reactie verstuurd';
    const open = pbReactieOpen === r.id;
    const d = new Date(r.created_at);
    const wanneer = `${dagLabel(d)} ${d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}`;
    const knoppen = isOpen ? [`<button type="button" class="btn btn-ghost" onclick="pbOproepBekijken('${jsAttr(o.id)}')">Oproep bekijken</button>`,
      r.status === 'uitgenodigd' ? `<button type="button" class="btn btn-ghost" onclick="openMessageComposer('${jsAttr(o.plaatser_id)}','${jsAttr(o.naam)}')">Naar het gesprek</button>` : '',
      `<button type="button" class="btn btn-ghost" onclick="pbIntrekken('${jsAttr(r.id)}')">Intrekken</button>`].filter(Boolean)

      : r.status === 'uitgenodigd' ? [`<button type="button" class="btn btn-ghost" onclick="openMessageComposer('${jsAttr(o.plaatser_id)}','${jsAttr(o.naam)}')">Naar het gesprek</button>`] : [];
    return `
      <div class="result-row pb-kaart-oproep${open ? ' open' : ''}">
        <div class="pb-klap" role="button" tabindex="0" aria-expanded="${open}" onclick="pbReactieKlap('${jsAttr(r.id)}')">
          <div class="result-row-top">
            <div class="result-row-main">
              <div class="result-row-name pb-eenregel"><span class="result-row-naam">${escHtml(o.naam)}</span><span class="pb-pijl">${PB_PIJL_OMLAAG}</span></div>
              <div class="result-row-meta pb-eenregel"><span class="pb-regel-kort">${escHtml(pbWatTitel(o))}</span><span class="pb-rechts">${escHtml(stand)}</span></div>
            </div>
          </div>
        </div>
        ${open ? `<div class="pb-open">
          ${r.boodschap ? `<div class="pb-ballon"><div class="message-bubble own">${escHtml(r.boodschap)}<span class="message-bubble-time">${escHtml(wanneer)}</span></div></div>` : ''}
          ${knoppen.length ? pbKnoppenRaster(knoppen) : ''}
        </div>` : ''}
      </div>`;
  }).join('');
  pbTitelsPassen(vak);
  pbRasterPassen(vak);
}
function pbReactieKlap(id) { pbReactieOpen = pbReactieOpen === id ? null : id; pbReactiesTekenen(); }


async function pbOproepBekijken(id) {
  const { data, error } = await db.rpc('tt_prikbord', { p_lat: null, p_lng: null, p_straal_km: 100, p_id: id });
  if (error) { logCaught('pbOproepBekijken', error); showToast(friendlyErrorMessage(error, 'de oproep openen')); return; }
  if (!data || !data.length) { showToast(PB_LINK_WEG); return; }
  pbLijst = pbLijst.filter(x => x.id !== data[0].id).concat(data[0]);
  pbOpenOproep(data[0].id);
}

function pbIntrekken(id) {
  showConfirm('De plaatser krijgt een bericht dat je niet meer meedoet.', async () => {
    const { error } = await db.rpc('tt_reactie_intrekken', { p_reactie: id });
    if (error) { showToast(friendlyErrorMessage(error, 'je reactie intrekken')); return; }
    showToast('Je reactie is ingetrokken.');
    pbReactieOpen = null;
    pbReactiesLaden();
  }, 'Intrekken', false, 'Annuleren', 'Reactie intrekken?');
}




async function pbOpenKaartje(id) {
  const { data, error } = await db.rpc('tt_prikbord', { p_lat: null, p_lng: null, p_straal_km: 100, p_id: id });
  if (error) { logCaught('pbOpenKaartje', error); return; }
  if (!data || !data.length) { showToast(PB_LINK_WEG); return; }
  pbOpenVanBuiten(data[0]);
}






const PB_TT = {
  oproep_bedankt: 'De oproep "{titel}" is afgesloten. Bedankt voor je interesse en succes met zoeken.',
  reactie_ingetrokken: '{naam} doet niet meer mee met je oproep "{titel}".',
  oproep_loopt_af: 'Je oproep "{titel}" loopt over 10 dagen af. Ben je nog op zoek? Verleng de oproep bij Mijn oproepen. Heb je iemand gevonden? Verwijder dan de oproep, dan krijgen de anderen die reageerden bericht.',
  nieuwe_reacties: '{aantal} nieuwe reacties op "{titel}".',
  nieuwe_reactie: '1 nieuwe reactie op "{titel}".',
  nieuwe_reacties_meer: 'Nieuwe reacties: {lijst}.',
  reacties_op: '{aantal} op "{titel}"',
  oproepen: 'Er zijn {aantal} nieuwe oproepen bij jou in de buurt.',
  oproep: 'Er is 1 nieuwe oproep bij jou in de buurt.',
  knopPrikbord: 'Naar het prikbord',

  knopMijn: 'Naar Mijn oproepen',
  knopReacties: 'Naar Mijn reacties',


  uitnodigen: 'Hoi {naam}, leuk dat je reageerde op mijn oproep. Zullen we binnenkort afspreken? Wat denk je van …?',
  uitnodigenBand: 'Hoi {naam}, leuk dat je reageerde op onze oproep. Zullen we binnenkort afspreken? Wat denk je van …?',
  bericht: 'Hoi {naam}, ik zag je oproep. Zullen we binnenkort afspreken? Wat denk je van …?',
  gekozen: 'Hoi {naam}, ik wil graag met je verder. Zullen we snel afspreken? Wat denk je van …?',
  gekozenBand: 'Hoi {naam}, we willen graag met je verder. Zullen we snel afspreken? Wat denk je van …?',


  gekozenBeschikbaar: 'Bedankt voor je bericht. We spreken binnenkort af!'
};
function pbTtNaam(id, band, info) {
  if (band && info && info.bands[band]) return info.bands[band].name;
  const m = info && info.muzikanten[id];
  return m ? displayNameOf(m) : 'De plaatser';
}

function pbTtTitel(x, info) {
  return pbTitel({ instrumenten: x.instrumenten, elk_instrument: x.elk, soort: x.oproep_soort || x.soort, zang_vorm: x.zang_vorm,
    naam: pbTtNaam(x.plaatser, x.band, info) });
}
function pbTtKernzin(inh, info) {
  if (inh.soort === 'oproepen') {
    const n = (inh.oproepen || []).length + (Number(inh.meer) || 0);
    return n === 1 ? PB_TT.oproep : PB_TT.oproepen.replace('{aantal}', n);
  }

  if (inh.soort === 'nieuwe_reacties') {
    const lijst = (inh.oproepen || []).map(x => ({ aantal: x.aantal, titel: pbTtTitel(x, info) }));
    if (!lijst.length) return '';
    if (lijst.length === 1) {
      const x = lijst[0];
      return (x.aantal === 1 ? PB_TT.nieuwe_reactie : PB_TT.nieuwe_reacties.replace('{aantal}', x.aantal)).replace('{titel}', x.titel);
    }
    const delen = lijst.map(x => PB_TT.reacties_op.replace('{aantal}', x.aantal).replace('{titel}', x.titel));
    return PB_TT.nieuwe_reacties_meer.replace('{lijst}', opsommingNL(delen));
  }
  const naam = inh.soort === 'reactie_ingetrokken' ? pbTtNaam(inh.wie, null, info) : '';
  return (PB_TT[inh.soort] || '').replace('{naam}', naam).replace('{titel}', pbTtTitel(inh, info));
}
function pbTtBerichtHTML(bericht, info) {
  const inh = bericht.inhoud || {};
  const kop = pbTtKernzin(inh, info);
  if (!kop) return '';
  const mijn = ['reactie_ingetrokken', 'oproep_loopt_af', 'nieuwe_reacties'].includes(inh.soort);
  const tab = mijn ? 'mijn' : inh.soort === 'oproep_bedankt' ? 'reacties' : 'alle';


  const ids = mijn ? (inh.soort === 'nieuwe_reacties' ? (inh.oproepen || []).map(x => x.oproep) : [inh.oproep]).filter(Boolean).join(',') : '';
  const knop = `<button type="button" class="tt-meer" onclick="openPrikbordVanuitBericht('${tab}'${ids ? `, '${jsAttr(ids)}'` : ''})">${escHtml({ mijn: PB_TT.knopMijn, reacties: PB_TT.knopReacties, alle: PB_TT.knopPrikbord }[tab])}</button>`;
  const tijd = new Date(bericht.created_at).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });


  const rijen = inh.soort === 'oproepen' ? (inh.oproepen || []).filter(x => x.soort && info.vindbaar.has(x.plaatser) && !blokkeerIkZelf(x.plaatser)).map(x => {
    const bi = x.band && info.bands[x.band], mi = info.muzikanten[x.plaatser];
    const o = { instrumenten: x.instrumenten, elk_instrument: x.elk, soort: x.soort, zang_vorm: x.zang_vorm, band_id: x.band || null,
      naam: bi ? bi.name : mi ? displayNameOf(mi) : '', plaatser_naam: mi ? displayNameOf(mi) : '', plaatser_instrument: x.plaatser_instrument,
      genres: x.genres || [], leeftijd: x.leeftijd, km: x.km };
    return `<button type="button" class="bb-rij bb-rij-knop" onclick="pbOpenKaartje('${jsAttr(x.id)}')">${bbFotoHTML(bi ? bi.avatar_url : mi && mi.avatar_url, false, !!bi)}<span class="bb-tekst"><span class="bb-naam pb-eenregel">${pbTitelHTML(o, 'pb-bb-titel')}</span><span class="bb-sub pb-eenregel">${pbRegelHTML(o)}</span></span></button>`;
  }).join('') : '';
  if (rijen) setTimeout(() => pbTitelsPassen(document.getElementById('messagesThreadList')), 0);
  return `<div class="message-bubble other tt-bericht"><div class="tt-bericht-kop">${escHtml(kop)}</div>${rijen}${knop}<div class="message-bubble-time">${escHtml(tijd)}</div></div>`;
}
function openPrikbordVanuitBericht(tab, oproepIds) {
  if (tab === 'mijn' && oproepIds) pbOpenNaLaden = String(oproepIds).split(',');
  showView('search', 'behoud');
  openZoekScherm('prikbord', { geenZoek: true, direct: true });
  pbMijLaden();
  pbZetTab(tab);
}



const PB_LINK_WEG = 'Deze oproep staat niet meer op het prikbord.';
async function pbOpenVanLink(id) {
  if (id === 'mijn' || id === 'reacties') { openPrikbordVanuitBericht(currentUser && hasOwnProfile ? id : 'alle'); return; }
  openPrikbordVanuitBericht('alle');
  if (!id) return;
  const { data, error } = await db.rpc('tt_prikbord', { p_lat: null, p_lng: null, p_straal_km: 100, p_id: id });
  if (error) { logCaught('pbOpenVanLink', error); return; }
  if (!data || !data.length) { showToast(PB_LINK_WEG); return; }
  pbLijst = pbLijst.filter(x => x.id !== data[0].id).concat(data[0]);
  pbOpenOproep(data[0].id);
}




let pbBewaard;
let pbBewaardVoor = null;
let pbVertrek = null;
let pbOnthoudBezig = false;
let pbOnthoudTimer = null;
function pbOnthoudVink(aan) { const v = document.getElementById('pbOnthoud'); if (v) v.checked = !!aan; }
async function pbOnthoudHerstellen() {
  if (!currentUser || !hasOwnProfile) { pbOnthoudVink(false); return; }
  const wie = gebruikerId();
  if (pbBewaardVoor === wie) { pbOnthoudVink(!!pbBewaard); return; }
  try {
    const mid = await getMyMusicianId();
    if (gebruikerId() !== wie) return;
    const { data, error } = await db.from('prikbord_zoek').select('*').eq('musician_id', mid).maybeSingle();
    if (gebruikerId() !== wie) return;
    if (error) throw error;
    pbBewaard = data || null;
    pbBewaardVoor = wie;
  } catch (e) {
    if (gebruikerId() !== wie) return;
    logCaught('pbOnthoudHerstellen', e);
    return;
  }
  pbOnthoudVink(!!pbBewaard);
  const z = pbBewaard;
  if (!z) return;
  pbFilters = { soort: z.soort || '', doel: z.doel || '', instrument: z.instrument || '' };

  if (z.plaats) document.getElementById('pbPlaats').value = z.plaats;
  setWheelFieldValues('pbStraal', [z.straal_km || PB_STRAAL_STANDAARD], false);
  pbFiltersBijwerken();
}
function pbHuidigeZoek() {
  const v = pbVertrek || {};
  return {
    soort: pbFilters.soort || null, doel: pbFilters.doel || null, instrument: pbFilters.instrument || null,
    volgorde: 'nieuwste',
    plaats: (v.tekst || '').trim().slice(0, 80) || null,
    origin_lat: v.eigen ? null : v.lat, origin_lng: v.eigen ? null : v.lng,
    straal_km: Number(document.getElementById('pbStraal').value) || PB_STRAAL_STANDAARD
  };
}
async function pbOnthoudKlik(vink) {
  if (!currentUser || !hasOwnProfile) {
    vink.checked = false;
    showToast('Maak een profiel aan, dan onthouden we je zoekopdracht.');
    return;
  }
  if (pbOnthoudBezig) { vink.checked = !vink.checked; return; }
  const aan = vink.checked;
  const wie = gebruikerId();
  pbOnthoudBezig = true;
  try {
    const mid = await getMyMusicianId();
    if (gebruikerId() !== wie) return;
    if (aan) {
      if (!pbVertrek || plaatsIsOnbekend(pbVertrek.tekst, pbVertrek)) {
        vink.checked = false;
        showToast('Vul een plaats in, dan onthouden we je zoekopdracht.');
        return;
      }
      const rij = Object.assign({ musician_id: mid, bijgewerkt: new Date().toISOString() }, pbHuidigeZoek());
      const { error } = await db.from('prikbord_zoek').upsert(rij, { onConflict: 'musician_id' });
      if (gebruikerId() !== wie) return;
      if (error) throw error;
      pbBewaard = rij;
    } else {
      const { error } = await db.from('prikbord_zoek').delete().eq('musician_id', mid);
      if (gebruikerId() !== wie) return;
      if (error) throw error;
      pbBewaard = null;
    }
    pbBewaardVoor = wie;
  } catch (e) {
    if (gebruikerId() !== wie) return;
    logCaught('pbOnthoudKlik', e);
    vink.checked = !aan;
    showToast(friendlyErrorMessage(e, aan ? 'je zoekopdracht onthouden' : 'je zoekopdracht vergeten'));
  } finally {
    pbOnthoudBezig = false;
  }
}

function pbOnthoudBijwerken() {
  clearTimeout(pbOnthoudTimer);
  const vink = document.getElementById('pbOnthoud');
  if (!vink || !vink.checked || !pbBewaard || !pbVertrek || plaatsIsOnbekend(pbVertrek.tekst, pbVertrek)) return;
  pbOnthoudTimer = setTimeout(async () => {
    if (!pbBewaard || pbOnthoudBezig) return;
    const wie = gebruikerId();
    const nu = pbHuidigeZoek();
    if (Object.keys(nu).every(k => (pbBewaard[k] ?? null) === nu[k])) return;
    try {
      const { error } = rijenGeraakt(await db.from('prikbord_zoek').update(Object.assign({ bijgewerkt: new Date().toISOString() }, nu))
        .eq('musician_id', pbBewaard.musician_id).select('musician_id'));
      if (gebruikerId() !== wie) return;
      if (error) throw error;
      pbBewaard = Object.assign({}, pbBewaard, nu);
    } catch (e) {
      if (gebruikerId() !== wie) return;
      logCaught('pbOnthoudBijwerken', e);
    }
  }, 800);
}


let pbOproepenAan = null;
function pbOproepenTonen(aan) {
  pbOproepenAan = aan;
  document.querySelectorAll('#oproepenControl .segmented-btn').forEach(b =>
    b.classList.toggle('selected', b.dataset.mode === (aan ? 'aan' : 'uit')));
}
async function pbOproepenZetten(aan) {
  const oud = pbOproepenAan;
  if (aan === oud) return;
  pbOproepenTonen(aan);
  try {
    const mid = await getMyMusicianId();
    const { error } = rijenGeraakt(await db.from('musicians').update({ oproepen_melden: aan }).eq('id', mid).select('id'));
    if (error) throw error;
  } catch (e) {
    logCaught('pbOproepenZetten', e);
    pbOproepenTonen(oud);
    showToast(friendlyErrorMessage(e, 'je keuze opslaan'));
  }
}





function pbAllesWissen() {
  pbVolgnr++;
  clearTimeout(pbPlaatsTimer); clearTimeout(pbOnthoudTimer);
  pbTab = 'alle'; pbLaag = null; pbLijst = []; pbOpen = null; pbMijn = [];
  pbFilters = { soort: '', doel: '', instrument: '' };
  pbForm = null; pbVanBand = null; pbVanBuiten = false;
  pbReacties = []; pbMijnOpen = null; pbKandidaatOpen = null; pbReactieOpen = null; pbWegKeuze = null;
  pbNieuwGetal = 0; pbNieuwsteOpenen = false; pbOpenNaLaden = null;
  Object.assign(PB_MIJ, { instrumenten: [], instrumentenNiveau: [], bands: [], leeftijd: null, naam: '', foto: '', plaats: '', voor: null });
  pbBoodschapVoor = null;
  document.getElementById('pbBoodschap').value = '';
  pbBewaard = undefined; pbBewaardVoor = null; pbVertrek = null; pbOproepenAan = null;
  ['pbResultaat', 'pbMijnLijst', 'pbReactiesLijst', 'pbOproepInhoud', 'pbFormInhoud', 'pbVoorbeeldInhoud', 'pbReagerenInhoud', 'voorbeeldBladInhoud', 'pbWegKeuzes']
    .forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = ''; });
  ['pbReagerenModal', 'voorbeeldBlad', 'pbWegBlad'].forEach(id => { const el = document.getElementById(id); if (el) el.classList.remove('visible'); });
  ['pbTegelGetal', 'pbMijnGetal'].forEach(id => { const el = document.getElementById(id); if (el) el.hidden = true; });
  const plaats = document.getElementById('pbPlaats');
  if (plaats) plaats.value = '';
  if (CHOICE_FIELDS.pbStraal) setWheelFieldValues('pbStraal', [PB_STRAAL_STANDAARD], false);
  ['pbSoort', 'pbDoel', 'pbInstrument'].forEach(id => { if (CHOICE_FIELDS[id]) refreshChoiceField(id); });
  const ft = document.getElementById('pbFiltersTekst');
  if (ft) ft.textContent = 'Filters';
  pbOnthoudVink(false);
  syncModalScrollLock();
}


async function pbTegelGetal() {
  const el = document.getElementById('pbTegelGetal');
  const el2 = document.getElementById('pbMijnGetal');
  if (!currentUser || !hasOwnProfile) { pbNieuwGetal = 0; [el, el2].forEach(e => e && (e.hidden = true)); return; }
  const { data, error } = await db.rpc('tt_nieuwe_reacties');
  if (error) { logCaught('pbTegelGetal', error); return; }
  pbNieuwGetal = data || 0;
  [el, el2].forEach(e => { if (e) { e.textContent = data || ''; e.hidden = !data; } });
}

pbReagerenVersturen = slotOm(pbReagerenVersturen, 'pbVersturenKnop');
pbPlaatsen = slotOm(pbPlaatsen, 'pbPlaatsenKnop');
pbVerlengen = slotOm(pbVerlengen);
pbUitnodigen = slotOm(pbUitnodigen);
pbNaarVoorbeeld = slotOm(pbNaarVoorbeeld, 'pbNaarVoorbeeldKnop');
pbWegBevestigen = slotOm(pbWegBevestigen, 'pbWegKnop');
pbDelen = slotOm(pbDelen);
