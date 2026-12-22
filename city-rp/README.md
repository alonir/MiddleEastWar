# Harbor District

A self-contained 2D top-down city roleplay game. Walk the streets, talk to pedestrians, and drive cars. No server or install is required beyond a local static file host.

## Open locally

From the repository root:

```bash
python3 -m http.server 8765 --bind 127.0.0.1 --directory city-rp
```

Then open [http://127.0.0.1:8765](http://127.0.0.1:8765).

You can also open `city-rp/index.html` directly in a browser.

## Controls

- **WASD** or **arrow keys**: walk, or drive after entering a car
- **Shift**: jog
- **E** or **Enter**: enter a nearby car, or exit the current car
- **T**: talk to a pedestrian in range
- Language button: English / Hebrew labels

## What is in the city

Fictional downtown grid with named streets, sidewalks, crosswalks, buildings, a park, a plaza, and a parking lot. Pedestrians walk the sidewalks. Some cars are parked; others follow road loops. The player cannot walk through buildings. Driven cars stay on roads, crosswalks, and the parking lot.
