import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Euler, Float32BufferAttribute,
  Matrix3, Matrix4, Mesh, MeshLambertMaterial, Quaternion, SphereGeometry,Vector3,
} from 'three';
import type {ColorRepresentation,Material,Object3D} from 'three';

export type V=[number,number,number];
export type Paint=ColorRepresentation;
const box=new BoxGeometry();
const cylinder=new Map<string,CylinderGeometry>();
const ball=new SphereGeometry(1,10,7);
const paint=new MeshLambertMaterial({vertexColors:true});
const up=new Vector3(0,1,0);
export const vec=(v:V)=>new Vector3(...v);

// Build static batches in local space. Individual planks, rails and fasteners
// are not scene nodes. Split batches by culling area or shared animation.
export class Shapes {
  private positions:number[]=[];
  private normals:number[]=[];
  private colors:number[]=[];
  private indices:number[]=[];

  private add(geometry:BufferGeometry,p:V,scale:V,color:Paint,rotation:V|Quaternion) {
    const base=this.positions.length/3;
    const matrix=new Matrix4().compose(vec(p),rotation instanceof Quaternion?rotation:
      new Quaternion().setFromEuler(new Euler(...rotation)),vec(scale));
    const normal=new Matrix3().getNormalMatrix(matrix);
    const {position,normal:n}=geometry.attributes;
    const v=new Vector3(),c=new Color(color);
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(matrix);
      this.positions.push(v.x,v.y,v.z);
      v.fromBufferAttribute(n,i).applyNormalMatrix(normal);
      this.normals.push(v.x,v.y,v.z);
      this.colors.push(c.r,c.g,c.b);
    }
    const index=geometry.index;
    for(let i=0;i<(index?.count??position.count);i++)this.indices.push(base+(index?.getX(i)??i));
    return this;
  }

  box(p:V,size:V,color:Paint,rot:V=[0,0,0]) {
    return this.add(box,p,size,color,rot);
  }
  cylinder(p:V,r:number,h:number,color:Paint,segments=12,top=r,rot:V|Quaternion=[0,0,0]) {
    const ratio=+(top/r).toFixed(3);
    const key=segments+'/'+ratio;
    if(!cylinder.has(key))cylinder.set(key,new CylinderGeometry(ratio,1,1,segments));
    return this.add(cylinder.get(key)!,p,[r,h,r],color,rot);
  }
  oval(p:V,size:V,color:Paint,rot:V=[0,0,0]) {
    return this.add(ball,p,size,color,rot);
  }
  rod(a:V,b:V,r:number,color:Paint,n=7,top=r) {
    const d=vec(b).sub(vec(a));
    if(d.lengthSq()<1e-8)return this;
    return this.cylinder([(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],r,d.length(),color,
      n,top,new Quaternion().setFromUnitVectors(up,d.normalize()));
  }
  quad(a:V,b:V,c:V,d:V,color:Paint,both=false) {
    const i=this.positions.length/3;
    const n=vec(b).sub(vec(a)).cross(vec(c).sub(vec(a))).normalize(),col=new Color(color);
    this.positions.push(...a,...b,...c,...d);
    for(let j=0;j<4;j++){
      this.normals.push(n.x,n.y,n.z);
      this.colors.push(col.r,col.g,col.b);
    }
    this.indices.push(i,i+1,i+2,i+2,i+3,i);
    if(both)this.quad(d,c,b,a,color);
    return this;
  }
  geometry(){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(this.positions,3));
    g.setAttribute('normal',new Float32BufferAttribute(this.normals,3));
    g.setAttribute('color',new Float32BufferAttribute(this.colors,3));
    g.setIndex(this.indices);
    return g;
  }
  finish(parent:Object3D,material:Material=paint) {
    const mesh=new Mesh(this.geometry(),material);
    parent.add(mesh);
    return mesh;
  }
}
