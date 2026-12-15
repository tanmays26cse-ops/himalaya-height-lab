# Himalaya Height Lab

A no-build student project with an interactive Himalayan elevation map and a browser-side image heightmap preview.

## Run
Open `index.html` in a browser with an internet connection. The map uses MapLibre GL JS and public Mapzen Terrain Tiles from AWS.

## Features
- Himalayan elevation map with hillshade, 3D terrain, landmarks and approximate point inspection.
- Elevation, slope and aspect overlays based on streamed terrain elevation tiles.
- Image Heightmap Lab: choose a local grayscale heightmap to preview elevation, slope and aspect colors. Image processing happens in the browser; images are not uploaded.
- Terrain Change Studio (`terrain-change-studio.html`): compare matching baseline and later-survey CSV elevation grids, replay the survey as a simulated feed, and inspect cell-by-cell differences.
- Responsive alpine layout and a short field guide.

## Terrain Change Studio CSV format
Use a plain CSV with one elevation value (in metres) per cell, no header row. Both files must use the same grid dimensions, cell alignment, location, and vertical units. Blank cells, `NaN`, or `NoData` represent missing values. The page replays a chosen survey snapshot to demonstrate incremental comparison; it does not receive live sensor data.

## Image analysis limits
The image tool treats grayscale brightness as relative height. Ordinary photographs do not contain height or geographic information, so this preview cannot provide true elevation, units, coordinates, or survey-grade slope/aspect. Use a grayscale DEM or heightmap where brightness represents height.

## Customize
At the top of `app.js`, edit `CONFIG.center`, `CONFIG.zoom`, `CONFIG.step`, and `CONFIG.peaks`. Change map and image palettes in `app.js`; edit layout and colors in `styles.css`; update page structure and text in `index.html`.

## Data
- [AWS Open Data Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)
- [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/)

Map measurements and image-derived layers are educational approximations. Keep data attribution when adapting or publishing.

