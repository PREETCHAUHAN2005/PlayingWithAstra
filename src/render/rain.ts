import { BufferGeometry, Float32BufferAttribute, LineSegments, ShaderMaterial } from 'three';
import { randomStream } from '../simulation/math.ts';
import { common, weather } from './materials.ts';

export function rain() {
  const random = randomStream(8394);
  const geo = new BufferGeometry(),
    pos: number[] = [],
    phase: number[] = [];
  for (let i = 0; i < 7200; i++) {
    const x = random() * 36,
      y = random() * 16,
      z = random() * 36,
      speed = 0.73 + random() * 0.59;
    pos.push(x, y, z, x, y, z);
    phase.push(speed, 0, speed, 1);
  }
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('phase', new Float32BufferAttribute(phase, 2));
  const mat = new ShaderMaterial({
    uniforms: weather,
    transparent: true,
    depthWrite: false,
    vertexShader:
      common +
      `
      attribute vec2 phase;
      varying float vAlpha;
      void main(){
        float t=uTime;
        vec3 box=vec3(36.,16.,36.);
        vec3 offset=vec3(t*1.49+sin(t*1.52+position.x)*.075,-t*phase.x*11.25,t*.62);
        vec3 p=mod(position+offset-cameraPosition+box*.5,box)-box*.5+cameraPosition;
        float slant=.032+.36*uGust;
        p.x-=slant*(p.y-3.);
        p+=phase.y*vec3(-slant,1.,-.035)*(.12+.18*phase.x);
        float d=length(p-cameraPosition);
        vAlpha=(.035+phase.y*.213)*smoothstep(1.,3.4,d)*(1.-smoothstep(8.,19.,d));
        vAlpha*=(1.-uChart)*(1.-step(p.y,0.))*(.35+.65*uMotion);
        if(p.x< -2.39 && p.x> -16.9 && p.z>3.33 && p.z<13.1 && p.y<5.4)vAlpha=0.;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying float vAlpha;
      void main(){gl_FragColor=vec4(.66,.839,1.,vAlpha);}
    `,
  });
  const mesh = new LineSegments(geo, mat);
  mesh.renderOrder = 12;
  mesh.frustumCulled = false;
  return mesh;
}
