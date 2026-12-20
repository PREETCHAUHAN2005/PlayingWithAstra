import {Group} from 'three';
import type {Object3D} from 'three';
import {randomStream} from '../simulation/math.ts';
import {houses} from '../simulation/harbour.ts';
import {Lights,Signs} from './details.ts';
import {Shapes} from './geometry.ts';
import type {V} from './geometry.ts';
import {palm} from './horizon.ts';
import {lit,wood} from './materials.ts';
import {festoon} from './market.ts';

const paint=[0xb87944,0x52a89c,0xd3b083,0x5989a3,0xc36b43,0xf1bc61,0x6d9e7b];
const rail=0x523129,stone=0x594849,ink=0x182e35,tile=0x873529;

function plant(q:Shapes,x:number,z:number,rand:()=>number){
  q.cylinder([x,1.9,z],.195,.532,0xb44f2e,9,.275);
  q.cylinder([x,2.111,z],.306,.081,0xd5925a,9);
  q.cylinder([x,2.157,z],.238,.019,0x39241e,9);
  for(let i=0;i<9;i++){
    const a=i*2.411,r=.233+rand()*.34;
    const dx=Math.cos(a)*r,dz=Math.sin(a)*r;
    const p:V=[x,2.1,z],t:V=[x+dx,2.51+rand()*.59,z+dz];
    q.quad(p,[x+dx*.75-dz*.23,2.58,z+dz*.75+dx*.23],t,[x+dx*.75+dz*.23,2.58,z+dz*.75-dx*.23],i%2?0x47763d:0x458454,true);
  }
}

function street(parent:Group,left:number,right:number,front:number,back:number,count:number,seed:number,names:string[]){
  const q=new Shapes(),detail=new Shapes(),glow=new Shapes(),lamps=new Lights(),signs=new Signs();
  const rand=randomStream(seed),width=(right-left)/count;
  function windowAt(x:number,y:number,z:number,s:number,open:boolean,door=false) {
    const w=door?1.24:.836,h=door?2.42:1.15;
    const timber=rand()<.5?0x1a4e53:0x6a3928;
    q.box([x,y,z],[w+.212,h+.221,.14],0xbc925e);
    detail.box([x,y,z+.092*s],[w+.102,h+.142,.139],timber);
    if(open){
      glow.box([x,y,z+.171*s],[w-.039,h-.029,.033],rand()<.36?0xffca6f:0xe08a46);
      lamps.add([x,y,z+.249*s],door?2.65:1.45,0xff9334,.37);
    }
    if(door){
      detail.box([x,y-.451,z+.19*s],[w,.92,.045],timber);
      q.box([x,y-.419,z+.222*s],[w-.21,.66,.031],rail);
      q.box([x,y-1.123,z+.172*s],[w+.485,.177,.523],stone);
      q.box([x+.217,y-.088,z+.286*s],[.052,.343,.057],0xbe8c41);
    } else {
      q.box([x,y-h*.5-.14,z+.117*s],[w+.302,.133,.276],rail);
      if(open){
        for(const dx of [-.699,.699]){
          detail.box([x+dx,y,z+.131*s],[.382,h+.126,.095],timber);
          for(let k=-2;k<=2;k++)detail.box([x+dx,y+k*.211,z+.189*s],[.332,.159,.043],0x39564e);
        }
      }
    }
    q.box([x,y,z+.21*s],[.065,h,.05],ink);
    q.box([x,y+h*.19,z+.203*s],[w,.052,.063],ink);
    if(!open)for(let k=-3;k<=3;k++)detail.box([x,y+k*.148,z+.16*s],[w,.085,.071],0x704632);
  }
  for(let i=0;i<count;i++){
    const tint=paint[(i+seed)%paint.length],x=left+width*(i+.5),z=(front+back)/2;
    const h=rand()<.81?7.52+rand()*.71:5.296;
    const d=back-front;
    q.box([x,(h+1.31)/2,z],[width-.021,h-1.31,d],tint);
    q.box([x,1.9,z],[width,.64,d+.061],stone);
    for(let k=-1;k<=1;k+=2)detail.box([x+k*(width*.5-.104),(h+1.61)/2,z],[.164,h-1.61,d+.13],rail);
    for(const s of [-1,1]){
      const face=z+s*d/2;
      windowAt(x,2.916,face,s,rand()>.35,true);
      for(const dx of [-1,1]){
        if(width>3.95)windowAt(x+dx*width*.321,3.287,face,s,rand()<.79);
        if(h>6)windowAt(x+dx*width*.228,6.327,face,s,rand()<.61);
      }
      detail.box([x,4.755,face+.253*s],[width,.136,.843],tile,[.168*s,0,0]);
      q.box([x,4.616,face+.639*s],[width,.119,.121],rail);
      if(h>6 && rand()<.85){
        q.box([x,5.308,face+.32*s],[width-.217,.13,.798],rail);
        for(let j=0;j<16;j++){
          detail.box([x+(.5-j/15)*(width-.302),5.662,face+.69*s],[.061,.692,.067],ink);
        }
        detail.box([x,6.05,face+.69*s],[width-.226,.091,.091],rail);
      }
      if(rand()<.63)plant(q,x+.88,face+s*.2,rand);
      if(s===(front>=20?-1:1) && names[i]){
        const w=Math.min(3.56,width*.83);
        q.box([x,4.235,face+.177*s],[w,.62,.192],rail);
        signs.add([x,4.254,face+.29*s],w-.077,.532,names[i],s===1?0:Math.PI,
          {fg:'#ffdfa2',bg:i%2?'#581d19':'#0b343b',border:'#bf8353',serif:true});
        glow.oval([x,4.617,face+.511*s],[.091,.087,.081],0xffc169);
        lamps.add([x,4.557,face+.521*s],1.53,0xf79238,.91);
      }
      const pitch=.318;
      q.box([x,h+.57,z+s*d*.25],[width+.42,.186,(d*.5+.558)/Math.cos(pitch)],i%2?tile:0x713128,[s*pitch,0,0]);
      for(let j=0;j<=Math.ceil(width/.234);j++){
        const xx=x+width/2-(j*width)/Math.ceil(width/.234);
        detail.rod([xx,h+.662+Math.tan(pitch)*d*.25,z],
          [xx,h+.662-Math.tan(pitch)*(d*.25+.51),z+s*(d*.5+.51)],.067,j%3?0xab4a32:0x943627,5);
      }
      detail.rod([x-width/2-.063,h+.666+Math.tan(pitch)*d*.25,z],[x+width/2+.063,h+.666+Math.tan(pitch)*d*.25,z],.109,tile,7);
      const a=x+s*(width*.5+.03);
      for(let k=0;k<Math.floor(d/2.67);k++){
        const dz=front+1.34+k*2.674;
        detail.box([a,3.16,dz],[.134,1.55,1.17],rail);
        glow.box([a+.082*s,3.185,dz],[.064,1.3,1.008],0xe99a53);
        q.box([a+.118*s,3.19,dz],[.044,1.32,.064],ink);
        q.box([a+.124*s,3.496,dz],[.043,.066,1.04],ink);
        q.box([a+.063*s,4.17,dz],[.577,.126,1.57],tile,[0,0,-s*.243]);
        lamps.add([a+.151*s,3.371,dz],1.39,0xff962f,.39);
      }
      // Limewash gables meet both roof slopes.
      q.quad([a,h-.22,front],[a,h-.22,back],[a,h+.65+Math.tan(pitch)*d*.25,z],
        [a,h+.65+Math.tan(pitch)*d*.25,z-.03],tint,true);
    }
  }
  q.finish(parent);detail.finish(parent,wood).layers.set(2);glow.finish(parent,lit);lamps.finish(parent);
  if(names.length)signs.finish(parent);
}

export function village(scene:Object3D){
  const g=new Group();scene.add(g);
  const names=[['PORT OFFICE'],['SAGAR TEA','COASTAL STORE','KOKUM'],['ICE HOUSE','NET WORKS']];
  houses.forEach((b,i)=>street(g,b.left,b.right,b.front,b.back,names[i].length,192+i*17,names[i]));
  street(g,-22.3,22.9,20.36,25.46,9,1934,['','TARA','SPICE HOUSE','KONKAN BAKERY','COIR & ROPE','FERRY TICKETS','MAULI','POST','']);
  const rand=randomStream(412);
  const q=new Shapes(),bulbs=new Shapes(),lights=new Lights();
  for(const side of [-1,1]){
    const x=side*19.992;
    q.box([x,1.31,10.347],[.223,2.41,20.694],stone);
    q.box([x,2.543,10.347],[.29,.116,20.694],0x815842);
    for(let i=0;i<6;i++){
      const z=2.51+3.6*i;
      q.box([x,2.233,z],[.45,1.45,.43],rail);
      q.box([x,3.011,z],[.54,.161,.52],0xa44a2d);
      palm(q,x+side*(1.2+rand()),1.23,z,6.2+rand()*6.77,rand()*4-2,rand,true);
      q.box([x+side*4,.392,z],[8.3,1.76,4.33],0x3a4c41);
    }
    for(let i=0;i<22;i++){
      const z=i+rand();
      q.box([x+side*(2+rand()*5),.87,z],[1.65,1.71+rand(),1.46],i%2?0x354e43:0x37565a,[.153,rand(),.22]);
    }
  }
  for(let i=0;i<12;i++)palm(q,-20+rand()*41,1.3,25.8+rand()*3,6.55+rand()*8.23,rand()*3-1.5,rand);
  for(const z of [16.69,19.67]){
    for(let i=0;i<3;i++){
      const x=-19.16+i*12.8;
      q.wire([x,6.41,z],[x+12.8,6.41,z],.57,.017,ink);
      festoon(q,bulbs,lights,[x,5.78,z],[x+12.8,5.78,z],11,.81,.94);
      q.cylinder([x,4.22,z],.059,4.946,rail,8);
    }
  }
  for(let i=0;i<3;i++)q.wire([3.4,6.6+i*.29,11.02],[7.5,7.3+i*.24,9.17],.672,.018,ink);
  q.wire([-3.12,5.34,12.31],[1.11,6.06,10.53],.577,.021,ink);
  q.finish(g);bulbs.finish(g,lit);lights.finish(g);
}
