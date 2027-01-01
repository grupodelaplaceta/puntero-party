import * as T from 'three';
import { R, type Island } from './world.ts';

/** Altura de la ola: la misma cuenta en CPU (para mecer barcos) y en GPU (para el agua). */
export const wave = (x: number, z: number, t: number) =>
  Math.sin(x * 0.11 + t * 1.1) * 0.42 + Math.sin(z * 0.16 - t * 0.9 + x * 0.05) * 0.34 + Math.sin((x + z) * 0.31 + t * 1.9) * 0.14;

export const SKY = { top: '#5a3f9e', mid: '#ff7f6e', low: '#ffd59a', fog: '#ffb98a' };
export const SUN = new T.Vector3(-0.62, 0.17, -0.77).normalize();

export function makeSea(isles: Island[], low: boolean) {
  const g = new T.PlaneGeometry(330, 330, low ? 84 : 128, low ? 84 : 128).rotateX(-Math.PI / 2);
  const m = new T.ShaderMaterial({
    uniforms: {
      t: { value: 0 }, sun: { value: SUN }, fog: { value: new T.Color(SKY.fog) }, ring: { value: 0 }, R: { value: R },
      isl: { value: Array.from({ length: 8 }, (_, i) => new T.Vector3(isles[i]?.x ?? 0, isles[i]?.z ?? 0, isles[i]?.r ?? -99)) },
    },
    vertexShader: `
      uniform float t; varying vec3 w;
      void main(){ vec4 p = modelMatrix * vec4(position,1.);
        p.y = sin(p.x*.11+t*1.1)*.42 + sin(p.z*.16-t*.9+p.x*.05)*.34 + sin((p.x+p.z)*.31+t*1.9)*.14;
        w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `
      uniform float t, ring, R; uniform vec3 sun, fog, isl[8]; varying vec3 w;
      float n(vec2 p){ return sin(p.x*1.7+t*.8)*sin(p.y*1.9-t*.6)*.5+.5; }
      void main(){
        vec3 N = normalize(cross(dFdx(w), dFdy(w))); if(N.y<0.) N=-N;
        vec3 V = normalize(cameraPosition - w);
        float d = length(cameraPosition - w), fr = pow(1.-max(dot(N,V),0.),3.);
        vec3 c = mix(vec3(.02,.33,.45), vec3(.07,.62,.62), smoothstep(-.8,.9,w.y));
        float shore = 99.;
        for(int i=0;i<8;i++) if(isl[i].z>0.) shore = min(shore, distance(w.xz, isl[i].xy) - isl[i].z);
        c = mix(vec3(.35,.88,.76), c, smoothstep(0.,9.,shore));
        c = mix(c, vec3(1.,.66,.50), fr*.55);
        float sp = pow(max(dot(reflect(-sun,N),V),0.), 26.); c += vec3(1.,.72,.38)*sp*.9;
        float foam = smoothstep(.62,.8, sin(shore*1.5 - t*1.6)*.5+.5) * smoothstep(6.5,0.,shore) + smoothstep(1.4,.3,shore);
        foam += smoothstep(.78,.9, w.y + n(w.xz*.7)*.22) * .5;
        c = mix(c, vec3(1.,.97,.9), clamp(foam,0.,1.)*.85);
        float r = length(w.xz);
        if(ring>0.){ float o = r-ring; c = mix(c, vec3(.26,.09,.40)+.10*n(w.xz*.25+t*.4), smoothstep(-1.,5.,o)*.86); c += vec3(.95,.35,1.)*smoothstep(1.6,0.,abs(o))*(.7+.3*sin(t*9.+r)); }
        else { float o = abs(r-R-3.); c = mix(c, vec3(1.,.93,.7), smoothstep(.9,.2,o)*step(.5,fract(atan(w.z,w.x)*22.))*.7); }
        c = mix(c, fog, smoothstep(70.,165.,d));
        gl_FragColor = vec4(c,1.);
#include <colorspace_fragment>

      }`,
  });
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false;
  return { mesh, u: m.uniforms };
}

export function makeSky() {
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { sun: { value: SUN }, a: { value: new T.Color(SKY.top) }, b: { value: new T.Color(SKY.mid) }, c: { value: new T.Color(SKY.low) }, f: { value: new T.Color(SKY.fog) }, t: { value: 0 }, storm: { value: 0 } },
    vertexShader: `varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 sun,a,b,c,f; uniform float t, storm; varying vec3 d;
      void main(){ vec3 n = normalize(d); float y = max(n.y,0.);
        vec3 k = mix(f, c, smoothstep(0.,.05,y)); k = mix(k, b, smoothstep(.04,.24,y)); k = mix(k, a, smoothstep(.2,.75,y));
        float s = dot(n,sun); k = mix(k, vec3(1.,.95,.72), smoothstep(.9915,.9925,s)); k += vec3(1.,.55,.25)*pow(max(s,0.),18.)*.45;
        float q = atan(n.z,n.x), h = sin(q*5.+t*.02)*.035+sin(q*11.-t*.03)*.02+sin(q*23.)*.008;
        float cl = smoothstep(.004,0.,abs(y-.155-h*.5)-.028-.02*sin(q*7.+1.)) + smoothstep(.004,0.,abs(y-.33-h)-.016-.016*sin(q*9.+t*.01));
        k = mix(k, mix(vec3(1.,.80,.68), vec3(1.,.93,.80), smoothstep(.1,.35,y)), clamp(cl,0.,1.)*.75);
        k = mix(k, vec3(.30,.13,.42), storm*.35);
        gl_FragColor = vec4(k,1.);
#include <colorspace_fragment>
 }`,
  });
  const mesh = new T.Mesh(new T.SphereGeometry(10, 32, 20), m); mesh.frustumCulled = false; mesh.renderOrder = -1;
  return { mesh, u: m.uniforms };
}
