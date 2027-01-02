"""Portrait regression checks for the built game using Chromium touch emulation."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("BROWSER_PATH"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    page = browser.new_page(viewport={"width":390, "height":844}, has_touch=True, is_mobile=True)
    page.set_default_timeout(100000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
        if(!localStorage.getItem("ananta-standalone-1"))
          localStorage.setItem("ananta-standalone-1", JSON.stringify({car:0, paint:[1,2,0], route:5}));
    """)
    page.goto(Path("docs/index.html").resolve().as_uri()+"?webgl")
    page.wait_for_selector("#load",state="hidden")

    def tap(action):
        page.locator(f'[data-act="{action}"]:visible').first.tap()

    assert page.evaluate("async () => {const img = document.querySelector('#load img'); await img.decode(); return img.naturalWidth < img.naturalHeight}")
    assert page.locator("#way").text_content() == "Ananta City"
    tap("prev")
    assert page.locator("#car").text_content() == "Vajra E"
    tap("prev")
    assert page.locator("#car").text_content() == "Agni RS"
    tap("color2")
    tap("drive")
    page.wait_for_selector("#hud",state="visible")
    if page.evaluate("document.fullscreenEnabled"):
        tap("full")
        page.wait_for_function("!!document.fullscreenElement",polling=150)
        tap("full")
        page.wait_for_function("!document.fullscreenElement",polling=150)
        print("Entered and left fullscreen",flush=True)
    tap("settings")
    page.locator("[data-set=solo]").check()
    page.locator("[data-set=collisions]").uncheck()
    assert page.locator("[data-set=damage]").is_checked()
    tap("close")
    page.wait_for_function("document.querySelector('#meter').textContent.match(/[0-9] FPS.*[0-9] ms.*MB/)",polling=250)
    print(page.locator("#meter").text_content(),flush=True)
    tap("camera")
    page.wait_for_selector("#speed",state="hidden")
    page.wait_for_selector("#fx",state="visible")
    tap("settings")
    page.locator("[data-set=mirror]").uncheck()
    tap("close")
    tap("route")
    tap("setroute2")
    page.wait_for_selector("#speed",state="visible")
    page.reload()
    page.wait_for_selector("#load",state="hidden")
    assert page.locator("#way").text_content() == "Ananta City"
    assert page.locator("#car").text_content() == "Agni RS"
    tap("settings")
    assert not page.locator("[data-set=mirror]").is_checked()
    assert page.locator("[data-set=solo]").is_checked()
    assert not page.locator("[data-set=collisions]").is_checked()
    assert page.locator("[data-set=damage]").is_checked()
    assert not errors, errors
    print("Portrait touch controls, saved paint migration, vehicle selection and city reload passed.")
    browser.close()
