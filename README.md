# Shivam Rathore — 3D portfolio

An interactive WebGL portfolio built in plain HTML, CSS and JavaScript. Three.js is loaded from a CDN and there is no build step.

- `index.html`: content and structure
- `style.css`: all styling, including the responsive and reduced-motion rules
- `js/ui.js`: preloader, custom cursor, magnetic buttons, 3D tilt cards, skills sphere and scroll effects
- `js/scene.js`: the Three.js scene, with a shader-displaced iridescent orb that moves to a new pose for each section, plus rings, orbiting dust and a parallax starfield

## Run locally

ES modules need a server, so opening the file directly will not work:

```
python3 -m http.server 5178
```

Then open http://localhost:5178. If WebGL is unavailable, the page falls back to a CSS orb and keeps working.
