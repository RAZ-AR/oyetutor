// Фоны приложения: нарисованы формулами, без картинок. Координаты: x поперёк, y вверх в долях кадра.
import * as THREE from './vendor/three.module.js';
import { SCENES } from './themes.js';
const V = (a) => new THREE.Vector3(...a), LIT = ['wall0', 'wall1', 'uFloor', 'cKEY', 'uSkyA', 'uSkyB', 'bounce', 'rimL', 'rimR'], of = (c) => ({ wall0: c.wall[0], wall1: c.wall[1], uFloor: c.floor, cKEY: c.key, uSkyA: c.skyA, uSkyB: c.skyB, bounce: c.bounce, rimL: c.rimL, rimR: c.rimR });
export function backdrop(camera) {
  const u = { uIV: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uT: { value: 0 }, uLens: { value: .2 }, uFx: { value: new THREE.Vector3(0, 0, 1) }, uExp: { value: 1.12 }, uDim: { value: 0 } }, now = of(SCENES[0]); let want = SCENES[0]; for (const k of LIT) { now[k] = V(now[k]); u[k] = { value: now[k] }; }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=vec4(q,1.,1.);}', fragmentShader: `varying vec2 q;uniform mat4 uIV;uniform vec3 uEye,wall0,wall1,uFloor,cKEY,uSkyB,uFx;uniform float uT,uLens,uExp,uDim;
vec3 agx(vec3 c){c=mat3(.842479,.0423282,.0423757,.0784336,.8784686,.0784336,.0792237,.0791661,.879143)*(c*uExp);c=clamp((log2(max(c,1e-6))+12.47393)/16.5,0.,1.);vec3 a=c*c,b=a*a;c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.22));c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.16);
 return clamp(mat3(1.196879,-.0528969,-.0529716,-.0980209,1.1519031,-.0980435,-.0990297,-.0989612,1.1510737)*c,0.,1.);}

     float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
     float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
     float fbm(vec2 p){return ns(p)*.55+ns(p*2.1+3.)*.28+ns(p*4.3+7.)*.17;}
     // soft, out-of-focus scenery. P: x across, y up; the floor meets the wall near y=-.85
     vec3 scene(float fx,vec2 P,vec3 c){
      if(fx<.5)return c;
      if(fx<1.5){ // snow
       for(int i=0;i<3;i++){float f=float(i),h=-.30-.17*f+.10*sin(P.x*(1.2+f*.5)+f*2.1)+.04*sin(P.x*3.1+f);c=mix(c,mix(vec3(.42,.60,.80),vec3(.74,.85,.94),f*.5),smoothstep(.05,-.05,P.y-h));}
       return c;}
      if(fx<2.5){ // night: moon, stars, northern lights
       vec2 m=P-vec2(-.66,.26);float r=length(m);c+=vec3(1.9,1.85,1.6)*smoothstep(.135,.118,r)*(.55+.55*fbm(P*11.))+vec3(.05,.07,.13)*exp(-r*3.2);
       vec2 g=P*13.;vec2 id=floor(g);float s=h1(id);vec2 o2=vec2(h1(id+3.),h1(id+7.))*.6+.2;c+=step(.80,s)*smoothstep(.11,0.,length(fract(g)-o2))*(.35+.65*sin(uT*(1.+2.*s)+s*40.)*.5+.3)*vec3(.7,.8,1.)*smoothstep(-.6,.0,P.y);
       float a=P.y-.12-.16*sin(P.x*1.7+uT*.12)-.08*fbm(vec2(P.x*2.+uT*.08,1.));c+=(vec3(.02,.30,.20)*exp(-pow(max(a,0.)*3.4,2.))+vec3(.12,.04,.26)*exp(-pow((a-.22)*4.,2.)))*smoothstep(-.10,.06,a)*(.5+.6*fbm(vec2(P.x*7.+uT*.15,2.)));
       float h=-.62+.09*sin(P.x*1.6+1.)+.03*sin(P.x*4.);return mix(c,vec3(.012,.034,.066),smoothstep(.04,-.04,P.y-h));}
      if(fx<3.5){ // sunset
       vec2 m=P-vec2(-.52,-.40);float r=length(m);c+=vec3(1.7,.80,.30)*smoothstep(.27,.235,r)+vec3(.55,.20,.05)*exp(-r*2.2);
       float cl=smoothstep(.52,.78,fbm(vec2(P.x*1.1+uT*.01,P.y*4.6)));c=mix(c,vec3(.95,.32,.30),cl*.55*smoothstep(-.7,.1,P.y));
       for(int i=0;i<2;i++){float f=float(i),h=-.56-.15*f+.08*sin(P.x*(1.4+f)+f*3.);c=mix(c,mix(vec3(.30,.10,.20),vec3(.17,.06,.14),f),smoothstep(.035,-.035,P.y-h));}return c;}
      if(fx<4.5){ // meadow
       float cl=smoothstep(.50,.72,fbm(vec2(P.x*1.3-uT*.012,P.y*2.3+4.)));c=mix(c,vec3(2.3,2.35,2.4),cl*.85*smoothstep(-.35,.1,P.y));
       for(int i=0;i<3;i++){float f=float(i),h=-.36-.15*f+.10*sin(P.x*(1.1+f*.4)+f*1.8+.4);c=mix(c,mix(vec3(.20,.46,.30),vec3(.13,.36,.07),f*.5)*(.85+.3*fbm(P*vec2(5.,9.)+f)),smoothstep(.04,-.04,P.y-h));}return c;}
      // party: paper garlands and big round lights
      for(int i=0;i<16;i++){float f=float(i);vec2 p=vec2(h1(vec2(f,1.))*3.6-1.8,h1(vec2(f,2.))*1.7-.95)+.03*vec2(sin(uT*.4+f),cos(uT*.33+f*2.));float r=.07+.10*h1(vec2(f,3.));vec3 k=f<5.?vec3(2.4,1.5,.4):f<10.?vec3(2.4,2.1,1.9):vec3(.9,.45,1.8);c=mix(c,k,.34*smoothstep(r,r-.035,length(P-p)));}
      float g=P.y-.50+.16*cos(mod(P.x+.6,1.2)*5.236-3.1416)*-.6;float tx=fract(P.x*5.)-.5;c=mix(c,h1(vec2(floor(P.x*5.),5.))<.5?vec3(2.4,1.7,.35):vec3(2.6,2.5,2.4),smoothstep(.012,-.012,max(abs(tx)*.36+(-g)*1.05-.15,g)));return c;}
     // things in the air, some in front of him
     vec3 air(float fx,vec2 P,vec3 c){if(fx>.5&&fx<1.5)for(int i=0;i<4;i++){float f=float(i),z=5.5-f*1.15;vec2 p=P*z+vec2(sin(uT*.5+f*2.+P.y*2.)*.25+f*3.7,uT*(.55+.18*f));vec2 id=floor(p);vec2 e=vec2(h1(id+f),h1(id+f+9.))*.6+.2;c+=vec3(.9)*smoothstep(.10+.025*f,.02,length(fract(p)-e))*step(.55,h1(id+f+4.))*.55;}return c;}

     void main(){vec4 f=uIV*vec4(q,1.,1.);vec3 d=normalize(f.xyz/f.w-uEye),D=vec3(d.x,-d.z,d.y),E=vec3(uEye.x,-uEye.z,uEye.y)/1.3;vec2 P=vec2(atan(D.x,D.y),D.z+.045)/uLens;float t=-E.z/min(D.z,-1e-4);vec3 p=E+D*t;
      vec3 wall=mix(wall1,wall0,smoothstep(-1.05,.65,P.y+P.x*.12));wall=mix(scene(uFx.x,P,wall),scene(uFx.y,P,wall),uFx.z);
      float fl=D.z<0.?smoothstep(2.6,.9,p.y):0.,j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5),key=.30*exp(-dot(p.xy-vec2(.1,-.1),p.xy-vec2(.1,-.1))*.30);
      vec3 c=mix(wall,uFloor*(cKEY*key+uSkyB*1.25),fl);c=mix(air(uFx.x,P,c),air(uFx.y,P,c),uFx.z);c*=mix(vec3(1.),vec3(.10,.13,.24),uDim);gl_FragColor=vec4(agx(c)+(j-.5)/200.,1.);}` }));
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, now, set(id, fast) { const c = SCENES.find((x) => x.id === id) ?? SCENES[0]; want = c; if (fast) { const o = of(c); for (const k of LIT) now[k].fromArray(o[k]); u.uFx.value.set(c.fx, c.fx, 1); } },
    tick(t, dt, dim) { const q = 1 - Math.exp(-dt * 7), o = of(want), x = u.uFx.value; for (const k of LIT) now[k].lerp(V(o[k]), q); if (x.y !== want.fx) x.set(x.z > .5 ? x.y : x.x, want.fx, 0); x.z += (1 - x.z) * q; u.uT.value = t; u.uDim.value = dim; u.uEye.value.copy(camera.position); u.uIV.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); u.uLens.value = Math.tan(camera.fov * Math.PI / 360) * .82; } };
}
