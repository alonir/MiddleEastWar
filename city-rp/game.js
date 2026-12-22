(() => {
    const TILE = 8;
    const COLS = 88;
    const ROWS = 68;
    const WORLD_W = COLS * TILE;
    const WORLD_H = ROWS * TILE;
    const PLAYER_NAME = "jorje";
    const WALK_SPEED = 9.2;
    const JOG_SPEED = 14.5;
    const CAR_ACCEL = 28;
    const CAR_BRAKE = 36;
    const CAR_MAX = 42;
    const CAR_REVERSE = 16;
    const CAR_FRICTION = 10;
    const CAR_TURN = 1.55;
    const CAR_STEER_MIN = 16;
    const ENTER_RANGE = 9.2;
    const TALK_RANGE = 6.2;

    const canvas = document.getElementById("game");
    const minimap = document.getElementById("minimap");
    const miniCtx = minimap.getContext("2d");
    const overlay = document.getElementById("start-overlay");
    const startBtn = document.getElementById("start-btn");
    const langBtn = document.getElementById("lang-btn");
    const modeLabel = document.getElementById("mode-label");
    const promptLabel = document.getElementById("prompt-label");
    const speedLabel = document.getElementById("speed-label");
    const helpLabel = document.getElementById("help-label");
    const talkBox = document.getElementById("talk-box");
    const talkName = document.getElementById("talk-name");
    const talkLine = document.getElementById("talk-line");

    const keys = new Set();
    let lang = "en";
    let started = false;
    let lastTime = performance.now();
    let talkUntil = 0;
    let mouseSteer = 0;

    const I18N = {
        en: {
            title: "Solara",
            startTitle: "Solara",
            startBlurb: "An original open coastal city. Walk the streets, talk to people, and drive.",
            startBtn: "Start walking",
            help: "Mouse: look · W/S: forward/back · A/D: left/right · E: car · T: talk · Shift: jog",
            onFoot: "On foot",
            driving: "Driving",
            enter: "Press E to enter the car",
            exit: "Press E to exit",
            talk: "Press T to talk",
            lang: "עברית",
            controls: [
                "Mouse — look on foot, steer while driving",
                "W/S — walk or drive forward and back",
                "A/D — strafe or steer",
                "E / Enter — enter or exit a car",
                "T — talk",
                "Shift — jog",
            ],
        },
        he: {
            title: "סולארה",
            startTitle: "סולארה",
            startBlurb: "עיר חוף פתוחה מקורית. הולכים ברחובות, מדברים עם אנשים ונוהגים.",
            startBtn: "להתחיל ללכת",
            help: "עכבר: מבט · W/S: קדימה/אחורה · A/D: ימינה/שמאלה · E: רכב · T: שיחה · Shift: ריצה",
            onFoot: "ברגל",
            driving: "נוהג",
            enter: "לחץ E כדי להיכנס לרכב",
            exit: "לחץ E כדי לצאת",
            talk: "לחץ T כדי לדבר",
            lang: "English",
            controls: [
                "עכבר — מבט ברגל, היגוי בנהיגה",
                "W/S — הליכה או נסיעה קדימה ואחורה",
                "A/D — צעדים הצידה או היגוי",
                "E / Enter — כניסה או יציאה מרכב",
                "T — שיחה",
                "Shift — ריצה",
            ],
        },
    };

    const tiles = new Uint8Array(COLS * ROWS);
    const WATER = 0;
    const SAND = 1;
    const ROAD = 2;
    const WALK = 3;
    const GRASS = 4;
    const BUILD = 5;
    const PLAZA = 6;

    function idx(c, r) {
        return r * COLS + c;
    }

    function inBounds(c, r) {
        return c >= 0 && r >= 0 && c < COLS && r < ROWS;
    }

    function tileAt(x, z) {
        const c = Math.floor(x / TILE);
        const r = Math.floor(z / TILE);
        if (!inBounds(c, r)) return WATER;
        return tiles[idx(c, r)];
    }

    function isSolidTile(t) {
        return t === WATER || t === BUILD;
    }

    function generateCity() {
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                let t = GRASS;
                if (c < 7) t = WATER;
                else if (c < 10) t = SAND;
                else if (c % 8 === 0 || r % 8 === 0) t = ROAD;
                else if (c % 8 === 1 || c % 8 === 7 || r % 8 === 1 || r % 8 === 7) t = WALK;
                else t = BUILD;
                if (c >= 34 && c <= 42 && r >= 28 && r <= 36) t = (c === 38 || r === 32) ? ROAD : PLAZA;
                if (c >= 18 && c <= 24 && r >= 12 && r <= 18 && c !== 18 && r !== 12) t = GRASS;
                tiles[idx(c, r)] = t;
            }
        }
    }

    function worldBlocked(x, z, radius) {
        const samples = [
            [x, z],
            [x + radius, z],
            [x - radius, z],
            [x, z + radius],
            [x, z - radius],
        ];
        for (const [sx, sz] of samples) {
            if (sx < 2 || sz < 2 || sx > WORLD_W - 2 || sz > WORLD_H - 2) return true;
            if (isSolidTile(tileAt(sx, sz))) return true;
        }
        return false;
    }

    function makeLabel(text, color) {
        const c = document.createElement("canvas");
        c.width = 256;
        c.height = 64;
        const ctx = c.getContext("2d");
        ctx.clearRect(0, 0, 256, 64);
        ctx.font = "bold 36px Segoe UI, Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "rgba(12,16,22,0.55)";
        ctx.fillRect(28, 10, 200, 44);
        ctx.fillStyle = color;
        ctx.fillText(text, 128, 34);
        const tex = new THREE.CanvasTexture(c);
        const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
        const spr = new THREE.Sprite(mat);
        spr.scale.set(2.6, 0.65, 1);
        return spr;
    }

    function makePerson(shirt, pants) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(
            new THREE.BoxGeometry(0.7, 1.15, 0.42),
            new THREE.MeshLambertMaterial({ color: shirt })
        );
        body.position.y = 1.15;
        const head = new THREE.Mesh(
            new THREE.BoxGeometry(0.42, 0.42, 0.42),
            new THREE.MeshLambertMaterial({ color: 0xe0b089 })
        );
        head.position.y = 1.95;
        const legL = new THREE.Mesh(
            new THREE.BoxGeometry(0.24, 0.7, 0.28),
            new THREE.MeshLambertMaterial({ color: pants })
        );
        const legR = legL.clone();
        legL.position.set(-0.16, 0.35, 0);
        legR.position.set(0.16, 0.35, 0);
        g.add(body, head, legL, legR);
        g.userData.legs = [legL, legR];
        return g;
    }

    function makeCar(color) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(
            new THREE.BoxGeometry(2.1, 0.62, 4.3),
            new THREE.MeshLambertMaterial({ color })
        );
        body.position.y = 0.55;
        const cabin = new THREE.Mesh(
            new THREE.BoxGeometry(1.85, 0.58, 2.1),
            new THREE.MeshLambertMaterial({ color: 0x1c2a36 })
        );
        cabin.position.set(0, 1.12, -0.15);
        const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.28, 10);
        const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
        const wheels = [];
        [[-0.95, 1.35], [0.95, 1.35], [-0.95, -1.35], [0.95, -1.35]].forEach(([x, z]) => {
            const w = new THREE.Mesh(wheelGeo, wheelMat);
            w.rotation.z = Math.PI / 2;
            w.position.set(x, 0.32, z);
            g.add(w);
            wheels.push(w);
        });
        g.add(body, cabin);
        g.userData.wheels = wheels;
        return g;
    }

    generateCity();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf0a36a);
    scene.fog = new THREE.Fog(0xf0a36a, 90, 240);

    const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 420);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = false;

    scene.add(new THREE.HemisphereLight(0xffe2b8, 0x3d5a4a, 0.95));
    const sun = new THREE.DirectionalLight(0xffd19a, 0.85);
    sun.position.set(-40, 70, 20);
    scene.add(sun);

    const groundColors = {
        [WATER]: 0x2f6f8f,
        [SAND]: 0xe2c48a,
        [ROAD]: 0x3a3d42,
        [WALK]: 0xb9b3a6,
        [GRASS]: 0x4f8a4a,
        [BUILD]: 0x6d675c,
        [PLAZA]: 0xcfc3ae,
    };

    const dummy = new THREE.Object3D();
    Object.keys(groundColors).forEach((key) => {
        const type = Number(key);
        const positions = [];
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (tiles[idx(c, r)] === type) positions.push([c, r]);
            }
        }
        if (!positions.length) return;
        const mesh = new THREE.InstancedMesh(
            new THREE.BoxGeometry(TILE, type === WATER ? 0.2 : 0.35, TILE),
            new THREE.MeshLambertMaterial({ color: groundColors[type] }),
            positions.length
        );
        positions.forEach(([c, r], i) => {
            dummy.position.set(c * TILE + TILE / 2, type === WATER ? -0.05 : 0, r * TILE + TILE / 2);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
        });
        scene.add(mesh);
    });

    const buildingColors = [0xc4b39a, 0xd9c4a8, 0xb08968, 0x8fa3b0, 0xe0d2bc, 0x7d8f78, 0xc97b5a];
    const buildingSpots = [];
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (tiles[idx(c, r)] === BUILD) buildingSpots.push([c, r]);
        }
    }
    const bMesh = new THREE.InstancedMesh(
        new THREE.BoxGeometry(TILE * 0.92, 1, TILE * 0.92),
        new THREE.MeshLambertMaterial({ color: 0xffffff }),
        buildingSpots.length
    );
    const bColor = new THREE.Color();
    buildingSpots.forEach(([c, r], i) => {
        const downtown = c > 40 && r > 20 && r < 50;
        const h = downtown ? 10 + ((c * 13 + r * 7) % 18) : 5 + ((c * 5 + r * 11) % 8);
        dummy.position.set(c * TILE + TILE / 2, h / 2 + 0.2, r * TILE + TILE / 2);
        dummy.scale.set(1, h, 1);
        dummy.updateMatrix();
        bMesh.setMatrixAt(i, dummy.matrix);
        bColor.setHex(buildingColors[(c + r) % buildingColors.length]);
        bMesh.setColorAt(i, bColor);
        dummy.scale.set(1, 1, 1);
    });
    scene.add(bMesh);

    const palmSpots = [];
    for (let r = 2; r < ROWS - 2; r += 3) {
        if (tiles[idx(9, r)] === SAND) palmSpots.push([9.4, r + 0.4]);
        if (r % 8 === 3 && tiles[idx(20, r)] === GRASS) palmSpots.push([20.5, r]);
    }
    palmSpots.forEach(([c, r]) => {
        const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.26, 4.2, 6),
            new THREE.MeshLambertMaterial({ color: 0x8a5a32 })
        );
        trunk.position.set(c * TILE, 2.2, r * TILE);
        const crown = new THREE.Mesh(
            new THREE.SphereGeometry(1.5, 8, 6),
            new THREE.MeshLambertMaterial({ color: 0x2f7a3a })
        );
        crown.position.set(c * TILE, 4.6, r * TILE);
        scene.add(trunk, crown);
    });

    const player = {
        x: 9.5 * TILE,
        z: 16.5 * TILE,
        yaw: 0,
        pitch: 0.18,
        mesh: makePerson(0xd85a2a, 0x2c3a4a),
        inCar: null,
        walkPhase: 0,
    };
    player.mesh.add(makeLabel(PLAYER_NAME, "#ffe7b0"));
    player.mesh.children[player.mesh.children.length - 1].position.y = 2.7;
    scene.add(player.mesh);

    const npcDefs = [
        { name: "Lina", x: 9.6, z: 16.9, shirt: 0x3d7ea6, line: "The west beach is quiet this evening." },
        { name: "Omar", x: 17.5, z: 25.5, shirt: 0x6b8f4e, line: "Downtown towers sit east of the plaza." },
        { name: "Noa", x: 37.5, z: 31.5, shirt: 0xc45c7a, line: "This plaza is the center of Solara." },
        { name: "Rafi", x: 49.5, z: 17.5, shirt: 0xd0a24a, line: "Cars stay on the road grid. Watch the corners." },
        { name: "Maya", x: 25.5, z: 41.5, shirt: 0x5a6fbf, line: "If you get lost, follow the shoreline north." },
        { name: "Sami", x: 57.5, z: 33.5, shirt: 0x8a5a8a, line: "The east blocks are taller after sunset." },
        { name: "Dana", x: 17.5, z: 49.5, shirt: 0x4aa38a, line: "Parked cars wait along the curbs." },
        { name: "Yoni", x: 41.5, z: 9.5, shirt: 0xc07040, line: "Welcome to Solara. Walk, talk, drive." },
    ];
    const npcs = npcDefs.map((def) => {
        const mesh = makePerson(def.shirt, 0x2a2e34);
        mesh.position.set(def.x * TILE, 0, def.z * TILE);
        scene.add(mesh);
        return { ...def, mesh, x: def.x * TILE, z: def.z * TILE, dir: Math.random() * Math.PI * 2, wait: 0 };
    });

    const carColors = [0xc23b2e, 0x2e6bc2, 0xe0c04a, 0x2f2f32, 0xe8e4dc, 0x3d8a5a, 0xc46a2e];
    const parked = [
        [8.6, 16.35, Math.PI / 2],
        [20.4, 24.5, Math.PI / 2],
        [28.4, 16.5, 0],
        [36.4, 32.5, Math.PI],
        [44.4, 24.5, Math.PI / 2],
        [52.4, 40.5, 0],
        [60.4, 16.5, Math.PI / 2],
        [24.4, 48.5, 0],
        [40.4, 48.5, Math.PI],
        [16.4, 40.5, Math.PI / 2],
    ];
    const cars = parked.map((p, i) => {
        const mesh = makeCar(carColors[i % carColors.length]);
        const car = {
            x: p[0] * TILE,
            z: p[1] * TILE,
            angle: p[2],
            speed: 0,
            mesh,
            parked: true,
            traffic: false,
        };
        mesh.position.set(car.x, 0, car.z);
        mesh.rotation.y = car.angle;
        scene.add(mesh);
        return car;
    });

    const traffic = [];
    for (let i = 0; i < 8; i++) {
        const mesh = makeCar(carColors[(i + 3) % carColors.length]);
        const car = {
            x: (16 + i * 8) * TILE,
            z: 8 * TILE,
            angle: Math.PI / 2,
            speed: 12 + (i % 3) * 2,
            mesh,
            parked: false,
            traffic: true,
            lane: 8,
        };
        scene.add(mesh);
        traffic.push(car);
        cars.push(car);
    }

    function resize() {
        const w = canvas.clientWidth || window.innerWidth;
        const h = canvas.clientHeight || window.innerHeight - 88;
        renderer.setSize(w, h, false);
        camera.aspect = w / Math.max(h, 1);
        camera.updateProjectionMatrix();
    }

    function applyLang() {
        const t = I18N[lang];
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
        document.getElementById("title-label").textContent = t.title;
        document.getElementById("start-title").textContent = t.startTitle;
        document.getElementById("start-blurb").textContent = t.startBlurb;
        startBtn.textContent = t.startBtn;
        helpLabel.textContent = t.help;
        langBtn.textContent = t.lang;
        const list = document.getElementById("start-controls");
        list.innerHTML = t.controls.map((line) => `<li>${line}</li>`).join("");
        modeLabel.textContent = player.inCar ? t.driving : t.onFoot;
    }

    function nearestCar() {
        let best = null;
        let bestD = ENTER_RANGE;
        const px = player.inCar ? player.inCar.x : player.x;
        const pz = player.inCar ? player.inCar.z : player.z;
        for (const car of cars) {
            if (car.traffic) continue;
            const d = Math.hypot(car.x - px, car.z - pz);
            if (d < bestD) {
                bestD = d;
                best = car;
            }
        }
        return best;
    }

    function nearestNpc() {
        let best = null;
        let bestD = TALK_RANGE;
        for (const npc of npcs) {
            const d = Math.hypot(npc.x - player.x, npc.z - player.z);
            if (d < bestD) {
                bestD = d;
                best = npc;
            }
        }
        return best;
    }

    function tryEnterExit() {
        if (player.inCar) {
            const car = player.inCar;
            const sides = [Math.PI / 2, -Math.PI / 2, Math.PI, 0];
            for (const offset of sides) {
                const side = car.angle + offset;
                const nx = car.x + Math.sin(side) * 3.3;
                const nz = car.z + Math.cos(side) * 3.3;
                if (!worldBlocked(nx, nz, 0.45)) {
                    player.x = nx;
                    player.z = nz;
                    break;
                }
            }
            car.speed = 0;
            car.parked = true;
            player.inCar = null;
            player.mesh.visible = true;
            player.mesh.position.set(player.x, 0, player.z);
            return;
        }
        const car = nearestCar();
        if (!car) return;
        player.inCar = car;
        car.parked = false;
        player.mesh.visible = false;
    }

    function tryTalk() {
        const npc = nearestNpc();
        if (!npc || player.inCar) return;
        talkName.textContent = npc.name;
        talkLine.textContent = npc.line;
        talkBox.hidden = false;
        talkUntil = performance.now() + 4200;
    }

    function updatePlayer(dt) {
        if (player.inCar) return;
        const forward = (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0);
        const strafe = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
        const moving = forward !== 0 || strafe !== 0;
        const speed = keys.has("ShiftLeft") || keys.has("ShiftRight") ? JOG_SPEED : WALK_SPEED;
        if (moving) {
            const len = Math.hypot(forward, strafe) || 1;
            const fx = Math.sin(player.yaw);
            const fz = Math.cos(player.yaw);
            const rx = Math.cos(player.yaw);
            const rz = -Math.sin(player.yaw);
            const dx = ((fx * forward + rx * strafe) / len) * speed * dt;
            const dz = ((fz * forward + rz * strafe) / len) * speed * dt;
            if (!worldBlocked(player.x + dx, player.z, 0.45)) player.x += dx;
            if (!worldBlocked(player.x, player.z + dz, 0.45)) player.z += dz;
            player.walkPhase += dt * (speed > WALK_SPEED ? 12 : 8);
        }
        player.mesh.position.set(player.x, 0, player.z);
        player.mesh.rotation.y = player.yaw;
        const swing = moving ? Math.sin(player.walkPhase) * 0.35 : 0;
        player.mesh.userData.legs[0].rotation.x = swing;
        player.mesh.userData.legs[1].rotation.x = -swing;
    }

    function carBlocked(car, x, z, angle) {
        const fx = Math.sin(angle);
        const fz = Math.cos(angle);
        const rx = Math.cos(angle);
        const rz = -Math.sin(angle);
        const pts = [
            [x + fx * 2.1, z + fz * 2.1],
            [x - fx * 2.1, z - fz * 2.1],
            [x + rx * 1.05, z + rz * 1.05],
            [x - rx * 1.05, z - rz * 1.05],
        ];
        return pts.some(([px, pz]) => worldBlocked(px, pz, 0.2));
    }

    function updateDrivenCar(dt) {
        const car = player.inCar;
        if (!car) return;
        const throttle = (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0);
        if (throttle > 0) car.speed += CAR_ACCEL * dt;
        else if (throttle < 0) car.speed -= CAR_BRAKE * dt;
        else {
            if (car.speed > 0) car.speed = Math.max(0, car.speed - CAR_FRICTION * dt);
            if (car.speed < 0) car.speed = Math.min(0, car.speed + CAR_FRICTION * dt);
        }
        car.speed = Math.max(-CAR_REVERSE, Math.min(CAR_MAX, car.speed));

        let steer = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
        steer += mouseSteer;
        mouseSteer *= Math.pow(0.08, dt);
        if (Math.abs(car.speed) > CAR_STEER_MIN && Math.abs(steer) > 0.02) {
            const turn = steer * CAR_TURN * (car.speed / CAR_MAX) * dt;
            const nextAngle = car.angle + turn;
            if (!carBlocked(car, car.x, car.z, nextAngle)) car.angle = nextAngle;
        }

        const nx = car.x + Math.sin(car.angle) * car.speed * dt;
        const nz = car.z + Math.cos(car.angle) * car.speed * dt;
        if (!carBlocked(car, nx, nz, car.angle)) {
            car.x = nx;
            car.z = nz;
        } else {
            car.speed = 0;
        }
        player.x = car.x;
        player.z = car.z;
        player.yaw = car.angle;
        car.mesh.position.set(car.x, 0, car.z);
        car.mesh.rotation.y = car.angle;
        car.mesh.userData.wheels.forEach((w) => {
            w.rotation.x += car.speed * dt * 1.6;
        });
    }

    function updateTraffic(dt) {
        traffic.forEach((car) => {
            if (player.inCar === car) return;
            const nx = car.x + Math.sin(car.angle) * car.speed * dt;
            const nz = car.z + Math.cos(car.angle) * car.speed * dt;
            if (nx > WORLD_W - 20 || nx < 12 * TILE || carBlocked(car, nx, nz, car.angle)) {
                car.angle += Math.PI / 2;
                car.x += Math.sin(car.angle) * 2;
                car.z += Math.cos(car.angle) * 2;
            } else {
                car.x = nx;
                car.z = nz;
            }
            car.mesh.position.set(car.x, 0, car.z);
            car.mesh.rotation.y = car.angle;
        });
    }

    function updateNpcs(dt) {
        npcs.forEach((npc) => {
            npc.wait -= dt;
            if (npc.wait <= 0) {
                npc.dir += (Math.random() - 0.5) * 1.4;
                npc.wait = 1.2 + Math.random() * 2;
            }
            const nx = npc.x + Math.sin(npc.dir) * 0.7 * dt;
            const nz = npc.z + Math.cos(npc.dir) * 0.7 * dt;
            if (!worldBlocked(nx, nz, 0.4) && tileAt(nx, nz) !== ROAD) {
                npc.x = nx;
                npc.z = nz;
            } else {
                npc.dir += Math.PI * 0.6;
            }
            npc.mesh.position.set(npc.x, 0, npc.z);
            npc.mesh.rotation.y = npc.dir;
        });
    }

    function updateCamera() {
        const dist = player.inCar ? 12 : 8.6;
        const height = player.inCar ? 4.6 : 3.4;
        const lookY = player.inCar ? 1.4 : 1.6;
        const pitch = player.inCar ? 0.22 : player.pitch;
        const yaw = player.yaw;
        const cx = player.x - Math.sin(yaw) * dist * Math.cos(pitch);
        const cz = player.z - Math.cos(yaw) * dist * Math.cos(pitch);
        const cy = height + Math.sin(pitch) * dist * 0.55;
        camera.position.set(cx, cy, cz);
        camera.lookAt(player.x, lookY, player.z);
    }

    function updateHud() {
        const t = I18N[lang];
        modeLabel.textContent = player.inCar ? t.driving : t.onFoot;
        speedLabel.textContent = player.inCar ? `${Math.round(Math.abs(player.inCar.speed) * 3.2)} km/h` : "";
        if (player.inCar) promptLabel.textContent = t.exit;
        else if (nearestCar()) promptLabel.textContent = t.enter;
        else if (nearestNpc()) promptLabel.textContent = t.talk;
        else promptLabel.textContent = "";
        if (performance.now() > talkUntil) talkBox.hidden = true;
    }

    function drawMinimap() {
        const s = minimap.width;
        miniCtx.clearRect(0, 0, s, s);
        miniCtx.fillStyle = "#1b2833";
        miniCtx.beginPath();
        miniCtx.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2);
        miniCtx.fill();
        const scale = s / WORLD_W;
        for (let r = 0; r < ROWS; r += 1) {
            for (let c = 0; c < COLS; c += 1) {
                const t = tiles[idx(c, r)];
                miniCtx.fillStyle = t === WATER ? "#2f6f8f" : t === ROAD ? "#6a6e74" : t === SAND ? "#d7bc82" : t === BUILD ? "#8a8174" : "#4f8a4a";
                miniCtx.fillRect(c * TILE * scale, r * TILE * scale, TILE * scale + 0.4, TILE * scale + 0.4);
            }
        }
        miniCtx.fillStyle = "#f0c36a";
        miniCtx.beginPath();
        miniCtx.arc(player.x * scale, player.z * scale, 3.2, 0, Math.PI * 2);
        miniCtx.fill();
    }

    function frame(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        if (started) {
            updatePlayer(dt);
            updateDrivenCar(dt);
            updateTraffic(dt);
            updateNpcs(dt);
            updateCamera();
            updateHud();
            drawMinimap();
        }
        renderer.render(scene, camera);
        requestAnimationFrame(frame);
    }

    function startGame() {
        if (started) return;
        started = true;
        overlay.classList.add("hidden");
        canvas.focus();
        canvas.classList.add("looking");
        if (canvas.requestPointerLock) canvas.requestPointerLock();
        resize();
    }

    window.addEventListener("keydown", (e) => {
        if (["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "ShiftRight", "KeyE", "KeyT", "Enter", "Escape"].includes(e.code)) {
            e.preventDefault();
        }
        keys.add(e.code);
        if (!started) return;
        if (e.code === "KeyE" || e.code === "Enter") tryEnterExit();
        if (e.code === "KeyT") tryTalk();
        if (e.code === "Escape" && document.exitPointerLock) document.exitPointerLock();
    });
    window.addEventListener("keyup", (e) => {
        keys.delete(e.code);
    });
    window.addEventListener("blur", () => keys.clear());
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) keys.clear();
    });
    document.addEventListener("mousemove", (e) => {
        if (!started || document.pointerLockElement !== canvas) return;
        if (player.inCar) {
            mouseSteer += e.movementX * 0.012;
            mouseSteer = Math.max(-1, Math.min(1, mouseSteer));
        } else {
            player.yaw -= e.movementX * 0.0024;
            player.pitch = Math.max(-0.15, Math.min(0.55, player.pitch + e.movementY * 0.002));
        }
    });
    document.addEventListener("pointerlockchange", () => {
        canvas.classList.toggle("looking", document.pointerLockElement === canvas);
    });
    canvas.addEventListener("click", () => {
        if (started && canvas.requestPointerLock) canvas.requestPointerLock();
    });
    startBtn.addEventListener("click", startGame);
    langBtn.addEventListener("click", () => {
        lang = lang === "en" ? "he" : "en";
        applyLang();
    });
    window.addEventListener("resize", resize);

    applyLang();
    resize();
    updateCamera();
    requestAnimationFrame(frame);

    window.CityRP = {
        start: startGame,
        snapshot() {
            return {
                started,
                x: player.x,
                z: player.z,
                yaw: player.yaw,
                inCar: Boolean(player.inCar),
                speed: player.inCar ? player.inCar.speed : 0,
                carAngle: player.inCar ? player.inCar.angle : 0,
                name: PLAYER_NAME,
                keys: Array.from(keys),
            };
        },
        hold(code) { keys.add(code); },
        release(code) { keys.delete(code); },
        look(dx, dy) {
            if (player.inCar) mouseSteer += dx * 0.012;
            else {
                player.yaw -= dx * 0.0024;
                player.pitch = Math.max(-0.15, Math.min(0.55, player.pitch + (dy || 0) * 0.002));
            }
        },
        enter: tryEnterExit,
        talk: tryTalk,
        nearestCar,
        nearestNpc,
        teleport(x, z, yaw) {
            player.x = x;
            player.z = z;
            if (typeof yaw === "number") player.yaw = yaw;
            if (player.inCar) {
                player.inCar.x = x;
                player.inCar.z = z;
                if (typeof yaw === "number") player.inCar.angle = yaw;
            }
        },
        cars() {
            return cars.filter((car) => !car.traffic).map((car) => ({ x: car.x, z: car.z, angle: car.angle, parked: car.parked }));
        },
        npcs() {
            return npcs.map((npc) => ({ name: npc.name, x: npc.x, z: npc.z }));
        },
    };
})();
