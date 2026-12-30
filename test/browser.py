"""Optional Chromium smoke test. Run from the project root after npm run build.
Requires Python Playwright with Chromium. Set BROWSER_PATH to use a local binary.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as runner:
    browser = runner.chromium.launch(
        executable_path=os.environ.get("BROWSER_PATH"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    page = browser.new_page(viewport={"width": 680, "height": 428})
    page.set_default_timeout(90000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""
        window.requestAnimationFrame = callback => {window.nextFrame = callback}
        window.step = () => window.nextFrame(performance.now()+100)
    """)
    page.goto(Path("dist/ananta-arcade.html").resolve().as_uri()+"?webgl")
    page.wait_for_function("typeof window.nextFrame==='function'", polling=200)

    # Freeze before the first frame to check the self-contained launch art.
    assert page.locator("#load").is_visible()
    assert page.evaluate("async () => {const img = document.querySelector('#load img'); await img.decode(); return img.naturalWidth > img.naturalHeight}")
    assert page.locator("#launch-caption").inner_text() == "Preparing the garage"

    def step():
        page.evaluate("step()")

    def press(action):
        page.evaluate("""a=>document.querySelector('[data-act="'+a+'"]').click()""", action)

    step()
    page.wait_for_function("document.querySelector('#load').hidden", polling=100)
    assert page.locator("#garage").is_visible()
    press("settings")
    for setting in ["abs","tractionControl","bendAssist","stats","clouds","volumetric","caustics","roadMirror","planar","transmission","aces","flakes","parallax","cascades","smoke","heat","rays","blur","reflect"]:
        assert page.locator(f"[data-set={setting}]").is_checked()
    assert page.locator("a[href*='creativecommons.org']").count() >= 2
    press("close")
    press("next")
    press("color2")
    press("drive")
    step()
    page.keyboard.down("w")
    for _ in range(4):
        page.wait_for_timeout(130)
        step()
    page.keyboard.up("w")
    assert int(page.locator("#kmh").inner_text()) > 0
    press("route")
    press("setroute0")
    step()
    assert page.locator("#way").inner_text() == "Konkan Coast"
    press("camera")
    step()
    press("settings")
    page.evaluate('document.querySelector("[data-set=roadMirror]").click()')
    press("close")
    press("weather")
    press("rain")
    step()
    press("settings")
    page.evaluate('document.querySelector("[data-set=roadMirror]").click()')
    press("close")
    step()
    press("pause")
    press("city")
    step()
    assert page.locator("#way").inner_text() == "Ananta City"
    press("pause")
    press("garage")
    step()
    for route in [1, 2, 4, 5, 6]:
        press("route")
        press("setroute"+str(route))
        press("drive")
        step()
        assert page.locator("#hud").is_visible()
        press("pause")
        press("garage")
    assert not errors, errors
    browser.close()
    print("Garage, acceleration, cockpit, rain and all routes passed.")
