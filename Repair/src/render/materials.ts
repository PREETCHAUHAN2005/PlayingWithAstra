import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  ShaderMaterial,
  Vector3,
} from 'three';
import { mix, randomStream, smooth } from '../simulation/math.ts';

// Four seamless noise channels share a mip chain. The same seed is used on
// all hardware, with no time-dependent texture uploads.
function noiseAtlas() {
  const n = 256,
    pixels = new Uint8Array(n * n * 4);
  const rand = randomStream(482);
  const grid = Float32Array.from({ length: n * n }, rand);
  function sample(x: number, z: number, size: number) {
    const u = (x * size) / n,
      v = (z * size) / n;
    const i = Math.floor(u),
      j = Math.floor(v);
    const a = smooth(u - i),
      b = smooth(v - j);
    const row = (r: number) => mix(grid[(r % size) * n + i], grid[(r % size) * n + ((i + 1) % size)], a);
    return mix(row(j), row(j + 1), b);
  }
  for (let z = 0; z < n; z++)
    for (let x = 0; x < n; x++) {
      const i = 4 * (x + n * z);
      const coarse = sample(x, z, 8) * 0.53 + sample(x, z, 16) * 0.27 + sample(x, z, 32) * 0.13;
      const detail = sample(x, z, 64) * 0.54 + sample(x, z, 128) * 0.29 + rand() * 0.17;
      pixels[i] = 255 * (coarse + detail * 0.07);
      pixels[i + 1] = 255 * detail;
      pixels[i + 2] = rand() * 255;
      pixels[i + 3] = 255 * sample(x, z, 32);
    }
  const tex = new DataTexture(pixels, n, n, RGBAFormat);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
export const weather = {
  uNoise: { value: noiseAtlas() },
  uTime: { value: 0 },
  uGust: { value: 0 },
  uChart: { value: 0 },
  uSweep: { value: 0 },
  uShip: { value: new Vector3() },
  uWalker: { value: new Vector3() },
  uSignal: { value: new Vector3(1, 0.55, 0.13) },
  uSpeed: { value: 0 },
  uMirror: { value: 0 },
  uMotion: { value: 1 },
  uDetail: { value: 1 },
};
export const common = `
  uniform sampler2D uNoise;
  uniform float uTime, uGust, uChart, uSweep, uSpeed, uMirror, uMotion, uDetail;
  uniform vec3 uShip, uSignal;
  float sat(float x){return clamp(x,0.,1.);}
  float sq(float x){return x*x;}
  float falloff(vec3 v,float r){return 1./(1.+dot(v,v)/(r*r));}
  vec3 haze(vec3 color,vec3 p){
    vec3 delta=p-cameraPosition;
    float d=length(delta);
    vec3 fog=mix(vec3(.38,.555,.668),vec3(.61,.63,.706),sat(.45+delta.x*.01));
    float f=1.-exp(-max(0.,d-7.)*.013*(1.-uChart*.97));
    return mix(color,fog,min(.97,f));
  }
  float beacon(vec3 p){
    vec2 to=p.xz-vec2(3.65,-3.81);
    float d=length(to);
    vec2 dir=vec2(sin(uSweep-.93),cos(uSweep-.93));
    float cone=smoothstep(.895,.996,dot(to/max(d,.01),dir));
    return cone*(1.-smoothstep(8.,15.,d));
  }
`;
function surface(mode: 'paint' | 'hull' | 'wood' | 'lit' | 'cloth' | 'distant') {
  return new ShaderMaterial({
    uniforms: weather,
    vertexColors: true,
    defines: { [mode.toUpperCase()]: 1 },
    vertexShader:
      common +
      `
      varying vec3 vP,vN,vC;
      #ifdef HULL
        varying vec3 vLocal;
      #endif
      void main(){
        vec3 vertex=position;
        #ifdef HULL
          vLocal=position;
        #endif
        #ifdef CLOTH
          float w=sin(position.x*2.2+position.z*1.74-uTime*4.75)*.5+.5;
          float edge=sat((5.04-position.y)*1.12);
          vertex.x+=edge*(.02+.15*uGust)*(.34+w)*uMotion;
          vertex.y+=edge*edge*w*(.037+.17*uGust)*uMotion;
          vertex.z+=edge*edge*(.065+.22*uGust)*w*uMotion;
        #endif
        vec3 norm=normal;
        #ifdef USE_INSTANCING
          vertex=(instanceMatrix*vec4(vertex,1.)).xyz;
          norm=mat3(instanceMatrix)*normal;
        #endif
        vec4 world=modelMatrix*vec4(vertex,1.);
        vP=world.xyz;
        vN=normalize(mat3(modelMatrix)*norm);
        vC=pow(max(color,vec3(.0001)),vec3(.454545));
        #ifdef USE_INSTANCING_COLOR
          vC*=pow(instanceColor,vec3(.34));
        #endif
        gl_Position=projectionMatrix*viewMatrix*world;
      }
    `,
    fragmentShader:
      common +
      `
      varying vec3 vP,vN,vC;
      #ifdef HULL
        varying vec3 vLocal;
      #endif
      void main(){
        vec3 p=vP,n=normalize(vN);
        if(uMirror>.5 && p.y<0.) discard;
        vec3 rgb=vC;
        #if defined(LIT)
          rgb=mix(rgb,haze(rgb,p),.33);
        #elif defined(DISTANT)
          rgb*=.8+.2*n.y;
          rgb=haze(rgb,p);
        #else
          vec3 eye=normalize(cameraPosition-p);
          float key=max(dot(n,normalize(vec3(-.62,.55,.64))),0.);
          vec3 shade=vec3(.354,.489,.641)+key*vec3(.22,.225,.22)+n.y*vec3(.14,.17,.18);
          float aa=falloff(p-vec3(-2.98,3.97,4.05),1.86);
          float bb=falloff(p-vec3(3.35,3.58,1.65),1.26);
          float cc=falloff(p-vec3(3.65,4.1,-3.81),1.62);
          float dd=falloff(p-vec3(-11.,4.,7.1),2.5)+falloff(p-vec3(3.,4.,16.),2.8);
          vec3 warm=vec3(1.,.57,.22)*(aa*.71+bb*.92+dd*1.14+beacon(p)*.28)+uSignal*cc*.67;
          float edge=sq(sq(sat(1.-abs(dot(n,eye)))));
          vec2 uv=vec2(p.x+p.z*.83,p.y+p.z*.28);
          #ifdef WOOD
            uv=vec2((p.x-p.z)*1.46,p.y*.16+p.z*.12);
          #endif
          #ifdef HULL
            uv=vec2(vLocal.x+vLocal.z*.77,vLocal.y*.37+vLocal.z*.14);
          #endif
          vec3 noise=texture2D(uNoise,uv*.44).rgb-.5;
          rgb*=1.+dot(noise,vec3(.17,.155,.068));
          #ifdef WOOD
            rgb*=.85+noise.r*.48+noise.g*.39;
          #endif
          #ifdef HULL
            shade=vec3(.51,.606,.724)+key*vec3(.285,.237,.19)+n.y*.128;
            warm+=vec3(1.,.63,.26)*(.102+.159*exp(-sq(p.y-2.52)*2.));
            // The keel picks up the sea colour. Rolled paint and drip
            // streaks stay fixed to the hull when it turns into its berth.
            float freeboard=smoothstep(.02,.7,vLocal.y+noise.g*.12);
            shade*=.68+.32*freeboard;
            rgb*=1.+noise.r*.235+noise.g*.105;
            rgb=mix(rgb,vec3(.088,.126,.157),.25*(1.-freeboard));
            float eave=smoothstep(2.77,3.3,vLocal.y)*(1.-step(3.31,vLocal.y));
            shade*=1.-.32*eave;
            if(n.y>.8 && vLocal.y>1.55 && vLocal.y<2.11){
              float seam=abs(fract(vLocal.z*5.7)-.5);
              rgb*=.76+.24*smoothstep(.012,.068,seam);
            }
            rgb+=vec3(.12,.205,.242)*edge*(.61+noise.r);
          #endif
          #ifdef CLOTH
            warm+=vec3(.27,.14,.065);
            rgb*=1.-uChart*.42;
          #endif
          rgb=rgb*(shade+warm)+warm*.052+edge*vec3(.032,.07,.089);
          rgb+=vec3(.06,.103,.13)*pow(max(0.,dot(reflect(-eye,n),normalize(vec3(.34,.41,-1.)))),14.);
          rgb*=.86+.14*smoothstep(.5,2.3,p.y);
          rgb=haze(rgb,p);
        #endif
        gl_FragColor=vec4(rgb,1.);
      }
    `,
  });
}
export const paint = surface('paint'),
  hull = surface('hull'),
  wood = surface('wood'),
  lit = surface('lit'),
  cloth = surface('cloth'),
  distant = surface('distant');
