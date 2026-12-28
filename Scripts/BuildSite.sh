#!/usr/bin/env bash
set -euo pipefail

OUT="${1:-build/site}"
rm -rf "$OUT"
mkdir -p "$OUT"

# Copy the exact iOS 5.1 web bundle used by the macOS app
rsync -a --exclude=.DS_Store Web/ "$OUT/"

# Move Web/index.html to app.html, inject WebShim.js, and widen CSP for browser APIs
python3 - "$OUT/index.html" "$OUT/app.html" <<'PY'
import sys, re
src, dst = sys.argv[1], sys.argv[2]
html = open(src, encoding="utf-8").read()
web_csp = (
    "default-src 'self'; "
    "img-src 'self' data: blob: https:; "
    "media-src 'self' blob:; "
    "style-src 'self' 'unsafe-inline'; "
    "connect-src 'self' https://tiles.openfreemap.org https://api.open-meteo.com https://geocoding-api.open-meteo.com https://photon.komoot.io; "
    "worker-src blob:; "
    "child-src blob: https:; "
    "frame-src https:; "
    "object-src 'none'; "
    "base-uri 'none'; "
    "form-action 'none'"
)
html = re.sub(
    r'<meta http-equiv="Content-Security-Policy" content="[^"]*">',
    f'<meta http-equiv="Content-Security-Policy" content="{web_csp}">',
    html,
    count=1,
)
html = html.replace(
    '<script defer src="Wallpaper.js"></script>',
    '<script src="WebShim.js"></script>\n<script defer src="Wallpaper.js"></script>',
    1,
)
open(dst, "w", encoding="utf-8").write(html)
PY

rm -f "$OUT/index.html"
cp Site/index.html "$OUT/index.html"
cp Site/WebShim.js "$OUT/WebShim.js"
touch "$OUT/.nojekyll"
echo "Built static site in $OUT"
