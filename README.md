# kartiknagani.in

Personal portfolio for Kartik Nagani.

- `/` is the home page: a 3D cube swarm that rebuilds into each project as you scroll (Tappy, Sabri Logistics, Localio), a horizontal-scroll timeline, and the doors to both sides
- `/ai` is the AI engineering portfolio
- `/gtm` is the GTM and outbound portfolio

Plain static HTML. No build step, no dependencies. Three.js and fonts are self-hosted in `/assets`.

- `assets/site.css`: design tokens, cursor, page-transition curtain, reveals, nav, buttons
- `assets/motion.js`: smooth scroll, custom cursor, magnetic buttons, tilt, split-text reveals, counters, parallax, marquee, horizontal scroll, theme morphing, page transitions
- `assets/swarm.js`: the home page's Three.js cube swarm
- `assets/inner.css`: shared layout for `/ai` and `/gtm`

Everything respects `prefers-reduced-motion`. Deployed on Vercel.

Run locally: `python -m http.server 4321` and open http://localhost:4321.
