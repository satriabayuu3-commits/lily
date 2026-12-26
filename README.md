# Lily Bouquet

A portrait 9:16 bouquet animation built from the supplied \`lily_bouquet.py\` renderer.

## How it works
- \`lily_bouquet.py\` is the original 3D flower, paper, ribbon, and lighting source.
- \`render_assets.py\` renders transparent bouquet layers and a real 3D rotation loop from that source.
- \`main.js\` assembles the layers, reveals lilies one by one, draws a separate animated butterfly, and then plays the pre-rendered rotation.
- The browser does not run the heavy Python renderer. It only draws optimized WebP assets on a small canvas.

## Generate assets locally
\`\`\`bash
python -m pip install numpy pillow
python render_assets.py static
python render_assets.py spin
python -m http.server 8000
\`\`\`
Then open \`http://localhost:8000\`.

GitHub Actions runs \`render_assets.py\` when the source or renderer changes and commits the generated files in \`assets/\`. GitHub Pages then publishes the updated site.

Tap/click the artwork or press \`R\` / \`Space\` to replay the assembly.
