// Вид зверей на скелете: шёрстка, длинный мех или чешуя, окрас волной, глаза и веки. Мех держится за те же кости, что и кожа.
import * as THREE from './vendor/three.module.js';

const SHADE = `uniform sampler2D uShMap;uniform mat4 uShM;uniform float uShOn;
float shDepth(vec2 u){return dot(texture2D(uShMap,u),vec4(255./256.,255./65536.,255./16777216.,1./16777216.));}
float shTap(vec3 p){return step(p.z,shDepth(p.xy));}
vec3 shAt(vec3 w){vec4 c=uShM*vec4(w,1.);return c.xyz/c.w;}
float shIn(vec3 p){return step(.01,p.x)*step(p.x,.99)*step(.01,p.y)*step(p.y,.99)*uShOn;}`;
const GLOSS = `vec2 gloss(vec3 T,vec3 N,vec3 V,vec3 L,float r){vec3 H=normalize(L+V),t1=normalize(T-N*(.10+.10*r)),t2=normalize(T+N*(.16+.12*r));float a=dot(t1,H),b=dot(t2,H);return vec2(pow(sqrt(max(0.,1.-a*a)),90.),pow(sqrt(max(0.,1.-b*b)),18.))*smoothstep(-.35,.35,dot(N,L));}`;
/** Насколько далеко каждая точка кожи от губ: у самого рта шёрстки нет. */
function lips(skin) {
  // рот в покое сомкнут: губы — точки, которые лежат вместе, а при открытом рте расходятся
  const a = skin.geometry.attributes.position, m = skin.geometry.morphAttributes.position[skin.morphTargetDictionary.open], out = new Float32Array(a.count).fill(9), seen = new Map(), rim = new Map();
  for (let i = 0; i < a.count; i++) { const v = [a.getX(i), a.getY(i), a.getZ(i)], k = v.map((x) => Math.round(x * 500)).join(), y = m.getY(i), s = seen.get(k); if (s == null) seen.set(k, y); else if (Math.abs(s - y) > .03) rim.set(k, v); }
  const L = [...rim.values()]; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); let d = 9; for (const p of L) { const f = (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2; if (f < d) d = f; } out[i] = Math.sqrt(d); } return new THREE.BufferAttribute(out, 1);
}

const small = innerWidth < 700, LAYERS = small ? 9 : 13;
const col = () => ({ value: [new THREE.Color(), new THREE.Color()] });
/** Общие для кожи и меха. */
const shared = () => ({ uA: col(), uB: col(), uC: col(), uD: col(), uKind: { value: new THREE.Vector2() }, uWave: { value: 9 }, uTime: { value: 0 }, uPuff: { value: 0 }, uDrag: { value: new THREE.Vector3() }, uTouch: { value: new THREE.Vector4() }, uKey: { value: new THREE.Vector3(2.7, 4.3, 2.6).normalize() }, uShMap: { value: null }, uShM: { value: null }, uShOn: { value: 0 }, uPx: { value: .001 }, uBlush: { value: .25 }, uNose: { value: new THREE.Vector3() }, uCheek: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uEye: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uKeep: { value: Array.from({ length: 18 }, () => new THREE.Vector4()) }, uKeeps: { value: 0 }, uKeyT: { value: new THREE.Vector3(1, 1, 1) }, uAmbT: { value: new THREE.Vector3(1, 1, 1) }, uLamp: { value: 0 }, uSkin: { value: new THREE.Color(.93, .875, .84) }, uDay: { value: 1 }, uNoseOn: { value: 1 }, uVoice: { value: 0 } });
/** Каждому холсту свой набор: скрытый питомец не меняет цвет видимого. */
export function createLook() {
const U = shared();
// светлая шерсть и окрас по метке m; новый цвет идёт от носа к хвосту со светящимся краем
const COAT = `uniform vec3 uA[2],uB[2],uC[2];uniform vec2 uKind;uniform float uWave,uTime;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float pat(vec3 p,float k){if(k<.5)return 0.;float n=n3(p*7.);if(k<1.5)return smoothstep(.30,.75,sin(p.z*25.+n*4.5-abs(p.x)*9.+p.y*5.));vec3 q=p*9.5,i=floor(q);float d=9.;for(int a=0;a<8;a++){vec3 o=vec3(a&1,(a>>1)&1,(a>>2)&1),c=floor(q-.5)+o;vec3 j=vec3(h3(c),h3(c+3.7),h3(c+9.1));d=min(d,length(q-c-.2-j*.6)+.30*h3(c+5.));}return smoothstep(.50,.36,d);}
vec3 one(int i,vec3 p,float m,float k){vec3 c=mix(uA[i],uB[i],smoothstep(-.1,.75,-p.z));c=mix(c,uC[i],pat(p,k)*.72*smoothstep(.25,.7,m));return mix(vec3(.93,.895,.86),c,m*.92);}
vec3 coat(vec3 p,float m,float r){float w=-p.z+(n3(p*5.)-.5)*.30+(r-.5)*.10,f=smoothstep(uWave-.10,uWave+.10,w);vec3 a=one(1,p,m,uKind.y);if(f<=0.)return a;vec3 b=one(0,p,m,uKind.x),c=mix(a,b,f);float e=exp(-pow((w-uWave)/.10,2.));return c+e*(.5+.5*cos(6.283*(p.y*1.5+r*.2+vec3(0.,.33,.66))))*.38;}`;
/** Вещи приминают мех: центр и радиус. */
const KEEP = `uniform vec4 uKeep[18];uniform int uKeeps;float kept(vec3 p){float k=1.;for(int i=0;i<uKeeps;i++)k*=mix(.22,1.,smoothstep(.75,1.15,distance(p,uKeep[i].xyz)/uKeep[i].w));return k;}`;
const LIGHT = `uniform vec3 uKey,uKeyT,uAmbT;uniform float uLamp;const vec3 KC=vec3(1.,.935,.85),AB=vec3(.46,.55,.64),AA=vec3(.24,.29,.30),RC=vec3(.62,.74,.95);
vec3 shade(vec3 c,vec3 N,vec3 T,vec3 V,float ao,float sh,float u,float r){float nl=dot(normalize(N+T*.4),uKey),w=clamp((nl+.5)/1.5,0.,1.);w*=w;vec3 l=c*ao*(KC*uKeyT*1.55*w*mix(.32,1.,sh)+mix(AA,AB,.5+.5*N.y)*uAmbT*1.05+vec3(1.,.78,.40)*uLamp*.9*smoothstep(-.1,1.,N.y));vec2 g=gloss(T,N,V,uKey,r);l+=ao*sh*u*(KC*g.x*.15+c*KC*g.y*.34)*uKeyT;float f=pow(1.-clamp(abs(dot(N,V)),0.,1.),2.4);l+=uAmbT*ao*u*f*(RC*max(0.,dot(N,normalize(vec3(-3.5,2.2,-2.2))))*.55+vec3(.30,.31,.33)*.30)*mix(c,vec3(1.),.4);l+=c*pow(clamp(dot(-V,uKey)*.5+.5,0.,1.),3.)*u*ao*.30*uKeyT;return l;}`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/** Кожа и короткая шёрстка: слой 0 — сама кожа, дальше срезы волосков. */
function plush(src) {
  const g = new THREE.InstancedBufferGeometry(), o = src.geometry; for (const k in o.attributes) g.setAttribute(k, o.attributes[k]); g.setIndex(o.index); g.morphAttributes = o.morphAttributes; g.morphTargetsRelative = o.morphTargetsRelative; g.setAttribute('_lip', lips(src)); g.setAttribute('aLayer', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: LAYERS + 1 }, (_, i) => i)), 1)); g.instanceCount = LAYERS + 1; const step = { value: 1 / LAYERS };
  const m = new THREE.ShaderMaterial({ alphaToCoverage: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...U, uStep: step }, vertexShader: `#include <common>
    #include <morphtarget_pars_vertex>
    #include <skinning_pars_vertex>
    attribute float aLayer,_lip;attribute vec4 color;uniform float uStep,uPuff,uBreath;uniform vec3 uNose,uDrag;uniform vec4 uEye[2],uTouch;varying vec3 vP,vN0,vN,vT,vW,vM;varying float vH,vL,vLip;${KEEP}
    void main(){
      #include <beginnormal_vertex>
      #include <morphnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <morphtarget_vertex>
      vec3 P=position,N=normal;float h=aLayer*uStep,face=smoothstep(.70,.80,P.y)*step(-.1,P.z),leg=smoothstep(.27,.16,P.y)*(1.-smoothstep(-.44,-.6,P.z));
      vec3 f=mix(vec3(0.,-.4,-1.),normalize(P-uNose+vec3(0.,.02,-.10)),face);f=mix(f,vec3(0.,-1.,-.1),leg);f=normalize(f-N*dot(f,N)+1e-4);
      float dn=length((P-uNose)*vec3(20.,25.,8.)),len=mix(.042,.032,face)*color.b*smoothstep(.8,1.4,dn)*mix(1.,mix(.40,1.,smoothstep(.04,.30,distance(P,uNose))),face);for(int i=0;i<2;i++)len*=smoothstep(1.,1.22,distance(P,uEye[i].xyz)/uEye[i].w);len*=smoothstep(.008,.055,_lip)*(1.-.8*color.g*step(P.y,.2))*kept(P);
      vec3 td=P-uTouch.xyz;float tf=uTouch.w*exp(-dot(td,td)/.06);len*=1.+.75*max(uPuff,-.4);float lay=1.-.75*max(uPuff,0.);
      vec3 ob=N*len*h*(.72-.35*tf)+f*len*h*h*lay,tb=normalize(N*.62+f*lay*(.35+1.3*h));
      transformed+=ob;
      #ifdef USE_SKINNING
      mat4 sm=skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ+skinWeight.w*boneMatW;tb=(bindMatrixInverse*sm*bindMatrix*vec4(tb,0.)).xyz;
      #endif
      #include <skinning_vertex>
      vP=P;vN0=N;vH=h;vL=len;vM=color.rgb;vLip=_lip;vN=mat3(modelMatrix)*objectNormal;vT=mat3(modelMatrix)*tb;vec4 w=modelMatrix*vec4(transformed,1.);w.xyz+=uDrag*len*h*h*.6;w.y=max(w.y,.003+len*h);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`.replace(',uBreath', ''),
    fragmentShader: `uniform vec3 uNose,uCheek[2];uniform vec4 uEye[2];uniform float uBlush,uStep,uNoseOn;varying vec3 vP,vN0,vN,vT,vW,vM;varying float vH,vL,vLip;${SHADE}${GLOSS}${COAT}${LIGHT}
    void main(){float r=0.,a=1.,top=1.;vec3 N=normalize(vN);if(!gl_FrontFacing){if(vH>0.)discard;N=-N;}
      if(vH>0.){if(vL<.003)discard;const mat3 M=mat3(.36,.48,-.80,-.80,.60,0.,.48,.64,.60);vec3 q=M*(vP+.006*sin(vP.zxy*41.))*132.,c=floor(q),N0=M*normalize(vN0);r=h3(c);float r2=h3(c+7.7);vec3 f=fract(q)-.5-(vec3(r,r2,h3(c+3.1))-.5)*.8;f-=N0*dot(f,N0);top=.42+.58*r2;float d=length(f),px=length(fwidth(q))*.6,rad=.70*pow(max(0.,1.-vH/top),.55);a=vH>top?0.:smoothstep(rad+px*.5,rad-px*.5,d);a=mix(a,(1.-vH)*.9,smoothstep(.55,1.5,px));if(a<.04)discard;}
      vec3 c=coat(vP,vM.r,r)*mix(.94,1.05,r);c=mix(c,vec3(.96,.66,.68),vM.g*.85);
      for(int i=0;i<2;i++){vec3 x=vP-uCheek[i];c=mix(c,vec3(1.,.48,.52),exp(-dot(x,x)/.0042)*uBlush);vec3 e=vP-uEye[i].xyz;c=mix(c,vec3(.55,.36,.38),smoothstep(1.16,1.0,length(e)/uEye[i].w)*.6);}
      vec3 e=vP-uNose;vec2 nq=vec2(e.x*(23.-190.*e.y),e.y*29.);float nose=(1.-smoothstep(.80,1.,length(nq)))*step(.4,vP.z)*uNoseOn;c=mix(c,vec3(.93,.46,.50)*(1.+6.*e.y),nose);vec2 nh=vec2(abs(e.x)-.019,e.y+.007)*vec2(95.,140.);c*=1.-.8*nose*exp(-dot(nh,nh));c=mix(c,vec3(.52,.24,.27),smoothstep(.0085,.002,vLip)*.75);
      c*=mix(.84,1.03,smoothstep(0.,.55,vH+step(vL,.004)));vec3 V=normalize(cameraPosition-vW),T=normalize(vT),sp=shAt(vW+N*.035);float sh=1.;if(shIn(sp)>0.){sh=0.;for(int i=0;i<5;i++){float an=float(i)*2.4+r*6.28;sh+=shTap(vec3(sp.xy+vec2(cos(an),sin(an))*.0045*sqrt(float(i)+.5),sp.z-.0016));}sh/=5.;}
      vec3 l=shade(c,N,T,V,mix(.66,1.,smoothstep(0.,.8,vH/top+step(vL,.004))),sh,max(vH,.15),r);if(nose>0.)l+=nose*pow(max(0.,dot(N,normalize(uKey+V))),60.)*.8;gl_FragColor=vec4(l,vH>0.?a:1.);${OUT}}` });
  const q = new THREE.SkinnedMesh(g, m); q.bind(src.skeleton, src.bindMatrix); q.morphTargetDictionary = src.morphTargetDictionary; q.morphTargetInfluences = src.morphTargetInfluences; q.frustumCulled = false; q.userData.quality = (k) => { g.instanceCount = 1 + Math.max(4, Math.round(LAYERS * k)); step.value = 1 / (g.instanceCount - 1); }; return q;
}

/** Длинный мех: каждый волос держится за те же кости, что и кожа под ним. 31 байт на волос, столбцами. */
function fur(buf, n, src, meta, order) {
  const b = new Uint8Array(buf), d = new DataView(buf), g = new THREE.InstancedBufferGeometry(), S = small ? 4 : 6, pos = [], idx = []; for (let i = 0; i <= S; i++) pos.push(-1, i / S, 0, 1, i / S, 0); for (let i = 0; i < S; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  let at = 0; const i8 = () => { const k = at; at += n; return (i) => (b[k + i] << 24 >> 24) / 127; }, u8 = () => { const k = at; at += n; return (i) => b[k + i] / 255; }, root = [0, 1, 2].map(() => { const k = at; at += n * 2; return (i) => d.getInt16(k + i * 2, true) / 20000; }), nor = [i8(), i8(), i8()], O = [0, 1, 2].map(() => [i8(), i8(), i8()]), M = u8(), Lm = u8(), R = u8(), AO = u8(), Cm = u8(), Pk = u8(), bi = at, bw = at + n * 4, F = (s) => new Float32Array(n * s), A = { aRoot: F(4), aNorm: F(4), aA: F(4), aB: F(4), aC: F(4) }, si = new Uint16Array(n * 4), sw = F(4);
  for (let i = 0; i < n; i++) { const m = M(i) * .5, q = i * 4; for (let k = 0; k < 3; k++) { A.aRoot[q + k] = root[k](i); A.aNorm[q + k] = nor[k](i); A.aA[q + k] = O[0][k](i) * m; A.aB[q + k] = O[1][k](i) * m; A.aC[q + k] = O[2][k](i) * m; } A.aRoot[q + 3] = AO(i); A.aNorm[q + 3] = R(i); A.aA[q + 3] = Lm(i) * m; A.aB[q + 3] = Cm(i); A.aC[q + 3] = Pk(i); let t = 0; for (let k = 0; k < 4; k++) { si[q + k] = order[b[bi + k * n + i]]; t += sw[q + k] = b[bw + k * n + i]; } for (let k = 0; k < 4; k++) sw[q + k] /= t || 1; }
  for (const k in A) g.setAttribute(k, new THREE.InstancedBufferAttribute(A[k], 4)); g.setAttribute('skinIndex', new THREE.InstancedBufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.InstancedBufferAttribute(sw, 4)); g.instanceCount = n;
  const vs = `#include <common>
    #include <skinning_pars_vertex>
    attribute vec4 aRoot,aNorm,aA,aB,aC;uniform float uW,uPx,uPuff;uniform vec3 uDrag;uniform vec4 uTouch;varying vec4 vC;${KEEP}${SHADE}${GLOSS}${COAT}${LIGHT}
    vec3 curve(float u){float b=1.-u;vec3 P1=(aA.xyz-.027*aC.xyz-.189*(aB.xyz-.343*aC.xyz)/.441)/(.441-.189*.189/.441),P2=(aB.xyz-.343*aC.xyz-.189*P1)/.441;return 3.*b*b*u*P1+3.*b*u*u*P2+u*u*u*aC.xyz;}
    void main(){float u=position.y,r=aNorm.w,len=aA.w,k=u*u;vec3 R=aRoot.xyz,N=normalize(aNorm.xyz),p=curve(u)*kept(R),T=normalize(curve(min(1.,u+.06))-curve(max(0.,u-.06))+1e-5);
      float pf=uPuff*(.75+.5*fract(r*5.1));p*=1.+.38*pf;p=mix(p,N*len*u*1.35+p*.25,clamp(pf*.52,0.,.8));T=normalize(mix(T,N,clamp(pf*.6,0.,.85)));
      p+=vec3(sin(uTime*1.3+R.z*5.+R.y*4.+r),0.,cos(uTime*1.1+R.x*5.+r*2.))*len*k*.045;vec3 td=R-uTouch.xyz;p-=N*len*k*.6*uTouch.w*exp(-dot(td,td)/.06);
      #include <skinbase_vertex>
      mat4 sm=bindMatrixInverse*(skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ+skinWeight.w*boneMatW)*bindMatrix;
      vec3 w=(modelMatrix*sm*vec4(R+p,1.)).xyz;mat3 mm=mat3(modelMatrix*sm);N=normalize(mm*N);T=normalize(mm*T);w+=uDrag*len*k;w.y=max(w.y,.004);
      vec3 V=normalize(cameraPosition-w);float ds=distance(cameraPosition,w),full=uW*(.7+.6*fract(r*7.3))*(1.-.90*pow(u,1.5)),wd=max(full,uPx*ds*(1.-.65*u));
      #ifdef DEPTH
      V=uKey;wd=.010*(1.-.8*u);
      #endif
      w+=normalize(cross(T,V)+1e-5)*position.x*wd;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      #ifndef DEPTH
      vec3 c=mix(coat(R,aB.w,r),vec3(.97,.72,.73),aC.w*.8)*mix(.88,1.10,fract(r*5.7))*mix(.80,1.07,smoothstep(.05,.6,u));vec3 s0=shAt(w+N*.05);float sh=1.;if(shIn(s0)>0.)sh=.25*(shTap(vec3(s0.xy+vec2(.004,.002),s0.z-.002))+shTap(vec3(s0.xy+vec2(-.004,.003),s0.z-.002))+shTap(vec3(s0.xy+vec2(.002,-.005),s0.z-.002))+shTap(vec3(s0.xy+vec2(-.003,-.003),s0.z-.002)));
      vC=vec4(shade(c,N,T,V,mix(.35,1.,aRoot.w)*mix(.48,1.,smoothstep(0.,.75,u)),sh,.15+.85*u,fract(r*9.1)),clamp(full/wd,.12,1.)*(1.-.72*u*u));
      #endif
    }`, W = { value: small ? .0048 : .0034 };
  const q = new THREE.SkinnedMesh(g, new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { ...U, uW: W }, vertexShader: vs, fragmentShader: `varying vec4 vC;void main(){gl_FragColor=vC;${OUT}}` })); q.bind(src.skeleton, src.bindMatrix); q.frustumCulled = false; q.castShadow = true; q.customDepthMaterial = new THREE.ShaderMaterial({ defines: { DEPTH: 1 }, side: THREE.DoubleSide, uniforms: { ...U, uShMap: { value: null }, uShOn: { value: 0 }, uPx: { value: 0 }, uW: W }, vertexShader: vs, fragmentShader: '#include <packing>\nvoid main(){gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}' });
  let all = n; q.onBeforeShadow = () => { all = g.instanceCount; g.instanceCount = Math.min(all, n >> 2); }; q.onAfterShadow = () => { g.instanceCount = all; }; q.userData.quality = (k) => { g.instanceCount = Math.round(n * k); }; return q;
}

const ball = () => new THREE.ShaderMaterial({ uniforms: { uPupil: { value: .62 }, uI: { value: new THREE.Color(0x6a4fd8) } }, vertexShader: 'varying vec3 n,v;void main(){n=normalize(position);v=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 n,v;uniform float uPupil;uniform vec3 uI;void main(){vec3 q=normalize(n),w=normalize(v);float r=acos(clamp(q.z,-1.,1.)),a=atan(q.y,q.x),st=.5+.5*sin(a*37.+2.5*sin(a*9.))*sin(a*21.+r*14.),low=smoothstep(.5,-.9,q.y);vec3 c=mix(uI*.45,mix(uI,vec3(1.),.45),smoothstep(uPupil,1.05,r)*.4+low*.5)*(.6+.5*st)*(.35+.75*low);c=mix(vec3(.010,.008,.020),c,smoothstep(uPupil-.05,uPupil+.09,r));c=mix(c,vec3(.012,.010,.022),smoothstep(.92,1.10,r));
  float s=smoothstep(.965,.982,dot(w,normalize(vec3(-.30,.44,.85))))+.6*smoothstep(.988,.994,dot(w,normalize(vec3(.30,-.28,.91))));c=mix(c,vec3(1.25),min(1.,s));c+=vec3(.5,.7,.9)*pow(1.-max(0.,w.z),3.)*.18;gl_FragColor=vec4(c,1.);${OUT}}` });


/** Веко: половинка шара с такой же шёрсткой, как на мордочке, и тёмной линией ресниц по краю. */
function lid(r, lash, furry = true) {
  const o = new THREE.SphereGeometry(r, 48, 30, 0, 6.2832, 0, Math.PI / 2), g = new THREE.InstancedBufferGeometry(), N = furry ? (small ? 6 : 8) : 0; g.setIndex(o.index); g.setAttribute('position', o.attributes.position); g.setAttribute('aLayer', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: N + 1 }, (_, i) => i / (N || 1))), 1)); g.instanceCount = N + 1;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ alphaToCoverage: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...U, uR: { value: r }, uLash: { value: lash }, uFur: { value: furry ? 1 : 0 } },
    vertexShader: `attribute float aLayer;uniform float uR;varying vec3 vP,vN,vW;varying float vH;void main(){vec3 n=normalize(position);float e=smoothstep(0.,.35,n.y),h=aLayer;vec3 p=position+n*h*.020*e+vec3(0.,-1.,0.)*h*h*.012*e;vP=position;vH=h;vN=mat3(modelMatrix)*n;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform vec3 uSkin;uniform float uR,uLash,uFur;varying vec3 vP,vN,vW;varying float vH;${SHADE}${GLOSS}${COAT}${LIGHT}
    void main(){float y=vP.y/uR,r=0.,a=1.;vec3 N=normalize(vN);if(!gl_FrontFacing){if(vH>0.)discard;N=-N;}if(vH>0.){if(y<uLash)discard;vec3 q=(vP+.004*sin(vP.zxy*60.))*150.,c=floor(q),n=normalize(vP);r=h3(c);float r2=h3(c+7.7),top=.42+.58*r2;vec3 f=fract(q)-.5-(vec3(r,r2,h3(c+3.1))-.5)*.8;f-=n*dot(f,n);float d=length(f),px=length(fwidth(q))*.6,rad=.70*pow(max(0.,1.-vH/top),.55);a=vH>top?0.:smoothstep(rad+px*.5,rad-px*.5,d);a=mix(a,(1.-vH)*.9,smoothstep(.55,1.5,px));if(a<.04)discard;}
      vec3 c=uSkin*mix(.94,1.05,r);c=mix(c,vec3(.10,.045,.05),1.-smoothstep(uLash*.55,uLash,y));float fu=mix(1.,vH,uFur);c*=mix(.80,1.03,smoothstep(0.,.55,fu));vec3 V=normalize(cameraPosition-vW);gl_FragColor=vec4(shade(c,N,N,V,mix(.72,1.,fu),1.,max(fu*uFur,.15),r),vH>0.?a:1.);${OUT}}` })); m.frustumCulled = false; return m;
}

/** Цвета хамелеона в этой точке: спина A, тёмный узор B, огоньки C, второй цвет D. Волна меняет их от носа к хвосту. */
const TONES = `uniform vec3 uD[2];uniform float uDay,uVoice;vec3 A,B,C,D;float edge;
void tones(vec3 p){float w=-p.z+(n3(p*5.)-.5)*.30,s=smoothstep(uWave-.10,uWave+.10,w);A=mix(uA[1],uA[0],s);B=mix(uB[1],uB[0],s);C=mix(uC[1],uC[0],s);D=mix(uD[1],uD[0],s);edge=exp(-pow((w-uWave)/.10,2.));}
float shadowed(vec3 N){vec3 sp=shAt(vW+N*.02);float sh=1.,r=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);if(shIn(sp)>0.){sh=0.;for(int i=0;i<6;i++){float an=float(i)*2.4+r*6.28;sh+=shTap(vec3(sp.xy+vec2(cos(an),sin(an))*.0042*sqrt(float(i)+.5),sp.z-.0016));}sh/=6.;}return sh;}`;
/** Кожа лесного зверя: мраморный тёмный узор по спине, светлый живот в складочках, влажный блеск. Огоньки днём едва видны, ночью разгораются и отвечают голосу. */
function hide(src) {
  src.geometry.setAttribute('_lip', lips(src));
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U }, vertexShader: `#include <common>
    #include <morphtarget_pars_vertex>
    #include <skinning_pars_vertex>
    attribute float _lip;attribute vec4 color;varying vec3 vP,vN,vW,vM;varying float vLip;
    void main(){
      #include <beginnormal_vertex>
      #include <morphnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <morphtarget_vertex>
      #include <skinning_vertex>
      vP=position;vM=color.rgb;vLip=_lip;vN=mat3(modelMatrix)*objectNormal;vec4 w=modelMatrix*vec4(transformed,1.);w.y=max(w.y,.003);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform vec3 uNose,uCheek[2];uniform vec4 uEye[2];uniform float uBlush;varying vec3 vP,vN,vW,vM;varying float vLip;${SHADE}${GLOSS}${COAT}${LIGHT}${TONES}
    vec3 lamps(vec3 p,float k){p.x=abs(p.x);p*=k;vec3 i=floor(p),f=fract(p),o=vec3(0.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z),c=i+g;float h=h3(c+5.3);if(h<.50)continue;vec3 r=g+vec3(h3(c),h3(c+3.7),h3(c+9.1))*.6+.2-f;float d=length(r),s=mix(.13,.36,pow(fract(h*17.3),1.6));float a=smoothstep(s,s*.55,d);if(a>o.x)o=vec3(a,o.y,fract(h*31.7));o.y=max(o.y,smoothstep(s*2.7,s*.6,d));}return o;}
    vec3 bump(vec3 N,float h,float k){vec3 x=dFdx(vW),y=dFdy(vW),a=cross(y,N),b=cross(N,x);float d=dot(x,a);vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b);return normalize(abs(d)*N-k*g);}
    // сетка тёмных дорожек между живыми ячейками: вытянута вдоль тела, толщина гуляет. x — дорожка, y — глубина внутри ячейки, z — номер
    vec3 net(vec3 p,float k){p.x=abs(p.x);vec3 q=p*vec3(k,k,k*.56);q+=.95*vec3(n3(q*.7+3.),n3(q*.7+11.),n3(q*.7+23.))-.47;vec3 i=floor(q),f=fract(q);float a=9.,b=9.,id=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z),r=g+vec3(h3(i+g),h3(i+g+3.7),h3(i+g+9.1))*.8+.1-f;float d=length(r);if(d<a){b=a;a=d;id=h3(i+g+5.3);}else b=min(b,d);}float e=b-a,w=mix(.10,.34,n3(p*7.+1.));return vec3(1.-smoothstep(w*.45,w,e),clamp(e*1.6,0.,1.),id);}
    void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(cameraPosition-vW),p=vP,s=vec3(abs(p.x),p.yz);tones(p);float face=smoothstep(.64,.70,p.y)*smoothstep(.12,.30,p.z),crest=vM.b,back=vM.r,px=length(fwidth(vP));
      float n=n3(s*6.);back=clamp(back+(n3(s*16.)-.5)*.55*back*(1.-back)*4.,0.,1.);float top=smoothstep(.30,.62,p.y-.35*smoothstep(.5,.8,p.y))*back,belly=1.-back;
      vec3 cell=net(p,mix(8.5,13.,face)),base=mix(A*.72,mix(A,C,.20),cell.y*.75+.35*cell.z),pale=mix(mix(D,vec3(1.),.62),mix(C,vec3(.95,.95,.92),.72),.55),c=mix(pale,base,smoothstep(.10,.85,back));
      float rim=smoothstep(.12,.45,back)*smoothstep(.92,.55,back);c=mix(c,mix(D,A,.15),rim*.62); // на границе живота и спины проступает второй цвет
      float mb=cell.x*smoothstep(.25,.75,back)*(1.-crest)*mix(.62,1.,top)*mix(1.,.42,face);c=mix(c,B,mb*.88);float legs=smoothstep(.27,.12,p.y)*step(abs(p.z+.05),.62);c=mix(c,B,legs*back*smoothstep(.1,.6,sin(p.y*95.+n*5.))*.55);
      c=mix(c,mix(C,D,.35),crest*.80);c*=mix(.94,1.05,n3(p*70.));
      for(int i=0;i<2;i++){vec3 x=p-uCheek[i];c=mix(c,vec3(1.,.48,.52),exp(-dot(x,x)/.0042)*uBlush*.6);vec3 d=p-uEye[i].xyz;float e=length(d)/uEye[i].w;c=mix(c,mix(A,B,.35),smoothstep(1.36,1.08,e));c=mix(c,D,smoothstep(.10,.0,abs(e-1.34))*.75*smoothstep(-.3,.4,d.y/uEye[i].w));} // цветная стрелка над глазом
      vec3 n0=p-uNose;vec2 nh=vec2(abs(n0.x)-.030,n0.y-.012)*vec2(70.,95.);c*=1.-.75*exp(-dot(nh,nh))*step(.4,p.z);c=mix(c,B*.8,smoothstep(.0085,.002,vLip)*.8);
      float fold=(.5+.5*sin(p.y*mix(120.,88.,belly)+n*6.))*belly*(1.-face)*.0009+(n3(p*95.)*.0008+n3(p*44.)*.0011)*(1.-.55*face)*(1.-.8*belly);N=bump(N,(fold+cell.y*.0018*back*(1.-face*.7))*(1.-smoothstep(.005,.018,px)),1.);
      float sh=shadowed(N),ao=mix(.74,1.,smoothstep(0.,.35,p.y))*(1.-.18*(.5+.5*sin(p.y*120.+n*6.))*belly*(1.-face)),nv=clamp(dot(N,V),0.,1.);vec3 l=shade(c,N,N,V,ao,sh,.5,.5);
      vec3 H=normalize(uKey+V);float wet=mix(.75,1.25,n3(p*26.)),g=pow(max(0.,dot(N,H)),90.)*.70*wet+pow(max(0.,dot(N,H)),16.)*.16;l+=g*sh*uKeyT*vec3(.95,1.,1.);float fr=pow(1.-nv,2.8);l+=mix(D,mix(C,vec3(.7,.9,1.),.5),.5)*fr*uAmbT*.42; // влажный блеск и отлив второго цвета по краю
      float brow=exp(-pow((length((s.xy-vec2(.165,.895))*vec2(1.,1.05))-.158)/.018,2.))*face*step(.89,p.y),line=cell.x*back*(1.-face),live=clamp(line*.75+brow*1.2+back*smoothstep(.6,.8,-p.z)*.6+face*.22*back,0.,1.);
      vec3 L=lamps(p,mix(27.,42.,face));float dark=1.-uDay,on=(.55+.45*(.5+.5*sin(uTime*1.5+p.z*7.+L.z*5.)))*(1.+1.5*uVoice),core=L.x*smoothstep(.28,.6,live),halo=L.y*smoothstep(.15,.6,live),day=mix(.34,1.,dark);l=mix(l,mix(C,vec3(1.),.35),core*.55*day);l+=C*on*(core*mix(.22,2.2,dark)+halo*mix(.03,.80,dark)+crest*mix(.05,.60,dark))+C*edge*.5+C*uVoice*core*.6;
      gl_FragColor=vec4(l,1.);${OUT}}` });
  const q = new THREE.SkinnedMesh(src.geometry, m); q.bind(src.skeleton, src.bindMatrix); q.morphTargetDictionary = src.morphTargetDictionary; q.morphTargetInfluences = src.morphTargetInfluences; q.frustumCulled = false; q.userData.quality = () => {}; return q;
}
/** Крылья и плавники: витраж. Яркие пятна просвечивают, между ними тёмные ветвистые жилки, концы прозрачные, как у стрекозы. uv — вдоль луча и номер луча. */
function membrane(src) {
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...U }, vertexShader: `#include <common>
    #include <skinning_pars_vertex>
    uniform float uTime;uniform vec3 uDrag;varying vec3 vP,vN,vW;varying vec2 vU;
    void main(){vec3 objectNormal=normal,transformed=position;vU=vec2(uv.x,uv.y*8.);float k=pow(clamp(vU.x,0.,1.),2.2);transformed+=normal*k*(.016*sin(uTime*1.7-vU.x*3.5+vU.y*.9)+.007*sin(uTime*3.1+vU.y*2.3));
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <skinning_vertex>
      vP=position;vN=mat3(modelMatrix)*objectNormal;vec4 w=modelMatrix*vec4(transformed,1.);w.xyz+=uDrag*k*.10;w.y=max(w.y,.004);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vP,vN,vW;varying vec2 vU;${SHADE}${GLOSS}${COAT}${LIGHT}${TONES}
    void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);if(dot(N,V)<0.)N=-N;tones(vP);float u=vU.x,i=floor(vU.y),f=vU.y-i,r=min(f,1.-f)*2.,sd=f<.5?1.:-1.,id=i+step(.5,f);vec2 q=vec2(u,r);float w1=n3(vP*13.),w2=n3(vP*30.+4.),px=length(fwidth(vP))*9.;
      // жилки: от каждого луча отходят ветки, толстые у корня и тонкие к середине пера, и делятся ещё раз
      float a=u*8.5-r*1.9+(w1-.5)*1.7+id*.37,b=abs(fract(a)-.5)*2.,wa=mix(.62,.05,smoothstep(0.,.95,r))*mix(1.,.45,smoothstep(.45,.9,u));float br=smoothstep(wa,wa*.55-px,b);
      float a2=u*19.-r*5.2*sd+(w2-.5)*2.2+id*.71,b2=abs(fract(a2)-.5)*2.,wb=mix(.34,.03,smoothstep(.1,1.,r));float br2=smoothstep(wb,wb*.4-px,b2)*.75*smoothstep(.10,.28,u);
      float rib=smoothstep(mix(.17,.05,u),mix(.07,.0,u),r),root=smoothstep(.34,.02,u+(w1-.5)*.30),hem=0.;float ink=clamp(max(max(br*(1.-smoothstep(.62,.86,u)),br2*(1.-smoothstep(.70,.95,u))),max(rib,root*.92)),0.,1.);
      // пятна: у корня тёплый второй цвет, дальше основной, на концах прозрачное стекло
      float tip=smoothstep(.56,.86,u+(w1-.5)*.14);vec3 glass=mix(mix(C,vec3(1.),.35),mix(D,vec3(1.),.45),.5+.5*sin(u*16.+id*1.9)),c=mix(mix(D,vec3(1.),.06),mix(A,C,.18),smoothstep(.26,.66,u+(w2-.5)*.22));c=mix(c,c*c*1.15,smoothstep(.55,.15,r)*.55);c=mix(c,glass,tip*.85);float fine=smoothstep(.30,.0,abs(fract(r*5.)-.5)*2.-.10*px)*tip;c=mix(c,mix(B,A,.4),fine*.55);c=mix(c,B*.85,ink);
      float sh=shadowed(N),thru=pow(clamp(dot(-V,uKey)*.5+.5,0.,1.),1.4),wrap=.55+.45*abs(dot(N,uKey));vec3 l=shade(c,N,N,V,1.,mix(sh,1.,.35),.35,.5)*.62+c*uKeyT*(thru*1.15+.34)*wrap*(1.-ink*.55);vec3 H=normalize(uKey+V);l+=pow(max(0.,abs(dot(N,H))),42.)*.34*uKeyT*(1.-.4*ink);float nv=abs(dot(N,V));vec3 film=.5+.5*cos(6.283*(vec3(0.,.33,.67)+nv*1.3+u*1.1+w1*.4));l+=film*(.10+.26*tip)*pow(1.-nv,1.3)*uAmbT;
      float dark=1.-uDay,run=.55+.45*sin(uTime*1.5-u*6.+id),spot=smoothstep(.55,.9,n3(vP*48.))*smoothstep(.2,.5,u);l+=C*run*(1.+1.5*uVoice)*((br2*.55+rib*.45)*mix(.0,.95,dark)*(1.-root)+spot*mix(.05,.8,dark)+smoothstep(.90,1.,u)*mix(.10,1.1,dark))+D*dark*(1.-ink)*.16+C*edge*.5;
      float al=mix(1.,.60,tip*(1.-max(rib,fine)));gl_FragColor=vec4(l,al);${OUT}}` });
  const q = new THREE.SkinnedMesh(src.geometry, m); q.bind(src.skeleton, src.bindMatrix); q.frustumCulled = false; q.castShadow = true; return q;
}
return { U, plush, fur, hide, membrane, ball, lid };
}
