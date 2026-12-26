# Lily Bouquet — ASCII Particle Version

A portrait 3D lily bouquet study inspired by the supplied reference video and the uploaded \`lily_bouquet.py\` source. The scene is rendered in Three.js, then converted into colored code-like glyphs on a black canvas. The bouquet assembles in layers from drifting particles.

## Files
- \`index.html\` — page shell and Three.js import map.
- \`style.css\` — black 9:16 portrait layout.
- \`main.js\` — procedural lilies, rose filler, leaves, wrapper, ribbon, butterfly, ASCII rendering, and assembly animation.

## Run locally
Open the folder in VS Code and use Live Server, or run:
\`\`\`bash
py -m http.server 8000
\`\`\`
Then open \`http://localhost:8000\`.

## Deploy on GitHub Pages
1. Open **Settings → Pages**.
2. Choose **Deploy from a branch**.
3. Select branch \`main\` and folder \`/(root)\`.
4. Save and wait for deployment.

Three.js and JetBrains Mono are loaded from CDNs, so the page needs an internet connection when opened. Tap/click the canvas or press \`R\` to replay the assembly animation.