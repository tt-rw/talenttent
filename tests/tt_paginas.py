#!/usr/bin/env python3
"""
TT PAGINA'S — één pagina per instrument, gemaakt uit index.html (TT-472 fase C).

Besluit Ronald 14-12-2026: "ja, doe maar" (elk instrument een eigen adres, de
startpagina per instrument) en "doe maar overal ja" (stap 1: de vier pagina's,
vast op het instrument). Een instrument krijgt een pagina zodra er 3 muzikanten
zijn (14-12-2026: drummer 9, gitarist 9, bassist 6, zanger 3).

Elke pagina is index.html met alleen deze verschillen: titel, beschrijving,
canonical en de kaartjes voor delen (og, twitter); data-instrument op
#view-landing (core.js: landingVast(), geen wisselen); de kop, de regel
onder de foto en de knop; op pagina 2 de kop, de eerste regel van de lijst (vaste tekst per
instrument, besluit Ronald 19-12-2026) en de regel met de links naar de andere drie
instrumentpagina's (besluiten Ronald 20-12-2026). Eén bron: wijzigt index.html, dan
maakt dit script de pagina's opnieuw. Monitor A16 en testblok 196 zakken als een
pagina afwijkt.

Gebruik:
  python3 tests/tt_paginas.py <map>            # maakt de pagina's in <map>
  python3 tests/tt_paginas.py --controle <map> # 0 = de pagina's kloppen
  python3 tests/tt_paginas.py --kaart <map> <vorige map>
      # sitemap.xml in <map> opnieuw, met per pagina de datum van de laatste
      # wijziging (lastmod): vandaag als de pagina anders is dan in <vorige map>
      # (een verse kloon van productie), anders de datum uit de vorige sitemap.

De datum in de paginalijst (TT-472, besluit Ronald 18-12-2026: "ad 1.3. ja";
richtlijn 3 van Bing): Bing ziet zo welke pagina veranderde, en wanneer. De
datum is de dag van de levering; live komt hij in de nacht erna of later.
"""
import datetime
import os
import re
import sys

PLAATSEN = "Delft, Den Haag en Rijswijk"

# (woord in LANDING_WOORDEN, meervoud, regel onder de foto uit LANDING_WOORDEN)
INSTRUMENTEN = [
    ("drummer", "drummers", "Voor een stabiele basis van je band."),
    ("gitarist", "gitaristen", "Voor een jam op zondag."),
    ("bassist", "bassisten", "Om samen te oefenen."),
    ("zanger", "zangers", "Voor eigen nummers."),
]

TITEL = "TalentTent — Waar muzikanten elkaar vinden"
BESCHRIJVING = ("Muzikant zoeken? Zoek je een drummer, gitarist, bassist of zanger? "
                "Vind muzikanten en bands bij jou in de buurt, voor jams, repetities en optredens.")
ADRES = "https://talenttent.org/"
LANDING = '<div class="app-view active" id="view-landing" data-meting="maak-samen-muziek">'
# De kop, de regel en de knop van de startpagina (TT-770, besluit Ronald 25-12-2026). Een
# instrumentpagina houdt "Zoek een <instrument>", zijn eigen regel en "Zoek muzikanten".
KOP = 'Maak samen<br><span class="landing-woord" id="landingWoord">muziek.</span>'
KOP_WOORD = 'Zoek een<br><span class="landing-woord" id="landingWoord">%s</span>'
REGEL = '<p class="landing-waarvoor" id="landingWaarvoor">Vind hier muzikanten bij jou in de buurt.</p>'
KNOP = '>Kijk wie er speelt</button>'

# Pagina 2: een vaste eigen tekst per instrument, zodat Google en Bing de pagina niet
# als kopie van de startpagina zien (TT-472; besluit Ronald 19-12-2026: "ja", op het
# beeld van de vaste tekst; daarna "ja" op "alleen de vaste tekst"). Vast: geen getal
# en geen stijlen per nacht. Sinds 20-12-2026 (besluiten Ronald: "ad 1. B, zonder
# onderregel.") geen zin onder de kop. Sinds 25-12-2026 staan de plaatsen in de kop van
# pagina 2 (besluit Ronald: "hou het voorlopig maar op denhaag, delft en rijswijk." en
# "ad 1. ja."; vervangt "ja, weglaten." van 20-12-2026). Heroverwegen op 25-02-2027.
KOP_WAT = '<h2 class="landing-wat-kop">Wij maken muziek.<br>Doe je mee?</h2>'
KOP_PLAATSEN = "in Delft, Den Haag<br>of Rijswijk?"
EERSTE_WAT = '>Ontdek muzikanten in je buurt</li>'


def gezocht(eigen=None):
    """De regel met de links naar de instrumentpagina's (TT-472, besluiten Ronald 20-12-2026:
    "ad 1. ja. ondanks de huisstijl. we moeten wel." en "hou de tekst op 1 regel."). Op de
    startpagina alle vier; op een instrumentpagina de andere drie, met "ook"."""
    links = ['<a href="%s-gezocht">%s</a>' % (w, w) for w, _m, _r in INSTRUMENTEN if w != eigen]
    begin = "Zoek je ook een " if eigen else "Zoek je een "
    return '<p class="landing-gezocht">%s%s of %s?</p>' % (begin, ", ".join(links[:-1]), links[-1])


def kop_wat(woord):
    """De kop van pagina 2 op een instrumentpagina, op drie regels."""
    return "%s gezocht<br>%s" % (woord.capitalize(), KOP_PLAATSEN)


def bestandsnaam(woord):
    return woord + "-gezocht.html"


def titel(woord):
    return "%s gezocht in %s — TalentTent" % (woord.capitalize(), PLAATSEN)


def beschrijving(woord, meervoud):
    # Ronald 14-12-2026: "haal 13 jaar maar weg. ik denk dat een 13 jarige zich ook
    # aangesproken voelt als beginner." (beeld v4 van de teksten in Google)
    return ("%s gezocht? Vind %s in %s voor jams, repetities en optredens. "
            "Van beginner tot gevorderd." % (woord.capitalize(), meervoud, PLAATSEN))


def vervang(tekst, oud, nieuw, aantal):
    if tekst.count(oud) != aantal:
        raise SystemExit("tt_paginas: %r staat %d keer in index.html, verwacht %d"
                         % (oud[:70], tekst.count(oud), aantal))
    return tekst.replace(oud, nieuw)


def pagina(index, woord, meervoud, regel):
    t, b = titel(woord), beschrijving(woord, meervoud)
    adres = ADRES + woord + "-gezocht"
    s = index
    s = vervang(s, "<title>%s</title>" % TITEL, "<title>%s</title>" % t, 1)
    s = vervang(s, 'content="%s"' % TITEL, 'content="%s"' % t, 2)          # og, twitter
    s = vervang(s, 'content="%s"' % BESCHRIJVING, 'content="%s"' % b, 3)   # description, og, twitter
    s = vervang(s, '<link rel="canonical" href="%s">' % ADRES,
                '<link rel="canonical" href="%s">' % adres, 1)
    s = vervang(s, '<meta property="og:url" content="%s">' % ADRES,
                '<meta property="og:url" content="%s">' % adres, 1)
    s = vervang(s, LANDING, '<div class="app-view active" id="view-landing" data-instrument="%s">' % woord, 1)
    s = vervang(s, KOP, KOP_WOORD % woord, 1)
    s = vervang(s, REGEL, '<p class="landing-waarvoor" id="landingWaarvoor">%s</p>' % regel, 1)
    s = vervang(s, KNOP, '>Zoek muzikanten</button>', 1)
    s = vervang(s, KOP_WAT, '<h2 class="landing-wat-kop">%s</h2>' % kop_wat(woord), 1)
    s = vervang(s, EERSTE_WAT, '>Ontdek %s in je buurt</li>' % meervoud, 1)
    s = vervang(s, gezocht(), gezocht(woord), 1)
    return s


def lees(pad):
    with open(pad, encoding="utf-8", newline="") as f:
        return f.read()


def alle(index):
    return {bestandsnaam(w): pagina(index, w, m, r) for w, m, r in INSTRUMENTEN}


def adressen():
    """(adres in de paginalijst, bestand) voor de startpagina en elke pagina per instrument."""
    return [(ADRES, "index.html")] + [(ADRES + w + "-gezocht", bestandsnaam(w)) for w, _m, _r in INSTRUMENTEN]


def vandaag():
    try:
        from zoneinfo import ZoneInfo
        return datetime.datetime.now(ZoneInfo("Europe/Amsterdam")).date().isoformat()
    except Exception:  # noqa: BLE001 — zonder tijdzonetabel: de datum van de machine
        return datetime.date.today().isoformat()


def datums(kaart):
    """{adres: lastmod} uit de tekst van een sitemap.xml."""
    uit = {}
    for blok in re.findall(r"<url>(.*?)</url>", kaart, re.S):
        loc = re.search(r"<loc>([^<]+)</loc>", blok)
        mod = re.search(r"<lastmod>([^<]+)</lastmod>", blok)
        if loc:
            uit[loc.group(1)] = mod.group(1) if mod else None
    return uit


def kaart(map_, vorige, dag=None):
    """De tekst van sitemap.xml voor <map>, met lastmod per pagina."""
    dag = dag or vandaag()
    oud_pad = os.path.join(vorige, "sitemap.xml")
    oud = datums(lees(oud_pad)) if os.path.exists(oud_pad) else {}
    regels = ['<?xml version="1.0" encoding="UTF-8"?>',
              '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for adres, naam in adressen():
        nu, toen = os.path.join(map_, naam), os.path.join(vorige, naam)
        gelijk = os.path.exists(toen) and lees(nu) == lees(toen)
        mod = oud.get(adres) if gelijk and oud.get(adres) else dag
        regels += ["  <url>", "    <loc>%s</loc>" % adres, "    <lastmod>%s</lastmod>" % mod, "  </url>"]
    return "\n".join(regels + ["</urlset>", ""])


def kaart_fouten(tekst, dag=None):
    """Lege lijst als elke pagina in de paginalijst staat met een geldige datum, niet na vandaag."""
    dag = dag or vandaag()
    d = datums(tekst)
    fout = []
    for adres, _naam in adressen():
        mod = d.get(adres, "ontbreekt")
        if mod == "ontbreekt":
            fout.append("%s staat niet in sitemap.xml" % adres)
        elif not mod or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", mod) or mod > dag:
            fout.append("%s: datum %r" % (adres, mod))
    fout += ["%s hoort niet in sitemap.xml" % a for a in d if a not in dict(adressen())]
    return fout


def main(args):
    if args and args[0] == "--kaart":
        if len(args) != 3:
            print("Gebruik: tt_paginas.py --kaart <map> <vorige map>")
            return 2
        tekst = kaart(args[1], args[2])
        with open(os.path.join(args[1], "sitemap.xml"), "w", encoding="utf-8", newline="") as f:
            f.write(tekst)
        print(tekst, end="")
        return 0
    controle = bool(args) and args[0] == "--controle"
    map_ = (args[1] if len(args) > 1 else ".") if controle else (args[0] if args else ".")
    paginas = alle(lees(os.path.join(map_, "index.html")))
    if controle:
        fout = [n for n, s in paginas.items()
                if not os.path.exists(os.path.join(map_, n)) or lees(os.path.join(map_, n)) != s]
        if fout:
            print("Pagina per instrument wijkt af of ontbreekt: " + ", ".join(fout))
            return 1
        print("De %d pagina's per instrument zijn gelijk aan index.html." % len(paginas))
        return 0
    for naam, s in paginas.items():
        with open(os.path.join(map_, naam), "w", encoding="utf-8", newline="") as f:
            f.write(s)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
