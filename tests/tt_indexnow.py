#!/usr/bin/env python3
"""
TT INDEXNOW — Bing horen welke pagina veranderde, bij elke publicatie (TT-472).

Besluit Ronald 18-12-2026: "ad 1.3. ja" (IndexNow, één hoofdkop, de datum in
de paginalijst) en "ad 1. ja" (de aanpak: GitHub vergelijkt vóór het
publiceren de pagina's met de live site en meldt na het publiceren alleen een
gewijzigde pagina; de eerste keer alle vijf; de testsite toont alleen wat hij
zou melden; antwoordt Bing niet, dan gaat de site toch live en mailt GitHub
een rode run). Richtlijnen 2, 4, 9 en 19 van Bing.

`.github/workflows/static.yml` roept dit script twee keer aan:
  python3 tests/tt_indexnow.py --voor      vóór het publiceren (job build):
      schrijft één regel "urls=<adres> <adres> …" voor $GITHUB_OUTPUT: elke
      pagina uit sitemap.xml die anders is dan live. Staat het sleutelbestand
      nog niet live (de eerste keer), dan alle pagina's. Faalt dit script, of
      is de live site niet te lezen, dan ook alle pagina's: deze stap houdt de
      publicatie nooit tegen (afsluitcode altijd 0).
  python3 tests/tt_indexnow.py --melden "<adressen>"   na het publiceren:
      wacht tot het sleutelbestand live staat en meldt de adressen aan Bing.
      Alleen de echte site (repo tt-rw/talenttent) meldt; de testsite toont
      wat hij zou sturen. Afsluitcode 1 als Bing na twee pogingen weigert:
      dan wordt de run rood en mailt GitHub de eigenaar.

De sleutel is niet geheim: IndexNow vraagt hem als bestand op de site zelf
(<sleutel>.txt), zodat alleen de eigenaar van de site pagina's kan melden.
Bing deelt een melding met de andere zoekmachines van IndexNow.
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

SLEUTEL = "c58bd0f11042d664558a00e9187083c3"
ECHTE_REPO = "tt-rw/talenttent"
ECHTE_SITE = "https://talenttent.org/"
TESTSITE = "https://tt-rw.github.io/talenttent-testsite/"
EINDPUNT = "https://www.bing.com/indexnow"
MAP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def echt():
    """Alleen de repo van de echte site meldt aan Bing."""
    return os.environ.get("TT_INDEXNOW_ECHT") == "1" or os.environ.get("GITHUB_REPOSITORY") == ECHTE_REPO


def basis():
    """Het adres waar deze repo live staat."""
    return os.environ.get("TT_INDEXNOW_BASIS") or (ECHTE_SITE if echt() else TESTSITE)


def wacht():
    return float(os.environ.get("TT_INDEXNOW_WACHT", "30"))


def log(tekst):
    print(tekst, file=sys.stderr)


def lees(naam):
    with open(os.path.join(MAP, naam), "rb") as f:
        return f.read()


def paginas():
    """(adres in de paginalijst, bestand in de repo), in de volgorde van sitemap.xml."""
    uit = []
    for loc in re.findall(r"<loc>([^<]+)</loc>", lees("sitemap.xml").decode("utf-8")):
        pad = loc[len(ECHTE_SITE):] if loc.startswith(ECHTE_SITE) else None
        if pad is None or "/" in pad:
            raise ValueError("onbekend adres in sitemap.xml: %s" % loc)
        uit.append((loc, (pad + ".html") if pad else "index.html"))
    return uit


def haal(adres):
    """(status, inhoud) van een live adres; (0, b"") als het niet lukt."""
    verzoek = urllib.request.Request(adres + ("&" if "?" in adres else "?") + "indexnow=%d" % time.time(),
                                     headers={"Cache-Control": "no-cache", "User-Agent": "TalentTent-IndexNow"})
    try:
        with urllib.request.urlopen(verzoek, timeout=20) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, b""
    except Exception as e:  # noqa: BLE001 — elke fout telt als "niet te lezen"
        log("niet te lezen: %s (%s)" % (adres, e))
        return 0, b""


def sleutel_live():
    status, inhoud = haal(basis() + SLEUTEL + ".txt")
    return status == 200 and inhoud.decode("utf-8", "replace").strip() == SLEUTEL


def gewijzigd():
    """De adressen die Bing moet horen: anders dan live, of alle als de sleutel nog niet live staat."""
    lijst = paginas()
    if not sleutel_live():
        log("sleutelbestand nog niet live: alle %d pagina's" % len(lijst))
        return [loc for loc, _ in lijst]
    uit = []
    for loc, naam in lijst:
        status, inhoud = haal(basis() + loc[len(ECHTE_SITE):])
        if status != 200 or inhoud != lees(naam):
            uit.append(loc)
    log("%d van %d pagina's gewijzigd" % (len(uit), len(lijst)))
    return uit


def voor():
    try:
        adressen = gewijzigd()
    except Exception as e:  # noqa: BLE001 — deze stap houdt de publicatie nooit tegen
        log("fout bij vergelijken (%s): alle pagina's van de paginalijst" % e)
        try:
            adressen = re.findall(r"<loc>([^<]+)</loc>", lees("sitemap.xml").decode("utf-8"))
        except Exception:  # noqa: BLE001
            adressen = [ECHTE_SITE]
    print("urls=" + " ".join(adressen))
    return 0


def stuur(adressen):
    inhoud = json.dumps({"host": ECHTE_SITE.split("/")[2], "key": SLEUTEL,
                         "keyLocation": ECHTE_SITE + SLEUTEL + ".txt", "urlList": adressen}).encode("utf-8")
    verzoek = urllib.request.Request(os.environ.get("TT_INDEXNOW_EINDPUNT", EINDPUNT), data=inhoud, method="POST",
                                     headers={"Content-Type": "application/json; charset=utf-8"})
    try:
        with urllib.request.urlopen(verzoek, timeout=30) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code
    except Exception as e:  # noqa: BLE001
        log("Bing niet bereikt: %s" % e)
        return 0


def melden(tekst):
    adressen = tekst.split()
    if not adressen:
        log("niets te melden")
        return 0
    if any(not a.startswith(ECHTE_SITE) for a in adressen):
        log("adres buiten %s: %s" % (ECHTE_SITE, tekst))
        return 1
    for poging in range(10):
        if sleutel_live():
            break
        time.sleep(wacht())
    else:
        log("het sleutelbestand staat niet live op %s; niets gemeld" % basis())
        return 1
    if not echt():
        log("testsite: niets gemeld. Op de echte site zou Bing horen: " + " ".join(adressen))
        return 0
    for poging in (1, 2):
        status = stuur(adressen)
        log("Bing antwoordt %s op %d adressen (poging %d)" % (status, len(adressen), poging))
        if status in (200, 202):
            return 0
        if poging == 1:
            time.sleep(wacht() * 2)
    return 1


def main(args):
    if args == ["--voor"]:
        return voor()
    if len(args) == 2 and args[0] == "--melden":
        return melden(args[1])
    log('Gebruik: tt_indexnow.py --voor | --melden "<adressen>"')
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
