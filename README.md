# EYEBOT.TATTOO — First Draft Interactive Site

First draft prototype for **Chloé (`@eyebot.tattoo`)**, Alien Psychedelic Tattoo Artist & 3D Creator in Rouen (`@black.dahlia_tattooshop`).

## Features Included
- **3D Interactive Hero (`src/three/heroPlanet.js`)**: Rotating mossy alien planet with bioluminescent corals/mushrooms, Eyebot ring, starfield, and sci-fi Exploration Program HUD.
- **Interactive 3D Solar System & Bestiary (`src/three/solarSystem.js`)**: 4 orbiting alien planets (`ABYSSIA-IX`, `MYCELIA-V`, `PYROCLAST-IV`, `NOCTURNA-Ø`). Click any planet (or use the bottom planet dock) to scan its biome and browse its tattoo flashes.
- **3D Chrome Avatar Tattoo Visualizer (`src/three/avatarStudio.js`)**: Stylized low-poly chrome mannequin lit with purple, gold, and cyan studio rim lights. Select any flash (or upload your own image), choose a body zone, and adjust size (cm), X/Y position, rotation, ink opacity, and mannequin finish.
- **Flash Reservation & Deposit Flow**: Pre-filled from the Bestiary or Avatar 3D studio, with €50 deposit summary ready for Stripe Checkout / Stripe Payment Links.
- **Artifacts Shop & Cart Drawer**: Handcrafted 3D pendants and figurines with finish selectors and slide-out inventory cart.
- **Visual Archives Gallery + Lightbox + Contact & Socials + FR/EN Toggle + Optional Sci-Fi HUD SFX**.

## Running Locally (Zero Dependencies)
From PowerShell inside this folder:
```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1
```
Then open `http://localhost:4173` in your browser.

## Next Steps for Production (`eyebot.tattoo`)
1. **Swap in Chloé's real Blender `.glb` 3D models**: Use Three.js `GLTFLoader` in `src/three/heroPlanet.js`, `solarSystem.js`, and `avatarStudio.js` to load her exported `.glb` planets, figurines, and human mannequin.
2. **Replace placeholder flash & gallery photos**: Drop her real PNGs/JPGs into `public/assets/flashes/` and `public/assets/artifacts/` and update `src/data/catalog.js`.
3. **Secure Payments (Micro-entreprise FR)**: Connect **Stripe Payment Links** or **Stripe Checkout** (no bank card data is ever handled by the site; supports CB, Apple Pay, Google Pay, and automatic invoices).
4. **Hosting & Domain**: Deploy the folder to **Cloudflare Pages**, **Netlify**, or **Vercel** (free static tier) and point the `eyebot.tattoo` domain DNS to it.
