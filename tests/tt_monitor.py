#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
TT MONITOR — vaste onderhoudscontrole van The Talent Tent.

Doel: elke sessie in een paar seconden vaststellen of de repo nog klopt met
de afspraken in de projectinstructies, zonder dat iemand iets hoeft na te
lopen. Dit is de tegenhanger van `tests/tt_tests.py`: die toetst gedrag tegen
de stub, dit toetst de repo zelf.

Draaien vanuit de hoofdmap van de repo:   python3 tests/tt_monitor.py
Afsluitcode 0 = geen enkel punt. Afsluitcode 1 = er staat iets open.

Vaste regel: elke controle die hier staat, meet iets dat een mens anders moet
onthouden. Een controle die valse meldingen geeft, hoort hier niet - die kost
meer vertrouwen dan hij oplevert. Zakt een controle, dan is dat een vraag:
of de code klopt niet, of de regel klopt niet (projectinstructies §2, regel 11).
"""

import os
import re
import sys
import hashlib
import subprocess
import unicodedata

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ---------------------------------------------------------------- vaste feiten
# Deze lijsten komen uit de projectinstructies. Wijzigt de app, dan wijzigt
# dit mee - en dan is dat een bewuste handeling, geen sluipend verschil.

BINDENDE_SCRIPTVOLGORDE = [
    "core.js", "utils.js", "veiligheid.js", "auth.js", "postcode.js",
    "wizard.js", "ouder.js", "search.js", "musicians.js", "bands.js",
    "messages.js", "push.js", "modals-shared.js", "prikbord.js",
]

VERWACHTE_VIEWS = [
    "landing", "auth", "register", "profieltegels", "search", "myprofile",
    "bands", "messages", "about", "privacy", "terms", "gedragscode",
    "instellingen", "reset", "toestemming", "profiel",
]

# Documenten die in het claude.ai-project horen, niet in de repo (§8).
PROJECTDOCUMENTEN = [
    "huisstijl-en-consistentie", "app-first-toetslijst",
    "testprotocol-regressiepreventie", "zoekfunctienaslagwerk", "actielijst",
    # De stand staat sinds 08-11-2026 in open.md, afgesloten.md en tickets/.
    "open.md", "afgesloten.md", "tickets",
]

# Typografische tekens die de huisstijl uitdrukkelijk toestaat (§11).
TOEGESTANE_TEKENS = set("✕→★✓⋯←↑↓·—–…‹›«»×÷±°•§¶‘’“”€≥≤≠″′")

punten = []   # (code, tekst)
regels = []   # (blok, naam, goed)


def lees(naam):
    pad = os.path.join(REPO, naam)
    if not os.path.exists(pad):
        return ""
    with open(pad, encoding="utf-8", errors="replace") as f:
        return f.read()


def zonder_commentaar(tekst, css=False):
    """Haalt commentaar weg. Een regel die alleen in een toelichting staat,
    is geen regel in de code - anders meldt de monitor zijn eigen geschiedenis."""
    tekst = re.sub(r"/\*.*?\*/", " ", tekst, flags=re.S)
    if not css:
        tekst = re.sub(r"(?m)^\s*//[^\n]*", " ", tekst)
        tekst = re.sub(r"<!--.*?-->", " ", tekst, flags=re.S)
    return tekst


def toets(blok, naam, goed, code=None, uitleg=None):
    regels.append((blok, naam, goed))
    if not goed and uitleg:
        punten.append((code or blok, uitleg))
    return goed


def kort(lijst, maximaal=8):
    lijst = sorted(lijst)
    if len(lijst) <= maximaal:
        return ", ".join(lijst)
    return ", ".join(lijst[:maximaal]) + " ... (%d totaal)" % len(lijst)


# ============================================================ A - repo-integriteit

def blok_a():
    html = lees("index.html")

    # A1 - de scriptvolgorde is bindend (§7)
    # TT-483: supabase.js (bibliotheek, vaste versie) staat vóór de app-scripts
    # en telt niet mee in de bindende volgorde van de eigen scripts.
    gevonden = [f for f in re.findall(r'<script src="([a-z-]+\.js)\?v=', html)
                if f != "supabase.js"]
    toets("A", "scriptvolgorde gelijk aan de bindende volgorde",
          gevonden == BINDENDE_SCRIPTVOLGORDE, "A1",
          "scriptvolgorde wijkt af. Gevonden: %s" % " · ".join(gevonden))

    # A2 - elk eigen script draagt een cachebuster
    zonder = re.findall(r'<script src="((?!https?:)[^"?]+\.js)"', html)
    toets("A", "elk eigen script draagt een ?v=-achtervoegsel",
          not zonder, "A2", "script zonder ?v=: %s" % ", ".join(zonder))

    # A3 - elk JS-bestand is syntactisch geldig
    if subprocess.call(["which", "node"], stdout=subprocess.DEVNULL,
                       stderr=subprocess.DEVNULL) == 0:
        stuk = []
        for js in BINDENDE_SCRIPTVOLGORDE:
            pad = os.path.join(REPO, js)
            if not os.path.exists(pad):
                stuk.append("%s ontbreekt" % js)
                continue
            if subprocess.call(["node", "--check", pad],
                               stdout=subprocess.DEVNULL,
                               stderr=subprocess.DEVNULL) != 0:
                stuk.append(js)
        toets("A", "elk JS-bestand doorstaat node --check",
              not stuk, "A3", "syntaxfout in: %s" % ", ".join(stuk))
    else:
        toets("A", "elk JS-bestand doorstaat node --check (node ontbreekt)", True)

    # A4 - alle zestien views staan er, geen onbekende (§9)
    # 22-09-2026 (TT-42): veertien werd vijftien met view-toestemming, de
    # goedkeuringspagina van een ouder. 06-10-2026 (TT-410b): zestien met
    # view-profiel, het muzikantprofiel als eigen scherm.
    aanwezig = set(re.findall(r'id="view-([a-z]+)"', html))
    mist = [v for v in VERWACHTE_VIEWS if v not in aanwezig]
    extra = sorted(aanwezig - set(VERWACHTE_VIEWS))
    toets("A", "alle zestien views aanwezig, geen onbekende",
          not mist and not extra, "A4",
          "views missen: %s; onbekend: %s" % (mist or "-", extra or "-"))

    # A5 - geen JS-bestand dat niemand laadt
    op_schijf = {f for f in os.listdir(REPO) if f.endswith(".js")}
    # TT-452 (09-10-2026): sw.js is de service worker. De browser laadt hem
    # zelf, niet index.html; hij hoort dus niet in de scriptvolgorde.
    # TT-483 (21-10-2026): supabase.js is de bibliotheek supabase-js, vaste
    # versie in de repo. index.html laadt hem vóór de scriptvolgorde.
    wees = op_schijf - set(BINDENDE_SCRIPTVOLGORDE) - {"sw.js", "supabase.js"}
    toets("A", "geen onbekend JS-bestand in de hoofdmap",
          not wees, "A5", "wordt door niets geladen: %s" % kort(wees))

    # A6 - niets met het voorvoegsel _niet-uploaden- (§2.6a)
    fout = []
    for wortel, mappen, bestanden in os.walk(REPO):
        mappen[:] = [m for m in mappen if m != ".git"]
        fout += [b for b in bestanden if b.startswith("_niet-uploaden")]
    toets("A", "geen _niet-uploaden-bestand in de repo",
          not fout, "A6", "hoort niet in de repo: %s" % kort(fout))

    # A7 - geen projectdocument in de repo. Alles hier is publiek (§8).
    dubbel = [b for b in os.listdir(REPO)
              if any(b.lower().startswith(d) for d in PROJECTDOCUMENTEN)]
    toets("A", "geen projectdocument in de repo",
          not dubbel, "A7",
          "hoort in het claude.ai-project, niet in de publieke repo: %s"
          % kort(dubbel))

    # A8 - geen geheim in de repo. De anon-sleutel hoort er wel: die is publiek.
    verdacht = []
    patronen = [
        (r"-----BEGIN [A-Z ]*PRIVATE KEY", "private key"),
        (r"\bsk-[A-Za-z0-9]{20,}", "api-sleutel"),
        (r"[\"'][Ss]ervice[_-]?[Rr]ole[\"']\s*:", "service_role-toewijzing"),
        (r"eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]*service_role", "service-key"),
    ]
    for b in sorted(os.listdir(REPO)):
        if not b.endswith((".js", ".html", ".json", ".txt", ".sql")):
            continue
        inhoud = lees(b)
        for patroon, wat in patronen:
            if re.search(patroon, inhoud):
                verdacht.append("%s in %s" % (wat, b))
    toets("A", "geen geheime sleutel in de repo",
          not verdacht, "A8", kort(verdacht))

    # A9 - TT-483 deel b (03-11-2026, besluit Ronald): de regel die laden en
    # versturen begrenst, staat als eerste in de kop, zonder code van buiten.
    kop = html[:html.find("</head>")]
    m = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)">', kop)
    regel = m.group(1) if m else ""
    toets("A", "de regel (Content-Security-Policy) staat vóór het eerste script",
          bool(m) and m.start() < kop.find("<script")
          and "script-src 'self' 'unsafe-inline';" in regel and "*" not in regel,
          "A9", "de regel ontbreekt, staat te laat of laat code van buiten toe")

    # A10 - TT-615 (besluit Ronald 15-11-2026: "ja en ja"): in de repo staat de
    # code zonder uitleg voor ontwikkelaars; de bron met uitleg staat in de
    # gedeelde map. Omzetten van een repo-bestand verandert dus niets meer.
    import importlib.util
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location(
        "tt_omzetten", os.path.join(REPO, "tests", "tt_omzetten.py"))
    om = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(om)
    nog = [b for b in sorted(os.listdir(REPO))
           if b.endswith(om.OMZETTEN) and b not in om.NOOIT and om.zet_om(b, lees(b)) != lees(b)]
    toets("A", "geen uitleg voor ontwikkelaars in de app-bestanden (TT-615)",
          not nog, "A10", "nog uitleg in: %s (lever de omgezette versie, tests/tt_omzetten.py)" % kort(nog))

    # A11 - TT-616: geen script met src in de kop (de bibliotheek hield daar het
    # eerste beeld tegen); supabase.js staat direct vóór core.js.
    srcs = re.findall(r'<script src="([a-z-]+\.js)\?v=', html)
    toets("A", "geen <script src> in de kop; supabase.js direct vóór core.js (TT-616)",
          not re.search(r"<script\s+src=", kop)
          and "supabase.js" in srcs and "core.js" in srcs
          and srcs.index("supabase.js") + 1 == srcs.index("core.js"),
          "A11", "een script in de kop, of de bibliotheek niet direct vóór core.js")

    # A12 - TT-618 (besluit Ronald 15-11-2026: "A"): geen cursief lettertype;
    # de telefoon zet de enige schuine tekst zelf schuin (40 kB per bezoeker).
    toets("A", "geen cursief lettertypebestand (TT-618)",
          not re.search(r"@font-face\s*\{[^}]*font-style:\s*italic", lees("styles.css"))
          and not any("italic" in b for b in os.listdir(REPO)),
          "A12", "een @font-face met font-style: italic of een cursief bestand")

    # A13 - TT-622 (besluit Ronald 20-11-2026, sessie 179: "ja"): de app
    # vraagt bij terugkomen alleen versie.txt. Daarin staat precies elk label
    # uit index.html: de src= van elk script en de href= van de stijl met ?v=,
    # één per regel, in dezelfde volgorde. Anders ziet niemand een nieuwe versie.
    ruw = lees("index.html")
    labels = [m.group(2) for m in re.finditer(
        r'(<script src|<link rel="stylesheet" href)="([^"]+\?v=[^"]+)"', ruw)]
    versie = lees("versie.txt").split("\n") if os.path.exists(os.path.join(REPO, "versie.txt")) else []
    versie = [x.strip() for x in versie if x.strip()]
    toets("A", "versie.txt noemt precies de ?v=-labels uit index.html (TT-622)",
          len(labels) >= 5 and versie == labels,
          "A13", "versie.txt ontbreekt of wijkt af van index.html: maak hem opnieuw uit de labels")


    # A14 - TT-718 (besluit Ronald 03-12-2026: "ad 2. ja"): een gewijzigd bestand
    # krijgt een nieuw ?v=-label. tests/tt_versies.txt noemt per label de SHA-256
    # van het bestand; een label met een andere inhoud dan vastgelegd zakt (zo bleef
    # utils.js op 02-12-2026 op zijn oude nummer), een label zonder regel ook.
    vast = {}
    for regel in lees(os.path.join("tests", "tt_versies.txt")).splitlines():
        delen = regel.split()
        if len(delen) == 2:
            vast[delen[0]] = delen[1]
    fout = []
    for label in labels:
        bestand = label.split("?")[0]
        pad = os.path.join(REPO, bestand)
        if not os.path.exists(pad):
            fout.append("%s ontbreekt" % bestand)
            continue
        with open(pad, "rb") as f:
            h = hashlib.sha256(f.read()).hexdigest()
        if label not in vast:
            fout.append("%s staat niet in tests/tt_versies.txt" % label)
        elif vast[label] != h:
            fout.append("%s is gewijzigd met het oude label" % label)
    toets("A", "elk gewijzigd bestand heeft een nieuw ?v=-label (TT-718)",
          len(labels) >= 5 and not fout,
          "A14", "nieuw label nodig of tests/tt_versies.txt bijwerken: %s" % kort(fout))

    # A15 - TT-734 (besluit Ronald 05-12-2026: "ad 1. ja"): een telefoon met de
    # app op het beginscherm haalt een nieuw icoon alleen op als de bestandsnaam
    # verandert; een ander ?v= alleen is niet genoeg (de T van augustus bleef
    # staan). tests/tt_versies.txt noemt per icoonbestand de SHA-256: een icoon
    # met een andere inhoud onder dezelfde naam zakt, een los icoonbestand ook.
    gebruikt = set(re.findall(r'(icon-[\w-]+\.png)', ruw + lees("manifest.json") + lees("sw.js")))
    fout = []
    for naam in sorted(gebruikt):
        pad = os.path.join(REPO, naam)
        if not os.path.exists(pad):
            fout.append("%s ontbreekt" % naam)
            continue
        with open(pad, "rb") as f:
            h = hashlib.sha256(f.read()).hexdigest()
        if vast.get(naam) != h:
            fout.append("%s heeft een andere inhoud dan vastgelegd: geef het icoon een nieuwe bestandsnaam" % naam)
    los = [b for b in os.listdir(REPO) if b.startswith("icon-") and b.endswith(".png") and b not in gebruikt]
    toets("A", "een nieuw app-icoon heeft een nieuwe bestandsnaam, geen los icoonbestand (TT-734)",
          len(gebruikt) >= 2 and not fout and not los,
          "A15", "icoon: %s" % kort(fout + ["%s wordt nergens gebruikt" % b for b in los]))

    # A16 - TT-472 fase C (besluit Ronald 14-12-2026: "ja, doe maar"): elke
    # pagina per instrument (drummer-gezocht.html …) is index.html met alleen
    # titel, beschrijving, canonical, het vaste woord en zijn regel anders.
    # Wijzigt index.html, dan maakt tests/tt_paginas.py de pagina's opnieuw.
    spec = importlib.util.spec_from_file_location(
        "tt_paginas", os.path.join(REPO, "tests", "tt_paginas.py"))
    pg = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(pg)
    verwacht = pg.alle(ruw)
    fout = [n for n, t in sorted(verwacht.items())
            if not os.path.exists(os.path.join(REPO, n)) or lees(n) != t]
    los = [b for b in os.listdir(REPO) if b.endswith("-gezocht.html") and b not in verwacht]
    kaart = lees("sitemap.xml")
    mist = [n for n in sorted(verwacht) if "<loc>https://talenttent.org/%s</loc>" % n[:-5] not in kaart]
    toets("A", "elke pagina per instrument is gelijk aan index.html en staat in sitemap.xml (TT-472)",
          not fout and not los and not mist,
          "A16", "maak ze opnieuw met tests/tt_paginas.py: %s" % kort(fout + los + ["%s niet in sitemap.xml" % n for n in mist]))

    # A17 - TT-472 (besluit Ronald 18-12-2026: "ad 1.3. ja"; richtlijnen 3 en 13
    # van Bing): elke pagina heeft één h1 (de kop van de landingspagina), geen
    # script maakt een h1, en elke pagina in sitemap.xml heeft een datum.
    paginas = ["index.html"] + sorted(verwacht)
    h1 = [n for n in paginas if re.findall(r"<h1\b[^>]*>", lees(n)) != ['<h1 class="landing-title">']]
    h1 += [b for b in sorted(os.listdir(REPO)) if b.endswith(".js") and b != "supabase.js" and "<h1" in lees(b)]
    toets("A", "één hoofdkop (h1) per pagina en een datum per pagina in sitemap.xml (TT-472)",
          not h1 and not pg.kaart_fouten(kaart),
          "A17", "h1: %s; sitemap.xml: %s (maak hem met tests/tt_paginas.py --kaart)" % (kort(h1), kort(pg.kaart_fouten(kaart))))

    # A18 - TT-472 (besluit Ronald 18-12-2026: "ad 1. ja"): het sleutelbestand
    # van IndexNow staat in de hoofdmap met alleen de sleutel uit
    # tests/tt_indexnow.py; zonder dat bestand weigert Bing elke melding.
    spec = importlib.util.spec_from_file_location(
        "tt_indexnow", os.path.join(REPO, "tests", "tt_indexnow.py"))
    ix = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ix)
    sleutelbestand = ix.SLEUTEL + ".txt"
    toets("A", "het sleutelbestand van IndexNow staat in de repo (TT-472)",
          os.path.exists(os.path.join(REPO, sleutelbestand)) and lees(sleutelbestand) == ix.SLEUTEL,
          "A18", "%s ontbreekt of bevat iets anders dan de sleutel" % sleutelbestand)


# ============================================================ B - huisstijl

def blok_b():
    css_ruw = lees("styles.css")
    css = zonder_commentaar(css_ruw, css=True)
    html = zonder_commentaar(lees("index.html"))
    alle_js = "\n".join(zonder_commentaar(lees(js))
                        for js in BINDENDE_SCRIPTVOLGORDE)

    # B1 - alleen --fs-sm bestaat als lettermaat (TT-260)
    fs = sorted(set(re.findall(r"--fs-[a-z]+", css)))
    toets("B", "alleen --fs-sm als lettermaatvariabele",
          fs == ["--fs-sm"], "B1",
          "lettermaatvariabelen in de code: %s" % ", ".join(fs))

    # B2 - elke gebruikte CSS-variabele bestaat. TT-262, punt (a).
    gedefinieerd = set(re.findall(r"(--[a-z0-9-]+)\s*:", css))
    gedefinieerd |= set(re.findall(r"setProperty\(\s*['\"](--[a-z0-9-]+)",
                                   alle_js))
    gebruikt = set(re.findall(r"var\(\s*(--[a-z0-9-]+)", css + html + alle_js))
    # TT-512: de kaart (canvas) leest een rol met rol('--naam') in utils.js.
    gebruikt |= set(re.findall(r"rol\(\s*['\"](--[a-z0-9-]+)", alle_js))
    onbekend = gebruikt - gedefinieerd
    toets("B", "elke gebruikte CSS-variabele is gedefinieerd",
          not onbekend, "B2",
          "gebruikt maar nergens gedefinieerd: %s" % kort(onbekend))

    # B3 - geen variabele die niemand gebruikt. TT-262, punt (b).
    ongebruikt = gedefinieerd - gebruikt
    toets("B", "geen ongebruikte CSS-variabele",
          not ongebruikt, "B3",
          "gedefinieerd maar nergens gebruikt: %s" % kort(ongebruikt))

    # B4 - geen losse z-index op één modal. TT-229, §2 regel 11, TT-262 (h).
    # De gezamenlijke basisregel `.modal-overlay { z-index: 200 }` hoort er wel:
    # initModalStapeling() telt vanaf dat getal op. Fout is een z-index die
    # één modal boven de andere zet.
    los = set()
    for selector, inhoud in re.findall(r"([^{}]+)\{([^}]*)\}", css):
        if "z-index" not in inhoud:
            continue
        selector = " ".join(selector.split())
        if not re.search(r"[Mm]odal", selector):
            continue
        if selector == ".modal-overlay":
            continue
        los.add(selector)
    toets("B", "geen losse z-index per modal",
          not los, "B4", "modalstapeling wordt omzeild door: %s" % kort(los))

    # B5 - geen emoji in de UI (§11)
    emoji = set()
    for tekst in [html] + [zonder_commentaar(lees(js))
                           for js in BINDENDE_SCRIPTVOLGORDE]:
        for teken in tekst:
            if ord(teken) < 0x2000 or teken in TOEGESTANE_TEKENS:
                continue
            naam = unicodedata.name(teken, "")
            if ord(teken) >= 0x1F000 or "EMOJI" in naam or "FACE" in naam:
                emoji.add(teken)
    toets("B", "geen emoji-icoon in de UI",
          not emoji, "B5", "emoji gevonden: %s" % " ".join(sorted(emoji)))


    # B6 - één vorm per knopsoort (TT-316, besluit Ronald 24-09-2026). Een knop
    # is .btn plus .btn-primary, .btn-ghost, .btn-danger of (sinds TT-396, sessie 212)
    # .btn-uitgelicht. De oude eigen
    # klassen komen niet terug, en een knop krijgt geen eigen letter, opvulling,
    # vlak, rand of kleur via een style-attribuut.
    oude = ["search-btn", "landing-btn", "wizard-btn", "btn-sm",
            "media-speler-knop", "media-speler-sluit", "media-rij-weg",
            "result-card-msg-btn"]
    bron = css + html + alle_js
    terug = [k for k in oude
             if re.search(r"(?<![\w-])" + re.escape(k) + r"(?![\w-])", bron)]
    eigen = set()
    for tekst in [html, alle_js]:
        for m in re.finditer(r'<(?:button|a)\b[^>]*class="btn\b[^"]*"[^>]*>', tekst):
            stijl = re.search(r'style="([^"]*)"', m.group(0))
            if stijl and re.search(r"(?<![\w-])(font-size|padding|background|border|color)\s*:",
                                   stijl.group(1)):
                eigen.add(re.sub(r"\s+", " ", m.group(0))[:80])
    toets("B", "één vorm per knopsoort, geen afwijkende knop",
          not terug and not eigen, "B6",
          "oude knopklasse: %s; knop met eigen vorm: %s" % (kort(terug), kort(eigen)))

    # B7 - één vorm voor elke keuze uit meerdere (TT-316). Vlak, rand, hoek en
    # kleur van de vier keuzesoorten staan alleen in de gezamenlijke regels
    # (TT-518, 06-11-2026: .level-btn weg; TT-543, 06-11-2026: .goal-card weg;
    # TT-543 onderdeel 6, 10-11-2026: .media-tab weg, Onze media heeft geen tabbladen meer).
    # Een losse regel die dat voor één soort toch zet, is een afwijkende vorm.
    # border-color mag wel: dat is de stand bij aanwijzen (:hover).
    keuzes = ["tag", "segmented-btn", "search-mode-tab", "level-choice"]
    verboden = re.compile(r"(?<![\w-])(background(?:-color)?|border|border-width|"
                          r"border-style|border-radius|color)\s*:")
    afwijkend = set()
    for selector, inhoud in re.findall(r"([^{}]+)\{([^{}]*)\}", css):
        delen = [" ".join(d.split()) for d in selector.split(",")]
        geraakt = [k for k in keuzes if any(
            re.search(r"\." + re.escape(k) + r"(?![\w-])", d.split(" ")[-1])
            for d in delen)]
        if not geraakt or len(geraakt) == len(keuzes):
            continue   # geen keuzesoort, of de gezamenlijke regel zelf
        if verboden.search(inhoud):
            afwijkend.add(delen[0][:60])
    toets("B", "één vorm voor elke keuzeknop, geen eigen vlak of rand",
          not afwijkend, "B7",
          "eigen vorm voor een keuzesoort in: %s" % kort(afwijkend))

# ============================================================ C - dode code

def _voorvoegselvarianten(naam):
    """`mhSpeelMedia` wordt aangeroepen als fn('speelMedia'): de naam wordt in
    utils.js samengesteld uit een voorvoegsel. Zonder deze varianten meldt de
    monitor elke mediahoek-functie ten onrechte als dood."""
    uit = set()
    for lengte in (1, 2, 3):
        rest = naam[lengte:]
        if rest and rest[0].isupper():
            uit.add(rest[0].lower() + rest[1:])
            uit.add(rest)
    return uit


def blok_c():
    html = lees("index.html")
    alle_js_ruw = "\n".join(lees(js) for js in BINDENDE_SCRIPTVOLGORDE)
    alle_js = zonder_commentaar(alle_js_ruw)
    naam_ruimte = zonder_commentaar(html) + "\n" + alle_js

    # Alleen echte declaraties. Een named function expression - `(function
    # bewaakModals() {...})()` of een listener - heeft geen aanroep nodig.
    gedefinieerd = set()
    for m in re.finditer(r"(?m)^(function\s+|(?:const|let|var)\s+)"
                         r"([A-Za-z_$][\w$]*)", alle_js):
        if m.group(1).startswith("function"):
            gedefinieerd.add(m.group(2))
        else:
            staart = alle_js[m.end():m.end() + 40]
            if re.match(r"\s*=\s*(?:async\s*)?(?:function|\([^)]*\)\s*=>)",
                        staart):
                gedefinieerd.add(m.group(2))

    ingebouwd = {"alert", "confirm", "prompt", "open", "print", "close"}

    # C1 - elke knop in index.html roept een functie aan die bestaat
    ontbreekt = set()
    for aanroep in re.findall(r'on\w+="\s*([A-Za-z_$][\w$]*)\s*\(', html):
        if aanroep in gedefinieerd or aanroep in ingebouwd:
            continue
        if re.search(r"\b%s\b" % re.escape(aanroep), alle_js):
            continue
        ontbreekt.add(aanroep)
    toets("C", "elke knop roept een bestaande functie aan",
          not ontbreekt, "C1",
          "knop verwijst naar niets: %s" % kort(ontbreekt))

    # C2 - geen functie die nergens wordt aangeroepen (§2 regel 10)
    dood = set()
    for fn in gedefinieerd:
        if fn.startswith("_") or len(fn) < 5:
            continue
        if len(re.findall(r"\b%s\b" % re.escape(fn), naam_ruimte)) > 1:
            continue
        if any(re.search(r"['\"]%s['\"]" % re.escape(v), naam_ruimte)
               for v in _voorvoegselvarianten(fn)):
            continue
        dood.add(fn)
    toets("C", "geen functie zonder enige aanroep",
          not dood, "C2", "nergens aangeroepen: %s" % kort(dood))

    # C3 - geen achtergebleven console.log in app-code
    resten = []
    for js in BINDENDE_SCRIPTVOLGORDE:
        aantal = len(re.findall(r"\bconsole\.log\s*\(",
                                zonder_commentaar(lees(js))))
        if aantal:
            resten.append("%s (%dx)" % (js, aantal))
    toets("C", "geen achtergebleven console.log",
          not resten, "C3", "console.log staat nog in: %s" % ", ".join(resten))


# ============================================================ D - stand

def blok_d():
    # De actielijst staat niet meer in de repo (TT-466, besluit Ronald 20-10-2026):
    # blok A7 bewaakt dat hij er niet terugkomt.

    # D1 - CHECKSUMS.txt klopt voor elk bestand dat erin staat (§4.8)
    afwijkend = []
    for regel in lees("CHECKSUMS.txt").strip().split("\n"):
        deel = regel.split()
        if len(deel) < 2:
            continue
        verwacht, naam = deel[0], deel[-1]
        pad = os.path.join(REPO, naam)
        if not os.path.exists(pad):
            afwijkend.append("%s ontbreekt" % naam)
            continue
        with open(pad, "rb") as f:
            if hashlib.sha256(f.read()).hexdigest() != verwacht:
                afwijkend.append(naam)
    toets("D", "CHECKSUMS.txt klopt met de bestanden",
          not afwijkend, "D1", "checksum wijkt af: %s" % kort(afwijkend))


# ============================================================ E - bewaking

def blok_e():
    """De bewaking (`tests/tt_bewaking.py`) toetst zichzelf, zonder netwerk.
    Aanleiding (8D bewaking, 02-11-2026): de domeincontrole werkte sinds
    22-10-2026 nooit en stond toch op "ok"."""
    import contextlib
    import importlib.util
    import io
    import json

    sys.dont_write_bytecode = True   # geen map __pycache__ in tests/
    spec = importlib.util.spec_from_file_location(
        "tt_bewaking", os.path.join(REPO, "tests", "tt_bewaking.py"))
    b = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(b)
    b.WACHT_SECONDEN = 0

    goed = {k: 0 for k in b.DREMPELS}
    goed.update(cron_taken=b.VERWACHTE_CRONTAKEN, cron_mislukt=0, beveiliging_hash=b.VERWACHTE_BEVEILIGING)
    rdap = json.dumps({"events": [{"eventAction": "expiration",
                                   "eventDate": "2099-01-01T00:00:00Z"}]})

    def draai(vraag, cert, koppen=None, eind=None):
        b.vraag, b.cert_dagen = vraag, cert
        b.koppen = koppen or (lambda url: 80 * 1024)
        # TT-743: www en http komen uit op https://<SITE>/; zonder eigen proef volgt
        # het antwoord de proef van vraag (kapot = kapot).
        b.eindadres = eind or (lambda url: (vraag(url)[0], "https://%s/" % b.SITE))
        oud = os.environ.get("TT_BEWAKING_CODE")
        os.environ["TT_BEWAKING_CODE"] = "proef"
        # 8D 03-11-2026 (sessie 64): een proefronde schreef "MIS ..." in de
        # samenvatting van de echte run in GitHub; dat leest als een echte fout.
        # Tijdens een proef is er daarom geen samenvatting.
        samenvatting = os.environ.pop("GITHUB_STEP_SUMMARY", None)
        uit = io.StringIO()
        try:
            with contextlib.redirect_stdout(uit):
                code = b.main()
        finally:
            if oud is None:
                os.environ.pop("TT_BEWAKING_CODE", None)
            else:
                os.environ["TT_BEWAKING_CODE"] = oud
            if samenvatting is not None:
                os.environ["GITHUB_STEP_SUMMARY"] = samenvatting
        return code, uit.getvalue()

    import urllib.error

    def opslag_antwoord(tekst):
        raise urllib.error.HTTPError("proef", 400, "Bad Request", {}, io.BytesIO(tekst.encode()))

    def alles_goed(url, headers=None, data=None):
        if "rdap" in url:
            return 200, rdap
        if "tt_bewaking" in url:
            return 200, json.dumps(goed)
        if "/storage/v1/object/public/" in url:
            opslag_antwoord('{"error":"Bucket not found"}')
        return 200, "ok"

    def alles_kapot(url, headers=None, data=None):
        raise OSError("proef: geen verbinding")

    def cert_kapot():
        raise OSError("proef: geen verbinding")

    # E1 - alles in orde: groen, geen vals alarm uit het script zelf
    code, uit = draai(alles_goed, lambda: 365)
    toets("E", "bewaking: alles in orde geeft groen", code == 0 and " MIS " not in uit,
          "E1", "bewaking geeft rood terwijl alles in orde is")

    # E2 - elke controle die niet werkt, staat op MIS (nooit stil groen)
    def koppen_kapot(url):
        raise OSError("proef: geen verbinding")
    code, uit = draai(alles_kapot, cert_kapot, koppen_kapot)
    stil = [r.strip() for r in uit.splitlines() if r.startswith("  ok ")]
    toets("E", "bewaking: een controle die niet werkt, staat nooit op ok",
          code == 1 and not stil, "E2", "stil groen: %s" % kort(stil))

    # E3 - elke MIS staat ook als melding bovenaan de run in GitHub
    mis = sum(1 for r in uit.splitlines() if r.startswith("  MIS "))
    meldingen = sum(1 for r in uit.splitlines() if r.startswith("::error title=Bewaking: "))
    toets("E", "bewaking: elke MIS staat als melding in GitHub",
          mis > 0 and mis == meldingen, "E3",
          "%d keer MIS, %d meldingen" % (mis, meldingen))

    # E4 - TT-483 deel b: één weigering van de regel maakt de bewaking rood
    def een_weigering(url, headers=None, data=None):
        if "tt_bewaking" in url:
            return 200, json.dumps(dict(goed, csp_weigeringen_6u=1))
        return alles_goed(url, headers, data)
    code, uit = draai(een_weigering, lambda: 365)
    # E5 - 8D 03-11-2026: een proefronde schrijft niets in de samenvatting van de run
    import tempfile
    with tempfile.NamedTemporaryFile("r", suffix=".md") as tijdelijk:
        oud_s = os.environ.get("GITHUB_STEP_SUMMARY")
        os.environ["GITHUB_STEP_SUMMARY"] = tijdelijk.name
        try:
            draai(alles_kapot, cert_kapot, koppen_kapot)
        finally:
            if oud_s is None:
                os.environ.pop("GITHUB_STEP_SUMMARY", None)
            else:
                os.environ["GITHUB_STEP_SUMMARY"] = oud_s
        leeg = open(tijdelijk.name, encoding="utf-8").read() == ""
    toets("E", "bewaking: een proefronde schrijft niets in de samenvatting van de run",
          leeg, "E5", "een proefronde schreef MIS in de samenvatting van de run")
    toets("E", "bewaking: één weigering van de regel geeft rood",
          code == 1 and any(r.startswith("  MIS ") and "csp_weigeringen_6u" in r for r in uit.splitlines()),
          "E4", "een weigering van de regel blijft groen")

    # E6 - 8D TT-480 (03-11-2026): een open foto- of videomap geeft rood
    def map_open(url, headers=None, data=None):
        if "/storage/v1/object/public/media/" in url:
            opslag_antwoord('{"error":"not_found","message":"Object not found"}')
        return alles_goed(url, headers, data)
    code, uit = draai(map_open, lambda: 365)
    toets("E", "bewaking: een open foto- of videomap geeft rood",
          code == 1 and any(r.startswith("  MIS ") and "mappen dicht" in r and "media" in r
                            for r in uit.splitlines()),
          "E6", "een open map blijft groen")

    # E7 - TT-507 (04-11-2026): een gewijzigde beveiliging of een tabel zonder RLS geeft rood
    def beveiliging_anders(url, headers=None, data=None):
        if "tt_bewaking" in url:
            return 200, json.dumps(dict(goed, beveiliging_hash="000000000000"))
        return alles_goed(url, headers, data)
    def tabel_zonder_rls(url, headers=None, data=None):
        if "tt_bewaking" in url:
            return 200, json.dumps(dict(goed, tabellen_zonder_rls=1))
        return alles_goed(url, headers, data)
    def zonder_getal(url, headers=None, data=None):
        if "tt_bewaking" in url:
            return 200, json.dumps({k: v for k, v in goed.items() if k != "beveiliging_hash"})
        return alles_goed(url, headers, data)
    rood = []
    for naam, vraag_, sleutel in (("ander controlegetal", beveiliging_anders, "beveiliging_hash"),
                                  ("tabel zonder RLS", tabel_zonder_rls, "tabellen_zonder_rls"),
                                  ("geen controlegetal", zonder_getal, "beveiliging_hash")):
        code, uit = draai(vraag_, lambda: 365)
        if not (code == 1 and any(r.startswith("  MIS ") and sleutel in r for r in uit.splitlines())):
            rood.append(naam)
    toets("E", "bewaking: een gewijzigde beveiliging of een tabel zonder RLS geeft rood",
          not rood, "E7", "blijft groen bij: %s" % ", ".join(rood))

    # E8 - TT-576 (08-11-2026): een instrument of genre zonder plek in de zoekvolgorde geeft rood
    def zonder_plek(url, headers=None, data=None):
        if "tt_bewaking" in url:
            return 200, json.dumps(dict(goed, zonder_plek=1))
        return alles_goed(url, headers, data)
    code, uit = draai(zonder_plek, lambda: 365)
    toets("E", "bewaking: een instrument of genre zonder plek in de zoekvolgorde geeft rood",
          code == 1 and any(r.startswith("  MIS ") and "zonder_plek" in r for r in uit.splitlines()),
          "E8", "een instrument zonder plek blijft groen")

    # E9 - TT-617 (besluit Ronald 16-11-2026): een landingsfoto boven 130 kB, of
    # geen enkele landingsfoto, geeft rood; een woord zonder foto mag.
    code_zwaar, uit_zwaar = draai(alles_goed, lambda: 365,
                                  lambda url: 200 * 1024 if url.endswith("/saxofonist.jpg") else 80 * 1024)
    code_geen, uit_geen = draai(alles_goed, lambda: 365, lambda url: None)
    code_een, _ = draai(alles_goed, lambda: 365, lambda url: None if url.endswith("/dj.jpg") else 80 * 1024)
    toets("E", "bewaking: een te zware of ontbrekende set landingsfoto's geeft rood, een woord zonder foto niet",
          code_zwaar == 1 and any(r.startswith("  MIS ") and "saxofonist: 200 kB" in r for r in uit_zwaar.splitlines())
          and code_geen == 1 and any(r.startswith("  MIS ") and "landingsfoto" in r for r in uit_geen.splitlines())
          and code_een == 0,
          "E9", "een te zware foto of een lege map blijft groen, of een woord zonder foto geeft rood")

    # E10 - TT-631 (21-11-2026): een verwijzing zonder index geeft rood
    def zonder_index(url, headers=None, data=None):
        if "tt_bewaking" in url:
            return 200, json.dumps(dict(goed, verwijzing_zonder_index=1))
        return alles_goed(url, headers, data)
    code, uit = draai(zonder_index, lambda: 365)
    toets("E", "bewaking: een verwijzing zonder index geeft rood",
          code == 1 and any(r.startswith("  MIS ") and "verwijzing_zonder_index" in r for r in uit.splitlines()),
          "E10", "een verwijzing zonder index blijft groen")


    # E12 - TT-723 (besluit Ronald 24-12-2026): een halfvolle opslag geeft rood, een gewone niet
    def opslag(mb):
        def vraag_(url, headers=None, data=None):
            if "tt_bewaking" in url:
                return 200, json.dumps(dict(goed, opslag_mb=mb))
            return alles_goed(url, headers, data)
        return vraag_
    code_vol, uit_vol = draai(opslag(50 * 1024), lambda: 365)
    code_ruim, _ = draai(opslag(50 * 1024 - 1), lambda: 365)
    toets("E", "bewaking: een halfvolle opslag (50 GB) geeft rood",
          code_vol == 1 and code_ruim == 0
          and any(r.startswith("  MIS ") and "opslag_mb" in r for r in uit_vol.splitlines()),
          "E12", "een halfvolle opslag blijft groen")

    # E11 - TT-743 (10-12-2026): www of http dat niet op de app uitkomt, geeft rood
    import ssl

    def blijft_op_www(url):
        return 200, url
    def certificaat_zonder_www(url):
        if "www." in url:
            raise ssl.SSLCertVerificationError("proef: certificaat zonder www")
        return 200, "https://%s/" % b.SITE
    rood = []
    for naam, eind in (("blijft op www", blijft_op_www),
                       ("certificaat zonder www", certificaat_zonder_www)):
        code, uit = draai(alles_goed, lambda: 365, eind=eind)
        if not (code == 1 and any(r.startswith("  MIS ") and "www en http" in r for r in uit.splitlines())):
            rood.append(naam)
    toets("E", "bewaking: www of http dat niet op de app uitkomt, geeft rood",
          not rood, "E11", "blijft groen bij: %s" % ", ".join(rood))

# ============================================================ afdruk

NAMEN = {
    "A": "repo-integriteit",
    "B": "huisstijl en consistentie",
    "C": "dode code",
    "D": "stand en oplevering",
    "E": "bewaking toetst zichzelf",
}


def main():
    blok_a()
    blok_b()
    blok_c()
    blok_d()
    blok_e()

    print("")
    print("TT MONITOR — vaste onderhoudscontrole")
    print("=" * 54)
    for letter in "ABCDE":
        eigen = [r for r in regels if r[0] == letter]
        goed = sum(1 for r in eigen if r[2])
        vlag = "" if goed == len(eigen) else "   ← %d punt" % (len(eigen) - goed)
        print("Blok %s — %-28s %d/%d%s"
              % (letter, NAMEN[letter], goed, len(eigen), vlag))

    open_regels = [r for r in regels if not r[2]]
    if open_regels:
        print("-" * 54)
        for letter, naam, _ in open_regels:
            print("  LET OP  %s" % naam)

    if punten:
        print("")
        print("PUNTEN (%d)" % len(punten))
        for code, tekst in punten:
            print("  %-3s %s" % (code, tekst))
    else:
        print("-" * 54)
        print("  Geen punten.")

    goed = sum(1 for r in regels if r[2])
    print("")
    print("Eindstand: %d van %d goed" % (goed, len(regels)))
    return 0 if goed == len(regels) else 1


if __name__ == "__main__":
    sys.exit(main())
