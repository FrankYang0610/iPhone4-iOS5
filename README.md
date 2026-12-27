# iPhone 4 · iOS 5

A macOS app that brings back the device-shaped window of the early Xcode simulator. Drag the black bezel to move the phone, swipe between Home Screen pages, or click the metal buttons along the edge.

<p align="center">
  <img src="Previews/Home.png" width="316" alt="The black iPhone 4 frame and iOS 5 Home Screen">
  &nbsp;&nbsp;
  <img src="Previews/Lock.png" width="316" alt="Lock screen with the slide to unlock control">
</p>

## Run on your Mac

Use macOS 13 or later with Xcode or the Swift command line tools installed. Open **iPhone4-iOS5.xcodeproj**, select **iPhone 4** on **My Mac** and press **⌘R**. You can also build from Terminal.

```sh
git clone https://github.com/FrankYang0610/iPhone4-iOS5.git
cd iPhone4-iOS5
make run
```

The local build is ad hoc signed and lives at `build/iPhone 4.app`. All artwork and app content ship inside the bundle. No additional packages, development server or iOS runtime are required.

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

## What works

- The Home Screen has two app pages, Spotlight, the Utilities folder, a reflective Dock, a live date and clock, and a procedurally drawn water-drop wallpaper.
- All 25 app icons open local views. Try writing a note, adding a calendar event, setting a timer, or opening the calculator in Utilities. Settings controls the wallpaper, simulated brightness, network indicators and clock format.
- Camera renders a mountain lake. Use the shutter or volume-up button to take a simulated photo, then view it in Photos. Switch to video mode to capture a silent scene.
- Safari browses built-in pages. Maps has an illustrated neighborhood. Weather and Stocks use sample data. Calls, texts and mail stay on the simulated phone.
- The layout, preferences and supported app data are stored locally by WebKit. The test suite uses a separate, temporary data store.

## Scope

This is an interactive recreation of the iOS 5 interface. It does not boot iOS, emulate an A4 processor or run IPA files. There is no connection to Apple services, mobile networks, the Mac camera or microphone. YouTube and iTunes show offline screens, Music has an empty library, Game Center has an offline profile, and App Store opens built-in apps only. Clock alerts are visual and require Clock to be open.

## Development

AppKit draws the phone and handles its window and hardware controls. A bundled WKWebView renders the 320 × 480 point display with local HTML, CSS, JavaScript and SVG. The frame, icons and wallpaper are drawn for this project.

Run `make test` on a Mac with an active desktop session. It builds a separate verification app, checks the Home Screen, gestures, app views and selected interactions, and writes PNGs to `build/Previews`. Run `make icon` to regenerate the Dock icon from the Home Screen preview.

Independent project, unaffiliated with Apple. Product names and trademarks belong to their respective owners.
