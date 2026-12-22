(() => {
    const TILE = 36;
    const COLS = 78;
    const ROWS = 58;
    const WORLD_W = COLS * TILE;
    const WORLD_H = ROWS * TILE;

    const T = {
        GRASS: 0,
        ROAD: 1,
        SIDEWALK: 2,
        BUILDING: 3,
        CROSSWALK: 4,
        PARK: 5,
        PARKING: 6,
        PLAZA: 7,
    };

    const H_ROADS = [
        { start: 7, width: 3, name: "Harbor Ave" },
        { start: 22, width: 3, name: "Market St" },
        { start: 37, width: 3, name: "Park Blvd" },
        { start: 50, width: 3, name: "South Rd" },
    ];
    const V_ROADS = [
        { start: 7, width: 3, name: "1st Ave" },
        { start: 24, width: 3, name: "2nd Ave" },
        { start: 41, width: 3, name: "3rd Ave" },
        { start: 58, width: 3, name: "4th Ave" },
    ];

    const I18N = {
        en: {
            title: "Harbor District",
            onFoot: "On foot",
            driving: "Driving",
            help: "WASD / arrows: walk · E / Enter: enter or exit car · T: talk · Shift: jog",
            startTitle: "Harbor District",
            startBlurb: "A fictional downtown you can walk, talk, and drive through. Stay on sidewalks and streets. Buildings are solid.",
            startBtn: "Start walking",
            langBtn: "עברית",
            enterCar: "Press E to enter the car",
            exitCar: "Press E to exit the car",
            talkTo: (name) => `Press T to talk to ${name}`,
            nearby: (name) => `Near ${name}`,
            blocked: "Buildings block the way",
            needRoad: "Cars stay on the road",
            speed: (n) => `${n} km/h`,
        },
        he: {
            title: "רובע הנמל",
            onFoot: "ברגל",
            driving: "נוהג",
            help: "WASD / חצים: הליכה · E / Enter: כניסה או יציאה מרכב · T: שיחה · Shift: ריצה",
            startTitle: "רובע הנמל",
            startBlurb: "מרכז עיר בדיוני שאפשר ללכת, לדבר ולנהוג בו. הישארו על מדרכות וכבישים. בניינים חוסמים מעבר.",
            startBtn: "התחל ללכת",
            langBtn: "English",
            enterCar: "לחצו E כדי להיכנס לרכב",
            exitCar: "לחצו E כדי לצאת מהרכב",
            talkTo: (name) => `לחצו T כדי לדבר עם ${name}`,
            nearby: (name) => `ליד ${name}`,
            blocked: "בניינים חוסמים את הדרך",
            needRoad: "רכבים נשארים על הכביש",
            speed: (n) => `${n} קמ״ש`,
        },
    };

    const BUILDING_STYLES = [
        { roof: "#8b5a3c", wall: "#6e4630", trim: "#d9c4a8", label: "Apartments" },
        { roof: "#6d7378", wall: "#4f555a", trim: "#cfd6db", label: "Offices" },
        { roof: "#9a4a3a", wall: "#7a382c", trim: "#f0d2c4", label: "Shops" },
        { roof: "#4f6d5a", wall: "#3b5344", trim: "#d5e4d8", label: "Clinic" },
        { roof: "#3f5870", wall: "#2e4256", trim: "#d3deea", label: "Bank" },
        { roof: "#7a6240", wall: "#5c492e", trim: "#ead9b8", label: "Cafe" },
        { roof: "#5a4d6b", wall: "#433850", trim: "#ddd4ea", label: "Hotel" },
        { roof: "#6a7044", wall: "#505632", trim: "#e2e6c8", label: "School" },
        { roof: "#8a7048", wall: "#6a5434", trim: "#f0e2c4", label: "Market" },
        { roof: "#4d5c66", wall: "#39464e", trim: "#d5dee4", label: "Garage" },
    ];

    const NPC_DEFS = [
        { name: "Maya", shirt: "#c45c26", pants: "#2c3a4a", line: "Morning. The market on 2nd is busy today." },
        { name: "Jonah", shirt: "#2f6f8f", pants: "#243040", line: "Watch the crosswalks. Drivers here actually stop." },
        { name: "Leah", shirt: "#7a4d8a", pants: "#2b2433", line: "The park is quiet if you want a slower walk." },
        { name: "Omar", shirt: "#3d7a4a", pants: "#1f2a24", line: "Harbor Ave runs all the way to the east lots." },
        { name: "Nina", shirt: "#b0892e", pants: "#3a3020", line: "Those parked cars by the curb are unlocked for visitors." },
        { name: "Eli", shirt: "#8a3d3d", pants: "#2a2222", line: "City Hall plaza is the open square in the middle." },
        { name: "Ruth", shirt: "#3d5a8a", pants: "#222838", line: "I walk this block every afternoon. Same loop." },
        { name: "Samir", shirt: "#4a6a3a", pants: "#24301c", line: "If you take a car, keep it on the asphalt." },
        { name: "Hana", shirt: "#8a5a6a", pants: "#32242a", line: "The cafe on Park Blvd just opened." },
        { name: "David", shirt: "#4a4a4a", pants: "#1c1c1c", line: "South Road is the long way around downtown." },
    ];

    const canvas = document.getElementById("game");
    const ctx = canvas.getContext("2d");
    const overlay = document.getElementById("start-overlay");
    const startBtn = document.getElementById("start-btn");
    const langBtn = document.getElementById("lang-btn");
    const titleLabel = document.getElementById("title-label");
    const modeLabel = document.getElementById("mode-label");
    const promptLabel = document.getElementById("prompt-label");
    const speedLabel = document.getElementById("speed-label");
    const helpLabel = document.getElementById("help-label");
    const startTitle = document.getElementById("start-title");
    const startBlurb = document.getElementById("start-blurb");
    const talkBox = document.getElementById("talk-box");
    const talkName = document.getElementById("talk-name");
    const talkLine = document.getElementById("talk-line");

    const keys = new Set();
    let lang = "en";
    let running = false;
    let lastTs = 0;
    let talkTimer = 0;
    let statusFlash = "";
    let statusTimer = 0;

    const map = [];
    const buildings = [];
    const sidewalkCells = [];
    const roadCells = [];
    const npcs = [];
    const cars = [];

    const player = {
        x: 0,
        y: 0,
        r: 10,
        dir: 0,
        walk: 0,
        inCar: null,
    };

    const camera = { x: 0, y: 0 };

    function t() {
        return I18N[lang];
    }

    function idx(c, r) {
        return r * COLS + c;
    }

    function inBounds(c, r) {
        return c >= 0 && r >= 0 && c < COLS && r < ROWS;
    }

    function tileAtCell(c, r) {
        if (!inBounds(c, r)) return T.BUILDING;
        return map[idx(c, r)];
    }

    function tileAtWorld(x, y) {
        return tileAtCell(Math.floor(x / TILE), Math.floor(y / TILE));
    }

    function isRoadBand(c, r, bands, axis) {
        const v = axis === "h" ? r : c;
        return bands.some((b) => v >= b.start && v < b.start + b.width);
    }

    function onAnyRoad(c, r) {
        return isRoadBand(c, r, H_ROADS, "h") || isRoadBand(c, r, V_ROADS, "v");
    }

    function nearRoad(c, r) {
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dc === 0 && dr === 0) continue;
                if (onAnyRoad(c + dc, r + dr)) return true;
            }
        }
        return false;
    }

    function isWalkableTile(tile) {
        return tile === T.ROAD || tile === T.SIDEWALK || tile === T.CROSSWALK
            || tile === T.PARK || tile === T.PARKING || tile === T.PLAZA || tile === T.GRASS;
    }

    function isDriveTile(tile) {
        return tile === T.ROAD || tile === T.CROSSWALK || tile === T.PARKING;
    }

    function circleHitsBuilding(x, y, radius) {
        const minC = Math.floor((x - radius) / TILE);
        const maxC = Math.floor((x + radius) / TILE);
        const minR = Math.floor((y - radius) / TILE);
        const maxR = Math.floor((y + radius) / TILE);
        for (let r = minR; r <= maxR; r++) {
            for (let c = minC; c <= maxC; c++) {
                if (tileAtCell(c, r) !== T.BUILDING) continue;
                const nearestX = Math.max(c * TILE, Math.min(x, (c + 1) * TILE));
                const nearestY = Math.max(r * TILE, Math.min(y, (r + 1) * TILE));
                const dx = x - nearestX;
                const dy = y - nearestY;
                if (dx * dx + dy * dy < radius * radius) return true;
            }
        }
        return false;
    }

    function circleHitsSolidWorld(x, y, radius) {
        if (x < radius || y < radius || x > WORLD_W - radius || y > WORLD_H - radius) return true;
        return circleHitsBuilding(x, y, radius);
    }

    function generateMap() {
        map.length = 0;
        buildings.length = 0;
        sidewalkCells.length = 0;
        roadCells.length = 0;

        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                map.push(T.GRASS);
            }
        }

        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (onAnyRoad(c, r)) {
                    map[idx(c, r)] = T.ROAD;
                }
            }
        }

        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (map[idx(c, r)] === T.ROAD) continue;
                if (nearRoad(c, r)) map[idx(c, r)] = T.SIDEWALK;
            }
        }

        const blocks = [
            { c0: 11, r0: 11, c1: 22, r1: 20, kind: "build", style: 0 },
            { c0: 28, r0: 11, c1: 39, r1: 20, kind: "park" },
            { c0: 45, r0: 11, c1: 56, r1: 20, kind: "build", style: 1 },
            { c0: 62, r0: 11, c1: 73, r1: 20, kind: "build", style: 6 },
            { c0: 11, r0: 26, c1: 22, r1: 35, kind: "build", style: 2 },
            { c0: 28, r0: 26, c1: 39, r1: 35, kind: "plaza" },
            { c0: 45, r0: 26, c1: 56, r1: 35, kind: "build", style: 4 },
            { c0: 62, r0: 26, c1: 73, r1: 35, kind: "build", style: 3 },
            { c0: 11, r0: 41, c1: 22, r1: 48, kind: "parking" },
            { c0: 28, r0: 41, c1: 39, r1: 48, kind: "build", style: 8 },
            { c0: 45, r0: 41, c1: 56, r1: 48, kind: "build", style: 7 },
            { c0: 62, r0: 41, c1: 73, r1: 48, kind: "build", style: 5 },
            { c0: 1, r0: 11, c1: 5, r1: 20, kind: "build", style: 9 },
            { c0: 1, r0: 26, c1: 5, r1: 35, kind: "build", style: 0 },
            { c0: 1, r0: 41, c1: 5, r1: 48, kind: "park" },
            { c0: 66, r0: 1, c1: 76, r1: 5, kind: "build", style: 1 },
            { c0: 11, r0: 1, c1: 22, r1: 5, kind: "build", style: 6 },
            { c0: 28, r0: 1, c1: 39, r1: 5, kind: "build", style: 2 },
            { c0: 45, r0: 1, c1: 56, r1: 5, kind: "park" },
        ];

        for (const block of blocks) {
            fillBlock(block);
        }

        paintCrosswalks();
        paintDriveways();
        collectCells();
    }

    function fillBlock(block) {
        for (let r = block.r0; r <= block.r1; r++) {
            for (let c = block.c0; c <= block.c1; c++) {
                if (!inBounds(c, r)) continue;
                if (map[idx(c, r)] === T.ROAD || map[idx(c, r)] === T.SIDEWALK) continue;
                if (block.kind === "park") map[idx(c, r)] = T.PARK;
                else if (block.kind === "plaza") map[idx(c, r)] = T.PLAZA;
                else if (block.kind === "parking") map[idx(c, r)] = T.PARKING;
                else map[idx(c, r)] = T.BUILDING;
            }
        }
        if (block.kind === "build") {
            buildings.push({
                c0: block.c0,
                r0: block.r0,
                c1: block.c1,
                r1: block.r1,
                style: BUILDING_STYLES[block.style % BUILDING_STYLES.length],
            });
        }
    }

    function paintCrosswalks() {
        for (const h of H_ROADS) {
            for (const v of V_ROADS) {
                for (let r = h.start; r < h.start + h.width; r++) {
                    map[idx(v.start - 1, r)] = T.CROSSWALK;
                    map[idx(v.start + v.width, r)] = T.CROSSWALK;
                }
                for (let c = v.start; c < v.start + v.width; c++) {
                    map[idx(c, h.start - 1)] = T.CROSSWALK;
                    map[idx(c, h.start + h.width)] = T.CROSSWALK;
                }
            }
        }
    }

    function paintDriveways() {
        // Connect the southwest parking lot to 1st Ave and South Rd.
        for (let c = 10; c <= 12; c++) {
            map[idx(c, 44)] = T.PARKING;
            map[idx(c, 45)] = T.PARKING;
        }
        for (let r = 48; r <= 50; r++) {
            map[idx(16, r)] = T.PARKING;
            map[idx(17, r)] = T.PARKING;
        }
    }

    function collectCells() {
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const tile = map[idx(c, r)];
                if (tile === T.SIDEWALK) sidewalkCells.push({ c, r });
                if (tile === T.ROAD || tile === T.CROSSWALK || tile === T.PARKING) {
                    roadCells.push({ c, r });
                }
            }
        }
    }

    function cellCenter(c, r) {
        return { x: (c + 0.5) * TILE, y: (r + 0.5) * TILE };
    }

    function spawnNpcs() {
        npcs.length = 0;
        const used = new Set();
        NPC_DEFS.forEach((def, i) => {
            let cell = sidewalkCells[(i * 37) % sidewalkCells.length];
            let guard = 0;
            while (used.has(`${cell.c},${cell.r}`) && guard < 40) {
                cell = sidewalkCells[(i * 37 + guard * 11) % sidewalkCells.length];
                guard++;
            }
            used.add(`${cell.c},${cell.r}`);
            const pos = cellCenter(cell.c, cell.r);
            npcs.push({
                ...def,
                x: pos.x,
                y: pos.y,
                r: 9,
                dir: 0,
                walk: Math.random() * 10,
                target: null,
                pause: Math.random() * 1.5,
                speed: 38 + (i % 4) * 6,
            });
        });
    }

    function sidewalkNeighbors(c, r) {
        const out = [];
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (const [dc, dr] of dirs) {
            const nc = c + dc;
            const nr = r + dr;
            if (tileAtCell(nc, nr) === T.SIDEWALK || tileAtCell(nc, nr) === T.PLAZA || tileAtCell(nc, nr) === T.PARK) {
                out.push({ c: nc, r: nr });
            }
        }
        return out;
    }

    function pickNpcTarget(npc) {
        const c = Math.floor(npc.x / TILE);
        const r = Math.floor(npc.y / TILE);
        const options = sidewalkNeighbors(c, r);
        if (!options.length) {
            npc.target = { x: npc.x, y: npc.y };
            return;
        }
        const next = options[Math.floor(Math.random() * options.length)];
        npc.target = cellCenter(next.c, next.r);
    }

    function makeCar(opts) {
        return {
            x: opts.x,
            y: opts.y,
            angle: opts.angle,
            w: 22,
            h: 38,
            color: opts.color,
            speed: 0,
            parked: !!opts.parked,
            occupied: false,
            route: opts.route || null,
            routeIndex: opts.routeIndex || 0,
            cruise: opts.cruise || 70,
            name: opts.name || "Sedan",
        };
    }

    function roadCenterX(band) {
        return (band.start + band.width / 2) * TILE;
    }

    function roadCenterY(band) {
        return (band.start + band.width / 2) * TILE;
    }

    function spawnCars() {
        cars.length = 0;
        const parkedSpots = [
            { c: 8, r: 13, angle: Math.PI / 2, color: "#c0392b", name: "Red hatchback" },
            { c: 8, r: 16, angle: Math.PI / 2, color: "#2c3e50", name: "Navy sedan" },
            { c: 25, r: 8, angle: 0, color: "#d4ac0d", name: "Yellow taxi" },
            { c: 32, r: 8, angle: 0, color: "#1e8449", name: "Green wagon" },
            { c: 42, r: 28, angle: Math.PI / 2, color: "#ecf0f1", name: "White compact" },
            { c: 42, r: 32, angle: Math.PI / 2, color: "#5d6d7e", name: "Gray coupe" },
            { c: 13, r: 43, angle: 0, color: "#6c3483", name: "Purple sedan" },
            { c: 17, r: 45, angle: Math.PI, color: "#1a5276", name: "Blue van" },
            { c: 59, r: 23, angle: Math.PI / 2, color: "#b9770e", name: "Bronze SUV" },
            { c: 59, r: 38, angle: Math.PI / 2, color: "#212f3d", name: "Black sedan" },
        ];
        for (const spot of parkedSpots) {
            const pos = cellCenter(spot.c, spot.r);
            cars.push(makeCar({ ...spot, x: pos.x, y: pos.y, parked: true }));
        }

        const loops = [
            [
                { x: roadCenterX(V_ROADS[0]) - 10, y: roadCenterY(H_ROADS[0]) - 10 },
                { x: roadCenterX(V_ROADS[3]) - 10, y: roadCenterY(H_ROADS[0]) - 10 },
                { x: roadCenterX(V_ROADS[3]) - 10, y: roadCenterY(H_ROADS[3]) - 10 },
                { x: roadCenterX(V_ROADS[0]) - 10, y: roadCenterY(H_ROADS[3]) - 10 },
            ],
            [
                { x: roadCenterX(V_ROADS[1]) + 10, y: roadCenterY(H_ROADS[1]) + 10 },
                { x: roadCenterX(V_ROADS[1]) + 10, y: roadCenterY(H_ROADS[2]) + 10 },
                { x: roadCenterX(V_ROADS[2]) + 10, y: roadCenterY(H_ROADS[2]) + 10 },
                { x: roadCenterX(V_ROADS[2]) + 10, y: roadCenterY(H_ROADS[1]) + 10 },
            ],
            [
                { x: roadCenterX(V_ROADS[2]) - 10, y: roadCenterY(H_ROADS[0]) + 10 },
                { x: roadCenterX(V_ROADS[2]) - 10, y: roadCenterY(H_ROADS[3]) + 10 },
            ],
        ];

        const trafficColors = ["#2471a3", "#922b21", "#196f3d", "#7d6608"];
        loops.forEach((route, i) => {
            const start = route[0];
            const next = route[1];
            const angle = Math.atan2(next.y - start.y, next.x - start.x);
            cars.push(makeCar({
                x: start.x,
                y: start.y,
                angle,
                color: trafficColors[i % trafficColors.length],
                parked: false,
                route,
                routeIndex: 1,
                cruise: 78 + i * 8,
                name: "Traffic car",
            }));
        });
    }

    function spawnPlayer() {
        const start = cellCenter(12, 21);
        player.x = start.x;
        player.y = start.y;
        player.dir = 0;
        player.inCar = null;
        camera.x = player.x - canvas.width / 2;
        camera.y = player.y - canvas.height / 2;
    }

    function keyDown(e) {
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        keys.add(k);
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "Enter"].includes(e.key)) {
            e.preventDefault();
        }
        if (!running) return;
        if (k === "e" || e.key === "Enter") tryToggleCar();
        if (k === "t") tryTalk();
    }

    function keyUp(e) {
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        keys.delete(k);
    }

    function axis() {
        let x = 0;
        let y = 0;
        if (keys.has("a") || keys.has("ArrowLeft")) x -= 1;
        if (keys.has("d") || keys.has("ArrowRight")) x += 1;
        if (keys.has("w") || keys.has("ArrowUp")) y -= 1;
        if (keys.has("s") || keys.has("ArrowDown")) y += 1;
        return { x, y };
    }

    function dist(a, b) {
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        return Math.hypot(dx, dy);
    }

    function nearbyNpc() {
        let best = null;
        let bestD = 52;
        for (const npc of npcs) {
            const d = dist(player, npc);
            if (d < bestD) {
                best = npc;
                bestD = d;
            }
        }
        return best;
    }

    function nearbyCar() {
        const origin = player.inCar || player;
        let best = null;
        let bestD = 46;
        for (const car of cars) {
            if (player.inCar && car !== player.inCar) continue;
            const d = dist(origin, car);
            if (d < bestD) {
                best = car;
                bestD = d;
            }
        }
        return best;
    }

    function tryToggleCar() {
        if (player.inCar) {
            exitCar();
            return;
        }
        const car = nearbyCar();
        if (!car) return;
        enterCar(car);
    }

    function enterCar(car) {
        player.inCar = car;
        car.occupied = true;
        car.parked = false;
        car.speed = 0;
        player.x = car.x;
        player.y = car.y;
        hideTalk();
    }

    function exitCar() {
        const car = player.inCar;
        if (!car) return;
        const offsets = [
            { x: Math.cos(car.angle + Math.PI / 2) * 28, y: Math.sin(car.angle + Math.PI / 2) * 28 },
            { x: Math.cos(car.angle - Math.PI / 2) * 28, y: Math.sin(car.angle - Math.PI / 2) * 28 },
            { x: Math.cos(car.angle + Math.PI) * 30, y: Math.sin(car.angle + Math.PI) * 30 },
            { x: Math.cos(car.angle) * 30, y: Math.sin(car.angle) * 30 },
        ];
        let placed = false;
        for (const off of offsets) {
            const nx = car.x + off.x;
            const ny = car.y + off.y;
            if (!circleHitsSolidWorld(nx, ny, player.r) && isWalkableTile(tileAtWorld(nx, ny))) {
                player.x = nx;
                player.y = ny;
                placed = true;
                break;
            }
        }
        if (!placed) {
            player.x = car.x;
            player.y = car.y + 26;
        }
        car.occupied = false;
        car.speed = 0;
        car.parked = true;
        player.inCar = null;
    }

    function tryTalk() {
        if (player.inCar) return;
        const npc = nearbyNpc();
        if (!npc) return;
        talkName.textContent = npc.name;
        talkLine.textContent = npc.line;
        talkBox.hidden = false;
        talkTimer = 4.5;
        npc.pause = 1.2;
    }

    function hideTalk() {
        talkBox.hidden = true;
        talkTimer = 0;
    }

    function movePlayer(dt) {
        const { x, y } = axis();
        if (!x && !y) {
            player.walk *= 0.8;
            return;
        }
        const len = Math.hypot(x, y) || 1;
        const jog = keys.has("Shift") ? 1.55 : 1;
        const speed = 92 * jog;
        const nx = player.x + (x / len) * speed * dt;
        const ny = player.y + (y / len) * speed * dt;
        player.dir = Math.atan2(y, x);
        player.walk += dt * 10 * jog;

        if (!circleHitsSolidWorld(nx, player.y, player.r) && !hitsCar(nx, player.y, player.r, null)) {
            player.x = nx;
        }
        if (!circleHitsSolidWorld(player.x, ny, player.r) && !hitsCar(player.x, ny, player.r, null)) {
            player.y = ny;
        }
    }

    function hitsCar(x, y, radius, ignore) {
        for (const car of cars) {
            if (car === ignore) continue;
            if (Math.hypot(x - car.x, y - car.y) < radius + 14) return true;
        }
        return false;
    }

    function driveCar(dt) {
        const car = player.inCar;
        const left = keys.has("a") || keys.has("ArrowLeft");
        const right = keys.has("d") || keys.has("ArrowRight");
        const up = keys.has("w") || keys.has("ArrowUp");
        const down = keys.has("s") || keys.has("ArrowDown");

        if (up) car.speed += 160 * dt;
        else if (down) car.speed -= 140 * dt;
        else car.speed *= Math.pow(0.18, dt);

        car.speed = Math.max(-70, Math.min(210, car.speed));
        if (Math.abs(car.speed) < 4 && !up && !down) car.speed = 0;

        const steer = (left ? -1 : 0) + (right ? 1 : 0);
        if (steer && Math.abs(car.speed) > 6) {
            car.angle += steer * 2.3 * dt * Math.sign(car.speed) * Math.min(1, Math.abs(car.speed) / 80);
        }

        const nx = car.x + Math.cos(car.angle) * car.speed * dt;
        const ny = car.y + Math.sin(car.angle) * car.speed * dt;
        if (canDriveAt(nx, ny, car)) {
            car.x = nx;
            car.y = ny;
        } else {
            car.speed *= 0.2;
            flash(t().needRoad);
        }
        player.x = car.x;
        player.y = car.y;
        player.dir = car.angle;
    }

    function canDriveAt(x, y, car) {
        if (x < 16 || y < 16 || x > WORLD_W - 16 || y > WORLD_H - 16) return false;
        const samples = [
            [0, 0],
            [Math.cos(car.angle) * 16, Math.sin(car.angle) * 16],
            [Math.cos(car.angle) * -16, Math.sin(car.angle) * -16],
            [Math.cos(car.angle + Math.PI / 2) * 10, Math.sin(car.angle + Math.PI / 2) * 10],
            [Math.cos(car.angle - Math.PI / 2) * 10, Math.sin(car.angle - Math.PI / 2) * 10],
        ];
        for (const [ox, oy] of samples) {
            const tile = tileAtWorld(x + ox, y + oy);
            if (!isDriveTile(tile)) return false;
            if (circleHitsBuilding(x + ox, y + oy, 8)) return false;
        }
        for (const other of cars) {
            if (other === car) continue;
            if (Math.hypot(x - other.x, y - other.y) < 26) return false;
        }
        return true;
    }

    function updateNpcs(dt) {
        for (const npc of npcs) {
            if (npc.pause > 0) {
                npc.pause -= dt;
                continue;
            }
            if (!npc.target || dist(npc, npc.target) < 4) {
                if (Math.random() < 0.18) npc.pause = 0.4 + Math.random() * 1.4;
                pickNpcTarget(npc);
            }
            const dx = npc.target.x - npc.x;
            const dy = npc.target.y - npc.y;
            const d = Math.hypot(dx, dy) || 1;
            const step = npc.speed * dt;
            const nx = npc.x + (dx / d) * Math.min(step, d);
            const ny = npc.y + (dy / d) * Math.min(step, d);
            if (!circleHitsBuilding(nx, ny, npc.r)) {
                npc.x = nx;
                npc.y = ny;
            } else {
                pickNpcTarget(npc);
            }
            npc.dir = Math.atan2(dy, dx);
            npc.walk += dt * 8;
        }
    }

    function updateTraffic(dt) {
        for (const car of cars) {
            if (car.occupied || car.parked || !car.route) continue;
            const target = car.route[car.routeIndex];
            const dx = target.x - car.x;
            const dy = target.y - car.y;
            const d = Math.hypot(dx, dy);
            if (d < 10) {
                car.routeIndex = (car.routeIndex + 1) % car.route.length;
                continue;
            }
            const desired = Math.atan2(dy, dx);
            let diff = desired - car.angle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            car.angle += Math.max(-2.4 * dt, Math.min(2.4 * dt, diff));
            car.speed = car.cruise;
            const nx = car.x + Math.cos(car.angle) * car.speed * dt;
            const ny = car.y + Math.sin(car.angle) * car.speed * dt;
            if (canDriveAt(nx, ny, car)) {
                car.x = nx;
                car.y = ny;
            } else {
                car.routeIndex = (car.routeIndex + 1) % car.route.length;
            }
        }
    }

    function flash(msg) {
        statusFlash = msg;
        statusTimer = 1.1;
    }

    function updateCamera() {
        const focus = player.inCar || player;
        camera.x = focus.x - canvas.width / 2;
        camera.y = focus.y - canvas.height / 2;
        camera.x = Math.max(0, Math.min(WORLD_W - canvas.width, camera.x));
        camera.y = Math.max(0, Math.min(WORLD_H - canvas.height, camera.y));
    }

    function updateHud() {
        const copy = t();
        titleLabel.textContent = copy.title;
        modeLabel.textContent = player.inCar ? copy.driving : copy.onFoot;
        helpLabel.textContent = copy.help;
        speedLabel.textContent = player.inCar ? copy.speed(Math.round(Math.abs(player.inCar.speed) * 0.42)) : "";

        let prompt = "";
        if (statusTimer > 0) prompt = statusFlash;
        else if (player.inCar) prompt = copy.exitCar;
        else {
            const car = nearbyCar();
            const npc = nearbyNpc();
            if (car) prompt = copy.enterCar;
            else if (npc) prompt = copy.talkTo(npc.name);
        }
        promptLabel.textContent = prompt;
    }

    function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.translate(-camera.x, -camera.y);
        drawGround();
        drawRoadMarks();
        drawBuildings();
        drawStreetNames();
        drawCars();
        drawNpcs();
        if (!player.inCar) drawPerson(player.x, player.y, player.dir, player.walk, "#1f4e79", "#d7b08a", true);
        drawNpcRanges();
        ctx.restore();
        drawMinimap();
    }

    function visibleRange() {
        const c0 = Math.max(0, Math.floor(camera.x / TILE) - 1);
        const r0 = Math.max(0, Math.floor(camera.y / TILE) - 1);
        const c1 = Math.min(COLS - 1, Math.ceil((camera.x + canvas.width) / TILE) + 1);
        const r1 = Math.min(ROWS - 1, Math.ceil((camera.y + canvas.height) / TILE) + 1);
        return { c0, r0, c1, r1 };
    }

    function drawGround() {
        const { c0, r0, c1, r1 } = visibleRange();
        for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
                const tile = map[idx(c, r)];
                const x = c * TILE;
                const y = r * TILE;
                if (tile === T.ROAD || tile === T.CROSSWALK) ctx.fillStyle = "#3a3f44";
                else if (tile === T.SIDEWALK) ctx.fillStyle = "#b7b1a6";
                else if (tile === T.PARK) ctx.fillStyle = "#4f7a45";
                else if (tile === T.PLAZA) ctx.fillStyle = "#cfc6b6";
                else if (tile === T.PARKING) ctx.fillStyle = "#4a5056";
                else if (tile === T.BUILDING) ctx.fillStyle = "#5a534c";
                else ctx.fillStyle = "#6d8a55";
                ctx.fillRect(x, y, TILE + 0.5, TILE + 0.5);

                if (tile === T.SIDEWALK) {
                    ctx.strokeStyle = "rgba(90, 84, 74, 0.25)";
                    ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
                }
                if (tile === T.PARK && ((c * 13 + r * 7) % 11 === 0)) {
                    drawTree(x + TILE / 2, y + TILE / 2);
                }
                if (tile === T.PARKING) {
                    ctx.strokeStyle = "rgba(230, 230, 230, 0.35)";
                    ctx.strokeRect(x + 4, y + 3, TILE - 8, TILE - 6);
                }
                if (tile === T.CROSSWALK) {
                    ctx.fillStyle = "#d9d3c5";
                    for (let i = 0; i < 4; i++) {
                        ctx.fillRect(x + 4, y + 4 + i * 8, TILE - 8, 4);
                    }
                }
            }
        }
    }

    function drawTree(x, y) {
        ctx.fillStyle = "#5a3b22";
        ctx.fillRect(x - 2, y + 4, 4, 8);
        ctx.fillStyle = "#2f6a32";
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.fill();
    }

    function drawRoadMarks() {
        ctx.strokeStyle = "rgba(236, 214, 120, 0.85)";
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 10]);
        for (const h of H_ROADS) {
            const y = roadCenterY(h);
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(WORLD_W, y);
            ctx.stroke();
        }
        for (const v of V_ROADS) {
            const x = roadCenterX(v);
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, WORLD_H);
            ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.lineWidth = 1;
    }

    function drawBuildings() {
        for (const b of buildings) {
            const x = b.c0 * TILE;
            const y = b.r0 * TILE;
            const w = (b.c1 - b.c0 + 1) * TILE;
            const h = (b.r1 - b.r0 + 1) * TILE;
            ctx.fillStyle = b.style.wall;
            ctx.fillRect(x, y, w, h);
            ctx.fillStyle = b.style.roof;
            ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
            ctx.strokeStyle = b.style.trim;
            ctx.strokeRect(x + 4.5, y + 4.5, w - 9, h - 9);

            ctx.fillStyle = "rgba(210, 230, 240, 0.55)";
            for (let wy = y + 12; wy < y + h - 16; wy += 16) {
                for (let wx = x + 12; wx < x + w - 16; wx += 16) {
                    ctx.fillRect(wx, wy, 8, 8);
                }
            }
            ctx.fillStyle = "#f4efe4";
            ctx.font = "bold 13px Segoe UI, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(b.style.label, x + w / 2, y + h / 2 + 4);
        }
    }

    function drawStreetNames() {
        ctx.fillStyle = "rgba(244, 239, 228, 0.8)";
        ctx.font = "11px Segoe UI, sans-serif";
        ctx.textAlign = "left";
        for (const h of H_ROADS) {
            ctx.fillText(h.name, 16, h.start * TILE - 6);
        }
        ctx.save();
        for (const v of V_ROADS) {
            ctx.save();
            ctx.translate(v.start * TILE - 8, 80);
            ctx.rotate(-Math.PI / 2);
            ctx.fillText(v.name, 0, 0);
            ctx.restore();
        }
        ctx.restore();
    }

    function drawCars() {
        for (const car of cars) {
            ctx.save();
            ctx.translate(car.x, car.y);
            ctx.rotate(car.angle + Math.PI / 2);
            ctx.fillStyle = "rgba(0,0,0,0.25)";
            ctx.fillRect(-car.w / 2 + 2, -car.h / 2 + 3, car.w, car.h);
            ctx.fillStyle = car.color;
            roundRect(-car.w / 2, -car.h / 2, car.w, car.h, 5);
            ctx.fill();
            ctx.fillStyle = "#9ec4d8";
            ctx.fillRect(-car.w / 2 + 3, -car.h / 2 + 6, car.w - 6, 8);
            ctx.fillRect(-car.w / 2 + 3, car.h / 2 - 14, car.w - 6, 7);
            ctx.fillStyle = "#f4d35e";
            ctx.fillRect(-car.w / 2 + 2, -car.h / 2 + 1, 4, 3);
            ctx.fillRect(car.w / 2 - 6, -car.h / 2 + 1, 4, 3);
            ctx.restore();
        }
    }

    function roundRect(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    function drawNpcs() {
        for (const npc of npcs) {
            drawPerson(npc.x, npc.y, npc.dir, npc.walk, npc.shirt, "#e0b894", false);
            ctx.fillStyle = "rgba(20, 18, 14, 0.7)";
            ctx.font = "11px Segoe UI, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(npc.name, npc.x, npc.y - 16);
        }
    }

    function drawPerson(x, y, dir, walk, shirt, skin, isPlayer) {
        const bob = Math.sin(walk) * 1.4;
        ctx.save();
        ctx.translate(x, y + bob);
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        ctx.beginPath();
        ctx.ellipse(0, 8, 8, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = shirt;
        ctx.beginPath();
        ctx.arc(0, 1, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = skin;
        ctx.beginPath();
        ctx.arc(0, -7, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isPlayer ? "#f4d35e" : "rgba(255,255,255,0.35)";
        ctx.lineWidth = isPlayer ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(dir) * 12, Math.sin(dir) * 12);
        ctx.stroke();
        ctx.restore();
    }

    function drawNpcRanges() {
        if (player.inCar) return;
        const npc = nearbyNpc();
        if (!npc) return;
        ctx.strokeStyle = "rgba(255, 220, 120, 0.8)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(npc.x, npc.y, 18, 0, Math.PI * 2);
        ctx.stroke();
    }

    function drawMinimap() {
        const mw = 148;
        const mh = 110;
        const x = canvas.width - mw - 12;
        const y = 12;
        ctx.fillStyle = "rgba(12, 16, 14, 0.72)";
        ctx.fillRect(x, y, mw, mh);
        const sx = mw / WORLD_W;
        const sy = mh / WORLD_H;
        for (let r = 0; r < ROWS; r += 1) {
            for (let c = 0; c < COLS; c += 1) {
                const tile = map[idx(c, r)];
                if (tile === T.ROAD || tile === T.CROSSWALK) ctx.fillStyle = "#8a9096";
                else if (tile === T.BUILDING) ctx.fillStyle = "#5c4638";
                else if (tile === T.PARK) ctx.fillStyle = "#3f6a38";
                else if (tile === T.PARKING) ctx.fillStyle = "#6a7076";
                else ctx.fillStyle = "#9a9488";
                ctx.fillRect(x + c * TILE * sx, y + r * TILE * sy, TILE * sx + 0.4, TILE * sy + 0.4);
            }
        }
        ctx.fillStyle = "#f4d35e";
        ctx.beginPath();
        ctx.arc(x + player.x * sx, y + player.y * sy, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#f4efe4";
        ctx.strokeRect(
            x + camera.x * sx,
            y + camera.y * sy,
            canvas.width * sx,
            canvas.height * sy
        );
    }

    function applyLanguage() {
        const copy = t();
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
        startTitle.textContent = copy.startTitle;
        startBlurb.textContent = copy.startBlurb;
        startBtn.textContent = copy.startBtn;
        langBtn.textContent = copy.langBtn;
        updateHud();
    }

    function resize() {
        const maxW = Math.min(window.innerWidth, 1280);
        const maxH = Math.max(420, window.innerHeight - 96);
        const scale = Math.min(maxW / 960, maxH / 640, 1.25);
        canvas.style.width = `${Math.round(960 * scale)}px`;
        canvas.style.height = `${Math.round(640 * scale)}px`;
    }

    function tick(ts) {
        const dt = Math.min(0.033, (ts - lastTs) / 1000 || 0.016);
        lastTs = ts;
        if (running) {
            if (player.inCar) driveCar(dt);
            else movePlayer(dt);
            updateNpcs(dt);
            updateTraffic(dt);
            updateCamera();
            if (talkTimer > 0) {
                talkTimer -= dt;
                if (talkTimer <= 0) hideTalk();
            }
            if (statusTimer > 0) statusTimer -= dt;
            updateHud();
        }
        draw();
        requestAnimationFrame(tick);
    }

    function startGame() {
        overlay.classList.add("hidden");
        running = true;
        canvas.focus();
    }

    function snapshot() {
        const npc = nearbyNpc();
        const car = nearbyCar();
        return {
            running,
            player: { x: player.x, y: player.y, inCar: !!player.inCar },
            nearbyNpc: npc ? { name: npc.name, dist: dist(player, npc) } : null,
            nearbyCar: car ? { name: car.name, dist: dist(player.inCar || player, car), parked: car.parked } : null,
            prompt: promptLabel.textContent,
            mode: modeLabel.textContent,
            npcCount: npcs.length,
            carCount: cars.length,
            talking: !talkBox.hidden,
            talkName: talkName.textContent,
        };
    }

    function teleport(x, y) {
        if (player.inCar) exitCar();
        player.x = x;
        player.y = y;
        updateCamera();
        updateHud();
    }

    function findOpenSidewalkNearNpc() {
        const npc = npcs[0];
        return { x: npc.x + 18, y: npc.y, npc };
    }

    function findParkedCar() {
        return cars.find((c) => c.parked && !c.occupied);
    }

    generateMap();
    spawnNpcs();
    spawnCars();
    spawnPlayer();
    applyLanguage();
    resize();

    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("resize", resize);
    startBtn.addEventListener("click", startGame);
    langBtn.addEventListener("click", () => {
        lang = lang === "en" ? "he" : "en";
        applyLanguage();
    });
    canvas.addEventListener("click", () => canvas.focus());

    window.CityRP = {
        snapshot,
        startGame,
        teleport,
        findOpenSidewalkNearNpc,
        findParkedCar: () => {
            const car = findParkedCar();
            return car ? { x: car.x, y: car.y, name: car.name } : null;
        },
        npcs: () => npcs.map((n) => ({ name: n.name, x: n.x, y: n.y })),
        cars: () => cars.map((c) => ({ name: c.name, x: c.x, y: c.y, parked: c.parked, occupied: c.occupied })),
        tileAtWorld,
        isWalkable: (x, y) => isWalkableTile(tileAtWorld(x, y)) && !circleHitsBuilding(x, y, player.r),
        constants: { TILE, TALK_RANGE: 52, CAR_RANGE: 46 },
    };

    requestAnimationFrame(tick);
})();
