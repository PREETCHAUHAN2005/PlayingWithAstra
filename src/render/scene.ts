import {village} from './village.ts';
import {fishMarket} from './market.ts';
import {Group,Scene,WebGLRenderer} from 'three';
import type {PerspectiveCamera} from 'three';
import type {Frame} from '../simulation/world.ts';

import {paving} from './paving.ts';
import {quay} from './quay.ts';
import {horizon} from './horizon.ts';
import {rain} from './rain.ts';
import {weather} from './materials.ts';
import {Water} from './water.ts';
import {Vessel} from './vessel.ts';

export type Quality = 'Balanced'|'Economy';
export class Harbour {
  readonly scene = new Scene();
  readonly renderer:WebGLRenderer;
  readonly vessel = new Vessel();
  readonly water=new Water(this.scene);
  readonly drops=rain();
  readonly backdrop;
  fixedBuffer=false;
  readonly stalls=new Group();
  readonly shops=new Group();
  readonly pier=new Group();
  readonly pavement=new Group();
  readonly signal=quay(this.pier);
  private omitted='';
  isolateCost(omit:string){
    this.omitted=omit;
    this.stalls.visible=omit!=='market';
    this.shops.visible=omit!=='village';
    this.pier.visible=omit!=='pier';
    this.pavement.visible=omit!=='paving';
    this.water.ocean.visible=omit!=='sea';
    this.drops.visible=omit!=='rain';
    this.vessel.group.visible=omit!=='ferry';
  }
  quality:Quality='Balanced';
  constructor(canvas:HTMLCanvasElement) {
    this.renderer=new WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.info.autoReset=false;
    this.scene.add(this.vessel.group,this.stalls,this.pier,this.shops);
    this.water.surface.add(this.drops,this.pavement);
    this.backdrop=horizon(this.scene);
    // The mirror sees the coast, sky, vessel, dock lights and canopy. It
    // omits individual roof tiles, trays of fish and buildings behind the quay.
    this.scene.traverse(o=>o.layers.enable(1));
    fishMarket(this.stalls);
    village(this.shops);
    paving(this.pavement);
  }
  resize(width:number,height:number) {
    const balanced=this.quality==='Balanced';
    if(this.fixedBuffer){width=balanced?1920:1280;height=balanced?1080:720}
    const scale=balanced?Math.min(1,1920/width,1080/height):Math.min(1,1280/width,720/height);
    const w=Math.round(width*scale),h=Math.round(height*scale);
    this.renderer.setSize(w,h,false);
    this.water.resize(w,h,balanced);
    this.drops.geometry.setDrawRange(0,balanced?14400:6400);
  }
  draw(f:Frame,camera:PerspectiveCamera,reduced=false,chart=0) {
    const {ship,state}=f;
    const u=weather;
    u.uTime.value=f.time;
    u.uGust.value=f.gust;
    u.uSweep.value=f.sweep;
    u.uMotion.value=reduced?0:1;
    u.uShip.value.set(ship.x,ship.heading,ship.z);
    u.uSpeed.value=ship.speed;
    u.uChart.value=chart;
    this.backdrop.visible=chart<.93&&this.omitted!=='shore';
    this.backdrop.position.y=-27*Math.pow(chart,3);
    u.uDetail.value=this.quality==='Balanced'?1:0;
    u.uSignal.value.set(...(state==='Docked'?[.17,1,.63]:state==='Called'?[1,.79,.26]:[1,.48,.12]) as [number,number,number]);
    // Keep fine geometry off distant views, without mutating scene ownership.
    if(camera.position.y<29)camera.layers.enable(2);
    else camera.layers.disable(2);
    if(camera.position.y<10 && camera.position.z> -5 && camera.position.x<7)camera.layers.enable(3);
    else camera.layers.disable(3);
    this.signal(f);
    this.vessel.update(f,u.uMotion.value);
    this.renderer.info.reset();
    if(this.omitted!=='reflection')this.water.reflect(this.renderer,this.scene,camera);
    this.renderer.render(this.scene,camera);
  }
}
