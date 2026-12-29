// A paper street atlas for the 3.5-inch display. All geometry comes from OpenMapTiles.
window.classicMapStyle = () => {
  const layers = [{id: 'paper', type: 'background', paint: {'background-color': '#f2efe4'}}];
  const zoom = (...stops) => ['interpolate', ['linear'], ['zoom'], ...stops];
  const classes = (...values) => ['match', ['get', 'class'], values, true, false];
  const rank = ['coalesce', ['get', 'rank'], 99];
  const name = ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']];
  const named = ['has', 'name'];
  const lineString = ['==', ['geometry-type'], 'LineString'];
  const aboveGround = ['!=', ['get', 'brunnel'], 'tunnel'];

  function add(type, id, sourceLayer, minzoom, filter, paint, layout = {}, maxzoom = 24) {
    const layer = {id, type, source: 'planet', 'source-layer': sourceLayer, minzoom, maxzoom, paint, layout};
    if (filter) layer.filter = filter;
    layers.push(layer);
  }

  function fill(id, source, z, filter, color, opacity = 1, outline = color) {
    add('fill', id, source, z, filter, {
      'fill-color': color, 'fill-outline-color': outline, 'fill-opacity': opacity
    });
  }

  function line(id, source, z, filter, color, width, detail = {}) {
    add('line', id, source, z, filter, {
      'line-color': color, 'line-width': width, ...detail
    }, {'line-join': 'round', 'line-cap': 'round'});
  }

  // Broad color washes remain legible at country scale. Individual parcels appear later.
  fill('forest', 'landcover', 0, classes('wood'), '#bad9aa', zoom(3, 0.3, 9, 0.88));
  fill('meadow', 'landcover', 7, classes('grass', 'wetland'), '#cfe4b4');
  fill('beach', 'landcover', 8, classes('sand'), '#f8ebbf');
  fill('snow', 'landcover', 0, classes('ice'), '#f9fcff');
  fill('neighborhoods', 'landuse', 8, classes('residential'), '#edeadd');
  fill('commerce', 'landuse', 11, classes('commercial', 'retail'), '#ebe5d9');
  fill('industry', 'landuse', 10, classes('industrial', 'railway'), '#e6e3dd');
  fill('campus', 'landuse', 11, classes('school', 'university', 'college'), '#e5dfcd');
  fill('medical', 'landuse', 11, classes('hospital'), '#f4d9d4');
  fill('nature-reserves', 'park', 5, null, '#acd59d', 0.65, '#8cbd85');
  fill('recreation', 'landuse', 9, classes('cemetery', 'park', 'pitch', 'grass', 'golf_course', 'recreation_ground'), '#b9de9e');
  fill('airport', 'aeroway', 10, ['==', ['geometry-type'], 'Polygon'], '#d3d2d1');
  line('runways', 'aeroway', 10, ['all', lineString, classes('runway', 'taxiway')], '#fffefa', zoom(10, 1, 14, 6, 18, 30));

  line('streams', 'waterway', 10, aboveGround, '#97c6e8', zoom(10, 0.65, 14, 2, 18, 6));
  line('rivers', 'waterway', 5, ['all', aboveGround, classes('river', 'canal')], '#98c9ef', zoom(5, 0.5, 11, 2, 16, 7));
  fill('lakes-and-sea', 'water', 0, aboveGround, '#a5cced', 1, '#8eb9dc');
  line('ferries', 'transportation', 9, classes('ferry'), '#5583a6', 0.85,
    {'line-dasharray': [3, 5], 'line-opacity': zoom(9, 0.15, 13, 0.47, 16, 0.8)});

  line('states', 'boundary', 4, ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
    '#a69c99', 1, {'line-dasharray': [5, 4]});
  line('countries', 'boundary', 0, ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
    '#958a85', zoom(0, 0.65, 8, 1.6, 14, 2.5), {'line-dasharray': [6, 2, 1.5, 2]});

  fill('buildings', 'building', 13, null, '#dfd9ca', zoom(13, 0, 14.5, 0.68, 16, 1), '#cfc8b8');
  line('trails', 'transportation', 14, ['all', lineString, classes('track', 'path', 'steps')], '#bead93',
    zoom(14, 0.65, 18, 1.8), {'line-dasharray': [2, 2.5]});
  const rail = ['all', lineString, aboveGround, classes('rail', 'transit')];
  line('rail-bed', 'transportation', 10, rail, '#a5a29b', zoom(10, 0.5, 14, 2, 18, 4));
  line('rail-ties', 'transportation', 12, rail, '#faf7ec', zoom(12, 0.6, 18, 2.3), {'line-dasharray': [4, 4]});

  // Widths are CSS pixels. Drawing casings first lets streets join without seams.
  const roads = [
    // Name, starting zoom, classes, surface, edge, widths at zoom 6 / 10 / 14 / 16 / 19.
    ['service', 13, ['service', 'pedestrian'], '#fffefb', '#d4cdbf', [0, 0, 1.8, 4.8, 17]],
    ['local', 11, ['minor', 'street', 'street_limited', 'residential', 'unclassified'], '#ffffff', '#c9c3b3', [0, 0, 3.5, 7.5, 28]],
    ['collector', 10, ['tertiary'], '#fffdf5', '#c5b99f', [0, 0.6, 5, 10, 34]],
    ['avenue', 8, ['secondary'], '#fff4a9', '#caa869', [0, 1, 6, 12, 36]],
    ['arterial', 7, ['primary'], '#ffe578', '#d09e50', [0, 1.6, 7, 13, 38]],
    ['highway', 5, ['trunk'], '#ffcf63', '#cb8840', [0.6, 2, 7.8, 14, 40]],
    ['freeway', 4, ['motorway'], '#ffb556', '#bc713d', [0.9, 2.7, 8, 15, 41]]
  ];
  for (const casing of [true, false]) {
    for (const [id, min, types, surface, edge, widths] of roads) {
      const stops = [6, 10, 14, 16, 19].flatMap((z, i) => {
        const extra = casing ? [0.35, 0.7, 1.8, 2.2, 3][i] : 0;
        const size = widths[i] + extra;
        return [z, ['case', ['==', ['get', 'ramp'], 1], size * 0.58, size]];
      });
      line(id + (casing ? '-rim' : '-road'), 'transportation', min,
        ['all', lineString, classes(...types)], casing ? edge : surface, zoom(...stops), {
          'line-opacity': ['case', aboveGround, 1, 0.44]
        });
    }
  }

  // MapLibre resolves label collisions from the topmost layer down. Keep the
  // major roads and cities readable before filling gaps with local detail.
  function label(id, source, min, max, filter, size, color, font = 'Regular', layout = {}, halo = '#fffef9', width = 1.3) {
    add('symbol', id, source, min, filter, {
      'text-color': color, 'text-halo-color': halo, 'text-halo-width': width, 'text-halo-blur': 0.25
    }, {
      'text-field': name, 'text-font': ['Noto Sans ' + font], 'text-size': size,
      'text-padding': 2, 'text-max-width': 9, ...layout
    }, max);
  }
  const along = {'symbol-placement': 'line', 'symbol-spacing': 240, 'text-max-angle': 30};
  const ranked = {'symbol-sort-key': rank};
  label('house-numbers', 'housenumber', 18, 24, null, 9.5, '#827968', 'Regular',
    {'text-field': ['get', 'housenumber']}, '#f4f1e7', 0.8);
  label('destinations', 'poi', 15, 24, ['all', named, ['<=', rank, 5]],
    zoom(15, 10, 18, 11.5), '#755d43', 'Regular', ranked);
  label('landmarks', 'poi', 13, 24, ['all', named,
    classes('rail', 'hospital', 'museum', 'attraction', 'college', 'university', 'school', 'stadium', 'library')],
    zoom(13, 10, 17, 12), '#5f6586', 'Regular', ranked);
  label('parks', 'park', 10, 24, ['all', named, ['<=', ['length', ['to-string', name]], 36]],
    10.5, '#476e39', 'Italic', ranked, '#edf7e5');
  label('airports', 'aerodrome_label', 9, 16, named, 11, '#555b72');
  label('rivers-names', 'waterway', 10, 24, named, 10.5, '#356a9a', 'Italic', along, '#dcecf9');
  label('water-names', 'water_name', 0, 24, ['all', named, ['==', ['geometry-type'], 'Point']],
    zoom(2, 11, 9, 13, 16, 12), '#376e9e', 'Italic', {'text-letter-spacing': 0.05}, '#cde5f8');

  label('local-roads', 'transportation_name', 13.4, 24,
    ['all', named, lineString, classes('minor', 'service', 'street', 'street_limited', 'pedestrian')],
    zoom(13.4, 10, 16, 11.5, 19, 13), '#534d45', 'Regular', along);
  label('main-roads', 'transportation_name', 11, 24,
    ['all', named, lineString, classes('tertiary', 'secondary', 'primary', 'trunk', 'motorway')],
    zoom(11, 10, 14, 11, 17, 13), '#51452f', 'Regular', along);
  label('routes', 'transportation_name', 7, 16,
    ['all', lineString, classes('motorway', 'trunk'), ['has', 'ref'], ['<=', ['get', 'ref_length'], 6]],
    12, '#ffffff', 'Bold', {...along, 'symbol-spacing': 280, 'text-field': ['get', 'ref']}, '#38639a', 3);

  label('districts', 'place', 12, 16.4, classes('neighbourhood', 'suburb', 'quarter', 'borough'),
    11, '#827763', 'Regular', {...ranked, 'text-letter-spacing': 0.035});
  label('villages', 'place', 10, 15, classes('village', 'hamlet'), 11, '#615a4d', 'Regular', ranked);
  label('towns', 'place', 7, 15, classes('town'), zoom(7, 10.5, 13, 13), '#423c36', 'Regular', ranked);
  label('cities', 'place', 3, 14, classes('city'),
    zoom(3, 10.5, 8, 13, 12, 16), '#383633', 'Bold', ranked, '#ffffff', 1.6);
  label('regions', 'place', 4, 8, classes('state', 'province'),
    zoom(4, 10, 7, 12), '#89746b', 'Regular', {...ranked, 'text-transform': 'uppercase', 'text-letter-spacing': 0.06});
  label('countries-names', 'place', 1, 7, classes('country'),
    zoom(1, 10, 4, 13, 6, 15), '#635347', 'Bold', ranked);
  label('continents', 'place', 0, 2, ['all', classes('continent'),
    ['match', name, ['North America', 'South America', 'Europe', 'Asia', 'Africa', 'Oceania', 'Australia', 'Antarctica'], true, false]],
    11, '#735d45', 'Regular', ranked);

  return {
    version: 8,
    sources: {planet: {type: 'vector', url: 'https://tiles.openfreemap.org/planet'}},
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    layers
  };
};
