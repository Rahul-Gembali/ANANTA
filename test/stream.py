"""Check a running development build using Playwright. See TESTING.md."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("BROWSER_PATH"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    page = browser.new_page(viewport={"width":820, "height":500})
    page.set_default_timeout(120000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
        window.requestAnimationFrame = callback => {window.nextFrame = callback}
        window.step = () => window.nextFrame(performance.now()+100)
        window.press = a => document.querySelector('[data-act="'+a+'"]').click()
    """)
    page.goto(os.environ.get("DEV_URL","http://127.0.0.1:5173/")+"?webgl")
    page.wait_for_function("typeof window.inspectDrive==='function'", polling=200)

    def check(name):
        page.evaluate("step()")
        report = page.evaluate("""() => {
            const {scene, land, renderer, fleet, road} = inspectDrive();
            let meshes=0, instanced=0, missing=0, off=0, nonindexed=0;
            scene.traverse(o=>{
              if (!o.isMesh) return;
              meshes++;
              if(o.isInstancedMesh) instanced++;
              if(!o.geometry.index) nonindexed++;
              if(!o.frustumCulled) off++;
              if(!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
              if(!Number.isFinite(o.geometry.boundingSphere.radius) ||
                  (o.isInstancedMesh && !Number.isFinite(o.boundingSphere?.radius))) missing++;
            });
            return {meshes,instanced,missing,off,nonindexed,vertices:land.cornerCounts,
              chunks:land.chunks.size, traffic:fleet.fleet.length, route:road.id,
              scale:renderer.getPixelRatio()}
        }""")
        print(name, report, flush=True)
        assert not report["missing"] and not report["off"] and not report["nonindexed"] and not errors, errors
        return report

    assert check("start")["route"] == 3
    # The two welded sports models use the same steer, spin and travel as the other three.
    for i in [4,3]:
        page.evaluate("press('prev');step()")
        assert page.evaluate("""i=>{
           const {scene,o}=inspectDrive()
           return o.car===i && scene.getObjectsByProperty("name","rolling").length===4
        }""",i)
    page.evaluate("press('drive')")
    assert check("drive")["traffic"] > 0
    page.evaluate("press('camera');step()")
    assert page.evaluate("""()=>{
        const {scene}=inspectDrive()
        return scene.getObjectByName('Driver cabin').visible && scene.getObjectByName('Rear mirror').visible && document.querySelector('#speed').hidden
    }""")
    page.evaluate("""()=>{press('settings');document.querySelector('[data-set=solo]').click();press('close')}""")
    assert check("solo")["traffic"] == 0
    page.evaluate("press('route');press('setroute6')")
    for distance in [440,1050,2160,3840,4800,70000,-148882,1234567]:
        page.evaluate("""d=>{
            const {road,p}=inspectDrive();
            p.s=d; p.x=road.x(d)-2; p.yaw=road.yaw(d); p.v=0;
            step();
        }""", distance)
        current=check(distance)
        assert current["route"] == 6 and current["chunks"] <= 13
        assert current["scale"] >= 1 and current["traffic"] == 0
    page.keyboard.press("j")
    assert check("return")["route"] == 3
    browser.close()
