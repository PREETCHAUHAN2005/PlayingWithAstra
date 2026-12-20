import {Group,MeshBasicMaterial} from 'three';
import type {Object3D} from 'three';
import {floor,lamps,moorings,SIGNAL,SWITCH} from '../simulation/harbour.ts';
import type {Frame} from '../simulation/world.ts';
import {TAU,randomStream} from '../simulation/math.ts';
import {Lights,Signs} from './details.ts';
import {Shapes} from './geometry.ts';
import type {V} from './geometry.ts';
import {lit,weather,wood} from './materials.ts';

const brass=0xc28842,iron=0x21303b,dark=0x17232a,cream=0xffe2b1,teak=0x774836,rope=0xc39660;
const flat:V=[Math.PI/2,0,0];

function cable(q:Shapes,center:V,r:number,turns:number,thickness:number,horizontal=false){
  const [x,y,z]=center;
  const points=Math.floor(turns*24);
  let a:V=[x+r,y,z];
  for(let i=1;i<=points;i++){
    const angle=i*TAU/24;
    const radius=horizontal?r+thickness*1.78*i/24:r;
    const b:V=[x+radius*Math.cos(angle),y+(horizontal?0:i*thickness*1.78/24)+.012*Math.sin(angle*2.4),
      z+radius*Math.sin(angle)];
    q.rod(a,b,thickness,i%3?rope:0xab7b4d,6);
    a=b;
  }
}

function dock(parent:Object3D){
  const q=new Shapes(),metal=new Shapes();
  const rand=randomStream(994);
  for(let i=0;i<6;i++){
    const x=3.49+1.75*i;
    for(const z of [-4.54,-2.47,-.29]){
      q.cylinder([x,.095,z],.194,1.86,teak,10);
      metal.cylinder([x,.49,z],.211,.125,iron);
    }
    if(i===1 || i===4)metal.ring([x,.495,-4.846],.33,.115,0x111a24);
    q.box([x,.614,-2.42],[.2,.22,4.76],teak);
  }
  for(const z of [-4.698,-2.61])q.box([7.9,.64,z],[9.45,.23,.15],0x593832);
  for(const {x,z} of moorings){
    const y=floor(z),near=z>4;
    const r=near?.235:.165,h=near?1.37:1.1;
    q.cylinder([x,y+h*.41,z],r,h*1.18,0x734733,14,r*.96);
    metal.cylinder([x,y+h*.124,z],r*1.14,.096,iron,16);
    metal.cylinder([x,y+h*.84,z],r*1.067,.101,iron,16);
    q.cylinder([x,y+h,z],r*.95,.028,0xb38c63,14);
    if(near){
      cable(q,[x,y+.613,z],r+.026,4,.037);
      cable(q,[x-.21,y+.061,z+.43],.21,3.33,.038,true);
      q.wire([x,y+.66,z+.254],[x+.74,y+.084,z+.2],.14,.039,rope,12);
      q.wire([x,y+.817,z-.24],[x+3.39,y+.93,z-.26],.45,.052,rope);
    }else{
      for(let i=0;i<4;i++)q.cylinder([x,y+.51+i*.054,z],r+.022,.05,i%2?rope:0x906846,12);
    }
    for(let i=0;i<8;i++){
      const a=i*TAU/8;
      metal.oval([x+Math.sin(a)*r*1.072,y+.84*h,z+Math.cos(a)*r*1.072],[.021,.021,.021],brass);
    }
  }
  for(let i=0;i<22;i++){
    const x=i*1.8-18.88;
    q.box([x,.64,-.031],[1.78,.415,.09],0x51616a);
    q.box([x,.178,-.037],[1.78,.456,.096],0x28434d);
    q.box([x,.94,.047],[1.794,.085,.18],0x9aa19e);
    if(x<3||x>13)q.box([x,.987,.144],[1.3+rand()*.34,.009,.065],0xd79933);
  }
  for(let i=0;i<9;i++){
    const x=3.7+i;
    metal.box([x,.986,-4.71],[.94,.014,.114],i%2?0xd68c26:0x262d31);
  }
  for(let i=0;i<5;i++){
    for(const x of [3.4,12.37])metal.box([x,.984,-i-.45],[.113,.014,.935],0xd49745);
  }
  q.finish(parent,wood);metal.finish(parent);
}

function callBox(parent:Object3D){
  const g=new Group();
  g.position.set(SWITCH.x,.98,SWITCH.z);
  g.rotation.y=-.369;
  parent.add(g);
  const q=new Shapes(),steel=new Shapes(),labels=new Signs(),light=new Shapes(),glow=new Lights();
  q.box([0,1.32,0],[.31,2.66,.29],teak);
  q.box([0,2.5,0],[1.43,.49,.391],0x323b3c);
  steel.box([0,.078,0],[.587,.156,.563],iron);
  steel.box([0,.278,0],[.417,.33,.405],0x364953);
  for(const y of [.42,1.864,2.667])steel.box([0,y,0],[.365,.095,.337],iron);
  for(const s of [-1,1]){
    steel.rod([0,1.77,0],[s*.58,2.44,0],.032,brass);
    for(const x of [-.71,.71])steel.oval([x*.886,2.49,.212*s],[.025,.025,.025],brass);
    steel.box([0,1.28,.256*s],[.576,.856,.257],0xeb871a);
    steel.box([0,1.24,.385*s],[.462,.616,.041],0xfbb133);
    steel.box([0,1.78,.326*s],[.697,.083,.43],dark,[-.13*s,0,0]);
    steel.box([0,1.672,.376*s],[.588,.073,.105],iron);
    steel.cylinder([0,1.116,.434*s],.119,.068,dark,20,.119,flat);
    light.cylinder([0,1.116,.485*s],.086,.043,0xffd264,24,.086,flat);
    glow.add([0,1.129,.53*s],.365,0xff6d0d,.93);
    for(const dx of [-.19,.19])for(const y of [.989,1.47])steel.oval([dx,y,.411*s],[.019,.019,.019],iron);
    for(let i=0;i<3;i++)steel.box([0,1.36+.043*i,.411*s],[.17,.015,.012],0x563215);
    for(let i=0;i<2;i++)steel.box([.298,1.045+i*.44,.28*s],[.065,.105,.13],iron);
    labels.add([0,2.5,.21*s],1.35,.43,'PIER 03',s===1?0:Math.PI,{bg:'#102d3b',fg:'#ffdf9c',border:'#e9b561'});
    labels.add([0,1.593,.395*s],.536,.131,'FERRY CALL',s===1?0:Math.PI,{bg:'#102531'});
    labels.add([0,.871,.395*s],.45,.124,'F-07',s===1?0:Math.PI,{bg:'#192a30'});
  }
  steel.cylinder([0,2.855,0],.16,.165,brass);
  steel.cylinder([0,3.076,0],.189,.048,iron);
  light.cylinder([0,2.997,0],.134,.173,0xffdb78);
  glow.add([0,3,0],.89,0xffa023,1.09);
  for(let i=0;i<6;i++){
    const a=i*TAU/6;steel.cylinder([.138*Math.sin(a),2.99,.138*Math.cos(a)],.012,.166,iron,5);
  }
  q.finish(g,wood);steel.finish(g);light.finish(g,lit);glow.finish(g);labels.finish(g);
}

function signal(parent:Object3D){
  const g=new Group();parent.add(g);
  g.position.set(SIGNAL.x,0,SIGNAL.z);
  const q=new Shapes(),lens=new Shapes(),shine=new Lights(),signs=new Signs();
  q.cylinder([0,1.075,0],.346,.205,iron,10);
  q.cylinder([0,1.376,0],.244,.407,brass,10,.156);
  q.cylinder([0,2.624,0],.112,2.198,iron,12,.089);
  for(let i=0;i<5;i++){
    q.cylinder([0,1.812+i*.32,0],.127,.324,i%2?cream:0xbc3d24);
  }
  for(const y of [3.41,3.49,3.644])q.cylinder([0,y,0],.20,.08,iron);
  q.cylinder([0,3.762,0],.369,.133,brass,16);
  q.cylinder([0,4.48,0],.403,.105,iron,16);
  q.cylinder([0,4.656,0],.39,.249,iron,16,.105);
  q.cylinder([0,4.807,0],.088,.14,brass,10);
  lens.cylinder([0,4.135,0],.29,.619,0xffffff,16);
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    q.cylinder([.316*Math.cos(a),4.106,.316*Math.sin(a)],.02,.68,iron,6);
  }
  for(let i=0;i<4;i++)q.ring([0,3.936+i*.13,0],.291,.009,brass,flat);
  q.box([0,3.085,.13],[.714,.33,.063],iron);
  signs.add([0,3.09,.167],.685,.277,'03',0,{bg:'#19293c',fg:'#ffefb3',border:'#ffca65'});
  q.finish(g);signs.finish(g);
  const mat=new MeshBasicMaterial();
  lens.finish(g,mat);
  shine.add([0,4.14,0],1.49,0xffffff,1.15).add([0,4.14,0],3.15,0xffffff,.45);
  const glow=shine.finish(g,true);
  return (f:Frame)=>{
    const active=f.state==='Called'||f.state==='Docked';
    const pulse=f.state==='Called'?.9+.33*Math.sin(f.time*5.1):1;
    glow.material.uniforms.uIntensity.value=(active?1.46:.57)*pulse;

    mat.color.setRGB(...weather.uSignal.value.toArray() as V);
    mat.color.multiplyScalar((active?1.34:.65)*pulse);
  };
}

function dockLamps(parent:Object3D) {
  const q=new Shapes(),bulbs=new Shapes(),lights=new Lights();
  for(const {x,z} of lamps){
    const y=floor(z);
    if(x===6.4)q.rod([x,y+4.35,z],[x,6.46,z],.039,iron);
    q.cylinder([x,y+2.21,z],.081,4.42,iron,10,.062);
    q.cylinder([x,y+.355,z],.167,.714,iron,12,.131);
    for(const h of [.1,.66,3.72,4.24])q.cylinder([x,y+h,z],.151,.064,brass);
    q.rod([x,y+4.334,z],[x,y+4.334,z+.69],.057,iron);
    q.rod([x,y+3.77,z],[x,y+4.334,z+.563],.029,iron);
    q.cylinder([x,y+4.258,z+.679],.339,.194,0x344451,10,.11);
    bulbs.cylinder([x,y+4.042,z+.679],.139,.273,0xffdf91,12,.195);
    q.cylinder([x,y+3.9,z+.679],.153,.065,iron);
    lights.add([x,y+4.035,z+.679],2.338,0xff972d,.63).add([x,y+4.035,z+.679],.851,0xffb546,1.25);
  }
  q.finish(parent);bulbs.finish(parent,lit);lights.finish(parent);
}

export function quay(parent:Object3D){
  dock(parent);callBox(parent);dockLamps(parent);
  return signal(parent);
}
