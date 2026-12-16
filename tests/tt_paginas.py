#!/usr/bin/env python3
"""
TT PAGINA'S — één pagina per instrument, gemaakt uit index.html (TT-472 fase C).

Besluit Ronald 14-12-2026: "ja, doe maar" (elk instrument een eigen adres, de
startpagina per instrument) en "doe maar overal ja" (stap 1: de vier pagina's,
vast op het instrument). Een instrument krijgt een pagina zodra er 3 muzikanten
zijn (14-12-2026: drummer 9, gitarist 9, bassist 6, zanger 3).

Elke pagina is index.html met alleen deze verschillen: titel, beschrijving,
canonical en de kaartjes voor delen (og, twitter); data-instrument op
#view-landing (core.js: landingVast(), geen wisselen); het woord en de regel
onder de foto. Eén bron: wijzigt index.html, dan maakt dit script de pagina's
opnieuw. Monitor A16 en testblok 196 zakken als een pagina afwijkt.

Gebruik:
  python3 tests/tt_paginas.py <map>            # maakt de pagina's in <map>
  python3 tests/tt_paginas.py --controle <map> # 0 = de pagina's kloppen
"""
import os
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
LANDING = '<div class="app-view active" id="view-landing">'
WOORD = '<span class="landing-woord" id="landingWoord">gitarist</span>'
REGEL = '<p class="landing-waarvoor" id="landingWaarvoor">Voor een jam op zondag.</p>'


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
    s = vervang(s, LANDING, LANDING[:-1] + ' data-instrument="%s">' % woord, 1)
    s = vervang(s, WOORD, WOORD.replace(">gitarist<", ">%s<" % woord), 1)
    s = vervang(s, REGEL, REGEL.replace(">Voor een jam op zondag.<", ">%s<" % regel), 1)
    return s


def lees(pad):
    with open(pad, encoding="utf-8", newline="") as f:
        return f.read()


def alle(index):
    return {bestandsnaam(w): pagina(index, w, m, r) for w, m, r in INSTRUMENTEN}


def main(args):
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
