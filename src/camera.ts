import {Euler, Matrix4, PerspectiveCamera, Quaternion, Vector3} from 'three';
import {eye,houses,inBlock,LIGHTHOUSE,market,SIGNAL} from './simulation/harbour.ts';
import {clamp,mix,smooth} from './simulation/math.ts';
import type {Frame} from './simulation/world.ts';

export type View='map'|'walk'|'inspect';
export type Target='F-07'|'Signal'|'Lighthouse';
export const targets:Target[]=['F-07','Signal','Lighthouse'];
export interface Pose {position:Vector3; rotation:Quaternion; fov:number}
export interface ViewState {
  pose:Pose; target:Target; mode:View; progress:number; source:Pose; duration:number;
}

export function targetPosition(id:Target,frame:Frame) {
  switch(id) {
    case 'Signal':return new Vector3(SIGNAL.x,3.85,SIGNAL.z);
    case 'Lighthouse':return new Vector3(LIGHTHOUSE.x,7.31,LIGHTHOUSE.z);
    default:return new Vector3(frame.ship.x,2.95,frame.ship.z);
  }
}
function look(from:Vector3,at:Vector3,fov:number):Pose {
  const matrix=new Matrix4().lookAt(from,at,new Vector3(0,1,0));
  return {position:from,rotation:new Quaternion().setFromRotationMatrix(matrix),fov};
}
function walk(frame:Frame,aspect:number):Pose{
  const {x,z,pitch,yaw}=frame.player;
  return {position:new Vector3(x,eye(z),z),rotation:new Quaternion().setFromEuler(new Euler(pitch,yaw,0,'YXZ')),
    fov:clamp(55/Math.pow(aspect/1.78,.38),52,82)};
}

const orbitRadius={'F-07':18.65,Signal:7.8,Lighthouse:33.4};
const ease = (u:number)=>u*u*u*(10+u*(-15+6*u));
const copyPose = (p:Pose)=>({position:p.position.clone(),rotation:p.rotation.clone(),fov:p.fov});

export class CameraRig {
  readonly camera = new PerspectiveCamera(55,1,.055,360);
  readonly state:ViewState;
  readonly map={x:3,z:-16,zoom:1};
  readonly orbit={angle:.49,elevation:.255,zoom:1};
  reduceMotion=false;
  chart=0;
  private sourceChart=0;
  private rotationProgress=0;
  private steep=false;
  private elapsed=0;
  private arch=0;
  private roofExit?: Vector3;
  private roofEntry?:Vector3;

  constructor(frame:Frame,aspect:number){
    this.camera.aspect=aspect;
    const pose=walk(frame,aspect);
    this.state={pose,source:copyPose(pose),mode:'walk',target:'F-07',progress:1,duration:0};
    this.apply(pose);
  }

  restart(frame:Frame){
    this.home();
    Object.assign(this.orbit,{zoom:1,angle:.49,elevation:.255});
    const pose=walk(frame,this.camera.aspect);
    Object.assign(this.state,{mode:'walk',target:'F-07',progress:1,source:copyPose(pose),duration:0});
    this.chart=this.sourceChart=0;
    this.apply(pose);
  }

  request(mode:View,frame:Frame,target=this.state.target) {
    const s=this.state;
    if (s.mode===mode && s.target===target) return;
    s.source=copyPose(s.pose);
    this.sourceChart=this.chart;
    this.rotationProgress=0;
    if(s.target!==target)Object.assign(this.orbit,{zoom:1,angle:target==='Signal'?1.08:.49,elevation:.255});
    s.mode=mode;
    s.target=target;
    this.elapsed=0;
    s.progress=0;
    const goal=this.destination(frame);
    const d=s.source.position.distanceTo(goal.position);
    s.duration=this.reduceMotion ? 0:clamp(.79+.006*d,.82,1.55);
    const land=(p:Vector3)=>p.z>2.9 && p.y<10.7 && Math.abs(p.x)<23;
    this.steep=(land(goal.position)||land(s.pose.position))&&d>7;
    this.arch=this.steep?13:Math.min(12,d*.43);
    // A market transition exits through the open side before it climbs.
    this.roofExit=this.door(s.pose.position);
    this.roofEntry=this.door(goal.position);
    if(!s.duration)this.update(frame,0);
  }

  select(target:Target,frame:Frame) {
    if(this.state.mode==='inspect')this.request('inspect',frame,target);
    else this.state.target=target;
  }

  private door(p:Vector3) {
    if(p.y>4.94)return;
    if(p.x< -1.25 && p.x> -2.13 && p.z>9.68 && p.z<14.25)return new Vector3(-1.62,3.55,p.z);
    if(inBlock(p,{...market,front:3.23},.65)){
      const z=p.z<8.5?2.41:14.2;
      const x=Math.abs(p.x-market.right)<Math.abs(p.x-market.left)?-1.45:-17.82;
      return Math.abs(x-p.x)<Math.abs(z-p.z) || (z>10 && p.x< -5.5) ?
        new Vector3(x,3.6,p.z) : new Vector3(p.x,3.6,z);
    }
    if(p.z>18.83)return new Vector3(p.x,3.6,18.63);
    for(const b of houses) {
      if(!inBlock(p,b,1.05))continue;
      const nearest=Math.min(Math.abs(b.front-p.z),Math.abs(b.back-p.z),Math.abs(b.left-p.x),Math.abs(b.right-p.x));
      if(nearest===Math.abs(b.left-p.x))return new Vector3(b.left-1.17,3.55,p.z);
      if(nearest===Math.abs(b.right-p.x))return new Vector3(b.right+1.17,3.55,p.z);
      return new Vector3(p.x,3.55,p.z<b.front?b.front-1.18:b.back+1.18);
    }
  }

  private mapHeight(){return 123/this.map.zoom * clamp(1.18/this.camera.aspect,1,1.95)}

  private destination(frame:Frame):Pose {
    const {mode,target}=this.state;
    const aspect=this.camera.aspect;
    if(mode==='walk')return walk(frame,aspect);
    if(mode==='map'){
      const {x,z}=this.map;
      const height=this.mapHeight();
      return look(new Vector3(x,height,z+height*.165),new Vector3(x,0,z),38);
    }
    const center=targetPosition(target,frame);
    const {angle,elevation,zoom}=this.orbit;
    const a=angle+(target==='F-07'?frame.ship.heading:0);
    const radius=orbitRadius[target]/zoom*clamp(1.36/aspect,1,1.65);
    const r=radius*Math.cos(elevation);
    const p=center.clone().add(new Vector3(Math.sin(a)*r,Math.sin(elevation)*radius,Math.cos(a)*r));
    p.y=Math.max(p.y,2.75);
    // Smooth clearance envelope from the water up over the shop eaves.
    // A hard threshold here would jolt a tracking view at the shoreline.
    const onshore=smooth((p.z+2.4)/10.8)*smooth((30-Math.abs(p.x))/8);
    const roof=7.6+Math.max(0,p.z-3.2)*.693;
    const ridge=smooth((-p.z-53)/15)*18;
    p.y=Math.max(p.y,mix(2.75,roof,onshore),ridge);
    return look(p,center,clamp(43/Math.pow(aspect/1.65,.24),39,57));
  }

  update(frame:Frame,dt:number) {
    const s=this.state;
    const goal=this.destination(frame);
    if(s.progress<1) {
      this.elapsed+=dt;
      s.progress=s.duration===0||this.reduceMotion?1:clamp(this.elapsed/s.duration,0,1);
    }
    this.chart=mix(this.sourceChart,s.mode==='map'?1:0,ease(s.progress));
    if(s.progress===1) return this.apply(goal);
    const t=s.progress,u=ease(t),a=s.source;
    let position:Vector3;
    const first=this.roofExit ? .23:0;
    const last=this.roofEntry? .77:1;
    if(this.roofExit && t<first)position=a.position.clone().lerp(this.roofExit,ease(t/first));
    else if(this.roofEntry && t>last)position=this.roofEntry.clone().lerp(goal.position,ease((t-last)/(1-last)));
    else {
      const k=ease((t-first)/(last-first));
      const from=this.roofExit??a.position,to=this.roofEntry??goal.position;
      const horizontal=this.steep?smooth((k-.175)/.65):k;
      position=from.clone().lerp(to,horizontal);
      position.y=mix(from.y,to.y,k)+4*k*(1-k)*this.arch;
    }
    // Tilt into a chart early, then hold it while descending. Interpolating
    // the remaining arc handles moving targets crossing the +/- pi seam.
    const tilt=(v:number)=>5*v/(1+4*v);
    const turn=s.mode==='map'?tilt(u):mix(u,1-tilt(1-u),this.sourceChart);
    const increment=clamp((turn-this.rotationProgress)/Math.max(1e-12,1-this.rotationProgress),0,1);
    this.rotationProgress=turn;
    const rotation=s.pose.rotation.clone().slerp(goal.rotation,increment);
    this.apply({position, rotation, fov:mix(a.fov,goal.fov,u)});
  }

  private apply(p:Pose) {
    this.state.pose=p;
    const c=this.camera;
    c.position.copy(p.position);
    c.quaternion.copy(p.rotation);
    c.fov=p.fov;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }

  resize(aspect:number) {
    this.camera.aspect=aspect;
    this.camera.updateProjectionMatrix();
  }

  drag(dx:number,dy:number,height:number) {
    if(this.state.mode==='map'){
      const scale=this.mapHeight()*.7/height;
      this.map.x=clamp(this.map.x-dx*scale,-35,35);
      this.map.z=clamp(this.map.z-dy*scale,-52,18);
    }else if (this.state.mode==='inspect'){
      this.orbit.angle-=dx*.006;
      this.orbit.elevation=clamp(this.orbit.elevation+dy*.005,-.035,1.32);
    }
  }
  zoom(factor:number) {
    if(this.state.mode==='map')this.map.zoom=clamp(this.map.zoom*factor,.76,3.4);
    if(this.state.mode==='inspect')this.orbit.zoom=clamp(this.orbit.zoom*factor,.66,2.18);
  }
  home(){Object.assign(this.map,{x:3,z:-16,zoom:1})}
}
