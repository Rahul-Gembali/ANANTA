"""Start Vite first. Exercise the trip, studio and traffic in the actual renderer."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('BROWSER_PATH'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    context=b.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
    context.add_init_script("""window.requestAnimationFrame=f=>window.nextFrame=f;
      window.step=()=>window.nextFrame(performance.now()+100)
      window.act=a=>document.querySelector('[data-act="'+a+'"]').click()""")
    errors=[]
    def page():
        pg=context.new_page()
        pg.set_default_timeout(120000)
        pg.on("pageerror",lambda e:errors.append(str(e)))
        pg.goto(os.getenv('GAME_URL','http://127.0.0.1:5173')+'/?webgl')
        pg.wait_for_function('typeof window.inspectDrive==="function"',polling=200)
        pg.evaluate("""()=>{step();act('settings')
          const e=document.querySelector('[data-set=quality]')
          e.value='Low'; e.dispatchEvent(new Event('input',{bubbles:true}))
          act('close');act('drive');step()}""")
        return pg
    p=page()
    def run(js):
        return p.evaluate("()=>{const {p,trip,film,fleet,o,road}=inspectDrive();"+js+"}")
    p.evaluate("act('route');act('plan');act('drop2');act('beginTrip')")
    p.keyboard.down("w")
    for _ in range(6):
        p.wait_for_timeout(112)
        p.evaluate('step()')
    p.keyboard.up("w")
    data=run("return [p.s,trip.score,film.recorder.duration]")
    assert data[0]>0 and data[2]>.2
    p.evaluate("act('pause');act('replay');step();step()")
    assert data[:2]==run("return [p.s,trip.score]")
    p.evaluate("act('angle');act('rate');act('leaveStudio');act('pause');act('photo');step()")
    with p.expect_download() as shot:
        p.evaluate('act("snap");step()')
    assert shot.value.path().stat().st_size>3500
    p.evaluate('act("leaveStudio")')
    for i in [0,1]:
        p.wait_for_timeout(80)
        run("p.s=2000;p.x=road.x(p.s)-2.1;p.yaw=road.yaw(p.s);p.v=10;step()")
        if i==0:
            assert run("return trip.index===1&&o.route===1&&p.v>9")
    assert 'TRIP COMPLETE' in p.locator('#panel').inner_text().upper()
    p.evaluate('act("again");step()')
    assert run("return trip.index===0&&o.route===0")
    print("Replay froze the clock. Photo exported, both stages finished and restart passed.",flush=True)
    p.evaluate("act('pause');act('city');step();act('pause');act('pair');act('local')")
    code=p.locator("#myCode").input_value()
    assert code.startswith("TAB-")
    guest=page()
    guest.evaluate("""code=>{act('pause');act('pair');document.querySelector('#theirCode').value=code;act('join')}""",code)
    for pg in [p,guest]:
        pg.wait_for_function("inspectDrive().partner.network.connected()",polling=100)
    guest.evaluate("act('close');inspectDrive().p.s=14;step()")
    p.wait_for_function("inspectDrive().partner.network.pose?.s>10",polling=50)
    p.evaluate("act('close');step()")
    print(p.locator("#partner").text_content(),flush=True)
    assert "ahead" in p.locator("#partner").text_content()
    print("Connected two game windows and rendered a friend's car.",flush=True)
    assert not errors,errors
    b.close()
