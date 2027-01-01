















const ONBOARDING_STORAGE_KEY = 'tt_onboarding_v1';


let aanmeldingGewist = false;

function saveOnboardingProgress() {


  if (aanmeldingGewist || (!state.onboarding && !state.ouderRoute)) return;
  try {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({
      userId: currentUser?.id || null,
      ouderRoute: !!state.ouderRoute,
      regEmail: state.regEmail || '',
      akkoord: !!document.getElementById('consentCheckbox')?.checked,


      stap: state.currentStep,
      fname: state.fname, birth_date: state.birth_date,
      username: state.username,
      city: state.city, zip: state.zip, citySource: state.citySource,
      instruments: state.instruments, instrumentLevels: state.instrumentLevels, genres: state.genres,
      songs: state.songs.map(({ _confirmDelete, ...s }) => s),

      tijd: Date.now()

    }));
  } catch (e) {



    console.error('Kon onboarding-voortgang niet bewaren:', e);
  }
}



function bewaarEersteStap() {
  if (currentUser || state.currentStep !== 0) return;
  const v = id => document.getElementById(id).value.trim();

  const naam = ouderToestemmingNodig(calcAge(v('birth_date'))) ? v('username') : '';
  Object.assign(state, { fname: v('fname'), birth_date: v('birth_date'), username: naam, zip: v('zip'), city: v('city'), regEmail: v('regEmail') });
  if (state.ouderRoute) { saveOnboardingProgress(); return; }
  const leeg = !['fname', 'birth_date', 'username', 'zip', 'city', 'regEmail'].some(k => state[k])
    && ![state.instruments, state.genres, state.songs].some(l => l.length);
  state.onboarding = !leeg;
  if (leeg) clearOnboardingProgress(); else saveOnboardingProgress();
}

function clearOnboardingProgress() {
  try { localStorage.removeItem(ONBOARDING_STORAGE_KEY); } catch (e) { }
}



function populateWizardFieldsFromState() {
  document.getElementById('fname').value = state.fname;
  document.getElementById('birth_date').value = state.birth_date;
  document.getElementById('zip').value = state.zip;
  document.getElementById('username').value = state.username || '';


  usernameCheckedValue = state.username || '';
  usernameAvailable = !!state.username;
  zetUitslag('usernameStatus', state.username ? 'Huidige naam' : '', true);
  const cityFieldPWF = document.getElementById('city');
  cityFieldPWF.value = state.city;
  if (state.citySource === 'manual') {
    cityFieldPWF.readOnly = false; cityFieldPWF.style.cursor = '';
    postcodeManualMode = true;
  } else {
    cityFieldPWF.readOnly = true; cityFieldPWF.style.cursor = 'not-allowed';
  }
  document.getElementById('postcodeStatus').textContent = '';
  renderInstrumentBadges('wizard');
  if (PICKERS.genre) renderPickerBadges(PICKERS.genre);

  renderSongs();
}






const AANMELDING_BEWAARDAGEN = 7;
function leesOpgeslagenVoortgang() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(ONBOARDING_STORAGE_KEY) || 'null'); }
  catch (e) { return null; }
  if (!saved || saved.ouderRoute) return saved;
  if (!saved.tijd) {
    saved.tijd = Date.now();
    try { localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(saved)); } catch (e) { }
    return saved;
  }
  if (Date.now() - saved.tijd > AANMELDING_BEWAARDAGEN * 24 * 3600 * 1000) {
    clearOnboardingProgress();
    return null;
  }
  return saved;
}





function leesRegistratieVoortgang() {
  const saved = leesOpgeslagenVoortgang();
  if (!saved || saved.mid) return null;
  if (saved.userId && (!currentUser || saved.userId !== currentUser.id)) return null;
  return saved;
}


function leesOuderVoortgang() {
  const saved = leesRegistratieVoortgang();
  return saved && saved.ouderRoute && !currentUser ? saved : null;
}


function aanmeldingAf() {
  return !muziekFouten().length && !nummersTekortFouten().length && !!document.getElementById('consentCheckbox')?.checked;
}









function hervatRegistratie() {
  if (state.onboarding || state.ouderRoute) return false;
  const saved = leesRegistratieVoortgang();
  if (!saved || (saved.ouderRoute && currentUser)) return false;

  state.ouderRoute = !!saved.ouderRoute;
  state.onboarding = !saved.ouderRoute;
  state.regEmail = saved.regEmail || '';
  vulStateUitVoortgang(saved);
  populateWizardFieldsFromState();
  const emailVeld = document.getElementById('regEmail');
  if (emailVeld && !currentUser) emailVeld.value = state.regEmail;
  const vinkje = document.getElementById('consentCheckbox');
  if (vinkje && saved.akkoord) { vinkje.checked = true; updateSubmitProfileState(); }
  if (!state.ouderRoute) {
    goTo(opgeslagenStap(saved));
    ouderLeeftijdsregel();
    if (state.username) scheduleUsernameCheck();
    if (/^[1-9][0-9]{3}$/.test(state.zip) && !state.city) onPostcodeInput(state.zip);
    return true;
  }

  const aanvraag = ouderAanvraagLezen();

  if (aanvraag && !aanvraag.kindEmail && state.regEmail) { aanvraag.kindEmail = state.regEmail; ouderAanvraagBewaren(aanvraag); }
  if (!aanvraag || !ouderAanvraagKlopt(aanvraag)) { goTo(opgeslagenStap(saved)); ouderLeeftijdsregel(); return true; }




  goTo(opgeslagenStap(saved));
  ouderLeeftijdsregel();



  if (!aanmeldingAf() || !state.currentStep || !ouderToestemmingNodig(calcAge(state.birth_date))) return true;
  if (aanvraag.stand === 'goedgekeurd') ouderWachtwoordTonen();
  else ouderWachtTonen();
  return true;
}





function opgeslagenStap(saved) {
  const stap = Number.isInteger(saved.stap) ? saved.stap : (saved.step || 0);
  return Math.min(stap, 2);
}



function vulStateUitVoortgang(saved) {
  state.fname = saved.fname || '';
  state.username = saved.username || '';
  state.birth_date = saved.birth_date || '';
  state.city = saved.city || '';
  state.zip = saved.zip || '';
  state.citySource = saved.citySource || 'cache';
  state.instruments = saved.instruments || [];
  state.instrumentLevels = saved.instrumentLevels || {};
  state.genres = saved.genres || [];
  state.songs = saved.songs || [];
  postcodeResolved = !!state.zip;
}







async function editMyProfile() {
  const mid = await getMyMusicianId();
  if (!mid) { geenProfielMelding('Je hebt nog geen profiel om te bewerken.'); return; }
  showView('profieltegels');
}



function renderCompletenessMeter(m) {



  const checks = [
    !!m.avatar_url,
    (m.bio || '').length > 20,
    (m.musician_instruments||[]).length > 0,
    (m.musician_genres||[]).length > 0,
    (m.musician_songs||[]).length >= 3,
    (m.musician_media||[]).length > 0,
  ];
  const pct = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  return voortgangsBalkHTML(pct, 'completenessMeter');
}



function voortgangsBalkHTML(pct, id) {
  return `
    <div${id ? ` id="${id}"` : ''} class="completeness-wrap">
      <div class="completeness-label">Profielvolledigheid</div>
      <div class="completeness-rij" role="progressbar" aria-label="Profielvolledigheid" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
        ${pct > 0 ? `<div class="completeness-fill" style="flex:${pct};"></div>` : ''}
        <span class="completeness-pct">${pct}%</span>
        ${pct < 100 ? `<div class="completeness-rest" style="flex:${100 - pct};"></div>` : ''}
      </div>
    </div>`;
}


async function loadMyProfile(opties) {
  if (!currentUser) return;
  const wie = gebruikerId();
  renderEmailBevestigBanner();


  const uitnodigingen = document.getElementById('bandInvitesBanner');
  if (uitnodigingen && uitnodigingen.dataset.mid !== String(myMusicianId)) { uitnodigingen.innerHTML = ''; delete uitnodigingen.dataset.mid; }
  const afMelding = document.getElementById('profielAfBanner');
  if (afMelding && afMelding.dataset.uid !== wie) afMelding.innerHTML = '';
  const el = document.getElementById('myProfileContent');

  if (!(opties && opties.behoud && el.dataset.klaar === wie)) {
    delete el.dataset.klaar;
    ladenTonen(el);
  }












  const bijvragen = (id) => Promise.all([
    db.rpc('tt_musicians_ages', { ids: [id] }), profielBandsOphalen(id)]);
  const voorafId = myMusicianId;
  const vooraf = voorafId ? bijvragen(voorafId) : null;
  const { data: m, error } = await db.from('musicians')
    .select(`id, weergavenaam, username, city, bio,
             avatar_url, stand,
             musician_instruments(instrument, niveau), musician_genres(genre),
             musician_songs(song_title, song_artist, mastery_level),
             musician_media(media_type, url, platform, in_banner, created_at, uitsnede)`)
    .eq('user_id', wie)
    .single();
  if (gebruikerId() !== wie) return;


  if (error && error.code !== 'PGRST116') {
    logCaught('loadMyProfile', error);
    el.innerHTML = foutStaatHTML(error, 'je profiel laden', 'loadMyProfile()');
    return;
  }
  if (error || !m) {



    el.innerHTML = emptyStateHTML(
      'Nog geen profiel',
      'Maak je muzikantprofiel aan om gevonden te worden.',
      'Profiel aanmaken',
      "showView('register')"
    );
    return;
  }


  tegelRegelsZetten(m.id, m);
  const [{ data: myAges }, mijnBands] = await (voorafId === m.id ? vooraf : bijvragen(m.id));
  if (gebruikerId() !== wie) return;
  m.age = (myAges && myAges[0]) ? myAges[0].age : undefined;
  m.bands = mijnBands;




  el.innerHTML = buildMusicianDetailHTML(m, true) + renderCompletenessMeter(m);
  el.dataset.klaar = wie;


  hoesStarten(el);
  mediaTitelsBijwerken(el);


  fitProfileName(el);
  loadBandInvites(m.id);
  naAanmeldenTonen(m);


  myStand = m.stand || 'actief';
  toonStatus();
}







let myStand = 'actief';


function toonStatus() {
  const st = STANDEN.find(x => x.waarde === myStand) || STANDEN[0];
  const label = document.querySelector('#statusTegel .wheel-field-label');
  if (label) label.textContent = st.label;
}


async function zetStatus(stand) {
  if (!myMusicianId || stand === myStand) return;
  try {
    const { error } = rijenGeraakt(await db.from('musicians')
      .update({ stand })
      .eq('id', myMusicianId).select('id'));
    if (error) throw error;
    myStand = stand;
    toonStatus();
    showToast('Wijzigingen opgeslagen.');
  } catch (e) {
    logCaught('zetStatus', e);
    showToast(friendlyErrorMessage(e, 'je status opslaan'));
    toonStatus();
  }
}




async function laadInstellingen() {
  const blok = document.getElementById('instellingenProfielBlok');
  if (!blok) return;
  const wie = gebruikerId();
  const mid = await getMyMusicianId();
  blok.style.display = mid ? '' : 'none';

  const regel = document.getElementById('accountVerwijderRegel');
  if (regel) regel.innerHTML = '&nbsp;';
  if (!mid) return;
  try {


    const [{ data, error }, eigen] = await Promise.all([
      db.from('musicians').select('stand, weergavenaam, username').eq('id', mid).single(),
      db.rpc('tt_mijn_gegevens')]);
    if (gebruikerId() !== wie) return;
    if (error) throw error;
    if (STANDEN.some(x => x.waarde === data.stand)) myStand = data.stand;

    if (eigen.error) logCaught('laadInstellingen', eigen.error);
    else instellingenDigest = { mid, waarde: eigen.data?.email_digest_frequency || 'weekly' };


    if (regel) regel.textContent = `Permanent verwijderen van ${displayNameOf(data)}`;
    instellingenNaam = { mid, naam: displayNameOf(data) };
  } catch (e) {
    logCaught('laadInstellingen', e);
  }
  toonStatus();
}







function updateSubmitProfileState() {
  const box = document.getElementById('consentCheckbox');
  const btn = document.getElementById('submitProfileBtn');
  if (!box || !btn) return;
  btn.disabled = !box.checked;



  saveOnboardingProgress();
}





async function persistEditedProfile(mid) {
  if (!mid) return;
  const { error: uErr } = rijenGeraakt(await db.from('musicians').update({
    fname:            state.fname,
    username:         state.username || undefined,
    birth_date:       toISODate(state.birth_date),
    city:             state.city,
    zip:              state.zip || null,
    city_source:      state.citySource || 'cache',
    profile_complete: true,
  }).eq('id', mid).select('id'));
  if (uErr) throw uErr;





  const { error: kErr } = await db.rpc('tt_save_musician_koppelingen', {
    p_musician_id: mid,
    p_instruments: state.instruments.map(instrument => ({ instrument, niveau: state.instrumentLevels[instrument] || null })),
    p_genres:      state.genres.map(genre => ({ genre })),
    p_songs:       state.songs.map(s => ({ song_title: s.title, song_artist: s.artist, mastery_level: s.level })),
  });
  if (kErr) throw kErr;

  state.savedId = mid;
}











function bevestigVerwachteUitkomst(e) {
  return /al in gebruik|Nog even wachten/i.test((e && e.message) || '');
}

async function bevestigApi(actie, gegevens) {
  const { data, error } = await db.functions.invoke('email-bevestigen', {
    body: Object.assign({ actie }, gegevens || {})
  });

  if (error) {
    const detail = await extractFnErrorDetail(error);
    throw detail === error.message ? error : eigenFout(detail);
  }
  if (data && data.error) throw eigenFout(data.error);
  return data || {};
}



async function profielWachtOpBevestiging(mid) {
  const { data, error } = await db.from('musicians')
    .select('wacht_op_bevestiging').eq('id', mid).maybeSingle();
  if (error) { logCaught('profielWachtOpBevestiging', error); return false; }
  return !!data?.wacht_op_bevestiging;
}





const MAIL_MISLUKT_KEY = 'tt_mail_mislukt';
let mailMisluktVan = null;
function bevestigMailMislukt() {
  try { return mailMisluktVan === gebruikerId() || localStorage.getItem(MAIL_MISLUKT_KEY) === gebruikerId(); }
  catch (e) { return mailMisluktVan === gebruikerId(); }
}
function zetMailMislukt(ja) {
  mailMisluktVan = ja ? gebruikerId() : null;
  try { if (ja) localStorage.setItem(MAIL_MISLUKT_KEY, gebruikerId()); else localStorage.removeItem(MAIL_MISLUKT_KEY); } catch (e) { }
}

async function bevestigingStarten() {


  pendingMessageRecipient = null;
  zetMailMislukt(false);
  try { await bevestigApi('start'); }
  catch (e) {
    logCaught('bevestigingStarten', e);
    zetMailMislukt(true);
  }
  showView('myprofile');

  const tot = Date.now() + 4000;
  while (Date.now() < tot && !document.getElementById('fotoVraagModal').classList.contains('visible')) await new Promise(r => setTimeout(r, 50));
  hideSaving();
}


async function renderEmailBevestigBanner() {
  const el = document.getElementById('emailBevestigBanner');
  if (!el || !currentUser) return;
  const wie = gebruikerId();


  if (el.dataset.bevestigd === '1') return;
  const { data, error } = await db.from('musicians')
    .select('wacht_op_bevestiging').eq('user_id', wie).maybeSingle();
  if (gebruikerId() !== wie) return;



  if (error) {
    logCaught('renderEmailBevestigBanner', error);
    if (el.dataset.uid !== wie) { el.innerHTML = ''; bevestigPeilStoppen(); }
    return;
  }
  el.dataset.uid = wie;
  if (!data?.wacht_op_bevestiging) { el.innerHTML = ''; bevestigPeilStoppen(); return; }



  let dicht = false;
  try { dicht = sessionStorage.getItem('tt-bevestig-melding-dicht') === '1'; } catch (e) { }
  if (dicht) { el.innerHTML = ''; bevestigPeilStoppen(); return; }
  bevestigPeilStarten();
  el.innerHTML = `
    <div class="melding melding-met-sluit">
      <button type="button" class="modal-close" onclick="bevestigMeldingSluiten()" aria-label="Sluiten"><svg viewBox="-0.75 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
      <p class="melding-kop">Nog één stap: bevestig je e‑mailadres</p>
      <p class="melding-tekst">${bevestigMailMislukt() ? 'De mail kon niet worden verstuurd naar' : 'We hebben een mail gestuurd naar'} <strong id="bevestigEmailadres">${escHtml(currentUser.email || '')}</strong>. ${bevestigMailMislukt() ? 'Tik op Mail opnieuw sturen, en dan' : 'Tik'} op de knop in die mail. Daarna staat je profiel online en kun je berichten sturen.</p>
      <div id="bevestigKnoppen">
        <div class="knoppen-stapel">
          <button class="btn btn-ghost" id="bevestigOpnieuwBtn" onclick="bevestigMailOpnieuw()">Mail opnieuw sturen</button>
        </div>
        <p class="stille-link-regel"><button type="button" class="stille-link" onclick="bevestigEmailadresTonen(true)">E-mailadres klopt niet? Pas het aan</button></p>
      </div>
      <div id="bevestigEmailadresVak" style="display:none;">
        <div class="field">
          <label for="bevestigNieuwEmailadres">Je juiste e-mailadres</label>
          <input type="email" id="bevestigNieuwEmailadres" placeholder="jouw@email.nl" autocomplete="email" inputmode="email" enterkeyhint="send" onkeydown="submitOnEnter(event, bevestigEmailadresOpslaan)">
        </div>
        <div class="btn-row" style="margin-top:12px;">
          <button class="btn btn-ghost" onclick="bevestigEmailadresTonen(false)">Annuleren</button>
          <button class="btn btn-primary" id="bevestigEmailadresBtn" onclick="bevestigEmailadresOpslaan()">Mail sturen</button>
        </div>
      </div>
    </div>`;
}








let bevestigPeilTimer = null;

function bevestigPeilStarten() {
  if (bevestigPeilTimer) return;
  bevestigPeilTimer = setInterval(bevestigPeilen, 5000);
}

function bevestigPeilStoppen() {
  if (bevestigPeilTimer) { clearInterval(bevestigPeilTimer); bevestigPeilTimer = null; }
}

async function bevestigPeilen() {
  const el = document.getElementById('emailBevestigBanner');
  if (!el || !currentUser || !el.querySelector('#bevestigKnoppen')) { bevestigPeilStoppen(); return; }
  if (document.visibilityState !== 'visible' || el.offsetParent === null) return;
  const wie = gebruikerId();
  const { data, error } = await db.from('musicians')
    .select('wacht_op_bevestiging').eq('user_id', wie).maybeSingle();
  if (gebruikerId() !== wie) return;
  if (error) { logCaught('bevestigPeilen', error); return; }
  if (!data || data.wacht_op_bevestiging) return;
  bevestigPeilStoppen();

  if (document.getElementById('fotoVraagModal').classList.contains('visible')) {
    el.innerHTML = '';
    showToast('Je e-mailadres is bevestigd. Je profiel staat online.', 6000);
    loadMyProfile({ behoud: true });
    return;
  }
  el.dataset.bevestigd = '1';
  el.innerHTML = `
    <div class="melding" role="status">
      <p class="melding-kop">Je e‑mailadres is bevestigd</p>
      <p class="melding-tekst">Je profiel staat online. Muzikanten kunnen je nu vinden en je kunt berichten sturen.</p>
    </div>`;
  setTimeout(() => { delete el.dataset.bevestigd; el.innerHTML = ''; }, 6000);
  loadMyProfile({ behoud: true });
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') bevestigPeilen();
});

function bevestigMeldingSluiten() {
  try { sessionStorage.setItem('tt-bevestig-melding-dicht', '1'); } catch (e) { }
  const el = document.getElementById('emailBevestigBanner');
  if (el) el.innerHTML = '';
}

function bevestigEmailadresTonen(aan) {
  const vak = document.getElementById('bevestigEmailadresVak');
  const knoppen = document.getElementById('bevestigKnoppen');
  if (!vak || !knoppen) return;
  vak.style.display = aan ? '' : 'none';
  knoppen.style.display = aan ? 'none' : '';
  const veld = document.getElementById('bevestigNieuwEmailadres');
  clearFieldErrors(vak);
  if (veld) veld.value = '';
}



function bevestigUitkomstTonen(uit) {
  if (uit.bevestigd) {
    showToast('Je e-mailadres is al bevestigd. Je profiel staat online.');
    loadMyProfile();
    return;
  }
  if (uit.email && currentUser) currentUser.email = uit.email;
  if (bevestigMailMislukt()) { zetMailMislukt(false); renderEmailBevestigBanner(); }
  showToast(`Mail gestuurd naar ${uit.email || 'je e-mailadres'}.`);
}

async function bevestigMailOpnieuw() {
  const knop = document.getElementById('bevestigOpnieuwBtn');
  if (knop) knop.disabled = true;
  try { bevestigUitkomstTonen(await bevestigApi('start')); }
  catch (e) { if (!bevestigVerwachteUitkomst(e)) logCaught('bevestigMailOpnieuw', e); showToast(friendlyErrorMessage(e, 'de bevestigingsmail versturen')); }
  finally { if (knop) knop.disabled = false; }
}

async function bevestigEmailadresOpslaan() {
  const vak = document.getElementById('bevestigEmailadresVak');
  const veld = document.getElementById('bevestigNieuwEmailadres');
  const knop = document.getElementById('bevestigEmailadresBtn');
  if (!vak || !veld) return;
  clearFieldErrors(vak);
  const email = veld.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setFieldError(veld, 'Vul een geldig e-mailadres in'); return; }
  if (knop) knop.disabled = true;
  try {
    const uit = await bevestigApi('e-mailadres', { email });


    const { data: ververst } = await db.auth.refreshSession();
    if (ververst?.session?.user) { currentUser = ververst.session.user; verversEmailWeergave(currentUser.email || ''); }
    bevestigUitkomstTonen(uit);
    if (!uit.bevestigd) await renderEmailBevestigBanner();
  } catch (e) {
    if (!bevestigVerwachteUitkomst(e)) logCaught('bevestigEmailadresOpslaan', e);

    if (/al in gebruik/i.test(e.message || '')) setFieldError(veld, TEKST_EMAIL_BEZET);
    else if (/e-mailadres/i.test(e.message || '')) setFieldError(veld, e.message.replace(/\.$/, ''));
    else showToast(friendlyErrorMessage(e, 'je e-mailadres opslaan'));
  } finally { if (knop) knop.disabled = false; }
}






async function bevestigPaginaOpenen(code) {
  showView('toestemming');
  toestemmingMeldingTonen('E-mailadres bevestigen', ['Even geduld...']);
  let uit;
  try { uit = await bevestigApi('bevestig', { code }); }
  catch (e) {
    logCaught('bevestigPaginaOpenen', e);
    toestemmingMeldingTonen('E-mailadres bevestigen lukte niet', [
      'We konden je e-mailadres nu niet bevestigen. Tik over een paar minuten opnieuw op de knop in de mail.']);
    return;
  }
  const gelukt = uit.stand === 'bevestigd' || uit.stand === 'al';
  if (gelukt && currentUser && uit.musician_id && uit.musician_id === await getMyMusicianId()) {
    showView('myprofile', 'redirect');
    showToast(uit.stand === 'bevestigd'
      ? 'Je e-mailadres is bevestigd. Je profiel staat online.'
      : 'Je e-mailadres was al bevestigd.');
    return;
  }
  const knop = currentUser
    ? { tekst: 'Naar Mijn profiel', actie: 'naarHoogsteScherm()' }
    : { tekst: 'Inloggen', actie: "showView('auth')" };
  if (uit.stand === 'bevestigd') {
    toestemmingMeldingTonen('Je e-mailadres is bevestigd',
      ['Je profiel staat online. Muzikanten kunnen je nu vinden.'], knop);
  } else if (uit.stand === 'al') {
    toestemmingMeldingTonen('Je e-mailadres is al bevestigd', ['Je profiel staat online.'], knop);
  } else if (uit.stand === 'oud') {
    toestemmingMeldingTonen('Deze link werkt niet meer',
      ['Je hebt je e-mailadres daarna nog aangepast. Gebruik de knop in de nieuwste mail.']);
  } else {
    toestemmingMeldingTonen('Deze link werkt niet',
      ['Heb je meer mails van ons gekregen? Gebruik dan de knop in de nieuwste.']);
  }
}





function stapInBeeld(stap) {
  if (document.querySelectorAll('.panel')[stap].classList.contains('active')) return;
  ouderPaneelSluiten();
  goTo(stap);
}

async function submitProfile() {
  const muziek = muziekFouten();
  if (muziek.length) { stapInBeeld(1); showFieldErrors(muziek); return; }


  if (!document.getElementById('consentCheckbox')?.checked) {
    stapInBeeld(2);
    showToast('Vink eerst aan dat je akkoord gaat met de voorwaarden.');
    return;
  }


  const tekort = nummersTekortFouten();
  if (tekort.length) { stapInBeeld(2); showFieldErrors(tekort); return; }







  if (state.ouderRoute && !state.regPassword) {
    const aanvraag = ouderAanvraagLezen();
    if (!aanvraag || !ouderAanvraagKlopt(aanvraag)) { ouderStapTonen(); return; }
    if (aanvraag.stand === 'goedgekeurd') ouderWachtwoordTonen();
    else ouderWachtTonen();
    return;
  }




  if (!currentUser && !state.ouderRoute && !state.regPassword) {
    terugNaarVeld('regPassword', 'Vul je wachtwoord opnieuw in');
    return;
  }

  showSaving();
  myOwnCity = null;
  onboardingInFlight = true;

  try {
    let userId = currentUser?.id || null;
    let bestondAl = false;
    if (!userId) {
      userId = await accountAanmaken();
      bestondAl = accountBestondAl;
      if (!userId) return;
    }





    const { data: bestaand, error: bestaatFout } = await db.from('musicians').select('id').eq('user_id', userId).single();
    if (bestaatFout && bestaatFout.code !== 'PGRST116') throw bestaatFout;
    let mid = bestaand?.id || null;




    if (mid && bestondAl) {
      const { data: af, error: afFout } = await db.from('musician_instruments').select('instrument').eq('musician_id', mid).limit(1);
      if (afFout) throw afFout;
      if (af && af.length) {
        myMusicianId = mid;
        state.savedId = mid;
        hasOwnProfile = true;
        clearOnboardingProgress();
        state.onboarding = false;
        state.ouderRoute = false;
        hideSaving();
        showView('myprofile');
        showToast('Je had al een profiel met dit e-mailadres. Je bent nu ingelogd.', 6000);
        return;
      }
    }
    if (!mid) {
      const { data: musician, error: mErr } = await db
        .from('musicians')
        .insert({
          fname:            state.fname,
          username:         state.username || null,
          birth_date:       toISODate(state.birth_date),
          city:             state.city,
          zip:              state.zip || null,
          profile_color:    DEFAULT_PROFILE_COLOR,
          city_source:      state.citySource || 'cache',
          user_id:          userId,
          profile_complete: true,
        })
        .select('id')
        .single();
      if (mErr) throw mErr;
      mid = musician.id;
    }
    myMusicianId = mid;


    await persistEditedProfile(mid);

    clearOnboardingProgress();
    state.onboarding = false;
    state.ouderRoute = false;
    fotoVraagKlaarzetten(userId);

    if (await profielWachtOpBevestiging(mid)) { await bevestigingStarten(); return; }
    showSaveSuccess();

  } catch (err) {
    logCaught('submitProfile', err);
    showSaveError(err, 'je profiel aanmaken');
  } finally {
    onboardingInFlight = false;
  }
}




let accountBestondAl = false;

async function accountAanmaken() {
  const { data: authData, error: authErr } = await db.auth.signUp({
    email:    state.regEmail,
    password: state.regPassword,
    options:  { data: { fname: state.fname } }
  });


  if (authErr && isZwakWachtwoordFout(authErr)) { terugNaarVeld('regPassword', TEKST_ZWAK_WACHTWOORD); return null; }



  const alAccount = accountBestondAl = !!authErr && /already registered|already exists/i.test(authErr.message || '');
  if (authErr && !alAccount) throw authErr;




  const { data: signInData, error: signInErr } = await db.auth.signInWithPassword({
    email: state.regEmail, password: state.regPassword
  });
  if (signInErr) {


    if (alAccount && !state.ouderRoute && isVerkeerdWachtwoordFout(signInErr)) {
      terugNaarVeld('regEmail', TEKST_ACCOUNT_BESTAAT);
      return null;
    }
    throw signInErr;
  }
  const authUser = signInData.user || authData?.user || null;
  if (!authUser?.id) throw eigenFout('Je account is aangemaakt, maar inloggen lukte niet. Ga naar Inloggen en log in met je e-mailadres en wachtwoord.');
  currentUser = authUser;




  const regPwVeld = document.getElementById('regPassword');
  if (regPwVeld) regPwVeld.value = '';


  saveOnboardingProgress();
  return authUser.id;
}




let naarLaatsteStap = false;

function terugNaarVeld(id, tekst) {
  document.getElementById('saveOverlay').classList.remove('visible');
  if (state.ouderRoute) { setFieldError(document.getElementById('ouderWachtwoordVeld'), tekst); return; }
  naarLaatsteStap = true;
  goTo(0);
  showFieldErrors([[id, tekst]]);
}








const DEFAULT_PROFILE_COLOR = '#FFB81C';




function legeWizardState() {
  return {
    currentStep: 0,
    fname: '', birth_date: '', city: '', zip: '',
    username: '',
    citySource: 'cache',
    regEmail: '', regPassword: '',
    instruments: [],
    instrumentLevels: {},
    genres: [],
    songs: [],
    ouderRoute: false,
    onboarding: false
  };
}
let state = legeWizardState();






function wizardLeegmaken() {
  state = legeWizardState();
  naarLaatsteStap = false;
  postcodeResolved = false;
  const view = document.getElementById('view-register');
  if (!view) return;
  view.querySelectorAll('input, textarea').forEach(el => {
    if (el.type === 'checkbox' || el.type === 'radio') el.checked = false;
    else if (!['button', 'submit', 'hidden'].includes(el.type)) el.value = '';
  });
  clearFieldErrors(view);
  populateWizardFieldsFromState();
  updateSubmitProfileState();
  goTo(0);
}



function init() {





  initInstrumentPicker({
    id: 'wizard',
    fieldId: 'instrumentPickerField', badgeRowId: 'instrumentBadgeRow',
    getInstruments: () => state.instruments, getLevels: () => state.instrumentLevels,
    onChange: saveOnboardingProgress,
    toevoegen: 'Instrument',
  });
  initPicker({
    id: 'genre',
    fieldId: 'genrePickerField', badgeRowId: 'genreBadgeRow',
    options: GENRES, getList: () => state.genres,
    placeholder: 'Kies een genre',
    onChange: saveOnboardingProgress,
    toevoegen: 'Genre',
  });

  syncViewToggles();


  ['input', 'change'].forEach(e => document.getElementById('step0').addEventListener(e, bewaarEersteStap));



  try {
    const lastEmail = localStorage.getItem('tt_lastLoginEmail');
    const loginEmailField = document.getElementById('loginEmail');
    if (lastEmail && loginEmailField && !loginEmailField.value) loginEmailField.value = lastEmail;
  } catch (e) { }
}






async function emailBezet(email) {
  if (currentUser) return false;
  try {
    const { data, error } = await Promise.race([db.rpc('tt_email_bezet', { p_email: email }),
      new Promise(klaar => setTimeout(() => klaar({ data: false }), 4000))]);
    if (error) throw error;
    return data === true;
  } catch (e) { logCaught('emailBezet', e); return false; }
}


function muziekFouten() {
  const fouten = [];
  if (!state.instruments.length) fouten.push(['instrumentPickerField', 'Kies minimaal één instrument']);
  if (!state.genres.length) fouten.push(['genrePickerField', 'Kies minimaal één genre']);
  return fouten;
}



function stap1Getypt(ookPlaats) {
  return ['fname', 'birth_date', 'username', 'zip', 'regEmail', 'regPassword'].concat(ookPlaats ? 'city' : [])
    .map(id => document.getElementById(id).value).concat(state.currentStep).join('\n');
}

async function nextStep(from) {
  if (from === 0) {
    state.fname      = document.getElementById('fname').value.trim();
    state.birth_date = document.getElementById('birth_date').value.trim();

    const leeftijd = calcAge(state.birth_date);
    const metGebruikersnaam = ouderToestemmingNodig(leeftijd);
    state.username   = metGebruikersnaam ? document.getElementById('username').value.trim() : '';

    if (!currentUser) {
      state.regEmail    = document.getElementById('regEmail').value.trim();


      if (metGebruikersnaam) document.getElementById('regPassword').value = '';
      state.regPassword = document.getElementById('regPassword').value;
    }





    clearFieldErrors('view-register');
    const fouten = [];

    if (!state.fname) {
      fouten.push(['fname', 'Vul je voornaam in']);
    } else if (!naamPastInProfielkop(state.fname)) {



      fouten.push(['fname', 'Deze naam is te lang om op je profiel te tonen. Maak hem korter']);
    } else {
      for (const fout of naamBeheerFouten(state.fname, '', 'fname')) fouten.push(fout);
    }


    const datumFout = geboortedatumFout(state.birth_date);
    if (datumFout) fouten.push(['birth_date', datumFout]);

    const getypt = stap1Getypt();
    const plaatsFout = await zelfGetyptePlaatsFout('zip', 'city', 'acCityManualList');
    if (stap1Getypt() !== getypt) return;
    const metPlaats = stap1Getypt(true);
    if (plaatsFout) {
      fouten.push(plaatsFout);
    } else if (!/^[1-9][0-9]{3}$/.test(state.zip) || !postcodeResolved || !state.city) {
      fouten.push(['zip', 'Vul een geldige postcode in. Je woonplaats wordt dan automatisch ingevuld']);
    }



    if (!metGebruikersnaam) {

    } else if (!state.username) {
      fouten.push(['username', 'Kies een gebruikersnaam']);
    } else if (!usernameFormatValid(state.username)) {
      fouten.push(['username', 'Alleen letters, cijfers en underscore, 3-20 tekens']);
    } else if (gebruikersnaamIsVoornaam(state.username, 'username')) {
      fouten.push(['username', TEKST_NAAM_IS_VOORNAAM]);
    }

    if (!currentUser) {





      if (!state.regEmail) {
        fouten.push(['regEmail', 'Vul je e-mailadres in']);
      } else if (!emailFormaatGeldig(state.regEmail)) {
        fouten.push(['regEmail', 'Vul een geldig e-mailadres in, bijvoorbeeld jouw@email.nl']);
      }



      if (!metGebruikersnaam) {
        if (!state.regPassword) {
          fouten.push(['regPassword', 'Kies een wachtwoord']);
        } else if (state.regPassword.length < 8) {
          fouten.push(['regPassword', 'Kies een wachtwoord van minimaal 8 tekens']);
        }
      }
    }

    if (showFieldErrors(fouten)) return;




    const available = (!metGebruikersnaam || (usernameCheckedValue === state.username && usernameAvailable))
      ? true
      : await binnenTijd(checkUsernameAvailability());
    if (available === null || stap1Getypt(true) !== metPlaats) return;
    if (!available) {




      if (usernameCheckFailed || available === undefined) {

        showToast('De gebruikersnaam kon niet gecontroleerd worden. Probeer het over een paar seconden opnieuw.');
      } else {
        showFieldErrors([['username', 'Deze gebruikersnaam is al bezet. Kies een andere']]);
      }
      return;
    }






    if (metGebruikersnaam) {
      state.ouderRoute = true;
      state.onboarding = false;
      saveOnboardingProgress();


      const lopend = ouderAanvraagLezen();
      if (lopend && lopend.stand !== 'geweigerd' && lopend.stand !== 'verlopen' && ouderAanvraagKlopt(lopend)) { goTo(1); return; }
      ouderStapTonen();
      return;
    }
    const bezet = await emailBezet(state.regEmail);
    if (stap1Getypt(true) !== metPlaats) return;
    if (bezet) { showFieldErrors([['regEmail', TEKST_ACCOUNT_BESTAAT]]); return; }
    state.ouderRoute = false;


    state.onboarding = true;
    if (naarLaatsteStap && state.instruments.length && state.genres.length) { naarLaatsteStap = false; goTo(2); return; }
  }
  if (from === 1) {








    if (showFieldErrors(muziekFouten())) return;
  }
  goTo(from + 1);
}





async function prevStep(from) {
  goTo(from - 1);
}










function aanmeldingIngevuld() {
  const velden = ['fname', 'birth_date', 'username', 'zip', 'regEmail']
    .some(id => (document.getElementById(id)?.value || '').trim());
  return velden || !!leesOpgeslagenVoortgang()
    || [state.instruments, state.genres, state.songs].some(l => l && l.length);
}




async function prevStepFromStart() {
  if (!aanmeldingIngevuld()) { popNavStap('landing'); return; }
  showConfirm('Wat je invulde, wordt van dit toestel gewist.', () => {
    aanmeldingGewist = true;
    clearOnboardingProgress();
    if (typeof ouderAanvraagWissen === 'function') ouderAanvraagWissen();
    showView('landing', 'redirect');


    window.location.reload();
  }, 'Stoppen', false, 'Annuleren', 'Stoppen met aanmelden?');
}

function goTo(step) {
  document.querySelectorAll('.panel').forEach((p,i) => {
    p.classList.toggle('active', i === step);
  });

  const dots = document.querySelectorAll('.step-dot');
  dots.forEach((d,i) => {
    d.classList.remove('active','done');
    if (i === step) d.classList.add('active');
    else if (i < step) d.classList.add('done');
  });







  document.getElementById('stepLabel').textContent = `Stap ${step + 1} van ${dots.length}`;

  state.currentStep = step;
  saveOnboardingProgress();
  window.scrollTo({top:0, behavior:'smooth'});



}


















const AVATAR_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const AVATAR_TYPE_LABEL = 'JPG, PNG of WEBP';
const MEDIA_MIME_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/quicktime'];
const MEDIA_TYPE_LABEL = 'JPG, PNG, GIF, WEBP, MP4 of MOV';


function fileTypeProblem(file, allowedTypes, typeLabel) {
  const type = (file.type || '').toLowerCase();
  if (allowedTypes.includes(type)) return null;


  if (type === 'image/heic' || type === 'image/heif') {

    return /Android/i.test(navigator.userAgent)
      ? 'Dit fotoformaat (HEIC) werkt niet. Kies een andere foto, of zet in de instellingen van je camera "HEIF" uit en maak de foto opnieuw.'
      : 'Dit fotoformaat (HEIC) werkt niet. Kies een andere foto, of sla deze eerst op als JPG.';
  }
  return `Dit bestandsformaat werkt niet. Gebruik ${typeLabel}.`;
}






const FOTO_MAX_PX = 1600;
const FOTO_DREMPEL_BYTES = 1024 * 1024;
const FOTO_MAX_ORIGINEEL = 30 * 1024 * 1024;

async function fotoVerkleinen(file) {
  const type = (file.type || '').toLowerCase();
  if (!/^image\/(jpeg|png|webp)$/.test(type) || file.size <= FOTO_DREMPEL_BYTES) return file;
  let url = null;
  try {
    url = URL.createObjectURL(file);
    const img = await new Promise((ok, fout) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fout(new Error('foto niet te lezen'));
      i.src = url;
    });
    const schaal = Math.min(1, FOTO_MAX_PX / Math.max(img.naturalWidth, img.naturalHeight));
    const breed = Math.max(1, Math.round(img.naturalWidth * schaal));
    const hoog = Math.max(1, Math.round(img.naturalHeight * schaal));
    const canvas = document.createElement('canvas');
    canvas.width = breed; canvas.height = hoog;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, breed, hoog);
    ctx.drawImage(img, 0, 0, breed, hoog);
    const blob = await new Promise(ok => canvas.toBlob(ok, 'image/jpeg', 0.85));
    if (!blob || blob.size >= file.size) return file;
    const naam = (file.name || 'foto').replace(/\.[^.]*$/, '') + '.jpg';
    return new File([blob], naam, { type: 'image/jpeg' });
  } catch (e) {
    return file;
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}


const VIDEO_TE_GROOT_MS = 8000;



function bestandTeGrootMelding(file, maxBytes) {
  const type = (file.type || '').toLowerCase();
  const naam = file.name ? `"${file.name}" ` : '';
  const mb = Math.round(file.size / 1024 / 1024);
  if (/^image\/(jpeg|png|webp)$/.test(type)) {
    return file.size > FOTO_MAX_ORIGINEEL
      ? `${naam}is ${mb} MB. Kies een foto van maximaal 30 MB.` : null;
  }
  if (file.size <= maxBytes) return null;
  const maxMb = Math.round(maxBytes / 1024 / 1024);


  if (type.startsWith('video/')) return `Deze video is helaas te groot. Kies er een tot ${maxMb}\u00a0MB, of voeg hem toe als link.`;
  return `${naam}is ${mb} MB. Maximaal ${maxMb} MB. Gebruik een JPG of PNG, die verkleint de app zelf.`;
}









let fotoUploadsBezig = 0;
const wazigBijUpload = new Map();
async function uploadToStorage(bucket, userId, file, maxBytes, maxLabel, allowedTypes, typeLabel) {
  fotoUploadsBezig++;
  try {
    const uit = await uploadToStorageZonderKlein(bucket, userId, file, maxBytes, maxLabel, allowedTypes, typeLabel);
    if (/^image\/(jpeg|png|webp)$/.test((uit.file.type || '').toLowerCase())) {
      try {
        const klein = await fotootjeMaken(uit.file);
        const { error } = await db.storage.from(bucket).upload(fotoKleinPad(uit.path), klein,
          { cacheControl: '3600', upsert: false, contentType: 'image/jpeg' });
        if (error) throw error;
      } catch (e) {
        logCaught('fotootjeUploaden', e);
      }
      try {
        const w = await wazigMaken(uit.file);
        if (w) wazigBijUpload.set(uit.url, w);
      } catch (e) {
        logCaught('wazigMaken', e);
      }
    }
    return uit;
  } finally {
    fotoUploadsBezig--;
  }
}

async function uploadToStorageZonderKlein(bucket, userId, file, maxBytes, maxLabel, allowedTypes, typeLabel) {
  if (allowedTypes) {
    const problem = fileTypeProblem(file, allowedTypes, typeLabel);
    if (problem) throw eigenFout(problem);
  }
  file = await fotoVerkleinen(file);
  if (file.size > maxBytes) throw eigenFout(`Het bestand is te groot. Maximaal ${maxLabel}. Een JPG of PNG verkleint de app zelf.`);
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
  const path = `${userId}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error: upErr } = await db.storage.from(bucket).upload(path, file, { cacheControl: '3600', upsert: false });
  if (upErr) throw upErr;
  const { data } = db.storage.from(bucket).getPublicUrl(path);
  return { url: data.publicUrl, path, file };
}



async function fotootjeMaken(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, fout) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fout(new Error('foto niet te lezen'));
      i.src = url;
    });
    const zijde = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = FOTO_KLEIN_PX;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, FOTO_KLEIN_PX, FOTO_KLEIN_PX);
    ctx.drawImage(img, (img.naturalWidth - zijde) / 2, (img.naturalHeight - zijde) / 2, zijde, zijde,
      0, 0, FOTO_KLEIN_PX, FOTO_KLEIN_PX);
    const blob = await new Promise(ok => canvas.toBlob(ok, 'image/jpeg', 0.8));
    if (!blob) throw new Error('fotootje niet gemaakt');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}






async function wazigMaken(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, fout) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fout(new Error('foto niet te lezen'));
      i.src = url;
    });
    const W = img.naturalWidth, H = img.naturalHeight;
    const b = Math.min(W, H * 4 / 3), h = b * 3 / 4;
    const canvas = document.createElement('canvas');
    canvas.width = 16; canvas.height = 12;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 16, 12);
    ctx.drawImage(img, (W - b) / 2, (H - h) / 2, b, h, 0, 0, 16, 12);
    return wazigBron(canvas.toDataURL('image/jpeg', 0.7));
  } finally {
    URL.revokeObjectURL(url);
  }
}

function wazigVoor(url) {
  return wazigBijUpload.get(url) || null;
}




function wazigVeld(url) {
  const w = url ? wazigVoor(url) : null;
  return w ? { avatar_wazig: w } : {};
}

function uploadAvatarFile(file, userId) {
  return uploadToStorage('avatars', userId, file, 5 * 1024 * 1024, '5 MB', AVATAR_MIME_TYPES, AVATAR_TYPE_LABEL);
}







async function opslagOpruimen(bucket, map, urls) {
  if (!map || fotoUploadsBezig) return;
  try {
    const pad = `/storage/v1/object/public/${bucket}/`;
    const houden = [];
    (urls || []).forEach(u => {
      const delen = String(u || '').split(pad);
      if (delen.length !== 2) return;
      const p = decodeURIComponent(delen[1]);
      houden.push(p, fotoKleinPad(p));
    });
    const { data, error } = await db.storage.from(bucket).list(map, { limit: 1000 });
    if (error) throw error;
    const weg = (data || []).filter(f => f.id).map(f => `${map}/${f.name}`).filter(p => !houden.includes(p));
    if (!weg.length) return;
    const { error: wErr } = await db.storage.from(bucket).remove(weg);
    if (wErr) throw wErr;
  } catch (e) {
    logCaught('opslagOpruimen', e);
  }
}

function uploadMediaFile(file, userId) {
  return uploadToStorage('media', userId, file, 50 * 1024 * 1024, '50 MB', MEDIA_MIME_TYPES, MEDIA_TYPE_LABEL);
}







const FOTO_VRAAG_KEY = 'tt_foto_vraag';

function fotoVraagKlaarzetten(userId) {
  try { localStorage.setItem(FOTO_VRAAG_KEY, userId); } catch (e) { }
}




const AF_KEER_KEY = 'tt_af_keer';
const AF_KEER_MAX = 3;
let afMeldingVan = null;
let afMeldingAan = false;
let afLijstVan = null;

function afKeerLezen(wie) {
  try {
    const b = JSON.parse(localStorage.getItem(AF_KEER_KEY) || 'null');
    return b && b.wie === wie ? b.n : 0;
  } catch (e) { return AF_KEER_MAX; }
}

function afKeerZetten(wie, n) {
  try { localStorage.setItem(AF_KEER_KEY, JSON.stringify({ wie, n })); } catch (e) { }
}


async function naAanmeldenTonen(m) {
  const wie = gebruikerId();
  if (!wie) return;
  let nieuw = false;
  try { nieuw = localStorage.getItem(FOTO_VRAAG_KEY) === wie; } catch (e) { }
  const melding = afMeldingVan === wie ? afMeldingAan : afKeerLezen(wie) < AF_KEER_MAX;
  const lijst = nieuw || afLijstVan === wie;
  if (!lijst && !melding) { document.getElementById('profielAfBanner').innerHTML = ''; return; }
  const [{ data, error }, naam] = await Promise.all([
    db.from('musicians').select('wacht_op_bevestiging').eq('id', m.id).maybeSingle(), db.rpc('tt_mijn_naam')]);
  if (error || naam.error) { logCaught('naAanmeldenTonen', error || naam.error); return; }
  if (gebruikerId() !== wie) return;


  if (!data || (data.wacht_op_bevestiging && !lijst)) return;
  const eigen = (Array.isArray(naam.data) ? naam.data[0] : naam.data) || {};
  if (lijst) {
    if (huidigeView !== 'myprofile') return;
    try { localStorage.removeItem(FOTO_VRAAG_KEY); } catch (e) { }
    afMeldingVan = wie; afMeldingAan = false;
    fotoVraagTonen(m, eigen, data.wacht_op_bevestiging);
    return;
  }
  const rijen = profielAfRijen(m, eigen);
  if (afMeldingVan !== wie) {
    afMeldingVan = wie; afMeldingAan = rijen.length > 0;
    if (afMeldingAan) afKeerZetten(wie, afKeerLezen(wie) + 1);
  }
  profielAfTonen(rijen, wie);
}






function profielAfRijen(m, naam) {
  const volwassen = m.age >= 16;
  const media = m.musician_media || [];
  return [
    { tegel: 'mediahoek', wat: media.length ? [!m.avatar_url && 'profielfoto'] : ["foto's", "video's", 'banner'] },
    { tegel: 'wieBenJe', wat: [volwassen && !(naam.lname || '').trim() && 'achternaam',
      volwassen && !m.username && 'gebruikersnaam',
      !(m.bio || '').trim() && 'bio'] },
    { tegel: 'jeSetlist', wat: [(m.musician_songs || []).length <= 3 && 'meer nummers toevoegen'] },
  ].map(r => ({ tegel: r.tegel, wat: r.wat.filter(Boolean) })).filter(r => r.wat.length);
}

const AF_PIJL = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';

function afRijenHTML(rijen) {
  return rijen.map(r => {
    const tekst = opsommingNL(r.wat);
    return `<button type="button" class="af-rij" onclick="profielAfOpenen('${r.tegel}')"><span>${tekst.charAt(0).toUpperCase() + tekst.slice(1)}</span>${AF_PIJL}</button>`;
  }).join('');
}

function profielAfTonen(rijen, wie) {
  const el = document.getElementById('profielAfBanner');
  if (!el) return;
  el.dataset.uid = wie;
  if (!afMeldingAan || !rijen.length) { el.innerHTML = ''; return; }
  el.innerHTML = `
    <div class="melding melding-met-sluit">
      <button type="button" class="modal-close" onclick="profielAfSluiten()" aria-label="Sluiten"><svg viewBox="-0.75 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
      <p class="melding-kop">Maak je profiel af</p>
      <p class="melding-tekst">Met een compleet profiel val je meer op.</p>
      ${afRijenHTML(rijen)}
    </div>`;
}

function profielAfSluiten() {
  afMeldingAan = false;
  afKeerZetten(gebruikerId(), AF_KEER_MAX);
  document.getElementById('profielAfBanner').innerHTML = '';
}

function profielAfOpenen(tegel) {
  showView('profieltegels');
  openTegelScreen(tegel);
}





function afPunten(m, naam) {
  return [
    !(m.musician_media || []).length && { tekst: "Foto's en video's", tegel: 'mediahoek' },
    m.age >= 16 && !(naam.lname || '').trim() && { tekst: 'Achternaam', tegel: 'wieBenJe', veld: 'wbjLname' },
    !(m.bio || '').trim() && { tekst: 'Korte bio', tegel: 'wieBenJe', veld: 'wbjBio' },
    (m.musician_songs || []).length <= 3 && { tekst: 'Meer nummers', tegel: 'jeSetlist' },
  ].filter(Boolean);
}

function fotoVraagTonen(m, naam, wacht) {
  const punten = afPunten(m, naam);
  if (m.avatar_url && !punten.length) { fotoVraagSluiten(); return; }
  afLijstVan = gebruikerId();
  document.getElementById('fotoVraagRijen').innerHTML = punten.map(p =>
    `<button type="button" class="af-rij" data-punt="${p.veld || p.tegel}" onclick="afPuntOpenen('${p.tegel}', '${p.veld || ''}')"><span>${p.tekst}</span><span class="af-doe">Toevoegen<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="12"/><path d="M12 7v10M7 12h10"/></svg></span></button>`).join('');
  document.getElementById('fotoVraagKop').textContent = `${(naam.fname || '').trim() || displayNameOf(m)}, je bent er bijna`;
  const mail = document.getElementById('fotoVraagMail');


  mail.hidden = !wacht || bevestigMailMislukt();

  const vak = document.getElementById('fotoVraagHoes');
  document.getElementById('fotoVraagModal').classList.add('visible');
  vak.innerHTML = profielHoesHTML({ naam: displayNameOf(m), foto: safeUrl(m.avatar_url), media: [], knoppen: '',
    regels: `<div class="profile-meta">${escHtml([m.age ? m.age + ' jaar' : '', m.city].filter(Boolean).join(' · '))}</div>`,
    fotoToevoegen: "document.getElementById('fotoVraagInvoer').click()", fotoKnop: 'Profielfoto kiezen' });
  hoesStarten(vak);
  fitProfileName(vak);
}

let afTegel = null;
let afOpgeslagen = null;

function afPuntOpenen(tegel, veld) {
  document.getElementById('fotoVraagModal').classList.remove('visible');
  showView('profieltegels');
  openTegelScreen(tegel, () => { if (veld) afVeldInBeeld(veld); });
  afTegel = tegel;
}

function afVeldInBeeld(id) {
  const veld = document.getElementById(id);
  veld.closest('.field').scrollIntoView({ block: 'center' });
  veld.focus({ preventScroll: true });
}



function afTerugNaarLijst(tegel) {
  if (afTegel !== tegel || !afLijstVan || afLijstVan !== gebruikerId()) return false;
  afTegel = null;
  popNavStap('myprofile');
  if (afOpgeslagen && afOpgeslagen.tegel === tegel) {

    const gedaan = { wbjLname: document.getElementById('wbjLname').value.trim(), wbjBio: document.getElementById('wbjBio').value.trim(),
      jeSetlist: jstSongs.length > 3, mediahoek: afOpgeslagen.media > 0 };
    const van = tegel === 'wieBenJe' ? ['wbjLname', 'wbjBio'] : [tegel];
    document.querySelectorAll('#fotoVraagRijen .af-rij').forEach(r => { if (van.includes(r.dataset.punt) && gedaan[r.dataset.punt]) r.remove(); });
  }
  document.getElementById('fotoVraagModal').classList.add('visible');
  return true;
}

function fotoVraagSluiten() {
  afLijstVan = null;
  document.getElementById('fotoVraagModal').classList.remove('visible');
}

async function fotoVraagKies(file) {
  const uit = await profielfotoKiezen(file);
  if (!uit) return;
  const wie = gebruikerId();
  showSaving('Foto opslaan...', 'Een ogenblik geduld.');
  try {
    const foto = await fotoMetBronUploaden(uit, wie);
    if (gebruikerId() !== wie) return;
    const { error } = rijenGeraakt(await db.from('musicians')
      .update({ avatar_url: foto.url, ...wazigVeld(foto.url), avatar_bron: foto.bron, avatar_kader: foto.kader })
      .eq('id', myMusicianId).select('id'));
    if (error) throw error;
    fotoVraagSluiten();
    showToast('Je foto staat op je profiel.');
    loadMyProfile({ behoud: true });
  } catch (e) {
    logCaught('fotoVraagKies', e);
    showToast(friendlyErrorMessage(e, 'je foto opslaan'));
  } finally {
    hideSaving();
  }
}



async function profielfotoKiezen(file) {
  if (!file) return null;


  const melding = fileTypeProblem(file, AVATAR_MIME_TYPES, AVATAR_TYPE_LABEL) || bestandTeGrootMelding(file, 5 * 1024 * 1024);
  if (melding) { showToast(melding); return null; }
  const uit = await kiesUitsnede(file, 'rond');
  return uit ? { file: uit, kader: uit.kader, bron: file } : null;
}




submitProfile = slotOm(submitProfile, 'submitProfileBtn');
nextStep = slotOm(nextStep);
