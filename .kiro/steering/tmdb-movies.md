# Adding Movies to tipodan.github.io

## Project location
/mnt/c/Users/eteodan/workspace/GITHUB/tipodan.github.io-main

## Workflow for adding movies

1. Name in English unless the film is Spanish (from Spain): translate the title to English (e.g. "Érase una vez en América" → "Once Upon a Time in America"); keep the original title only for Spanish films
2. Find the movie on TMDB: search at `https://www.themoviedb.org/search?query=<title>`
3. Verify the correct movie by checking `<title>` tag on the movie page
4. **MANDATORY: Present findings to user for confirmation before downloading.** Show:
   - TMDB ID and title (in Spanish as shown on TMDB)
   - Year
   - Director
   - Main cast (2-3 actors)
   - Link to the posters page
   - Do NOT proceed until the user explicitly confirms
5. Get English poster (or Spanish for Spanish films):
   - English: `https://www.themoviedb.org/movie/<id>/images/posters?language=es&image_language=en`
   - Spanish: `https://www.themoviedb.org/movie/<id>/images/posters?language=es`
6. Extract poster paths from page: `grep -oP '(image\.tmdb\.org/t/p/original/[^"]+\.jpg|\d{3,4}x\d{3,4})'`
7. **ALWAYS search for poster candidates first and present them to the user; never download or pick one without showing the options.** Select posters with width >= 1000px. **Preference: choose the full theatrical/official poster that includes credits and technical billing (cast names, director, festival laurels, billing block), not minimalist or teaser variants.** Present the poster options to the user (as images) and let them pick; only fall back to auto-selecting the first suitable one if the user does not want to choose.
8. Download from `https://image.tmdb.org/t/p/original/<path>.jpg`
9. Save as `assets/images/movies/<year>/<slug>.jpg`
10. Verify download: check file is JPEG and dimensions >= 1000px wide
11. Generate thumbnail (see Thumbnails section below)
12. Add entry to `data/movies.json`: `{ "year": <year>, "name": "<English name>", "slug": "<slug>" }`

## Preferred: TMDB API (read-only credentials)
Use the API first to list posters; it is not blocked by Cloudflare and returns JSON. Credentials are read-only (`api_read` scope), stored here on purpose at the user's request.

- API Read Access Token (Bearer): `eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiJjYzgwZjM4ZWI4NjVlYWRjNzJjY2VkZDg5NDAwYjM2YiIsIm5iZiI6MTc2NzM2NzA1Ni4wNTYsInN1YiI6IjY5NTdlMTkwNDA3MzNlZjZhMWNiZDQ5MSIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.ZtK_uEeO70mDSDj7D25Aldds5GLTxCLW3_c7WikMBG0`
- API key (v3): `cc80f38eb865eadc72ccedd89400b36b`

```bash
# Search a movie
curl -s -H "Authorization: Bearer $TOKEN" "https://api.themoviedb.org/3/search/movie?query=<title>&language=es-ES"
# Details (title, year) and credits (director, cast)
curl -s -H "Authorization: Bearer $TOKEN" "https://api.themoviedb.org/3/movie/<id>?language=es-ES"
curl -s -H "Authorization: Bearer $TOKEN" "https://api.themoviedb.org/3/movie/<id>/credits"
# Posters: English + no-language (use include_image_language=es,null for Spanish films)
curl -s -H "Authorization: Bearer $TOKEN" "https://api.themoviedb.org/3/movie/<id>/images?include_image_language=en,null"
```

- `posters[]` items have `file_path`, `width`, `height`, `iso_639_1`, `vote_average`. Keep `width >= 1000`; download from `https://image.tmdb.org/t/p/original<file_path>` and preview with `https://image.tmdb.org/t/p/w342<file_path>`.
- The API key also works as `?api_key=<key>` instead of the Bearer header.
- Verified working on 2026-12-28 (movie 311: 58 posters).

## Fallback when TMDB blocks direct access (Cloudflare "Just a moment...")
The TMDB movie page usually loads with plain `curl`, but `/movie/<id>/images/posters` often returns a Cloudflare challenge (title "Just a moment..."), even with browser headers. Working solution when the API is unavailable: fetch the public posters page through the reader proxy `r.jina.ai` (no API key needed):

```bash
curl -sL -m 60 "https://r.jina.ai/https://www.themoviedb.org/movie/<id>/images/posters?image_language=en" -o /tmp/posters.txt
```

- Use `image_language=es` for Spanish films, or drop the parameter for all languages.
- The output is markdown. Each poster appears as `[WxH](https://image.tmdb.org/t/p/original/<path>.jpg "View Original")`. Extract with: `re.findall(r'\[(\d+)x(\d+)\]\(https://image\.tmdb\.org/t/p/original/([^ ]+)\.jpg', text)` and de-duplicate by path.
- Keep only width >= 1000px. For previews, download `https://image.tmdb.org/t/p/w342/<path>.jpg` (the image CDN is not blocked), build numbered contact sheets with Pillow (12 per sheet, label `#N WxH`) and show them to the user to pick.
- Only public page URLs are sent to the proxy. Download the chosen poster directly from `https://image.tmdb.org/t/p/original/<path>.jpg`.
- Verified working on 2026-12-28 (Once Upon a Time in America, TMDB 311).

## Slug rules
- Lowercase, ASCII only (strip accents)
- Spaces/special chars → hyphens
- Strip trailing hyphens

## Thumbnails
Every poster MUST have a corresponding thumbnail for the "All movies" grid view.

- Location: `assets/images/movies/<year>/thumbs/<slug>.jpg`
- Width: 300px (height proportional)
- Quality: JPEG 80%, optimized
- Generate with Python/Pillow:
  ```python
  from PIL import Image
  img = Image.open(src)
  ratio = 300 / img.width
  img_resized = img.resize((300, int(img.height * ratio)), Image.LANCZOS)
  img_resized.save(dst, "JPEG", quality=80, optimize=True)
  ```
- The "All" view (`#/movies`) uses these thumbs via Intersection Observer (lazy loading on scroll)
- If Pillow is not available, install with: `sudo apt-get install -y python3-pil`

## Important
- ALWAYS verify the TMDB movie ID is correct before downloading (check `<title>` tag)
- ALWAYS confirm with user before downloading — present movie details (title, year, director, cast, poster link)
- When there are multiple versions (remakes, reboots), ask which one
- Spanish films keep their original name and Spanish poster
- Poster preference: default to the full official poster with credits and technical billing block (cast, director, laurels), not minimalist/teaser art
- The SPA auto-detects new years from movies.json — no other code changes needed
- Update README.md tree if a new year folder is created
- When editing `README.md`, do NOT hard-wrap lines: keep each paragraph, list item, or table row on a single line (no manual mid-sentence line breaks). See `project-docs.md` for the full documentation writing style.

## Learned poster preferences

Goal: make poster recommendations more precise over time from the user's actual choices. The user ALWAYS confirms the final pick — this section only sharpens which option is recommended, it does NOT enable automatic selection.

### Workflow addition
- Before presenting poster options (step 7), read `docs/poster-decisions.md` and the preferences below, then mark one option as **Recommended** and briefly explain why it fits the user's history.
- After the user confirms a choice, APPEND a structured entry to `docs/poster-decisions.md` (newest at the bottom) using the attributes listed there.
- Entries marked `excluded_from_preferences: yes` must be ignored when recommending and when updating the distilled preferences (the user asked that those choices do not influence future recommendations).
- If a new pattern emerges or the trend shifts, update the "Distilled preferences" list below so recommendations stay accurate.

### Distilled preferences (preliminary — low-medium confidence, 7 data points)
- Prefers the full official theatrical poster: top-billed cast names, full billing block / technical credits, festival laurels, and press quotes present.
- Prefers real character photography over artistic collage, minimalist, or teaser art.
- Real photography outweighs credits: an illustrated/alternative poster with a billing block loses to an official photographic one without it — but the best is the original theatrical one-sheet with both (Miller's Crossing: switched to the 1990 poster with press quote + billing + NYFF line). Search beyond the first page/all languages before settling for a textless variant.
- Laurels + billing block outweigh higher resolution, as long as the poster meets the 1000px minimum (Club Kid).
- When no option has credits, prefer the official ensemble/lead-character key art over scene stills.
- For Spanish-language/European films, prefers the Spanish-language poster.
- Confidence will increase as more entries accumulate in `docs/poster-decisions.md`; treat these as tentative until the log shows a consistent pattern across several films.
