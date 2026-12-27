# 3D car showcase

A browser 3D showroom of eleven original cars, from supercars to realistic everyday performance cars. You can look at each one from any angle the way you would a part in a CAD program.

Live site (once GitHub Pages is on): https://surathdurgaprasad.github.io/3d-car-showcase/

Every car is built entirely in code (`js/car.js` plus the numbers in `js/cars.js`), so there are no model files to download and no licence questions about the designs. None of them is based on a real car or brand.

## The cars

| Car | Type | Doors | Look |
| --- | --- | --- | --- |
| Halcyon S1 | Mid-engine supercar | Scissor | Cab-forward, engine louvres, fixed rear wing |
| Strix R | Track hypercar | Gullwing | Wide and low, roof scoop, shark fin, swan-neck wing |
| Vela GT | Front-engine grand tourer | Front-hinged | Long bonnet, fastback glass, ducktail, quad exhausts |
| Nimbus E | Electric hypercar | Butterfly | Teardrop body, panoramic roof, light bars, aero wheels |
| Aegis P1 | Endurance race prototype | Butterfly | Bubble canopy between tall fenders, big fin, wide wing |
| Lumen Spyder | Open-top roadster | Front-hinged | No roof, wind deflector, twin roll hoops, headrest fairings |
| Rook XR | Rally supercar | Front-hinged | Lifted on chunky tyres, flared arches, roof light bar, mud flaps |
| Kairo W | Wedge supercar | Scissor | Straight-line wedge, louvred engine cover, full-width tail light |
| Sable S | Four-door sports sedan | Four, front-hinged | Real-world proportions, boot, quad exhausts, rear seats |
| Atlas X | Performance SUV | Four, front-hinged | Tall body on big wheels, roof rails, hatch spoiler |
| Pico RS | Hot hatch | Two, front-hinged | Short and wide three-door hatchback with a roof spoiler |

Link straight to a car with its id after `#`, for example `#strix-r`.

## What you can do

- **Orbit, pan, zoom**: left-drag to orbit, right-drag (or Shift-drag) to pan, scroll to zoom toward the pointer, double-click a point to focus on it. Touch works with one and two fingers.
- **View cube**: click a face, edge or corner to fly there. Buttons for Iso, Front, Back, Left, Right, Top and Fit.
- **Play tour**: the camera moves around the car on its own until you touch it.
- **Orthographic or perspective** projection.
- **Render modes**: Shaded, Edges, Wire, X-ray and Clay.
- **Scenes**: Studio, Night (dark showroom, headlight beams and glow), Sunset and Blueprint.
- **Measure**: click two points on the car to get the distance in millimetres, with the X, Y and Z parts.
- **Dimensions**: length, width, height and wheelbase drawn in the scene.
- **Section cut**: slice across, lengthwise or level, and drag the plane through the car.
- **Move parts**: open the doors (each car has its own kind), lights, spinning wheels, steering, ride height and an exploded view.
- **Paint**: eight colours or any custom colour, in gloss, metallic or satin, plus racing stripes in five colours.
- **Wheels**: four rim designs, five wheel finishes and five caliper colours.
- **Realistic details**: see-through tinted glass with a modelled cabin, panel gaps, door handles, wipers, projector headlights, tyre tread, wheel nuts, number plates showing the model name, and studio softbox reflections.
- **Status bar**: camera position, the point under the pointer (mm) and the name of the part.
- **Save image** of the current view as a PNG.
- Keyboard shortcuts: press `H` or `?` in the viewer to see them all.

## Run it on your computer

It is a static site with no build step. Browsers block ES modules on `file://`, so serve the folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## GitHub Pages

1. In the repository, open **Settings > Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**, pick **main** and **/ (root)**, and save.
3. After a minute or two the site is live at `https://surathdurgaprasad.github.io/3d-car-showcase/`.

The empty `.nojekyll` file tells Pages to serve the files as they are.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | Page layout, controls and the import map for Three.js |
| `style.css` | Look of the interface, light and dark, plus scene tweaks |
| `js/main.js` | Viewer: renderer, cameras, controls, scenes, modes, measuring, dimensions, section cut, UI |
| `js/car.js` | The procedural car builder: body skin, glass, doors, wheels, wings, cabin |
| `js/cars.js` | The eleven car designs as numbers |
| `js/viewcube.js` | The orientation cube |
| `vendor/three/` | Three.js r171 and the add-ons it uses, copied unchanged so the site needs no CDN |

## Add or change a car

Copy an entry in `js/cars.js` and change its numbers. The body comes from the `curves` keys: `halfWidth`, `topLine` (roof and bonnet height), `beltLine`, `sillLine`, `squareness` and `tumble`. Each pair is `[x position in metres, value]`, with the nose at `dims.front`. Keep the bonnet higher than the top of the wheel arch (`wheelR + archR`) over each axle. Door types are `scissor`, `gullwing`, `conventional` and `butterfly`; wing types are `fixed`, `swan`, `ducktail` and `none`. Use `doors` for more than one door per side, `fixedWindows` for quarter glass, `panels` for bonnet and boot shut lines, `plates` and `roofRails` for those parts, `roadster` for an open cockpit, `rally` for the roof light bar, skid plate and mud flaps, and `floorY` with a higher `sillLine` for more ground clearance.

## Credits

- [Three.js](https://threejs.org/) r171, MIT licence. The licence text is in `vendor/three/LICENSE`.
- Interface font: [Saira Semi Condensed](https://fonts.google.com/specimen/Saira+Semi+Condensed), SIL Open Font Licence, loaded from Google Fonts.
