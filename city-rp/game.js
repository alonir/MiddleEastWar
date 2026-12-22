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
            help: "WASD / arrows: walk · mouse drag: look · E / Enter: enter or exit car · T: talk · Shift: jog",
            startTitle: "Harbor District",
            startBlurb: "A fictional 3D downtown you can walk, talk, and drive through. Stay on sidewalks and streets. Buildings are solid.",
            startBtn: "Start walking",
            langBtn: "עברית",
            enterCar: "Press E to enter the car",
            exitCar: "Press E to exit the car",
            talkTo: (name) => `Press T to talk to ${name}`,
            needRoad: "Cars stay on the road",
            speed: (n) => `${n} km/h`,
        },
        he: {
            title: "רובע הנמל",
            onFoot: "ברגל",
            driving: "נוהג",
            help: "WASD / חצים: הליכה · גרירת עכבר: מבט · E / Enter: כניסה או יציאה מרכב · T: שיחה · Shift: ריצה",
            startTitle: "רובע הנמל",
            startBlurb: "מרכז עיר תלת־ממדי בדיוני שאפשר ללכת, לדבר ולנהוג בו. הישארו על מדרכות וכבישים. בניינים חוסמים מעבר.",
            startBtn: "התחל ללכת",
            langBtn: "English",
            enterCar: "לחצו E כדי להיכנס לרכב",
            exitCar: "לחצו E כדי לצאת מהרכב",
            talkTo: (name) => `לחצו T כדי לדבר עם ${name}`,
            needRoad: "רכבים נשארים על הכביש",
            speed: (n) => `${n} קמ״ש`,
        },
    };

    const BUILDING_STYLES = [
        { roof: "#8b5a3c", wall: "#6e4630", trim: "#d9c4a8", label: "Apartments", height: 118 },
        { roof: "#6d7378", wall: "#4f555a", trim: "#cfd6db", label: "Offices", height: 156 },
        { roof: "#9a4a3a", wall: "#7a382c", trim: "#f0d2c4", label: "Shops", height: 72 },
        { roof: "#4f6d5a", wall: "#3b5344", trim: "#d5e4d8", label: "Clinic", height: 96 },
        { roof: "#3f5870", wall: "#2e4256", trim: "#d3deea", label: "Bank", height: 132 },
        { roof: "#7a6240", wall: "#5c492e", trim: "#ead9b8", label: "Cafe", height: 64 },
        { roof: "#5a4d6b", wall: "#433850", trim: "#ddd4ea", label: "Hotel", height: 148 },
        { roof: "#6a7044", wall: "#505632", trim: "#e2e6c8", label: "School", height: 88 },
        { roof: "#8a7048", wall: "#6a5434", trim: "#f0e2c4", label: "Market", height: 70 },
        { roof: "#4d5c66", wall: "#39464e", trim: "#d5dee4", label: "Garage", height: 58 },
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
    let camYaw = Math.PI;
    let camPitch = 0.38;
    let dragging = false;
    let lastPointer = { x: 0, y: 0 };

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
        mesh: null,
    };

    let renderer;
    let scene;
    let viewCam;
    let sun;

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
            for (let c = 0; c < COLS; c++) map.push(T.GRASS);
        }

        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (onAnyRoad(c, r)) map[idx(c, r)] = T.ROAD;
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

        for (const block of blocks) fillBlock(block);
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
                mesh: null,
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
            mesh: null,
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
        camYaw = Math.PI;
        camPitch = 0.38;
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
        return Math.hypot(a.x - b.x, a.y - b.y);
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
        if (player.mesh) player.mesh.visible = false;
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
        if (player.mesh) player.mesh.visible = true;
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

    function makeGroundTexture() {
        const scale = 16;
        const c = document.createElement("canvas");
        c.width = COLS * scale;
        c.height = ROWS * scale;
        const g = c.getContext("2d");
        for (let r = 0; r < ROWS; r++) {
            for (let col = 0; col < COLS; col++) {
                const tile = map[idx(col, r)];
                if (tile === T.ROAD || tile === T.CROSSWALK) g.fillStyle = "#3a3f44";
                else if (tile === T.SIDEWALK) g.fillStyle = "#b7b1a6";
                else if (tile === T.PARK) g.fillStyle = "#4f7a45";
                else if (tile === T.PLAZA) g.fillStyle = "#cfc6b6";
                else if (tile === T.PARKING) g.fillStyle = "#4a5056";
                else if (tile === T.BUILDING) g.fillStyle = "#5a534c";
                else g.fillStyle = "#6d8a55";
                g.fillRect(col * scale, r * scale, scale, scale);
                if (tile === T.CROSSWALK) {
                    g.fillStyle = "#d9d3c5";
                    for (let i = 0; i < 3; i++) g.fillRect(col * scale + 1, r * scale + 1 + i * 2.4, scale - 2, 1.2);
                }
            }
        }
        g.strokeStyle = "rgba(236, 214, 120, 0.9)";
        g.lineWidth = 1.4;
        g.setLineDash([6, 5]);
        for (const h of H_ROADS) {
            const y = (h.start + h.width / 2) * scale;
            g.beginPath();
            g.moveTo(0, y);
            g.lineTo(c.width, y);
            g.stroke();
        }
        for (const v of V_ROADS) {
            const x = (v.start + v.width / 2) * scale;
            g.beginPath();
            g.moveTo(x, 0);
            g.lineTo(x, c.height);
            g.stroke();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        return tex;
    }

    function makeLabelSprite(text, color) {
        const c = document.createElement("canvas");
        c.width = 256;
        c.height = 64;
        const g = c.getContext("2d");
        g.fillStyle = "rgba(20,18,14,0.55)";
        g.fillRect(16, 12, 224, 40);
        g.fillStyle = color || "#f4efe4";
        g.font = "bold 28px Segoe UI, sans-serif";
        g.textAlign = "center";
        g.fillText(text, 128, 40);
        const tex = new THREE.CanvasTexture(c);
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
        const sprite = new THREE.Sprite(mat);
        sprite.scale.set(42, 10.5, 1);
        return sprite;
    }

    function makePerson(shirt, pants, isPlayer) {
        const group = new THREE.Group();
        const skin = new THREE.MeshLambertMaterial({ color: 0xe0b894 });
        const shirtMat = new THREE.MeshLambertMaterial({ color: shirt });
        const pantsMat = new THREE.MeshLambertMaterial({ color: pants });
        const shoeMat = new THREE.MeshLambertMaterial({ color: 0x222222 });

        const torso = new THREE.Mesh(new THREE.BoxGeometry(8, 10, 5), shirtMat);
        torso.position.y = 14;
        const head = new THREE.Mesh(new THREE.SphereGeometry(3.4, 12, 10), skin);
        head.position.y = 22;
        const legL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 9, 2.8), pantsMat);
        const legR = legL.clone();
        legL.position.set(-2, 4.5, 0);
        legR.position.set(2, 4.5, 0);
        const shoeL = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.4, 4), shoeMat);
        const shoeR = shoeL.clone();
        shoeL.position.set(-2, 0.7, 0.4);
        shoeR.position.set(2, 0.7, 0.4);
        group.add(torso, head, legL, legR, shoeL, shoeR);
        if (isPlayer) {
            const ring = new THREE.Mesh(
                new THREE.RingGeometry(7, 9, 20),
                new THREE.MeshBasicMaterial({ color: 0xf4d35e, side: THREE.DoubleSide })
            );
            ring.rotation.x = -Math.PI / 2;
            ring.position.y = 0.2;
            group.add(ring);
        }
        group.traverse((obj) => {
            if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
            }
        });
        group.userData.legL = legL;
        group.userData.legR = legR;
        return group;
    }

    function makeCarMesh(color) {
        const group = new THREE.Group();
        const bodyMat = new THREE.MeshLambertMaterial({ color });
        const glassMat = new THREE.MeshLambertMaterial({ color: 0x9ec4d8 });
        const darkMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
        const lightMat = new THREE.MeshLambertMaterial({ color: 0xf4d35e });
        const body = new THREE.Mesh(new THREE.BoxGeometry(16, 7, 32), bodyMat);
        body.position.y = 6;
        const cabin = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 16), glassMat);
        cabin.position.set(0, 12, -1);
        const wheelGeo = new THREE.CylinderGeometry(3.1, 3.1, 2.4, 10);
        const wheels = [];
        [[-8, 10], [8, 10], [-8, -10], [8, -10]].forEach(([x, z]) => {
            const wheel = new THREE.Mesh(wheelGeo, darkMat);
            wheel.rotation.z = Math.PI / 2;
            wheel.position.set(x, 3.1, z);
            wheels.push(wheel);
            group.add(wheel);
        });
        const lampL = new THREE.Mesh(new THREE.BoxGeometry(3, 1.6, 1), lightMat);
        const lampR = lampL.clone();
        lampL.position.set(-5, 6, 16.2);
        lampR.position.set(5, 6, 16.2);
        group.add(body, cabin, lampL, lampR);
        group.traverse((obj) => {
            if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
            }
        });
        return group;
    }

    function makeTree(x, z) {
        const group = new THREE.Group();
        const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(1.4, 1.8, 10, 6),
            new THREE.MeshLambertMaterial({ color: 0x5a3b22 })
        );
        trunk.position.y = 5;
        const crown = new THREE.Mesh(
            new THREE.SphereGeometry(7, 8, 8),
            new THREE.MeshLambertMaterial({ color: 0x2f6a32 })
        );
        crown.position.y = 13;
        group.add(trunk, crown);
        group.position.set(x, 0, z);
        group.traverse((obj) => {
            if (obj.isMesh) obj.castShadow = true;
        });
        return group;
    }

    function facingYaw(angle) {
        return angle - Math.PI / 2;
    }

    function initThree() {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x8eafc4);
        scene.fog = new THREE.Fog(0x8eafc4, 520, 1600);

        viewCam = new THREE.PerspectiveCamera(62, 1, 1, 4000);

        scene.add(new THREE.HemisphereLight(0xddeeff, 0x6a5a44, 0.85));
        sun = new THREE.DirectionalLight(0xfff2d6, 1.05);
        sun.position.set(280, 420, 160);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.near = 20;
        sun.shadow.camera.far = 1400;
        sun.shadow.camera.left = -500;
        sun.shadow.camera.right = 500;
        sun.shadow.camera.top = 500;
        sun.shadow.camera.bottom = -500;
        scene.add(sun);
        scene.add(sun.target);

        const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(WORLD_W, WORLD_H),
            new THREE.MeshLambertMaterial({ map: makeGroundTexture() })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.position.set(WORLD_W / 2, 0, WORLD_H / 2);
        ground.receiveShadow = true;
        scene.add(ground);

        for (const b of buildings) {
            const w = (b.c1 - b.c0 + 1) * TILE;
            const d = (b.r1 - b.r0 + 1) * TILE;
            const h = b.style.height;
            const mesh = new THREE.Mesh(
                new THREE.BoxGeometry(w - 2, h, d - 2),
                new THREE.MeshLambertMaterial({ color: b.style.wall })
            );
            mesh.position.set(b.c0 * TILE + w / 2, h / 2, b.r0 * TILE + d / 2);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            scene.add(mesh);

            const roof = new THREE.Mesh(
                new THREE.BoxGeometry(w - 6, 4, d - 6),
                new THREE.MeshLambertMaterial({ color: b.style.roof })
            );
            roof.position.set(mesh.position.x, h + 2, mesh.position.z);
            roof.castShadow = true;
            scene.add(roof);

            const label = makeLabelSprite(b.style.label);
            label.position.set(mesh.position.x, h + 16, mesh.position.z);
            scene.add(label);
        }

        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (map[idx(c, r)] === T.PARK && ((c * 13 + r * 7) % 11 === 0)) {
                    scene.add(makeTree((c + 0.5) * TILE, (r + 0.5) * TILE));
                }
            }
        }

        player.mesh = makePerson("#1f4e79", "#243044", true);
        scene.add(player.mesh);

        for (const npc of npcs) {
            npc.mesh = makePerson(npc.shirt, npc.pants, false);
            const tag = makeLabelSprite(npc.name, "#ffe7b0");
            tag.position.y = 30;
            tag.scale.set(28, 7, 1);
            npc.mesh.add(tag);
            scene.add(npc.mesh);
        }

        for (const car of cars) {
            car.mesh = makeCarMesh(car.color);
            scene.add(car.mesh);
        }
    }

    function syncActors() {
        if (player.mesh) {
            player.mesh.visible = !player.inCar;
            player.mesh.position.set(player.x, 0, player.y);
            player.mesh.rotation.y = facingYaw(player.dir);
            const swing = Math.sin(player.walk) * 0.45;
            player.mesh.userData.legL.rotation.x = swing;
            player.mesh.userData.legR.rotation.x = -swing;
        }
        for (const npc of npcs) {
            npc.mesh.position.set(npc.x, 0, npc.y);
            npc.mesh.rotation.y = facingYaw(npc.dir);
            const swing = Math.sin(npc.walk) * 0.4;
            npc.mesh.userData.legL.rotation.x = swing;
            npc.mesh.userData.legR.rotation.x = -swing;
        }
        for (const car of cars) {
            car.mesh.position.set(car.x, 0, car.y);
            car.mesh.rotation.y = facingYaw(car.angle);
        }
    }

    function updateCamera(dt) {
        const focus = player.inCar || player;
        const followYaw = (player.inCar ? player.inCar.angle : player.dir) + Math.PI;
        if (!dragging) {
            let diff = followYaw - camYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            camYaw += diff * Math.min(1, dt * 3.2);
        }
        const distCam = player.inCar ? 128 : 86;
        const height = player.inCar ? 46 : 34;
        const lookY = player.inCar ? 12 : 16;
        viewCam.position.set(
            focus.x + Math.cos(camYaw) * distCam * Math.cos(camPitch),
            height + Math.sin(camPitch) * distCam,
            focus.y + Math.sin(camYaw) * distCam * Math.cos(camPitch)
        );
        viewCam.lookAt(focus.x, lookY, focus.y);
        sun.position.set(focus.x + 180, 360, focus.y + 90);
        sun.target.position.set(focus.x, 0, focus.y);
        sun.target.updateMatrixWorld();
    }

    function render() {
        renderer.render(scene, viewCam);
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
        const width = canvas.clientWidth || window.innerWidth;
        const height = canvas.clientHeight || Math.max(420, window.innerHeight - 88);
        renderer.setSize(width, height, false);
        viewCam.aspect = width / Math.max(1, height);
        viewCam.updateProjectionMatrix();
    }

    function tick(ts) {
        const dt = Math.min(0.033, (ts - lastTs) / 1000 || 0.016);
        lastTs = ts;
        if (running) {
            if (player.inCar) driveCar(dt);
            else movePlayer(dt);
            updateNpcs(dt);
            updateTraffic(dt);
            if (talkTimer > 0) {
                talkTimer -= dt;
                if (talkTimer <= 0) hideTalk();
            }
            if (statusTimer > 0) statusTimer -= dt;
            updateHud();
        }
        updateCamera(dt);
        syncActors();
        render();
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
            view: "3d",
        };
    }

    function teleport(x, y) {
        if (player.inCar) exitCar();
        player.x = x;
        player.y = y;
        updateHud();
    }

    generateMap();
    spawnNpcs();
    spawnCars();
    spawnPlayer();
    initThree();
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
    canvas.addEventListener("pointerdown", (e) => {
        dragging = true;
        lastPointer = { x: e.clientX, y: e.clientY };
        canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        camYaw -= (e.clientX - lastPointer.x) * 0.008;
        camPitch = Math.max(0.12, Math.min(1.05, camPitch + (e.clientY - lastPointer.y) * 0.005));
        lastPointer = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener("pointerup", () => {
        dragging = false;
    });

    window.CityRP = {
        snapshot,
        startGame,
        teleport,
        npcs: () => npcs.map((n) => ({ name: n.name, x: n.x, y: n.y })),
        cars: () => cars.map((c) => ({ name: c.name, x: c.x, y: c.y, parked: c.parked, occupied: c.occupied })),
        findParkedCar: () => {
            const car = cars.find((c) => c.parked && !c.occupied);
            return car ? { x: car.x, y: car.y, name: car.name } : null;
        },
        tileAtWorld,
        isWalkable: (x, y) => isWalkableTile(tileAtWorld(x, y)) && !circleHitsBuilding(x, y, player.r),
        constants: { TILE, TALK_RANGE: 52, CAR_RANGE: 46 },
    };

    requestAnimationFrame(tick);
})();
