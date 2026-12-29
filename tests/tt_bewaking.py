#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
TT BEWAKING — live controle van The Talent Tent (TT-496, 22-10-2026).

Verschil met `tests/tt_monitor.py`: die toetst de bestanden in de repo. Dit
script kijkt naar de LIVE app en haalt de aantallen op uit de databasefunctie
`tt_bewaking(p_code)`. Het draait elk kwartier in `.github/workflows/monitor.yml`
(job `bewaking`). Afsluitcode 1 = er is iets mis; GitHub mailt dan naar de
eigenaar van de repo. Die weg loopt niet via de mailserver van cloud86.

De code voor de databasefunctie staat als geheim `TT_BEWAKING_CODE` in GitHub
(Settings -> Secrets and variables -> Actions). Nooit in een bestand.
Alleen standaardbibliotheek: geen pip-installatie die zelf kan falen.
"""

import datetime
UTC = datetime.timezone.utc
import json
import os
import re
import socket
import ssl
import sys
import time
import urllib.error
import urllib.request

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Drempels: een telling op of boven de drempel laat de run falen.
# Aanname (22-10-2026): de getallen zijn een eerste schatting; wijzig ze hier.
DREMPELS = {
    "edge_fouten_uur": 1,          # elke fout van een Edge Function
    "bevestig_fouten_uur": 1,      # de app kon de bevestigingsmail niet laten sturen
    "app_fouten_uur": 50,          # piek van fouten uit de app
    "nieuwe_soorten_uur": 5,       # veel nieuwe soorten fout tegelijk
    "wacht_zonder_mail": 1,        # wacht op bevestiging, mail nooit gestart
    "welkom_ontbreekt": 1,         # online, geen welkomstmail
    "ouder_mail_mislukt": 1,       # eerste mail aan een ouder niet verstuurd (TT-496, 23-10-2026)
    "db_aanroep_mislukt_6u": 1,    # een aanroep van de database naar een Edge Function gaf 400 of hoger (TT-469, 23-10-2026)
    "aanroep_zonder_naam": 1,      # een aanroep naar een Edge Function die niet via tt_aanroep_noteren loopt (8D bewaking, 29-10-2026)
    "meldingen_niet_gemaild": 1,   # melding aan privacy@ niet verstuurd
    "cron_sleutel_in_tekst": 1,    # een cron-taak met een letterlijke sleutel in de tekst (TT-470, 27-10-2026)
    "accounts_zonder_profiel": 3,  # wizard blijft hangen (een enkele is normaal)
    "rem_piek_6u": 1,              # een internetadres deed 300 of meer aanroepen in een minuut (TT-487, besluit Ronald 30-10-2026)
    "csp_weigeringen_6u": 1,       # de regel in index.html weigerde iets, laatste 6 uur (TT-483 deel b, besluit Ronald 03-11-2026)
    "foutlog_grens_6u": 1,         # een internetadres raakte de grens van 60 regels per uur in het foutenlog (TT-489, besluit Ronald 03-11-2026)
    "tabellen_zonder_rls": 1,      # een tabel zonder beveiliging per rij (TT-507, besluit Ronald 04-11-2026)
    "zonder_plek": 1,              # een instrument of genre zonder plek in instrument_bits of genre_bits: telt niet mee in de telling van zoekopdrachten (tt_tel; TT-576, TT-799)
    "opslag_mb": 51200,            # de opslag is half vol: 50 van de 100 GB van het abonnement (TT-723, besluit Ronald 24-12-2026)
    "verwijzing_zonder_index": 1,  # een verwijzing (foreign key) zonder index: een profiel en Zoeken worden traag bij veel leden (TT-631, 21-11-2026)
}
# TT-507 (besluit Ronald 04-11-2026): het controlegetal van de beveiliging in
# productie (tt_beveiliging_hash: regels per rij, rechten, functies, triggers,
# RLS). Verandert er ongemerkt iets, dan wordt de bewaking rood. Een bewuste
# wijziging levert het nieuwe getal in dezelfde upload mee.
VERWACHTE_BEVEILIGING = "7d2cd022d4a3"  # 29-12-2026, testrun 2 (TT-797, TT-725, TT-730, TT-804, TT-806, TT-788, TT-799), na deel 1 en deel 2: leesregels van musicians, band_members, musician_blocks en wat bij een profiel hoort; sociale links van een band dicht en alleen van het eigen platform; bewakers tt_band_bewaken en tt_bandnummer_bewaken; functies tt_ben_bandlid, tt_mijn_uitnodiging, tt_nog_te_vinden en tt_band_links (ingelogd); ongebruikte functies en de maskers weg; gemeten in test. Daarvoor 5a9048dfdec7 (29-12-2026, TT-805: trigger en functie tt_profielnummer_bewaken (dicht voor de app): een nummer waar nog berichten aan hangen is nooit opnieuw te gebruiken; gemeten in test. Daarvoor 641b95e0624a (29-12-2026, TT-785 deel 2, het slot: postcode, ligging en mailkeuze van een ander en van een band niet meer op te vragen; gemeten in test. Daarvoor 412bc001b455 (29-12-2026, TT-789, TT-790, TT-792 en TT-801: functies tt_uitnodiging_bewaken (dicht voor de app) en tt_email_bezet (alleen bezoeker), vier triggers en de regel "lid verlaat eigen band"; gemeten in productie na de scripts (nog zonder het slot van TT-785); met het slot 641b95e0624a (gemeten in test). Daarvoor 15baec1ba20d (27-12-2026, TT-774: functie tt_berichtstand_bewaken (dicht voor de app), tt_berichtgrens vraagt die functie, functie tt_gesprek_stand (ingelogd: mag ik deze persoon nog schrijven); berekend op een nabootsing van productie (nog zonder het slot van TT-785); met het slot 95f2d8b7c492. Daarvoor 70a47db8f87a (27-12-2026, TT-785 deel 1: functies tt_mijn_gegevens en tt_band_postcode (ingelogd), vijf ongebruikte zoekfuncties weg, tt_search_bands_for_musician niet meer voor bezoekers; berekend op een nabootsing die voor en na gelijk was aan test. Na het slot (deel 2) wordt het 69fa56648297. Daarvoor d56e299faf68 (27-12-2026, TT-786: functie tt_inlog_bewaken (ingelogd: bestaat deze inlog nog) en een extra stap in tt_rem_controle; gemeten in test na het script. Daarvoor 3f8cdfc37aad (26-12-2026, TT-779 vervolg: functie tt_beheernaam_bewaken (dicht voor de app), trigger tt_bandnaam_bewaken op bands, tt_gebruikersnaam_bewaken ook op lname; gemeten in test na het script. Daarvoor 8f9e3f903a72 (26-12-2026, TT-779 en TT-787: trigger tt_gebruikersnaam_bewaken op musicians; het getal zelf nu met sha-256 in plaats van md5, en met elke controle op een kolom en de tekst van de bewakers erbij; gemeten in test na het script. Daarvoor 0ae81d268128 (26-12-2026, TT-783 en TT-784: tabel tt_formulier_teller met RLS, dicht voor de app; functies tt_formulier_grens, tt_afmeldcode en tt_afmelden (alleen de server); gemeten in test na het script. Daarvoor df6eaedade19 (25-12-2026, TT-772 tot en met TT-776: triggers tt_lid_akkoord_bewaken (band_members) en tt_aa_profiel_bewaken (musicians), functie tt_mijn_ouder_akkoord (ingelogd); gemeten in test na het script. Daarvoor 8a81628806bf (25-12-2026, TT-770 (dagmail om 8 uur): functie tt_dagcijfers alleen nog voor de database zelf; gemeten in test na het script). Daarvoor d1d231d4fafe (25-12-2026, TT-770: tabellen tt_telling, tt_telling_rem, tt_acties en tt_knoppen met RLS, dicht voor de app; functies tt_tel (bezoeker en ingelogd) en tt_dagcijfers (alleen met de code); vier triggers tt_tel_*; gemeten in test na het script. Daarvoor 5aa41eae0913 (24-12-2026, TT-723: functie tt_opslag_ruimte (ingelogd: is er nog plek in de map); gemeten in test na het script. Daarvoor 48da44ba00d0 (18-12-2026, TT-447 vervolg: kolomrecht contactberichten.id (anon en ingelogd vullen het nummer van de app in); gemeten in test na het script. Daarvoor 35e406b2c35f (06-12-2026, TT-394: tabel deellinks (de korte link) met RLS, dicht voor de app; functies tt_deellink en tt_deellink_open (bezoeker en ingelogd); gemeten in test na het script. Daarvoor c67b163c917a (06-12-2026, TT-736: tabel contactberichten met RLS, alleen schrijven van tekst en e-mailadres voor anon en authenticated, regel contact_versturen, triggers tt_contactgrens en tt_contact_mailen; gemeten in test na het script. Daarvoor 5b8d0818eb0a (04-12-2026, TT-714: tabellen van_talenttent, van_talenttent_verstuurd en mail_getoond met RLS, dicht voor de app; functies tt_van_talenttent_volgend en tt_digest_buurt_muzikanten (alleen service_role); gemeten in test na het script. Daarvoor 98db0a00cad5 (03-12-2026, TT-720: functie die beslist wie de foto's en video's van 13 t/m 15 ziet; leesrecht van ingelogden op foto's, video's en de bestandenlijst dicht (deel 1 en deel 2); gemeten in test na deel 2. Daarvoor 9c9220540374 (28-11-2026 (sessie 229), TT-704: trigger tt_bericht_als_reactie op messages (een bericht via "Stuur een bericht" op een oproep "beschikbaar" telt als reactie); gemeten in test na het script. Daarvoor 2a0dd2c4b0aa (28-11-2026 (sessie 227), TT-702: functie tt_oproeper_bevestigd en de triggers op oproepen en oproep_reacties (wie zijn e-mailadres niet bevestigde, plaatst en reageert niet); gemeten in test na het script. Daarvoor 55d5a8293618 (26-11-2026 (sessie 219), TT-396 cluster 3: functie tt_oproep_kaarten weg (het kaartje boven een gesprek vervalt); gemeten in test na het script. Daarvoor 121fd8a96609 (25-11-2026 (sessie 210), TT-396 cluster 2: kolommen vakken, doelen, zang_vorm en genres op oproepen; functies tt_vakken_ok, tt_plaatser_instrument en tt_reactie_gezien erbij, tt_reacties_gezien weg; gemeten in test na het script. Daarvoor b66ba7488b87 (22-11-2026 (sessie 199), TT-396 prikbord: tabellen oproepen, oproep_reacties en prikbord_zoek met RLS, kolommen messages.oproep_id en musicians.oproepen_melden, functies van het prikbord, trigger tt_oproep_rol_vervuld, tt_mag_bericht uitgebreid; gemeten in test na het script. Daarvoor 98b629759071 (21-11-2026 (sessie 185), TT-645 en TT-619: functies tt_zoek_op_naam, tt_get_musicians_lijst en tt_profiel_bands (voor bezoeker en ingelogd); gemeten in test na het script. Daarvoor 66fb19751bdf (21-11-2026, TT-621: functie tt_inbox (de lijst met gesprekken, alleen ingelogd, met de rechten van de gebruiker); gemeten in test na het script. Daarvoor da73206a3dd5 (18-11-2026, TT-677: tabellen toestel_soort en tt_seintje_rapporten met RLS, dicht voor de app; functies tt_toestel_melden (ingelogd) en tt_seintje_rapport (alleen met de code); gemeten in test na het script. Daarvoor 4b590b4383a6 (15-11-2026, bundel D: functie tt_cache_postcode weg (TT-624, PDOK uit de app); gemeten in test na het script. Daarvoor d94224fe4ed5 (15-11-2026, bundel E: trigger tt_geboortedatum_bewaken op musicians (TT-625); berekend in een teruggedraaide proef in test, test en productie waren gelijk (f2da5bb1243d). Daarvoor f2da5bb1243d (14-11-2026, bundel 1 (mails): tabel digest_stand met RLS, dicht voor de app (TT-296)). Daarvoor ace740c2bd1c (12-11-2026, na TT-543 onderdeel 6 opruimen (pauze, delen_aan, accepts_band_invites, de twee overgangstriggers en drie oude functies weg; script opruimen). Daarvoor ff505657b645 (12-11-2026, blok 4), 19189aa09923 (12-11-2026, blok 3), 1f84da3e33e7 (11-11-2026), 6f06b62b8ffa (08-11-2026)
VERWACHTE_CRONTAKEN = 13  # sinds 25-12-2026 ook tt-dagcijfers (TT-770, elke dag 8:00 Nederlandse tijd); sinds 22-12-2026 ook tt-bevestig-herinnering (TT-767, elke dag 15:00 UTC); sinds 02-12-2026 ook tt-publiceren (TT-707, elke nacht 4:07 Nederlandse tijd); sinds 22-11-2026 ook tt-oproepen-onderhoud (TT-396, elke nacht 03:40); sinds 11-11-2026 zonder tt-invallers-opruimen (TT-543 blok 2: invaller zonder datum); sinds 29-10-2026 ook tt-aanroepen-nakijken (elke 5 minuten); sinds 30-10-2026 ook tt-rem-opruimen (TT-487); sinds 02-11-2026 ook tt-digest-herhalen (TT-550); sinds 03-11-2026 ook tt-foutlog-opruimen (TT-489)
CRON_MISLUKT_DREMPEL = 1
CERT_MIN_DAGEN = 30
DOMEIN_MIN_DAGEN = 30

SITE = os.environ.get("TT_SITE", "talenttent.org")
POGINGEN = 3
WACHT_SECONDEN = int(os.environ.get("TT_WACHT", "10"))


def database():
    """URL en publishable key van productie, uit core.js (één bron)."""
    basis = os.environ.get("TT_BEWAKING_BASIS")
    sleutel = os.environ.get("TT_BEWAKING_SLEUTEL")
    if basis and sleutel:
        return basis, sleutel
    tekst = open(os.path.join(REPO, "core.js"), encoding="utf-8").read()
    m = re.search(r"const TT_DB_PRODUCTIE = \{\s*url: '([^']+)',\s*key: '([^']+)'", tekst)
    if not m:
        raise RuntimeError("TT_DB_PRODUCTIE niet gevonden in core.js")
    return m.group(1), m.group(2)


def met_herhaling(naam, functie):
    """Een storing van het netwerk van de runner mag geen valse melding geven."""
    laatste = None
    for poging in range(POGINGEN):
        try:
            return functie()
        except Exception as e:  # noqa: BLE001
            laatste = e
            if poging < POGINGEN - 1:
                time.sleep(WACHT_SECONDEN)
    raise RuntimeError("%s: %s" % (naam, laatste))


def vraag(url, headers=None, data=None):
    # Eigen naam in de kop: sommige diensten weigeren de standaardnaam van Python (403).
    headers = dict({"User-Agent": "TalentTent-bewaking/1.0"}, **(headers or {}))
    req = urllib.request.Request(url, headers=headers, data=data)
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.status, r.read().decode("utf-8", "replace")


def tellingen():
    basis, sleutel = database()
    code = os.environ.get("TT_BEWAKING_CODE", "")
    if not code:
        raise RuntimeError("geheim TT_BEWAKING_CODE ontbreekt in GitHub")
    body = json.dumps({"p_code": code}).encode()
    headers = {"apikey": sleutel, "Content-Type": "application/json"}
    status, tekst = vraag(basis + "/rest/v1/rpc/tt_bewaking", headers, body)
    if status != 200:
        raise RuntimeError("tt_bewaking gaf status %s" % status)
    return json.loads(tekst)


def beoordeel(t):
    """Geeft een lijst (naam, waarde, drempel, goed). Zuiver, dus toetsbaar."""
    uit = []
    for naam, drempel in DREMPELS.items():
        waarde = t.get(naam)
        uit.append((naam, waarde, "< %d" % drempel, isinstance(waarde, int) and waarde < drempel))
    taken = t.get("cron_taken")
    uit.append(("cron_taken", taken, "= %d" % VERWACHTE_CRONTAKEN, taken == VERWACHTE_CRONTAKEN))
    h = t.get("beveiliging_hash")
    uit.append(("beveiliging_hash", h, "= %s" % VERWACHTE_BEVEILIGING, h == VERWACHTE_BEVEILIGING))
    mislukt = t.get("cron_mislukt")
    uit.append(("cron_mislukt", mislukt, "< %d" % CRON_MISLUKT_DREMPEL,
                isinstance(mislukt, int) and mislukt < CRON_MISLUKT_DREMPEL))
    return uit


def site_antwoordt():
    status, _ = vraag("https://%s/" % SITE)
    return status == 200


def supabase_antwoordt():
    basis, sleutel = database()
    status, _ = vraag(basis + "/auth/v1/health", {"apikey": sleutel})
    return status == 200


def eindadres(url):
    """Status en het adres waar een aanvraag uitkomt, na elke doorverwijzing."""
    req = urllib.request.Request(url, headers={"User-Agent": "TalentTent-bewaking/1.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.status, r.geturl()


# Wie www of http typt, moet op https://talenttent.org/ uitkomen (TT-743, 10-12-2026:
# www had geen DNS-regel en gaf een foutpagina). Vangt ook een certificaat zonder
# www en Enforce HTTPS dat uit staat.
ANDERE_ADRESSEN = ("https://www.%s/", "http://www.%s/", "http://%s/")


def andere_adressen():
    """De adressen die niet op de app uitkomen, als lijst. Leeg = goed."""
    doel = "https://%s/" % SITE
    afwijkend = []
    for vorm in ANDERE_ADRESSEN:
        adres = vorm % SITE
        status, eind = eindadres(adres)
        if status != 200 or eind != doel:
            afwijkend.append("%s -> %s (%s)" % (adres, eind, status))
    return afwijkend


def cert_dagen():
    ctx = ssl.create_default_context()
    with socket.create_connection((SITE, 443), timeout=20) as s:
        with ctx.wrap_socket(s, server_hostname=SITE) as ss:
            eind = ss.getpeercert()["notAfter"]
    verloopt = datetime.datetime.strptime(eind, "%b %d %H:%M:%S %Y %Z").replace(tzinfo=UTC)
    return (verloopt - datetime.datetime.now(UTC)).days


# Eerst het register van .org zelf, dan de doorverwijzer rdap.org.
# rdap.org gaf de runner van GitHub sinds 22-10-2026 elke keer 403 (8D bewaking, 02-11-2026).
RDAP_BRONNEN = [
    "https://rdap.publicinterestregistry.org/rdap/domain/%s",
    "https://rdap.org/domain/%s",
]


def domein_dagen():
    """Dagen tot het domein verloopt, via RDAP. Geen bron of geen datum: fout (nooit stil groen)."""
    domein = ".".join(SITE.split(".")[-2:])
    fouten = []
    for bron in RDAP_BRONNEN:
        try:
            _, tekst = vraag(bron % domein)
        except Exception as e:  # noqa: BLE001
            fouten.append("%s: %s" % (bron.split("/")[2], e))
            continue
        for e in json.loads(tekst).get("events", []):
            if e.get("eventAction") == "expiration":
                eind = datetime.datetime.strptime(e["eventDate"][:10], "%Y-%m-%d").replace(tzinfo=UTC)
                return (eind - datetime.datetime.now(UTC)).days
        fouten.append("%s: geen datum" % bron.split("/")[2])
    raise RuntimeError("; ".join(fouten))


# TT-480 (besluit Ronald 30-10-2026): foto's en video's laden alleen via een
# tijdelijke link. Een dichte map geeft op de openbare weg "Bucket not found";
# een open map geeft "Object not found" (8D TT-480, 03-11-2026: productie bleef
# open en niets merkte het op).
MAPPEN_DICHT = ("avatars", "media")


def mappen_open():
    """Lijst van mappen die op de openbare weg open staan. Leeg = goed."""
    basis, _ = database()
    open_ = []
    for m in MAPPEN_DICHT:
        try:
            vraag(basis + "/storage/v1/object/public/%s/tt-bewaking-bestaat-niet.jpg" % m)
            open_.append(m)
        except urllib.error.HTTPError as e:
            if "Bucket not found" not in e.read().decode("utf-8", "replace"):
                open_.append(m)
    return open_


# TT-617 (besluit Ronald 16-11-2026, sessie 157: "ja"): elke landingsfoto is
# hooguit 130 kB. Een zwaardere foto maakt de eerste kennismaking traag.
LANDING_MAX_BYTES = 130 * 1024


def koppen(url):
    """Grootte van een bestand in bytes, met HEAD (de foto zelf komt niet mee).
    None als het bestand er niet is (400 of 404)."""
    req = urllib.request.Request(url, method="HEAD",
                                 headers={"User-Agent": "TalentTent-bewaking/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return int(r.headers["Content-Length"])
    except urllib.error.HTTPError as e:
        if e.code in (400, 404):
            return None
        raise


def landingsfotos():
    """Te zware landingsfoto's, als lijst "woord: kB". Een woord zonder foto mag
    (besluit Ronald 30-09-2026); geen enkele foto is een fout. Map en woorden uit
    core.js (één bron)."""
    basis, _ = database()
    tekst = open(os.path.join(REPO, "core.js"), encoding="utf-8").read()
    m = re.search(r"const LANDING_FOTO_MAP = SUPABASE_URL \+ '([^']+)'", tekst)
    lijst = re.search(r"const LANDING_WOORDEN = \[(.*?)\];", tekst, re.S)
    if not m or not lijst:
        raise RuntimeError("LANDING_FOTO_MAP of LANDING_WOORDEN niet gevonden in core.js")
    woorden = re.findall(r"woord: '([^']+)'", lijst.group(1))
    te_zwaar, gevonden = [], 0
    for w in woorden:
        grootte = koppen(basis + m.group(1) + w.lower() + ".jpg")
        if grootte is None:
            continue
        gevonden += 1
        if grootte > LANDING_MAX_BYTES:
            te_zwaar.append("%s: %d kB" % (w, round(grootte / 1024)))
    if not gevonden:
        raise RuntimeError("geen enkele landingsfoto gevonden")
    return te_zwaar


def main():
    regels = []   # (naam, uitkomst, goed)

    def stap(naam, functie, beoordeling=None):
        try:
            waarde = met_herhaling(naam, functie)
        except Exception as e:  # noqa: BLE001
            regels.append((naam, "FOUT: %s" % e, False))
            return None
        goed, tekst = beoordeling(waarde) if beoordeling else (bool(waarde), str(waarde))
        regels.append((naam, tekst, goed))
        return waarde

    stap("site antwoordt (%s)" % SITE, site_antwoordt)
    stap("www en http naar de app", andere_adressen,
         lambda a: (not a, "alle %d naar https://%s/" % (len(ANDERE_ADRESSEN), SITE)
                    if not a else "AFWIJKEND: %s" % ", ".join(a)))
    stap("Supabase antwoordt", supabase_antwoordt)
    stap("certificaat", cert_dagen,
         lambda d: (d >= CERT_MIN_DAGEN, "%d dagen" % d))
    # Een controle die niet werkt, staat nooit op "ok" (8D bewaking, 02-11-2026).
    stap("domein verloopt", domein_dagen,
         lambda d: (d >= DOMEIN_MIN_DAGEN, "%d dagen" % d))
    stap("foto- en videomappen dicht", mappen_open,
         lambda o: (not o, "dicht" if not o else "OPEN: %s" % ", ".join(o)))
    stap("landingsfoto's licht", landingsfotos,
         lambda z: (not z, "elk hooguit 130 kB" if not z else "TE ZWAAR: %s" % ", ".join(z)))

    t = stap("tellingen uit de database", tellingen,
             lambda x: (True, "opgehaald"))
    if t is not None:
        for naam, waarde, drempel, goed in beoordeel(t):
            regels.append((naam, "%s (moet %s zijn)" % (waarde, drempel), goed))

    print("TT BEWAKING — %s UTC" % datetime.datetime.now(UTC).strftime("%d-%m-%Y %H:%M"))
    print("=" * 60)
    for naam, tekst, goed in regels:
        print("  %-4s %-30s %s" % ("ok" if goed else "MIS", naam, tekst))
    fout = [r for r in regels if not r[2]]
    print("-" * 60)
    print("%d van %d goed" % (len(regels) - len(fout), len(regels)))
    # De oorzaak bovenaan de run in GitHub, zonder het log te openen (8D bewaking, 02-11-2026).
    for naam, tekst, _ in fout:
        print("::error title=Bewaking: %s::%s" % (naam, tekst))
    samenvatting = os.environ.get("GITHUB_STEP_SUMMARY")
    if samenvatting:
        with open(samenvatting, "a", encoding="utf-8") as f:
            f.write("### Bewaking: %d van %d goed\n\n" % (len(regels) - len(fout), len(regels)))
            for naam, tekst, _ in fout:
                f.write("- **MIS** %s: %s\n" % (naam, tekst))
    # Niet gecontroleerd: de laatste back-up op Backblaze (TT-496, nog niet gebouwd).
    return 1 if fout else 0


if __name__ == "__main__":
    sys.exit(main())
