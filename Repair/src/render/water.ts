import {
  Group,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
  WebGLRenderTarget,
} from 'three';
import type { Scene, WebGLRenderer } from 'three';
import { common, weather } from './materials.ts';

export const reflection = {
  uReflect: { value: null as WebGLRenderTarget['texture'] | null },
  uReflectMatrix: { value: new Matrix4() },
};
export const reflected = `
  uniform sampler2D uReflect;
  uniform mat4 uReflectMatrix;
  vec3 mirrorAt(vec3 p,vec2 distortion){
    vec4 coord=uReflectMatrix*vec4(p,1.);
    vec2 uv=coord.xy/coord.w*.5+.5+distortion;
    return texture2D(uReflect,clamp(uv,.002,.998)).rgb;
  }
  float glint(vec2 p,vec2 lamp,float spread,float lengthScale,float turbulence){
    vec2 origin=cameraPosition.xz;
    vec2 axis=lamp-origin;
    float d=length(axis);
    axis/=max(.1,d);
    vec2 v=p-origin;
    float offset=dot(v,vec2(-axis.y,axis.x))+turbulence;
    float along=d-dot(v,axis);
    return exp(-abs(offset)/spread-abs(along)/lengthScale)*smoothstep(-.48,.42,along);
  }
  float ringlets(vec2 uv){
    vec2 cell=floor(uv);
    vec2 f=fract(uv)-.5;
    float phase=texture2D(uNoise,cell/256.).b;
    float t=fract(phase+uTime*1.68);
    float ring=abs(length(f)-t*.42);
    return (1.-smoothstep(.006,.035,ring))*(1.-t)*step(.44,phase);
  }
`;

function sea() {
  const g = new PlaneGeometry(430, 430);
  g.rotateX(-Math.PI / 2);
  const m = new ShaderMaterial({
    uniforms: { ...weather, ...reflection },
    vertexShader: `
      varying vec3 vP;
      void main(){
        vP=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:
      common +
      reflected +
      `
      varying vec3 vP;
      // Bathymetric contours in world metres keep the chart registered to
      // the 3D island, quay, vessel and moving camera at every zoom.
      vec3 chart(vec2 p, float foamMix){
        vec4 paper=texture2D(uNoise,p*.019);
        vec2 q=p+vec2(paper.r-.5,paper.a-.5)*2.2;
        float d=length((q-vec2(12.7,-46.))*vec2(1.,1.23))-6.4;
        vec2 border=abs(q-vec2(0.,25.))-vec2(22.6,24.25);
        d=min(d,length(max(border,0.))-.33);
        float coast=min(48.-abs(p.x),min(p.y+56.,23.-p.y))+(paper.r-.5)*15.;
        d=min(coast,d);
        float scale=max(.45,cameraPosition.y*.008);
        vec3 blue=mix(vec3(.07,.193,.257),vec3(.079,.315,.375),exp(-max(0.,d)*.113));
        float line=1.-smoothstep(.02,.13*scale,abs(fract((d+.26)*.44)-.5));
        blue+=vec3(.044,.11,.111)*line*exp(-max(0.,d)*.134);
        blue=mix(blue,vec3(.121,.225,.226)+.046*paper.r,1.-smoothstep(-.49,.11,coast));
        blue+=.19*vec3(.47,.79,.73)*(1.-smoothstep(.08,.43,abs(coast)));
        vec2 grid=abs(fract(p*.1+.5)-.5)*10.;
        blue+=vec3(.055,.072,.076)*(1.-smoothstep(.0,.098*scale,min(grid.x,grid.y)));
        blue+=vec3(.161,.185,.171)*(1.-smoothstep(.06,.17*scale,min(grid.x,grid.y)))*(1.-smoothstep(.05,.36*scale,max(grid.x,grid.y)));
        blue+=.026*(paper.g-.5)+.035*(paper.r-.5);
        vec2 arm=p-vec2(clamp(p.x,-14.,22.5),-19.9);
        float track=abs(length(arm)-9.5);
        float station=p.x+14.;
        if(p.x>22.5)station=36.5+9.5*atan(arm.x,arm.y);
        else if(p.x< -14.)station=9.5*atan(arm.x,arm.y);
        else if(arm.y<0.)station=66.343+22.5-p.x;
        float dash=step(.39,fract(station*.615));
        blue=mix(blue,vec3(.91,.764,.524),dash*.75*(1.-smoothstep(.038,.126*scale,track)));
        return mix(blue,vec3(.54,.792,.751),foamMix*.65);
      }
      float wakeAt(vec2 st,float noise,float t,out float shade,out float flecks){
        float c=cos(uShip.y),s=sin(uShip.y);
        vec2 boat=mat2(c,s,-s,c)*(st-uShip.xz);
        if(abs(boat.y)>8. || boat.x< -24. || boat.x>7.){
          shade=1.;flecks=.5+noise*.45;return 0.;
        }
        float side=abs(boat.y);
        float speed=smoothstep(.04,.89,uSpeed);
        float hull=length(vec2((boat.x+.33)*.38,boat.y));
        shade=.55+.45*smoothstep(1.45,3.,hull);
        vec4 foam=texture2D(uNoise,boat*vec2(.086,.177)+vec2(t*.109,t*.016));
        flecks=smoothstep(.27,.69,foam.r*.56+foam.g*.44);
        float bow=1.-smoothstep(1.7,5.81,boat.x);
        float edge=1.64*sqrt(max(0.,1.-sq(max(0.,boat.x-2.)*.28)))+.36;
        float ribbon=1.-smoothstep(.1,.61,abs(side-edge+noise*.54));
        float start=5.41-boat.x;
        float front=smoothstep(-.18,.38,start)*(1.-smoothstep(9.,14.,start));
        float fan=1.-smoothstep(.07,.58+max(0.,start)*.063,abs(side-(.46+start*.274)+noise*.83));
        float wake=front*(ribbon*.97+fan*(1.-.47*bow))*.97;
        float tail=-boat.x-3.78;
        float churn=(1.-smoothstep(.06,1.81+max(0.,tail)*.12,side))*
          smoothstep(-.31,1.,tail)*(1.-smoothstep(1.,10.+uSpeed*1.72,tail));
        return sat((wake+churn*1.37)*(.21+1.39*flecks)*speed);
      }
      void main(){
        vec3 p=vP;
        vec2 st=p.xz;
        float t=uTime;
        float swell=.68+.6*uGust;
        vec2 wave=st*vec2(.047,.19);
        vec4 n1=texture2D(uNoise,wave+vec2(-.017,.026)*t);
        vec4 n2=texture2D(uNoise,wave*vec2(1.87,1.38)-vec2(-.028,.034)*t);
        float noise=n1.g+n2.a-1.;
        float shade,flecks;
        float foamMix=wakeAt(st,noise,t,shade,flecks);
        // At chart scale no reflection, specular streak or surface ripple is
        // visible. Keep live wake geometry and skip the expensive water pass.
        if(uChart>=1.){
          gl_FragColor=vec4(chart(st,foamMix),1.);
          return;
        }
        vec4 n3=texture2D(uNoise,st*vec2(.012,.044)+vec2(-.01,-.009)*t);
        vec3 v=cameraPosition-p;
        float d=length(v);
        float fresnel=pow(1.-sat(v.y/d),2.);
        float rough=n1.r+n2.a*.53+n3.r*.4-.965;
        float ridges=(n2.g-.5)*.37+rough+(n1.a-.5)*.45;
        vec2 distortion=vec2(n1.a+n2.r-1.,ridges)*vec2(.033,.098)*swell;
        vec3 mirrored=mirrorAt(p,distortion);
        vec3 blue=mix(vec3(.012,.104,.161),vec3(.124,.336,.402),sat(.47+rough*.73));
        blue+=vec3(.09,.23,.245)*smoothstep(.66,.89,n3.r)*uChart;
        vec3 rgb=mix(blue,mirrored,(.215+fresnel*.635)*(1.-uChart));
        rgb+=vec3(.06,.103,.142)*ridges;
        float peak=smoothstep(.29,.718,ridges*swell);
        rgb+=vec3(.167,.287,.31)*peak*peak;
        float sparkle=smoothstep(.40,.9,ridges+.59+n2.g*.34);
        vec3 warm=vec3(1.,.496,.156);
        vec3 lights=warm*(glint(st,vec2(12.7,-46.),.58,16.,noise*3.)*.82+
          glint(st,vec2(-6.,1.),.44,4.,noise*.83)*.93+
          glint(st,vec2(3.35,1.28),.35,3.,noise*.81));
        lights+=uSignal*glint(st,vec2(3.65,-3.81),.42,4.2,noise*1.44)*1.36;
        lights+=warm*glint(st,uShip.xz,1.56,4.72,noise*1.94)*.67;
        rgb+=lights*sq(sparkle)*(1.-uChart*.87);
        rgb*=shade;
        rgb=mix(rgb,vec3(.75,.918,.921),foamMix);
        float wall=(1.-smoothstep(0.,.65,abs(st.y+noise*.39)))*step(abs(st.x),20.);
        rgb+=wall*flecks*.27;
        if(d<40. && uDetail>.5)rgb+=.086*ringlets(st*2.8)*(1.-smoothstep(12.,40.,d));
        rgb=mix(rgb,vec3(.54,.648,.723),smoothstep(28.,123.,d)*(1.-uChart));
        if(uChart>.003)rgb=mix(rgb,chart(st,foamMix),uChart);
        gl_FragColor=vec4(rgb,1.);
      }
    `,
  });
  const mesh = new Mesh(g, m);
  mesh.renderOrder = 2;
  return mesh;
}

// One off-screen, downsampled reflection pass. It shares all objects, shader
// parameters and time with the main pass. Never render the sea into itself.
export class Water {
  readonly surface = new Group();
  readonly ocean = sea();
  private mirror = new PerspectiveCamera();
  private buffer = new WebGLRenderTarget(4, 4);
  private direction = new Vector3();
  constructor(scene: Scene) {
    this.mirror.layers.set(1);
    scene.add(this.surface);
    this.surface.add(this.ocean);
    reflection.uReflect.value = this.buffer.texture;
  }

  resize(w: number, h: number, balanced: boolean) {
    const scale = balanced ? 0.42 : 0.26;
    this.buffer.setSize(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)));
  }
  reflect(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
    if (weather.uChart.value >= 1) return;
    const m = this.mirror;
    m.position.copy(camera.position);
    m.position.y *= -1;
    m.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    m.up.y *= -1;
    camera.getWorldDirection(this.direction);
    this.direction.y *= -1;
    m.lookAt(this.direction.add(m.position));
    m.projectionMatrix.copy(camera.projectionMatrix);
    m.updateMatrixWorld();
    reflection.uReflectMatrix.value.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse);
    this.surface.visible = false;
    weather.uMirror.value = 1;
    renderer.setRenderTarget(this.buffer);
    renderer.render(scene, m);
    renderer.setRenderTarget(null);
    this.surface.visible = true;
    weather.uMirror.value = 0;
  }
}
