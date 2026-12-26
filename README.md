# Lily Bouquet

A 9:16 animated lily bouquet based on the supplied reference and the original `lily_bouquet.py` renderer. The bouquet artwork keeps the source's colored code-glyph look; JavaScript animates particles as the wrapper, flowers, and code panel come together.

## Files
- `index.html` — page shell.
- `style.css` — black portrait layout.
- `main.js` — particle assembly animation and replay controls.
- `art-part-00.txt` through `art-part-05.txt` — compressed artwork data used by the page.

## Run locally
Open the folder with VS Code Live Server, or run:
```bash
py -m http.server 8000
```
Then open `http://localhost:8000`.

## Deploy on GitHub Pages
1. Open **Settings → Pages**.
2. Choose **Deploy from a branch**.
3. Select branch `main` and folder `/(root)`.
4. Save and wait for deployment.

Tap/click the artwork or press `R` / `Space` to replay the animation. The page no longer depends on Three.js or an external font CDN.