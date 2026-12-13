/* START HERE: edit the values in CONFIG to customize the map for your project. */
const CONFIG = {
  start: { center: [84.5, 29.7], zoom: 9, pitch: 0, bearing: 0 }, // [longitude, latitude]
  elevationTiles: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
  tileMaxZoom: 15,
  initialExaggeration: 2,
  analysisStepMeters: 90,
  peaks: [
    { name: 'Mount Everest', country: 'Nepal / China', elevation: 8848.86, lng: 86.9250, lat: 27.9881 },
    { name: 'K2', country: 'Pakistan / China', elevation: 8611, lng: 76.5133, lat: 35.8808 },
    { name: 'Kangchenjunga', country: 'India / Nepal', elevation: 8586, lng: 88.1475, lat: 27.7025 }
  ]
};

const map = new maplibregl.Map({
  container: 'map',
  style: {
    version: 8,
    sources: {
      terrain: {
        type: 'raster-dem',
        tiles: [CONFIG.elevationTiles],
        tileSize: 256,
        maxzoom: CONFIG.tileMaxZoom,
        encoding: 'terrarium',
        attribution: 'Elevation: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank">Mapzen Terrain Tiles / AWS Open Data</a>'
      }
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': '#29413c' } },
      {
        id: 'elevation-colors',
        type: 'color-relief',
        source: 'terrain',
        paint: {
          'color-relief-color': [
            'interpolate', ['linear'], ['elevation'],
            0, '#285a4c',
            1000, '#6e9b67',
            2500, '#d5c77e',
            4000, '#bd865b',
            6000, '#eee4c8',
            8000, '#ffffff'
          ]
        }
      },
      { id: 'terrain-shade', type: 'hillshade', source: 'terrain', paint: {
        'hillshade-shadow-color': '#12221f',
        'hillshade-highlight-color': '#d8d4b6',
        'hillshade-accent-color': '#6b8fb3',
        'hillshade-exaggeration': 0.72,
        'hillshade-illumination-direction': 315
      } }
    ]
  },
  center: CONFIG.start.center,
  zoom: CONFIG.start.zoom,
  pitch: CONFIG.start.pitch,
  bearing: CONFIG.start.bearing,
  maxPitch: 75,
  attributionControl: { compact: true }
});

map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
const $ = (id) => document.getElementById(id);
const terrainToggle = $('terrain-toggle');
const hillshadeToggle = $('hillshade-toggle');
const exaggerationSlider = $('exaggeration');
const markerByName = {};
let activeMapMode = 'elevation';
let pointRequest = 0;
let analysisTimer;

function terrainMetricsAt(lngLat) {
  // Compare four nearby DEM samples to estimate the local downhill gradient.
  const step = CONFIG.analysisStepMeters;
  const latStep = step / 111320;
  const lngStep = step / (111320 * Math.max(Math.cos(lngLat.lat * Math.PI / 180), 0.15));
  const west = map.queryTerrainElevation({ lng: lngLat.lng - lngStep, lat: lngLat.lat }, { exaggerated: false });
  const east = map.queryTerrainElevation({ lng: lngLat.lng + lngStep, lat: lngLat.lat }, { exaggerated: false });
  const south = map.queryTerrainElevation({ lng: lngLat.lng, lat: lngLat.lat - latStep }, { exaggerated: false });
  const north = map.queryTerrainElevation({ lng: lngLat.lng, lat: lngLat.lat + latStep }, { exaggerated: false });
  if ([west, east, south, north].some((value) => value == null)) return null;

  const eastGradient = (east - west) / (2 * step);
  const northGradient = (north - south) / (2 * step);
  const slope = Math.atan(Math.hypot(eastGradient, northGradient)) * 180 / Math.PI;
  if (slope < 1) return { slope, aspect: null };
  const aspect = (Math.atan2(-eastGradient, -northGradient) * 180 / Math.PI + 360) % 360;
  return { slope, aspect };
}

function compassDirection(degrees) {
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return directions[Math.round(degrees / 45) % 8];
}

function showPoint(lngLat, name = 'Selected location') {
  const request = ++pointRequest;
  $('point-name').textContent = name;
  $('point-coords').textContent = `${lngLat.lat.toFixed(4)}° N, ${lngLat.lng.toFixed(4)}° E`;
  $('elevation-value').textContent = '…';
  $('point-slope').textContent = '…';
  $('point-aspect').textContent = '…';
  const readPoint = (attempt = 0) => {
    if (request !== pointRequest) return;
    const metres = map.queryTerrainElevation(lngLat, { exaggerated: false });
    const metrics = terrainMetricsAt(lngLat);
    if ((metres == null || metrics == null) && attempt < 12) {
      setTimeout(() => readPoint(attempt + 1), 300);
      return;
    }
    if (metres == null) {
      $('elevation-value').textContent = '—';
      $('point-coords').textContent = `${lngLat.lat.toFixed(4)}° N, ${lngLat.lng.toFixed(4)}° E · DEM not loaded at this zoom`;
    } else {
      $('elevation-value').textContent = Math.round(metres).toLocaleString('en-IN');
    }
    if (!metrics) {
      $('point-slope').textContent = '—';
      $('point-aspect').textContent = '—';
    } else {
      $('point-slope').textContent = `${metrics.slope.toFixed(1)}°`;
      $('point-aspect').textContent = metrics.aspect == null ? 'Flat' : `${compassDirection(metrics.aspect)} · ${Math.round(metrics.aspect)}°`;
    }
  };
  setTimeout(() => readPoint(), 350);
}

function colorForMetric(metrics) {
  if (activeMapMode === 'slope') {
    if (metrics.slope < 5) return '#3b82f6';
    if (metrics.slope < 15) return '#22c55e';
    if (metrics.slope < 30) return '#facc15';
    return '#ef4444';
  }
  if (metrics.aspect == null) return '#9ca8a2';
  const directionIndex = Math.round(metrics.aspect / 45) % 8;
  const colorGroups = ['#38bdf8', '#38bdf8', '#34d399', '#34d399', '#fb923c', '#fb923c', '#c084fc', '#c084fc'];
  return colorGroups[directionIndex];
}

function drawAnalysisGrid(attempt = 0) {
  if (activeMapMode === 'elevation' || !map.getSource('analysis-grid')) return;
  const canvas = map.getCanvas();
  const width = canvas.clientWidth || canvas.width;
  const height = canvas.clientHeight || canvas.height;
  const cellSize = 24;
  const features = [];
  for (let y = 0; y < height; y += cellSize) {
    for (let x = 0; x < width; x += cellSize) {
      const x2 = Math.min(x + cellSize, width);
      const y2 = Math.min(y + cellSize, height);
      const center = map.unproject([(x + x2) / 2, (y + y2) / 2]);
      const metrics = terrainMetricsAt(center);
      if (!metrics) continue;
      const ring = [[x,y2], [x2,y2], [x2,y], [x,y], [x,y2]].map((point) => {
        const coordinate = map.unproject(point);
        return [coordinate.lng, coordinate.lat];
      });
      features.push({
        type: 'Feature',
        properties: { color: colorForMetric(metrics) },
        geometry: { type: 'Polygon', coordinates: [ring] }
      });
    }
  }
  if (features.length === 0 && attempt < 8) {
    setTimeout(() => drawAnalysisGrid(attempt + 1), 300);
    return;
  }
  map.getSource('analysis-grid').setData({ type: 'FeatureCollection', features });
}

function scheduleAnalysisGrid() {
  if (activeMapMode === 'elevation') return;
  clearTimeout(analysisTimer);
  analysisTimer = setTimeout(drawAnalysisGrid, 180);
}

function setMapMode(mode) {
  activeMapMode = mode;
  const elevationMode = mode === 'elevation';
  if (!map.getLayer('analysis-grid-fill')) return;
  // Keep elevation visible as the geographic context under either analysis overlay.
  map.setLayoutProperty('elevation-colors', 'visibility', 'visible');
  map.setLayoutProperty('terrain-shade', 'visibility', hillshadeToggle.checked ? 'visible' : 'none');
  map.setLayoutProperty('analysis-grid-fill', 'visibility', elevationMode ? 'none' : 'visible');
  document.querySelectorAll('.mode-button').forEach((button) => {
    const selected = button.dataset.mode === mode;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  $('legend-elevation').hidden = mode !== 'elevation';
  $('legend-slope').hidden = mode !== 'slope';
  $('legend-aspect').hidden = mode !== 'aspect';
  $('mode-description').textContent = {
    elevation: 'Colour shows height above sea level.',
    slope: 'Elevation stays underneath. Overlay: blue gentle, green moderate, yellow steep, red very steep.',
    aspect: 'Elevation stays underneath. Overlay shows downhill-facing compass groups; flat ground is gray.'
  }[mode];
  scheduleAnalysisGrid();
}

CONFIG.peaks.forEach((peak) => {
  const el = document.createElement('button');
  el.className = 'peak-marker';
  el.title = peak.name;
  el.setAttribute('aria-label', `Inspect ${peak.name}`);
  el.innerHTML = '<span></span>';
  el.style.cssText = 'width:18px;height:18px;border:1px solid #e5f4a4;border-radius:50%;background:#14211dcc;display:grid;place-items:center;cursor:pointer;padding:0';
  el.firstElementChild.style.cssText = 'width:5px;height:5px;border-radius:50%;background:#d9ed8b;box-shadow:0 0 10px #d9ed8b';
  const marker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([peak.lng, peak.lat]).addTo(map);
  markerByName[peak.name] = marker;
  el.addEventListener('click', () => showPoint({ lng: peak.lng, lat: peak.lat }, peak.name));
});

map.on('click', (event) => showPoint(event.lngLat));
map.on('mousemove', (event) => {
  $('cursor-coordinates').textContent = `LAT ${event.lngLat.lat.toFixed(4)}° · LON ${event.lngLat.lng.toFixed(4)}°`;
});
map.on('mouseleave', () => { $('cursor-coordinates').textContent = 'MOVE CURSOR OVER MAP'; });
map.on('zoom', () => { $('zoom-readout').textContent = `ZOOM ${map.getZoom().toFixed(1)}`; });
map.on('error', (event) => { if (event?.sourceId === 'terrain') $('map-error').hidden = false; });
map.once('load', () => {
  $('map-error').hidden = true;
  $('zoom-readout').textContent = `ZOOM ${map.getZoom().toFixed(1)}`;
  // Keep the elevation surface active in flat view so click-to-read works.
  map.setTerrain({ source: 'terrain', exaggeration: CONFIG.initialExaggeration });
  exaggerationSlider.value = CONFIG.initialExaggeration;
  $('exaggeration-value').textContent = Number(CONFIG.initialExaggeration).toFixed(1);
  map.addSource('analysis-grid', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'analysis-grid-fill',
    type: 'fill',
    source: 'analysis-grid',
    layout: { visibility: 'none' },
    paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.58, 'fill-outline-color': 'rgba(10, 20, 20, 0.22)' }
  });
});

hillshadeToggle.addEventListener('change', () => {
  map.setLayoutProperty('terrain-shade', 'visibility', activeMapMode === 'elevation' && hillshadeToggle.checked ? 'visible' : 'none');
});
terrainToggle.addEventListener('change', () => {
  if (terrainToggle.checked) map.easeTo({ pitch: 58, duration: 900 });
  else map.easeTo({ pitch: CONFIG.start.pitch, duration: 900 });
});
exaggerationSlider.addEventListener('input', () => {
  const value = Number(exaggerationSlider.value);
  $('exaggeration-value').textContent = value.toFixed(1);
  map.setTerrain({ source: 'terrain', exaggeration: value });
});
$('reset-view').addEventListener('click', () => map.easeTo({ ...CONFIG.start, duration: 1000 }));
document.querySelectorAll('.mode-button').forEach((button) => {
  button.addEventListener('click', () => setMapMode(button.dataset.mode));
});
map.on('moveend', scheduleAnalysisGrid);
map.on('resize', scheduleAnalysisGrid);
document.querySelectorAll('.peak-row').forEach((button) => {
  button.addEventListener('click', () => {
    const lng = Number(button.dataset.lng), lat = Number(button.dataset.lat);
    map.flyTo({ center: [lng, lat], zoom: 8.2, pitch: terrainToggle.checked ? 55 : 0, duration: 1400 });
    showPoint({ lng, lat }, button.dataset.name);
  });
});



