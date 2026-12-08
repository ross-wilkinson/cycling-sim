# Tour data (derived)

Built by scripts that live outside this repo, next to the raw files, in `cycling-sim-data/scripts/`.
No raw GPX files, HTML pages or coordinates are stored here.

- `stages-<year>.json`: each stage's elevation every 100 m along the route, with its start and
  finish, the index page's stage type, distance and climbing. Source: the stage GPX files and GPX
  index pages on cyclingstage.com. Built by `build_stages.py`.
- `riders-<year>.json`: the start list (cyclingstage.com rider pages) joined with height and mass
  from Wikidata (CC0), matched through Wikipedia article titles. A missing mass is estimated from
  height with a straight-line fit across every rider who has both; a missing height from mass.
  Every estimate is flagged. 2027 has no start list yet, so it reuses 2026's. Built by
  `parse_startlists.py`, `wikidata_riders.py` and `build_riders.py`.

Known issues, handled in the scripts:

- 2023 bib 178 runs on into "Jasper Stuyven" on the source page; he is listed at bib 88.
- 2026 "Nelsom Oliveira" is a typo for Nelson Oliveira; twelve other misspelled names (e.g. "Matthew
  Binham" for Matthew Dinham) are corrected by name in `parse_startlists.py`.
- 2025 bibs 184 and 214 each appear more than once on the source page, so riders are keyed by name.
- 2026 stage 5: the index calls it flat and 158 km, but the GPX file runs 164 km and climbs to
  2,114 m. The stage carries a note saying so.
- 2026 stages 3-5: the index links are dead; the `-route.gpx` versions of the same files were used.
- 2027 stages 20 and 21: the listed distances disagree with the GPX files, which match the towns.

Known limits of the data:

- Wikidata has a mass for 75% of the 2022 riders but only 38% of the 2026 riders. An estimated mass
  sits exactly on the height-mass line, so it hides how heavy or light a rider is for their height.
  That is what decides the flat roads, so years with more estimates show smaller gaps between types:
  the flat-road spread between the climber and rouleur groups is 1.6% in 2022 and 0.6% in 2026.
- Hand-entered heights and masses go in `cycling-sim-data/riders/manual_body_data.csv`, which
  `list_missing_body_data.py` creates with every rider who needs one. `build_riders.py` uses them
  ahead of Wikidata.
