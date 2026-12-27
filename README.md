# Halcyon S1 model viewer

A browser 3D viewer for an original concept supercar, the Halcyon S1. You can look at it from any angle the way you would a part in a CAD program.

The car is built entirely in code (`js/car.js`) from curves and shapes, so there are no model files to download and no licence questions about the design. It is not based on any real car or brand.

## What it does

- **Orbit, pan, zoom**: left-drag to orbit, right-drag (or Shift-drag) to pan, scroll to zoom toward the pointer, double-click a point to focus on it. Touch works with one and two fingers.
- **View cube**: click a face, edge or corner to fly the camera there. Preset buttons for Iso, Front, Back, Left, Right, Top and Fit.
- **Orthographic or perspective** projection.
- **Render modes**: Shaded, Edges, Wire, X-ray and Clay.
- **Dimensions**: length, width, height and wheelbase, drawn in the scene in millimetres.
- **Section cut**: slice across, lengthwise or level, and drag the plane through the car.
- **Exploded view** slider, **scissor doors**, **lights**, **spinning wheels**, **steering** and a **turntable**.
- **Paint**: eight colours or any custom colour, in gloss, metallic or satin.
- **Status bar** with camera position, the point under the pointer (mm) and the part's name.
- **Save image** of the current view as a PNG.
- Keyboard shortcuts (press `H` or `?` in the viewer to see them all).

## Run it on your computer

It is a static site with no build step. Browsers block ES modules on `file://`, so serve the folder:

```bash
cd car-viewer
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Put it on GitHub Pages

1. On GitHub, create a new **public** repository, for example `3d-car-showcase`. Leave it empty (no README).
2. Push these files to the `main` branch, keeping the folder layout (`index.html` at the top level):

   ```bash
   cd car-viewer
   git init -b main
   git add .
   git commit -m "Halcyon S1 3D model viewer"
   git remote add origin https://github.com/SurathDurgaprasad/3d-car-showcase.git
   git push -u origin main
   ```

3. In the repository, open **Settings > Pages**. Under **Build and deployment**, set **Source** to **Deploy from a branch**, pick **main** and **/ (root)**, and save.
4. After a minute or two the site is live at `https://surathdurgaprasad.github.io/3d-car-showcase/`.

The empty `.nojekyll` file tells Pages to serve the files as they are.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | Page layout, controls and the import map for Three.js |
| `style.css` | Look of the interface, light and dark |
| `js/main.js` | Viewer: renderer, cameras, controls, modes, dimensions, section cut, UI |
| `js/car.js` | The procedural car: body skin, glass, doors, wheels, wing, cabin |
| `js/viewcube.js` | The orientation cube |
| `vendor/three/` | Three.js r171 and three add-ons, copied unchanged so the site works offline and with no CDN |

## Change the car

All the body proportions are the `curve([...])` keys near the top of `js/car.js`: `halfWidth`, `topLine` (roof and bonnet height), `beltLine`, `sillLine`, `squareness` and `tumble`. Each pair is `[x position in metres, value]`, with the front of the car at `x = 2.31`. Paint colours are in `PAINTS` in `js/main.js`.

## Credits

- [Three.js](https://threejs.org/) r171, MIT licence. The licence text is in `vendor/three/LICENSE`.
- Interface font: [Saira Semi Condensed](https://fonts.google.com/specimen/Saira+Semi+Condensed), SIL Open Font Licence, loaded from Google Fonts.
