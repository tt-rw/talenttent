#!/usr/bin/env python3
"""
TT OPROEPEN — de lopende oproepen op de pagina per instrument (TT-472).

Besluiten Ronald 29-12-2026: "ad 1. ja" (oproepen zonder naam, foto en eigen
tekst in Google), "ja" (het beeld van de zangerpagina) en "zorg wel dat alle
zanger oproepen zichtbaar worden en niet allen de huidige".

`.github/workflows/static.yml` draait dit script bij elke publicatie, vóór
tt_indexnow.py. Het haalt het prikbord op zoals een bezoeker zonder account
het ziet, en vervangt op elke pagina per instrument met minstens één oproep
de tweede pagina door die oproepen. Zonder oproep blijft de vaste tekst uit
tests/tt_paginas.py staan. De bestanden in de repo veranderen niet: alleen
wat GitHub publiceert.

Wat nooit op de pagina komt: een naam (ook niet van een band), een foto, een
eigen tekst (ook geen plaats of genre buiten de vaste lijst), een leeftijd, en elke oproep van iemand onder de 16 of van een
band met een lid onder de 16. Is een leeftijd onbekend, dan ook niet.

Gebruik:
  python3 tests/tt_oproepen.py <map>
Afsluitcode 1 als het prikbord niet te lezen is; de pagina's zijn dan
ongewijzigd, en static.yml publiceert gewoon door.
"""
import datetime
import html
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tt_indexnow  # noqa: E402
import tt_paginas  # noqa: E402

# Welke instrumenten van een oproep horen bij welke pagina.
HOORT_BIJ = {
    "drummer": {"Drums"},
    "gitarist": {"Akoestische gitaar", "Elektrische gitaar"},
    "bassist": {"Basgitaar"},
    "zanger": {"Zang", "Achtergrondzang"},
}
# Gelijk aan PB_SPELER in prikbord.js (blok 221 van de testset vergelijkt ze).
SPELER = {
    "Achtergrondzang": "achtergrondzanger", "Akoestische gitaar": "gitarist", "Basgitaar": "bassist",
    "Cello": "cellist", "Conga / Bongo": "percussionist", "DJ / Electronica": "DJ", "Drums": "drummer",
    "Elektrische gitaar": "gitarist", "Keyboard": "toetsenist", "Mondharmonica": "mondharmonicaspeler",
    "Percussie overig": "percussionist", "Piano": "pianist", "Saxofoon": "saxofonist",
    "Songwriting": "songwriter", "Tamboerijn": "percussionist", "Trompet": "trompettist",
    "Ukulele": "ukulelespeler", "Viool": "violist", "Zang": "zanger",
}
DOELEN = {"band": "Band", "jammen": "Jammen", "invallen": "Invallen", "projecten": "Projecten"}
# Gelijk aan GENRES in utils.js (blok 221 vergelijkt ze); een ander genre komt niet op de pagina.
GENRES = {"Blues", "Country", "Electronic", "Folk / Akoestisch", "Funk", "Hip-hop", "Indie", "Jazz", "Klassiek",
          "Metal", "Pop", "Punk", "R&B / Soul", "Reggae", "Rock"}
MAANDEN = ("januari februari maart april mei juni juli augustus september oktober november december").split()
DELFT = (52.0116, 4.3571)
STRAAL = 25
SECTIE = re.compile(r'<section class="landing-wat[^"]*".*?</section>', re.S)
LINKREGEL = re.compile(r'<p class="landing-gezocht">.*?</p>', re.S)


def database():
    """(adres, openbare sleutel) uit core.js: de echte site leest productie, de testsite test."""
    core = tt_paginas.lees(os.path.join(tt_indexnow.MAP, "core.js"))
    naam = "TT_DB_PRODUCTIE" if tt_indexnow.echt() else "TT_DB_TEST"
    blok = re.search(r"const %s = \{(.*?)\};" % naam, core, re.S).group(1)
    url, sleutel = (re.search(r"%s: '([^']+)'" % k, blok).group(1) for k in ("url", "key"))
    return os.environ.get("TT_OPROEPEN_BASIS") or url, sleutel


def vraag(pad, inhoud=None):
    """Een vraag aan de database zoals een bezoeker zonder account hem stelt; drie pogingen."""
    basis, sleutel = database()
    for poging in range(3):
        try:
            verzoek = urllib.request.Request(basis + "/rest/v1/" + pad, data=json.dumps(inhoud).encode("utf-8") if inhoud else None, headers={
                "apikey": sleutel, "Content-Type": "application/json", "User-Agent": "TalentTent-oproepen/1.0"})
            with urllib.request.urlopen(verzoek, timeout=20) as r:
                uit = json.loads(r.read().decode("utf-8"))
            if not isinstance(uit, list):
                raise ValueError("geen lijst")
            return uit
        except Exception:  # noqa: BLE001 — de laatste poging geeft de fout door
            if poging == 2:
                raise
            time.sleep(float(os.environ.get("TT_OPROEPEN_WACHT", "5")))


def prikbord(lat=None, lng=None, straal=100):
    return vraag("rpc/tt_prikbord", {"p_lat": lat, "p_lng": lng, "p_straal_km": straal})


def echte_plaats(tekst):
    """De plaats van een oproep is vrij getypt. Alleen een plaats uit de lijst met postcodes
    (zoals resolveCityDisplayName in postcode.js) komt op de pagina, iets anders niet."""
    tekst = (tekst or "").strip()
    if tekst in ("Den Haag", "Den Bosch"):  # zo toont de app ze; in de lijst heten ze anders (CITY_NAME_EXCEPTIONS)
        return tekst
    if not re.fullmatch(r"[^\W\d_][^\W\d_ '’.()-]*(?:[ '’.()-]+[^\W\d_]+)*\.?\)?|['’][st][- ][^\W\d_ '’-]+(?:[ -][^\W\d_]+)*", tekst) or len(tekst) > 40:
        return ""
    patroon = '"%s"' % tekst
    pad = "postcode_cache?" + urllib.parse.urlencode({
        "select": "city", "or": "(city.ilike.%s,alternatieve_schrijfwijzen.ilike.%s)" % (patroon, patroon), "limit": "1"})
    return tekst if vraag(pad) else ""


def mag(o):
    """Alleen van 16 en ouder; bij een band telt het jongste lid. Onbekend is nee."""
    jongste = o.get("leden_min") if o.get("band_id") else o.get("leeftijd")
    if o.get("band_id") and o.get("leeftijd") is not None:
        jongste = min(jongste, o["leeftijd"]) if jongste is not None else None
    return jongste is not None and int(jongste) >= 16


def wanneer(o):
    return datetime.datetime.fromisoformat((o.get("verlengd_op") or o["geplaatst_op"]).replace("Z", "+00:00"))


def datum(o, dag):
    d = wanneer(o)
    try:
        from zoneinfo import ZoneInfo
        d = d.astimezone(ZoneInfo("Europe/Amsterdam"))
    except Exception:  # noqa: BLE001 — zonder tijdzonetabel: UTC
        pass
    jaar = "" if str(d.year) == dag[:4] else " %d" % d.year
    return "%d %s%s" % (d.day, MAANDEN[d.month - 1], jaar)


def speler(instrument, vorm=None):
    naam = SPELER.get(instrument, "muzikant")
    if instrument in ("Zang", "Achtergrondzang"):
        if vorm == "zangeres":
            return naam + "es"
        if vorm == "beide":
            return "%s of %ses" % (naam, naam)
    return naam


def opsomming(delen):
    return delen[0] if len(delen) == 1 else ", ".join(delen[:-1]) + " en " + delen[-1]


def hoofdletter(s):
    return s[:1].upper() + s[1:]


def wie(o):
    return "Band" if o.get("band_id") else hoofdletter(speler(o.get("plaatser_instrument")))


def genres(o):
    g = [x for x in o.get("genres") or [] if x in GENRES][:3]
    return opsomming(g[:1] + [x if x.startswith("R&B") else x[:1].lower() + x[1:] for x in g[1:]]) if g else ""


def kaart(o, titel, dag):
    doel = hoofdletter(opsomming([DOELEN[d] for d in o.get("doelen") or [] if d in DOELEN] or [""]).lower())
    regel = " · ".join(x for x in (o.get("plaats"), genres(o), doel) if x)
    e = html.escape
    nr = e(re.sub(r"[^0-9A-Za-z-]", "", str(o["id"])))
    return ('<li><a class="landing-oproep" href="./#prikbord/%s" onclick="if(window.pbOpenVanLink){event.preventDefault();'
            'pbOpenVanLink(\'%s\')}"><b>%s</b><span>%s</span><em>%s</em></a></li>'
            % (nr, nr, e(titel), e(regel), e(datum(o, dag))))


def gezochte(o, woord):
    """Wat deze oproep op deze pagina zoekt, of None."""
    eigen = [i for i in o.get("instrumenten") or [] if i in HOORT_BIJ[woord]]
    if eigen:
        # zang_vorm hoort bij Zang en Achtergrondzang; twee gitaren blijven één gitarist
        return opsomming(list(dict.fromkeys(speler(i, o.get("zang_vorm")) for i in eigen)))
    return "muzikanten" if o.get("elk_instrument") else None


def sectie(oud, woord, alle, dichtbij, dag):
    """De tweede pagina met oproepen, of None als er voor dit instrument geen is."""
    alle = sorted(alle, key=wanneer, reverse=True)
    zoekt = [(o, gezochte(o, woord)) for o in alle if o.get("soort") == "gezocht"]
    zoekt = [(o, w) for o, w in zoekt if w]
    # Wie zelf iets zoekt: iedereen met dit instrument, daarna de anderen die een band zoeken.
    vrij = [o for o in alle if o.get("soort") == "beschikbaar"]
    eigen = [o for o in vrij if set(o.get("instrumenten") or []) & HOORT_BIJ[woord]]
    anderen = [o for o in vrij if o not in eigen and "band" in (o.get("doelen") or [])]
    telt = [o for o, _w in zoekt] + eigen
    if not telt:
        return None
    n = len(telt)
    aantal = "<b>%d %s</b>" % (n, "oproep" if n == 1 else "oproepen")
    nabij = sum(o["id"] in dichtbij for o in telt)
    if nabij == n:
        waar = " in en rond %s." % tt_paginas.PLAATSEN
    elif nabij:
        waar = ", ook in en rond %s." % tt_paginas.PLAATSEN
    else:
        waar = " in Nederland."
    regels = ['<section class="landing-wat landing-oproepen" aria-label="Oproepen">',
              '    <h2 class="landing-wat-kop">%s gezocht</h2>' % hoofdletter(woord),
              '    <p class="landing-oproep-zin">%s%s</p>' % (aantal, waar)]
    if zoekt:
        regels += ['    <ul class="landing-oproep-lijst">'] + [
            "      " + kaart(o, "%s zoekt %s" % (wie(o), w), dag) for o, w in zoekt] + ["    </ul>"]
    regels += ['    <button class="btn btn-primary landing-wat-knop" onclick="openPrikbordVanuitBericht(\'alle\')">Bekijk de oproepen</button>']
    if vrij_lijst := eigen + anderen:
        regels += ['    <h3 class="landing-oproep-kop">Ook beschikbaar</h3>' if zoekt else '    <h3 class="landing-oproep-kop">Beschikbaar</h3>',
                   '    <ul class="landing-oproep-lijst">']
        regels += ["      " + kaart(o, hoofdletter(opsomming(list(dict.fromkeys(
            speler(i, o.get("zang_vorm")) for i in o.get("instrumenten") or [o.get("plaatser_instrument")])))), dag) for o in vrij_lijst]
        regels += ["    </ul>"]
    regels += ['    <h3 class="landing-oproep-kop">Nog nooit in een band %s?</h3>' % ("gezongen" if woord == "zanger" else "gespeeld"),
               '    <p class="landing-oproep-zin">Geeft niet. TalentTent is er ook voor beginners.</p>',
               '    <button class="btn btn-ghost landing-wat-knop" onclick="showView(\'register\')">Doe mee</button>',
               "    " + LINKREGEL.search(oud).group(0),
               "  </section>"]
    return "\n".join(regels)


def kaart_bij(map_, woorden, nieuwste):
    """De datum in sitemap.xml: een pagina met oproepen is minstens zo nieuw als de nieuwste oproep."""
    pad = os.path.join(map_, "sitemap.xml")
    tekst = tt_paginas.lees(pad)
    for w in woorden:
        tekst = re.sub(r"(<loc>%s%s-gezocht</loc>\s*<lastmod>)([^<]+)" % (re.escape(tt_paginas.ADRES), w),
                       lambda m: m.group(1) + max(m.group(2), nieuwste), tekst)
    with open(pad, "w", encoding="utf-8", newline="") as f:
        f.write(tekst)


def main(args):
    map_ = args[0] if args else "."
    dag = tt_paginas.vandaag()
    try:
        alle = [o for o in prikbord() if mag(o)]
        plaatsen = {p: echte_plaats(p) for p in {o.get("plaats") for o in alle}}
        for o in alle:
            o["plaats"] = plaatsen[o.get("plaats")]
        dichtbij = {o["id"] for o in prikbord(DELFT[0], DELFT[1], STRAAL)}
        nieuw = {}
        for woord, _m, _r in tt_paginas.INSTRUMENTEN:
            pad = os.path.join(map_, tt_paginas.bestandsnaam(woord))
            tekst = tt_paginas.lees(pad)
            oud = SECTIE.findall(tekst)
            if len(oud) != 1:
                raise ValueError("%s: %d keer pagina 2, verwacht 1" % (pad, len(oud)))
            s = sectie(oud[0], woord, alle, dichtbij, dag)
            if s:
                nieuw[pad] = (woord, tekst.replace(oud[0], s), s.count('class="landing-oproep"'))
    except Exception as e:  # noqa: BLE001 — de pagina's houden hun vaste tekst
        print("::warning title=Oproepen op de instrumentpagina's::niet opgehaald (%s); de vaste tekst blijft staan" % type(e).__name__)
        return 1
    for pad, (woord, tekst, n) in nieuw.items():
        with open(pad, "w", encoding="utf-8", newline="") as f:
            f.write(tekst)
        print("%s: %d oproepen" % (woord, n))
    if nieuw:
        kaart_bij(map_, [w for w, _t, _n in nieuw.values()], max(wanneer(o) for o in alle).date().isoformat())
    if not nieuw:
        print("geen oproepen voor een pagina per instrument")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
