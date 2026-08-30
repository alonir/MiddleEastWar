window.onerror = function (msg, url, line, col, error) {
    alert("Error: " + msg + "\nLine: " + line + "\nCol: " + col);
};

// Initialize the map centered on the Middle East
// Coordinates: [Latitude, Longitude]
const middleEastCenter = [30.0, 45.0];
const initialZoom = 5;

const map = L.map('map', {
    center: middleEastCenter,
    zoom: initialZoom,
    zoomControl: false, // We can add custom controls later
    attributionControl: false // Hide default attribution for game feel (add back in credits)
});

// Add Esri World Imagery Layer (Satellite view)
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Tiles &copy; Esri — Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
}).addTo(map);

// Political borders + place labels over imagery (country lines are otherwise hard to see)
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
    opacity: 0.9,
    attribution: 'Boundaries &copy; Esri'
}).addTo(map);

if (!map.getPane('countryBorderPane')) {
    map.createPane('countryBorderPane');
    map.getPane('countryBorderPane').style.zIndex = 350;
    map.getPane('countryBorderPane').style.pointerEvents = 'none';
}

// Natural Earth ISO_A3 → game country id
const COUNTRY_BORDER_ISO_BY_ID = {
    egypt: 'EGY',
    saudi_arabia: 'SAU',
    iran: 'IRN',
    turkey: 'TUR',
    iraq: 'IRQ',
    yemen: 'YEM',
    syria: 'SYR',
    jordan: 'JOR',
    uae: 'ARE',
    israel: 'ISR',
    lebanon: 'LBN',
    oman: 'OMN',
    kuwait: 'KWT',
    qatar: 'QAT',
    bahrain: 'BHR'
};

// ISO 3166-1 alpha-2 for flagcdn (Gaza uses Palestine)
const COUNTRY_FLAG_CODE = {
    egypt: 'eg',
    saudi_arabia: 'sa',
    iran: 'ir',
    turkey: 'tr',
    iraq: 'iq',
    yemen: 'ye',
    syria: 'sy',
    jordan: 'jo',
    uae: 'ae',
    israel: 'il',
    gaza_strip: 'ps',
    lebanon: 'lb',
    oman: 'om',
    kuwait: 'kw',
    qatar: 'qa',
    bahrain: 'bh'
};

function getCountryFlagHtml(countryId, size = 'sm') {
    const code = COUNTRY_FLAG_CODE[countryId];
    if (!code) return '';
    const widths = { sm: 18, md: 22, lg: 28 };
    const width = widths[size] || widths.sm;
    const height = Math.round(width * 0.75);
    return `<img class="country-flag country-flag-${size}" src="https://flagcdn.com/w40/${code}.png" srcset="https://flagcdn.com/w80/${code}.png 2x" width="${width}" height="${height}" alt="" loading="lazy" decoding="async" draggable="false" />`;
}

function isCountryDefeated(countryId) {
    return (gameState?.diplomacy?.[countryId] || 'neutral') === 'conquered';
}

function getWhiteFlagHtml(size = 'md') {
    const px = size === 'lg' ? 36 : (size === 'sm' ? 18 : 26);
    return `<span class="surrender-flag surrender-flag-${size}" aria-hidden="true">
        <svg viewBox="0 0 48 48" width="${px}" height="${px}">
            <rect x="9" y="5" width="3.2" height="38" rx="1.2" fill="#d4d4d4" stroke="#1a1a1a" stroke-width="0.8"/>
            <path d="M12.2 7.2 L40 13.4 L12.2 22.6 Z" fill="#ffffff" stroke="#1f2937" stroke-width="1.1" stroke-linejoin="round"/>
        </svg>
    </span>`;
}

/** @type {Record<string, L.Path>} */
const countryBorderLayers = {};

const GAZA_OUTLINE_LATLNGS = [
    [31.216, 34.219],
    [31.220, 34.267],
    [31.259, 34.331],
    [31.296, 34.375],
    [31.324, 34.473],
    [31.353, 34.548],
    [31.371, 34.561],
    [31.394, 34.543],
    [31.538, 34.511],
    [31.594, 34.489],
    [31.590, 34.462],
    [31.525, 34.418],
    [31.355, 34.326],
    [31.267, 34.268]
];

function getCountryBorderStyle(countryId) {
    const diplomacy = gameState?.diplomacy || {};
    const status = diplomacy[countryId] || 'neutral';

    if (status === 'conquered') {
        return {
            color: '#050505',
            weight: 2,
            opacity: 1,
            fillColor: '#000000',
            fillOpacity: 0.92,
            interactive: false,
            className: 'country-border country-border-defeated'
        };
    }

    // No custom Gaza outline. Skip Israel — its outline overlaps neighbors.
    const atWar = countryId !== 'israel'
        && countryId !== 'gaza_strip'
        && status === 'war';

    if (atWar) {
        return {
            color: '#000000',
            weight: 4.5,
            opacity: 1,
            fillColor: '#000000',
            fillOpacity: 0.05,
            interactive: false,
            className: 'country-border country-border-war'
        };
    }

    // Other countries rely on the Esri reference tiles until war
    return {
        color: '#000000',
        weight: 0,
        opacity: 0,
        fillOpacity: 0,
        interactive: false,
        className: 'country-border'
    };
}

function updateCountryBorderStyles() {
    Object.keys(countryBorderLayers).forEach((countryId) => {
        const layer = countryBorderLayers[countryId];
        if (layer && layer.setStyle) {
            layer.setStyle(getCountryBorderStyle(countryId));
        }
    });
}

function registerCountryBorderLayer(countryId, layer) {
    countryBorderLayers[countryId] = layer;
    layer.setStyle(getCountryBorderStyle(countryId));
}

async function loadCountryBorderOutlines() {
    const isoToId = Object.fromEntries(
        Object.entries(COUNTRY_BORDER_ISO_BY_ID).map(([id, iso]) => [iso, id])
    );

    try {
        const resp = await fetch(
            'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson'
        );
        if (!resp.ok) throw new Error(`borders HTTP ${resp.status}`);
        const geojson = await resp.json();

        L.geoJSON(geojson, {
            pane: 'countryBorderPane',
            filter: (feature) => {
                const iso = feature?.properties?.ISO_A3 || feature?.properties?.ADM0_A3;
                return Boolean(isoToId[iso]);
            },
            style: () => ({ weight: 0, opacity: 0, fillOpacity: 0 }),
            onEachFeature: (feature, layer) => {
                const iso = feature?.properties?.ISO_A3 || feature?.properties?.ADM0_A3;
                const countryId = isoToId[iso];
                if (!countryId) return;
                registerCountryBorderLayer(countryId, layer);
            }
        }).addTo(map);

        updateCountryBorderStyles();
    } catch (err) {
        console.warn('Could not load country border outlines; Gaza outline still available.', err);
    }

    if (!countryBorderLayers.gaza_strip) {
        const gazaLayer = L.polygon(GAZA_OUTLINE_LATLNGS, {
            pane: 'countryBorderPane',
            ...getCountryBorderStyle('gaza_strip')
        }).addTo(map);
        registerCountryBorderLayer('gaza_strip', gazaLayer);
    }
}

// Custom Middle East Country Labels
// Data is approximate for game purposes
const countries = [
    {
        id: "egypt",
        coords: [26.8206, 30.8025],
        name: { en: "Egypt", he: "מצרים", ar: "مصر" },
        stats: {
            pop: { en: "111M", he: "111M", ar: "111M" },
            army_regular: { en: "438k", he: "438k", ar: "438k" },
            army_reserves: { en: "479k", he: "479k", ar: "479k" },
            tanks: { en: "4,664", he: "4,664", ar: "4,664" },
            aircraft: { en: "1,062", he: "1,062", ar: "1,062" },
            navy: { en: "245", he: "245", ar: "245" },
            submarines: { en: "8", he: "8", ar: "8" }
        }
    },
    {
        id: "saudi_arabia",
        coords: [23.8859, 45.0792],
        name: { en: "Saudi Arabia", he: "ערב הסעודית", ar: "السعودية" },
        stats: {
            pop: { en: "36M", he: "36M", ar: "36M" },
            army_regular: { en: "257k", he: "257k", ar: "257k" },
            army_reserves: { en: "0", he: "0", ar: "0" },
            tanks: { en: "1,273", he: "1,273", ar: "1,273" },
            aircraft: { en: "897", he: "897", ar: "897" },
            navy: { en: "55", he: "55", ar: "55" },
            submarines: { en: "0", he: "0", ar: "0" }
        }
    },
    {
        id: "iran",
        coords: [32.4279, 53.6880],
        name: { en: "Iran", he: "איראן", ar: "إيران" },
        stats: {
            pop: { en: "88M", he: "88M", ar: "88M" },
            army_regular: { en: "610k", he: "610k", ar: "610k" },
            army_reserves: { en: "350k", he: "350k", ar: "350k" },
            tanks: { en: "4,071", he: "4,071", ar: "4,071" },
            aircraft: { en: "541", he: "541", ar: "541" },
            navy: { en: "101", he: "101", ar: "101" },
            submarines: { en: "19", he: "19", ar: "19" }
        }
    },
    {
        id: "turkey",
        coords: [38.9637, 35.2433],
        name: { en: "Turkey", he: "טורקיה", ar: "تركيا" },
        stats: {
            pop: { en: "85M", he: "85M", ar: "85M" },
            army_regular: { en: "355k", he: "355k", ar: "355k" },
            army_reserves: { en: "378k", he: "378k", ar: "378k" },
            tanks: { en: "2,229", he: "2,229", ar: "2,229" },
            aircraft: { en: "1,057", he: "1,057", ar: "1,057" },
            navy: { en: "154", he: "154", ar: "154" },
            submarines: { en: "12", he: "12", ar: "12" }
        }
    },
    {
        id: "iraq",
        coords: [33.2232, 43.6793],
        name: { en: "Iraq", he: "עיראק", ar: "العراق" },
        stats: {
            pop: { en: "44M", he: "44M", ar: "44M" },
            army_regular: { en: "193k", he: "193k", ar: "193k" },
            army_reserves: { en: "0", he: "0", ar: "0" },
            tanks: { en: "848", he: "848", ar: "848" },
            aircraft: { en: "361", he: "361", ar: "361" },
            navy: { en: "60", he: "60", ar: "60" },
            submarines: { en: "0", he: "0", ar: "0" }
        }
    },
    {
        id: "yemen",
        coords: [15.5527, 48.5164],
        name: { en: "Yemen", he: "תימן", ar: "اليمن" },
        stats: {
            pop: { en: "33M", he: "33M", ar: "33M" },
            army_regular: { en: "40k", he: "40k", ar: "40k" },
            army_reserves: { en: "0", he: "0", ar: "0" },
            tanks: { en: "30", he: "30", ar: "30" },
            aircraft: { en: "10", he: "10", ar: "10" },
            navy: { en: "30", he: "30", ar: "30" },
            submarines: { en: "0", he: "0", ar: "0" }
        }
    },
    {
        id: "syria",
        coords: [34.8021, 38.9968],
        name: { en: "Syria", he: "סוריה", ar: "سوريا" },
        stats: {
            pop: { en: "22M", he: "22M", ar: "22M" },
            army_regular: { en: "100k", he: "100k", ar: "100k" },
            army_reserves: { en: "50k", he: "50k", ar: "50k" },
            tanks: { en: "2,000", he: "2,000", ar: "2,000" },
            aircraft: { en: "450", he: "450", ar: "450" },
            navy: { en: "56", he: "56", ar: "56" },
            submarines: { en: "0", he: "0", ar: "0" }
        }
    },
    {
        id: "jordan",
        coords: [30.5852, 36.2384],
        name: { en: "Jordan", he: "ירדן", ar: "الأردن" },
        stats: {
            pop: { en: "11M", he: "11M", ar: "11M" },
            army_regular: { en: "100k", he: "100k", ar: "100k" },
            army_reserves: { en: "65k", he: "65k", ar: "65k" },
            tanks: { en: "1,300", he: "1,300", ar: "1,300" },
            aircraft: { en: "260", he: "260", ar: "260" },
            navy: { en: "27", he: "27", ar: "27" },
            submarines: { en: "0", he: "0", ar: "0" }
        }
    },
    {
        id: "uae",
        coords: [23.4241, 53.8478],
        name: { en: "UAE", he: "איחוד האמירויות", ar: "האמירויות" }, // Arabic correction: الإمارات
        stats: {
            pop: { en: "9M", he: "9M", ar: "9M" },
            army_regular: { en: "65k", he: "65k", ar: "65k" },
            army_reserves: { en: "0", he: "0", ar: "0" },
            tanks: { en: "350", he: "350", ar: "350" },
            aircraft: { en: "538", he: "538", ar: "538" },
            navy: { en: "75", he: "75", ar: "75" },
            submarines: { en: "0", he: "0", ar: "0" }
        }
    },
    {
        id: "israel",
        coords: [31.0461, 34.8516],
        name: { en: "Israel", he: "ישראל", ar: "إسرائيل" },
        stats: {
            pop: { en: "9.5M", he: "9.5M", ar: "9.5M" },
            army_regular: { en: "169k", he: "169k", ar: "169k" },
            army_reserves: { en: "465k", he: "465k", ar: "465k" },
            tanks: { en: "2,200", he: "2,200", ar: "2,200" },
            aircraft: { en: "601", he: "601", ar: "601" },
            navy: { en: "67", he: "67", ar: "67" },
            submarines: { en: "5", he: "5", ar: "5" }
        }
    },
    {
        id: "gaza_strip",
        coords: [31.3547, 34.3082],
        name: { en: "Gaza Strip", he: "רצועת עזה", ar: "قطاع غزة" },
        stats: {
            pop: { en: "2.3M", he: "2.3M", ar: "2.3M" },
            army_regular: { en: "40k", he: "40k", ar: "40k" },
            army_reserves: { en: "0", he: "0", ar: "0" },
            tanks: { en: "0", he: "0", ar: "0" },
            aircraft: { en: "0", he: "0", ar: "0" },
            navy: { en: "0", he: "0", ar: "0" },
            submarines: { en: "0", he: "0", ar: "0" }
        }
    },
    {
        id: "lebanon",
        coords: [33.8547, 35.8623],
        name: { en: "Lebanon", he: "לבנון", ar: "لبنان" },
        stats: {
            pop: { en: "5.5M", he: "5.5M", ar: "5.5M" },
            army_regular: { en: "60k", he: "60k", ar: "60k" },
            army_reserves: { en: "0", he: "0", ar: "0" },
            tanks: { en: "200", he: "200", ar: "200" },
            aircraft: { en: "70", he: "70", ar: "70" },
            navy: { en: "50", he: "50", ar: "50" },
            submarines: { en: "0", he: "0", ar: "0" }
        }
    },
    {
        id: "oman",
        coords: [21.4735, 55.9754],
        name: { en: "Oman", he: "עומאן", ar: "عمان" },
        stats: {
            pop: { en: "5M", he: "5M", ar: "5M" },
            army_regular: { en: "42k", he: "42k", ar: "42k" },
            army_reserves: { en: "0", he: "0", ar: "0" },
            tanks: { en: "117", he: "117", ar: "117" },
            aircraft: { en: "128", he: "128", ar: "128" },
            navy: { en: "16", he: "16", ar: "16" },
            submarines: { en: "0", he: "0", ar: "0" }
        }
    },
    {
        id: "kuwait",
        coords: [29.3117, 47.4818],
        name: { en: "Kuwait", he: "כווית", ar: "الكويت" },
        stats: {
            pop: { en: "4.3M", he: "4.3M", ar: "4.3M" },
            army_regular: { en: "17k", he: "17k", ar: "17k" },
            army_reserves: { en: "24k", he: "24k", ar: "24k" },
            tanks: { en: "368", he: "368", ar: "368" },
            aircraft: { en: "85", he: "85", ar: "85" },
            navy: { en: "38", he: "38", ar: "38" },
            submarines: { en: "0", he: "0", ar: "0" }
        }
    },
    {
        id: "qatar",
        coords: [25.3548, 51.1839],
        name: { en: "Qatar", he: "קטאר", ar: "قطر" },
        stats: {
            pop: { en: "2.7M", he: "2.7M", ar: "2.7M" },
            army_regular: { en: "12k", he: "12k", ar: "12k" },
            army_reserves: { en: "0", he: "0", ar: "0" },
            tanks: { en: "90", he: "90", ar: "90" },
            aircraft: { en: "198", he: "198", ar: "198" },
            navy: { en: "80", he: "80", ar: "80" },
            submarines: { en: "0", he: "0", ar: "0" }
        }
    },
    {
        id: "bahrain",
        coords: [26.0667, 50.5577],
        name: { en: "Bahrain", he: "בחריין", ar: "البحرين" },
        stats: {
            pop: { en: "1.5M", he: "1.5M", ar: "1.5M" },
            army_regular: { en: "8k", he: "8k", ar: "8k" },
            army_reserves: { en: "0", he: "0", ar: "0" },
            tanks: { en: "180", he: "180", ar: "180" },
            aircraft: { en: "110", he: "110", ar: "110" },
            navy: { en: "39", he: "39", ar: "39" },
            submarines: { en: "0", he: "0", ar: "0" }
        }
    }
];

// Fix UAE Arabic name manually if needed, but let's proceed
countries.find(c => c.id === 'uae').name.ar = "الإمارات";

// Newspaper Translations
const newspaperTranslations = {
    en: {
        header: "The New York Times",
        date: "OCTOBER 7, 2023",
        headline: "ISRAEL UNDER ATTACK",
        subhead: "HAMAS LAUNCHES SURPRISE ASSAULT",
        body: `
            <p>In a sudden and unprecedented escalation, Hamas militants have launched a massive surprise attack on
            Israel from the Gaza Strip. Thousands of rockets have been fired, and ground incursions are reported
            in southern Israeli communities.</p>
            <p>The Israeli government has declared a state of war as the IDF mobilizes reserves to respond to the
            crisis.</p>
        `
    },
    he: {
        header: "ידיעות אחרונות",
        date: "7 באוקטובר 2023",
        headline: "ישראל תחת מתקפה",
        subhead: "חמאס פתח במתקפת פתע",
        body: `
            <p>בהסלמה פתאומית וחסרת תקדים, מחבלי חמאס פתחו במתקפת פתע מסיבית על
            ישראל מרצועת עזה. אלפי רקטות נורו, ודווח על חדירות קרקעיות
            ביישובי הדרום.</p>
            <p>ממשלת ישראל הכריזה על מצב מלחמה בעוד צה"ל מגייס מילואים להגיב ל
            משבר.</p>
        `
    },
    ar: {
        header: "الشرق الأوسط", // Geographic neutral name or generic
        date: "7 أكتوبر 2023",
        headline: "إسرائيل تحت الهجوم",
        subhead: "حماس تشن هجوماً مفاجئاً",
        body: `
            <p>في تصعيد مفاجئ وغير مسبوق، شن مسلحو حماس هجوماً مفاجئاً واسع النطاق على
            إسرائيل من قطاع غزة. تم إطلاق آلاف الصواريخ، وتم الإبلاغ عن توغلات برية
            في المجتمعات الإسرائيلية الجنوبية.</p>
            <p>أعلنت الحكومة الإسرائيلية حالة الحرب بينما يقوم الجيش الإسرائيلي بتعبئة الاحتياطيات للرد على
            الأزمة.</p>
        `
    }
};

let currentLanguage = 'he';
let markers = [];
let warArrowLayers = [];
let currentUser = null;

const translations = {
    en: {
        pop: "Pop", army_reg: "Regular Army", army_res: "Reserves", tanks: "Tanks", aircraft: "Aircraft", navy: "Navy", subs: "Submarines",
        restart: "Restart Game", soundOn: "Sound On", soundOff: "Sound Off"
    },
    he: {
        pop: "אוכלוסייה", army_reg: "צבא סדיר", army_res: "מילואים", tanks: "טנקים", aircraft: "מטוסים", navy: "חיל הים", subs: "צוללות",
        restart: "אפס משחק", soundOn: "צליל פועל", soundOff: "צליל כבוי"
    },
    ar: {
        pop: "السكان", army_reg: "الجيش النظامي", army_res: "الاحتياط", tanks: "دبابات", aircraft: "طائرات", navy: "البحرية", subs: "غواصات",
        restart: "إعادة تعيين", soundOn: "الصوت تشغيل", soundOff: "الصوت إيقاف"
    }
};

const SOUND_PREF_KEY = 'mew_sound_enabled';
let soundEnabled = false;

function loadSoundPreference() {
    try {
        soundEnabled = localStorage.getItem(SOUND_PREF_KEY) === '1';
    } catch (_) {
        soundEnabled = false;
    }
}

function saveSoundPreference() {
    try {
        localStorage.setItem(SOUND_PREF_KEY, soundEnabled ? '1' : '0');
    } catch (_) {
        // ignore storage failures
    }
}

function updateSoundToggleButton() {
    const btn = document.getElementById('sound-toggle-btn');
    if (!btn) return;
    const labels = translations[currentLanguage] || translations.en;
    btn.classList.toggle('sound-on', soundEnabled);
    btn.setAttribute('aria-pressed', soundEnabled ? 'true' : 'false');
    btn.setAttribute('aria-label', soundEnabled ? labels.soundOn : labels.soundOff);
    btn.title = soundEnabled ? labels.soundOn : labels.soundOff;
    btn.textContent = soundEnabled ? '🔊' : '🔇';
}

function toggleSoundEnabled() {
    soundEnabled = !soundEnabled;
    saveSoundPreference();
    updateSoundToggleButton();
    if (!soundEnabled) {
        stopIsraelHitAlarm();
    } else {
        // Unlock audio on the same user gesture
        getIsraelAlarmAudioContext();
    }
}

loadSoundPreference();

// --- Game State (loaded from server on boot) ---
let gameState = {
    turn: 1,
    warDeclaredThisTurn: false,
    warZoneRollsThisTurn: 0,
    warZoneCountryThisTurn: null,
    forceBlocks: {},
    diplomacy: {}
};
let dynamicStrengthByCountry = {};

loadCountryBorderOutlines();

const WAR_ZONE_ROLLS_PER_TURN = 3;
let warZoneCombatRollsUsedThisTurn = 0;
let warZoneIsResolving = false;

function ensureTurnActionFields() {
    if (gameState.warZoneRollsThisTurn == null) gameState.warZoneRollsThisTurn = 0;
    if (gameState.warZoneCountryThisTurn === undefined) gameState.warZoneCountryThisTurn = null;
    if (!gameState.forceBlocks || typeof gameState.forceBlocks !== 'object') {
        gameState.forceBlocks = {};
    }
}

function syncWarZoneRollCounterFromState() {
    ensureTurnActionFields();
    warZoneCombatRollsUsedThisTurn = Math.max(
        warZoneCombatRollsUsedThisTurn,
        Number(gameState.warZoneRollsThisTurn) || 0
    );
}

function hasTakenActionThisTurn() {
    return Boolean(gameState.warDeclaredThisTurn);
}

function getWarZoneRollsUsed() {
    syncWarZoneRollCounterFromState();
    return warZoneCombatRollsUsedThisTurn;
}

function warZoneRollsRemaining() {
    return Math.max(0, WAR_ZONE_ROLLS_PER_TURN - getWarZoneRollsUsed());
}

function canAccessWarZone(country) {
    ensureTurnActionFields();
    if (!country) return false;
    if ((gameState.diplomacy[country.id] || 'neutral') !== 'war') return false;
    if (isCountryDefeated(country.id) || isCountryDefeated('israel')) return false;
    if (!hasTakenActionThisTurn()) return true;
    return gameState.warZoneCountryThisTurn === country.id;
}

function canRollWarZoneDice() {
    return warZoneChoicesReady()
        && !warZoneBattleOver()
        && !warZoneIsResolving
        && warZoneRollsRemaining() > 0;
}

function getCountryStrength(countryId, diplomacyStatus) {
    if (dynamicStrengthByCountry[countryId] !== undefined) {
        return dynamicStrengthByCountry[countryId];
    }
    if (countryId === 'israel') return 100;
    if (diplomacyStatus === 'peace') return 100;
    if (diplomacyStatus === 'conquered') return 0;
    if (diplomacyStatus === 'war') return 25;
    if (diplomacyStatus === 'hostile') return 45;
    return 70; // neutral/default
}

const withCredentials = { credentials: 'include' };

function goToLoginIfUnauthorized(response) {
    if (response.status === 401) {
        window.location.href = '/login';
        return true;
    }
    return false;
}

function saveState() {
    fetch('/api/save-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gameState),
        ...withCredentials
    })
        .then((response) => {
            if (goToLoginIfUnauthorized(response)) return;
            if (!response.ok) console.error('Failed to save state:', response.status);
        })
        .catch((err) => console.error('Failed to save state:', err));
}

async function isAppServerReachable() {
    try {
        const response = await fetch('/api/auth/config', withCredentials);
        if (!response.ok) return false;
        const payload = await response.json();
        return Boolean(payload && payload.success);
    } catch {
        return false;
    }
}

async function loadCurrentUser() {
    const response = await fetch('/api/auth/me', withCredentials);
    if (!response.ok) {
        throw new Error('Not authenticated');
    }
    const payload = await response.json();
    currentUser = payload.user;
    const playerNameEl = document.getElementById('player-name');
    if (playerNameEl && currentUser) {
        playerNameEl.textContent = currentUser.name || currentUser.email;
    }
}

function loadGoogleIdentityScript() {
    if (window.google?.accounts?.id) return Promise.resolve();
    return new Promise((resolve, reject) => {
        const src = 'https://accounts.google.com/gsi/client';
        const existing = document.querySelector(`script[src="${src}"]`);
        if (existing) {
            existing.addEventListener('load', () => resolve());
            existing.addEventListener('error', () => reject(new Error('Google script load error')));
            return;
        }
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.defer = true;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error('Google script load error'));
        document.head.appendChild(s);
    });
}

async function logout() {
    try {
        await loadGoogleIdentityScript();
        window.google?.accounts?.id?.disableAutoSelect();
    } catch (_) {
        // GIS optional; server session logout still applies.
    }
    try {
        await fetch('/api/auth/logout', { method: 'POST', ...withCredentials });
    } catch (_) {
        // Ignore network errors and continue navigation.
    }
    window.location.href = '/login';
}

function endTurn() {
    gameState.turn++;
    gameState.warDeclaredThisTurn = false;
    gameState.warZoneRollsThisTurn = 0;
    gameState.warZoneCountryThisTurn = null;
    warZoneCombatRollsUsedThisTurn = 0;
    warZoneIsResolving = false;
    scheduleCloseContextMenu();
    console.log(`Turn ended. Now turn ${gameState.turn}`);
    saveState();
    renderCountryList();
    if (warZonePanel?.classList.contains('visible')) {
        updateWarZoneRollEnabled();
        renderWarZoneDice();
    }
    checkWinCondition();
}

function checkWinCondition() {
    const nonAllied = countries.filter(c => c.id !== 'israel' && gameState.diplomacy[c.id] !== 'peace' && gameState.diplomacy[c.id] !== 'conquered');
    if (nonAllied.length === 0) {
        alert("You have won the game! Peace or conquest has been achieved across the Middle East.");
    }
}
// ------------------

async function refreshWarStrengths() {
    const warCountries = countries.filter(
        c => c.id !== 'israel' && (gameState.diplomacy[c.id] || 'neutral') === 'war'
    );

    if (warCountries.length === 0) {
        if (Object.keys(dynamicStrengthByCountry).length > 0) {
            dynamicStrengthByCountry = {};
            updateLabels(false);
        }
        return;
    }

    const nextStrengths = {};
    const israelWarPcts = [];

    await Promise.all(warCountries.map(async (country) => {
        try {
            const response = await fetch('/api/resolve-battle', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    attackerId: 'israel',
                    defenderId: country.id,
                    startedBy: 'israel'
                }),
                ...withCredentials
            });
            if (goToLoginIfUnauthorized(response)) return;
            const payload = await response.json();
            if (!response.ok || !payload.success || !payload.result) return;

            const attackerScore = Number(payload.result.attacker.score) || 0;
            const defenderScore = Number(payload.result.defender.score) || 0;
            const total = attackerScore + defenderScore;
            const attackerPct = total > 0 ? Number(((attackerScore / total) * 100).toFixed(1)) : 50;
            const defenderPct = total > 0 ? Number(((defenderScore / total) * 100).toFixed(1)) : 50;

            israelWarPcts.push(attackerPct);
            nextStrengths[country.id] = defenderPct;
        } catch (err) {
            // Keep fallback status-based strength for this country on transient failures.
        }
    }));

    if (israelWarPcts.length > 0) {
        const avg = israelWarPcts.reduce((sum, val) => sum + val, 0) / israelWarPcts.length;
        nextStrengths.israel = Number(avg.toFixed(1));
    }

    if (JSON.stringify(nextStrengths) !== JSON.stringify(dynamicStrengthByCountry)) {
        dynamicStrengthByCountry = nextStrengths;
        updateLabels(false);
    }
}

function clearWarArrows() {
    warArrowLayers.forEach((layer) => {
        try {
            map.removeLayer(layer);
        } catch (_) {
            // Layer may already be gone.
        }
    });
    warArrowLayers = [];
}

/**
 * Ballistic centerline in layer pixels.
 * Lateral offset is always measured in the fixed Israel→opponent frame so
 * blue/red volleys can sit on opposite sides of the same corridor.
 */
function sampleBallisticCenterline(fromCoords, toCoords, sideOffsetPx, peakHeightPx, endInsetPx, samples, sideAxisFrom, sideAxisTo) {
    const p1 = map.latLngToLayerPoint(fromCoords);
    const p2 = map.latLngToLayerPoint(toCoords);
    const axisFrom = map.latLngToLayerPoint(sideAxisFrom || fromCoords);
    const axisTo = map.latLngToLayerPoint(sideAxisTo || toCoords);

    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const ux = dx / len;
    const uy = dy / len;

    const adx = axisTo.x - axisFrom.x;
    const ady = axisTo.y - axisFrom.y;
    const aLen = Math.sqrt(adx * adx + ady * ady) || 1;
    // Fixed left-hand perpendicular of Israel→opponent
    const px = -ady / aLen;
    const py = adx / aLen;

    const inset = Math.min(endInsetPx, len * 0.28);
    const usable = Math.max(len - inset * 2, 10);

    const points = [];
    for (let i = 0; i <= samples; i++) {
        const t = i / samples;
        const along = inset + usable * t;
        const lift = Math.sin(Math.PI * t) * peakHeightPx;
        points.push(L.point(
            p1.x + ux * along + px * sideOffsetPx,
            p1.y + uy * along + py * sideOffsetPx - lift
        ));
    }
    return points;
}

/**
 * Arrow body size in screen pixels. Stays compact at the default view (and when
 * zoomed out); only enlarges once the user zooms in past initialZoom.
 */
function getWarArrowPixelScale() {
    const delta = map.getZoom() - initialZoom;
    if (delta <= 0) {
        return Math.max(0.65, Math.pow(1.2, delta));
    }
    return Math.min(2.2, Math.pow(1.32, delta));
}

/**
 * Filled curved arrow silhouette (like the reference icon):
 * thick arc shaft, tapered tail, solid triangular head.
 */
function buildFilledCurvedArrowLatLngs(centerline, shaftHalfWidth, headLength, headHalfWidth) {
    if (centerline.length < 4) return [];

    const left = [];
    const right = [];
    const headStartIndex = Math.max(1, centerline.length - 4);

    for (let i = 0; i < centerline.length; i++) {
        const prev = centerline[Math.max(0, i - 1)];
        const next = centerline[Math.min(centerline.length - 1, i + 1)];
        const tx = next.x - prev.x;
        const ty = next.y - prev.y;
        const tLen = Math.sqrt(tx * tx + ty * ty) || 1;
        const nx = -ty / tLen;
        const ny = tx / tLen;

        const t = i / (centerline.length - 1);
        let halfW = shaftHalfWidth;
        if (t < 0.12) {
            halfW = shaftHalfWidth * (t / 0.12);
        } else if (i >= headStartIndex) {
            halfW = shaftHalfWidth * 0.92;
        }

        const p = centerline[i];
        left.push(L.point(p.x + nx * halfW, p.y + ny * halfW));
        right.push(L.point(p.x - nx * halfW, p.y - ny * halfW));
    }

    const tip = centerline[centerline.length - 1];
    const before = centerline[Math.max(0, centerline.length - 3)];
    const fdx = tip.x - before.x;
    const fdy = tip.y - before.y;
    const fLen = Math.sqrt(fdx * fdx + fdy * fdy) || 1;
    const fx = fdx / fLen;
    const fy = fdy / fLen;
    const nx = -fy;
    const ny = fx;

    const neck = L.point(tip.x - fx * headLength, tip.y - fy * headLength);
    const headLeft = L.point(neck.x + nx * headHalfWidth, neck.y + ny * headHalfWidth);
    const headRight = L.point(neck.x - nx * headHalfWidth, neck.y - ny * headHalfWidth);
    const headTip = L.point(tip.x + fx * (headLength * 0.15), tip.y + fy * (headLength * 0.15));

    const outline = [
        ...left.slice(0, headStartIndex),
        headLeft,
        headTip,
        headRight,
        ...right.slice(0, headStartIndex).reverse()
    ];

    return outline.map((pt) => map.layerPointToLatLng(pt));
}

function addFilledCurvedWarArrow(fromCoords, toCoords, {
    sideOffsetPx,
    peakHeightPx,
    color,
    shadowColor,
    sideAxisFrom,
    sideAxisTo
}) {
    const s = getWarArrowPixelScale();
    const endInsetPx = Math.round(18 * Math.min(1.15, 0.85 + s * 0.3));
    const samples = 28;

    const centerline = sampleBallisticCenterline(
        fromCoords,
        toCoords,
        sideOffsetPx,
        peakHeightPx,
        endInsetPx,
        samples,
        sideAxisFrom,
        sideAxisTo
    );
    const shaftHalfWidth = 2.6 * s;
    const headLength = 9 * s;
    const headHalfWidth = 5.5 * s;
    const strokeWeight = Math.max(0.8, 1.1 * s);

    const shape = buildFilledCurvedArrowLatLngs(centerline, shaftHalfWidth, headLength, headHalfWidth);
    if (shape.length < 6) return;

    const shadowCenter = sampleBallisticCenterline(
        fromCoords,
        toCoords,
        sideOffsetPx + 1.2 * s,
        Math.max(4 * s, peakHeightPx - 6 * s),
        endInsetPx,
        samples,
        sideAxisFrom,
        sideAxisTo
    );
    const shadowShape = buildFilledCurvedArrowLatLngs(
        shadowCenter,
        shaftHalfWidth + 0.6 * s,
        headLength,
        headHalfWidth + 0.6 * s
    );
    if (shadowShape.length >= 6) {
        const shadow = L.polygon(shadowShape, {
            color: shadowColor,
            fillColor: shadowColor,
            weight: 0,
            fillOpacity: 0.28,
            interactive: false,
            pane: 'warArrowPane'
        }).addTo(map);
        warArrowLayers.push(shadow);
    }

    const arrow = L.polygon(shape, {
        color: '#ffffff',
        fillColor: color,
        weight: strokeWeight,
        opacity: 1,
        fillOpacity: 1,
        lineJoin: 'round',
        interactive: false,
        className: 'war-curved-arrow',
        pane: 'warArrowPane'
    }).addTo(map);

    const highlightPts = centerline
        .slice(0, Math.max(2, centerline.length - 3))
        .map((p, i, arr) => {
            const prev = arr[Math.max(0, i - 1)];
            const next = arr[Math.min(arr.length - 1, i + 1)];
            const tx = next.x - prev.x;
            const ty = next.y - prev.y;
            const tLen = Math.sqrt(tx * tx + ty * ty) || 1;
            const nx = -ty / tLen;
            const ny = tx / tLen;
            return map.layerPointToLatLng(L.point(
                p.x + nx * (shaftHalfWidth * 0.35),
                p.y + ny * (shaftHalfWidth * 0.35) - 0.5 * s
            ));
        });

    const highlight = L.polyline(highlightPts, {
        color: '#ffffff',
        weight: Math.max(0.6, 0.85 * s),
        opacity: 0.4,
        lineCap: 'round',
        interactive: false,
        pane: 'warArrowPane'
    }).addTo(map);

    warArrowLayers.push(arrow, highlight);
}

/**
 * Three arrows on one side of the Israel↔opponent corridor.
 * sideSign +1 = blue (Israel attacks), -1 = red (opponent attacks).
 */
function addDirectedWarArrowVolley(fromCoords, toCoords, {
    color,
    shadowColor,
    sideSign,
    sideAxisFrom,
    sideAxisTo
}) {
    const s = getWarArrowPixelScale();
    const axisFrom = map.latLngToLayerPoint(sideAxisFrom);
    const axisTo = map.latLngToLayerPoint(sideAxisTo);
    const dist = Math.sqrt((axisTo.x - axisFrom.x) ** 2 + (axisTo.y - axisFrom.y) ** 2) || 1;
    const heightScale = Math.min(1.35, Math.max(0.55, dist / 150));
    // Keep a clear gap between blue and red banks, even on short links (e.g. Gaza)
    const laneGap = Math.max(8 * s, Math.min(14 * s, dist * 0.07));
    const bankCenter = Math.max(16 * s, Math.min(28 * s, dist * 0.12));

    const lanes = [
        { side: sideSign * (bankCenter - laneGap), peak: 22 * s * heightScale },
        { side: sideSign * bankCenter, peak: 34 * s * heightScale },
        { side: sideSign * (bankCenter + laneGap), peak: 22 * s * heightScale }
    ];

    lanes.forEach((lane) => {
        addFilledCurvedWarArrow(fromCoords, toCoords, {
            sideOffsetPx: lane.side,
            peakHeightPx: lane.peak,
            color,
            shadowColor,
            sideAxisFrom,
            sideAxisTo
        });
    });
}

function ensureWarArrowPane() {
    if (!map.getPane('warArrowPane')) {
        map.createPane('warArrowPane');
        map.getPane('warArrowPane').style.zIndex = 450; // above overlay, below tooltips/markers
        map.getPane('warArrowPane').style.pointerEvents = 'none';
    }
}

function updateWarArrows() {
    clearWarArrows();
    ensureWarArrowPane();
    updateCountryBorderStyles();

    const israel = countries.find((c) => c.id === 'israel');
    if (!israel || !gameState.diplomacy) return;

    countries.forEach((country) => {
        if (country.id === 'israel') return;
        if ((gameState.diplomacy[country.id] || 'neutral') !== 'war') return;

        const axis = { sideAxisFrom: israel.coords, sideAxisTo: country.coords };

        // Red first (opponent → Israel) on the negative side of the corridor
        addDirectedWarArrowVolley(country.coords, israel.coords, {
            color: '#dc2626',
            shadowColor: '#000000',
            sideSign: -1,
            ...axis
        });

        // Blue on top / beside (Israel → opponent) on the positive side
        addDirectedWarArrowVolley(israel.coords, country.coords, {
            color: '#1d4ed8',
            shadowColor: '#000000',
            sideSign: +1,
            ...axis
        });
    });
}

function updateLabels(shouldRefreshStrengths = true) {
    // Remove existing markers
    markers.forEach(marker => map.removeLayer(marker));
    markers = [];
    clearWarArrows();

    updateNewspaper();
    renderCountryList();

    const isRTL = currentLanguage === 'he' || currentLanguage === 'ar';
    const labels = translations[currentLanguage];

    updateCountryBorderStyles();

    countries.forEach(country => {
        const isIsrael = country.id === 'israel';
        const diplomacyStatus = gameState.diplomacy[country.id] || 'neutral';
        const defeated = diplomacyStatus === 'conquered';

        let displayStatus = '';
        if (diplomacyStatus === 'peace' && !isIsrael && !defeated) {
            displayStatus = '<span class="peace-icon">🤝</span>';
        } else if (diplomacyStatus === 'war' && !isIsrael && !defeated) {
            displayStatus = '<span class="hostile-icon" style="font-size: 16px;">⚔️</span>';
        } else if (diplomacyStatus === 'hostile' && !isIsrael && !defeated) {
            displayStatus = '<span class="hostile-icon">🔥</span>';
        } else if (diplomacyStatus === 'neutral' && !isIsrael && !defeated) {
            displayStatus = '<span class="neutral-icon">❌</span>';
        }

        const strength = defeated ? 0 : getCountryStrength(country.id, diplomacyStatus);
        let color = '#f44336'; // red
        if (strength > 80) color = '#4CAF50'; // green
        else if (strength > 30) color = '#FFEB3B'; // yellow

        const flagHtml = defeated ? getWhiteFlagHtml('lg') : getCountryFlagHtml(country.id, 'sm');
        const htmlContent = defeated ? `
            <div class="country-marker-container defeated">
                ${flagHtml}
                <div class="country-name-with-status">
                    <span>${country.name[currentLanguage]}</span>
                </div>
            </div>
        ` : `
            <div class="country-marker-container">
                <div class="country-strength-wrapper">
                    <div class="country-strength-bar">
                        <div class="country-strength-fill" style="width: ${strength}%; background-color: ${color};"></div>
                    </div>
                    <span class="country-strength-text">${strength}%</span>
                </div>
                <div class="country-name-with-status">
                    ${flagHtml}<span>${country.name[currentLanguage]}</span> ${displayStatus}
                </div>
            </div>
        `;

        const marker = L.marker(country.coords, {
            icon: L.divIcon({
                className: 'country-label',
                html: htmlContent,
                iconSize: [140, 44],
                iconAnchor: [70, 22]
            })
        }).addTo(map);

        // Add tooltip with stats
        const tooltipContent = `
            <div class="${isRTL ? 'rtl' : ''}" style="text-align: ${isRTL ? 'right' : 'left'};">
                <strong>${getCountryFlagHtml(country.id, 'sm')} ${country.name[currentLanguage]}</strong><br>
                ${labels.pop}: <strong>${country.stats.pop[currentLanguage]}</strong><br>
                ${labels.army_reg}: <strong>${country.stats.army_regular[currentLanguage]}</strong><br>
                ${labels.army_res}: <strong>${country.stats.army_reserves[currentLanguage]}</strong><br>
                ${labels.tanks}: <strong>${country.stats.tanks[currentLanguage]}</strong><br>
                ${labels.aircraft}: <strong>${country.stats.aircraft[currentLanguage]}</strong><br>
                ${labels.navy}: <strong>${country.stats.navy[currentLanguage]}</strong><br>
                ${labels.subs}: <strong>${country.stats.submarines[currentLanguage]}</strong>
            </div>
        `;

        marker.bindTooltip(tooltipContent, {
            permanent: false,
            direction: 'top',
            className: 'stats-tooltip',
            opacity: 1
        });

        markers.push(marker);

        marker.on('click', (event) => {
            const target = event?.originalEvent?.target;
            const hitName = target && target.closest?.('.country-name-with-status');
            if (!hitName) return;
            if (event.originalEvent) {
                L.DomEvent.stopPropagation(event.originalEvent);
            }
            focusCountryOnMap(country);
        });
    });

    updateWarArrows();

    if (shouldRefreshStrengths) {
        refreshWarStrengths();
    }

    const diplomacyPanelEl = document.getElementById('israel-diplomacy-panel');
    if (diplomacyPanelEl && diplomacyPanelEl.classList.contains('visible')) {
        renderIsraelDiplomacyPanel();
    }
}

function updateNewspaper() {
    const content = newspaperTranslations[currentLanguage];
    const isRTL = currentLanguage === 'he' || currentLanguage === 'ar';

    const newspaperContent = document.querySelector('.newspaper-content');
    if (newspaperContent) {
        newspaperContent.style.direction = isRTL ? 'rtl' : 'ltr';
        newspaperContent.style.fontFamily = currentLanguage === 'en' ? "'Times New Roman', Times, serif" : "'Arial', sans-serif"; // Simple fallback for Hebrew/Arabic
    }

    document.querySelector('.newspaper-header').textContent = content.header;
    document.querySelector('.newspaper-date').textContent = content.date;
    document.querySelector('.newspaper-headline').textContent = content.headline;
    document.querySelector('.newspaper-subhead').textContent = content.subhead;
    document.querySelector('.newspaper-body').innerHTML = content.body;
}

// Initialize labels
updateLabels();

// Language Selector Event Listener
document.getElementById('language-selector').addEventListener('change', (e) => {
    currentLanguage = e.target.value;
    updateLabels();
    if (warZonePanel && warZonePanel.classList.contains('visible') && warZoneCountry) {
        const copy = warZoneCopy();
        if (warZoneTitle) warZoneTitle.textContent = copy.title;
        if (warZoneSubtitle) {
            warZoneSubtitle.textContent = `${copy.israel} ${copy.vs} ${warZoneCountry.name[currentLanguage]}`;
        }
        if (warZoneRollAll) warZoneRollAll.textContent = copy.rollAll;
        const isRTL = currentLanguage === 'he' || currentLanguage === 'ar';
        warZonePanel.style.direction = isRTL ? 'rtl' : 'ltr';
        updateWarZoneResultBanner();
        renderWarZoneDice();
    }
});

// Newspaper Overlay Logic
document.getElementById('close-newspaper').addEventListener('click', function () {
    document.getElementById('newspaper-overlay').style.display = 'none';
});

// --- Country List Panel & Action Modal Logic ---
function renderCountryList() {
    const listEl = document.getElementById('country-list');
    const panelTitle = document.getElementById('panel-title');
    const turnDisplay = document.getElementById('turn-display');
    const endTurnBtn = document.getElementById('end-turn-btn');
    const restartGameBtn = document.getElementById('restart-game-btn');
    listEl.innerHTML = '';
    // End turn is only allowed after the player performs an action this turn.
    endTurnBtn.disabled = !gameState.warDeclaredThisTurn;
    
    if (currentLanguage === 'he') {
        panelTitle.textContent = 'מדינות';
        turnDisplay.textContent = `תור ${gameState.turn}`;
        endTurnBtn.textContent = 'סיים תור';
        restartGameBtn.textContent = 'אפס משחק';
    } else if (currentLanguage === 'ar') {
        panelTitle.textContent = 'بلدان';
        turnDisplay.textContent = `الدور ${gameState.turn}`;
        endTurnBtn.textContent = 'إنهاء الدور';
        restartGameBtn.textContent = 'إعادة تعيين';
    } else {
        panelTitle.textContent = 'Countries';
        turnDisplay.textContent = `Turn ${gameState.turn}`;
        endTurnBtn.textContent = 'End Turn';
        restartGameBtn.textContent = 'Restart Game';
    }
    updateSoundToggleButton();

    const sortedCountries = [
        countries.find(c => c.id === 'israel'),
        ...countries.filter(c => c.id !== 'israel')
    ];
    
    sortedCountries.forEach(country => {
        const isIsrael = country.id === 'israel';
        const li = document.createElement('li');
        li.className = 'country-list-item';
        
        let displayStatus = '';
        const diplomacyStatus = gameState.diplomacy[country.id] || 'neutral';
        const defeated = diplomacyStatus === 'conquered';
        if (defeated) {
            displayStatus = '';
        } else if (isIsrael) {
            displayStatus = '⭐';
        } else if (diplomacyStatus === 'peace') {
            displayStatus = '🤝';
        } else if (diplomacyStatus === 'war') {
            displayStatus = '⚔️';
        } else if (diplomacyStatus === 'hostile') {
            displayStatus = '🔥';
        } else {
            displayStatus = '❌';
        }

        const listFlag = defeated ? getWhiteFlagHtml('sm') : getCountryFlagHtml(country.id, 'sm');
        li.innerHTML = `<span class="country-list-name">${listFlag}<span>${country.name[currentLanguage]}</span></span> <span style="font-size: 14px; filter: drop-shadow(1px 1px 2px rgba(0,0,0,0.8));">${displayStatus}</span>`;
        
        li.addEventListener('mouseenter', () => {
            openContextMenu(country, li);
        });
        
        li.addEventListener('mouseleave', () => {
            scheduleCloseContextMenu();
        });

        li.addEventListener('click', (event) => {
            event.stopPropagation();
            focusCountryOnMap(country);
            openContextMenu(country, li);
        });
        
        listEl.appendChild(li);
    });
}

let closeMenuTimeout;
const contextMenu = document.getElementById('country-context-menu');
const battlePowerPanel = document.getElementById('battle-power-panel');
const israelDiplomacyPanel = document.getElementById('israel-diplomacy-panel');
const israelDiplomacyList = document.getElementById('israel-diplomacy-list');
const israelDiplomacyTitle = document.getElementById('israel-diplomacy-title');
const israelDiplomacySubtitle = document.getElementById('israel-diplomacy-subtitle');
const israelDiplomacyClose = document.getElementById('israel-diplomacy-close');
let selectedWarTactic = 'attach_all_power';

function isMobileViewport() {
    return window.matchMedia('(max-width: 900px)').matches;
}

function focusCountryOnMap(country) {
    if (!country?.coords) return;
    if (country.id !== 'israel') {
        closeIsraelDiplomacyPanel();
    }
    const smallAreas = new Set(['gaza_strip', 'bahrain', 'qatar', 'kuwait', 'lebanon', 'israel']);
    const zoom = smallAreas.has(country.id) ? 8 : 7;
    map.flyTo(country.coords, zoom, {
        duration: 1.2,
        easeLinearity: 0.25
    });
}

function getDiplomacyStatusMeta(diplomacyStatus) {
    if (diplomacyStatus === 'peace') {
        return {
            text: currentLanguage === 'he' ? 'שלום' : (currentLanguage === 'ar' ? 'سلام' : 'Peace'),
            className: 'status-peace',
            icon: '🤝'
        };
    }
    if (diplomacyStatus === 'war') {
        return {
            text: currentLanguage === 'he' ? 'במלחמה' : (currentLanguage === 'ar' ? 'في حرب' : 'At War'),
            className: 'status-war',
            icon: '⚔️'
        };
    }
    if (diplomacyStatus === 'hostile') {
        return {
            text: currentLanguage === 'he' ? 'מצב מלחמה' : (currentLanguage === 'ar' ? 'حالة حرب' : 'War Condition'),
            className: 'status-war',
            icon: '🔥'
        };
    }
    if (diplomacyStatus === 'conquered') {
        return {
            text: currentLanguage === 'he' ? 'נכבש' : (currentLanguage === 'ar' ? 'محتل' : 'Conquered'),
            className: 'status-moderate',
            icon: '🏳️'
        };
    }
    return {
        text: currentLanguage === 'he' ? 'מתון' : (currentLanguage === 'ar' ? 'معتدل' : 'Moderate'),
        className: 'status-moderate',
        icon: '❌'
    };
}

function localizeDiplomacyPanelCopy() {
    if (!israelDiplomacyTitle || !israelDiplomacySubtitle) return;
    if (currentLanguage === 'he') {
        israelDiplomacyTitle.textContent = 'דיפלומטיה — ישראל';
        israelDiplomacySubtitle.textContent = 'בחרו מדינה, ואז הכרזת מלחמה או הצעת שלום.';
    } else if (currentLanguage === 'ar') {
        israelDiplomacyTitle.textContent = 'الدبلوماسية — إسرائيل';
        israelDiplomacySubtitle.textContent = 'اختر دولة ثم أعلن الحرب أو اعرض السلام.';
    } else {
        israelDiplomacyTitle.textContent = 'Israel Diplomacy';
        israelDiplomacySubtitle.textContent = 'Choose a country, then declare war or offer peace.';
    }
}

function renderIsraelDiplomacyPanel() {
    if (!israelDiplomacyList) return;
    localizeDiplomacyPanelCopy();
    israelDiplomacyList.innerHTML = '';

    const actionPlaceholder = currentLanguage === 'he'
        ? 'בחר פעולה'
        : (currentLanguage === 'ar' ? 'اختر إجراءً' : 'Choose action');
    const declareLabel = currentLanguage === 'he'
        ? 'הכרז מלחמה'
        : (currentLanguage === 'ar' ? 'إعلان الحرب' : 'Declare War');
    const peaceLabel = currentLanguage === 'he'
        ? 'הצע שלום'
        : (currentLanguage === 'ar' ? 'عرض السلام' : 'Offer Peace');

    countries
        .filter(c => c.id !== 'israel')
        .forEach(country => {
            const diplomacyStatus = gameState.diplomacy[country.id] || 'neutral';
            const meta = getDiplomacyStatusMeta(diplomacyStatus);
            const isAtWar = diplomacyStatus === 'war';
            const isAtPeace = diplomacyStatus === 'peace';
            const canDeclare = !isAtWar && !gameState.warDeclaredThisTurn && diplomacyStatus !== 'conquered';
            const canOfferPeace = !isAtPeace && !gameState.warDeclaredThisTurn && diplomacyStatus !== 'conquered';
            const canWarZone = isAtWar && canAccessWarZone(country);

            const warZoneLabel = currentLanguage === 'he'
                ? 'אזור מלחמה'
                : (currentLanguage === 'ar' ? 'منطقة حرب' : 'War Zone');

            const li = document.createElement('li');
            li.className = 'israel-diplomacy-row';
            li.innerHTML = `
                <span class="israel-diplomacy-name">${getCountryFlagHtml(country.id, 'md')}<span>${meta.icon} ${country.name[currentLanguage]}</span></span>
                <span class="israel-diplomacy-status ${meta.className}">${meta.text}</span>
                ${isAtWar ? `<button type="button" class="israel-diplomacy-war-zone" data-country-id="${country.id}" ${canWarZone ? '' : 'disabled'}>${warZoneLabel}</button>` : '<span></span>'}
                <select class="israel-diplomacy-action" data-country-id="${country.id}" ${(!canDeclare && !canOfferPeace) ? 'disabled' : ''}>
                    <option value="">${actionPlaceholder}</option>
                    <option value="declare-war" ${canDeclare ? '' : 'disabled'}>${declareLabel}</option>
                    <option value="offer-peace" ${canOfferPeace ? '' : 'disabled'}>${peaceLabel}</option>
                </select>
            `;

            const select = li.querySelector('select');
            select.addEventListener('change', () => {
                const action = select.value;
                select.value = '';
                if (action === 'declare-war') {
                    closeIsraelDiplomacyPanel();
                    declareWar(country);
                } else if (action === 'offer-peace') {
                    closeIsraelDiplomacyPanel();
                    offerPeace(country);
                }
            });

            const warZoneBtn = li.querySelector('.israel-diplomacy-war-zone');
            if (warZoneBtn) {
                warZoneBtn.addEventListener('click', (event) => {
                    event.stopPropagation();
                    if (!canAccessWarZone(country)) return;
                    openWarZonePanel(country);
                });
            }

            israelDiplomacyList.appendChild(li);
        });
}

function openIsraelDiplomacyPanel() {
    if (!israelDiplomacyPanel) return;
    closeContextMenuImmediately();
    hideBattlePowerPanel();
    renderIsraelDiplomacyPanel();
    israelDiplomacyPanel.style.display = 'flex';
    israelDiplomacyPanel.setAttribute('aria-hidden', 'false');
    setTimeout(() => israelDiplomacyPanel.classList.add('visible'), 10);
}

const warZonePanel = document.getElementById('war-zone-panel');
const warZoneTitle = document.getElementById('war-zone-title');
const warZoneSubtitle = document.getElementById('war-zone-subtitle');
const warZoneRollsEl = document.getElementById('war-zone-rolls');
const warZoneResultEl = document.getElementById('war-zone-result');
const warZoneStrikeToastEl = document.getElementById('war-zone-strike-toast');
const warZoneDiceEl = document.getElementById('war-zone-dice');
const warZoneClose = document.getElementById('war-zone-close');
const warZoneRollAll = document.getElementById('war-zone-roll-all');
let warZoneCountry = null;
let warZoneDice = [];
let warZoneAttackerOptionId = null;
let warZoneDefenderOptionId = null;
let warZoneForceRerollDone = { attacker: false, defender: false };
let warZoneRoundResolved = false;
let warZoneWinner = null; // 'attacker' | 'defender' | 'draw' | null
let warZoneForces = {
    attacker: { total: 0, remaining: 0 },
    defender: { total: 0, remaining: 0 }
};

const WAR_ZONE_SOLDIERS_PER_BLOCK = 10000;
const WAR_ZONE_TANKS_PER_BLOCK = 100;

function parseStatNumber(stat) {
    const raw = typeof stat === 'object' && stat !== null
        ? (stat.en || stat.he || stat.ar || Object.values(stat)[0])
        : stat;
    if (raw == null || raw === '') return 0;
    const s = String(raw).trim().toLowerCase().replace(/,/g, '');
    if (s.endsWith('m')) return Math.round(parseFloat(s) * 1e6) || 0;
    if (s.endsWith('k')) return Math.round(parseFloat(s) * 1e3) || 0;
    return Math.round(parseFloat(s)) || 0;
}

function countryForceBlocks(country) {
    if (!country?.stats) return 0;
    const soldiers = parseStatNumber(country.stats.army_regular)
        + parseStatNumber(country.stats.army_reserves);
    const tanks = parseStatNumber(country.stats.tanks);
    return Math.floor(soldiers / WAR_ZONE_SOLDIERS_PER_BLOCK)
        + Math.floor(tanks / WAR_ZONE_TANKS_PER_BLOCK);
}

function initWarZoneForces(opponent) {
    ensureTurnActionFields();
    const israel = countries.find((c) => c.id === 'israel');
    const attackerTotal = countryForceBlocks(israel);
    const defenderTotal = countryForceBlocks(opponent);
    const storedAtk = gameState.forceBlocks.israel;
    const storedDef = gameState.forceBlocks[opponent.id];
    const attackerRemaining = storedAtk == null
        ? attackerTotal
        : Math.max(0, Math.min(attackerTotal, Number(storedAtk) || 0));
    const defenderRemaining = storedDef == null
        ? defenderTotal
        : Math.max(0, Math.min(defenderTotal, Number(storedDef) || 0));

    gameState.forceBlocks.israel = attackerRemaining;
    gameState.forceBlocks[opponent.id] = defenderRemaining;

    warZoneForces = {
        attacker: { total: attackerTotal, remaining: attackerRemaining },
        defender: { total: defenderTotal, remaining: defenderRemaining }
    };

    if (attackerRemaining <= 0 && defenderRemaining <= 0) warZoneWinner = 'draw';
    else if (defenderRemaining <= 0) warZoneWinner = 'attacker';
    else if (attackerRemaining <= 0) warZoneWinner = 'defender';
    else warZoneWinner = null;
}

function persistWarZoneForces() {
    ensureTurnActionFields();
    if (!warZoneForces) return;
    gameState.forceBlocks.israel = warZoneForces.attacker.remaining;
    if (warZoneCountry) {
        gameState.forceBlocks[warZoneCountry.id] = warZoneForces.defender.remaining;
    }
}

function consumeWarZoneRoll() {
    ensureTurnActionFields();
    const used = getWarZoneRollsUsed() + 1;
    warZoneCombatRollsUsedThisTurn = used;
    gameState.warZoneRollsThisTurn = used;
    gameState.warDeclaredThisTurn = true;
    gameState.warZoneCountryThisTurn = warZoneCountry?.id || gameState.warZoneCountryThisTurn;
    persistWarZoneForces();
    saveState();
    renderCountryList();
    if (israelDiplomacyPanel?.classList.contains('visible')) {
        renderIsraelDiplomacyPanel();
    }
    updateWarZoneRollEnabled();
}

/** Spend one of this turn's 3 combat rolls up front, then run combat. */
function beginWarZoneCombatRoll() {
    if (!canRollWarZoneDice()) return false;
    warZoneIsResolving = true;
    consumeWarZoneRoll();
    return true;
}

function endWarZoneCombatRoll() {
    warZoneIsResolving = false;
    updateWarZoneRollEnabled();
}

function warZoneBattleOver() {
    return warZoneWinner != null;
}

function markCountryDefeated(countryId) {
    if (!countryId) return;
    if (!gameState.diplomacy) gameState.diplomacy = {};
    gameState.diplomacy[countryId] = 'conquered';
    ensureTurnActionFields();
    gameState.forceBlocks[countryId] = 0;
}

function finishWarZoneBattle(winner) {
    if (warZoneBattleOver()) return;
    warZoneWinner = winner;
    if (winner === 'attacker' || winner === 'draw') {
        markCountryDefeated(warZoneCountry?.id);
    }
    if (winner === 'defender' || winner === 'draw') {
        markCountryDefeated('israel');
    }
    saveState();
    updateCountryBorderStyles();
    updateLabels();
    updateWarZoneResultBanner();
    updateWarZoneRollEnabled();
}

function checkWarZoneBattleEnd() {
    const atkLeft = warZoneForces.attacker?.remaining ?? 0;
    const defLeft = warZoneForces.defender?.remaining ?? 0;
    if (atkLeft > 0 && defLeft > 0) return false;
    if (atkLeft <= 0 && defLeft <= 0) finishWarZoneBattle('draw');
    else if (defLeft <= 0) finishWarZoneBattle('attacker');
    else finishWarZoneBattle('defender');
    return true;
}

function getWarZoneWinnerMessage() {
    const copy = warZoneCopy();
    const opponentName = warZoneCountry ? warZoneCountry.name[currentLanguage] : '';
    if (warZoneWinner === 'attacker') {
        return copy.israelWins.replace('{name}', opponentName);
    }
    if (warZoneWinner === 'defender') {
        return copy.opponentWins.replace('{name}', opponentName);
    }
    if (warZoneWinner === 'draw') {
        return copy.draw;
    }
    return '';
}

function updateWarZoneResultBanner() {
    if (!warZoneResultEl) return;
    if (!warZoneBattleOver()) {
        warZoneResultEl.style.display = 'none';
        warZoneResultEl.textContent = '';
        warZoneResultEl.className = '';
        return;
    }
    const copy = warZoneCopy();
    warZoneResultEl.className = `war-zone-result ${warZoneWinner || ''}`;
    warZoneResultEl.innerHTML = `
        <div class="war-zone-result-over">${copy.battleOver}</div>
        <div class="war-zone-result-winner">${getWarZoneWinnerMessage()}</div>
    `;
    warZoneResultEl.style.display = 'block';
}

function applyForceLosses(role, amount) {
    const force = warZoneForces[role];
    if (!force || amount <= 0) return 0;
    const applied = Math.min(force.remaining, amount);
    force.remaining -= applied;
    return applied;
}

const WAR_ZONE_OFFENSE = [
    {
        id: 'precision_strike',
        kind: 'offensive',
        dice: [10, 6],
        name: { en: 'Precision Strike', he: 'תקיפה מדויקת', ar: 'ضربة دقيقة' },
        effect: {
            en: 'High Ceiling (1d10 + 1d6)',
            he: 'תקרה גבוהה (1d10 + 1d6)',
            ar: 'سقف عالٍ (1d10 + 1d6)'
        }
    },
    {
        id: 'ground_blitz',
        kind: 'offensive',
        dice: [6, 6],
        flags: { boostLowest: 2 },
        name: { en: 'Ground Blitz', he: 'בליץ קרקעי', ar: 'اجتياح بري' },
        effect: {
            en: 'Boost weak (2d6, +2 to your lowest die)',
            he: 'חיזוק החלש (2d6, +2 לקובייה הנמוכה שלך)',
            ar: 'تعزيز الضعيف (2d6، +2 لأدنى نرد)'
        }
    },
    {
        id: 'decapitation',
        kind: 'offensive',
        dice: [6, 6],
        flags: { forceRerollHighest: true },
        name: { en: 'Decapitation', he: 'עריפת ראש', ar: 'قطع الرأس' },
        effect: {
            en: 'Force Reroll (Opponent rerolls highest die)',
            he: 'הטלה מחדש (היריב מטיל מחדש את הקובייה הגבוהה)',
            ar: 'إعادة رمي (الخصم يعيد رمي أعلى نرد)'
        }
    },
    {
        id: 'surgical_probe',
        kind: 'offensive',
        dice: [6, 6],
        flags: { cancelFirstLoss: true },
        name: { en: 'Surgical Probe', he: 'בדיקה כירורגית', ar: 'استطلاع جراحي' },
        effect: {
            en: 'Safety Net (Cancel your 1st loss match)',
            he: 'רשת ביטחון (ביטול ההפסד הראשון)',
            ar: 'شبكة أمان (إلغاء أول خسارة)'
        }
    },
    {
        id: 'heavy_barrage',
        kind: 'offensive',
        dice: [6, 6],
        flags: { stripDefenderTies: true },
        name: { en: 'Heavy Barrage', he: 'מטח כבד', ar: 'قصف كثيف' },
        effect: {
            en: 'Neutralizer (Strip Defender Wins Ties advantage)',
            he: 'נטרול (ביטול יתרון המגן בתיקו)',
            ar: 'تحييد (إلغاء ميزة المدافع عند التعادل)'
        }
    }
];

const WAR_ZONE_DEFENSE = [
    {
        id: 'iron_dome',
        kind: 'defensive',
        dice: [8, 8],
        name: { en: 'Iron Dome Shield', he: 'מגן כיפת ברזל', ar: 'درع القبة الحديدية' },
        effect: {
            en: 'Tier Upgrade (Both dice become 2d8)',
            he: 'שדרוג דרגה (שתי הקוביות הופכות ל-2d8)',
            ar: 'ترقية المستوى (النردان يصبحان 2d8)'
        }
    },
    {
        id: 'fortified_line',
        kind: 'defensive',
        dice: [6, 6],
        flags: { enemyHighestMinus: 2 },
        name: { en: 'Fortified Line', he: 'קו מבוצר', ar: 'خط محصن' },
        effect: {
            en: 'Flat Armor (-2 to enemy\'s highest die)',
            he: 'שריון קבוע (-2 לקובייה הגבוהה של האויב)',
            ar: 'درع ثابت (−2 لأعلى نرد للعدو)'
        }
    },
    {
        id: 'tactical_retreat',
        kind: 'defensive',
        dice: [6, 6],
        flags: { damageCap: 1 },
        name: { en: 'Tactical Retreat', he: 'נסיגה טקטית', ar: 'انسحاب تكتيكي' },
        effect: {
            en: 'Damage Cap (Cap total loss to max 1 unit)',
            he: 'תקרת נזק (מקסימום יחידה אחת אבודה)',
            ar: 'سقف ضرر (الحد الأقصى خسارة وحدة واحدة)'
        }
    },
    {
        id: 'ambush_trap',
        kind: 'defensive',
        dice: [6, 6],
        flags: { extraHitOnWin: 1 },
        name: { en: 'Ambush Trap', he: 'מארב', ar: 'كمين' },
        effect: {
            en: 'Counter-Damage (Deals 1 extra hit if you win)',
            he: 'נזק נגדי (פגיעה נוספת אם ניצחת)',
            ar: 'ضرر مضاد (ضربة إضافية إذا فزت)'
        }
    },
    {
        id: 'reservist_callup',
        kind: 'defensive',
        dice: [6, 6],
        flags: { boostLowest: 1 },
        name: { en: 'Reservist Call-Up', he: 'גיוס מילואים', ar: 'استدعاء الاحتياط' },
        effect: {
            en: 'Tie-Breaker (+1 to your lowest die)',
            he: 'שובר תיקו (+1 לקובייה הנמוכה שלך)',
            ar: 'كاسر تعادل (+1 لأدنى نرد لديك)'
        }
    }
];

const WAR_ZONE_ALL_OPTIONS = [...WAR_ZONE_OFFENSE, ...WAR_ZONE_DEFENSE];

function getWarZoneOption(optionId) {
    return WAR_ZONE_ALL_OPTIONS.find((o) => o.id === optionId) || null;
}

function warZoneOptionText(option) {
    const lang = currentLanguage === 'he' || currentLanguage === 'ar' ? currentLanguage : 'en';
    const pick = (field) => {
        if (!field) return '';
        if (typeof field === 'string') return field;
        return field[lang] || field.en || '';
    };
    return {
        name: pick(option?.name),
        effect: pick(option?.effect)
    };
}

function getSideOption(role) {
    return getWarZoneOption(role === 'attacker' ? warZoneAttackerOptionId : warZoneDefenderOptionId);
}

function opposingRole(role) {
    return role === 'attacker' ? 'defender' : 'attacker';
}

function rollDieValue(sides) {
    const max = Math.max(2, Number(sides) || 6);
    return 1 + Math.floor(Math.random() * max);
}

function resetWarZoneDice() {
    warZoneAttackerOptionId = null;
    warZoneDefenderOptionId = null;
    warZoneForceRerollDone = { attacker: false, defender: false };
    warZoneRoundResolved = false;
    warZoneWinner = null;
    warZoneDice = [
        { role: 'attacker', sides: 6, raw: null, value: 6 },
        { role: 'attacker', sides: 6, raw: null, value: 6 },
        { role: 'defender', sides: 6, raw: null, value: 6 },
        { role: 'defender', sides: 6, raw: null, value: 6 }
    ];
}

function setSideDice(role, sides) {
    const pair = warZoneDice.filter((d) => d.role === role);
    pair.forEach((die, i) => {
        die.sides = sides[i] || 6;
        die.raw = null;
        die.value = die.sides;
    });
}

function applyWarZoneLoadout() {
    warZoneForceRerollDone = { attacker: false, defender: false };
    setSideDice('attacker', getSideOption('attacker')?.dice || [6, 6]);
    setSideDice('defender', getSideOption('defender')?.dice || [6, 6]);
}

/** After a combat roll, clear tactics so the player picks again for the next roll. */
function prepareNextWarZoneOptionChoice() {
    if (warZoneBattleOver() || warZoneRollsRemaining() <= 0) return;
    warZoneAttackerOptionId = null;
    warZoneDefenderOptionId = null;
    warZoneForceRerollDone = { attacker: false, defender: false };
    // Keep last dice faces visible; lock rolling until a new option is chosen.
    warZoneRoundResolved = true;
}

function warZoneCopy() {
    if (currentLanguage === 'he') {
        return {
            title: 'אזור מלחמה',
            israel: 'ישראל',
            rollAll: 'גלגל הכל',
            vs: 'נגד',
            offensive: 'התקפה',
            defensive: 'הגנה',
            choose: 'בחרו אפשרות התקפה או הגנה לכל הטלה',
            chooseNext: 'בחרו אפשרות חדשה להטלה הבאה',
            opponentPicked: 'היריב בחר',
            yourPick: 'הבחירה שלך',
            waitingOpponent: 'ממתינים לבחירת היריב',
            forces: 'כוחות',
            blockHint: 'בלוק = 10k חיילים או 100 טנקים',
            battleOver: 'הקרב הסתיים',
            israelWins: 'ישראל ניצחה!',
            opponentWins: '{name} ניצח!',
            draw: 'תיקו — שני הצדדים הושמדו',
            rollsLeft: 'הטלות נותרות בתור',
            rollsExhausted: 'נגמרו ההטלות לתור זה — סיימו תור כדי להמשיך',
            oneAction: 'פעולה אחת לתור נגד מדינה',
            missileHit: 'טיל פגע ב',
            droneHit: 'כטב״ם פגע ב'
        };
    }
    if (currentLanguage === 'ar') {
        return {
            title: 'منطقة حرب',
            israel: 'إسرائيل',
            rollAll: 'رمي الكل',
            vs: 'ضد',
            offensive: 'هجوم',
            defensive: 'دفاع',
            choose: 'اختر خيار هجوم أو دفاع لكل رمية',
            chooseNext: 'اختر خياراً جديداً للرمية التالية',
            opponentPicked: 'اختار الخصم',
            yourPick: 'اختيارك',
            waitingOpponent: 'بانتظار اختيار الخصم',
            forces: 'القوات',
            blockHint: 'كتلة = 10 آلاف جندي أو 100 دبابة',
            battleOver: 'انتهت المعركة',
            israelWins: 'إسرائيل فازت!',
            opponentWins: '{name} فاز!',
            draw: 'تعادل — تم القضاء على الجانبين',
            rollsLeft: 'الرميات المتبقية هذا الدور',
            rollsExhausted: 'لا رميات متبقية هذا الدور — أنهِ الدور للمتابعة',
            oneAction: 'إجراء واحد لكل دور ضد دولة',
            missileHit: 'صاروخ أصاب',
            droneHit: 'مسيرة أصابت'
        };
    }
    return {
        title: 'War Zone',
        israel: 'Israel',
        rollAll: 'Roll all',
        vs: 'vs',
        offensive: 'Offensive',
        defensive: 'Defensive',
        choose: 'Choose an offensive or defensive option for each roll',
        chooseNext: 'Choose a new option for the next roll',
        opponentPicked: 'Opponent chose',
        yourPick: 'Your pick',
        waitingOpponent: 'Waiting for opponent',
        forces: 'Forces',
        blockHint: '1 block = 10k soldiers or 100 tanks',
        battleOver: 'Battle over',
        israelWins: 'Israel wins!',
        opponentWins: '{name} wins!',
        draw: 'Draw — both sides eliminated',
        rollsLeft: 'Rolls left this turn',
        rollsExhausted: 'No rolls left this turn — end turn to continue',
        oneAction: 'One action per turn against a country',
        missileHit: 'Missile hit',
        droneHit: 'Drone hit'
    };
}

function diePipHtml(value) {
    const n = Math.max(1, Math.min(10, Number(value) || 6));
    const pipMap = {
        1: [5],
        2: [1, 9],
        3: [1, 5, 9],
        4: [1, 3, 7, 9],
        5: [1, 3, 5, 7, 9],
        6: [1, 3, 4, 6, 7, 9],
        7: [1, 3, 4, 5, 6, 7, 9],
        8: [1, 2, 3, 4, 6, 7, 8, 9],
        9: [1, 2, 3, 4, 5, 6, 7, 8, 9],
        10: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    };
    const cellCount = n >= 10 ? 12 : 9;
    const active = new Set(pipMap[n] || pipMap[6]);
    const pips = [];
    for (let i = 1; i <= cellCount; i++) {
        pips.push(`<span class="die-pip${active.has(i) ? ' on' : ''}"></span>`);
    }
    return pips.join('');
}

function warZoneChoicesReady() {
    return Boolean(warZoneAttackerOptionId && warZoneDefenderOptionId);
}

function pickRandomOpponentOption(playerOptionId) {
    const pool = WAR_ZONE_ALL_OPTIONS.filter((o) => o.id !== playerOptionId);
    const list = pool.length ? pool : WAR_ZONE_ALL_OPTIONS;
    return list[Math.floor(Math.random() * list.length)].id;
}

function updateWarZoneRollEnabled() {
    const canRoll = canRollWarZoneDice();
    if (warZoneDiceEl) {
        warZoneDiceEl.classList.toggle('locked', !canRoll && !hasPartialWarZoneRoll());
        warZoneDiceEl.classList.toggle('battle-over', warZoneBattleOver());
        warZoneDiceEl.classList.toggle('rolls-exhausted', !warZoneBattleOver() && warZoneRollsRemaining() <= 0);
    }
    if (warZoneRollAll) {
        warZoneRollAll.disabled = !canRoll;
        warZoneRollAll.setAttribute('aria-disabled', canRoll ? 'false' : 'true');
    }
    updateWarZoneRollsLabel();
}

function hasPartialWarZoneRoll() {
    if (warZoneRoundResolved || warZoneBattleOver()) return false;
    const rolled = warZoneDice.filter((d) => d.raw != null).length;
    return rolled > 0 && rolled < warZoneDice.length;
}

function updateWarZoneRollsLabel() {
    if (!warZoneRollsEl) return;
    const copy = warZoneCopy();
    const left = warZoneRollsRemaining();
    if (warZoneBattleOver()) {
        warZoneRollsEl.textContent = '';
        warZoneRollsEl.style.display = 'none';
        return;
    }
    warZoneRollsEl.style.display = 'block';
    if (left <= 0) {
        warZoneRollsEl.textContent = copy.rollsExhausted;
        warZoneRollsEl.className = 'war-zone-rolls exhausted';
    } else {
        warZoneRollsEl.textContent = `${copy.rollsLeft}: ${left}/${WAR_ZONE_ROLLS_PER_TURN}`;
        warZoneRollsEl.className = 'war-zone-rolls';
    }
}

function optionButtonsHtml(title, list, kind) {
    return `
        <div class="war-zone-option-group-title">${title}</div>
        ${list.map((option) => {
            const text = warZoneOptionText(option);
            return `
            <button type="button" class="war-zone-option ${kind}${option.id === warZoneAttackerOptionId ? ' selected' : ''}" data-option-id="${option.id}">
                <span class="war-zone-option-name">${text.name}</span>
                <span class="war-zone-option-effect">${text.effect}</span>
            </button>
        `;
        }).join('')}
    `;
}

function warZoneForcesHtml(role, showHint) {
    const force = warZoneForces[role];
    const copy = warZoneCopy();
    if (!force) return '';
    const blocks = [];
    for (let i = 0; i < force.total; i++) {
        blocks.push(`<span class="war-zone-force-block${i < force.remaining ? '' : ' lost'}"></span>`);
    }
    return `
        <div class="war-zone-forces">
            <div class="war-zone-forces-label">${copy.forces}: ${force.remaining}/${force.total}</div>
            <div class="war-zone-force-blocks">${blocks.join('')}</div>
            ${showHint ? `<div class="war-zone-forces-hint">${copy.blockHint}</div>` : ''}
        </div>
    `;
}

function warZoneAllDiceRolled() {
    return warZoneDice.length > 0 && warZoneDice.every((d) => d.raw != null);
}

const ISRAEL_STRIKE_TARGETS = [
    { id: 'tel_aviv', coords: [32.0853, 34.7818], name: { en: 'Tel Aviv', he: 'תל אביב', ar: 'تل أبيب' } },
    { id: 'jerusalem', coords: [31.7683, 35.2137], name: { en: 'Jerusalem', he: 'ירושלים', ar: 'القدس' } },
    { id: 'haifa', coords: [32.7940, 34.9896], name: { en: 'Haifa', he: 'חיפה', ar: 'حيفا' } },
    { id: 'dimona', coords: [31.0684, 35.0334], name: { en: 'Dimona reactor', he: 'דימונה', ar: 'مفاعل ديمونة' } },
    { id: 'ashdod', coords: [31.8044, 34.6553], name: { en: 'Ashdod Port', he: 'נמל אשדוד', ar: 'ميناء أسدود' } },
    { id: 'ben_gurion', coords: [32.0006, 34.8706], name: { en: 'Ben Gurion Airport', he: 'נתב״ג', ar: 'مطار بن غوريون' } },
    { id: 'beersheba', coords: [31.2530, 34.7915], name: { en: 'Beersheba', he: 'באר שבע', ar: 'بئر السبع' } },
    { id: 'eilat', coords: [29.5577, 34.9519], name: { en: 'Eilat', he: 'אילת', ar: 'إيلات' } },
    { id: 'haifa_refinery', coords: [32.8160, 35.0450], name: { en: 'Haifa refineries', he: 'בתי הזיקוק בחיפה', ar: 'مصافي حيفا' } },
    { id: 'idf_hq', coords: [32.0730, 34.7900], name: { en: 'IDF headquarters', he: 'מטה צה״ל', ar: 'قيادة الجيش' } },
    { id: 'power_plant', coords: [31.9100, 34.6900], name: { en: 'Coastal power plant', he: 'תחנת כוח', ar: 'محطة كهرباء' } },
    { id: 'ashkelon', coords: [31.6688, 34.5743], name: { en: 'Ashkelon', he: 'אשקלון', ar: 'عسقلان' } }
];

function pickRandomIsraelStrikeTargets(count) {
    const pool = [...ISRAEL_STRIKE_TARGETS];
    const picked = [];
    const n = Math.min(count, pool.length);
    for (let i = 0; i < n; i++) {
        const idx = Math.floor(Math.random() * pool.length);
        picked.push(pool.splice(idx, 1)[0]);
    }
    return picked;
}

function showWarZoneStrikeToast(message) {
    if (!warZoneStrikeToastEl) return;
    warZoneStrikeToastEl.textContent = message;
    warZoneStrikeToastEl.style.display = 'block';
    warZoneStrikeToastEl.classList.remove('flash');
    void warZoneStrikeToastEl.offsetWidth;
    warZoneStrikeToastEl.classList.add('flash');
    clearTimeout(showWarZoneStrikeToast._hideTimer);
    showWarZoneStrikeToast._hideTimer = setTimeout(() => {
        if (warZoneStrikeToastEl) warZoneStrikeToastEl.style.display = 'none';
    }, 3200);
}

let israelAlarmAudioCtx = null;
let israelAlarmNodes = null;
let israelAlarmStopTimer = null;

function getIsraelAlarmAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!israelAlarmAudioCtx) {
        israelAlarmAudioCtx = new AudioCtx();
    }
    if (israelAlarmAudioCtx.state === 'suspended') {
        israelAlarmAudioCtx.resume().catch(() => {});
    }
    return israelAlarmAudioCtx;
}

function stopIsraelHitAlarm() {
    if (israelAlarmStopTimer) {
        clearTimeout(israelAlarmStopTimer);
        israelAlarmStopTimer = null;
    }
    if (!israelAlarmNodes) return;
    const { oscillators, gains, lfo, lfoGain, master, ctx } = israelAlarmNodes;
    israelAlarmNodes = null;
    try {
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
        const stopAt = now + 0.5;
        oscillators.forEach((osc) => {
            try { osc.stop(stopAt); } catch (_) { /* already stopped */ }
        });
        if (lfo) {
            try { lfo.stop(stopAt); } catch (_) { /* already stopped */ }
        }
        setTimeout(() => {
            try {
                oscillators.forEach((osc) => osc.disconnect());
                gains.forEach((g) => g.disconnect());
                if (Array.isArray(lfoGain)) {
                    lfoGain.forEach((g) => g.disconnect());
                } else if (lfoGain) {
                    lfoGain.disconnect();
                }
                if (lfo) lfo.disconnect();
                master.disconnect();
            } catch (_) { /* ignore */ }
        }, 600);
    } catch (_) {
        // ignore already-stopped nodes
    }
}

function playIsraelHitAlarm(durationMs = 5000) {
    if (!soundEnabled) return;
    const ctx = getIsraelAlarmAudioContext();
    if (!ctx) return;

    stopIsraelHitAlarm();

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.24, now + 0.2);
    master.connect(ctx.destination);

    // Slow rising/falling wail (Israeli-style צפירה)
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.28, now);

    // Thick stack: sub + body + grit + high partials
    const layers = [
        { type: 'sawtooth', freq: 245, gain: 0.30 },
        { type: 'square', freq: 490, gain: 0.22 },
        { type: 'sawtooth', freq: 490, gain: 0.26 },
        { type: 'triangle', freq: 735, gain: 0.14 },
        { type: 'sawtooth', freq: 980, gain: 0.09 }
    ];

    const oscillators = [];
    const gains = [];
    const lfoGains = [];

    layers.forEach((layer) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const layerLfoGain = ctx.createGain();
        osc.type = layer.type;
        osc.frequency.setValueAtTime(layer.freq, now);
        // Proportional sweep so all voices rise/fall together (~±48%)
        layerLfoGain.gain.setValueAtTime(layer.freq * 0.48, now);
        lfo.connect(layerLfoGain);
        layerLfoGain.connect(osc.frequency);
        g.gain.setValueAtTime(layer.gain, now);
        osc.connect(g);
        g.connect(master);
        osc.start(now);
        oscillators.push(osc);
        gains.push(g);
        lfoGains.push(layerLfoGain);
    });

    lfo.start(now);
    israelAlarmNodes = { oscillators, gains, lfo, lfoGain: lfoGains, master, ctx };

    israelAlarmStopTimer = setTimeout(() => {
        stopIsraelHitAlarm();
    }, durationMs);
}

function setWarZoneStrikeCinematic(active) {
    if (warZonePanel) {
        warZonePanel.classList.toggle('strike-cinematic', active);
    }
    if (israelDiplomacyPanel) {
        israelDiplomacyPanel.classList.toggle('strike-cinematic', active);
    }
}

function getStrikeWeaponVisual(weapon, uid = '0') {
    if (weapon === 'missile') {
        return {
            kind: 'missile',
            toastIcon: '🚀',
            className: 'missile',
            count: 3,
            html: `
                <div class="strike-weapon-body">
                    <svg class="strike-weapon-svg" viewBox="0 0 140 36" aria-hidden="true">
                        <defs>
                            <linearGradient id="missileBodyGrad-${uid}" x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stop-color="#3f3f46"/>
                                <stop offset="35%" stop-color="#a1a1aa"/>
                                <stop offset="70%" stop-color="#d4d4d8"/>
                                <stop offset="100%" stop-color="#fafafa"/>
                            </linearGradient>
                            <linearGradient id="missileFlameGrad-${uid}" x1="1" y1="0" x2="0" y2="0">
                                <stop offset="0%" stop-color="#fde047"/>
                                <stop offset="45%" stop-color="#f97316"/>
                                <stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>
                            </linearGradient>
                        </defs>
                        <path d="M18 18 C28 8, 48 6, 78 8 L118 12 C124 13, 128 15, 132 18 C128 21, 124 23, 118 24 L78 28 C48 30, 28 28, 18 18 Z" fill="url(#missileBodyGrad-${uid})" stroke="#27272a" stroke-width="1"/>
                        <path d="M78 8 L92 2 L92 10 Z" fill="#52525b"/>
                        <path d="M78 28 L92 34 L92 26 Z" fill="#52525b"/>
                        <path d="M34 11 L42 4 L46 11 Z" fill="#71717a"/>
                        <path d="M34 25 L42 32 L46 25 Z" fill="#71717a"/>
                        <rect x="100" y="14" width="10" height="8" rx="1" fill="#18181b" opacity="0.55"/>
                        <ellipse class="strike-flame" cx="12" cy="18" rx="14" ry="7" fill="url(#missileFlameGrad-${uid})"/>
                    </svg>
                    <span class="strike-contrail"></span>
                </div>
            `
        };
    }
    return {
        kind: 'drone',
        toastIcon: '✈️',
        className: 'drone',
        count: 2,
        html: `
            <div class="strike-weapon-body">
                <svg class="strike-weapon-svg" viewBox="0 0 150 60" aria-hidden="true">
                    <defs>
                        <linearGradient id="droneBodyGrad-${uid}" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stop-color="#1f2937"/>
                            <stop offset="50%" stop-color="#4b5563"/>
                            <stop offset="100%" stop-color="#9ca3af"/>
                        </linearGradient>
                    </defs>
                    <ellipse cx="78" cy="30" rx="46" ry="8" fill="url(#droneBodyGrad-${uid})" stroke="#111827" stroke-width="1"/>
                    <path d="M40 30 L78 8 L108 28 L78 26 Z" fill="#374151" stroke="#111827" stroke-width="0.8"/>
                    <path d="M40 30 L78 52 L108 32 L78 34 Z" fill="#4b5563" stroke="#111827" stroke-width="0.8"/>
                    <path d="M118 24 L138 30 L118 36 Z" fill="#6b7280" stroke="#111827" stroke-width="0.7"/>
                    <path d="M28 22 L18 12 L34 28 Z" fill="#6b7280"/>
                    <path d="M28 38 L18 48 L34 32 Z" fill="#6b7280"/>
                    <rect x="58" y="26" width="22" height="8" rx="2" fill="#111827" opacity="0.65"/>
                    <circle cx="96" cy="30" r="2.4" fill="#67e8f9"/>
                    <path class="strike-drone-prop" d="M22 30 L8 24 M22 30 L8 36" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
                </svg>
                <span class="strike-contrail drone"></span>
            </div>
        `
    };
}

function animateMapProjectile(startLatLng, endLatLng, { html, className, duration, onDone }) {
    const container = map.getContainer();
    const el = document.createElement('div');
    el.className = `strike-projectile ${className}`;
    el.innerHTML = html;
    container.appendChild(el);

    const start = L.latLng(startLatLng);
    const end = L.latLng(endLatLng);
    const t0 = performance.now();

    const update = (now) => {
        const t = Math.min(1, (now - t0) / duration);
        const lat = start.lat + (end.lat - start.lat) * t;
        const lng = start.lng + (end.lng - start.lng) * t;
        const pt = map.latLngToContainerPoint([lat, lng]);
        const nextLat = start.lat + (end.lat - start.lat) * Math.min(1, t + 0.02);
        const nextLng = start.lng + (end.lng - start.lng) * Math.min(1, t + 0.02);
        const nextPt = map.latLngToContainerPoint([nextLat, nextLng]);
        // SVG noses point right (0° = east)
        const rot = Math.atan2(nextPt.y - pt.y, nextPt.x - pt.x) * (180 / Math.PI);
        el.style.left = `${pt.x}px`;
        el.style.top = `${pt.y}px`;
        el.style.transform = `translate(-50%, -50%) rotate(${rot}deg) scale(${0.9 + t * 0.25})`;
        if (t < 1) {
            requestAnimationFrame(update);
        } else if (typeof onDone === 'function') {
            onDone(el);
        } else {
            el.remove();
        }
    };
    requestAnimationFrame(update);
    return el;
}

function showStrikeImpactMarker(target, weapon, hitPrefix) {
    const siteName = target.name[currentLanguage] || target.name.en;
    const icon = L.divIcon({
        className: 'strike-impact-icon',
        html: `
            <div class="strike-impact">
                <div class="strike-impact-ring"></div>
                <div class="strike-impact-ring delay"></div>
                <div class="strike-impact-fire">
                    <span class="fire-core"></span>
                    <span class="fire-mid"></span>
                    <span class="fire-smoke"></span>
                </div>
                <div class="strike-impact-crosshair"></div>
                <div class="strike-impact-label">${hitPrefix} ${siteName}</div>
            </div>
        `,
        iconSize: [200, 200],
        iconAnchor: [100, 100]
    });
    const marker = L.marker(target.coords, {
        icon,
        interactive: false,
        keyboard: false,
        zIndexOffset: 2500
    }).addTo(map);

    setTimeout(() => {
        map.removeLayer(marker);
    }, 4200);
    return marker;
}

function launchStrikeVolleyAtTarget(fromCoords, target, weapon) {
    const meta = getStrikeWeaponVisual(weapon, 'meta');
    const copy = warZoneCopy();
    const siteName = target.name[currentLanguage] || target.name.en;
    const hitPrefix = weapon === 'missile' ? copy.missileHit : copy.droneHit;
    const end = L.latLng(target.coords[0], target.coords[1]);
    const from = L.latLng(fromCoords[0], fromCoords[1]);
    const isDrone = weapon === 'drone';

    const dirLat = end.lat - from.lat;
    const dirLng = end.lng - from.lng;
    const dist = Math.sqrt(dirLat * dirLat + dirLng * dirLng) || 1;
    // Drones approach from farther out so the slow flight is visible longer
    const approachDeg = isDrone ? 0.09 : 0.055;
    const baseStart = L.latLng(
        end.lat - (dirLat / dist) * approachDeg,
        end.lng - (dirLng / dist) * approachDeg
    );

    showWarZoneStrikeToast(`${meta.toastIcon} ${hitPrefix} ${siteName}`);

    let finished = 0;
    const total = meta.count;
    const flightDuration = isDrone ? 4200 : 1400;
    const flightStagger = isDrone ? 700 : 220;
    const launchGap = isDrone ? 900 : 260;

    for (let i = 0; i < total; i++) {
        const visual = getStrikeWeaponVisual(weapon, `${Date.now()}-${i}`);
        const spread = (i - (total - 1) / 2) * (isDrone ? 0.012 : 0.008);
        const start = L.latLng(
            baseStart.lat + spread * (dirLng / dist),
            baseStart.lng - spread * (dirLat / dist)
        );
        const impact = L.latLng(
            end.lat + (Math.random() * 0.0024 - 0.0012),
            end.lng + (Math.random() * 0.0024 - 0.0012)
        );
        setTimeout(() => {
            animateMapProjectile(start, impact, {
                html: visual.html,
                className: visual.className,
                duration: flightDuration + i * flightStagger,
                onDone: (el) => {
                    el.classList.add('impact');
                    el.innerHTML = '<div class="strike-flash-burst"></div>';
                    el.style.transform = 'translate(-50%, -50%) rotate(0deg) scale(1)';
                    finished += 1;
                    if (finished === 1) {
                        showStrikeImpactMarker(target, weapon, hitPrefix);
                    }
                    setTimeout(() => el.remove(), 450);
                }
            });
        }, i * launchGap);
    }

    // How long the cinematic should hold before restoring the map view
    return isDrone ? 7800 : 4800;
}

function playIsraelLossStrikes(lossCount) {
    if (lossCount <= 0 || !warZoneCountry || !map) return;

    const fromCoords = warZoneCountry.coords;
    const target = pickRandomIsraelStrikeTargets(1)[0];
    if (!target) return;

    const weapon = Math.random() < 0.55 ? 'missile' : 'drone';
    const prevCenter = map.getCenter();
    const prevZoom = map.getZoom();
    const strikeZoom = 16;

    if (playIsraelLossStrikes._restoreTimer) {
        clearTimeout(playIsraelLossStrikes._restoreTimer);
    }
    if (playIsraelLossStrikes._arriveHandler) {
        map.off('moveend', playIsraelLossStrikes._arriveHandler);
        playIsraelLossStrikes._arriveHandler = null;
    }

    setWarZoneStrikeCinematic(true);
    playIsraelHitAlarm(weapon === 'drone' ? 7500 : 5200);

    let launched = false;
    const onArrived = () => {
        if (launched) return;
        launched = true;
        if (playIsraelLossStrikes._arriveHandler) {
            map.off('moveend', playIsraelLossStrikes._arriveHandler);
            playIsraelLossStrikes._arriveHandler = null;
        }
        const holdMs = launchStrikeVolleyAtTarget(fromCoords, target, weapon);

        playIsraelLossStrikes._restoreTimer = setTimeout(() => {
            stopIsraelHitAlarm();
            setWarZoneStrikeCinematic(false);
            map.flyTo(prevCenter, prevZoom, { duration: 1.25, easeLinearity: 0.25 });
        }, holdMs);
    };

    playIsraelLossStrikes._arriveHandler = onArrived;
    map.on('moveend', onArrived);
    map.flyTo(target.coords, strikeZoom, { duration: 1.6, easeLinearity: 0.22 });
    setTimeout(onArrived, 1900);
}

function resolveWarZoneCombat() {
    if (!warZoneAllDiceRolled() || warZoneBattleOver()) return;

    const atkVals = sideDice('attacker').map((d) => d.value).sort((a, b) => b - a);
    const defVals = sideDice('defender').map((d) => d.value).sort((a, b) => b - a);
    const pairs = Math.min(atkVals.length, defVals.length);
    const atkOpt = getSideOption('attacker');
    const defOpt = getSideOption('defender');
    const stripTies = Boolean(atkOpt?.flags?.stripDefenderTies);

    let attackerLosses = 0;
    let defenderLosses = 0;

    for (let i = 0; i < pairs; i++) {
        const a = atkVals[i];
        const d = defVals[i];
        if (a > d || (stripTies && a === d)) {
            defenderLosses += 1;
        } else {
            attackerLosses += 1;
        }
    }

    if (atkOpt?.flags?.cancelFirstLoss && attackerLosses > 0) attackerLosses -= 1;
    if (defOpt?.flags?.cancelFirstLoss && defenderLosses > 0) defenderLosses -= 1;

    const atkLossBeforeExtra = attackerLosses;
    const defLossBeforeExtra = defenderLosses;
    if (defOpt?.flags?.extraHitOnWin && atkLossBeforeExtra > defLossBeforeExtra) {
        attackerLosses += Number(defOpt.flags.extraHitOnWin) || 1;
    }
    if (atkOpt?.flags?.extraHitOnWin && defLossBeforeExtra > atkLossBeforeExtra) {
        defenderLosses += Number(atkOpt.flags.extraHitOnWin) || 1;
    }

    if (atkOpt?.flags?.damageCap != null) {
        attackerLosses = Math.min(attackerLosses, atkOpt.flags.damageCap);
    }
    if (defOpt?.flags?.damageCap != null) {
        defenderLosses = Math.min(defenderLosses, defOpt.flags.damageCap);
    }

    const israelLossesApplied = applyForceLosses('attacker', attackerLosses);
    applyForceLosses('defender', defenderLosses);
    persistWarZoneForces();
    if (israelLossesApplied > 0) {
        playIsraelLossStrikes(israelLossesApplied);
    }
    checkWarZoneBattleEnd();
}

function renderWarZoneDice() {
    if (!warZoneDiceEl) return;
    const copy = warZoneCopy();
    const attackerDice = warZoneDice.filter((d) => d.role === 'attacker');
    const defenderDice = warZoneDice.filter((d) => d.role === 'defender');
    const israelName = copy.israel;
    const defenderName = warZoneCountry ? warZoneCountry.name[currentLanguage] : '';
    const battleOver = warZoneBattleOver();
    const rollsLeft = warZoneRollsRemaining();
    const canPick = !battleOver && rollsLeft > 0;
    const needsNewChoice = canPick && !warZoneChoicesReady();
    const opponent = getSideOption('defender');
    const opponentText = opponent ? warZoneOptionText(opponent) : null;
    const chooseHint = needsNewChoice && getWarZoneRollsUsed() > 0
        ? copy.chooseNext
        : copy.choose;

    const renderDie = (die, index) => {
        const shown = die.value || 6;
        const dense = shown >= 10;
        const faceClass = `war-zone-die-face ${die.role}${dense ? ' pips-10' : ''}`;
        const dieEnabled = canPick
            && warZoneChoicesReady()
            && !warZoneRoundResolved
            && die.raw == null;
        return `<button type="button" class="${faceClass}" data-die-index="${index}" ${dieEnabled ? '' : 'disabled'} aria-label="Roll d${die.sides}">${diePipHtml(shown)}</button>`;
    };

    warZoneDiceEl.innerHTML = `
        <div class="war-zone-side attacker">
            <div class="war-zone-side-title">${getCountryFlagHtml('israel', 'sm')}<span>${israelName}</span></div>
            ${warZoneForcesHtml('attacker', true)}
            <div class="war-zone-dice-pair">
                ${attackerDice.map((die) => renderDie(die, warZoneDice.indexOf(die))).join('')}
            </div>
            <p class="war-zone-choose-hint">${chooseHint}</p>
            <div class="war-zone-options-grid">
                <div class="war-zone-options-col offensive">
                    ${optionButtonsHtml(copy.offensive, WAR_ZONE_OFFENSE, 'offensive')}
                </div>
                <div class="war-zone-options-col defensive">
                    ${optionButtonsHtml(copy.defensive, WAR_ZONE_DEFENSE, 'defensive')}
                </div>
            </div>
        </div>
        <div class="war-zone-side defender">
            <div class="war-zone-side-title">${warZoneCountry ? getCountryFlagHtml(warZoneCountry.id, 'sm') : ''}<span>${defenderName}</span></div>
            ${warZoneForcesHtml('defender', false)}
            <div class="war-zone-dice-pair">
                ${defenderDice.map((die) => renderDie(die, warZoneDice.indexOf(die))).join('')}
            </div>
            ${opponentText ? `
                <div class="war-zone-pick opponent">
                    <div class="war-zone-pick-label">${copy.opponentPicked}</div>
                    <div class="war-zone-pick-name">${opponentText.name}</div>
                    <div class="war-zone-pick-effect">${opponentText.effect}</div>
                </div>
            ` : ''}
        </div>
    `;

    warZoneDiceEl.querySelectorAll('.war-zone-die-face').forEach((btn) => {
        btn.addEventListener('click', () => {
            rollWarZoneDie(Number(btn.dataset.dieIndex));
        });
    });
    warZoneDiceEl.querySelectorAll('.war-zone-option').forEach((btn) => {
        if (!canPick) {
            btn.disabled = true;
            return;
        }
        btn.addEventListener('click', () => {
            if (warZoneBattleOver() || warZoneRollsRemaining() <= 0 || warZoneIsResolving) return;
            const optionId = btn.dataset.optionId;
            warZoneAttackerOptionId = optionId;
            warZoneDefenderOptionId = pickRandomOpponentOption(optionId);
            applyWarZoneLoadout();
            warZoneRoundResolved = false;
            renderWarZoneDice();
        });
    });
    updateWarZoneResultBanner();
    updateWarZoneRollEnabled();
}

function sideDice(role) {
    return warZoneDice.filter((d) => d.role === role);
}

function applyWarZoneRollModifiers() {
    const computeFromRaw = () => {
        ['attacker', 'defender'].forEach((role) => {
            const mine = sideDice(role);
            if (mine.some((d) => d.raw == null)) {
                mine.forEach((d) => {
                    if (d.raw == null) d.value = d.sides;
                });
                return;
            }
            mine.forEach((d) => {
                d.value = d.raw;
            });
            const own = getSideOption(role);
            if (own?.flags?.boostLowest) {
                const lowest = mine.reduce((a, b) => (a.value <= b.value ? a : b));
                lowest.value += own.flags.boostLowest;
            }
        });
        ['attacker', 'defender'].forEach((role) => {
            const enemy = sideDice(opposingRole(role));
            if (enemy.some((d) => d.raw == null)) return;
            const own = getSideOption(role);
            if (own?.flags?.enemyHighestMinus) {
                const highest = enemy.reduce((a, b) => (a.value >= b.value ? a : b));
                highest.value = Math.max(1, highest.value - own.flags.enemyHighestMinus);
            }
        });
    };

    computeFromRaw();
    ['attacker', 'defender'].forEach((role) => {
        const enemy = sideDice(opposingRole(role));
        if (enemy.some((d) => d.raw == null)) return;
        const own = getSideOption(role);
        if (own?.flags?.forceRerollHighest && !warZoneForceRerollDone[role]) {
            const highest = enemy.reduce((a, b) => (a.raw >= b.raw ? a : b));
            highest.raw = rollDieValue(highest.sides);
            warZoneForceRerollDone[role] = true;
            computeFromRaw();
        }
    });
}

function rollWarZoneDie(index) {
    if (warZoneBattleOver() || warZoneIsResolving) return;
    if (warZoneRoundResolved) return;
    if (!warZoneChoicesReady()) return;
    if (!warZoneAllDiceRolled() && warZoneRollsRemaining() <= 0) return;

    const die = warZoneDice[index];
    if (!die || die.raw != null) return;

    die.raw = rollDieValue(die.sides);
    applyWarZoneRollModifiers();

    if (warZoneAllDiceRolled()) {
        if (!beginWarZoneCombatRoll()) {
            die.raw = null;
            applyWarZoneRollModifiers();
            renderWarZoneDice();
            return;
        }
        try {
            resolveWarZoneCombat();
            warZoneRoundResolved = true;
            prepareNextWarZoneOptionChoice();
        } finally {
            endWarZoneCombatRoll();
        }
    }

    renderWarZoneDice();
    const face = warZoneDiceEl?.querySelector(`.war-zone-die-face[data-die-index="${index}"]`);
    if (face) {
        face.classList.remove('rolling');
        void face.offsetWidth;
        face.classList.add('rolling');
    }
}

function rollAllWarZoneDice() {
    if (!beginWarZoneCombatRoll()) return;
    try {
        warZoneForceRerollDone = { attacker: false, defender: false };
        warZoneRoundResolved = false;
        warZoneDice.forEach((die) => {
            die.raw = rollDieValue(die.sides);
        });
        applyWarZoneRollModifiers();
        resolveWarZoneCombat();
        warZoneRoundResolved = true;
        prepareNextWarZoneOptionChoice();
    } finally {
        endWarZoneCombatRoll();
    }
    renderWarZoneDice();
    warZoneDiceEl?.querySelectorAll('.war-zone-die-face').forEach((face) => {
        face.classList.remove('rolling');
        void face.offsetWidth;
        face.classList.add('rolling');
    });
}

function openWarZonePanel(country) {
    if (!warZonePanel || !country) return;
    if (!canAccessWarZone(country)) return;
    syncWarZoneRollCounterFromState();
    warZoneCountry = country;
    resetWarZoneDice();
    initWarZoneForces(country);
    const copy = warZoneCopy();
    if (warZoneTitle) warZoneTitle.textContent = copy.title;
    if (warZoneSubtitle) {
        warZoneSubtitle.textContent = `${copy.israel} ${copy.vs} ${country.name[currentLanguage]}`;
    }
    const isRTL = currentLanguage === 'he' || currentLanguage === 'ar';
    warZonePanel.style.direction = isRTL ? 'rtl' : 'ltr';
    if (warZoneRollAll) warZoneRollAll.textContent = copy.rollAll;
    updateWarZoneResultBanner();
    updateWarZoneRollsLabel();
    renderWarZoneDice();
    warZonePanel.style.display = 'flex';
    warZonePanel.setAttribute('aria-hidden', 'false');
    setTimeout(() => warZonePanel.classList.add('visible'), 10);
}

function closeWarZonePanel() {
    if (!warZonePanel) return;
    warZonePanel.classList.remove('visible');
    warZonePanel.setAttribute('aria-hidden', 'true');
    setTimeout(() => {
        if (!warZonePanel.classList.contains('visible')) {
            warZonePanel.style.display = 'none';
        }
    }, 200);
}

function closeIsraelDiplomacyPanel() {
    if (!israelDiplomacyPanel) return;
    closeWarZonePanel();
    israelDiplomacyPanel.classList.remove('visible');
    israelDiplomacyPanel.setAttribute('aria-hidden', 'true');
    setTimeout(() => {
        if (!israelDiplomacyPanel.classList.contains('visible')) {
            israelDiplomacyPanel.style.display = 'none';
        }
    }, 200);
}

if (israelDiplomacyClose) {
    israelDiplomacyClose.addEventListener('click', (event) => {
        event.stopPropagation();
        closeIsraelDiplomacyPanel();
    });
}

if (warZoneClose) {
    warZoneClose.addEventListener('click', (event) => {
        event.stopPropagation();
        closeWarZonePanel();
    });
}

if (warZoneRollAll) {
    warZoneRollAll.addEventListener('click', (event) => {
        event.stopPropagation();
        rollAllWarZoneDice();
    });
}

(function makeWarZonePanelDraggable() {
    if (!warZonePanel || !warZoneTitle) return;

    let dragging = false;
    let startX = 0;
    let startY = 0;

    warZoneTitle.addEventListener('mousedown', (event) => {
        if (event.button !== 0) return;
        if (isMobileViewport()) return;
        event.preventDefault();
        event.stopPropagation();
        const rect = warZonePanel.getBoundingClientRect();
        warZonePanel.style.left = `${rect.left}px`;
        warZonePanel.style.top = `${rect.top}px`;
        warZonePanel.style.right = 'auto';
        warZonePanel.style.bottom = 'auto';
        warZonePanel.style.transform = 'none';
        warZonePanel.classList.add('diplomacy-dragged');
        dragging = true;
        startX = event.clientX;
        startY = event.clientY;
        document.addEventListener('mousemove', onWarZoneDrag);
        document.addEventListener('mouseup', stopWarZoneDrag);
    });

    function onWarZoneDrag(event) {
        if (!dragging) return;
        event.preventDefault();
        const dx = event.clientX - startX;
        const dy = event.clientY - startY;
        startX = event.clientX;
        startY = event.clientY;
        warZonePanel.style.left = `${warZonePanel.offsetLeft + dx}px`;
        warZonePanel.style.top = `${warZonePanel.offsetTop + dy}px`;
    }

    function stopWarZoneDrag() {
        dragging = false;
        document.removeEventListener('mousemove', onWarZoneDrag);
        document.removeEventListener('mouseup', stopWarZoneDrag);
    }
})();

if (warZonePanel) {
    L.DomEvent.disableClickPropagation(warZonePanel);
    L.DomEvent.disableScrollPropagation(warZonePanel);
}

(function makeDiplomacyPanelDraggable() {
    if (!israelDiplomacyPanel || !israelDiplomacyTitle) return;

    let dragging = false;
    let startX = 0;
    let startY = 0;

    function pinDiplomacyPanelToPixels() {
        const rect = israelDiplomacyPanel.getBoundingClientRect();
        israelDiplomacyPanel.style.left = `${rect.left}px`;
        israelDiplomacyPanel.style.top = `${rect.top}px`;
        israelDiplomacyPanel.style.right = 'auto';
        israelDiplomacyPanel.style.bottom = 'auto';
        israelDiplomacyPanel.style.transform = 'none';
        israelDiplomacyPanel.classList.add('diplomacy-dragged');
    }

    israelDiplomacyTitle.addEventListener('mousedown', (event) => {
        if (event.button !== 0) return;
        if (isMobileViewport()) return;
        event.preventDefault();
        event.stopPropagation();
        pinDiplomacyPanelToPixels();
        dragging = true;
        startX = event.clientX;
        startY = event.clientY;
        document.addEventListener('mousemove', onDiplomacyDrag);
        document.addEventListener('mouseup', stopDiplomacyDrag);
    });

    function onDiplomacyDrag(event) {
        if (!dragging) return;
        event.preventDefault();
        const dx = event.clientX - startX;
        const dy = event.clientY - startY;
        startX = event.clientX;
        startY = event.clientY;
        israelDiplomacyPanel.style.left = `${israelDiplomacyPanel.offsetLeft + dx}px`;
        israelDiplomacyPanel.style.top = `${israelDiplomacyPanel.offsetTop + dy}px`;
    }

    function stopDiplomacyDrag() {
        dragging = false;
        document.removeEventListener('mousemove', onDiplomacyDrag);
        document.removeEventListener('mouseup', stopDiplomacyDrag);
    }
})();

if (israelDiplomacyPanel) {
    L.DomEvent.disableClickPropagation(israelDiplomacyPanel);
    L.DomEvent.disableScrollPropagation(israelDiplomacyPanel);
}

contextMenu.addEventListener('mouseenter', () => {
    clearTimeout(closeMenuTimeout);
});

contextMenu.addEventListener('mouseleave', () => {
    scheduleCloseContextMenu();
});

contextMenu.addEventListener('click', (event) => {
    if (event.target && event.target.classList.contains('context-menu-close')) {
        closeContextMenuImmediately();
    }
});

if (battlePowerPanel) {
    battlePowerPanel.addEventListener('click', (event) => {
        if (event.target && event.target.classList.contains('battle-power-close')) {
            hideBattlePowerPanel();
        }
    });
}

function hideBattlePowerPanel() {
    if (!battlePowerPanel) return;
    battlePowerPanel.classList.remove('visible');
    setTimeout(() => {
        if (!battlePowerPanel.classList.contains('visible')) {
            battlePowerPanel.style.display = 'none';
            battlePowerPanel.innerHTML = '';
        }
    }, 220);
}

function renderWarTacticOptions() {
    const options = [
        { value: 'attach_all_power', label: 'Attach in all power' },
        { value: 'defend', label: 'Defend' },
        { value: 'withdrawl', label: 'Withdrawl' }
    ];

    return `
        <div class="battle-tactics-group">
            <div class="battle-tactics-title">War Tactic</div>
            ${options.map(option => `
                <label class="battle-tactic-option">
                    <input
                        type="radio"
                        name="war-tactic"
                        value="${option.value}"
                        ${selectedWarTactic === option.value ? 'checked' : ''}
                    />
                    <span>${option.label}</span>
                </label>
            `).join('')}
        </div>
    `;
}

async function showBattlePowerPanel(country) {
    if (!battlePowerPanel || !country || country.id === 'israel') return;
    battlePowerPanel.classList.remove('visible');
    battlePowerPanel.style.display = 'block';
    battlePowerPanel.innerHTML = `
        <button class="battle-power-close" aria-label="Close">x</button>
        <div class="battle-power-title">Balance of Power</div>
        <div>Loading...</div>
        ${renderWarTacticOptions()}
    `;

    try {
        const response = await fetch('/api/resolve-battle', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                attackerId: 'israel',
                defenderId: country.id,
                startedBy: 'israel'
            }),
            ...withCredentials
        });
        if (goToLoginIfUnauthorized(response)) return;
        const payload = await response.json();
        if (!response.ok || !payload.success || !payload.result) {
            throw new Error(payload.error || 'Could not resolve battle');
        }

        const result = payload.result;
        const attackerScore = Number(result.attacker.score) || 0;
        const defenderScore = Number(result.defender.score) || 0;
        const total = attackerScore + defenderScore;
        const attackerPct = total > 0 ? (attackerScore / total) * 100 : 50;
        const defenderPct = total > 0 ? (defenderScore / total) * 100 : 50;
        const winnerLabel = result.winner === 'draw'
            ? 'Predicted result: Draw'
            : `Predicted winner: ${result.winner}`;

        battlePowerPanel.innerHTML = `
            <button class="battle-power-close" aria-label="Close">x</button>
            <div class="battle-power-title">Balance of Power</div>
            <div class="battle-power-row">
                <div class="battle-power-label"><span class="battle-power-side">${getCountryFlagHtml('israel', 'sm')}<span>Israel</span></span><span>${attackerPct.toFixed(1)}%</span></div>
                <div class="battle-power-bar"><div class="battle-power-fill attacker" style="width: ${attackerPct.toFixed(1)}%;"></div></div>
            </div>
            <div class="battle-power-row">
                <div class="battle-power-label"><span class="battle-power-side">${getCountryFlagHtml(country.id, 'sm')}<span>${country.name[currentLanguage]}</span></span><span>${defenderPct.toFixed(1)}%</span></div>
                <div class="battle-power-bar"><div class="battle-power-fill defender" style="width: ${defenderPct.toFixed(1)}%;"></div></div>
            </div>
            <div class="battle-power-winner">${winnerLabel}</div>
            ${renderWarTacticOptions()}
        `;
    } catch (err) {
        battlePowerPanel.innerHTML = `
            <button class="battle-power-close" aria-label="Close">x</button>
            <div class="battle-power-title">Balance of Power</div>
            <div>Failed to load</div>
            ${renderWarTacticOptions()}
        `;
    }

    const tacticRadios = battlePowerPanel.querySelectorAll('input[name="war-tactic"]');
    tacticRadios.forEach((radio) => {
        radio.addEventListener('change', () => {
            selectedWarTactic = radio.value;
        });
    });

    setTimeout(() => battlePowerPanel.classList.add('visible'), 10);
}

function openContextMenu(country, liElement) {
    clearTimeout(closeMenuTimeout);
    const menuTitle = document.getElementById('context-menu-title');
    const menuStatus = document.getElementById('context-menu-status');
    
    // Disable click propagation specifically for this menu instance
    L.DomEvent.disableClickPropagation(contextMenu);
    L.DomEvent.disableScrollPropagation(contextMenu);

    menuTitle.innerHTML = `${getCountryFlagHtml(country.id, 'md')}<span>${country.name[currentLanguage]}</span>`;
    const contextButtons = document.querySelector('.context-buttons');
    
    menuTitle.style.cursor = 'pointer';
    menuTitle.onclick = (event) => {
        event.stopPropagation();
        focusCountryOnMap(country);
        if (country.id === 'israel') {
            closeContextMenuImmediately();
            openIsraelDiplomacyPanel();
        }
    };

    if (country.id === 'israel') {
        menuStatus.style.display = 'none';
        contextButtons.style.display = 'none';
        // Diplomacy opens only from this floating Israel hover overlay.
        contextMenu.style.cursor = 'pointer';
        contextMenu.onclick = (event) => {
            if (event.target.closest('.context-menu-close')) return;
            if (event.target.closest('#context-menu-title')) return;
            closeContextMenuImmediately();
            openIsraelDiplomacyPanel();
        };
    } else {
        contextMenu.style.cursor = '';
        contextMenu.onclick = null;
        menuStatus.style.display = 'block';
        contextButtons.style.display = 'flex';
        
        const diplomacyStatus = gameState.diplomacy[country.id] || 'neutral';
        const meta = getDiplomacyStatusMeta(diplomacyStatus);
        const statusText = meta.text;
        const statusClass = meta.className;
        
        if (currentLanguage === 'he') menuStatus.textContent = `סטטוס: ${statusText}`;
        else if (currentLanguage === 'ar') menuStatus.textContent = `الحالة: ${statusText}`;
        else menuStatus.textContent = `Status: ${statusText}`;
        
        menuStatus.className = statusClass;
        
        const btnWar = document.getElementById('btn-declare-war');
        const btnPeace = document.getElementById('btn-offer-peace');
        
        if (currentLanguage === 'he') {
            btnWar.textContent = diplomacyStatus === 'war' ? 'במלחמה' : 'הכרז מלחמה';
            btnPeace.textContent = 'הצע שלום';
        } else if (currentLanguage === 'ar') {
            btnWar.textContent = diplomacyStatus === 'war' ? 'في حرب' : 'إعلان الحرب';
            btnPeace.textContent = 'عرض السلام';
        } else {
            btnWar.textContent = diplomacyStatus === 'war' ? 'At War' : 'Declare War';
            btnPeace.textContent = 'Offer Peace';
        }

        const isAtWar = diplomacyStatus === 'war';
        // Keep "At War" hoverable so we can show battle power panel.
        btnWar.disabled = gameState.warDeclaredThisTurn && !isAtWar;
        btnPeace.disabled = (diplomacyStatus === 'peace') || gameState.warDeclaredThisTurn;

        // Never allow war declaration click action when already at war.
        btnWar.onclick = null;
        btnPeace.onclick = null;
        if (!isAtWar && !gameState.warDeclaredThisTurn) {
            btnWar.onclick = () => {
                scheduleCloseContextMenu();
                declareWar(country);
            };
        }
        if (diplomacyStatus !== 'peace' && !gameState.warDeclaredThisTurn) {
            btnPeace.onclick = () => {
                scheduleCloseContextMenu();
                offerPeace(country);
            };
        }

        btnWar.onmouseenter = null;
        btnWar.onmouseleave = null;
        if (isAtWar) {
            btnWar.onclick = () => {
                contextMenu.classList.remove('visible');
                contextMenu.style.display = 'none';
                showBattlePowerPanel(country);
            };
        }
    }
    
    if (isMobileViewport()) {
        contextMenu.style.top = 'auto';
        contextMenu.style.left = '12px';
        contextMenu.style.right = '12px';
        contextMenu.style.bottom = '10px';
    } else {
        // Position menu to the left of the list item
        const liRect = liElement.getBoundingClientRect();
        const menuWidth = 140 + 24; // approx width + padding
        contextMenu.style.right = 'auto';
        contextMenu.style.bottom = 'auto';
        contextMenu.style.top = `${liRect.top}px`;
        contextMenu.style.left = `${liRect.left - menuWidth - 10}px`;
    }
    contextMenu.style.display = 'block';
    
    setTimeout(() => contextMenu.classList.add('visible'), 10);
}

function scheduleCloseContextMenu() {
    closeMenuTimeout = setTimeout(() => {
        contextMenu.classList.remove('visible');
        setTimeout(() => {
            if (!contextMenu.classList.contains('visible')) {
                contextMenu.style.display = 'none';
            }
        }, 200);
    }, 150);
}

function closeContextMenuImmediately() {
    clearTimeout(closeMenuTimeout);
    contextMenu.classList.remove('visible');
    contextMenu.style.display = 'none';
}

function declareWar(country) {
    if (gameState.warDeclaredThisTurn || gameState.diplomacy[country.id] === 'war') return;

    gameState.warDeclaredThisTurn = true;
    gameState.warZoneCountryThisTurn = null;
    gameState.warZoneRollsThisTurn = 0;
    warZoneCombatRollsUsedThisTurn = 0;
    warZoneIsResolving = false;
    console.log(`Declaring war on ${country.id}`);

    // Slowly pan and zoom into the target country
    map.flyTo(country.coords, 7, {
        duration: 2.5,
        easeLinearity: 0.25
    });

    // Wait for the camera to finish moving before launching the barrage
    setTimeout(() => {
        animateAttack(country, () => {
            gameState.diplomacy[country.id] = 'war';
            saveState(); // persist war declaration to server
            updateLabels(); // this will also renderCountryList() giving us the new ⚔️ marker
        });
    }, 2500);
}

function offerPeace(country) {
    if (!country || country.id === 'israel') return;
    if (gameState.warDeclaredThisTurn || gameState.diplomacy[country.id] === 'peace') return;

    gameState.warDeclaredThisTurn = true;
    gameState.warZoneCountryThisTurn = null;
    gameState.warZoneRollsThisTurn = 0;
    warZoneCombatRollsUsedThisTurn = 0;
    warZoneIsResolving = false;
    gameState.diplomacy[country.id] = 'peace';
    console.log(`Offering peace to ${country.id}`);
    saveState();
    updateLabels();
}

function animateAttack(targetCountry, callback) {
    const israel = countries.find(c => c.id === 'israel');
    const startPoint = map.latLngToLayerPoint(israel.coords);
    const endPoint = map.latLngToLayerPoint(targetCountry.coords);
    
    const isBordering = ['egypt', 'jordan', 'syria', 'lebanon', 'gaza_strip'].includes(targetCountry.id);
    
    // Top-down tank SVG facing right natively
    const tankSvg = `<svg viewBox="0 0 100 100" width="28" height="28" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="20" width="50" height="60" fill="#2d4a22" rx="5"/>
      <rect x="15" y="15" width="60" height="15" fill="#1b2e14" rx="2" />
      <rect x="15" y="70" width="60" height="15" fill="#1b2e14" rx="2" />
      <rect x="45" y="47" width="40" height="6" fill="#14220f" />
      <circle cx="45" cy="50" r="15" fill="#3f6630" />
    </svg>`;
    
    // Core payload - Missiles and Jets are fast
    const projectiles = [
        { isSvg: false, content: '🚀', speed: 2000, emojiOffset: 45 },
        { isSvg: false, content: '🚀', speed: 2000, emojiOffset: 45 },
        { isSvg: false, content: '🛩️', speed: 2200, emojiOffset: 45 },
        { isSvg: false, content: '🛩️', speed: 2200, emojiOffset: 45 }
    ];
    
    // Add slower moving tanks and soldiers if there is a land border
    if (isBordering) {
        projectiles.push(
            { isSvg: true, content: tankSvg, speed: 3500, emojiOffset: 0 },
            { isSvg: true, content: tankSvg, speed: 3500, emojiOffset: 0 },
            { isSvg: true, content: tankSvg, speed: 3800, emojiOffset: 0 },
            { isSvg: false, content: '🪖', speed: 4500, emojiOffset: 0 },
            { isSvg: false, content: '🪖', speed: 4500, emojiOffset: 0 },
            { isSvg: false, content: '🪖', speed: 4800, emojiOffset: 0 },
            { isSvg: false, content: '🪖', speed: 4800, emojiOffset: 0 }
        );
    }

    // Trajectory angle math
    const dx = endPoint.x - startPoint.x;
    const dy = endPoint.y - startPoint.y;
    const angle = Math.atan2(dy, dx) * (180 / Math.PI);
    
    let maxSpeed = 0;
    
    projectiles.forEach((p, index) => {
        if (p.speed > maxSpeed) maxSpeed = p.speed;
        
        setTimeout(() => {
            const el = L.DomUtil.create('div', 'attack-emoji');
            if (p.isSvg) el.innerHTML = p.content;
            else el.textContent = p.content;
            
            const rotation = angle + p.emojiOffset;
            
            el.style.left = `${startPoint.x}px`;
            el.style.top = `${startPoint.y}px`;
            el.style.transform = `rotate(${rotation}deg) scale(0)`;
            el.style.transition = `left ${p.speed/1000}s linear, top ${p.speed/1000}s linear, transform 0.3s`;
            
            map.getPanes().overlayPane.appendChild(el);
            
            // Trigger layout reflow to process CSS transition
            el.getBoundingClientRect();
            
            el.style.transform = `rotate(${rotation}deg) scale(1)`;
            el.style.left = `${endPoint.x + (Math.random()*40-20)}px`;
            el.style.top = `${endPoint.y + (Math.random()*40-20)}px`;
            
            // Explode on impact
            setTimeout(() => {
                el.innerHTML = '💥';
                el.style.transform = `rotate(0deg) scale(2)`;
                setTimeout(() => el.remove(), 300);
            }, p.speed);
            
        }, index * 250); // Stagger launches
    });
    
    // Resolve callback when the last (slowest) projectile explodes
    setTimeout(() => {
        if(callback) callback();
    }, maxSpeed + (projectiles.length * 250) + 300);
}

async function restartGame() {
    const messages = {
        en: 'Are you sure you want to restart the game? All progress will be lost.',
        he: 'האם אתה בטוח שברצונך לאפס את המשחק? כל ההתקדמות תאבד.',
        ar: 'هل أنت متأكد أنك تريد إعادة تعيين اللعبة؟ ستفقد كل التقدم.'
    };
    
    if (confirm(messages[currentLanguage])) {
        try {
            const resp = await fetch('/api/reset-state', { method: 'POST', ...withCredentials });
            if (goToLoginIfUnauthorized(resp)) return;
            if (resp.ok) {
                const data = await resp.json();
                gameState = data.state;
                ensureTurnActionFields();
                warZoneCombatRollsUsedThisTurn = Number(gameState.warZoneRollsThisTurn) || 0;
                warZoneIsResolving = false;
                console.log('Game state reset successfully.');
                
                // Show newspaper again
                updateNewspaper();
                const newspaper = document.getElementById('newspaper-overlay');
                newspaper.style.display = 'flex';
                setTimeout(() => newspaper.style.opacity = '1', 10);
                
                // Refresh map and panel
                updateLabels();
                
                // Zoom back to default view
                map.flyTo(middleEastCenter, initialZoom, { duration: 1.5 });
            }
        } catch (e) {
            console.error('Failed to reset game:', e);
            alert('Error resetting game.');
        }
    }
}

document.getElementById('end-turn-btn').addEventListener('click', endTurn);
document.getElementById('restart-game-btn').addEventListener('click', restartGame);
document.getElementById('logout-btn').addEventListener('click', logout);
const soundToggleBtn = document.getElementById('sound-toggle-btn');
if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        toggleSoundEnabled();
    });
}
updateSoundToggleButton();
// -----------------------------------------------

// --- Init: Load state from server then boot the game ---
async function init() {
    try {
        const serverOk = await isAppServerReachable();
        if (!serverOk) {
            const hint = window.location.protocol === 'file:'
                ? 'Do not open index.html as a file. Run `npm start` and open http://localhost:3000'
                : 'Run `npm start` in the project folder and open http://localhost:3000 (not a static-only server on another port).';
            console.error('Game API not reachable.', hint);
            alert(hint);
            return;
        }
        await loadCurrentUser();
        const resp = await fetch('/api/game-state', withCredentials);
        if (resp.status === 401) {
            window.location.href = '/login';
            return;
        }
        if (resp.ok) {
            const serverState = await resp.json();
            gameState.turn = serverState.turn;
            gameState.warDeclaredThisTurn = serverState.warDeclaredThisTurn;
            gameState.warZoneRollsThisTurn = serverState.warZoneRollsThisTurn || 0;
            gameState.warZoneCountryThisTurn = serverState.warZoneCountryThisTurn || null;
            gameState.forceBlocks = serverState.forceBlocks || {};
            gameState.diplomacy = serverState.diplomacy;
            ensureTurnActionFields();
            warZoneCombatRollsUsedThisTurn = Number(gameState.warZoneRollsThisTurn) || 0;
            console.log('Game state loaded from server:', gameState);
        }
    } catch (e) {
        console.warn('Session or game load failed; sending you to login.', e);
        window.location.href = '/login';
        return;
    }
    updateLabels();
}

init();

// Restrict navigation to roughly the Middle East area
const southWest = L.latLng(10.0, 25.0);
const northEast = L.latLng(45.0, 65.0);
const bounds = L.latLngBounds(southWest, northEast);

map.setMaxBounds(bounds);
map.on('drag', function () {
    map.panInsideBounds(bounds, { animate: false });
});

// Pixel-offset war arrows must be rebuilt after zoom/pan.
map.on('zoomend moveend', () => {
    updateWarArrows();
});

// --- Draggable Panel ---
const listPanel = document.getElementById('country-list-panel');
const panelTitle = document.getElementById('panel-title');

L.DomEvent.disableClickPropagation(listPanel);
L.DomEvent.disableScrollPropagation(listPanel);

document.addEventListener('click', (event) => {
    if (!contextMenu.contains(event.target)) {
        closeContextMenuImmediately();
    }
});

let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
panelTitle.onmousedown = function dragMouseDown(e) {
    e.preventDefault();
    pos3 = e.clientX;
    pos4 = e.clientY;
    document.onmouseup = closeDragElement;
    document.onmousemove = elementDrag;
};

function elementDrag(e) {
    e.preventDefault();
    pos1 = pos3 - e.clientX;
    pos2 = pos4 - e.clientY;
    pos3 = e.clientX;
    pos4 = e.clientY;
    listPanel.style.top = (listPanel.offsetTop - pos2) + "px";
    listPanel.style.left = (listPanel.offsetLeft - pos1) + "px";
    listPanel.style.right = "auto";
}

function closeDragElement() {
    document.onmouseup = null;
    document.onmousemove = null;
}

console.log("Game Board Initialized: Leaflet 2D Map");
