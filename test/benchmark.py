"""Local, synchronized WebGL throughput comparison for the portable build."""
import os
import statistics
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

paths = [Path(name).resolve() for name in (sys.argv[1:] or ["docs/index.html"])]
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("BROWSER_PATH"),
        args=["--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    errors = []
    pages = []
    for path in paths:
        page = browser.new_page(viewport={"width":480, "height":300})
        page.set_default_timeout(120000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda msg: errors.append(msg.text[:320]) if msg.type == "error" else None)
        page.add_init_script("""
            let clock=0, calls=0, tri=0, inst=0;
            window.requestAnimationFrame = f => {window.nextFrame=f};
            for (const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']) {
                const original=WebGL2RenderingContext.prototype[k];
                WebGL2RenderingContext.prototype[k]=function(...args){
                    calls++;
                    const n=k.includes('Instanced') ? args.at(-1) : 1;
                    inst += n>1 ? 1 : 0;
                    tri += (k.includes('Elements') ? args[1] : args[2])*n/3;
                    return original.apply(this,args)
                }
            }
            window.step=()=>{
                calls=tri=inst=0;
                const start=performance.now();
                window.nextFrame(clock+=16.667);
                const gl=document.getElementById('view').getContext('webgl2');
                gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
                return [performance.now()-start,calls,Math.round(tri),inst]
            }
            window.act=a=>document.querySelector('[data-act="'+a+'"]').click()
        """)
        start = time.monotonic()
        page.goto(path.as_uri()+"?webgl")
        page.wait_for_function('typeof window.nextFrame==="function"', polling=100)
        page.evaluate("""()=>{
            act('settings');
            const e=document.querySelector('[data-set=quality]');
            e.value="Low";
            e.dispatchEvent(new Event("input",{bubbles:true}));
            act('close');step()
        }""")
        print(path.name, path.stat().st_size, "bytes, load", round(time.monotonic()-start,3), flush=True)
        pages.append(page)
    for page in pages:
        page.evaluate('act("drive")')
    for section in ["city", "coast"]:
        for page in pages:
            if section == "coast":
                page.evaluate('act("route");act("setroute0")')
            page.keyboard.down("w")
            page.evaluate("step()")
            page.evaluate("step()")
        samples = [[] for _ in pages]
        # Alternate the order within each pair to share host load changes.
        for i in range(24 if len(pages)>1 else 10):
            for j in (range(len(pages)) if i%2 == 0 else reversed(range(len(pages)))):
                samples[j].append(pages[j].evaluate("step()"))
        for path, page, frames in zip(paths, pages, samples):
            ms = statistics.mean(a[0] for a in frames)
            print(path.name, section, round(1000/ms,3), "fps,", round(ms,2), "ms,",
                  "median", round(statistics.median(a[0] for a in frames),2),
                  "mean draws", round(statistics.mean(a[1] for a in frames),1),
                  "mean triangles", round(statistics.mean(a[2] for a in frames)),flush=True)
            page.keyboard.up("w")
    browser.close()
    assert not errors, errors
