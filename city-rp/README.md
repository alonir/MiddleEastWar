# Harbor District

A self-contained 3D city roleplay game. Walk the streets in third person, talk to pedestrians, and drive cars. Three.js is vendored in `vendor/`, so the game runs from a local static file host with no extra install.

## Open locally

From the repository root:

```bash
python3 -m http.server 8765 --bind 127.0.0.1 --directory city-rp
```

Then open [http://127.0.0.1:8765](http://127.0.0.1:8765).

## Controls

- **WASD** or **arrow keys**: walk, or drive after entering a car
- **Mouse drag**: look around
- **Shift**: jog
- **E** or **Enter**: enter a nearby car, or exit the current car
- **T**: talk to a pedestrian in range
- Language button: English / Hebrew labels

## What is in the city

Fictional downtown grid with named streets, sidewalks, crosswalks, 3D buildings, a park, a plaza, and a parking lot. Pedestrians walk the sidewalks. Some cars are parked; others follow road loops. The player cannot walk through buildings. Driven cars stay on roads, crosswalks, and the parking lot.

Three.js is MIT licensed.
