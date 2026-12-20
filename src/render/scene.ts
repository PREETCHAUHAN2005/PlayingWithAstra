import {Color,DirectionalLight,FogExp2,Group,HemisphereLight,MeshBasicMaterial,Scene,WebGLRenderer} from 'three';
import type {PerspectiveCamera} from 'three';
import type {Frame} from '../simulation/world.ts';
import {houses,market,moorings,SWITCH,SIGNAL,LIGHTHOUSE,posts,tables} from '../simulation/harbour.ts';
import {Shapes} from './geometry.ts';

export type Quality = 'Balanced'|'Economy';
export class Harbour {
  readonly scene = new Scene();
  readonly renderer:WebGLRenderer;
  readonly boat = new Group();
  private lamp=new MeshBasicMaterial({color:0xffae35});
  private wake = new Group();
  quality:Quality='Balanced';
  constructor(canvas:HTMLCanvasElement) {
    this.renderer=new WebGLRenderer({canvas,antialias:true,alpha:false});
    this.scene.background=new Color(0x527ba3);
    this.scene.fog=new FogExp2(0x7c9cb7,.012);
    const sun=new DirectionalLight(0xffdfa8,2.25);
    sun.position.set(5,10,3);
    this.scene.add(new HemisphereLight(0xcde6ff,0x685e60,1.65),sun,this.boat,this.wake);
    const q=new Shapes();
    q.box([0,-.17,0],[350,.34,350],0x165972);
    q.box([0,.5,12],[40,1,24],0x596470);
    q.box([0,.8,15],[40,1.66,20],0x595b63);
    q.box([7.9,.49,-2.4],[9.5,.98,4.8],0x91776d);
    for(let i=0;i<6;i++) q.box([0,1+i*.11,2.6+i*.4],[40,.21,.4],0x6f8591);
    for(const b of [...houses,...tables]){
      const h=houses.includes(b)?6:1;
      q.box([(b.left+b.right)/2,1.63+h/2,(b.front+b.back)/2],[b.right-b.left,h,b.back-b.front],0xb16946);
    }
    const light=new Shapes();
    for(const p of posts)q.cylinder([p.x,3.42,p.z],.095,3.6,0x492925);
    for(const p of moorings)q.cylinder([p.x,p.z>3?2.2:1.48,p.z],.23,1.25,0x4a3838);
    for(let i=0;i<28;i++){
      q.box([market.left+i*.5+.25,5.14,8.51],[.5,.08,8.4],i%2?0xb93a29:0xffddac);
    }
    q.box([SWITCH.x,1.85,SWITCH.z],[.6,1.8,.46],0xffae14);
    q.cylinder([SIGNAL.x,2.7,SIGNAL.z],.135,3.4,0x38415a);
    light.cylinder([SIGNAL.x,4.6,SIGNAL.z],.44,.82,0xffffff);
    q.cylinder([LIGHTHOUSE.x,4.8,LIGHTHOUSE.z],2,11,0xffeddd,16,1.25);
    q.cylinder([LIGHTHOUSE.x,7.9,LIGHTHOUSE.z],1.53,2,0xcc4422,16,1.44);
    q.finish(this.scene);
    light.finish(this.scene,this.lamp);
    new Shapes().box([0,.26,0],[10.8,1.2,3.6],0xd94224)
      .box([0,1.04,0],[10.8,.62,3.65],0xffefd9)
      .box([-.4,2.21,0],[8.6,2.05,3.2],0xf8e4bd)
      .box([0,2.5,0],[7.9,.87,3.23],0x162d42)
      .box([-.4,3.42,0],[9.2,.25,3.47],0x3b5e7b)
      .box([2.3,4.2,0],[2.83,1.54,2.74],0xffedcf).finish(this.boat);
    new Shapes().box([-7,.018,0],[6,.02,3],0xb2eaea).finish(this.wake);
  }
  resize(width:number,height:number){
    const scale=Math.min(1,(this.quality==='Balanced'?1:.666667));
    this.renderer.setSize(Math.round(width*scale),Math.round(height*scale),false);
  }
  draw(f:Frame,camera:PerspectiveCamera) {
    const {ship}=f;
    this.boat.position.set(ship.x,.045*Math.sin(f.time*1.8),ship.z);
    this.boat.rotation.y=ship.heading;
    this.wake.position.set(ship.x,0,ship.z);
    this.wake.rotation.y=ship.heading;
    this.wake.visible=ship.speed>.1;
    this.lamp.color.set(f.state==='Docked'?0x62ffc2:f.state==='Called'?0xfff5c9:0xfca639);
    (this.scene.fog as FogExp2).density=.012*Math.min(1,13/camera.position.y);
    this.renderer.render(this.scene,camera);
  }
}
