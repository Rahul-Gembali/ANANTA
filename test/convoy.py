"""Local browser-to-browser pairing. Uses no media, relay or external host."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get("BROWSER_PATH"))
    context=b.new_context()
    host=context.new_page()
    guest=context.new_page()
    for tab in [host,guest]:
        tab.goto(os.environ.get("GAME_URL","http://127.0.0.1:5173")+"/src/convoy.ts")
        tab.evaluate("""async()=>{let {link}=await import('/src/convoy.ts');window.net=link(()=>{})}""")
    host.evaluate("net.pair('invite')")
    invite=host.evaluate("net.code")
    assert invite.startswith(("AN1-","TAB-"))
    guest.evaluate("s=>net.pair('join',s)", invite)
    if invite.startswith("AN1-"):
        answer=guest.evaluate("net.code")
        assert answer.startswith("AN1-")
        host.evaluate("s=>net.pair('accept',s)",answer)
    print("WebRTC" if invite.startswith("AN1-") else "Browser window fallback",flush=True)
    for page in [host,guest]:
        page.wait_for_function("net.connected()",timeout=13000)
    host.evaluate("""net.send({x:1,s:5,yaw:.45,v:15,grade:0,bank:0,braking:.2},{id:3,seed:23},2,'#afae33',true)""")
    guest.wait_for_function("net.pose?.car===2")
    assert guest.evaluate("net.pose.brake && net.pose.lights && net.pose.x===1")
    guest.evaluate("net.close()")
    host.wait_for_function("!net.connected()")
    print("Two separate pages paired, received car pose and disconnected.")
    b.close()
