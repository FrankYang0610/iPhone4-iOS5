# iPhone 4 · iOS 5

A macOS app that brings back the device-shaped window of the early Xcode simulator. Drag the black bezel to move the phone, swipe between Home Screen pages, or click the metal buttons along the edge.

<p align="center">
  <img src="Previews/Home.png" width="316" alt="The black iPhone 4 frame and iOS 5 Home Screen">
  &nbsp;&nbsp;
  <img src="Previews/Lock.png" width="316" alt="Lock screen with the slide to unlock control">
</p>

<p align="center">
  <img src="Previews/Maps.png" width="208" alt="Street map of Hong Kong with a pin in Victoria Harbour">
  <img src="Previews/Safari.png" width="208" alt="Safari address bar, Google search and bookmarks">
  <img src="Previews/Camera.png" width="208" alt="Camera viewfinder with the simulated lake scene">
</p>

## Run on your Mac

Use macOS 13 or later with Xcode or the Swift command line tools installed. Open **iPhone4-iOS5.xcodeproj**, select **iPhone 4** on **My Mac** and press **⌘R**. You can also build from Terminal.

```sh
git clone https://github.com/FrankYang0610/iPhone4-iOS5.git
cd iPhone4-iOS5
make run
```

The ad hoc signed app lives at `build/iPhone 4.app`. The interface and map renderer ship inside the bundle. Weather updates, Maps and web browsing need an internet connection. No package install, development server or iOS runtime is required.

## Controls

| Action | Mouse or trackpad | Keyboard |
| --- | --- | --- |
| Return Home | Click the round button below the display | Esc or ⇧⌘H |
| Show recent apps | Double-click Home | ⌥⌘H |
| Change pages | Drag horizontally, swipe or click a page dot | ← or → |
| Open Spotlight | Swipe right from the first page or press Home there | ← on the first page |
| Rearrange icons | Hold an icon, drag it onto another to swap, then press Home | |
| Notification Center | Drag down from the status bar, then drag up to dismiss | |
| Sleep or wake | Click the top button. Drag the slider right to unlock | ⌘L |
| Ring or silent | Click the switch on the upper left | ⇧⌘M |
| Adjust simulated volume | Click the two buttons below the switch | ⌘= or ⌘− |
| Change window size | Use the Window menu | ⌘0 to fit, ⌘1 through ⌘4 for 75–150% |
| Save a display screenshot | File → Save Screenshot | ⌘S |

Window size is limited to the available desktop area. Use the Mac keyboard for text entry.

## Weather

<p align="center">
  <img src="Previews/Weather.png" width="208" alt="Six-day forecast and current temperature">
  <img src="Previews/WeatherHourly.png" width="208" alt="Hourly temperatures and precipitation probabilities">
  <img src="Previews/WeatherCities.png" width="208" alt="Weather city list with temperature unit controls">
</p>

Open Weather for current conditions and six days of forecasts in the city's local time. The glass panel changes with daylight and cloud cover. The Home Screen icon keeps the original fixed 73° reading. The layout follows [Apple's iOS 5.1 guide](https://cdsassets.apple.com/live/6GJYWVAV/user/ma1622_iphone_ios5_user_guide.pdf#page=104) and [2011 hourly view](https://osxdaily.com/2011/10/17/get-hourly-weather-forecast-ios-5-iphone-ipod-touch/). All weather symbols are original SVG drawings.

| Control | Action |
| --- | --- |
| Drag horizontally, use the arrow keys or click a page dot | Switch cities |
| Hourly or a forecast row | Expand the next 24 hours or a specific day. Scroll for more hours and tap the row again to collapse |
| Current temperature or large sky symbol | Show or hide humidity, wind, pressure, apparent temperature, sunrise and sunset |
| Updated time | Request fresh data or retry after an error |
| Y! | Open Yahoo in the simulated Safari. For named cities this searches for the city's weather |
| ⓘ | Flip to city settings. Choose °F or °C, drag the handles to reorder or use the red minus and Delete |
| + in city settings | Search by city or postal code. Select a result and choose Done. Save up to ten cities plus Local Weather |
| Weather in Notification Center | Swipe sideways between conditions and the six-day strip. Click to open Weather |

**Local Weather** starts off. Turning it on requests macOS Location Services. When the local card needs an update, the app rounds both coordinates to two decimal places for Apple's place-name lookup and Open-Meteo's forecast. The local fix and forecast are held in memory. Named cities, units and the last successful named forecasts are saved locally. Weather refreshes stale data after 15 minutes while open. The widget can refresh a named city without opening Weather. It never requests a location fix itself. iCloud sync is unavailable.

Forecasts come from [Open-Meteo](https://open-meteo.com/en/docs), with [GeoNames](https://www.geonames.org/) city data via [Open-Meteo geocoding](https://open-meteo.com/en/docs/geocoding-api). Search text goes to the geocoding service after a short typing pause or on submission. The app interprets weather codes, rounds temperatures and converts units. Data is provided under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The bundled client uses the [non-commercial free API](https://open-meteo.com/en/terms).

## Safari

Type a website address in the left field and press Return. Addresses default to HTTPS. Use the Google field to search, the arrows for history and the overlapping squares to switch between up to eight pages. The action button saves a bookmark or a Reading List link.

Each page runs in a separate macOS WebKit view with no access to the simulator's native controls. Tabs share temporary website data for the current session. Bookmarks and Reading List links persist locally. The app uses the installed WebKit engine, so sites can look different from the 2011 versions. There is no sync with Safari on your Mac.

## Maps

Drag to pan, use the scroll wheel or + and − to zoom, and enter a place, address or a latitude and longitude pair. The book opens sample locations around the world. Click the curled corner to drop a pin, return to search results or zoom out to World View.

Click the lower-left arrow to request a single location fix from macOS. Grant access in **System Settings → Privacy & Security → Location Services** if prompted. The blue dot shows the fix and the circle estimates its accuracy. The app stores no location history. You can browse and search with location access disabled.

The custom street style uses current [OpenFreeMap](https://openfreemap.org/) tiles and fonts, the [OpenMapTiles](https://openmaptiles.org/) schema and data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Requests for tiles reveal the area in view to the tile service. Submitted text searches go to [Photon](https://github.com/komoot/photon) without the Mac's coordinates. Coordinate pairs are parsed locally. Service availability and map detail vary by region. [MapLibre GL JS 5.6.1](https://github.com/maplibre/maplibre-gl-js/tree/v5.6.1) is bundled under its [BSD license](Web/Vendor/maplibre-LICENSE.txt).

## Home Screen and artwork

The 320 × 480 point display targets the iPhone 4 running iOS 5. The project draws its own icons, hardware and water droplets. The [iOS 5.1 user guide](https://cdsassets.apple.com/live/6GJYWVAV/user/ma1622_iphone_ios5_user_guide.pdf#page=9) is a visual reference. The drawings, typography and transitions still differ from the original.

- **File → Import Icons from Home Screen…** accepts a 640 × 960 PNG of the default first page in the order shown above. Use an uncropped screenshot without badges or folders. The app crops 19 icons including the Dock and keeps Calendar live.
- **File → Import Artwork Files…** accepts individual 114 × 114 or 57 × 57 app PNGs such as `Safari@2x.png` or `App Store.png`, and a 640 × 960 `Wallpaper.png` for the first wallpaper slot.
- Imported artwork stays in local preferences. **File → Restore Built-in Artwork** removes the overrides.

## Other features

- The Home Screen has two app pages, Spotlight, the Utilities folder, a reflective Dock, a live date and clock, and a procedurally drawn water-drop wallpaper.
- All 25 app icons open interactive views. Try writing a note, adding a calendar event, setting a timer, or opening the calculator in Utilities. Settings controls the wallpaper, simulated brightness, network indicators and clock format.
- Camera renders a mountain lake. Use the shutter or volume-up button to take a simulated photo, then view it in Photos. Switch to video mode to capture a silent scene.
- Stocks uses sample data. Calls, texts and mail stay on the simulated phone.
- The layout, preferences and supported app data are stored locally by WebKit. The test suite uses a separate, temporary data store.

## Scope

This is an interactive recreation of the iOS 5 interface. It does not boot iOS, emulate an A4 processor or run IPA files. It has no access to mobile networks, the Mac camera or microphone. YouTube and iTunes show offline screens, Music has an empty library, Game Center has an offline profile, and App Store opens built-in apps only. Clock alerts are visual and require Clock to be open.

## Development

AppKit draws the phone and handles its window and hardware controls. A bundled WKWebView renders the 320 × 480 point display with local HTML, CSS, JavaScript and SVG. The frame, icons and wallpaper are drawn for this project.

Run `make test` on a Mac with an active desktop session. It builds a separate verification app, checks the Home Screen, artwork import, gestures, app views and selected interactions, and writes PNGs to `build/Previews`. Run `make icon` to regenerate the Dock icon from the Home Screen preview.

```sh
make test TEST_OPTIONS=--live-browser
make test TEST_OPTIONS=--live-maps
make test TEST_OPTIONS=--live-weather
```

These optional checks exercise real websites, maps, city search, forecasts, the hourly view, temperature conversions, failed refresh recovery and both weather widgets. Maps and Weather tests simulate denied permission and a fixed position in Hong Kong. They never request the Mac's location.

Independent project, unaffiliated with Apple. Product names and trademarks belong to their respective owners.
