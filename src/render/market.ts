import {Color,InstancedMesh,Object3D} from 'three';
import {market,posts,tables} from '../simulation/harbour.ts';
import {randomStream} from '../simulation/math.ts';
import {Shapes} from './geometry.ts';
import type {V} from './geometry.ts';
import {Lights,Signs} from './details.ts';
import {cloth,lit,paint,wood} from './materials.ts';

const timber=0x593b30,rust=0xa95f38,metal=0x27343b,red=0xcf3d22,ivory=0xffe6bd;
function awning(parent:Object3D){
  const tarp=new Shapes(),q=new Shapes();
  const start=market.left-.57,end=-2.063,peak=8.32,front=3.28,back=13.36;
  const h=(z:number)=>6.11-Math.abs(z-peak)*.199;
  const color=(i:number)=>i%2?ivory:red;
  const height=(x:number,z:number)=>h(z)-.083*Math.sin((x-start)*Math.PI/4.55)**2;
  const width=(end-start)/28;
  for(let i=0;i<28;i++){
    const x=start+i*width,u=x+width;
    for(let j=0;j<2;j++){
      const z=j===0?front:peak,v=j===0?peak:back;
      tarp.quad([x,height(x,z),z],[x,height(x,v),v],[u,height(u,v),v],[u,height(u,z),z],color(i),true);
    }
    for(const z of [front,back]){
      const p=(s:number,top:boolean):V=>[x+s*width,
        height(x+s*width,z)-(top?0:.44+.122*Math.sin(Math.PI*s)),z+(top?0:.065*Math.cos(2*Math.PI*s))];
      for(let k=0;k<5;k++)tarp.quad(p(k/5,true),p((k+1)/5,true),p((k+1)/5,false),p(k/5,false),color(i),true);
    }
  }
  for(const x of [start,end]){
    for(let i=0;i<20;i++){
      const z=front+(back-front)*i/20;
      function p(s:number,top:boolean):V{
        const v=z+(back-front)*s/20;
        return [x+(top?0:.059*Math.sin(Math.PI*s)),height(x,v)-(top?0:.492+.12*Math.sin(Math.PI*s)),v];
      }
      for(let j=0;j<5;j++)tarp.quad(p(j/5,true),p((j+1)/5,true),p((j+1)/5,false),p(j/5,false),color(i),true);
    }
  }
  for(const p of posts){
    const {x,z}=p;
    q.box([x,3.48,z],[.16,3.81,.16],timber);
    q.box([x,1.867,z],[.234,.463,.234],metal);
    for(const y of [2.13,4.31,4.54,4.88])q.box([x,y,z],[.188,.108,.188],0x96704d);
    q.rod([x,4.265,z],[x,5.031,z<7?front:back],.066,rust);
    q.rod([x,4.627,z],[x+(x<-15?1:-1),5.24,z],.053,rust);
    if(z>7)continue;
    q.rod([x,5.035,front],[x,6.025,peak],.069,timber);
    q.rod([x,6.025,peak],[x,5.035,back],.069,timber);
    q.rod([x,5.228,z],[x,5.228,12.46],.079,timber);
    q.rod([x,5.225,peak],[x,6.042,peak],.06,rust);
  }
  for(const z of [front,4.66,peak,12.31,back])q.rod([start,h(z)-.117,z],[end,h(z)-.117,z],.066,timber);
  tarp.finish(parent,cloth).layers.enable(1);q.finish(parent,wood);
}

export function festoon(q:Shapes,bulbs:Shapes,lights:Lights,a:V,b:V,count:number,sag:number,size=1){
  const point=(t:number):V=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*t*(1-t)*sag,a[2]+(b[2]-a[2])*t];
  q.wire(a,b,sag,.012*size,0x101d21,28);
  for(let i=0;i<count;i++){
    const [x,y,z]=point((i+.5)/count);
    q.cylinder([x,y-.06*size,z],.038*size,.112*size,metal,6);
    bulbs.oval([x,y-.161*size,z],[.051*size,.086*size,.051*size],0xffeb9a);
    lights.add([x,y-.16*size,z],.612*size,0xff9e35,.91).add([x,y-.16*size,z],.203*size,0xffce62,.96);
  }
}

export function crate(q:Shapes,x:number,y:number,z:number,w:number,d:number,h:number,color:number){
  for(const s of [-1,1]){
    for(const t of [-1,1])q.box([x+s*(w/2-.038),y+h*.5,z+t*(d/2-.038)],[.08,h,.08],color);
    for(let i=0;i<3;i++){
      const level=y+h*(.18+i*.303);
      q.box([x,level,z+s*d*.5],[w,h*.235,.042],color);
      q.box([x+s*w*.5,level,z],[.049,h*.235,d],color);
    }
  }
  q.box([x,y+.035,z],[w,.071,d],timber);
}

function fishStall(parent:Object3D) {
  const q=new Shapes(),rack=new Shapes(),ice=new Shapes(),signs=new Signs(),lights=new Lights();
  const rand=randomStream(7413);
  const fish=new Shapes(),models:V[]=[];
  const sections=[[-.202,.012],[-.087,.062],[.047,.074],[.153,.056],[.214,.007]];
  const v=(index:number,k:number):V=>{
    const [x,r]=sections[index],a=k*Math.PI/3;
    return [x,.81*r*Math.sin(a),r*Math.cos(a)];
  };
  for(let j=0;j<6;j++){
    for(let i=1;i<sections.length;i++)fish.quad(v(i-1,j),v(i,j),v(i,j+1),v(i-1,j+1),
      [0xbdd6de,0x8eadbd,0x367697,0x417a94,0xabc3d3,0xcde4e5][j]);
  }
  fish.quad([.088,.054,-.019],[.075,.042,.038],[.043,.054,.01],[.002,.062,-.02],0x528092,true);
  fish.quad([.077,.031,-.068],[-.067,.035,-.115],[-.081,.022,-.088],[-.159,.021,-.051],0x497994,true);
  fish.quad([-.14,0,0],[-.288,0,.073],[-.25,.043,0],[-.297,0,-.076],0x659bad,true);
  fish.spot([.131,.044,.001],[.018,.013,.018],0x0b1720);
  fish.spot([.135,.051,.005],[.007,.008,.008],ivory);
  for(const table of tables){
    const x=(table.left+table.right)/2,z=(table.front+table.back)/2,w=table.right-table.left;
    for(let j=0;j<w;j+=1.49)for(const s of [-1,1]){
      rack.box([table.left+.173+j,2.073,z+s*.431],[.119,.861,.119],0x694639);
    }
    rack.box([x,2.36,z],[w,.222,1.108],0x713d27);
    rack.box([x,2.496,z],[w+.047,.099,1.21],0x98684a);
    const n=Math.max(1,Math.floor(w/1.14));
    for(let k=0;k<n;k++){
      const tx=table.left+(k+.5)*w/n;
      const color=[0x17677a,0xce4925,0x237a74,0xe89322][k%4];
      crate(q,tx,2.546,z,w/n-.11,.994,.227,color);
      q.box([tx,2.653,z],[w/n-.18,.105,.848],0xa4bdc9);
      for(let j=0;j<15;j++)q.box([tx+(rand()-.5)*.912,2.718,z+(rand()-.5)*.83],
        [.087,.092,.105],0xc1e5eb,[rand(),rand(),rand()]);
      for(let j=0;j<12;j++){
        const px=tx+(j%2-.5)*.486+(rand()-.5)*.095,pz=z+Math.floor(j/2)*.143-.357;
        models.push([px,2.756+rand()*.037,pz]);
      }
      if(k%2===0)crate(rack,tx,1.644,z,1.06,.96,.481,k%3?rust:0x9a794b);
    }
  }
  const instances=new InstancedMesh(fish.geometry(),paint,models.length),model=new Object3D();
  models.forEach((p,i)=>{
    model.position.set(...p);
    model.rotation.set(rand()*.181,(rand()-.55)*.471+(i%2?0:Math.PI),rand()*.092);
    instances.setColorAt(i,new Color([0xcfe7e1,0xffab83,0x509ad1,0xa3a6e1,0xdddfde][Math.floor(i/12)%5]));
    model.scale.setScalar(.79+rand()*.24);
    model.updateMatrix();instances.setMatrixAt(i,model.matrix);
  });
  instances.computeBoundingSphere();instances.layers.set(3);parent.add(instances);
  // Painted boards, ropes, hanging scales and baskets mark the covered stalls.
  rack.box([-6.57,3.91,4.166],[1.98,.538,.108],timber);
  signs.add([-6.57,3.91,4.228],1.9,.51,'FISH MARKET',0,{fg:'#f8daa2',bg:'#174c53',border:'#daab69',serif:true});
  for(const x of [-7.29,-5.85])rack.rod([x,4.15,4.167],[x,5.112,4.167],.017,0x956536);
  for(const [x,z] of [[-10.3,4.99],[-5.1,8.67],[-9.46,8.514]]){
    q.rod([x,5.31,z],[x,4.09,z],.012,0x553324);
    q.cylinder([x,3.931,z],.188,.103,0x224859,16,.19,[Math.PI/2,0,0]);
    q.cylinder([x,3.931,z+.057],.151,.035,ivory,16,.151,[Math.PI/2,0,0]);
    q.rod([x,3.931,z+.079],[x-.074,4.018,z+.079],.013,0x8e3924);
    for(const s of [-1,1])q.rod([x,3.74,z],[x+s*.24,3.264,z],.009,metal,4);
    q.cylinder([x,3.244,z],.157,.093,0x73929c,16,.29);
  }
  for(let j=0;j<3;j++){
    const x=-3.11-j*.766,z=5.728+j*.012,y=1.69;
    q.cylinder([x,y+.236,z],.258,.471,0x996332,16,.316);
    for(let i=0;i<8;i++)q.cylinder([x,y+i*.061,z],.276+i*.009,.038,0xd6a263,14);
    for(let i=0;i<12;i++){
      const a=i*.5236;
      q.rod([x+Math.cos(a)*.281,y,z+Math.sin(a)*.281],[x+Math.cos(a)*.333,y+.43,z+Math.sin(a)*.333],.011,0x5c422b,4);
    }
  }
  // A hurricane lantern hangs from the front beam.
  q.rod([-2.613,5.126,4.009],[-2.613,4.229,4.009],.012,metal,6);
  q.ring([-2.613,4.158,4.009],.079,.014,metal);
  q.cylinder([-2.613,4.042,4.009],.164,.132,metal,12,.082);
  q.cylinder([-2.613,3.627,4.009],.154,.096,metal);
  ice.cylinder([-2.613,3.815,4.009],.127,.361,0xffc252,12,.105);
  for(let i=0;i<7;i++){
    const x=-2.613+.129*Math.sin(6.28*i/7),z=4.009+.129*Math.cos(6.28*i/7);
    q.rod([x,3.646,z],[x,4.014,z],.011,metal,4);
  }
  for(const y of [3.716,3.919])q.ring([-2.613,y,4.009],.13,.009,0x8d5422,[Math.PI/2,0,0]);
  lights.add([-2.613,3.807,4.009],1.33,0xff7526,1.1).add([-2.613,3.807,4.009],.49,0xffda7d,1.16);
  for(const z of [6.393,11.24]){
    festoon(q,ice,lights,[-16.15,5.08,z],[-2.84,5.08,z],10,.635,1.1);
    for(const x of [-14.5,-10.31,-6.47]){
      q.rod([x,5.32,z],[x,4.22,z],.018,metal);
      q.cylinder([x,4.18,z],.304,.195,0x234253,12,.082);
      ice.oval([x,4.071,z],[.107,.132,.107],0xffc974);
      lights.add([x,4.028,z],1.62,0xff9a2e,.873);
    }
  }
  // The high cable continues to the quay lamp, leaving the ferry silhouette clear.
  festoon(q,ice,lights,[-2.82,5.046,4.396],[6.4,6.36,2.1],13,.643,.79);
  rack.finish(parent,wood);q.finish(parent);ice.finish(parent,lit).layers.enable(1);lights.finish(parent).layers.enable(1);signs.finish(parent);
}

export function fishMarket(parent:Object3D) {
  awning(parent);
  fishStall(parent);
}
