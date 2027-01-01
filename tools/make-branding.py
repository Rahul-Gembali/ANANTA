"""Render original logo sizes and an Open Graph card using the game's existing artwork.

Requires Python Playwright and Chromium (as used by the browser regression tests).
Run from the project root: python tools/make-branding.py
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
branding = root / "public/branding"
picture = (root / "src/launch/launch-wide.webp").as_uri()
font = (root / "node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic.woff2").as_uri()
font_body = (root / "node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2").as_uri()
logo = (branding / "favicon.svg").as_uri()
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get("BROWSER_PATH", "/usr/bin/chromium"),
        args=["--allow-file-access-from-files"],
    )
    page = browser.new_page(device_scale_factor=1)
    for size, target in [(32, "favicon-32.png"), (180, "apple-touch-icon.png"), (192, "icon-192.png"), (512, "icon-512.png")]:
        page.set_viewport_size({"width": size, "height": size})
        page.goto(logo)
        page.screenshot(path=str(branding / target), animations="disabled")
    page.set_viewport_size({"width": 1200, "height": 630})
    # A fresh layout using the authentic launch image, not a fabricated render.
    card = root / "tools/.share-card.tmp.html"
    card.write_text(f"""<!doctype html><html><head><meta charset="utf-8"><style>
    @font-face {{font-family: Barlow; src: url('{font}'); font-style: italic; font-weight: 800}}
    @font-face {{font-family: Space; src: url('{font_body}'); font-weight: 700}}
    * {{box-sizing:border-box}}
    html,body {{margin:0;width:1200px;height:630px;overflow:hidden;background:#101820;color:white}}
    body {{background:linear-gradient(90deg,rgba(10,17,25,.94) 0%,rgba(10,17,25,.77) 29%,rgba(10,17,25,.17) 64%,transparent 82%),
        linear-gradient(0deg,rgba(11,16,25,.65), transparent 33%),url('{picture}') center 55% / cover no-repeat}}
    main {{position:absolute;left:70px;top:96px;width:570px}}
    .lockup {{display:flex;align-items:center;gap:14px;margin-bottom:30px}}
    .mark {{display:flex;align-items:end;gap:5px;transform:skew(-22deg);margin:0 7px}}
    .mark i {{width:12px;height:38px;background:#ff692e;display:block}}
    .mark i:first-child {{height:21px}} .mark i:nth-child(2) {{height:29px}}
    .label {{font:700 18px Space,sans-serif;letter-spacing:3px;color:#ffd7c2}}
    h1 {{font:italic 800 126px/.8 Barlow,sans-serif;letter-spacing:0;margin:0 0 14px;text-shadow:0 5px 22px #0a111980}}
    h2 {{font:italic 800 66px/.85 Barlow,sans-serif;letter-spacing:16px;color:#ff793e;margin:0 0 30px;text-shadow:0 4px 20px #0a1119}}
    p {{font:700 27px/1.35 Space,sans-serif;max-width:390px;letter-spacing:-.5px;margin:0;color:#e9edf3}}
    .rule {{height:5px;width:68px;background:#ff692e;margin-top:26px}}
    </style></head><body><main>
    <div class="lockup"><div class="mark"><i></i><i></i><i></i></div><span class="label">OPEN-WORLD DRIVING</span></div>
    <h1>ANANTA</h1><h2>ARCADE</h2>
    <p>Discover India-inspired roads. Drive your way.</p>
    <div class="rule"></div>
    </main></body></html>""", encoding="utf-8")
    try:
        page.goto(card.as_uri())
        page.evaluate("document.fonts.ready")
        page.screenshot(path=str(branding / "share-card.jpg"), type="jpeg", quality=88, animations="disabled")
    finally:
        card.unlink(missing_ok=True)
        browser.close()
