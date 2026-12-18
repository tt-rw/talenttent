# Vaste testset — laag 1 (TT-231)

Draaien:

```
python3 tests/tt_tests.py
```

Afsluitcode 0 = alles geslaagd. Claude draait dit vóór elke oplevering.

Na een herstel alleen de geraakte blokken: `python3 tests/tt_tests.py --blok naam1,naam2`
(de namen staan in `BLOKKEN` in `tt_tests.py`). De testset start niet als er al
een testset of een andere browserproef draait (afsluitcode 2), en een blok dat
afbreekt telt als gezakt; de run gaat door (8D TT-543, 08-11-2026). Een tweede
volledige run op dezelfde dag start weer (TT-681, 18-12-2026); `--hervat` draait
de blokken van de laatste volledige run van vandaag die nog niet liepen.

## Omgezette bestanden (TT-615, 16-11-2026)

In de repo staan de app-bestanden zonder uitleg voor ontwikkelaars; de bron met
uitleg staat in de gedeelde map. Claude zet om met
`python3 tests/tt_omzetten.py <bron> <leveringsmap> <bestanden>` en draait de
testset en de monitor op de omgezette bestanden. Elk regelnummer blijft gelijk.
Een controle die de bron leest, zoekt dus nooit een stuk uitleg op.

## Wat laag 1 dekt

| Blok | Controle |
|---|---|
| 1 | `node --check` en haakjesbalans op alle JS-bestanden (twaalf, zie `JS_FILES` in `tt_tests.py`); scriptvolgorde; `?v=` per script; dode bestanden niet geladen; geen emoji |
| 2 | app start zonder JS-fout; veertien views aanwezig; landing actief |
| 3 | elke `onclick` in `index.html` wijst naar een bestaande functie |
| 4 | alle navigatie-id's aanwezig; hamburger buiten de scrollbare balk |
| 5 | knoppenrijen: grid, gelijke breedte, 8px, tikdoel 44px (TT-228) |
| 6 | een databasefout komt als fout terug, niet als lege lijst (TT-230) |
| 7 | modals binnen `#appRoot`; `overflow-x` op `#appRoot`, niet op `body` (TT-212) |
| 8 | elke view opent zonder JS-fout |

De tabel hierboven noemt alleen de eerste acht blokken. Welke blokken er
nu zijn, drukt de testset zelf af.

*Gecorrigeerd 24-09-2026 (TT-318): blok 1 noemde "alle tien JS-bestanden". Het
zijn er twaalf. Waaruit blijkt: `JS_FILES` in `tt_tests.py`.*

## Wat laag 1 niet dekt

Database, RLS-regels en echt inloggen. Dat is laag 2: Claude loopt de app door
in de browser, op de echte site.

## De stub

`tests/stub/supabase-stub.js` vervangt de Supabase-bibliotheek tijdens een test.
Playwright zet hem in de plaats van het CDN-script; `index.html` is hiervoor
niet gewijzigd. De stub wordt nooit door de app zelf geladen.

Een test stuurt de stub aan via `window.TT_STUB`:

| Veld | Gebruik |
|---|---|
| `data` | vaste testdata per tabel |
| `calls` | elke aanroep, op volgorde |
| `errors` | `{'band_members.founder_offer': {code,message}}` dwingt een fout af |
| `rpcErrors` | idem, per databasefunctie |
| `session` | `null` of een sessie-object |

## Let op

GitHub Pages publiceert alles in de productierepo. Deze map is dus publiek
leesbaar. Er staan geen sleutels of gegevens van gebruikers in — alleen
testcode en verzonnen testdata. Zet hier nooit een echte sleutel neer.
