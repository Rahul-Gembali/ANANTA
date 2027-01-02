"""Test the automatic city exit with actual WebGL rendering and mobile input."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("BROWSER_PATH"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    page = browser.new_page(viewport={"width": 390, "height": 700}, has_touch=True,
                            is_mobile=True, reduced_motion="reduce")
    page.set_default_timeout(120000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
      localStorage.setItem("ananta-standalone-1", JSON.stringify({
        quality:"Low", solo:true, shadows:false, reflect:false, planar:false,
        roadMirror:false, clouds:false, bloom:false, rays:false, blur:false,
        mirror:false, orbitReset:false, assist:60, bendAssist:true
      }));
      window.requestAnimationFrame = callback => { window.nextFrame = callback; };
      window.step = () => window.nextFrame(performance.now() + 100);
      window.press = a => document.querySelector('[data-act="'+a+'"]').click();
      window.report = () => {
        const d = inspectDrive(), cover = document.querySelector("#routeTransition");
        return { route: d.road.id, view: d.view, zoom: d.zoom, phase:d.crossing?.phase,
          opacity:Number(cover.style.opacity), hidden:cover.hidden, speed:d.p.v,
          assist:d.o.assist, bend:d.o.bendAssist, distance:d.p.dist, damage:d.p.damage,
          held:document.querySelector('[data-key="KeyW"]').classList.contains("pressed") };
      };
    """)
    page.goto(os.environ.get("DEV_URL", "http://127.0.0.1:5173/") + "?webgl")
    page.wait_for_function("typeof window.inspectDrive==='function'", polling=200)
    page.evaluate("step()")
    page.evaluate("press('drive'); press('camera'); step()")
    page.evaluate("""() => {
      const d = inspectDrive();
      const canvas = document.querySelector('#view');
      canvas.dispatchEvent(new WheelEvent("wheel", {deltaY: 250}));
      d.p.x = -2.12; d.p.s = 591.7; d.p.yaw = 0;
      d.p.v = 24; d.p.dist = 400; d.p.damage = 0.2;
    }""")
    before = page.evaluate("report()")
    assert before["route"] == 3 and before["view"] != 0
    assert before["assist"] == 0 and not before["bend"], before
    # Send genuine touch input, so pointer capture and the pressed style
    # are exercised in addition to the simulated vehicle state.
    session = page.context.new_cdp_session(page)
    gas = page.locator('[data-key="KeyW"]').bounding_box()
    session.send("Input.dispatchTouchEvent", {
        "type":"touchStart", "touchPoints":[{"x":gas["x"]+gas["width"]/2,
                                            "y":gas["y"]+gas["height"]/2}]
    })
    assert page.evaluate("report().held")
    page.evaluate("step()")
    assert page.evaluate("report().route === 3 && !report().hidden")
    arrived = False
    for _ in range(12):
        page.wait_for_timeout(100)
        page.evaluate("step()")
        q = page.evaluate("report()")
        print(q, flush=True)
        assert q["view"] == before["view"] and q["zoom"] == before["zoom"], q
        assert q["held"], q
        if q["route"] != 3:
            assert q["route"] == 0 and q["distance"] >= 400
            assert abs(q["damage"] - 0.2) < 0.002
            arrived = True
            if q["hidden"]:
                break
    assert arrived and q["hidden"] and q["speed"] >= 23, q
    session.send("Input.dispatchTouchEvent", {"type":"touchEnd", "touchPoints":[]})
    assert not page.evaluate("report().held")
    assert not errors, errors
    page.screenshot(path="route-transition.png")
    browser.close()
