"""Run against Vite. Accelerate position and time between targets, then step
the real renderer and physics to test transitions and score persistence."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("BROWSER_PATH"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    page = browser.new_page(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True)
    page.set_default_timeout(120000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
        localStorage.setItem('ananta-standalone-1',JSON.stringify({quality:'Low',solo:true,seed:23}))
        window.requestAnimationFrame=f=>window.nextFrame=f
        window.step=()=>window.nextFrame(performance.now()+100)
        window.act=a=>document.querySelector('[data-act="'+a+'"]').click()
    """)
    page.goto(os.getenv("GAME_URL","http://127.0.0.1:5173") + "/?webgl")
    page.wait_for_function("typeof inspectDrive==='function'", polling=200)

    def sim(js):
        return page.evaluate("()=>{const {run,p,road,o,play,scene}=inspectDrive();" + js + "}")

    def frame(js=""):
        page.wait_for_timeout(70)
        sim(js + ";step()")
        assert not errors, errors

    def shot(name):
        if os.getenv("CAPTURE_DIR"):
            page.screenshot(path=os.path.join(os.environ["CAPTURE_DIR"],name+".jpg"))

    frame()
    page.wait_for_function("document.querySelector('#load').hidden",polling=200)
    page.keyboard.press("c")
    assert page.locator(".eventTile").count() == 5
    sim("act('brief-rally');act('launchEvent');act('recover')")
    frame()
    assert sim("return p.s===0 && !run.started && o.solo && scene.getObjectByName('Challenge gates').visible")
    shot("start")
    page.keyboard.down("w")
    frame()
    page.keyboard.up("w")
    elapsed = sim("act('pause');return run.elapsed")
    frame()
    assert elapsed > 0 and elapsed == sim("return run.elapsed")
    sim("act('close')")
    for i in range(9):
        frame("""const g=run.gate
            run.elapsed+=5
            p.s=g.s+.15;p.x=road.x(p.s)+g.lane;p.yaw=road.yaw(p.s);p.v=12
            run.lastS=g.s-.12;run.lastX=p.x""")
        assert sim("return run.hits") == i+1
        print("Gate", i+1, "route", sim("return road.id"), flush=True)
    assert sim("return run.finished && run.splits.length===3 && run.penalty===0")
    assert page.locator(".raceResult").is_visible()
    shot("finish")
    best = sim("return +localStorage.getItem('ananta-standalone-event-1-rally-23')")
    assert best and best == sim("return run.score")
    frame("act('retryEvent')")
    assert sim("return !run.started && !run.hits && !run.elapsed && road.id===3")
    sim("act('pause');act('events')")
    assert "Silver" in page.locator(".rally").text_content()
    assert "2 / 12" in page.locator(".medalBar").text_content()
    shot("medals")
    page.set_viewport_size(dict(width=740,height=360))
    sim("act('brief-tea')")
    shot("teawide")
    frame("act('launchEvent')")
    frame("""p.s=run.gate.s;p.v=0;p.x=road.x(p.s)
        run.started=true;run.hold=.49""")
    assert sim("return run.hits===1 && run.index===1")
    sim("act('pause');act('events');act('brief-drift')")
    shot("driftwide")
    frame("act('launchEvent')")
    frame("run.elapsed=59.99;p.v=15;run.chain=321;run.chainTime=1")
    assert sim("return run.finished && run.score===321")
    sim("act('events');act('brief-weave')")
    frame("act('launchEvent')")
    frame("""p.s=run.gate.s;p.x=road.x(p.s)+run.gate.lane
        p.yaw=road.yaw(p.s);p.v=9;run.lastS=p.s-.12;run.lastX=p.x""")
    assert sim("return run.points===100")
    sim("act('pause');act('events');act('brief-daily')")
    frame("act('launchEvent')")
    seed = sim("return road.seed")
    assert sim("return road.seed===run.course.seed && o.seed===23")
    frame("act('pause');act('retryEvent')")
    assert sim("return road.seed") == seed
    frame("act('pause');act('quitEvent')")
    assert sim("return play && !run && o.solo && !scene.getObjectByName('Challenge gates').visible")
    assert not page.locator("#eventHud").is_visible()
    assert page.locator("#navigation").is_visible()
    frame("act('garage');act('drive')")
    assert sim("return play && !run && road.city && road.seed===23")
    assert not errors, errors
    print("All challenges, pause, medals, best, retry, quit and free drive passed.")
    browser.close()
