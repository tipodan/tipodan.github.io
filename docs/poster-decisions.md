# Poster Decisions Log

Structured record of poster choices made when adding movies. Used to make future poster recommendations more precise. Append a new entry after every confirmed choice (newest at the bottom). See `.kiro/steering/tmdb-movies.md` → "Learned poster preferences" for the distilled rules derived from this log.

## Attributes captured per decision
- **date** — date the decision was made (YYYY-MM-DD)
- **movie** — name as stored in `movies.json`
- **tmdb_id** — TMDB movie ID
- **diary_year** — `year` value in `movies.json` (year watched)
- **poster_language** — `es` or `en`
- **has_credits** — poster includes billing block / technical credits (yes/no)
- **has_laurels** — poster shows festival laurels/awards (yes/no)
- **has_press_quote** — poster shows a press/critic quote (yes/no)
- **art_type** — `character-photo` | `collage` | `minimalist` | `teaser` | `other`
- **dimensions** — original poster dimensions (WxH)
- **options_shown** — how many candidate posters were presented
- **chosen_index** — which option the user picked (1-based, order as presented)
- **matched_recommendation** — did the pick match my recommendation? (yes/no)
- **excluded_from_preferences** — optional; `yes` when the user asked that this choice must NOT influence future recommendations (ignore the entry when deriving preferences)
- **notes** — optional reason or context

## Decisions

### 2026-10-21 — Valor sentimental
- tmdb_id: 1124566
- diary_year: 2026
- poster_language: es
- has_credits: yes
- has_laurels: yes (Cannes 2025, San Sebastián)
- has_press_quote: yes ("La mejor película del año" — Vogue)
- art_type: character-photo
- dimensions: 2000x3000
- options_shown: 3 (2 were ≥1000px variants + 1 discarded at 669px)
- chosen_index: 1
- matched_recommendation: yes
- notes: Picked the full official theatrical poster (top-billed cast, press quote, festival laurels, full billing block) over the artistic collage and the clean title-only variant.

### 2026-10-22 — La guitarra flamenca de Yerai Cortés
- tmdb_id: 1317099
- diary_year: 2026
- poster_language: es
- has_credits: yes
- has_laurels: yes (SSIFF — Premio Nuevos Directores, mención especial)
- has_press_quote: no (tagline "Tengo que contarlo")
- art_type: photo (rocket launch, no characters)
- dimensions: 1024x1536
- options_shown: 4 (only 1 ≥1000px)
- chosen_index: 3
- matched_recommendation: yes
- notes: Only option meeting the 1000px minimum; also the most complete (laurels + full billing block).

### 2026-10-22 — Furiosa: A Mad Max Saga
- tmdb_id: 786892
- diary_year: 2026
- poster_language: en
- has_credits: no
- has_laurels: no
- has_press_quote: no
- art_type: character-photo (ensemble key art)
- dimensions: 2000x3000
- options_shown: 6
- chosen_index: 1
- matched_recommendation: yes
- notes: No option had a billing block; picked the official ensemble key art over single-character and illustrated variants.

### 2026-10-22 — Miller's Crossing
- tmdb_id: 379
- diary_year: 2026
- poster_language: en
- has_credits: no
- has_laurels: no
- has_press_quote: no
- art_type: character-photo (forest scene)
- dimensions: 1000x1500
- options_shown: 6
- chosen_index: 1
- matched_recommendation: yes
- notes: Preferred real photography over the illustrated alternative (#6, 1999x3000) that did include credits — photo outweighed credits here.
- revision (2026-10-22): after a wider search (37 posters, all languages), replaced with the 1990 theatrical one-sheet: same forest photo + press quote ("Not since The Godfather…"), full billing block and "Opening the 1990 New York Film Festival" line. 1899x2848, en. 5 options shown, chosen_index: 1, matched_recommendation: yes. Confirms: official poster with credits + festival/press mention wins when it keeps the real photo.

### 2026-10-22 — Longlegs
- tmdb_id: 1226578
- diary_year: 2026
- poster_language: en
- has_credits: no
- has_laurels: no
- has_press_quote: no
- art_type: character-photo (Maika Monroe)
- dimensions: 2000x3000
- options_shown: 6
- chosen_index: 2
- matched_recommendation: yes
- notes: No option had a billing block; picked the lead-character photo over scene stills and the red minimalist variant.
- revision (2026-10-22): wider search (121 posters) offered 5 variants with press quotes/billing (e.g. Rotten Tomatoes "Fresh" one-sheet); user kept the original choice. Shows the preference for credits is not absolute — a strong character photo can win.

### 2026-10-22 — Club Kid
- tmdb_id: 1585239
- diary_year: 2026
- poster_language: en
- has_credits: yes
- has_laurels: yes (Cannes — Un Certain Regard)
- has_press_quote: no
- art_type: character-photo
- dimensions: 1000x1500
- options_shown: 6
- chosen_index: 3
- matched_recommendation: yes
- notes: Picked the variant with Cannes laurels + full billing block + A24 over the higher-res version without laurels (#2, 1382x2048) and the clean title-only one.

### 2026-12-28 — Once Upon a Time in America
- tmdb_id: 311
- diary_year: 2026
- poster_language: en
- has_credits: no
- has_laurels: no
- has_press_quote: no
- art_type: other (film still, bridge street, title only)
- dimensions: 2000x3000
- options_shown: 34
- chosen_index: 32
- matched_recommendation: no
- excluded_from_preferences: yes
- notes: Recommended #13 (original one-sheet with billing block, photo montage); user switched to the clean title-only key art (#32, no credits) because they like it. One-off taste choice: user explicitly asked that it NOT influence future recommendations.

### 2026-12-31 — Dune: Part Three
- tmdb_id: 1170608
- diary_year: 2026
- poster_language: en
- has_credits: yes (cast names across the top, "The Epic Conclusion · 12.18 · Filmed for IMAX")
- has_laurels: no
- has_press_quote: no
- art_type: character-photo (lone figure in the desert)
- dimensions: 1365x2048
- options_shown: 48 (11 presented as shortlist)
- chosen_index: 18
- matched_recommendation: yes
- notes: Picked the only option with a billing/cast block over higher-res (2000x3000) textless variants of the same image (#21, #5).
