"""Verify the published single-file build on a simulated mobile browser, without network."""
import functools
import http.server
import os
import tempfile
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as root:
    Path(root, "ANANTA").symlink_to(Path(__file__).resolve().parents[1] / "docs", target_is_directory=True)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0),
        functools.partial(http.server.SimpleHTTPRequestHandler, directory=root))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/ANANTA/"
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("BROWSER_PATH"),
            args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
        context = browser.new_context(viewport={"width":390, "height":700},
            has_touch=True, is_mobile=True, reduced_motion="reduce")
        context.set_default_timeout(90000)
        context.add_init_script("""
          if (!localStorage.getItem("ananta-standalone-1"))
            localStorage.setItem("ananta-standalone-1",JSON.stringify({
              quality:"Low",solo:true,shadows:false,reflect:false,planar:false,
              roadMirror:false,clouds:false,bloom:false,rays:false,blur:false,mirror:false
            }));
          localStorage.setItem("ananta-arcade-1",JSON.stringify({assist:60,sentinel:true}));
          window.requestAnimationFrame = f => { window.nextFrame=f; };
          window.step=() => window.nextFrame(performance.now()+100);
        """)
        errors = []
        def open_game():
            page = context.new_page()
            page.on("pageerror", lambda e: errors.append(str(e)))
            response = page.goto(url+"?webgl")
            assert response and response.ok, response
            page.wait_for_function("typeof window.nextFrame==='function'", polling=200)
            page.evaluate("step()")
            return page, response

        page,_ = open_game()
        page.wait_for_function("navigator.serviceWorker.controller !== null", polling=200)
        assert page.evaluate("async () => !!(await caches.match(location.origin+'/ANANTA/index.html'))")
        page.close()
        context.set_offline(True)
        page,response = open_game()
        assert response.from_service_worker, "offline navigation not served by service worker"
        page.locator('[data-act=drive]').click(force=True)
        page.evaluate("step()")
        page.locator('[data-act=settings]').click(force=True)
        assert page.locator('[data-set=assist]').input_value() == "0"
        assert not page.locator('[data-set=bendAssist]').is_checked()
        assert page.locator('#offline-status').inner_text() == "Ready to play offline"
        page.locator('[data-set=steer]').select_option("Wheel")
        page.get_by_role('button',name='Close',exact=True).click(force=True)
        # Use genuine wheel pointer input and real accelerator input.
        assert page.locator('#wheel-controls').is_visible()
        assert not page.locator('#turn-buttons').is_visible()
        assert page.evaluate("""async () => {
          const image = document.querySelector('#wheel-rim');
          await image.decode();
          return image.naturalWidth === 640 && image.src.startsWith('data:image/webp');
        }"""), "wheel artwork must be included offline"
        wheel = page.locator('#steering-wheel').bounding_box()
        pedals = page.locator('#pedal').bounding_box()
        assert wheel["x"] + wheel["width"] < pedals["x"], "steering and pedals overlap"
        page.screenshot(path=os.environ.get("WHEEL_SCREENSHOT", "/tmp/ananta-wheel-test.png"))
        x,y = wheel["x"]+wheel["width"]/2,wheel["y"]+wheel["height"]/2
        r = wheel["width"]*0.35
        page.mouse.move(x,y-r)
        page.mouse.down()
        page.mouse.move(x+r,y,steps=5)
        assert page.evaluate("parseFloat(document.querySelector('#wheel-rim').style.getPropertyValue('--wheel-angle'))") > 25
        before_release = page.evaluate("parseFloat(document.querySelector('#wheel-rim').style.getPropertyValue('--wheel-angle'))")
        page.mouse.up()
        page.evaluate("step()")
        assert 0 < page.evaluate("parseFloat(document.querySelector('#wheel-rim').style.getPropertyValue('--wheel-angle'))") < before_release
        # A real two-finger touch must preserve wheel ownership while the
        # right thumb accelerates. Releasing the wheel leaves GAS held.
        cdp = context.new_cdp_session(page)
        gas = page.locator('[data-key=KeyW]').bounding_box()
        gx, gy = gas["x"]+gas["width"]/2, gas["y"]+gas["height"]/2
        def touches(kind, points):
            cdp.send("Input.dispatchTouchEvent", {"type":kind,"touchPoints":points})
        def pt(i, px, py):
            return {"id":i,"x":px,"y":py}
        touches("touchStart", [pt(1,x,y-r)])
        touches("touchStart", [pt(1,x,y-r),pt(2,gx,gy)])
        touches("touchMove", [pt(1,x-r,y),pt(2,gx,gy)])
        assert page.locator('[data-key=KeyW]').evaluate("el => el.classList.contains('pressed')")
        page.evaluate("step()")
        assert int(page.locator("#kmh").inner_text()) > 0
        touches("touchEnd", [])
        assert not page.locator('[data-key=KeyW]').evaluate("el => el.classList.contains('pressed')")
        page.locator('[data-act=settings]').click(force=True)
        page.locator('[data-set=steer]').select_option("Tilt")
        page.get_by_role('button',name='Close',exact=True).click(force=True)
        page.evaluate("""() => {
          window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:0,gamma:0,alpha:0}));
        }""")
        page.locator('[data-act=centerTilt]').click(force=True)
        page.evaluate("""() => {
          window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:0,gamma:30,alpha:0}));
        }""")
        assert not page.locator('#turn-buttons').is_visible()
        assert page.locator('#tilt-controls').is_visible()
        page.keyboard.down("w")
        for _ in range(4):
            page.evaluate("step()")
        page.keyboard.up("w")
        assert int(page.locator("#kmh").inner_text()) > 0, "offline driving did not accelerate"
        assert page.evaluate("JSON.parse(localStorage.getItem('ananta-arcade-1')).sentinel")
        assert not errors, errors
        print("Offline reload, manual defaults, virtual wheel, calibrated tilt and isolated storage passed.", flush=True)
        browser.close()
    server.shutdown()
