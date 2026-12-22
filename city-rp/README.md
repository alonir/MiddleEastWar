# Harbor District

A self-contained 3D city roleplay game. Walk the open coastal streets in third person with the camera behind the character, talk to pedestrians, and drive cars. Three.js is vendored in `vendor/`, so the game runs from a local static file host with no extra install.

## Open locally

From the repository root:

```bash
python3 -m http.server 8765 --bind 127.0.0.1 --directory city-rp
```

Then open [http://127.0.0.1:8765](http://127.0.0.1:8765).

## Controls

- **W/S** or **up/down**: walk forward or back, or accelerate and brake in a car
- **A/D** or **left/right**: turn on foot, or steer in a car
- **Mouse drag**: look around
- **Shift**: jog
- **E** or **Enter**: enter a nearby car, or exit the current car
- **T**: talk to a pedestrian in range
- Language button: English / Hebrew labels

## What is in the city

Original sunny coastal city with wide streets, downtown towers, a beach, pier, waterfront, Coast Freeway, palm trees, and traffic. Pedestrians walk the sidewalks. Some cars are parked; others follow road and freeway loops. A minimap shows the open city. The player cannot walk through buildings or into the water. Driven cars stay on roads, the freeway, crosswalks, and the parking lot.

Three.js is MIT licensed.
