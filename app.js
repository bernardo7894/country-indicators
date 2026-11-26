/**
 * Country Indicators Explorer - Interactive Visualization Logic
 * Handles data parsing, state management, and visualization rendering.
 */

// Configuration & Constants
const FILES = {
    gdpCurrent: 'API_NY.GDP.PCAP.CD_DS2_en_csv_v2_174336.csv',
    gdpConstant: 'API_NY.GDP.PCAP.KD_DS2_en_csv_v2_141.csv',
    pppCurrent: 'API_NY.GDP.PCAP.PP.CD_DS2_en_csv_v2_138.csv',
    pppConstant: 'API_NY.GDP.PCAP.PP.KD_DS2_en_csv_v2_1423.csv',
    lifeExpectancy: 'life_expectancy.csv',
    population: 'population.csv',
    hdi: 'hdi_components.csv'
};

const STATE_FILES = {
    gdpCurrent: 'US_States_GDP_PC_Current.csv',
    gdpConstant: 'US_States_GDP_PC_Constant.csv',
    pppCurrent: 'US_States_PPP_PC_Current.csv',
    pppConstant: 'US_States_PPP_PC_Constant.csv',
    lifeExpectancy: 'US_States_Life_Expectancy.csv',
    population: 'US_States_Population.csv'
};

const COLORS = {
    light: ['#315ad3', '#008269', '#be502e', '#8f45b0', '#9d6800', '#157e9a', '#bd3977', '#536987', '#5e791c', '#876142'],
    dark: ['#9db6ff', '#54d4b1', '#ff9980', '#dda3ff', '#f5c471', '#69d1ec', '#ff9bca', '#a8becf', '#c5df81', '#e5b393']
};

const DEFAULT_COUNTRY_CODES = ['USA', 'CHN', 'IND', 'DEU', 'BRA'];
const DEFAULT_STATE_CODES = [
    'USA_ST_CALIFORNIA',
    'USA_ST_TEXAS',
    'USA_ST_NEW_YORK',
    'USA_ST_FLORIDA',
    'USA_ST_WASHINGTON'
];

const FULL_YEAR_START = 1960;
const FULL_YEAR_END = 2025;

const AGGREGATE_CODES = new Set([
    'AFE', 'AFW', 'ARB', 'CEB', 'CSS', 'EAP', 'EAR', 'EAS', 'ECA', 'ECS',
    'EMU', 'EUU', 'FCS', 'HIC', 'HPC', 'IBD', 'IBT', 'IDA', 'IDB', 'IDX',
    'INX', 'LAC', 'LCN', 'LDC', 'LIC', 'LMC', 'LMY', 'LTE', 'MEA', 'MIC',
    'MNA', 'NAC', 'OED', 'OSS', 'PRE', 'PSS', 'PST', 'SAS', 'SSA', 'SSF', 'SST',
    'TEA', 'TEC', 'TLA', 'TMN', 'TSA', 'TSS', 'UMC', 'WLD'
]);



const HDI_METRICS = {
    hdi: {
        label: 'Human Development Index',
        yAxis: 'Index',
        format: 'index'
    },
    hdi_life_expectancy: {
        label: 'Life expectancy (HDI)',
        yAxis: 'Years',
        format: 'years'
    },
    hdi_expected_schooling: {
        label: 'Expected years of schooling',
        yAxis: 'Years',
        format: 'years'
    },
    hdi_mean_schooling: {
        label: 'Mean years of schooling',
        yAxis: 'Years',
        format: 'years'
    },
    hdi_gni_per_capita: {
        label: 'GNI per capita (PPP)',
        yAxis: '2021 PPP $',
        format: 'currency'
    }
};

const HDI_METRIC_KEYS = Object.keys(HDI_METRICS);

const MAP_COLOR_RAMPS = {
    sequential: ['#edf8ff', '#b5d6fa', '#6a9ae8', '#315cc6', '#172b72'],
    hdi: ['#fff0e0', '#f4c997', '#d48655', '#a45147', '#632d47'],
    health: ['#e7fcf1', '#a9e4cb', '#59b89e', '#237f70', '#124d4e'],
    education: ['#f6efff', '#d6bdef', '#ad82d5', '#7847a1', '#44295f'],
    population: ['#fff5df', '#f4ce85', '#d19a3b', '#946221', '#613b1e'],
    diverging: ['#9d253a', '#df8090', '#fff7ed', '#77b8cd', '#194c83']
};

const MAP_WIDTH = 1000;
const MAP_HEIGHT = 560;
const MAP_SIMPLIFY_TOLERANCE = 1.8;
const MAP_MIN_RING_SIZE = 1.1;

const GEOJSON_URL = 'https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson';
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// App State
const state = {
    gdpData: {},
    pppData: {},
    rawData: {
        gdpCurrent: {},
        gdpConstant: {},
        gdpCurrentTotal: {},
        gdpConstantTotal: {},
        pppCurrent: {},
        pppConstant: {},
        hdi: {},
        hdi_life_expectancy: {},
        hdi_expected_schooling: {},
        hdi_mean_schooling: {},
        hdi_gni_per_capita: {},
        lifeExpectancy: {},
        population: {}
    },
    lifeExpectancyData: {},
    populationData: {},
    countries: [],
    countryCodes: new Set(),
    subdivisionCodes: new Set(),
    selectedCountries: [],
    selectionsByScope: new Map(),
    hiddenSeries: new Set(),
    entityScope: 'countries',
    chartScope: 'countries',
    currentView: 'gdp', // 'gdp', 'ppp', 'compare', 'ratio', 'map'
    priceType: 'constant', // 'current', 'constant'
    gdpMode: 'per_capita', // 'per_capita', 'total'
    hdiMetric: 'hdi',
    yearPreference: { period: 25, start: null, end: null },
    yearStart: 2001,
    yearEnd: FULL_YEAR_END,
    mapYear: FULL_YEAR_END,
    mapYearPreference: null,
    mapMetric: 'gdp',
    chart: null,
    geoData: null,
    mapLoading: null,
    mapFailed: false,
    mapGeometry: null,
    currentMap: null,
    hoveredMapPath: null,
    mapPointerFrame: null,
    mapPointerPosition: null,
    mapStyleColors: null,
    isPlaying: false,
    playInterval: null
};

// ============================================
// Initialization
// ============================================

applyTheme();
document.addEventListener('DOMContentLoaded', async () => {
    document.getElementById('retryLoad').addEventListener('click', () => location.reload());
    try {
        await init();
    } catch (error) {
        console.error('Initialization failed:', error);
        document.getElementById('loadMessage').textContent = 'Indicator data is unavailable. Reload the page to try again.';
        document.getElementById('retryLoad').hidden = false;
    }
});

function updateActiveData() {
    const gdpPerCapitaData = getPriceType() === 'current' ?
        state.rawData.gdpCurrent :
        state.rawData.gdpConstant;
    const gdpTotalData = getPriceType() === 'current' ?
        state.rawData.gdpCurrentTotal :
        state.rawData.gdpConstantTotal;
    const useTotalGdp = isTotalGdp();

    state.gdpData = useTotalGdp ? (gdpTotalData || gdpPerCapitaData) : gdpPerCapitaData;

    if (getPriceType() === 'current') {
        state.pppData = state.rawData.pppCurrent;
    } else {
        state.pppData = state.rawData.pppConstant;
    }
    state.lifeExpectancyData = state.rawData.lifeExpectancy;
    state.populationData = state.rawData.population;
}

function isTotalGdp() {
    return state.gdpMode === 'total' && state.currentView === 'gdp';
}

function getPriceType() {
    return getActiveMetric() === 'ratio' ? 'current' : state.priceType;
}

async function fetchText(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Could not load ' + url + ' (' + response.status + ')');
    return response.text();
}

async function init() {
    const nationalFiles = Object.entries(FILES);
    const stateFiles = Object.entries(STATE_FILES);
    const [nationalCsv, stateCsv] = await Promise.all([
        Promise.all(nationalFiles.map(([, url]) => fetchText(url))),
        Promise.all(stateFiles.map(([, url]) => fetchText(url)))
    ]);

    nationalFiles.forEach(([key], index) => {
        const csv = nationalCsv[index];
        if (key === 'hdi') {
            Object.assign(state.rawData, parseHDIComponentsCSV(csv));
        } else {
            state.rawData[key] = parseCSV(csv);
        }
        if (!Object.keys(state.rawData[key]).length) throw new Error('No rows found for ' + key);
    });

    state.countryCodes = new Set([
        ...Object.values(state.rawData).flatMap(dataset => Object.keys(dataset))
    ].filter(code => !AGGREGATE_CODES.has(code)));

    stateFiles.forEach(([key], index) => mergeStateData(stateCsv[index], key));
    state.rawData.gdpCurrentTotal = buildTotalGdpData(state.rawData.gdpCurrent, state.rawData.population);
    state.rawData.gdpConstantTotal = buildTotalGdpData(state.rawData.gdpConstant, state.rawData.population);

    loadSettings();
    syncScope('countries');
    setupEventListeners();
    setupCountrySearch();
    setupGlobalRankingsListeners();
    setupDataTableSorting();
    updateHeaderStats();
    refreshView();
    document.getElementById('loadingOverlay').hidden = true;
}

function readPreference(key) {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

function storePreference(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch {
        // The explorer remains usable when browser storage is unavailable.
    }
}

function loadSettings() {
    const saved = readPreference('country_indicators_year_range');
    if (saved) {
        try {
            const { period, start, end } = JSON.parse(saved);
            state.yearPreference = { period, start, end };
            return;
        } catch {
            // Fall back to the previous storage format or to the defaults.
        }
    }
    const start = Number(readPreference('gdp_explorer_year_start'));
    const end = Number(readPreference('gdp_explorer_year_end'));
    if (start >= FULL_YEAR_START && end > start && end <= 2024) {
        state.yearPreference = { period: null, start, end: end === 2024 ? null : end };
    }
}

function saveSettings() {
    storePreference('country_indicators_year_range', JSON.stringify(state.yearPreference));
}

function applyTheme() {
    const saved = readPreference('theme');
    const isDark = saved ? saved === 'dark' : prefersDark.matches;
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
    document.getElementById('themeToggle').setAttribute('aria-pressed', String(isDark));
}

function colorForIndex(index) {
    const colors = COLORS[document.documentElement.dataset.theme];
    return colors[index % colors.length];
}

function createStateCode(name) {
    return 'USA_ST_' + normalizeCountryName(name).replaceAll(' ', '_').toUpperCase();
}

function mergeStateData(csvText, targetKey) {
    const lines = csvText.trim().split('\n');
    const header = lines[0].split(',').map(h => h.trim());
    const years = header.slice(1);

    const target = state.rawData[targetKey];

    for (let i = 1; i < lines.length; i++) {
        // Handle "State Name",Val1,Val2... format
        const line = lines[i];
        if (!line.trim()) continue;

        const parts = parseCSVLine(line);

        if (parts.length < 2) continue;

        const name = parts[0];
        if (normalizeCountryName(name) === 'united states') continue;
        const values = {};

        // Generate a unique ID for state to convert mixing with Country Codes
        const code = createStateCode(name);

        for (let y = 0; y < years.length; y++) {
            const valIdx = y + 1;
            if (valIdx < parts.length) {
                const val = parts[valIdx];
                const value = Number.parseFloat(val);
                if (Number.isFinite(value)) values[years[y]] = value;
            }
        }

        target[code] = {
            name,
            values,
            type: 'subdivision',
            scopeLabel: 'U.S. state',
            parentCode: 'USA'
        };
        state.subdivisionCodes.add(code);
    }
}


// ============================================
// Data Parsing
// ============================================

// Robust CSV Line Parser (handles quotes and commas correctly)
function parseCSVLine(line) {
    const parts = [];
    let current = '';
    let inQuote = false;

    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
            inQuote = !inQuote;
        } else if (char === ',' && !inQuote) {
            parts.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    parts.push(current.trim());
    return parts.map(p => p.replace(/^"|"$/g, '').trim()); // Strip outer quotes
}

function parseCSV(csvText) {
    const lines = csvText.trim().split('\n');
    const data = {};

    // Header is on line 5 (index 4)
    const headerLine = lines[4];
    if (!headerLine) return data;

    const headers = parseCSVLine(headerLine);
    const startYearIdx = headers.findIndex(h => h.trim() === '1960');

    if (startYearIdx === -1) return data;

    for (let i = 5; i < lines.length; i++) {
        const line = lines[i];
        if (!line.trim()) continue;

        const parts = parseCSVLine(line);
        if (parts.length < 5) continue;

        const name = parts[0];
        const code = parts[1];
        const values = {};

        for (let j = startYearIdx; j < parts.length; j++) {
            const year = headers[j];
            if (!year || isNaN(year.trim())) continue;

            const val = parseFloat(parts[j]);
            values[year.trim()] = isNaN(val) ? null : val;
        }

        data[code] = { name, values, type: AGGREGATE_CODES.has(code) ? 'aggregate' : 'country' };
    }

    return data;
}



function parseHDIComponentsCSV(csvText) {
    const lines = csvText.trim().split('\n');
    const datasets = HDI_METRIC_KEYS.reduce((acc, metric) => {
        acc[metric] = {};
        return acc;
    }, {});

    if (lines.length < 2) return datasets;

    const headers = parseCSVLine(lines[0]);
    const codeIndex = headers.indexOf('Country Code');
    const nameIndex = headers.indexOf('Country Name');

    const metricYearColumns = HDI_METRIC_KEYS.reduce((acc, metric) => {
        const prefix = `${metric}_`;
        acc[metric] = headers
            .map((header, index) => {
                if (!header.startsWith(prefix)) return null;
                const year = header.slice(prefix.length);
                return /^\d{4}$/.test(year) ? { year, index } : null;
            })
            .filter(Boolean);
        return acc;
    }, {});

    for (let i = 1; i < lines.length; i++) {
        const line = lines[i];
        if (!line.trim()) continue;

        const parts = parseCSVLine(line);
        const code = (parts[codeIndex] || '').trim();
        const name = (parts[nameIndex] || code).trim();
        if (!code || !name) continue;

        HDI_METRIC_KEYS.forEach(metric => {
            const values = {};
            metricYearColumns[metric].forEach(({ year, index }) => {
                const raw = parts[index];
                const value = parseFloat(raw);
                values[year] = raw && raw !== '..' && !isNaN(value) ? value : null;
            });

            datasets[metric][code] = { name, values };
        });
    }

    return datasets;
}



function buildTotalGdpData(gdpPerCapitaData, populationData) {
    const totalData = {};

    Object.keys(gdpPerCapitaData).forEach(code => {
        const gdpCountry = gdpPerCapitaData[code];
        const popCountry = populationData[code];
        const values = {};

        Object.keys(gdpCountry.values).forEach(year => {
            const gdpVal = gdpCountry.values[year];
            const popVal = popCountry?.values?.[year];
            values[year] = (gdpVal !== null && gdpVal !== undefined && popVal !== null && popVal !== undefined) ?
                (gdpVal * popVal) :
                null;
        });

        totalData[code] = {
            name: gdpCountry.name,
            values,
            type: gdpCountry.type,
            scopeLabel: gdpCountry.scopeLabel,
            parentCode: gdpCountry.parentCode
        };
    });

    return totalData;
}

function isCountryCode(code) {
    return state.countryCodes.has(code);
}

function isSubdivisionCode(code) {
    return state.subdivisionCodes.has(code);
}

function isHdiMetric(metric) {
    return Object.prototype.hasOwnProperty.call(HDI_METRICS, metric);
}

function getActiveMetric(view = state.currentView) {
    if (view === 'compare') return 'gdp';
    if (view === 'hdi') return state.hdiMetric;
    if (view === 'map') return state.mapMetric;
    return view;
}

function getMetricYears(metric = getActiveMetric()) {
    const series = isHdiMetric(metric) ? state.rawData[metric] : {
        gdp: state.gdpData,
        growth: state.gdpData,
        ppp: state.pppData,
        ratio: state.rawData.gdpCurrent,
        life_expectancy: state.lifeExpectancyData,
        population: state.populationData
    }[metric];
    const available = new Set();
    for (const code of getSelectableCodesForScope()) {
        for (const year of Object.keys(series[code]?.values || {}).map(Number)) {
            if (available.has(year) || year < FULL_YEAR_START) continue;
            const value = state.currentView === 'map' && metric === 'growth' ?
                getFiveYearGrowth(code, year) : getMetricValue(code, year, metric);
            if (Number.isFinite(value)) available.add(year);
        }
    }
    return [...available].sort((a, b) => a - b);
}

function setYearOptions(id, years, value) {
    const select = document.getElementById(id);
    select.replaceChildren(...years.map(year => new Option(year, year)));
    select.value = value;
    select.disabled = years.length < 2;
}

function syncYearControls() {
    const years = getMetricYears();
    const first = years[0] ?? FULL_YEAR_START;
    const latest = years.at(-1) ?? FULL_YEAR_END;

    if (state.currentView === 'map') {
        const previous = state.mapYearPreference ?? latest;
        state.mapYear = years.findLast(year => year <= previous) ?? first;
        setYearOptions('mapYear', years, state.mapYear);
        document.getElementById('playBtn').disabled = years.length < 2;
        return;
    }

    const { period, start, end } = state.yearPreference;
    state.yearEnd = years.findLast(year => year <= (end ?? latest)) ?? first;
    const desiredStart = period === 'all' ? first : period ? state.yearEnd - period + 1 : (start ?? first);
    state.yearStart = years.find(year => year >= desiredStart && year <= state.yearEnd) ?? state.yearEnd;
    setYearOptions('yearStart', years, state.yearStart);
    setYearOptions('yearEnd', years, state.yearEnd);
    document.querySelectorAll('[data-period]').forEach(button => {
        setPressed(button, button.dataset.period === String(period));
        button.disabled = years.length < 2;
    });
}

function getEntityMeta(code) {
    const source = state.rawData.gdpCurrent[code] || state.rawData.gdpConstant[code] ||
        state.rawData.pppCurrent[code] || state.rawData.pppConstant[code] ||
        state.rawData.lifeExpectancy[code] || state.rawData.population[code] || state.rawData.hdi[code];
    const type = isSubdivisionCode(code) ? 'subdivision' : 'country';
    return {
        code, name: source?.name || code, type,
        scopeLabel: type === 'subdivision' ? 'U.S. state' : 'Country or economy'
    };
}

function getSelectableCodesForScope(scope = state.entityScope) {
    if (scope === 'states') return [...state.subdivisionCodes];
    if (scope === 'all') return [...state.countryCodes, ...state.subdivisionCodes];
    return [...state.countryCodes];
}

function escapeHTML(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getDefaultCodesForScope(scope) {
    if (scope === 'states') return DEFAULT_STATE_CODES;
    if (scope === 'all') return [...DEFAULT_COUNTRY_CODES, ...DEFAULT_STATE_CODES.slice(0, 2)];
    return DEFAULT_COUNTRY_CODES;
}

function updateHeaderStats() {
    document.getElementById('countryCount').textContent = state.countryCodes.size;
    document.getElementById('subdivisionCount').textContent = state.subdivisionCodes.size;
    document.getElementById('yearRange').textContent = FULL_YEAR_START + '–' + FULL_YEAR_END;
}

function setupCountrySearch() {
    const input = document.getElementById('countrySearch');
    const dropdown = document.getElementById('countrySearchDropdown');
    const aliases = { us: 'USA', uk: 'GBR', southkorea: 'KOR', russia: 'RUS', turkey: 'TUR', vietnam: 'VNM',
        ivorycoast: 'CIV', egypt: 'EGY', czechrepublic: 'CZE', taiwan: 'TWN' };
    const searchKey = value => normalizeCountryName(value).replaceAll(' ', '');

    let selectedIndex = -1;

    function close() {
        dropdown.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        input.removeAttribute('aria-activedescendant');
        selectedIndex = -1;
    }

    function renderResults() {
        const query = searchKey(input.value);
        const matches = [];
        for (const place of state.countries) {
            if (state.selectedCountries.includes(place.code)) continue;
            const name = searchKey(place.name);
            const code = searchKey(place.code);
            if (!query || code === query || name.includes(query) || code.includes(query) || aliases[query] === place.code) {
                const score = code === query || name === query || aliases[query] === place.code ? 0 : name.startsWith(query) ? 1 : 2;
                matches.push({ place, score });
            }
        }
        matches.sort((a, b) => a.score - b.score);
        const options = matches.slice(0, 10).map(({ place }, index) => {
            const option = document.createElement('div');
            option.className = 'search-result-item';
            option.id = 'place-option-' + index;
            option.dataset.code = place.code;
            option.setAttribute('role', 'option');
            option.setAttribute('aria-selected', 'false');
            const name = document.createElement('span');
            const hint = document.createElement('span');
            name.textContent = place.name;
            hint.textContent = place.type === 'subdivision' ? 'U.S. state' : place.code;
            hint.className = 'search-result-code';
            option.append(name, hint);
            return option;
        });
        if (!options.length) {
            const message = document.createElement('div');
            message.className = 'search-no-results';
            message.setAttribute('role', 'status');
            message.textContent = query ? 'No new places match your search.' : 'All matching places have been added.';
            options.push(message);
        }
        dropdown.replaceChildren(...options);
        input.removeAttribute('aria-activedescendant');
        selectedIndex = -1;
        dropdown.hidden = false;
        input.setAttribute('aria-expanded', 'true');
    }

    function choose(option) {
        addCountryFromSearch(option.dataset.code);
        input.value = '';
        close();
    }

    input.addEventListener('focus', renderResults);
    input.addEventListener('click', () => { if (dropdown.hidden) renderResults(); });
    input.addEventListener('input', renderResults);
    input.addEventListener('blur', close);
    dropdown.addEventListener('pointerdown', event => {
        if (event.target.closest('[role="option"]')) event.preventDefault();
    });
    dropdown.addEventListener('click', event => {
        const option = event.target.closest('[role="option"]');
        if (option) choose(option);
    });
    input.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !dropdown.hidden) {
            event.preventDefault();
            close();
        }
        if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
            if (dropdown.hidden) renderResults();
            const options = [...dropdown.querySelectorAll('[role="option"]')];
            if (!options.length) return;
            event.preventDefault();
            const shift = event.key === 'ArrowDown' ? 1 : -1;
            selectedIndex = selectedIndex === -1 && shift === -1 ? options.length - 1 :
                Math.max(0, Math.min(selectedIndex + shift, options.length - 1));
            options.forEach((option, index) => {
                option.classList.toggle('selected', index === selectedIndex);
                option.setAttribute('aria-selected', String(index === selectedIndex));
            });
            input.setAttribute('aria-activedescendant', options[selectedIndex].id);
            options[selectedIndex].scrollIntoView({ block: 'nearest' });
        }
        if (event.key === 'Enter' && !dropdown.hidden) {
            const option = dropdown.querySelectorAll('[role="option"]')[Math.max(0, selectedIndex)];
            if (option) {
                event.preventDefault();
                choose(option);
            }
        }
    });
}

function setPressed(button, active) {
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
}

function syncScope(scope) {
    if (state.countries.length) state.selectionsByScope.set(state.entityScope, state.selectedCountries);
    state.entityScope = scope;
    const allowedCodes = new Set(getSelectableCodesForScope());
    state.selectedCountries = [...(state.selectionsByScope.get(scope) || getDefaultCodesForScope(scope))]
        .filter(code => allowedCodes.has(code));
    state.countries = [...allowedCodes].map(getEntityMeta).sort((a, b) => a.name.localeCompare(b.name));
    const search = document.getElementById('countrySearch');
    search.value = '';
    search.placeholder = {
        countries: 'Find a country…',
        states: 'Find a U.S. state…',
        all: 'Find a country or state…'
    }[scope];
}

function updateCountryChips() {
    const container = document.getElementById('selectedCountries');
    container.replaceChildren(...state.selectedCountries.map((code, index) => {
        const { name } = getEntityMeta(code);
        const chip = document.createElement('div');
        const remove = document.createElement('button');
        chip.className = 'country-chip';
        remove.textContent = '×';
        remove.setAttribute('aria-label', 'Remove ' + name);
        remove.addEventListener('click', () => {
            removeCountry(code);
            const buttons = container.querySelectorAll('button');
            (buttons[Math.min(index, buttons.length - 1)] || document.getElementById('countrySearch')).focus();
        });
        chip.append(createSeriesDot(colorForIndex(index)), document.createTextNode(name), remove);
        return chip;
    }));
    document.getElementById('clearSelection').disabled = state.selectedCountries.length === 0;
    document.getElementById('selectionStatus').textContent = state.selectedCountries.length + ' places selected';
    document.getElementById('exportData').disabled = state.selectedCountries.length === 0;
}

function createSeriesDot(color) {
    const dot = document.createElement('span');
    dot.className = 'series-dot';
    dot.style.setProperty('--series-color', color);
    dot.setAttribute('aria-hidden', 'true');
    return dot;
}

function setupEventListeners() {
    const filters = document.querySelector('.filters');
    const filterToggle = document.getElementById('toggleFilters');
    filterToggle.addEventListener('click', () => {
        const expanded = filters.classList.toggle('is-expanded');
        filterToggle.setAttribute('aria-expanded', String(expanded));
        filterToggle.textContent = expanded ? 'Hide filters' : 'Show filters';
    });

    document.querySelectorAll('[data-view]').forEach(button => {
        button.addEventListener('click', () => {
            if (state.currentView === button.dataset.view) return;
            if (state.isPlaying) togglePlay();
            state.currentView = button.dataset.view;
            refreshView();
        });
    });

    document.querySelectorAll('[data-scope]').forEach(button => {
        button.addEventListener('click', () => {
            state.chartScope = button.dataset.scope;
            refreshView();
        });
    });
    document.querySelectorAll('[data-price]').forEach(button => {
        button.addEventListener('click', () => {
            state.priceType = button.dataset.price;
            refreshView();
        });
    });
    document.querySelectorAll('[data-gdp-mode]').forEach(button => {
        button.addEventListener('click', () => {
            state.gdpMode = button.dataset.gdpMode;
            refreshView();
        });
    });

    document.getElementById('hdiMetricSelect').addEventListener('change', event => {
        state.hdiMetric = event.target.value;
        refreshView();
    });
    function changeYear(isStart) {
        let start = Number(document.getElementById('yearStart').value);
        let end = Number(document.getElementById('yearEnd').value);
        if (isStart) end = Math.max(start, end);
        else start = Math.min(start, end);
        state.yearPreference = { period: null, start, end };
        saveSettings();
        refreshView();
    }
    document.getElementById('yearStart').addEventListener('change', () => changeYear(true));
    document.getElementById('yearEnd').addEventListener('change', () => changeYear(false));
    document.querySelectorAll('[data-period]').forEach(button => {
        button.addEventListener('click', () => {
            state.yearPreference = { period: Number(button.dataset.period) || 'all', start: null, end: null };
            saveSettings();
            refreshView();
        });
    });

    document.getElementById('mapYear').addEventListener('change', event => {
        if (state.isPlaying) togglePlay();
        state.mapYear = state.mapYearPreference = Number(event.target.value);
        renderMap();
        updateInsights();
    });
    document.getElementById('playBtn').addEventListener('click', togglePlay);
    document.getElementById('retryMap').addEventListener('click', () => {
        state.mapFailed = false;
        renderMap();
    });

    document.getElementById('clearSelection').addEventListener('click', () => {
        state.selectedCountries = [];
        updateVisualization();
        document.getElementById('countrySearch').focus();
    });
    document.getElementById('resetFilters').addEventListener('click', () => {
        if (state.isPlaying) togglePlay();
        state.chartScope = 'countries';
        state.selectionsByScope.clear();
        state.selectedCountries = getDefaultCodesForScope('countries').filter(isCountryCode);
        state.entityScope = 'countries';
        syncScope('countries');
        state.priceType = 'constant';
        state.gdpMode = 'per_capita';
        state.hdiMetric = 'hdi';
        state.mapMetric = 'gdp';
        state.mapYearPreference = null;
        state.yearPreference = { period: 25, start: null, end: null };
        state.hiddenSeries.clear();
        rankingsSearchQuery = '';
        rankingsSortField = 'rank';
        rankingsSortAsc = true;
        document.getElementById('rankingSearch').value = '';
        saveSettings();
        refreshView();
    });

    document.getElementById('downloadChart').addEventListener('click', downloadChart);
    document.getElementById('resetZoom').addEventListener('click', () => {
        state.chart?.resetZoom?.();
        document.getElementById('resetZoom').hidden = true;
        document.getElementById('downloadChart').focus();
    });
    document.getElementById('exportData').addEventListener('click', exportToCSV);

    document.getElementById('themeToggle').addEventListener('click', () => {
        storePreference('theme', document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
        applyTheme();
        updateVisualization();
    });
    prefersDark.addEventListener('change', () => {
        applyTheme();
        updateVisualization();
    });
}

function refreshView() {
    const view = state.currentView;
    const isMap = view === 'map';
    const countryOnly = isMap || view === 'hdi';
    const scope = countryOnly ? 'countries' : state.chartScope;
    if (state.entityScope !== scope) syncScope(scope);

    const hidden = {
        scopeControl: countryOnly,
        chartYearControl: isMap,
        mapYearControl: !isMap,
        mapMetricControl: !isMap,
        hdiMetricControl: view !== 'hdi',
        priceControl: !['gdp', 'ppp', 'compare', 'growth'].includes(getActiveMetric()),
        gdpModeControl: view !== 'gdp',
        chartContainer: isMap,
        mapContainer: !isMap,
        dataTableContainer: isMap,
        globalRankingsContainer: !isMap
    };
    for (const [id, hide] of Object.entries(hidden)) document.getElementById(id).hidden = hide;
    const values = { view, scope, price: state.priceType, 'gdp-mode': state.gdpMode };
    for (const [attribute, value] of Object.entries(values)) {
        document.querySelectorAll('[data-' + attribute + ']').forEach(button => {
            setPressed(button, button.getAttribute('data-' + attribute) === value);
        });
    }
    document.getElementById('rankingMetric').value = state.mapMetric;
    document.getElementById('hdiMetricSelect').value = state.hdiMetric;
    document.getElementById('priceNote').textContent = state.priceType === 'constant' ?
        'Adjusted for inflation.' : 'Uses prices from each year.';

    updateActiveData();
    syncYearControls();
    updateVisualization();
}

function addCountryFromSearch(code) {
    if (state.selectedCountries.includes(code)) return;
    state.selectedCountries.push(code);
    state.hiddenSeries.delete(code);
    updateVisualization();
}

function removeCountry(code) {
    state.selectedCountries = state.selectedCountries.filter(selected => selected !== code);
    state.hiddenSeries.delete(code);
    updateVisualization();
}

function togglePlay() {
    const button = document.getElementById('playBtn');
    state.isPlaying = !state.isPlaying;
    button.querySelector('use').setAttribute('href', state.isPlaying ? '#icon-pause' : '#icon-play');
    button.querySelector('span').textContent = state.isPlaying ? 'Pause' : 'Play';
    if (!state.isPlaying) {
        clearInterval(state.playInterval);
        return;
    }

    const yearInput = document.getElementById('mapYear');
    const advance = () => {
        yearInput.selectedIndex = (yearInput.selectedIndex + 1) % yearInput.options.length;
        state.mapYear = state.mapYearPreference = Number(yearInput.value);
        renderMap();
        updateInsights();
    };
    advance();
    state.playInterval = setInterval(advance, 800);
}

// ============================================
// Visualization Rendering
// ============================================

function updateVisualization() {
    updateCountryChips();
    if (state.currentView === 'map') {
        renderMap();
    } else {
        renderChart();
        updateDataTable();
    }
    updateInsights();
}

function getMetricLabel(metric = state.currentView) {
    if (isHdiMetric(metric)) return HDI_METRICS[metric].label;
    return {
        gdp: isTotalGdp() ? 'Total GDP' : 'GDP per capita',
        ppp: 'GDP per capita (PPP)',
        compare: 'GDP vs. PPP per capita',
        ratio: 'Price level index',
        life_expectancy: 'Life expectancy at birth',
        population: 'Population',
        growth: state.currentView === 'map' ? 'GDP per capita growth over 5 years' : 'Annual GDP per capita growth'
    }[metric];
}

function getYAxisLabel(metric) {
    if (isHdiMetric(metric)) return HDI_METRICS[metric].yAxis;
    const current = getPriceType() === 'current';
    const hasStates = state.entityScope !== 'countries';
    const dollarLabel = current ? 'Current US$' : hasStates ? 'Constant 2017 US$' : 'Constant 2015 US$';
    return {
        gdp: dollarLabel,
        ppp: current ? 'Current international $' : 'Constant 2021 international $',
        compare: current ? 'Current US$ and international $' : dollarLabel + ' and constant 2021 international $',
        ratio: 'Current GDP divided by PPP',
        life_expectancy: 'Years',
        population: 'People',
        growth: current ? 'Nominal growth (%)' : 'Real growth (%)'
    }[metric];
}

function getChartContext(metric) {
    const sources = state.entityScope === 'all' ? 'World Bank and U.S. sources' :
        state.entityScope === 'states' ? (metric === 'life_expectancy' ? 'CDC / NCHS' : 'BEA') :
            (isHdiMetric(metric) ? 'UNDP' : 'World Bank');
    const years = state.yearStart === state.yearEnd ? String(state.yearStart) :
        state.yearStart + '–' + state.yearEnd;
    const units = state.entityScope === 'all' && ['gdp', 'compare'].includes(metric) && state.priceType === 'constant' ?
        'Constant US$ (2015 for economies, 2017 for states)' + (metric === 'compare' ? ' and 2021 international $' : '') :
        getYAxisLabel(metric);
    const details = [years, units, sources];
    if (state.entityScope !== 'countries' && ['ppp', 'ratio', 'compare'].includes(metric)) {
        details.push('State PPP uses regional prices');
    }
    return details.join(' · ');
}

function formatMetricValue(value, metric = state.currentView, options = {}) {
    if (value === null || value === undefined || isNaN(value)) return 'N/A';
    const compact = options.compact || false;

    if (isHdiMetric(metric)) {
        const format = HDI_METRICS[metric].format;
        if (format === 'index') return value.toFixed(3);
        if (format === 'years') return `${value.toFixed(1)} yrs`;
        if (format === 'currency') {
            return new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: 'USD',
                notation: compact ? 'compact' : 'standard',
                maximumFractionDigits: compact ? 1 : 0
            }).format(value);
        }
    }

    if (metric === 'ratio') return value.toFixed(3);
    if (metric === 'life_expectancy') return `${value.toFixed(1)} yrs`;
    if (metric === 'population') {
        return new Intl.NumberFormat('en-US', {
            notation: compact ? 'compact' : 'standard',
            maximumFractionDigits: compact ? 1 : 0
        }).format(value);
    }
    if (metric === 'growth') return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;

    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        notation: compact ? 'compact' : 'standard',
        maximumFractionDigits: compact ? 1 : 0
    }).format(value);
}

function getMetricValue(code, year, metric = state.currentView) {
    if (isHdiMetric(metric)) return state.rawData[metric]?.[code]?.values?.[year] ?? null;
    if (metric === 'ppp') return state.pppData[code]?.values?.[year] ?? null;
    if (metric === 'life_expectancy') return state.lifeExpectancyData[code]?.values?.[year] ?? null;
    if (metric === 'population') return state.populationData[code]?.values?.[year] ?? null;
    if (metric === 'ratio') {
        const gVal = state.rawData.gdpCurrent[code]?.values?.[year];
        const pVal = state.rawData.pppCurrent[code]?.values?.[year];
        return (gVal && pVal) ? gVal / pVal : null;
    }
    if (metric === 'growth') {
        const current = state.gdpData[code]?.values?.[year];
        const previous = state.gdpData[code]?.values?.[year - 1];
        return (current && previous) ? ((current - previous) / previous * 100) : null;
    }
    return state.gdpData[code]?.values?.[year] ?? null;
}

function getMetricPeriodChange(code, startYear, endYear, metric = state.currentView) {
    if (metric === 'growth') return getMetricValue(code, endYear, metric);
    const startValue = getMetricValue(code, startYear, metric);
    const endValue = getMetricValue(code, endYear, metric);
    return (startValue && endValue) ? ((endValue - startValue) / startValue * 100) : null;
}

function renderChart() {
    const canvas = document.getElementById('mainChart');
    const years = Array.from({ length: state.yearEnd - state.yearStart + 1 }, (_, index) => state.yearStart + index);
    const activeMetric = getActiveMetric();
    const comparison = state.currentView === 'compare';
    const datasets = state.selectedCountries.flatMap((code, index) => {
        const name = getEntityMeta(code).name;
        const color = colorForIndex(index);
        const metrics = comparison ? ['gdp', 'ppp'] : [activeMetric];
        return metrics.map(metric => {
            const data = years.map(year => getMetricValue(code, year, metric));
            return {
                code, name, metric, data,
                label: name + (comparison ? (metric === 'gdp' ? ' (USD)' : ' (PPP)') : ''),
                borderColor: color,
                backgroundColor: color,
                borderDash: comparison && metric === 'gdp' ? [6, 4] : [],
                borderWidth: 2,
                hidden: state.hiddenSeries.has(code),
                pointRadius: ({ dataIndex }) => Number.isFinite(data[dataIndex]) &&
                    !Number.isFinite(data[dataIndex - 1]) && !Number.isFinite(data[dataIndex + 1]) ? 3 : 0,
                pointHoverRadius: 5,
                spanGaps: false,
                tension: 0
            };
        }).filter(dataset => dataset.data.some(Number.isFinite));
    });

    document.getElementById('chartTitle').textContent = getMetricLabel(comparison ? 'compare' : activeMetric);
    document.getElementById('chartContext').textContent = getChartContext(comparison ? 'compare' : activeMetric);
    document.getElementById('resetZoom').hidden = true;

    state.chart?.destroy();
    state.chart = null;
    const empty = document.getElementById('chartEmpty');
    const unavailable = typeof Chart === 'undefined';
    empty.hidden = datasets.length > 0 && !unavailable;
    canvas.hidden = !empty.hidden;
    document.getElementById('downloadChart').disabled = !empty.hidden;
    document.getElementById('seriesGuide').hidden = !comparison || !empty.hidden;
    if (!empty.hidden) {
        empty.textContent = unavailable ? 'The chart could not load. You can still use the data table below.' :
            state.selectedCountries.length ? 'There are no observations for these places in the selected years.' :
                'Add a place to start comparing trends.';
        document.getElementById('chartSeries').replaceChildren();
        return;
    }

    renderChartSeries(datasets);
    const styles = getComputedStyle(document.documentElement);
    const theme = name => styles.getPropertyValue(name).trim();
    const showReset = () => { document.getElementById('resetZoom').hidden = false; };

    state.chart = new Chart(canvas, {
        type: 'line',
        data: { labels: years, datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: prefersReducedMotion.matches ? false : { duration: 180 },
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: theme('--chart-tooltip-bg'),
                    titleColor: theme('--chart-tooltip-text'),
                    bodyColor: theme('--chart-tooltip-text'),
                    padding: 12,
                    callbacks: {
                        label: context => context.dataset.label + ' · ' +
                            formatMetricValue(context.parsed.y, context.dataset.metric)
                    }
                },
                zoom: {
                    zoom: {
                        wheel: { enabled: true, modifierKey: 'ctrl' },
                        pinch: { enabled: true },
                        mode: 'x',
                        onZoomComplete: showReset
                    },
                    pan: { enabled: true, mode: 'x', modifierKey: 'shift', onPanComplete: showReset }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: theme('--chart-text'), maxTicksLimit: 10, maxRotation: 0 },
                    border: { color: theme('--chart-border') }
                },
                y: {
                    beginAtZero: ['gdp', 'ppp', 'population'].includes(activeMetric),
                    grid: { color: theme('--chart-grid') },
                    border: { display: false },
                    ticks: { color: theme('--chart-text'), maxTicksLimit: 8, padding: 7,
                        callback: value => formatAxisValue(value, activeMetric) }
                }
            }
        },
        plugins: [{
            id: 'chartBackground',
            beforeDraw({ ctx, width, height }) {
                ctx.save();
                ctx.globalCompositeOperation = 'destination-over';
                ctx.fillStyle = theme('--card');
                ctx.fillRect(0, 0, width, height);
                ctx.restore();
            }
        }]
    });
}

function renderChartSeries(datasets) {
    const places = new Map(datasets.map(dataset => [dataset.code, dataset]));
    const buttons = [...places].map(([code, { name, borderColor }]) => {
        const button = document.createElement('button');
        button.className = 'series-toggle';
        button.setAttribute('aria-pressed', String(!state.hiddenSeries.has(code)));
        button.append(createSeriesDot(borderColor), document.createTextNode(name));
        button.addEventListener('click', () => {
            const visible = state.hiddenSeries.delete(code);
            if (!visible) state.hiddenSeries.add(code);
            state.chart.data.datasets.forEach((dataset, index) => {
                if (dataset.code === code) state.chart.setDatasetVisibility(index, visible);
            });
            button.setAttribute('aria-pressed', String(visible));
            state.chart.update();
        });
        return button;
    });
    document.getElementById('chartSeries').replaceChildren(...buttons);
}

function formatAxisValue(value, metric) {
    if (metric === 'growth') return value + '%';
    if (['gdp', 'ppp', 'population', 'hdi_gni_per_capita'].includes(metric)) {
        return formatMetricValue(value, metric, { compact: true });
    }
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value);
}

// ============================================
// Map Logic
// ============================================

function normalizeCountryName(name) {
    return (name || '')
        .toString()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function resolveFeatureCountryCode(feature, countryCodeByName) {
    const rawCode = (feature?.properties?.['ISO3166-1-Alpha-3'] || '').trim();
    if (rawCode && rawCode !== '-99' && state.countryCodes.has(rawCode)) return rawCode;

    const countryName = feature?.properties?.name || feature?.properties?.ADMIN || '';
    return countryCodeByName.get(normalizeCountryName(countryName)) || null;
}

function renderMap() {
    const svg = document.getElementById('worldMap');
    const tooltip = document.getElementById('mapTooltip');
    const year = state.mapYear;
    const metric = state.mapMetric;
    document.getElementById('mapTitle').textContent = getMetricLabel(metric);
    tooltip.classList.remove('visible');

    const countryStats = buildMapCountryStats(year, metric).sort((a, b) => b.value - a.value);
    const counts = countryStats.length + (countryStats.length === 1 ? ' economy' : ' economies');
    const source = isHdiMetric(metric) ? 'UNDP' : 'World Bank';
    document.getElementById('mapContext').textContent = [year, counts, getYAxisLabel(metric), source].join(' · ');
    const ramp = getMapColorRamp(metric);
    const scale = createMapColorScale(countryStats.map(country => country.value), metric, ramp);
    updateMapLegend(scale.domain, metric, ramp);
    updateGlobalRankings(countryStats);

    if (!state.geoData) {
        loadMapGeometry();
        return;
    }

    svg.replaceChildren();
    svg.setAttribute('viewBox', '0 0 ' + MAP_WIDTH + ' ' + MAP_HEIGHT);
    state.hoveredMapPath = null;
    if (state.mapPointerFrame) cancelAnimationFrame(state.mapPointerFrame);
    state.mapPointerFrame = null;
    state.mapPointerPosition = null;
    state.mapStyleColors = getMapStyleColors();

    state.currentMap = {
        statsByCode: new Map(countryStats.map(country => [country.code, country])),
        rankMap: new Map(countryStats.map((country, index) => [country.code, index + 1])),
        year,
        metric
    };

    const geometry = getPreparedMapGeometry();
    const fragment = document.createDocumentFragment();
    fragment.appendChild(createSvgPath(geometry.oceanPath, 'map-ocean-shape'));
    geometry.graticulePaths.forEach(pathData => {
        fragment.appendChild(createSvgPath(pathData, 'map-graticule'));
    });

    geometry.countries.forEach(country => {
        const { code, name, pathData } = country;
        const stat = state.currentMap.statsByCode.get(code);
        const metricValue = stat?.value ?? null;

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', pathData);
        path.setAttribute('fill', scale.color(metricValue));
        path.setAttribute('data-code', code || '');
        path.setAttribute('data-name', name);
        path.setAttribute('fill-rule', 'evenodd');
        path.classList.add('map-country');
        path.style.cursor = code ? 'pointer' : 'default';

        applyMapPathStyle(path, code);
        fragment.appendChild(path);
    });

    svg.appendChild(fragment);
    setupMapPointerHandlers(svg, tooltip);
}

function loadMapGeometry() {
    if (state.mapLoading || state.mapFailed) return;
    const status = document.getElementById('mapStatus');
    const message = document.getElementById('mapMessage');
    const retry = document.getElementById('retryMap');
    status.hidden = false;
    retry.hidden = true;
    message.textContent = 'Loading map boundaries…';
    state.mapLoading = fetch(GEOJSON_URL, { signal: AbortSignal.timeout(12000) }).then(async response => {
        if (!response.ok) throw new Error('Map request returned ' + response.status);
        const data = await response.json();
        if (!data.features?.length) throw new Error('Map response contains no features');
        state.geoData = data;
        status.hidden = true;
        if (state.currentView === 'map') renderMap();
    }).catch(error => {
        console.warn('Could not load map boundaries:', error);
        state.geoData = null;
        state.mapGeometry = null;
        state.mapFailed = true;
        status.hidden = false;
        message.textContent = 'Map boundaries are unavailable. Use the country rankings below.';
        retry.hidden = false;
    }).finally(() => {
        state.mapLoading = null;
    });
}

function createSvgPath(pathData, className) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', pathData);
    path.classList.add(className);
    return path;
}

function setupMapPointerHandlers(svg, tooltip) {
    if (svg.dataset.pointerHandlers === 'ready') return;

    svg.addEventListener('pointerover', (e) => {
        const path = e.target.closest?.('.map-country');
        if (!path || path === state.hoveredMapPath) return;
        if (state.hoveredMapPath) {
            applyMapPathStyle(state.hoveredMapPath, state.hoveredMapPath.dataset.code);
        }
        state.hoveredMapPath = path;
        showMapTooltip(path, tooltip, e);
    });

    svg.addEventListener('pointermove', (e) => {
        if (!state.hoveredMapPath) return;
        state.mapPointerPosition = { x: e.clientX, y: e.clientY };
        if (state.mapPointerFrame) return;
        state.mapPointerFrame = requestAnimationFrame(() => {
            state.mapPointerFrame = null;
            if (!state.mapPointerPosition) return;
            positionMapTooltip(tooltip, state.mapPointerPosition.x, state.mapPointerPosition.y);
        });
    });

    svg.addEventListener('pointerout', (e) => {
        const path = e.target.closest?.('.map-country');
        if (!path || path !== state.hoveredMapPath) return;
        const relatedPath = e.relatedTarget?.closest?.('.map-country');
        if (relatedPath === path) return;
        applyMapPathStyle(path, path.dataset.code);
        state.hoveredMapPath = null;
        tooltip.classList.remove('visible');
    });

    svg.addEventListener('click', event => {
        const code = event.target.closest?.('.map-country')?.dataset.code;
        if (code) toggleCountryFromRankings(code);
    });

    svg.dataset.pointerHandlers = 'ready';
}

function showMapTooltip(path, tooltip, event) {
    const code = path.dataset.code;
    const currentMap = state.currentMap;
    const stat = currentMap?.statsByCode.get(code);
    const rank = currentMap?.rankMap.get(code);
    const metric = currentMap?.metric || state.mapMetric || 'gdp';
    const isSelected = code ? state.selectedCountries.includes(code) : false;
    const displayName = code ? getEntityMeta(code).name : path.dataset.name;

    applyMapPathStyle(path, code, true);
    const header = document.createElement('div');
    const name = document.createElement('strong');
    header.className = 'tooltip-header';
    name.textContent = displayName;
    header.append(name);
    if (rank) {
        const rankLabel = document.createElement('span');
        rankLabel.className = 'tooltip-rank';
        rankLabel.textContent = '#' + rank;
        header.append(rankLabel);
    }
    const value = document.createElement('p');
    value.textContent = getMetricLabel(metric) + ' · ' + formatMetricValue(stat?.value, metric);
    const hint = document.createElement('p');
    hint.className = 'tooltip-hint';
    hint.textContent = code ? (isSelected ? 'Select to remove' : 'Select to compare') : '';
    tooltip.replaceChildren(header, value, hint);
    tooltip.classList.add('visible');
    positionMapTooltip(tooltip, event.clientX, event.clientY);
}

function positionMapTooltip(tooltip, x, y) {
    const width = tooltip.offsetWidth;
    const height = tooltip.offsetHeight;
    const left = x + width + 20 <= window.innerWidth ? x + 12 : Math.max(6, x - width - 12);
    const top = y + height + 20 <= window.innerHeight ? y + 12 : Math.max(6, y - height - 12);
    tooltip.style.transform = 'translate3d(' + left + 'px, ' + top + 'px, 0)';
}

function getPreparedMapGeometry() {
    if (state.mapGeometry) return state.mapGeometry;

    const features = state.geoData.features.filter(isRenderableMapFeature);
    const project = createEqualEarthProjector(features, MAP_WIDTH, MAP_HEIGHT);
    const countryCodeByName = new Map(
        [...state.countryCodes]
            .map(code => [code, getEntityMeta(code)])
            .filter(([, country]) => country?.name)
            .map(([code, country]) => [normalizeCountryName(country.name), code])
    );
    const backdrop = buildMapBackdropPaths(project);

    const countries = features.map(feature => {
        const featureName = feature.properties.name || feature.properties.ADMIN || 'Unknown';
        const code = resolveFeatureCountryCode(feature, countryCodeByName);
        const pathData = generatePathData(feature.geometry, project);
        if (!pathData) return null;
        return {
            code,
            name: code ? getEntityMeta(code).name : featureName,
            pathData
        };
    }).filter(Boolean);

    state.mapGeometry = {
        countries,
        oceanPath: backdrop.oceanPath,
        graticulePaths: backdrop.graticulePaths
    };

    return state.mapGeometry;
}

function buildMapCountryStats(year, metric) {
    const rows = [];
    for (const code of state.countryCodes) {
        const value = getMapMetricValue(code, year, metric);
        if (!Number.isFinite(value)) continue;
        rows.push({
            code,
            name: getEntityMeta(code).name,
            value,
            gdp: getMetricValue(code, year, 'gdp'),
            ppp: getMetricValue(code, year, 'ppp'),
            growth: getFiveYearGrowth(code, year)
        });
    }
    return rows;
}

function getFiveYearGrowth(code, year) {
    const current = state.gdpData[code]?.values?.[year];
    const previous = state.gdpData[code]?.values?.[year - 5];
    return (current && previous) ? ((current - previous) / previous * 100) : null;
}

function getMapMetricValue(code, year, metric) {
    return metric === 'growth' ? getFiveYearGrowth(code, year) : getMetricValue(code, year, metric);
}

function createMapColorScale(values, metric, ramp) {
    const noDataColor = getComputedStyle(document.documentElement).getPropertyValue('--map-no-data').trim();
    const useLog = ['gdp', 'ppp', 'population', 'hdi_gni_per_capita'].includes(metric);
    const inputs = useLog ? values.filter(value => value > 0) : values;
    if (!inputs.length) return { domain: [], color: () => noDataColor };

    let min = Math.min(...inputs);
    let max = Math.max(...inputs);
    if (metric === 'growth') {
        max = Math.max(Math.abs(min), Math.abs(max));
        min = -max;
    }
    const transform = useLog ? Math.log : value => value;
    const low = transform(min);
    const high = transform(max);

    return {
        domain: [min, max],
        color(value) {
            if (!Number.isFinite(value) || (useLog && value <= 0)) return noDataColor;
            const position = low === high ? 0.5 : (transform(value) - low) / (high - low);
            return interpolateRamp(ramp, Math.max(0, Math.min(1, position)));
        }
    };
}

function updateMapLegend(domain, metric, ramp) {
    const minEl = document.getElementById('minValue');
    const maxEl = document.getElementById('maxValue');
    const gradient = document.querySelector('.gradient-bar');
    if (!minEl || !maxEl || !gradient) return;

    gradient.style.background = `linear-gradient(to right, ${ramp.join(', ')})`;

    if (!domain.length) {
        minEl.textContent = 'No data';
        maxEl.textContent = '';
        return;
    }

    const [min, max] = domain;
    minEl.textContent = formatMetricValue(min, metric, { compact: true });
    maxEl.textContent = formatMetricValue(max, metric, { compact: true });
}

function getMapColorRamp(metric) {
    if (metric === 'growth') return MAP_COLOR_RAMPS.diverging;
    if (metric === 'hdi') return MAP_COLOR_RAMPS.hdi;
    if (metric === 'life_expectancy' || metric === 'hdi_life_expectancy') return MAP_COLOR_RAMPS.health;
    if (metric === 'hdi_expected_schooling' || metric === 'hdi_mean_schooling') return MAP_COLOR_RAMPS.education;
    if (metric === 'population') return MAP_COLOR_RAMPS.population;
    return MAP_COLOR_RAMPS.sequential;
}

function interpolateRamp(colors, t) {
    const scaled = t * (colors.length - 1);
    const index = Math.floor(scaled);
    const nextIndex = Math.min(index + 1, colors.length - 1);
    const localT = scaled - index;
    return interpolateColor(colors[index], colors[nextIndex], localT);
}

function interpolateColor(start, end, t) {
    const a = hexToRgb(start);
    const b = hexToRgb(end);
    const mix = a.map((channel, index) => Math.round(channel + (b[index] - channel) * t));
    return `rgb(${mix[0]}, ${mix[1]}, ${mix[2]})`;
}

function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const value = parseInt(clean.length === 3 ? clean.split('').map(char => char + char).join('') : clean, 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function applyMapPathStyle(path, code, isHovered = false) {
    const selected = code ? state.selectedCountries.includes(code) : false;
    const colors = state.mapStyleColors || getMapStyleColors();

    path.style.stroke = selected ? colors.selected : (isHovered ? colors.hover : colors.stroke);
    path.style.strokeWidth = selected ? (isHovered ? '3' : '2') : (isHovered ? '1.5' : '0.55');
}

function getMapStyleColors() {
    const styles = getComputedStyle(document.documentElement);
    return {
        selected: styles.getPropertyValue('--map-selected').trim() || '#c05621',
        stroke: styles.getPropertyValue('--map-stroke').trim() || '#dedfe6',
        hover: '#ffffff'
    };
}

function isRenderableMapFeature(feature) {
    const countryName = feature.properties.name || feature.properties.ADMIN || 'Unknown';
    const isoCode = (feature.properties['ISO3166-1-Alpha-3'] || '').trim();
    return isoCode !== 'ATA' && normalizeCountryName(countryName) !== 'antarctica';
}

function createEqualEarthProjector(features, width, height) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    features.forEach(feature => {
        visitCoordinates(feature.geometry, coords => {
            const [x, y] = equalEarthRaw(coords[0], coords[1]);
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
        });
    });

    const padding = 28;
    const scale = Math.min((width - padding * 2) / (maxX - minX), (height - padding * 2) / (maxY - minY));
    const mapWidth = (maxX - minX) * scale;
    const mapHeight = (maxY - minY) * scale;
    const offsetX = (width - mapWidth) / 2;
    const offsetY = (height - mapHeight) / 2;

    return coords => {
        const [x, y] = equalEarthRaw(coords[0], coords[1]);
        return [
            offsetX + (x - minX) * scale,
            offsetY + (maxY - y) * scale
        ];
    };
}

function equalEarthRaw(lon, lat) {
    const A1 = 1.340264;
    const A2 = -0.081106;
    const A3 = 0.000893;
    const A4 = 0.003796;
    const M = Math.sqrt(3) / 2;
    const lambda = lon * Math.PI / 180;
    const phi = Math.max(-89.999, Math.min(89.999, lat)) * Math.PI / 180;
    const theta = Math.asin(M * Math.sin(phi));
    const theta2 = theta * theta;
    const theta6 = theta2 * theta2 * theta2;

    return [
        lambda * Math.cos(theta) / (M * (A1 + 3 * A2 * theta2 + theta6 * (7 * A3 + 9 * A4 * theta2))),
        theta * (A1 + A2 * theta2 + theta6 * (A3 + A4 * theta2))
    ];
}

function visitCoordinates(geometry, visitor) {
    if (!geometry) return "";
    if (geometry.type === 'Polygon') {
        geometry.coordinates.forEach(ring => ring.forEach(visitor));
    } else if (geometry.type === 'MultiPolygon') {
        geometry.coordinates.forEach(polygon => {
            polygon.forEach(ring => ring.forEach(visitor));
        });
    }
}

function buildMapBackdropPaths(project) {
    const boundary = [];
    for (let lon = -180; lon <= 180; lon += 5) boundary.push([lon, 84]);
    for (let lat = 84; lat >= -58; lat -= 5) boundary.push([180, lat]);
    for (let lon = 180; lon >= -180; lon -= 5) boundary.push([lon, -58]);
    for (let lat = -58; lat <= 84; lat += 5) boundary.push([-180, lat]);

    const graticulePaths = [];

    for (let lon = -150; lon <= 180; lon += 30) {
        const line = [];
        for (let lat = -60; lat <= 80; lat += 4) line.push([lon, lat]);
        graticulePaths.push(lineToPath(line, project, false));
    }

    for (let lat = -60; lat <= 60; lat += 30) {
        const line = [];
        for (let lon = -180; lon <= 180; lon += 4) line.push([lon, lat]);
        graticulePaths.push(lineToPath(line, project, false));
    }

    return {
        oceanPath: lineToPath(boundary, project, true),
        graticulePaths
    };
}

function lineToPath(points, project, closePath = false) {
    if (!points.length) return '';
    const projected = points.map(coords => {
        const [x, y] = project(coords);
        return `${x.toFixed(2)},${y.toFixed(2)}`;
    });
    return `M${projected.join('L')}${closePath ? 'Z' : ''}`;
}

function generatePathData(geometry, project) {
    if (!geometry) return "";

    const processRing = ring => {
        const points = simplifyProjectedRing(projectRing(ring, project));
        if (points.length < 3) return "";
        return pointsToPath(points, true);
    };

    if (geometry.type === "Polygon") {
        return geometry.coordinates.map(processRing).filter(Boolean).join(" ");
    } else if (geometry.type === "MultiPolygon") {
        return geometry.coordinates
            .map(polygon => polygon.map(processRing).filter(Boolean).join(" "))
            .filter(Boolean)
            .join(" ");
    }
    return "";
}

function projectRing(ring, project) {
    return ring.map(coords => project(coords));
}

function pointsToPath(points, closePath = false) {
    return `M${points.map(point => `${point[0].toFixed(1)},${point[1].toFixed(1)}`).join('L')}${closePath ? 'Z' : ''}`;
}

function simplifyProjectedRing(points) {
    if (points.length <= 4) return points;

    const openPoints = removeClosingPoint(points);
    if (openPoints.length <= 4 || isTinyRing(openPoints)) return openPoints;

    const distancePruned = simplifyRadialDistance(openPoints, MAP_SIMPLIFY_TOLERANCE * MAP_SIMPLIFY_TOLERANCE);
    const simplified = simplifyDouglasPeucker(distancePruned, MAP_SIMPLIFY_TOLERANCE * MAP_SIMPLIFY_TOLERANCE);
    return simplified.length >= 3 ? simplified : openPoints;
}

function removeClosingPoint(points) {
    const last = points[points.length - 1];
    const first = points[0];
    if (last && first && getSquaredDistance(first, last) < 0.01) {
        return points.slice(0, -1);
    }
    return points;
}

function isTinyRing(points) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    points.forEach(([x, y]) => {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
    });
    return (maxX - minX) < MAP_MIN_RING_SIZE && (maxY - minY) < MAP_MIN_RING_SIZE;
}

function simplifyRadialDistance(points, sqTolerance) {
    const simplified = [points[0]];
    let previous = points[0];

    for (let i = 1; i < points.length; i++) {
        if (getSquaredDistance(points[i], previous) > sqTolerance) {
            simplified.push(points[i]);
            previous = points[i];
        }
    }

    if (previous !== points[points.length - 1]) {
        simplified.push(points[points.length - 1]);
    }

    return simplified;
}

function simplifyDouglasPeucker(points, sqTolerance) {
    const length = points.length;
    if (length <= 2) return points;

    const markers = new Uint8Array(length);
    const stack = [[0, length - 1]];
    markers[0] = 1;
    markers[length - 1] = 1;

    while (stack.length) {
        const [first, last] = stack.pop();
        let maxSqDistance = 0;
        let index = 0;

        for (let i = first + 1; i < last; i++) {
            const sqDistance = getSquaredSegmentDistance(points[i], points[first], points[last]);
            if (sqDistance > maxSqDistance) {
                index = i;
                maxSqDistance = sqDistance;
            }
        }

        if (maxSqDistance > sqTolerance) {
            markers[index] = 1;
            stack.push([first, index], [index, last]);
        }
    }

    return points.filter((_, index) => markers[index]);
}

function getSquaredDistance(a, b) {
    const dx = a[0] - b[0];
    const dy = a[1] - b[1];
    return dx * dx + dy * dy;
}

function getSquaredSegmentDistance(point, start, end) {
    let x = start[0];
    let y = start[1];
    let dx = end[0] - x;
    let dy = end[1] - y;

    if (dx !== 0 || dy !== 0) {
        const t = ((point[0] - x) * dx + (point[1] - y) * dy) / (dx * dx + dy * dy);
        if (t > 1) {
            x = end[0];
            y = end[1];
        } else if (t > 0) {
            x += dx * t;
            y += dy * t;
        }
    }

    dx = point[0] - x;
    dy = point[1] - y;
    return dx * dx + dy * dy;
}

// ============================================
// Data Table & Insights
// ============================================

function updateDataTable() {
    const metric = getActiveMetric();
    const year = state.yearEnd;
    const isHdi = state.currentView === 'hdi';
    const startYear = state.yearStart;
    const isSelectionEmpty = state.selectedCountries.length === 0;
    const codes = isSelectionEmpty ? getSelectableCodesForScope() : state.selectedCountries;

    const metricColumns = isHdi ? {
        value: 'hdi',
        gdp: 'hdi_life_expectancy',
        ppp: 'hdi_expected_schooling',
        ratio: 'hdi_mean_schooling',
        growth: 'hdi_gni_per_capita'
    } : { value: metric, gdp: 'gdp', ppp: 'ppp', ratio: 'ratio', growth: 'growth' };
    const headings = isHdi ? {
        value: 'HDI', gdp: 'Life expectancy', ppp: 'Expected schooling',
        ratio: 'Mean schooling', growth: 'GNI per capita (PPP)'
    } : {
        value: getMetricLabel(metric), gdp: 'GDP per capita (USD)', ppp: 'GDP per capita (PPP)',
        ratio: 'Price level', growth: 'Change since ' + startYear
    };
    if (state.currentView === 'compare') headings.value = headings.gdp;

    const visibleFields = Object.keys(headings).filter(field => isHdi || field === 'value' || metric !== field);
    const table = document.getElementById('dataTable');
    const header = document.getElementById('tableHeaderTitle');
    const badge = document.createElement('span');
    badge.className = 'header-year';
    badge.textContent = year;
    const scopeLabel = { countries: 'Country overview', all: 'Country and state overview', states: 'U.S. state overview' };
    header.replaceChildren(isSelectionEmpty ? scopeLabel[state.entityScope] : 'Selected comparison', badge);
    for (const field of Object.keys(headings)) {
        const label = document.getElementById('header' + field[0].toUpperCase() + field.slice(1));
        label.textContent = headings[field];
        label.closest('th').hidden = !visibleFields.includes(field);
    }
    if (dataSortField !== 'name' && !visibleFields.includes(dataSortField)) {
        dataSortField = 'value';
        dataSortAsc = false;
    }
    setSortIndicators(table, dataSortField, dataSortAsc);

    const rows = codes.map(code => {
        const place = getEntityMeta(code);
        const row = { ...place };
        for (const [field, indicator] of Object.entries(metricColumns)) {
            row[field] = field === 'growth' && !isHdi ?
                (year > startYear ? getMetricPeriodChange(code, startYear, year, metric) : null) :
                getMetricValue(code, year, indicator);
        }
        return row;
    }).filter(row => !isSelectionEmpty || visibleFields.some(field => row[field] !== null));
    rows.sort((a, b) => compareValues(a[dataSortField], b[dataSortField], dataSortAsc));

    const body = table.tBodies[0];
    const selectedIndices = new Map(state.selectedCountries.map((code, index) => [code, index]));
    if (!rows.length) {
        showEmptyTable(body, visibleFields.length + 2, 'No observations are available for this year.');
        return;
    }
    body.replaceChildren(...rows.map(row => {
        const tr = document.createElement('tr');
        const place = document.createElement('span');
        const name = document.createElement('span');
        place.className = 'entity-cell';
        name.className = 'entity-name';
        name.textContent = row.name;
        if (!isSelectionEmpty) place.append(createSeriesDot(colorForIndex(selectedIndices.get(row.code))));
        place.append(name);
        if (state.entityScope === 'all') {
            const detail = document.createElement('small');
            detail.textContent = row.scopeLabel;
            detail.className = 'entity-meta';
            name.append(detail);
        }
        tr.insertCell().append(place);
        for (const field of visibleFields) {
            const cell = tr.insertCell();
            const value = row[field];
            cell.textContent = formatMetricValue(value, metricColumns[field], { compact: true });
            if (metricColumns[field] === 'growth' && value !== null) cell.className = value >= 0 ? 'positive' : 'negative';
            if (value !== null) cell.title = formatMetricValue(value, metricColumns[field]);
        }
        tr.insertCell().append(createComparisonButton(row, !isSelectionEmpty));
        return tr;
    }));
}

function compareValues(a, b, ascending) {
    if (typeof a === 'string') return ascending ? a.localeCompare(b) : b.localeCompare(a);
    if (a === null || b === null) return Number(a === null) - Number(b === null);
    return ascending ? a - b : b - a;
}

function showEmptyTable(body, columns, message) {
    body.replaceChildren();
    const cell = body.insertRow().insertCell();
    cell.colSpan = columns;
    cell.className = 'table-empty';
    cell.textContent = message;
}

function createComparisonButton(place, selected) {
    const button = document.createElement('button');
    button.className = selected ? 'compare-btn remove' : 'compare-btn add';
    button.textContent = selected ? '×' : '+';
    button.title = (selected ? 'Remove ' : 'Compare ') + place.name;
    button.setAttribute('aria-label', button.title);
    button.dataset.code = place.code;
    button.addEventListener('click', () => {
        const wrapper = button.closest('.table-wrapper');
        const index = Array.from(wrapper.querySelectorAll('.compare-btn')).indexOf(button);
        const scroll = { top: wrapper.scrollTop, left: wrapper.scrollLeft };
        toggleCountryFromRankings(place.code);
        const replacements = wrapper.querySelectorAll('.compare-btn');
        const next = [...replacements].find(candidate => candidate.dataset.code === place.code) ||
            replacements[Math.min(index, replacements.length - 1)] || wrapper;
        wrapper.scrollTo(scroll);
        next.focus({ preventScroll: true });
    });
    return button;
}

function updateInsights() {
    const content = document.getElementById('insightsContent');
    const topContainer = document.getElementById('topPerformers');
    const trendContainer = document.getElementById('growthTrends');

    if (state.selectedCountries.length < 1) {
        topContainer.textContent = 'Add places to see the highest values.';
        trendContainer.textContent = 'No places selected.';
        content.innerHTML = '<p>Select countries or states to see comparative insights and growth statistics.</p>';
        return;
    }

    const metric = getActiveMetric();
    const dataLabel = getMetricLabel(metric);
    const isMap = state.currentView === 'map';
    const endYear = isMap ? state.mapYear : state.yearEnd;
    const startYear = isMap ? endYear - 5 : state.yearStart;
    const yearSpan = endYear - startYear;
    document.getElementById('growthInsightTitle').textContent = metric === 'growth' ? 'GDP per capita growth' :
        isMap ? 'Five-year change' : 'Change over time';

    const countryStats = state.selectedCountries
        .map(code => {
            const meta = getEntityMeta(code);
            const endVal = isMap ? getMapMetricValue(code, endYear, metric) : getMetricValue(code, endYear, metric);
            const startVal = getMetricValue(code, startYear, metric);
            const growthPeriod = metric === 'growth' ? endVal :
                (yearSpan > 0 ? getMetricPeriodChange(code, startYear, endYear, metric) : null);
            const cagr = (endVal && startVal && yearSpan > 0) ?
                ((Math.pow(endVal / startVal, 1 / yearSpan) - 1) * 100) : null;

            return {
                code,
                name: meta.name,
                startVal,
                endVal,
                growthPeriod,
                cagr
            };
        })
        .filter(c => c.endVal !== null && c.endVal !== undefined)
        .sort((a, b) => b.endVal - a.endVal);

    if (countryStats.length === 0) {
        content.textContent = 'The selected places have no observations for ' + endYear + '.';
        topContainer.textContent = 'No observations in ' + endYear + '.';
        trendContainer.textContent = 'No change can be calculated.';
        return;
    }

    const leader = countryStats[0];
    let insightHTML = `
        <p><span class="insight-highlight">${escapeHTML(leader.name)}</span> leads on ${escapeHTML(dataLabel)} with
        <span class="insight-highlight">${formatMetricValue(leader.endVal, metric)}</span> in ${endYear}.</p>
    `;

    if (countryStats.length >= 2 && countryStats[1].endVal > 0 && metric !== 'growth') {
        const runnerUp = countryStats[1];
        const diff = ((leader.endVal - runnerUp.endVal) / runnerUp.endVal * 100).toFixed(1);
        insightHTML += `<p>That's <span class="insight-highlight">${diff}%</span> higher than ${escapeHTML(runnerUp.name)}.</p>`;
    }

    if (metric !== 'growth' && leader.growthPeriod !== null && leader.startVal) {
        const growthDir = leader.growthPeriod >= 0 ? 'rose' : 'fell';
        const growthText = Math.abs(leader.growthPeriod).toFixed(1) + '%';
        insightHTML += '<p>Its value ' + growthDir + ' by <span class="insight-highlight">' +
            growthText + '</span> from ' + startYear + ' to ' + endYear + '.</p>';
        if (Number.isFinite(leader.cagr) && yearSpan > 1) {
            insightHTML += `<p>Annualized change of <span class="insight-highlight">${leader.cagr >= 0 ? '+' : ''}${leader.cagr.toFixed(2)}%</span>.</p>`;
        }
    }

    content.innerHTML = insightHTML;

    topContainer.innerHTML = countryStats.slice(0, 3).map((item, i) => `
        <div class="performer-item">
            <span class="performer-rank">${i + 1}</span>
            <span class="performer-name">${escapeHTML(item.name)}</span>
            <span class="performer-value">${formatMetricValue(item.endVal, metric, { compact: true })}</span>
        </div>
    `).join('');

    const growthSorted = [...countryStats]
        .filter(c => c.growthPeriod !== null)
        .sort((a, b) => b.growthPeriod - a.growthPeriod);

    if (growthSorted.length > 0) {
        trendContainer.innerHTML = growthSorted.slice(0, 3).map(item => {
            const isPositive = item.growthPeriod >= 0;
            return `
                <div class="trend-item">
                    <span class="trend-name">${escapeHTML(item.name)}</span>
                    <span class="trend-value ${isPositive ? '' : 'negative'}">${isPositive ? '+' : ''}${item.growthPeriod.toFixed(1)}%</span>
                </div>
            `;
        }).join('');
    } else {
        trendContainer.innerHTML = '<div class="trend-item"><span class="trend-name">No growth data available</span></div>';
    }
}

// ============================================
// Utilities
// ============================================

function downloadChart() {
    if (!state.chart) return;
    state.chart.stop();
    state.chart.update('none');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const chartCanvas = state.chart.canvas;
    const styles = getComputedStyle(document.documentElement);
    const ratio = state.chart.currentDevicePixelRatio;
    const width = Math.max(640, state.chart.width + 40);
    const chartHeight = state.chart.height * (width - 40) / state.chart.width;
    const title = document.getElementById('chartTitle').textContent;
    const note = document.getElementById('chartContext').textContent;
    const visible = new Map();
    state.chart.data.datasets.forEach((dataset, index) => {
        if (state.chart.isDatasetVisible(index)) visible.set(dataset.name, dataset.borderColor);
    });

    ctx.font = '13px Inter, sans-serif';
    let x = 20;
    let y = 104 + chartHeight;
    const labels = Array.from(visible, ([name, color]) => {
        const size = ctx.measureText(name).width + 29;
        if (x + size > width - 20) {
            x = 20;
            y += 23;
        }
        const label = { name, color, x, y };
        x += size;
        return label;
    });

    const height = y + 20 + (state.currentView === 'compare' ? 20 : 0);
    canvas.width = Math.ceil(width * ratio);
    canvas.height = Math.ceil(height * ratio);
    ctx.scale(ratio, ratio);
    ctx.fillStyle = styles.getPropertyValue('--card').trim();
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = styles.getPropertyValue('--ink').trim();
    ctx.font = 'bold 26px Inter, sans-serif';
    ctx.fillText(title, 20, 39, width - 40);
    ctx.font = '13px Inter, sans-serif';
    ctx.fillText(note, 20, 62, width - 40);
    ctx.drawImage(chartCanvas, 20, 78, width - 40, chartHeight);
    const ink = ctx.fillStyle;
    for (const label of labels) {
        ctx.fillStyle = label.color;
        ctx.fillRect(label.x, label.y - 8, 8, 8);
        ctx.fillStyle = ink;
        ctx.fillText(label.name, label.x + 12, label.y);
    }
    if (state.currentView === 'compare') {
        ctx.fillText('Solid lines show PPP. Dashed lines show GDP in US dollars.', 20, y + 22);
    }

    const link = document.createElement('a');
    link.download = `country-indicators-${getActiveMetric()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
}

function exportToCSV() {
    const metric = getActiveMetric();
    const startYear = state.yearStart;
    const endYear = state.yearEnd;
    const columns = [
        'Entity',
        'Code',
        'Year',
        'Selected indicator (' + getMetricLabel(metric) + ')',
        'GDP_USD',
        'PPP_Intl',
        'Price_Level_Index',
        'HDI',
        'HDI_Life_Expectancy',
        'HDI_Expected_Schooling',
        'HDI_Mean_Schooling',
        'HDI_GNI_Per_Capita_2021_PPP'
    ];
    let csv = `${columns.map(csvEscape).join(',')}\n`;

    state.selectedCountries.forEach(code => {
        const meta = getEntityMeta(code);
        for (let y = startYear; y <= endYear; y++) {
            const gdp = state.gdpData[code]?.values?.[y] ?? '';
            const ppp = state.pppData[code]?.values?.[y] ?? '';
            const ratio = getMetricValue(code, y, 'ratio') ?? '';
            const row = [
                meta.name,
                code,
                y,
                getMetricValue(code, y, metric) ?? '',
                gdp,
                ppp,
                ratio,
                getMetricValue(code, y, 'hdi') ?? '',
                getMetricValue(code, y, 'hdi_life_expectancy') ?? '',
                getMetricValue(code, y, 'hdi_expected_schooling') ?? '',
                getMetricValue(code, y, 'hdi_mean_schooling') ?? '',
                getMetricValue(code, y, 'hdi_gni_per_capita') ?? ''
            ];
            csv += `${row.map(csvEscape).join(',')}\n`;
        }
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', `country_indicators_${metric}_export.csv`);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvEscape(value) {
    const text = String(value ?? '');
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// ============================================
// Global Rankings Table
// ============================================

let globalRankingsData = [];
let rankingsSortField = 'rank';
let rankingsSortAsc = true;
let rankingsSearchQuery = '';

function updateGlobalRankings(countryStats) {
    globalRankingsData = countryStats.map((country, index) => ({ ...country, rank: index + 1 }));
    document.getElementById('rankingYear').textContent = state.mapYear;
    renderGlobalRankings();
}

function renderGlobalRankings() {
    const table = document.getElementById('globalRankingsTable');
    const body = table.tBodies[0];
    const metric = state.mapMetric;
    document.getElementById('rankingValueHeader').textContent = getMetricLabel(metric);
    const fields = ['rank', 'name', 'value', 'gdp', 'ppp', 'growth'].filter(field => field !== metric);
    for (const header of table.querySelectorAll('[data-sort]')) {
        header.hidden = !fields.includes(header.dataset.sort);
    }
    if (!fields.includes(rankingsSortField)) {
        rankingsSortField = 'rank';
        rankingsSortAsc = true;
    }
    setSortIndicators(table, rankingsSortField, rankingsSortAsc);

    const query = normalizeCountryName(rankingsSearchQuery);
    const rows = globalRankingsData.filter(country => !query ||
        normalizeCountryName(country.name).includes(query) || country.code.toLowerCase().includes(query));
    rows.sort((a, b) => compareValues(a[rankingsSortField], b[rankingsSortField], rankingsSortAsc));
    if (!rows.length) {
        const message = globalRankingsData.length ? 'No countries match your search.' : 'No observations are available for this year.';
        showEmptyTable(body, fields.length + 1, message);
        return;
    }

    body.replaceChildren(...rows.map(row => {
        const tr = document.createElement('tr');
        const selected = state.selectedCountries.includes(row.code);
        tr.classList.toggle('row-selected', selected);
        for (const field of fields) {
            const cell = tr.insertCell();
            const value = row[field];
            const indicator = field === 'value' ? metric : field;
            cell.textContent = ['rank', 'name'].includes(field) ? value :
                formatMetricValue(value, indicator, { compact: true });
            if (field === 'rank') cell.className = 'rank-cell';
            if (indicator === 'growth' && value !== null) cell.className = value >= 0 ? 'positive' : 'negative';
        }
        tr.insertCell().append(createComparisonButton(row, selected));
        return tr;
    }));
}

function toggleCountryFromRankings(code) {
    if (state.selectedCountries.includes(code)) removeCountry(code);
    else addCountryFromSearch(code);
}

function setupGlobalRankingsListeners() {
    document.getElementById('rankingSearch').addEventListener('input', event => {
        rankingsSearchQuery = event.target.value;
        renderGlobalRankings();
    });
    document.getElementById('rankingMetric').addEventListener('change', event => {
        if (state.isPlaying) togglePlay();
        state.mapMetric = event.target.value;
        rankingsSortField = 'rank';
        rankingsSortAsc = true;
        refreshView();
    });

    document.querySelectorAll('#globalRankingsTable th[data-sort]').forEach(header => {
        header.querySelector('button').addEventListener('click', () => {
            const field = header.dataset.sort;
            rankingsSortAsc = rankingsSortField === field ? !rankingsSortAsc : ['name', 'rank'].includes(field);
            rankingsSortField = field;
            renderGlobalRankings();
        });
    });
}

let dataSortField = 'value';
let dataSortAsc = false;

function setupDataTableSorting() {
    document.querySelectorAll('#dataTable th[data-sort]').forEach(header => {
        header.querySelector('button').addEventListener('click', () => {
            const field = header.dataset.sort;
            dataSortAsc = dataSortField === field ? !dataSortAsc : field === 'name';
            dataSortField = field;
            updateDataTable();
        });
    });
}

function setSortIndicators(table, field, ascending) {
    table.querySelectorAll('[data-sort]').forEach(header => {
        const selected = header.dataset.sort === field;
        if (selected) header.setAttribute('aria-sort', ascending ? 'ascending' : 'descending');
        else header.removeAttribute('aria-sort');
        header.querySelector('.sort-icon').textContent = selected ? (ascending ? '↑' : '↓') : '↕';
    });
}
