import {Soundscape} from './audio.ts';
import {CameraRig} from './camera.ts';
import {Harbour} from './render/scene.ts';
import {World} from './simulation/world.ts';
import {FixedClock,DT} from './simulation/clock.ts';
import {controls,el} from './ui/controls.ts';

function boot(){
  const canvas=el<HTMLCanvasElement>('world');
  const world=new World();
  const clock=new FixedClock();
  const rig=new CameraRig(world.render(),innerWidth/innerHeight);
  const harbour=new Harbour(canvas);
  const sound=new Soundscape();
  const ui=controls(world,rig,harbour,sound,clock);
  let lastTime=0;
  const step=()=>{
    world.step(ui.read());
    const event=world.ferry.lastEvent;
    if(event && event.tick===world.tick && event.type==='Docked'){
      sound.arrival(event.id);
      ui.notify('F-07 docked at Pier 03',3.9);
    }
  };
  function animate(ms:number){
    if(!document.hidden) {
      const alpha=clock.frame(ms,step);
      const f=world.render(alpha);
      rig.update(f,Math.max(0,Math.min(DT*12,f.time-lastTime)));
      lastTime=f.time;
      harbour.draw(f,rig.camera);
      sound.update(f,rig.camera);
      ui.display(f);
    }
    requestAnimationFrame(animate);
  }
  if(location.hash==='#test') {
    Object.assign(window,{ferryTest:{
      snapshot:()=>({...world.snapshot(),mode:rig.state.mode,target:rig.state.target,progress:rig.state.progress,
        camera:rig.camera.matrixWorld.toArray(),fov:rig.camera.fov,near:world.inReach,
        sounds:{enabled:sound.enabled,state:sound.status,nodes:sound.nodeCount,bells:sound.bells},
        memory:{...harbour.renderer.info.memory},programs:harbour.renderer.info.programs?.length,
        calls:harbour.renderer.info.render.calls,triangles:harbour.renderer.info.render.triangles,
        background:clock.background,dropped:clock.dropped}),
    }});
  }
  requestAnimationFrame(animate);
}

try{boot()}catch(error){
  console.error(error);
  el('error').textContent='The harbour needs WebGL2. Enable hardware acceleration or try a current browser, then reopen this file.';
  el('error').hidden=false;
}
