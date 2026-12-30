"""Render the sound graph in Chromium. Start npm run dev first."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get("BROWSER_PATH"))
    page=b.new_page()
    # Load a blank page on the Vite origin. No graphics context is required.
    page.goto(os.getenv("GAME_URL","http://127.0.0.1:5173")+"/src/sound.ts")
    outputs=page.evaluate("""async () => {
        const {sound}=await import('/src/sound.ts')
        const {defaults,initial,Road,impact}=await import('/src/drive.ts')
        let context
        window.AudioContext=class extends OfflineAudioContext {
          constructor(){ super(2,24000,48000); context=this }
        }
        const stats={}
        async function measure(key,opts,hit=false,fleet=[]){
          const graph=sound(),p=initial(new Road(3))
          graph.start()
          Object.assign(p,{rpm:3600,v:21,gear:2,load:.85})
          if(hit)impact(p,20,true,.86,-1)
          graph.play(p,{...defaults,volumeWorld:0,...opts},1,false,false,true,fleet)
          const output=await context.startRendering()
          const channels=[0,1].map(i=>{
            let power=0,peak=0
            for(const value of output.getChannelData(i)){
              power+=value*value;peak=Math.max(peak,Math.abs(value))
            }
            return [Math.sqrt(power/output.length),peak]
          })
          stats[key]=channels
        }
        for(let i=0;i<5;i++)await measure('car'+i,{car:i})
        await measure("hit",{volumeMotor:0},true)
        await measure("off",{volumeMotor:0,collisions:false},true)
        await measure("mute",{mute:true},true)
        const bus=[{x:3,s:1,v:17,id:7,yaw:Math.PI}]
        await measure("passing",{volumeMotor:0},false,bus)
        await measure("trafficOff",{volumeMotor:0,volumeTraffic:0},false,bus)
        await measure("spray",{volumeMotor:0,volumeWorld:75,weather:"Rain"})
        return stats
    }""")
    for key, channels in outputs.items():
        print(key,channels)
        for rms,peak in channels:
            if key in ["mute","off","trafficOff"]:
                assert peak==0
            else:
                assert 0.001<rms<0.4 and peak<1
    assert outputs["hit"][1][0] > outputs["hit"][0][0]
    assert outputs["passing"][1][0] > outputs["passing"][0][0]
    b.close()
