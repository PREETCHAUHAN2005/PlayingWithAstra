import {Euler, Matrix4, PerspectiveCamera, Quaternion, Vector3} from 'three';
import {eye,houses,inBlock,LIGHTHOUSE,market,SIGNAL} from './simulation/harbour.ts';
import {clamp,mix} from './simulation/math.ts';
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
    case 'Lighthouse':return new Vector3(LIGHTHOUSE.x,6.4,LIGHTHOUSE.z);
    default:return new Vector3(frame.ship.x,2.15,frame.ship.z);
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

const orbitRadius={'F-07':13,Signal:7.2,Lighthouse:21};
const ease = (u:number)=>u*u*u*(10+u*(-15+6*u));
const copyPose = (p:Pose)=>({position:p.position.clone(),rotation:p.rotation.clone(),fov:p.fov});

export class CameraRig {
  readonly camera = new PerspectiveCamera(55,1,.055,360);
  readonly state:ViewState;
  readonly map={x:3,z:-12,zoom:1};
  readonly orbit={angle:.49,elevation:.255,zoom:1};
  reduceMotion=false;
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

  request(mode:View,frame:Frame,target=this.state.target) {
    const s=this.state;
    if (s.mode===mode && s.target===target) return;
    s.source=copyPose(s.pose);
    if(s.target!==target)Object.assign(this.orbit,{zoom:1,angle:.49,elevation:.255});
    s.mode=mode;
    s.target=target;
    this.elapsed=0;
    s.progress=0;
    const goal=this.destination(frame);
    const d=s.source.position.distanceTo(goal.position);
    s.duration=this.reduceMotion ? 0:clamp(.79+.006*d,.82,1.55);
    this.arch=Math.min(12,d*.43);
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
    if(p.y>5.45 || !inBlock(p,market,.55))return;
    const z=p.z<8.5?3.5:13.75;
    const x=Math.abs(p.x-market.right)<Math.abs(p.x-market.left)?-1.8:-17.4;
    return Math.abs(x-p.x)<Math.abs(z-p.z) || (z>10 && p.x< -6) ?
      new Vector3(x,3.6,p.z) : new Vector3(p.x,3.6,z);
  }

  private destination(frame:Frame):Pose {
    const {mode,target}=this.state;
    const aspect=this.camera.aspect;
    if(mode==='walk')return walk(frame,aspect);
    if(mode==='map'){
      const {x,z,zoom}=this.map;
      const height=113/zoom * clamp(1.18/aspect,1,1.95);
      return look(new Vector3(x,height,z+height*.165),new Vector3(x,0,z),38);
    }
    const center=targetPosition(target,frame);
    const {angle,elevation,zoom}=this.orbit;
    const a=angle+(target==='F-07'?frame.ship.heading:0);
    const radius=orbitRadius[target]/zoom*clamp(1.36/aspect,1,1.65);
    const r=radius*Math.cos(elevation);
    const p=center.clone().add(new Vector3(Math.sin(a)*r,Math.sin(elevation)*radius,Math.cos(a)*r));
    p.y=Math.max(p.y,2.75);
    // Raise above shore roofs when orbiting back over the village.
    if(p.z>3.4 && p.z<26 && Math.abs(p.x)<24){
      const h=inBlock(p,market,1)?6.95:houses.some(b=>inBlock(p,b,1))||p.z>18.4?10.6:4.9;
      p.y=Math.max(p.y,h);
    }
    return look(p,center,clamp(43/Math.pow(aspect/1.65,.24),39,57));
  }

  update(frame:Frame,dt:number) {
    const s=this.state;
    const goal=this.destination(frame);
    if(s.progress<1) {
      this.elapsed+=dt;
      s.progress=s.duration===0||this.reduceMotion?1:clamp(this.elapsed/s.duration,0,1);
    }
    if(s.progress===1) return this.apply(goal);
    const t=s.progress,u=ease(t),a=s.source;
    let position:Vector3;
    const first=this.roofExit ? .23:0;
    const last=this.roofEntry? .77:1;
    if(this.roofExit && t<first)position=a.position.clone().lerp(this.roofExit,ease(t/first));
    else if(this.roofEntry && t>last)position=this.roofEntry.clone().lerp(goal.position,ease((t-last)/(1-last)));
    else {
      const k=ease((t-first)/(last-first));
      position=(this.roofExit??a.position).clone().lerp(this.roofEntry??goal.position,k);
      position.y+=4*k*(1-k)*this.arch;
    }
    this.apply({position, rotation:a.rotation.clone().slerp(goal.rotation,u), fov:mix(a.fov,goal.fov,u)});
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
      const scale=this.camera.position.y*.7/height;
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
  home(){Object.assign(this.map,{x:3,z:-12,zoom:1})}
}
