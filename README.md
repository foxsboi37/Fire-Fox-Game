# Fire Fox vs Ice Wolf: Frozen Siege

PC keyboard-only vertical arcade shooter: three wave-based levels and one Ice Wolf boss fight.

## Files

- `index.html` — game page
- `style.css` — desktop layout
- `game.js` — all gameplay logic
- `assets/background.png` — optional custom art (the game works without it)

## Controls

- Arrow keys: move aiming reticle, not character
- Space: hold to shoot fireballs toward the reticle
- Enter: start or restart
- P: pause / resume

Shoot every crystal to clear each wave, before they descend to your shrine. Survive three levels of waves; then defeat the 100-HP Ice Wolf boss. Shoot falling icicles to protect the stationary shrine. The game ends if your shrine loses three lives.

## Play locally

Open `index.html` in a desktop browser. All files use relative paths; no npm, build, or dependencies are necessary.

## Publish on GitHub Pages

1. Create a **public** GitHub repository.
2. Upload `index.html`, `style.css`, and `game.js` to the repository **root**. Optionally upload your artwork to `assets/background.png`.
3. In repository **Settings > Pages**, under **Build and deployment**, select **Deploy from a branch**.
4. Select **main** (or your default branch) and **/(root)**, then **Save**.
5. View the published URL displayed at Settings > Pages.

The game uses relative URLs, so it works at GitHub Pages project-site subpaths.
