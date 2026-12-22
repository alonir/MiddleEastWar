(() => {
    const TILE = 36;
    const COLS = 78;
    const ROWS = 64;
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
        WATER: 8,
        BEACH: 9,
        HIGHWAY: 10,
    };

    const H_ROADS = [
        { start: 9, width: 4, name: "Harbor Blvd" },
        { start: 23, width: 4, name: "Market St" },
        { start: 37, width: 4, name: "Palm Ave" },
        { start: 51, width: 5, name: "Coast Freeway" },
    ];
    const V_ROADS = [
        { start: 8, width: 4, name: "1st Ave" },
        { start: 26, width: 4, name: "2nd Ave" },
        { start: 44, width: 4, name: "3rd Ave" },
        { start: 62, width: 4, name: "4th Ave" },
    ];

    const I18N = {
        en: {
            title: "Harbor District",
            onFoot: "On foot",
            driving: "Driving",
            help: "W/S: forward/back · A/D: left/right · mouse drag: look · E / Enter: car · T: talk · Shift: jog",
            startTitle: "Harbor District",
            startBlurb: "A fictional open coastal city in third person. Strafe left and right, walk forward and back, talk to pedestrians, and drive.",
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
            help: "W/S: קדימה/אחורה · A/D: שמאלה/ימינה · גרירת עכבר: מבט · E / Enter: רכב · T: שיחה · Shift: ריצה",
            startTitle: "רובע הנמל",
            startBlurb: "עיר חוף פתוחה במבט גוף שלישי. זזים ימינה ושמאלה, הולכים קדימה ואחורה, מדברים עם הולכי רגל ונוהגים.",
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
        { roof: "#d8c4a4", wall: "#c4b49a", trim: "#f0e6d4", glass: "#7eb6d6", label: "Apartments", height: 168, tower: false },
        { roof: "#8aa0b4", wall: "#6d8498", trim: "#d5e4f0", glass: "#9fd0ea", label: "Offices", height: 420, tower: true },
        { roof: "#e0b090", wall: "#c98468", trim: "#f6ddd0", glass: "#f0d2a8", label: "Shops", height: 78, tower: false },
        { roof: "#b7cfc0", wall: "#8eae9c", trim: "#e4f0e8", glass: "#c5e4d8", label: "Clinic", height: 112, tower: false },
        { roof: "#9bb0c8", wall: "#6f88a4", trim: "#e0eaf4", glass: "#b7d8f0", label: "Bank", height: 360, tower: true },
        { roof: "#e8c98a", wall: "#d2ae6a", trim: "#f8ecd0", glass: "#f3e0b0", label: "Cafe", height: 70, tower: false },
        { roof: "#c9b4d8", wall: "#9a84b0", trim: "#eee4f6", glass: "#d4c4ee", label: "Hotel", height: 390, tower: true },
        { roof: "#c5c98a", wall: "#9aa066", trim: "#eef0d4", glass: "#dce4b0", label: "School", height: 96, tower: false },
        { roof: "#e0c090", wall: "#c4a06a", trim: "#f6ead0", glass: "#f0dcb0", label: "Market", height: 82, tower: false },
        { roof: "#b0b8c0", wall: "#868e96", trim: "#e4e8ec", glass: "#c8d0d8", label: "Garage", height: 64, tower: false },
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
        { name: "Noa", shirt: "#d9783a", pants: "#2a3340", line: "The beach is quieter before noon." },
        { name: "Ken", shirt: "#2f6a8a", pants: "#1e2830", line: "Coast Freeway is the fast way across town." },
        { name: "Lina", shirt: "#c45c78", pants: "#33242c", line: "Palm Ave stays sunny most of the afternoon." },
        { name: "Yusuf", shirt: "#3d6a4a", pants: "#243028", line: "Those glass towers are the downtown offices." },
        { name: "Priya", shirt: "#b0892e", pants: "#3a3020", line: "You can walk the waterfront all the way east." },
        { name: "Marco", shirt: "#4a4a6a", pants: "#222230", line: "Traffic bunches up at the freeway ramps." },
        { name: "Asha", shirt: "#d46a3a", pants: "#2a3344", line: "The pier is a good place to watch the water." },
        { name: "Ben", shirt: "#3a6a8a", pants: "#1e2834", line: "Downtown glass towers catch the afternoon sun." },
        { name: "Cora", shirt: "#8a4a6a", pants: "#2c2430", line: "I jog the waterfront loop most evenings." },
        { name: "Diego", shirt: "#4a7a3a", pants: "#24301c", line: "Keep right on Coast Freeway if you are just passing through." },
        { name: "Eden", shirt: "#c4a04a", pants: "#3a3020", line: "Palm Ave is cooler once the breeze comes in." },
        { name: "Farah", shirt: "#5a4a8a", pants: "#242038", line: "The plaza fountain is busy around lunch." },
        { name: "Gus", shirt: "#6a6a4a", pants: "#2a2a22", line: "Parked cars along the curb are fair game." },
        { name: "Iris", shirt: "#3a8a7a", pants: "#1e302c", line: "You can see the whole skyline from the beach." },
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
    const minimap = document.getElementById("minimap");
    const minimapCtx = minimap ? minimap.getContext("2d") : null;

    const keys = new Set();
    let lang = "en";
    let running = false;
    let lastTs = 0;
    let talkTimer = 0;
    let statusFlash = "";
    let statusTimer = 0;
    let camYaw = Math.PI;
    let camPitch = 0.24;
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
    let ocean;
    let elapsed = 0;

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
            || tile === T.PARK || tile === T.PARKING || tile === T.PLAZA || tile === T.GRASS
            || tile === T.BEACH || tile === T.HIGHWAY;
    }

    function isDriveTile(tile) {
        return tile === T.ROAD || tile === T.CROSSWALK || tile === T.PARKING || tile === T.HIGHWAY;
    }

    function circleHitsBuilding(x, y, radius) {
        const minC = Math.floor((x - radius) / TILE);
        const maxC = Math.floor((x + radius) / TILE);
        const minR = Math.floor((y - radius) / TILE);
        const maxR = Math.floor((y + radius) / TILE);
        for (let r = minR; r <= maxR; r++) {
            for (let c = minC; c <= maxC; c++) {
                if (tileAtCell(c, r) !== T.BUILDING && tileAtCell(c, r) !== T.WATER) continue;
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
            { c0: 13, r0: 14, c1: 24, r1: 21, kind: "build", style: 6 },
            { c0: 31, r0: 14, c1: 42, r1: 21, kind: "park" },
            { c0: 49, r0: 14, c1: 60, r1: 21, kind: "build", style: 1 },
            { c0: 67, r0: 14, c1: 76, r1: 21, kind: "build", style: 4 },
            { c0: 13, r0: 28, c1: 24, r1: 35, kind: "build", style: 1 },
            { c0: 31, r0: 28, c1: 42, r1: 35, kind: "plaza" },
            { c0: 49, r0: 28, c1: 60, r1: 35, kind: "build", style: 4 },
            { c0: 67, r0: 28, c1: 76, r1: 35, kind: "build", style: 6 },
            { c0: 13, r0: 42, c1: 24, r1: 49, kind: "parking" },
            { c0: 31, r0: 42, c1: 42, r1: 49, kind: "build", style: 8 },
            { c0: 49, r0: 42, c1: 60, r1: 49, kind: "build", style: 7 },
            { c0: 67, r0: 42, c1: 76, r1: 49, kind: "build", style: 5 },
            { c0: 1, r0: 14, c1: 6, r1: 21, kind: "build", style: 9 },
            { c0: 1, r0: 28, c1: 6, r1: 35, kind: "build", style: 0 },
            { c0: 1, r0: 42, c1: 6, r1: 49, kind: "park" },
            { c0: 13, r0: 57, c1: 24, r1: 62, kind: "build", style: 2 },
            { c0: 31, r0: 57, c1: 42, r1: 62, kind: "build", style: 5 },
            { c0: 49, r0: 57, c1: 60, r1: 62, kind: "park" },
            { c0: 67, r0: 57, c1: 76, r1: 62, kind: "build", style: 9 },
        ];

        for (const block of blocks) fillBlock(block);
        paintCoast();
        paintHighway();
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

    function paintCoast() {
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (r <= 3) map[idx(c, r)] = T.WATER;
                else if (r <= 6) map[idx(c, r)] = T.BEACH;
            }
        }
    }

    function paintHighway() {
        const freeway = H_ROADS[3];
        for (let r = freeway.start; r < freeway.start + freeway.width; r++) {
            for (let c = 0; c < COLS; c++) {
                if (map[idx(c, r)] === T.ROAD || map[idx(c, r)] === T.CROSSWALK) {
                    map[idx(c, r)] = T.HIGHWAY;
                }
            }
        }
    }

    function paintDriveways() {
        for (let c = 12; c <= 14; c++) {
            map[idx(c, 45)] = T.PARKING;
            map[idx(c, 46)] = T.PARKING;
        }
        for (let r = 49; r <= 51; r++) {
            map[idx(17, r)] = T.PARKING;
            map[idx(18, r)] = T.PARKING;
        }
    }

    function collectCells() {
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const tile = map[idx(c, r)];
                if (tile === T.SIDEWALK) sidewalkCells.push({ c, r });
                if (tile === T.ROAD || tile === T.CROSSWALK || tile === T.PARKING || tile === T.HIGHWAY) {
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
                speed: 32 + (i % 4) * 4,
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
            { c: 9, r: 16, angle: Math.PI / 2, color: "#c0392b", name: "Red hatchback" },
            { c: 9, r: 19, angle: Math.PI / 2, color: "#2c3e50", name: "Navy sedan" },
            { c: 16, r: 10, angle: 0, color: "#d4ac0d", name: "Yellow taxi" },
            { c: 34, r: 10, angle: 0, color: "#1e8449", name: "Green wagon" },
            { c: 45, r: 30, angle: Math.PI / 2, color: "#ecf0f1", name: "White compact" },
            { c: 45, r: 33, angle: Math.PI / 2, color: "#5d6d7e", name: "Gray coupe" },
            { c: 16, r: 44, angle: 0, color: "#6c3483", name: "Purple sedan" },
            { c: 20, r: 47, angle: Math.PI, color: "#1a5276", name: "Blue van" },
            { c: 63, r: 25, angle: Math.PI / 2, color: "#b9770e", name: "Bronze SUV" },
            { c: 63, r: 40, angle: Math.PI / 2, color: "#212f3d", name: "Black sedan" },
            { c: 20, r: 53, angle: 0, color: "#f4f1ea", name: "Pearl coupe" },
            { c: 38, r: 53, angle: 0, color: "#1f4e79", name: "Coast sedan" },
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
            [
                { x: 40, y: roadCenterY(H_ROADS[3]) - 16 },
                { x: WORLD_W - 40, y: roadCenterY(H_ROADS[3]) - 16 },
            ],
            [
                { x: WORLD_W - 40, y: roadCenterY(H_ROADS[3]) + 16 },
                { x: 40, y: roadCenterY(H_ROADS[3]) + 16 },
            ],
            [
                { x: roadCenterX(V_ROADS[0]) + 12, y: roadCenterY(H_ROADS[0]) + 12 },
                { x: roadCenterX(V_ROADS[0]) + 12, y: roadCenterY(H_ROADS[2]) + 12 },
            ],
        ];

        const trafficColors = ["#2471a3", "#922b21", "#196f3d", "#7d6608", "#f4f1ea", "#1a1a1a", "#c0392b"];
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
        const start = cellCenter(14, 13);
        player.x = start.x;
        player.y = start.y;
        player.dir = 0;
        player.inCar = null;
        camYaw = Math.PI;
        camPitch = 0.24;
        snapCamera();
    }

    function keyDown(e) {
        keys.add(e.code);
        if (e.key.length === 1) keys.add(e.key.toLowerCase());
        else keys.add(e.key);
        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "Enter"].includes(e.key)
            || ["KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code)) {
            e.preventDefault();
        }
        if (!running) return;
        if (e.code === "KeyE" || e.key === "e" || e.key === "E" || e.key === "Enter") tryToggleCar();
        if (e.code === "KeyT" || e.key === "t" || e.key === "T") tryTalk();
    }

    function keyUp(e) {
        keys.delete(e.code);
        if (e.key.length === 1) keys.delete(e.key.toLowerCase());
        else keys.delete(e.key);
    }

    function held(...names) {
        return names.some((name) => keys.has(name));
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
        let bestD = 58;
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
        snapCamera();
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
        snapCamera();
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
        const left = held("KeyA", "ArrowLeft", "a", "ArrowLeft");
        const right = held("KeyD", "ArrowRight", "d");
        const up = held("KeyW", "ArrowUp", "w");
        const down = held("KeyS", "ArrowDown", "s");
        let forward = 0;
        let strafe = 0;
        if (up) forward += 1;
        if (down) forward -= 1;
        if (right) strafe += 1;
        if (left) strafe -= 1;
        if (!forward && !strafe) {
            player.walk *= 0.82;
            return;
        }
        const len = Math.hypot(forward, strafe) || 1;
        const jog = held("ShiftLeft", "ShiftRight", "Shift");
        const speed = 92 * (jog ? 1.55 : 1);
        const lookX = -Math.cos(camYaw);
        const lookZ = -Math.sin(camYaw);
        const rightX = -lookZ;
        const rightZ = lookX;
        const moveX = (lookX * forward + rightX * strafe) / len;
        const moveZ = (lookZ * forward + rightZ * strafe) / len;
        const nx = player.x + moveX * speed * dt;
        const ny = player.y + moveZ * speed * dt;
        player.dir = Math.atan2(lookZ, lookX);
        player.walk += dt * (jog ? 13 : 9);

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
        const left = held("KeyA", "ArrowLeft", "a");
        const right = held("KeyD", "ArrowRight", "d");
        const up = held("KeyW", "ArrowUp", "w");
        const down = held("KeyS", "ArrowDown", "s");

        if (up) car.speed += 170 * dt;
        else if (down) {
            if (car.speed > 8) car.speed -= 210 * dt;
            else car.speed -= 90 * dt;
        } else {
            car.speed *= Math.pow(0.22, dt);
        }

        car.speed = Math.max(-60, Math.min(210, car.speed));
        if (Math.abs(car.speed) < 3 && !up && !down) car.speed = 0;

        const steer = (left ? -1 : 0) + (right ? 1 : 0);
        if (steer && (Math.abs(car.speed) > 1 || up || down)) {
            const moving = Math.abs(car.speed) > 1 ? Math.sign(car.speed) : (down ? -1 : 1);
            const grip = Math.min(1, Math.max(0.35, Math.abs(car.speed) / 40));
            const highSpeed = Math.max(0.55, 1 - Math.abs(car.speed) / 300);
            car.angle += steer * 2.35 * dt * moving * grip * highSpeed;
        }

        const nx = car.x + Math.cos(car.angle) * car.speed * dt;
        const ny = car.y + Math.sin(car.angle) * car.speed * dt;
        if (canDriveAt(nx, ny, car)) {
            car.x = nx;
            car.y = ny;
        } else if (canDriveAt(nx, car.y, car)) {
            car.x = nx;
            car.speed *= 0.92;
        } else if (canDriveAt(car.x, ny, car)) {
            car.y = ny;
            car.speed *= 0.92;
        } else {
            car.speed *= 0.35;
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
        speedLabel.textContent = player.inCar ? copy.speed(Math.round(Math.abs(player.inCar.speed) * 0.38)) : "";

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
                if (tile === T.ROAD || tile === T.CROSSWALK) g.fillStyle = "#4a4e52";
                else if (tile === T.HIGHWAY) g.fillStyle = "#3a3d42";
                else if (tile === T.SIDEWALK) g.fillStyle = "#d8cfc0";
                else if (tile === T.PARK) g.fillStyle = "#6aa34a";
                else if (tile === T.PLAZA) g.fillStyle = "#e4d8c4";
                else if (tile === T.PARKING) g.fillStyle = "#5a6066";
                else if (tile === T.BUILDING) g.fillStyle = "#c2b29a";
                else if (tile === T.WATER) g.fillStyle = "#2f8fbe";
                else if (tile === T.BEACH) g.fillStyle = "#e6d3a3";
                else g.fillStyle = "#8fbf62";
                g.fillRect(col * scale, r * scale, scale, scale);
                if (tile === T.ROAD || tile === T.HIGHWAY || tile === T.PARKING || tile === T.CROSSWALK) {
                    g.fillStyle = "rgba(255,255,255,0.035)";
                    for (let n = 0; n < 5; n++) {
                        g.fillRect(col * scale + ((col * 7 + r * 3 + n * 5) % 14), r * scale + ((r * 11 + n * 3) % 14), 1.2, 1.2);
                    }
                }
                if (tile === T.SIDEWALK || tile === T.PLAZA) {
                    g.strokeStyle = "rgba(120, 108, 90, 0.18)";
                    g.strokeRect(col * scale + 0.5, r * scale + 0.5, scale - 1, scale - 1);
                }
                if (tile === T.CROSSWALK) {
                    g.fillStyle = "#d9d3c5";
                    for (let i = 0; i < 3; i++) g.fillRect(col * scale + 1, r * scale + 1 + i * 2.4, scale - 2, 1.2);
                }
            }
        }
        g.strokeStyle = "rgba(246, 226, 120, 0.95)";
        g.lineWidth = 1.6;
        g.setLineDash([7, 6]);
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
        g.setLineDash([]);
        g.strokeStyle = "rgba(240, 240, 240, 0.7)";
        g.lineWidth = 1.2;
        const freeway = H_ROADS[3];
        g.beginPath();
        g.moveTo(0, freeway.start * scale + 2);
        g.lineTo(c.width, freeway.start * scale + 2);
        g.moveTo(0, (freeway.start + freeway.width) * scale - 2);
        g.lineTo(c.width, (freeway.start + freeway.width) * scale - 2);
        g.stroke();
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
        const hair = new THREE.Mesh(
            new THREE.SphereGeometry(3.5, 10, 8),
            new THREE.MeshLambertMaterial({ color: isPlayer ? 0x2a2118 : 0x3a2a1c })
        );
        hair.position.y = 23.4;
        hair.scale.set(1, 0.62, 1);
        const armL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8.5, 2.2), shirtMat);
        const armR = armL.clone();
        armL.position.set(-5.2, 13.4, 0);
        armR.position.set(5.2, 13.4, 0);
        const legL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 9, 2.8), pantsMat);
        const legR = legL.clone();
        legL.position.set(-2, 4.5, 0);
        legR.position.set(2, 4.5, 0);
        const shoeL = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.4, 4), shoeMat);
        const shoeR = shoeL.clone();
        shoeL.position.set(-2, 0.7, 0.4);
        shoeR.position.set(2, 0.7, 0.4);
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 2.2, 8), skin);
        neck.position.y = 19.4;
        group.add(torso, neck, head, hair, armL, armR, legL, legR, shoeL, shoeR);
        group.scale.setScalar(0.7);
        group.userData.armL = armL;
        group.userData.armR = armR;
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
        const body = new THREE.Mesh(new THREE.BoxGeometry(16, 6.2, 32), bodyMat);
        body.position.y = 5.6;
        const hood = new THREE.Mesh(new THREE.BoxGeometry(15.2, 2.4, 10), bodyMat);
        hood.position.set(0, 8.4, 10);
        const trunk = new THREE.Mesh(new THREE.BoxGeometry(15.2, 2.2, 7), bodyMat);
        trunk.position.set(0, 8.2, -11.4);
        const cabin = new THREE.Mesh(new THREE.BoxGeometry(13.4, 6.2, 13), glassMat);
        cabin.position.set(0, 12.2, -0.6);
        const bumperF = new THREE.Mesh(new THREE.BoxGeometry(16.4, 2.2, 1.6), darkMat);
        const bumperR = bumperF.clone();
        bumperF.position.set(0, 4.2, 16.2);
        bumperR.position.set(0, 4.2, -16.2);
        const wheelGeo = new THREE.CylinderGeometry(3.1, 3.1, 2.4, 10);
        const wheels = [];
        [[-8, 10], [8, 10], [-8, -10], [8, -10]].forEach(([x, z]) => {
            const wheel = new THREE.Mesh(wheelGeo, darkMat);
            wheel.rotation.z = Math.PI / 2;
            wheel.position.set(x, 3.1, z);
            wheels.push(wheel);
            group.add(wheel);
        });
        group.userData.wheels = wheels;
        const lampL = new THREE.Mesh(new THREE.BoxGeometry(3, 1.6, 1), lightMat);
        const lampR = lampL.clone();
        lampL.position.set(-5, 6, 16.4);
        lampR.position.set(5, 6, 16.4);
        const tailMat = new THREE.MeshLambertMaterial({ color: 0xb4332a });
        const tailL = new THREE.Mesh(new THREE.BoxGeometry(3, 1.4, 0.8), tailMat);
        const tailR = tailL.clone();
        tailL.position.set(-5, 6, -16.3);
        tailR.position.set(5, 6, -16.3);
        group.add(body, hood, trunk, cabin, bumperF, bumperR, lampL, lampR, tailL, tailR);
        group.traverse((obj) => {
            if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
            }
        });
        return group;
    }

    function makeWindowTexture(wall, glass) {
        const c = document.createElement("canvas");
        c.width = 128;
        c.height = 256;
        const g = c.getContext("2d");
        g.fillStyle = wall;
        g.fillRect(0, 0, 128, 256);
        for (let y = 10; y < 246; y += 18) {
            for (let x = 8; x < 120; x += 16) {
                g.fillStyle = glass;
                g.fillRect(x, y, 10, 12);
                g.fillStyle = "rgba(255,255,255,0.28)";
                g.fillRect(x, y, 10, 3);
            }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(2, 4);
        return tex;
    }

    function makePalm(x, z) {
        const group = new THREE.Group();
        const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(1.1, 1.8, 22, 7),
            new THREE.MeshLambertMaterial({ color: 0x8a6232 })
        );
        trunk.position.y = 11;
        trunk.rotation.z = 0.08;
        group.add(trunk);
        const frondMat = new THREE.MeshLambertMaterial({ color: 0x2f8a3a, side: THREE.DoubleSide });
        for (let i = 0; i < 8; i++) {
            const holder = new THREE.Group();
            holder.position.y = 22;
            holder.rotation.y = (i / 8) * Math.PI * 2;
            const frond = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 16), frondMat);
            frond.position.set(0, -2.2, 6.6);
            frond.rotation.x = -0.92;
            holder.add(frond);
            group.add(holder);
        }
        const crown = new THREE.Mesh(
            new THREE.SphereGeometry(2.4, 8, 8),
            new THREE.MeshLambertMaterial({ color: 0x3d7a32 })
        );
        crown.position.y = 22;
        group.add(crown);
        group.position.set(x, 0, z);
        group.traverse((obj) => {
            if (obj.isMesh) obj.castShadow = true;
        });
        return group;
    }

    function makeTree(x, z) {
        return makePalm(x, z);
    }

    function makeLamp(x, z) {
        const group = new THREE.Group();
        const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.6, 0.8, 22, 6),
            new THREE.MeshLambertMaterial({ color: 0x3a3f44 })
        );
        pole.position.y = 11;
        const head = new THREE.Mesh(
            new THREE.BoxGeometry(4, 1.4, 2),
            new THREE.MeshLambertMaterial({ color: 0xf4e2a0 })
        );
        head.position.set(1.6, 22, 0);
        group.add(pole, head);
        group.position.set(x, 0, z);
        return group;
    }

    function facingYaw(angle) {
        return angle - Math.PI / 2;
    }

    function snapCamera() {
        camYaw = (player.inCar ? player.inCar.angle : player.dir) + Math.PI;
    }

    function makeSkyDome() {
        const c = document.createElement("canvas");
        c.width = 16;
        c.height = 256;
        const g = c.getContext("2d");
        const grad = g.createLinearGradient(0, 0, 0, 256);
        grad.addColorStop(0, "#4aa4e0");
        grad.addColorStop(0.45, "#79c4ee");
        grad.addColorStop(0.78, "#c9e7f6");
        grad.addColorStop(1, "#f3e2b8");
        g.fillStyle = grad;
        g.fillRect(0, 0, 16, 256);
        const tex = new THREE.CanvasTexture(c);
        const sky = new THREE.Mesh(
            new THREE.SphereGeometry(3200, 24, 16),
            new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
        );
        sky.position.set(WORLD_W / 2, 0, WORLD_H / 2);
        return sky;
    }

    function makeHill(x, z, radius, height, color) {
        const hill = new THREE.Mesh(
            new THREE.SphereGeometry(radius, 16, 12),
            new THREE.MeshLambertMaterial({ color })
        );
        hill.scale.y = height / radius;
        hill.position.set(x, -radius * 0.18, z);
        hill.receiveShadow = true;
        return hill;
    }

    function makePier() {
        const group = new THREE.Group();
        const wood = new THREE.MeshLambertMaterial({ color: 0x8a6238 });
        const rail = new THREE.MeshLambertMaterial({ color: 0xd8c8a4 });
        const deck = new THREE.Mesh(new THREE.BoxGeometry(42, 3.2, 280), wood);
        deck.position.set(22.5 * TILE, 3.4, 10);
        const postGeo = new THREE.BoxGeometry(3, 14, 3);
        for (let i = 0; i < 10; i++) {
            const z = 130 - i * 28;
            const left = new THREE.Mesh(postGeo, wood);
            const right = left.clone();
            left.position.set(22.5 * TILE - 18, 2, z);
            right.position.set(22.5 * TILE + 18, 2, z);
            group.add(left, right);
        }
        const railL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 4, 280), rail);
        const railR = railL.clone();
        railL.position.set(22.5 * TILE - 20, 6.4, 10);
        railR.position.set(22.5 * TILE + 20, 6.4, 10);
        group.add(deck, railL, railR);
        group.traverse((obj) => {
            if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
            }
        });
        return group;
    }

    function makeTrafficLight(x, z, yaw) {
        const group = new THREE.Group();
        const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.5, 0.6, 18, 6),
            new THREE.MeshLambertMaterial({ color: 0x2c3136 })
        );
        pole.position.y = 9;
        const box = new THREE.Mesh(
            new THREE.BoxGeometry(3.2, 8, 2.4),
            new THREE.MeshLambertMaterial({ color: 0x1c1f22 })
        );
        box.position.y = 18;
        const red = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 8), new THREE.MeshBasicMaterial({ color: 0xd6453a }));
        const amber = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 8), new THREE.MeshBasicMaterial({ color: 0xe0b03a }));
        const green = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 8), new THREE.MeshBasicMaterial({ color: 0x3aaa55 }));
        red.position.set(0, 20.4, 1.3);
        amber.position.set(0, 18, 1.3);
        green.position.set(0, 15.6, 1.3);
        group.add(pole, box, red, amber, green);
        group.position.set(x, 0, z);
        group.rotation.y = yaw;
        return group;
    }

    function addBuildingMeshes(b) {
        const w = (b.c1 - b.c0 + 1) * TILE;
        const d = (b.r1 - b.r0 + 1) * TILE;
        const cx = b.c0 * TILE + w / 2;
        const cz = b.r0 * TILE + d / 2;
        const wallMap = makeWindowTexture(b.style.wall, b.style.glass);
        const wallMat = new THREE.MeshLambertMaterial({ map: wallMap, color: 0xffffff });
        const podiumH = b.style.tower ? 46 : Math.min(b.style.height, 38);
        const podium = new THREE.Mesh(new THREE.BoxGeometry(w - 2, podiumH, d - 2), wallMat);
        podium.position.set(cx, podiumH / 2, cz);
        podium.castShadow = true;
        podium.receiveShadow = true;
        scene.add(podium);

        const roofMat = new THREE.MeshLambertMaterial({ color: b.style.roof });
        let topY = podiumH;

        if (b.style.tower) {
            const towers = [
                { ox: -w * 0.18, oz: -d * 0.16, sx: 0.42, sz: 0.46, h: b.style.height },
                { ox: w * 0.2, oz: d * 0.14, sx: 0.34, sz: 0.36, h: Math.round(b.style.height * 0.72) },
                { ox: w * 0.02, oz: -d * 0.22, sx: 0.28, sz: 0.3, h: Math.round(b.style.height * 0.54) },
            ];
            for (const tw of towers) {
                const mesh = new THREE.Mesh(
                    new THREE.BoxGeometry(w * tw.sx, tw.h, d * tw.sz),
                    new THREE.MeshLambertMaterial({ map: makeWindowTexture(b.style.wall, b.style.glass) })
                );
                mesh.position.set(cx + tw.ox, podiumH + tw.h / 2, cz + tw.oz);
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                scene.add(mesh);
                const roof = new THREE.Mesh(
                    new THREE.BoxGeometry(w * tw.sx - 4, 4, d * tw.sz - 4),
                    roofMat
                );
                roof.position.set(mesh.position.x, podiumH + tw.h + 2, mesh.position.z);
                roof.castShadow = true;
                scene.add(roof);
                topY = Math.max(topY, podiumH + tw.h);
            }
        } else {
            const bodyH = Math.max(18, b.style.height - podiumH);
            const body = new THREE.Mesh(
                new THREE.BoxGeometry(w - 8, bodyH, d - 8),
                new THREE.MeshLambertMaterial({ map: makeWindowTexture(b.style.wall, b.style.glass) })
            );
            body.position.set(cx, podiumH + bodyH / 2, cz);
            body.castShadow = true;
            body.receiveShadow = true;
            scene.add(body);
            const roof = new THREE.Mesh(new THREE.BoxGeometry(w - 10, 4, d - 10), roofMat);
            roof.position.set(cx, podiumH + bodyH + 2, cz);
            roof.castShadow = true;
            scene.add(roof);
            topY = podiumH + bodyH;
        }

        const label = makeLabelSprite(b.style.label);
        label.position.set(cx, topY + 18, cz);
        scene.add(label);
    }

    function drawMinimap() {
        if (!minimapCtx) return;
        const w = minimap.width;
        const h = minimap.height;
        minimapCtx.clearRect(0, 0, w, h);
        minimapCtx.fillStyle = "rgba(18, 28, 36, 0.82)";
        minimapCtx.beginPath();
        minimapCtx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
        minimapCtx.fill();
        minimapCtx.save();
        minimapCtx.beginPath();
        minimapCtx.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2);
        minimapCtx.clip();
        const sx = (w - 16) / WORLD_W;
        const sy = (h - 16) / WORLD_H;
        const ox = 8;
        const oy = 8;
        for (let r = 0; r < ROWS; r += 2) {
            for (let c = 0; c < COLS; c += 2) {
                const tile = map[idx(c, r)];
                if (tile === T.WATER) minimapCtx.fillStyle = "#2f8fbe";
                else if (tile === T.BEACH) minimapCtx.fillStyle = "#e6d3a3";
                else if (tile === T.ROAD || tile === T.CROSSWALK || tile === T.HIGHWAY) minimapCtx.fillStyle = "#6a7076";
                else if (tile === T.BUILDING) minimapCtx.fillStyle = "#c4b49a";
                else if (tile === T.PARK) minimapCtx.fillStyle = "#6aa34a";
                else minimapCtx.fillStyle = "#d8cfc0";
                minimapCtx.fillRect(ox + c * TILE * sx, oy + r * TILE * sy, TILE * 2 * sx + 0.4, TILE * 2 * sy + 0.4);
            }
        }
        minimapCtx.fillStyle = "#f4d35e";
        for (const car of cars) {
            minimapCtx.fillRect(ox + car.x * sx - 1.4, oy + car.y * sy - 1.4, 2.8, 2.8);
        }
        minimapCtx.fillStyle = "#7ec8e3";
        for (const npc of npcs) {
            minimapCtx.fillRect(ox + npc.x * sx - 1, oy + npc.y * sy - 1, 2, 2);
        }
        const px = ox + player.x * sx;
        const py = oy + player.y * sy;
        minimapCtx.fillStyle = "#ffffff";
        minimapCtx.beginPath();
        minimapCtx.arc(px, py, 3.4, 0, Math.PI * 2);
        minimapCtx.fill();
        minimapCtx.strokeStyle = "#f4d35e";
        minimapCtx.lineWidth = 2;
        minimapCtx.beginPath();
        minimapCtx.moveTo(px, py);
        minimapCtx.lineTo(px + Math.cos(player.dir) * 8, py + Math.sin(player.dir) * 8);
        minimapCtx.stroke();
        minimapCtx.restore();
        minimapCtx.strokeStyle = "rgba(244, 231, 176, 0.9)";
        minimapCtx.lineWidth = 3;
        minimapCtx.beginPath();
        minimapCtx.arc(w / 2, h / 2, w / 2 - 3, 0, Math.PI * 2);
        minimapCtx.stroke();
    }

    function initThree() {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x79c4ee);
        scene.fog = new THREE.Fog(0x9fd4f0, 900, 2600);

        viewCam = new THREE.PerspectiveCamera(64, 1, 1, 6000);
        scene.add(makeSkyDome());

        scene.add(new THREE.HemisphereLight(0xfff4d6, 0xc2a36a, 1.05));
        sun = new THREE.DirectionalLight(0xfff1c2, 1.35);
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

        ocean = new THREE.Mesh(
            new THREE.PlaneGeometry(WORLD_W + 1400, 1100, 24, 16),
            new THREE.MeshLambertMaterial({ color: 0x1c7eae })
        );
        ocean.rotation.x = -Math.PI / 2;
        ocean.position.set(WORLD_W / 2, -1.2, -380);
        scene.add(ocean);
        scene.add(makePier());
        scene.add(makeHill(-180, WORLD_H + 220, 280, 90, 0x6f8a4a));
        scene.add(makeHill(WORLD_W + 160, WORLD_H * 0.55, 320, 120, 0x7a8f52));
        scene.add(makeHill(WORLD_W * 0.35, WORLD_H + 280, 360, 110, 0x648246));

        const sunDisc = new THREE.Mesh(
            new THREE.SphereGeometry(38, 16, 16),
            new THREE.MeshBasicMaterial({ color: 0xfff1a8 })
        );
        sunDisc.position.set(WORLD_W * 0.72, 420, -180);
        scene.add(sunDisc);

        for (const b of buildings) addBuildingMeshes(b);

        for (const h of H_ROADS) {
            for (const v of V_ROADS) {
                scene.add(makeTrafficLight((v.start - 1.2) * TILE, (h.start - 1.2) * TILE, Math.PI / 4));
                scene.add(makeTrafficLight((v.start + v.width + 1.2) * TILE, (h.start + h.width + 1.2) * TILE, Math.PI + Math.PI / 4));
            }
        }

        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const tile = map[idx(c, r)];
                const plantPalm = (tile === T.PARK && ((c * 13 + r * 7) % 9 === 0))
                    || (tile === T.BEACH && c % 4 === 0 && (r === 4 || r === 6))
                    || (tile === T.SIDEWALK && r === 8 && c % 5 === 0);
                if (plantPalm) scene.add(makePalm((c + 0.5) * TILE, (r + 0.5) * TILE));
                if (tile === T.SIDEWALK && c % 8 === 0 && r % 7 === 0) {
                    scene.add(makeLamp((c + 0.5) * TILE, (r + 0.5) * TILE));
                }
            }
        }

        const barrierMat = new THREE.MeshLambertMaterial({ color: 0xd9d3c5 });
        const freeway = H_ROADS[3];
        for (const edge of [freeway.start - 0.15, freeway.start + freeway.width + 0.15]) {
            const barrier = new THREE.Mesh(
                new THREE.BoxGeometry(WORLD_W - 40, 8, 3),
                barrierMat
            );
            barrier.position.set(WORLD_W / 2, 4, edge * TILE);
            barrier.castShadow = true;
            scene.add(barrier);
        }

        player.mesh = makePerson("#1f4e79", "#243044", true);
        const playerTag = makeLabelSprite("jorje", "#f4d35e");
        playerTag.position.y = 32;
        playerTag.scale.set(30, 8, 1);
        player.mesh.add(playerTag);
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
            player.mesh.userData.armL.rotation.x = -swing * 0.7;
            player.mesh.userData.armR.rotation.x = swing * 0.7;
        }
        for (const npc of npcs) {
            npc.mesh.position.set(npc.x, 0, npc.y);
            npc.mesh.rotation.y = facingYaw(npc.dir);
            const swing = Math.sin(npc.walk) * 0.4;
            npc.mesh.userData.legL.rotation.x = swing;
            npc.mesh.userData.legR.rotation.x = -swing;
            npc.mesh.userData.armL.rotation.x = -swing * 0.65;
            npc.mesh.userData.armR.rotation.x = swing * 0.65;
        }
        for (const car of cars) {
            car.mesh.position.set(car.x, 0, car.y);
            car.mesh.rotation.y = facingYaw(car.angle);
            const spin = (car.occupied ? car.speed : (car.parked ? 0 : car.cruise)) * 0.045;
            if (car.mesh.userData.wheels) {
                for (const wheel of car.mesh.userData.wheels) wheel.rotation.x += spin;
            }
        }
    }

    function updateCamera(dt) {
        const focus = player.inCar || player;
        if (!player.inCar && !dragging) {
            player.dir = Math.atan2(-Math.sin(camYaw), -Math.cos(camYaw));
        }
        if (player.inCar && !dragging) {
            const followYaw = player.inCar.angle + Math.PI;
            let diff = followYaw - camYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            camYaw += diff * Math.min(1, dt * 5.2);
        }
        let distCam = player.inCar ? 138 : 62;
        const bob = player.inCar ? 0 : Math.sin(player.walk) * 0.55;
        const height = (player.inCar ? 30 : 17) + bob;
        const lookY = player.inCar ? 12 : 14;
        const shoulder = player.inCar ? 0 : 7;
        const rightX = Math.sin(camYaw);
        const rightZ = -Math.cos(camYaw);
        for (let i = 0; i < 7; i++) {
            const cx = focus.x + Math.cos(camYaw) * distCam * Math.cos(camPitch) + rightX * shoulder;
            const cz = focus.y + Math.sin(camYaw) * distCam * Math.cos(camPitch) + rightZ * shoulder;
            if (!circleHitsBuilding(cx, cz, 10) && tileAtWorld(cx, cz) !== T.BUILDING) break;
            distCam *= 0.7;
        }
        viewCam.position.set(
            focus.x + Math.cos(camYaw) * distCam * Math.cos(camPitch) + rightX * shoulder,
            height + Math.sin(camPitch) * distCam,
            focus.y + Math.sin(camYaw) * distCam * Math.cos(camPitch) + rightZ * shoulder
        );
        const ahead = player.inCar ? 34 : 22;
        const lookX = player.inCar ? Math.cos(player.inCar.angle) : -Math.cos(camYaw);
        const lookZ = player.inCar ? Math.sin(player.inCar.angle) : -Math.sin(camYaw);
        viewCam.lookAt(
            focus.x + lookX * ahead + rightX * shoulder * 0.35,
            lookY,
            focus.y + lookZ * ahead + rightZ * shoulder * 0.35
        );
        if (player.inCar) {
            viewCam.fov = 64 + Math.min(10, Math.abs(player.inCar.speed) * 0.04);
        } else {
            viewCam.fov = 64;
        }
        viewCam.updateProjectionMatrix();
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
        elapsed += dt;
        if (ocean) ocean.position.y = -1.2 + Math.sin(elapsed * 0.7) * 0.18;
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
        drawMinimap();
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
            player: { x: player.x, y: player.y, dir: player.dir, inCar: !!player.inCar, name: "jorje" },
            camYaw,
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

    function teleport(x, y, dir) {
        if (player.inCar) exitCar();
        player.x = x;
        player.y = y;
        if (typeof dir === "number") player.dir = dir;
        snapCamera();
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
