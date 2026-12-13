# Himalaya Height Lab

A beginner-friendly, no-build interactive terrain map website. The map opens over the Himalayas. Move over the map to read coordinates; click the terrain for approximate elevation, slope and aspect; switch between elevation, slope and aspect map modes; use the landmark list; toggle hillshade or 3D terrain; and adjust vertical exaggeration.

The page also includes a field guide below the map explaining elevation, slope, aspect and the limits of the data. Its visual style uses a light alpine field-notes palette with forest-green text and copper accents.

## Run it

1. Open `index.html` in a browser while connected to the internet. If your browser blocks local map requests, run a simple local server from this folder (for example, VS Code's **Live Server** extension).
2. To publish it, create a GitHub repository, upload these four files, then go to **Settings → Pages** and choose **Deploy from a branch**, branch `main`, folder `/ (root)`. GitHub will show the website URL there.

## Learn and customize

Start with `app.js`. At the very top is `CONFIG`:

- `start.center` uses `[longitude, latitude]`; `start.zoom` controls the starting zoom.
- `peaks` holds the landmark names, coordinates, and reference heights. Add or edit entries there.
- `initialExaggeration` is a note for the default slider value (also set in `index.html` on the slider).
- `elevationTiles` is the URL template for the terrain data.

The map is created with MapLibre GL JS. `raster-dem` tells it the tiles contain elevation rather than ordinary pictures; `encoding: 'terrarium'` tells it how to decode the RGB pixels. The hillshade layer turns the elevation surface into shaded relief. `queryTerrainElevation` reads an approximate height where you click. The HTML contains the page structure, `styles.css` controls its appearance, and `app.js` contains map behavior and controls.

## Terrain analysis modes

- **Elevation** colours the map by height above sea level.
- **Slope** estimates steepness in degrees by sampling nearby elevation values. The map uses a screen grid for a quick visual overview over the elevation colours; the selected-point readout uses a small neighborhood around the clicked location.
- **Aspect** estimates the downhill-facing compass direction (N, NE, E, SE, S, SW, W, NW) over the elevation colours. Nearly flat ground has no useful aspect.

These are educational approximations based on the streamed DEM, not full-resolution GIS products. Results vary with tile resolution, zoom, and the sampling distance configured in `CONFIG.analysisStepMeters`.

## Data and limits

Elevation is streamed as map tiles from the public AWS Terrain Tiles dataset in Mapzen Terrarium format; this project does not bundle a complete offline DEM download. Mapzen's terrain data combines several source datasets, including global SRTM and GMTED data, and resolution varies by location and zoom. Treat the sampled values as approximate. The listed peak heights are reference values for orientation. MapLibre GL JS is loaded from unpkg and display fonts from Google Fonts, so the page also needs internet access for the library, fonts and map tiles.

- [AWS Open Data Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) — data catalog and attribution guidance.
- [Mapzen Terrain Tiles overview](https://www.mapzen.com/blog/terrain-tile-service/) — background on source data and format.
- [MapLibre raster DEM source documentation](https://maplibre.org/maplibre-style-spec/sources/) — how elevation tiles are configured.

## Ideas to try

1. Change the start coordinate and zoom.
2. Add a fourth landmark to `CONFIG.peaks` and add a corresponding row in `index.html`.
3. Change the terrain shade colors in the `terrain-shade` layer in `app.js`.
4. Change the site title and colors in `index.html` and `styles.css`.

Made as an editable student starter project. Keep the data attribution visible if you adapt or publish it.
