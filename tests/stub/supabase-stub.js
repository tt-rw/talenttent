/* The Talent Tent — Supabase-stub voor de vaste testset (TT-231, laag 1).
   Vervangt de Supabase-bibliotheek van het CDN tijdens een test. Wordt door
   Playwright voor de echte bibliotheek in de plaats gezet; index.html is
   hiervoor niet gewijzigd.

   Dit bestand hoort NOOIT door index.html geladen te worden in productie.
   Het staat in tests/ zodat het versiebeheer heeft en elke sessie meekomt.

   Besturing vanuit een test, via window.TT_STUB:
     TT_STUB.data          vaste testdata per tabel
     TT_STUB.calls         elke aanroep, op volgorde
     TT_STUB.errors        { 'tabel.kolom': {code,message} } dwingt een fout af
     TT_STUB.rpcErrors     { 'functienaam': {code,message} }
     TT_STUB.session       null of een sessie-object (ingelogd)
*/
(function () {
  'use strict';

  const TT_STUB = {
    calls: [],
    errors: {},
    rpcErrors: {},
    session: null,
    data: {
      musicians: [
        { id: 'm1', user_id: 'u1', username: 'ronnie', first_name: 'Ronald', lname: 'Wever',
          city: 'Den Haag', postcode: '2497', bio: 'Test', avatar_url: null,
          city_source: 'pdok', profile_complete: true, rehearsal_frequency: null, musical_ambition: null },
        { id: 'm2', user_id: 'u2', username: 'dylan', first_name: 'Dylan', lname: 'de Vries',
          city: 'Delft', postcode: '2611', bio: '', avatar_url: null,
          city_source: 'pdok', profile_complete: true, rehearsal_frequency: null, musical_ambition: null },
        { id: 'm3', user_id: 'u3', username: 'sanne', first_name: 'Sanne', lname: 'Bakker',
          city: 'Rijswijk', postcode: '2282', bio: '', avatar_url: null,
          city_source: 'manual', profile_complete: true, rehearsal_frequency: null, musical_ambition: null }
      ],
      bands: [
        { id: 'b1', name: 'Van Delft', city: 'Delft', postcode: '2611', status: 'Zoekend naar leden',
          niveau: 3, description: '', photo_url: null, city_source: 'pdok' },
        { id: 'b2', name: 'Silver Earring', city: 'Hoorn', postcode: '1621', status: 'Compleet',
          niveau: 4, description: '', photo_url: null, city_source: 'pdok' }
      ],
      band_members: [
        { band_id: 'b1', musician_id: 'm1', role: 'Oprichter', status: 'bevestigd',
          founder_offer: null, founder_offer_at: null },
        { band_id: 'b1', musician_id: 'm2', role: 'Lid', status: 'bevestigd',
          founder_offer: null, founder_offer_at: null },
        { band_id: 'b2', musician_id: 'm3', role: 'Oprichter', status: 'bevestigd',
          founder_offer: null, founder_offer_at: null }
      ],
      musician_instruments: [
        { musician_id: 'm1', instrument: 'Drums', niveau: 3 },
        { musician_id: 'm2', instrument: 'Gitaar', niveau: 2 },
        { musician_id: 'm3', instrument: 'Zang', niveau: 4 }
      ],
      musician_genres: [
        { musician_id: 'm1', genre: 'Rock' },
        { musician_id: 'm2', genre: 'Rock' },
        { musician_id: 'm3', genre: 'Pop' }
      ],
      musician_songs: [], musician_media: [], musician_wanted: [],
      band_wanted: [{ band_id: 'b1', instrument: 'Bas' }],
      messages: [], postcode_cache: [], media: [], app_error_log: [],
      // TT-06 (18-09-2026): melden en blokkeren.
      musician_blocks: [], musician_reports: [],
      // TT-295 (26-09-2026): de bewaarde zoekopdracht, één rij per muzikant.
      musician_saved_search: [],
      // TT-435: gesprekken die een muzikant bij zichzelf verwijderde.
      gesprek_verborgen: [],
      // TT-451: berichten van Talent Tent, één rij per digestrun per muzikant.
      talent_tent_berichten: []
    },
    rpcResults: {
      tt_search_musicians: [], tt_search_musicians_anon: [],
      tt_search_musicians_by_songlist_anon: [], tt_search_bands_for_musician: [],
      tt_search_bands_anon: [], tt_get_musicians_public: [], tt_get_bands_public: [],
      tt_musician_distances: [], tt_musicians_ages: [], tt_get_my_birth_date: null,
      tt_resolve_search_origin: null, tt_check_username_available: true,
      tt_accept_founder_offer: null,
      tt_expire_old_founder_offers: null,
      // TT-555: meldde ik dit doel de laatste 30 dagen al? Standaard nee.
      tt_al_gemeld: false,
      // TT-385 fase 5: de bands van een muzikant (blok Bands op het profiel).
      tt_musician_band_ids: [],
      // TT-420: de gekozen naam van een lijst muzikanten. Geeft alleen een rij
      // voor een muzikant met een weergavenaam in de testdata; voor de rest
      // blijft de app bij de gebruikersnaam, zoals bij een mislukte vraag.
      tt_weergavenamen(p) { return TT_STUB.weergavenamen(p); },
      // TT-454: de eigen voor- en achternaam, zoals de databasefunctie tt_mijn_naam().
      tt_mijn_naam() { return TT_STUB.mijnNaam(); },
      // TT-785: wat alleen van jezelf is, en de postcode van je eigen band. De tabellen weigeren die kolommen (dichteKolom()).
      tt_mijn_gegevens() { return TT_STUB.mijnGegevens(); },
      tt_band_postcode(p) {
        const ik = (typeof myMusicianId !== 'undefined' && myMusicianId) || 'm1';
        const b = (TT_STUB.data.bands || []).find(x => x.id === p.p_band && x.founder_id === ik);
        return (b && b.zip) || null;
      },
      // TT-730: de links van een band; leeg ('') als de kijker ze niet mag zien.
      tt_band_links(p) { return TT_STUB.bandLinks(p); },
      // TT-797: zonder wie mij blokkeert, wie ik blokkeer en onafgemaakte profielen.
      tt_nog_te_vinden(p) { return TT_STUB.nogTeVinden(p); },
      // TT-394: de korte link. Zoals de database: elke soort en id krijgt de eerste keer een code, daarna
      // dezelfde; openen geeft soort en id, een onbekende code geen rij.
      tt_deellink(p) { return TT_STUB.deelCode(p.p_soort, p.p_id); },
      tt_deellink_open(p) { const d = TT_STUB.deelCodes[p.p_code]; return d ? [d] : []; },
      // TT-543 onderdeel 6, blok 4: de stand van één muzikant (Actief, Tijdelijk
      // niet beschikbaar, Inactief). Leest musicians.stand uit de testdata; een
      // ontbrekende waarde telt als actief, een onbekend id geeft null.
      tt_profiel_stand(p) {
        const r = (TT_STUB.data.musicians || []).find(x => x.id === p.mid);
        return r ? (r.stand || 'actief') : null;
      },
      // Laatst actief (25-09-2026): standaard iedereen in groep 0, in de
      // volgorde van de vraag. Een blok dat groepen wil toetsen, zet hier
      // zelf een functie neer en herstelt hem daarna.
      tt_markeer_actief: null,
      // TT-677: de app meldt soort toestel en stand van het seintje; geen antwoord.
      tt_toestel_melden: null,
      // TT-435: een gesprek verbergen. Zet het moment vast en leest de
      // ongelezen berichten van de ander als gelezen, zoals de database.
      tt_gesprek_verbergen(p) {
        const ik = (typeof myMusicianId !== 'undefined' && myMusicianId) || 'm1';
        const nu = new Date().toISOString();
        const t = TT_STUB.data.gesprek_verborgen = (TT_STUB.data.gesprek_verborgen || []).filter(r => !(r.musician_id === ik && r.ander_id === p.ander));
        t.push({ musician_id: ik, ander_id: p.ander, verborgen_op: nu });
        (TT_STUB.data.messages || []).forEach(m => { if (m.recipient_id === ik && m.sender_id === p.ander && !m.read_at) m.read_at = nu; });
        return null;
      },
      // TT-621: de lijst met gesprekken, één rij per gesprekspartner, zoals de
      // database: zonder wie ik blokkeer, bij een verwijderd gesprek alleen de
      // berichten van daarna, het laatste bericht op 51 tekens.
      // TT-774: de stand van een gesprek zoals de database (tt_berichtstand_bewaken), over de berichten;
      // bands telt de stub niet mee. Een test zet TT_STUB.gesprekKent = ['m1:m2'] voor "kennen elkaar". Wie reageerde
      // op een open oproep van de ander, mag 1 herinnering sturen (TT_STUB.data.oproepen en oproep_reacties).
      tt_gesprek_stand(p) {
        const B = TT_STUB.data.messages || [], ik = typeof myMusicianId !== 'undefined' && myMusicianId || 'm1', u24 = Date.now() - 24 * 3600000;
        const t = m => new Date(m.created_at).getTime(), van = (a, b) => B.filter(m => m.sender_id === a && m.recipient_id === b).map(t);
        const stand = (a, b, oproep) => {
          const heen = van(a, b), terug = van(b, a), s = { stuurde: heen.length > 0, wacht: false, vrij: null };
          s.kent = terug.length > 0 || (TT_STUB.gesprekKent || []).some(k => k === a + ':' + b || k === b + ':' + a);
          const o = oproep && (TT_STUB.data.oproepen || []).find(x => x.id === oproep);
          if (o && o.plaatser_id === b && o.soort === 'beschikbaar' && !B.some(m => m.sender_id === a && m.recipient_id === b && m.oproep_id === oproep)) return s;
          if (s.kent) s.wacht = heen.filter(x => x > Math.max(u24, ...terug)).length >= 10;
          else if (s.stuurde) {
            const open = (TT_STUB.data.oproepen || []).filter(x => x.plaatser_id === b && (x.status || 'open') === 'open');
            s.wacht = !open.some(x => {
              if (x.soort === 'beschikbaar') {
                const over = B.filter(m => m.sender_id === a && m.recipient_id === b && m.oproep_id === x.id).map(t);
                return over.length > 0 && heen.filter(y => y >= Math.min(...over)).length === 1;
              }
              return x.soort === 'gezocht' && (TT_STUB.data.oproep_reacties || []).some(r => r.oproep_id === x.id && r.musician_id === a &&
                r.status !== 'ingetrokken' && Math.max(...heen) < t(r)) && heen.filter(y => y >= new Date(x.geplaatst_op).getTime()).length < 2;
            });
          }
          else {
            const eerste = [...new Set(B.filter(m => m.sender_id === a).map(m => m.recipient_id))]
              .map(r => ({ r, op: Math.min(...van(a, r)) })).filter(x => x.op > u24 && !van(x.r, a).some(y => y < x.op)).map(x => x.op).sort((x, y) => y - x);
            if (eerste.length >= 20) s.vrij = new Date(eerste[19] + 24 * 3600000).toISOString();
          }
          return s;
        };
        const i = stand(ik, p.p_ander, p.p_oproep), z = stand(p.p_ander, ik);
        return { eerste: !i.kent && !i.stuurde, wacht: i.wacht, vrij: i.vrij, ander_wacht: z.stuurde && !z.kent };
      },
      tt_inbox() {
        const ik = (typeof myMusicianId !== 'undefined' && myMusicianId) || 'm1';
        const blok = new Set((TT_STUB.data.musician_blocks || []).filter(b => b.blocker_id === ik).map(b => b.blocked_id));
        const verb = {};
        (TT_STUB.data.gesprek_verborgen || []).filter(r => r.musician_id === ik).forEach(r => { verb[r.ander_id] = r.verborgen_op; });
        const rijen = new Map();
        (TT_STUB.data.messages || []).filter(m => m.sender_id === ik || m.recipient_id === ik)
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).forEach(m => {
            const ander = m.sender_id === ik ? m.recipient_id : m.sender_id;
            if (blok.has(ander) || (verb[ander] && new Date(m.created_at) <= new Date(verb[ander]))) return;
            if (!rijen.has(ander)) rijen.set(ander, { ander_id: ander, laatste_tekst: String(m.body || '').slice(0, 51),
              laatste_van_mij: m.sender_id === ik, laatste_op: m.created_at, ongelezen: 0 });
            if (m.recipient_id === ik && !m.read_at) rijen.get(ander).ongelezen++;
          });
        return Array.from(rijen.values());
      },
      // TT-645 en TT-619 (ronde 2): de drie nieuwe databasefuncties lezen, net als
      // in de database, de oude functies. Zo blijven blokken kloppen die het
      // antwoord van tt_search_musicians_anon, tt_get_musicians_public,
      // tt_musician_band_ids of tt_get_bands_public zelf zetten (ook een fout).
      tt_zoek_op_naam(p) { return TT_STUB.zoekOpNaam(p); },
      tt_get_musicians_lijst(p) { return TT_STUB.muzikantenLijst(p); },
      tt_profiel_bands(p) { return TT_STUB.profielBands(p); },
      // TT-720: de foto (en media) van een ander zoals de database beslist; zie beeld().
      tt_beeld(p) { return TT_STUB.beeld(p); },
      tt_actief_stand(p) { return (p.ids || []).map((id, i) => ({ id, groep: 0, rang: i + 1 })); },
      tt_band_actief_stand(p) { return (p.ids || []).map((id, i) => ({ id, groep: 0, rang: i + 1 })); },
      // TT-281: de drie opslagfuncties bootsen de transactie na. Een fout via
      // rpcErrors komt eerder in rpc() terug, dus dan verandert er niets —
      // precies zoals de echte database alles terugdraait.
      tt_save_musician_koppelingen(p) {
        const tabellen = { p_instruments: 'musician_instruments', p_genres: 'musician_genres',
                           p_songs: 'musician_songs', p_media: 'musician_media' };
        for (const sleutel of Object.keys(tabellen)) {
          if (p[sleutel] == null) continue;
          const t = tabellen[sleutel];
          TT_STUB.data[t] = (TT_STUB.data[t] || []).filter(r => r.musician_id !== p.p_musician_id)
            .concat(p[sleutel].map(r => Object.assign({ musician_id: p.p_musician_id }, r)));
        }
        return null;
      },
      tt_save_band_wanted(p) {
        TT_STUB.data.band_wanted = (TT_STUB.data.band_wanted || []).filter(r => r.band_id !== p.p_band_id)
          .concat((p.p_instruments || []).map(instrument => ({ band_id: p.p_band_id, instrument })));
        return null;
      },
      tt_delete_own_profile(p) {
        const mid = p.p_musician_id;
        for (const t of ['musician_instruments', 'musician_genres', 'musician_songs', 'musician_media', 'band_members']) {
          TT_STUB.data[t] = (TT_STUB.data[t] || []).filter(r => r.musician_id !== mid);
        }
        TT_STUB.data.musicians = (TT_STUB.data.musicians || []).filter(r => r.id !== mid);
        return null;
      },
      // TT-312: band opheffen in één transactie — "Gezocht", leden en band.
      tt_dissolve_band(p) {
        const b = p.p_band_id;
        TT_STUB.data.band_wanted  = (TT_STUB.data.band_wanted  || []).filter(r => r.band_id !== b);
        TT_STUB.data.band_members = (TT_STUB.data.band_members || []).filter(r => r.band_id !== b);
        TT_STUB.data.bands        = (TT_STUB.data.bands        || []).filter(r => r.id !== b);
        return null;
      }
    },
    // TT-299: de twee nieuwe knoppen van updateUser horen ook leeg bij een
    // reset, anders lekt een ingesteld antwoord door naar het volgende blok.
    updateUserResult: null,
    updateUserError: null,
    // TT-420: het antwoord van tt_weergavenamen, ook los te gebruiken door een
    // test die rpcResults zelf vervangt.
    // TT-394: de korte codes die tt_deellink gaf (code → { soort, id }).
    deelCodes: {},
    deelCode(soort, id) {
      if (!id || !['oproep', 'profiel', 'band'].includes(soort)) return null;
      const al = Object.keys(TT_STUB.deelCodes).find(c => TT_STUB.deelCodes[c].soort === soort && TT_STUB.deelCodes[c].id === id);
      if (al) return al;
      const abc = '23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
      let n = Object.keys(TT_STUB.deelCodes).length, code = '';
      for (let i = 0; i < 3; i++) { code = abc[n % abc.length] + code; n = Math.floor(n / abc.length); }
      code = 'k7Q' + code; // de eerste: k7Q222
      TT_STUB.deelCodes[code] = { soort, id };
      return code;
    },
    weergavenamen(p) {
      return (p.ids || []).map(id => {
        const r = (TT_STUB.data.musicians || []).find(x => x.id === id);
        return r && r.weergavenaam !== undefined ? { id, weergavenaam: r.weergavenaam } : null;
      }).filter(Boolean);
    },
    // Het antwoord van een andere nepfunctie, binnen een nepfunctie; een fout
    // die een blok voor die functie zette, geldt ook hier (zoals in de database).
    waarde(naam, p) {
      const fout = TT_STUB.rpcErrors[naam];
      if (fout) throw clone(fout);
      const r = TT_STUB.rpcResults[naam];
      return clone(typeof r === 'function' ? r(p || {}) : r);
    },
    // TT-645: tt_zoek_op_naam zoals de database: naamregel van naamMatcht(), wie
    // al gekozen is eruit, dichtstbij eerst (alleen met een profiel), dan de naam,
    // hoogstens 8, pas vanaf 2 tekens.
    zoekOpNaam(p) {
      const t = String(p.term || '').trim().toLowerCase();
      if (t.length < 2) return [];
      const ingelogd = typeof hasOwnProfile !== 'undefined' && hasOwnProfile;
      const eigen = ingelogd && typeof myMusicianId !== 'undefined' ? myMusicianId : null;
      const ids = (this.waarde('tt_search_musicians_anon', { origin_lat: null, origin_lng: null, radius_km: null }) || []).map(r => r.musician_id);
      if (eigen && !ids.includes(eigen)) ids.push(eigen);
      const afstand = {};
      if (ingelogd) (this.waarde('tt_search_musicians', { searcher_id: eigen, radius_km: 500, origin_lat: null, origin_lng: null }) || [])
        .forEach(r => { afstand[r.musician_id] = r.distance_km; });
      const pub = {};
      if (!ingelogd) (this.waarde('tt_get_musicians_public', { ids }) || []).forEach(r => { pub[r.id] = r; });
      const zonder = new Set(p.zonder || []);
      const rijen = [];
      ids.forEach(id => {
        if (zonder.has(id)) return;
        const d = (this.data.musicians || []).find(m => m.id === id);
        const q = pub[id];
        if (ingelogd ? !d : !q) return;
        const naam = (d && d.weergavenaam !== undefined ? d.weergavenaam : (ingelogd ? d.username : q.username)) || 'Muzikant';
        const s = naam.trim().toLowerCase();
        if (p.exact ? s !== t : !s.includes(t)) return;
        const instr = ingelogd ? ((this.data.musician_instruments || []).find(x => x.musician_id === id) || {}).instrument
                               : ((q.instrument_levels || [])[0] || {}).instrument;
        rijen.push({ id, weergavenaam: naam, city: (ingelogd ? d.city : q.city) || null,
          avatar_url: (ingelogd ? d.avatar_url : q.avatar_url) || null, instrument: instr || null,
          distance_km: ingelogd && id !== eigen && afstand[id] != null ? afstand[id] : null });
      });
      return rijen.sort((a, b) => {
        if ((a.distance_km == null) !== (b.distance_km == null)) return a.distance_km == null ? 1 : -1;
        if (a.distance_km != null && a.distance_km !== b.distance_km) return a.distance_km - b.distance_km;
        return a.weergavenaam.localeCompare(b.weergavenaam, 'nl');
      }).slice(0, 8);
    },
    // TT-645: tt_get_musicians_lijst = tt_get_musicians_public zonder bio, nummers en media.
    muzikantenLijst(p) {
      return (this.waarde('tt_get_musicians_public', p) || []).map(m => ({ id: m.id, username: m.username, age: m.age,
        city: m.city, avatar_url: m.avatar_url, instrument_levels: m.instrument_levels || [], genres: m.genres || [] }));
    },
    // TT-720: tt_beeld leest, zoals de database, de foto en de media uit de testdata (ook
    // een lid in de bezetting van een band). Een id in TT_STUB.afgeschermd is wazig voor de
    // kijker: de foto wordt de wazige versie, elk medium "afgeschermd", zoals in de database.
    beeld(p) {
      const af = new Set(TT_STUB.afgeschermd || []);
      const muz = TT_STUB.data.musicians || [], bnd = TT_STUB.data.bands || [];
      const leden = {};
      bnd.forEach(b => (b.band_members || []).forEach(l => { if (l.musicians && l.musicians.id) leden[l.musicians.id] = l.musicians; }));
      const foto = (r, id) => (!r || !r.avatar_url ? null : (af.has(id) ? (r.avatar_wazig || 'afgeschermd') : r.avatar_url));
      const media = (lijst, id) => (lijst || []).map(x => af.has(id)
        ? { media_type: x.media_type, url: null, platform: null, in_banner: !!x.in_banner, afgeschermd: true, wazig: x.wazig || null, created_at: x.created_at }
        : { media_type: x.media_type, url: x.url, platform: x.platform || null, in_banner: !!x.in_banner, uitsnede: x.uitsnede || null, created_at: x.created_at });
      const uit = [];
      (p.p_muzikanten || []).forEach(id => {
        const r = muz.find(x => x.id === id) || leden[id];
        if (!r) return;
        const eigen = r.musician_media || (TT_STUB.data.musician_media || []).filter(x => x.musician_id === id);
        uit.push({ id, soort: 'muzikant', foto: foto(r, id), media: p.p_volledig ? media(eigen, id) : null, nummers: null, leden: null, afgeschermd: af.has(id) });
      });
      (p.p_bands || []).forEach(id => {
        const b = bnd.find(x => x.id === id);
        if (!b) return;
        const bm = b.band_media || (TT_STUB.data.band_media || []).filter(x => x.band_id === id);
        const bn = b.band_nummers || (TT_STUB.data.band_nummers || []).filter(x => x.band_id === id);
        uit.push({ id, soort: 'band', foto: foto(b, id),
          media: p.p_volledig ? media(bm, id) : null,
          nummers: p.p_volledig ? bn.map(x => af.has(id) ? { titel: x.titel, url: null, platform: null, afgeschermd: true, created_at: x.created_at }
                                                          : { titel: x.titel, url: x.url, platform: x.platform || null, created_at: x.created_at }) : null,
          leden: p.p_volledig ? (b.band_members || (TT_STUB.data.band_members || []).filter(l => l.band_id === id)).map(l => {
            const mid = (l.musicians && l.musicians.id) || l.musician_id;
            return { id: mid, foto: foto(l.musicians || muz.find(x => x.id === mid), mid) };
          }).filter(l => l.id) : null,
          afgeschermd: af.has(id) });
      });
      return uit;
    },
    // TT-619: tt_profiel_bands = tt_musician_band_ids en tt_get_bands_public in één vraag.
    profielBands(p) {
      const ids = (this.waarde('tt_musician_band_ids', { mid: p.mid }) || []).map(r => r.band_id).filter(Boolean);
      if (!ids.length) return [];
      const bands = this.waarde('tt_get_bands_public', { ids }) || [];
      return ids.map(id => bands.find(b => b.id === id)).filter(Boolean).map(b => {
        const ik = (b.members || []).find(x => x.id === p.mid) || {};
        return { band_id: b.id, naam: b.name, foto: b.avatar_url || null, rollen: ik.instruments || [], rol: ik.role || 'Lid' };
      });
    },
    // TT-454: het antwoord van tt_mijn_naam(); tests die rpcResults vervangen
    // zetten het terug met S.rpcResults.tt_mijn_naam = () => S.mijnNaam().
    mijnNaam() {
      const uid = TT_STUB.session && TT_STUB.session.user && TT_STUB.session.user.id;
      const lijst = TT_STUB.data.musicians || [];
      const m = lijst.find(r => r.user_id === uid) || lijst[0];
      return m ? [{ fname: m.fname || null, lname: m.lname || null }] : [];
    },
    bandLinks(p) {
      const b = (TT_STUB.data.bands || []).find(x => x.id === p.p_band);
      if (!b) return [];
      const dicht = (TT_STUB.afgeschermd || []).includes(b.id), w = v => (v ? (dicht ? '' : v) : (v === undefined ? null : v));
      return [{ instagram: w(b.instagram), tiktok: w(b.tiktok), youtube: w(b.youtube) }];
    },
    nogTeVinden(p) {
      const ik = (typeof myMusicianId !== 'undefined' && myMusicianId) || 'm1', B = TT_STUB.data.musician_blocks || [];
      return (p.ids || []).filter(id => {
        const lijst = TT_STUB.rpcResults.tt_get_bands_public; const band = [...(TT_STUB.data.bands || []), ...(Array.isArray(lijst) ? lijst : [])].find(x => x.id === id), w = band && band.founder_id;
        if (band) return !w || !B.some(b => (b.blocker_id === ik && b.blocked_id === w) || (b.blocker_id === w && b.blocked_id === ik));
        const m = (TT_STUB.data.musicians || []).find(x => x.id === id);
        return m && m.profile_complete !== false && !B.some(b => (b.blocker_id === ik && b.blocked_id === id) || (b.blocker_id === id && b.blocked_id === ik));
      });
    },
    mijnGegevens() {
      const uid = TT_STUB.session && TT_STUB.session.user && TT_STUB.session.user.id;
      const lijst = TT_STUB.data.musicians || [];
      const m = uid ? lijst.find(r => r.user_id === uid) : lijst[0]; // een blok zonder sessie: de eerste, zoals mijnNaam()
      if (!m) return null;
      const uit = {};
      ['zip', 'email_digest_frequency', 'oproepen_melden', 'profile_complete', 'email_bevestigd_op', 'wacht_op_bevestiging']
        .forEach(k => { uit[k] = m[k] === undefined ? null : m[k]; });
      return uit;
    },
    reset() {
      this.calls = []; this.errors = {}; this.rpcErrors = {}; this.signMis = [];
      this.updateUserResult = null; this.updateUserError = null; this.refreshUser = null; this.userNu = null;
    }
  };
  window.TT_STUB = TT_STUB;

  const clone = (v) => (v === null || v === undefined ? v : JSON.parse(JSON.stringify(v)));

  /* Een afgedwongen fout geldt voor een tabel ('band_members') of voor een
     tabel plus kolom ('band_members.founder_offer'). Zo is TT-229 exact na te
     bootsen zonder de rest van de app te raken. */
  function forcedError(table, columns) {
    if (TT_STUB.errors[table]) return TT_STUB.errors[table];
    const cols = String(columns || '');
    for (const key of Object.keys(TT_STUB.errors)) {
      const dot = key.indexOf('.');
      if (dot < 0) continue;
      if (key.slice(0, dot) !== table) continue;
      const col = key.slice(dot + 1);
      if (cols === '*' || cols.indexOf(col) >= 0) return TT_STUB.errors[key];
    }
    return null;
  }

  // TT-785 (en TT-454, TT-180): kolommen die een ingelogd lid niet uit de tabel mag lezen,
  // ook niet van zichzelf, en ook niet via een andere tabel: "bands(name, zip)". "*" vraagt ze ook.
  const DICHT = {
    musicians: ['fname', 'lname', 'birth_date', 'zip', 'latitude', 'longitude', 'email_digest_frequency', 'email_theme', 'email_bevestigd_op', 'oproepen_melden', 'updated_at', 'created_at'],
    bands: ['zip', 'latitude', 'longitude', 'instagram', 'tiktok', 'youtube'] // TT-730: via tt_band_links
  };
  function dichteKolom(table, columns) {
    let rest = String(columns || ''), fout = null;
    const kijk = (t, lijst) => {
      const k = lijst.split(',').map(x => x.trim().split(':').pop());
      const mis = (DICHT[t] || []).find(d => k.includes(d) || k.includes('*'));
      if (mis && !fout) fout = { code: '42501', message: 'permission denied for table ' + t, details: mis, hint: null };
    };
    const groep = /([a-z_]+)(?:![a-z_]+)?\(([^()]*)\)/;
    for (let m; (m = groep.exec(rest));) { kijk(m[1], m[2]); rest = rest.replace(m[0], ''); }
    kijk(table, rest);
    return fout;
  }

  class Query {
    constructor(table) {
      this.table = table;
      this.op = 'select';
      this.columns = '*';
      this.payload = null;
      this.filters = [];
      this.singleMode = null;
      this.limitN = null;
    }
    // TT-556: { count: 'exact', head: true } geeft het aantal en geen rijen, zoals Supabase.
    select(cols, opts) { this.columns = cols || '*'; this.gelezen = true; if (opts && opts.count) { this.telMode = true; this.kopMode = !!opts.head; } return this; }
    insert(rows) { this.op = 'insert'; this.payload = rows; return this; }
    update(vals) { this.op = 'update'; this.payload = vals; return this; }
    upsert(rows, opts) { this.op = 'upsert'; this.payload = rows; this.conflict = opts && opts.onConflict; return this; }
    delete() { this.op = 'delete'; return this; }
    eq(c, v) { this.filters.push({ t: 'eq', c, v }); return this; }
    neq(c, v) { this.filters.push({ t: 'neq', c, v }); return this; }
    in(c, v) { this.filters.push({ t: 'in', c, v }); return this; }
    is(c, v) { this.filters.push({ t: 'is', c, v }); return this; }
    gt(c, v) { this.filters.push({ t: 'gt', c, v }); return this; }
    gte(c, v) { this.filters.push({ t: 'gte', c, v }); return this; }
    lt(c, v) { this.filters.push({ t: 'lt', c, v }); return this; }
    lte(c, v) { this.filters.push({ t: 'lte', c, v }); return this; }
    or() { return this; }
    contains() { return this; }
    ilike() { return this; }
    not() { return this; }
    // TT-621: sorteren zoals de database (nodig voor order + limit).
    order(c, opts) { this.orderBy = { c, op: !(opts && opts.ascending === false) }; return this; }
    range() { return this; }
    limit(n) { this.limitN = n; return this; }
    single() { this.singleMode = 'single'; return this; }
    maybeSingle() { this.singleMode = 'maybe'; return this; }

    _rows() {
      let rows = clone(TT_STUB.data[this.table] || []);
      for (const f of this.filters) {
        rows = rows.filter((r) => {
          const val = r[f.c];
          if (f.t === 'eq') return val === f.v;
          if (f.t === 'neq') return val !== f.v;
          if (f.t === 'in') return (f.v || []).indexOf(val) >= 0;
          if (f.t === 'is') return (val === undefined ? null : val) === f.v; // een ontbrekend veld is leeg, zoals in de database
          if (f.t === 'gt') return val > f.v;
          if (f.t === 'gte') return val >= f.v;
          if (f.t === 'lt') return val < f.v;
          if (f.t === 'lte') return val <= f.v;
          return true;
        });
      }
      if (this.orderBy) {
        const { c, op } = this.orderBy;
        rows.sort((a, b) => (a[c] === b[c] ? 0 : (a[c] > b[c] ? 1 : -1)) * (op ? 1 : -1));
      }
      if (this.limitN !== null) rows = rows.slice(0, this.limitN);
      return rows;
    }

    // TT-785: op een afgesloten kolom filteren of sorteren weigert de database ook.
    dichtFilter() {
      const dicht = DICHT[this.table] || [];
      const k = this.filters.map(f => f.c).concat(this.orderBy ? [this.orderBy.c] : []).find(c => dicht.includes(c));
      return k ? { code: '42501', message: 'permission denied for table ' + this.table, details: k, hint: null } : null;
    }
    // TT-785: van een band alleen de gevraagde kolommen (en het id), zoals de database; zo valt een vergeten kolom op.
    alleenGevraagd(rijen) {
      if (this.table !== 'bands' || !this.gelezen || !this.columns.trim() || this.columns.trim() === '*') return rijen;
      let rest = this.columns;
      while (/\([^()]*\)/.test(rest)) rest = rest.replace(/\([^()]*\)/g, '');
      const wil = ['id', ...rest.split(',').map(x => x.trim().split(':')[0].split('!')[0])]; // id altijd: blokken hangen er zelf de leden en nummers aan
      return rijen.map(r => Object.fromEntries(wil.map(k => [k, r[k] === undefined ? null : r[k]])));
    }

    _run() {
      TT_STUB.calls.push({
        kind: 'table', table: this.table, op: this.op,
        columns: this.columns, filters: clone(this.filters)
      });
      const err = forcedError(this.table, this.columns) || (this.gelezen && dichteKolom(this.table, this.columns)) || this.dichtFilter();
      if (err) return { data: null, error: clone(err) };

      if (this.op === 'select') {
        const rows = this.alleenGevraagd(this._rows());
        if (this.singleMode === 'single') {
          if (rows.length !== 1) {
            return { data: null, error: { code: 'PGRST116', message: 'geen of meerdere rijen', details: null, hint: null } };
          }
          return { data: rows[0], error: null };
        }
        if (this.singleMode === 'maybe') return { data: rows[0] || null, error: null };
        if (this.telMode) return { data: this.kopMode ? null : rows, count: rows.length, error: null };
        return { data: rows, error: null };
      }
      if (this.op === 'insert' || this.op === 'upsert') {
        const rows = (Array.isArray(this.payload) ? this.payload : [this.payload]).map((r) =>
          // Zoals de database: een nieuwe rij krijgt zelf een tijdstip (TT-277).
          (r && typeof r === 'object' && !('created_at' in r)) ? Object.assign({ created_at: new Date().toISOString() }, r) : r);
        // TT-295: upsert met onConflict vervangt de rij met dezelfde sleutel,
        // zoals de database. Zonder onConflict blijft het een toevoeging.
        const sleutel = this.op === 'upsert' ? this.conflict : null;
        const bestaand = (TT_STUB.data[this.table] || []).filter((r) =>
          !sleutel || !rows.some((n) => n && n[sleutel] === r[sleutel]));
        TT_STUB.data[this.table] = bestaand.concat(clone(rows));
        const out = clone(rows);
        if (this.singleMode) return { data: out[0] || null, error: null };
        return { data: out, error: null };
      }
      if (this.op === 'update') {
        const target = this._rows();
        const all = TT_STUB.data[this.table] || [];
        for (const row of all) {
          if (target.some((t) => JSON.stringify(t) === JSON.stringify(row))) Object.assign(row, clone(this.payload));
        }
        const out = clone(target).map((r) => Object.assign(r, clone(this.payload)));
        if (this.singleMode) return { data: out[0] || null, error: null };
        return { data: out, error: null };
      }
      if (this.op === 'delete') {
        const target = this._rows();
        TT_STUB.data[this.table] = (TT_STUB.data[this.table] || []).filter(
          (r) => !target.some((t) => JSON.stringify(t) === JSON.stringify(r))
        );
        return { data: clone(target), error: null };
      }
      return { data: null, error: null };
    }

    then(onOk, onErr) { return Promise.resolve().then(() => this._run()).then(onOk, onErr); }
    catch(fn) { return this.then(undefined, fn); }
    finally(fn) { return this.then().finally(fn); }
  }

  function createClient() {
    return {
      from(table) { return new Query(table); },
      // TT-537 (28-10-2026): zoals de echte bibliotheek start een vraag pas bij
      // `await` of `.then()`, niet bij het aanroepen. Vroeger startte de stub
      // direct; daardoor leek een vraag die "vooraf" werd klaargezet, tegelijk
      // te lopen, terwijl hij in de echte app pas later startte.
      rpc(name, params) {
        const run = () => {
          TT_STUB.calls.push({ kind: 'rpc', name, params: clone(params || null) });
          const err = TT_STUB.rpcErrors[name];
          if (err) return { data: null, error: clone(err) };
          const has = Object.prototype.hasOwnProperty.call(TT_STUB.rpcResults, name);
          if (has && typeof TT_STUB.rpcResults[name] === 'function') {
            // Een functie mag op de parameters reageren — nodig om bijvoorbeeld
            // een straal-afhankelijk antwoord na te bootsen (TT-62). Een fout van
            // een functie die zij leest (TT_STUB.waarde) komt terug als fout.
            try {
              return { data: clone(TT_STUB.rpcResults[name](params || {})), error: null };
            } catch (fout) {
              if (fout && fout.code) return { data: null, error: fout };
              throw fout;
            }
          }
          if (!has) {
            return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.' + name, details: null, hint: null } };
          }
          return { data: clone(TT_STUB.rpcResults[name]), error: null };
        };
        return {
          then(onOk, onErr) { return Promise.resolve().then(run).then(onOk, onErr); },
          catch(fn) { return this.then(undefined, fn); },
          finally(fn) { return this.then().finally(fn); }
        };
      },
      auth: {
        refreshSession() {
          TT_STUB.calls.push({ kind: 'auth', name: 'refreshSession' });
          const u = TT_STUB.refreshUser || (TT_STUB.session && TT_STUB.session.user) || null;
          return Promise.resolve({ data: { session: u ? { user: clone(u) } : null, user: u }, error: null });
        },
        getSession() { return Promise.resolve({ data: { session: clone(TT_STUB.session) }, error: null }); },
        getUser() {
          const s = TT_STUB.session;
          // userNu: wat de server nu weet, als dat afwijkt van de opgeslagen sessie (TT-405)
          return Promise.resolve({ data: { user: TT_STUB.userNu ? clone(TT_STUB.userNu) : (s ? clone(s.user) : null) }, error: null });
        },
        onAuthStateChange(cb) {
          TT_STUB.authCallback = cb;
          return { data: { subscription: { unsubscribe() {} } } };
        },
        signInWithPassword(creds) {
          TT_STUB.calls.push({ kind: 'auth', name: 'signInWithPassword', email: creds && creds.email });
          if (TT_STUB.authError) return Promise.resolve({ data: { session: null, user: null }, error: clone(TT_STUB.authError) });
          TT_STUB.session = { user: { id: 'u1', email: (creds && creds.email) || 'test@talenttent.org' } };
          return Promise.resolve({ data: { session: clone(TT_STUB.session), user: clone(TT_STUB.session.user) }, error: null });
        },
        signUp(creds) {
          TT_STUB.calls.push({ kind: 'auth', name: 'signUp', email: creds && creds.email });
          // TT-445: instelbaar, zoals authError bij inloggen (bestaand e-mailadres).
          if (TT_STUB.signUpError) return Promise.resolve({ data: { session: null, user: null }, error: clone(TT_STUB.signUpError) });
          TT_STUB.session = { user: { id: 'u9', email: (creds && creds.email) || 'nieuw@talenttent.org' } };
          return Promise.resolve({ data: { session: clone(TT_STUB.session), user: clone(TT_STUB.session.user) }, error: null });
        },
        // TT-806: met 'others' blijft de eigen inlog, zoals de echte bibliotheek.
        signOut(o) { const scope = (o && o.scope) || 'global'; if (scope !== 'others') TT_STUB.session = null; TT_STUB.calls.push({ kind: 'auth', name: 'signOut', scope }); return Promise.resolve({ error: null }); },
        // TT-299 (20-09-2026): gaf eerder altijd een lege gebruiker terug en
        // legde de aanroep niet vast. De app moet twee uitkomsten kunnen
        // onderscheiden — een adreswijziging die op een bevestigingsmail
        // wacht (`new_email` gevuld) en een die meteen doorgaat (`email`
        // gewijzigd) — dus is het antwoord nu instelbaar.
        //   TT_STUB.updateUserResult  object of functie(attrs) → user
        //   TT_STUB.updateUserError   {code,message} dwingt een fout af
        updateUser(attrs) {
          TT_STUB.calls.push({ kind: 'auth', name: 'updateUser', attrs: clone(attrs || null) });
          if (TT_STUB.updateUserError) {
            return Promise.resolve({ data: { user: null }, error: clone(TT_STUB.updateUserError) });
          }
          const maker = TT_STUB.updateUserResult;
          if (typeof maker === 'function') {
            return Promise.resolve({ data: { user: clone(maker(attrs || {})) }, error: null });
          }
          if (maker) return Promise.resolve({ data: { user: clone(maker) }, error: null });
          return Promise.resolve({ data: { user: null }, error: null });
        },
        resetPasswordForEmail() { return Promise.resolve({ data: {}, error: null }); }
      },
      storage: {
        from(bucket) {
          return {
            // TT-543 blok 4b: elke upload in TT_STUB.uploads; download geeft het
            // bestand uit TT_STUB.bestanden ('map/pad' -> Blob), anders een fout.
            upload(pad) {
              (TT_STUB.uploads = TT_STUB.uploads || []).push(bucket + '/' + pad);
              return Promise.resolve({ data: { path: 'test.jpg' }, error: null });
            },
            download(pad) {
              const b = (TT_STUB.bestanden || {})[bucket + '/' + pad];
              return Promise.resolve(b ? { data: b, error: null } : { data: null, error: { message: 'Object not found' } });
            },
            remove() { return Promise.resolve({ data: [], error: null }); },
            getPublicUrl(p) { return { data: { publicUrl: 'https://example.invalid/' + p } }; },
            // TT-480: tijdelijke links. Een pad in TT_STUB.signMis bestaat niet
            // (of mag niet); de link wijst naar /storage/v1/object/sign/ op de testsite.
            createSignedUrls(paden, sec) {
              TT_STUB.calls.push({ kind: 'sign', bucket, paden: clone(paden), sec });
              const data = paden.map(p => (TT_STUB.signMis || []).includes(bucket + '/' + p)
                ? { path: p, signedUrl: null, error: 'Either the object does not exist or you do not have access to it' }
                : { path: p, signedUrl: location.origin + '/storage/v1/object/sign/' + bucket + '/' + p + '?token=stub', error: null });
              return Promise.resolve({ data, error: null });
            }
          };
        }
      }
    };
  }

  window.supabase = { createClient };
})();
