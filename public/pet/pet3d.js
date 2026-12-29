// Питомцы из Blender в реальном времени: шерсть, свет, физика, цвет, фон, вещи и наклейки.
// Координаты Blender: Z вверх, лицо в -Y, рост 1. Файлы собирает art/frost/build.sh.
import { STICKERS } from '../pets.js';
import { COATS, SCENES } from './themes.js';
import { POSES } from '../face-acting.js';
import { Actor, GRAVITY } from './acting.js';
export { COATS, SCENES };
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const nrm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lookAt = (e, t, up = [0, 0, 1]) => { const z = nrm([e[0] - t[0], e[1] - t[1], e[2] - t[2]]), x = nrm(cross(up, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };
const rotX = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }, rotZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };

const LIGHT = `
uniform vec3 uEye;uniform mat4 uSM;uniform sampler2DShadow uShadow;uniform float uExp;
const vec3 KEY=vec3(.585,-.516,.626),RIML=vec3(-.64,.53,.56),RIMR=vec3(.70,.53,.48),CATCH=vec3(.59,-.75,.30);
uniform vec3 cKEY,cL,cR,uSkyA,uSkyB,uBounce;
float shadow(vec3 w,vec3 n,float j,float r){vec3 q=(uSM*vec4(w+n*.024,1.)).xyz*.5+.5;float s=0.,a=j*6.283;for(int i=0;i<6;i++){float k=a+float(i)*2.4,d=r*sqrt((float(i)+.5)/6.);s+=texture(uShadow,vec3(q.xy+vec2(cos(k),sin(k))*d,q.z-.028));}return s/6.;}
// ambient: cool sky from the front left, a teal bounce from the floor
vec3 sky(vec3 n){float f=.5+.5*dot(n,vec3(-.62,-.70,.35));return mix(uSkyA,uSkyB,f)*mix(.80,1.12,.5+.5*n.z)+uBounce*max(0.,-n.z);}
uniform vec3 uCoatA,uCoatB,uRoot;vec3 coat(float z){return mix(uCoatB,uCoatA,smoothstep(.12,.80,z));}
vec3 agx(vec3 c){c=mat3(.842479,.0423282,.0423757,.0784336,.8784686,.0784336,.0792237,.0791661,.879143)*(c*uExp);c=clamp((log2(max(c,1e-6))+12.47393)/16.5,0.,1.);vec3 a=c*c,b=a*a;c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.22));c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.16);
 return clamp(mat3(1.196879,-.0528969,-.0529716,-.0980209,1.1519031,-.0980435,-.0990297,-.0989612,1.1510737)*c,0.,1.);}
`;
// Soft body: squash with constant volume, lean, twist, head turn, belly, ears and arms that lag. The same maths runs in JS for the guides.
const MOUTH = `
// The mouth is one contour in the plane of the muzzle: x across, y up from the mouth line.
// uMa = half width, bend, top, bottom · uMb = squareness top/bottom, skew, shift · uMc = teeth up/low, tongue, tongue out · uMk = unit, height of the line, pucker
uniform vec4 uMa,uMb,uMc;uniform vec3 uMk;
float bow(float x,float k){return pow(max(1.-pow(abs(x),k),0.),1./k);}
vec2 lips(float X){float x=clamp((X-uMb.w)/uMa.x,-1.,1.),m=uMa.y*(x*x-.4)+uMb.z*x;return vec2(m+uMa.z*bow(x,uMb.x),m-uMa.w*bow(x,uMb.y));}
float mouthD(vec2 q){float X=q.x-uMb.w,c=abs(X)-uMa.x;vec2 e=lips(sign(X)*uMa.x+uMb.w);float corner=length(vec2(c,q.y-e.x));if(c>=0.)return corner;
 float h=uMk.x*.01;vec2 L=lips(q.x),D=(lips(q.x+h)-lips(q.x-h))/(2.*h);float a=(q.y-L.x)/sqrt(1.+D.x*D.x),b=(L.y-q.y)/sqrt(1.+D.y*D.y),d=max(a,b);return d>0.?min(d,corner):d;}
float outD(vec2 q){float t=uMc.w*uMk.x;vec2 c=vec2(uMb.w+.16*uMa.x,lips(uMb.w+.16*uMa.x).y-.2*t);return (length((q-c)/vec2(.46*uMa.x,max(.36*t,.001)))-1.)*.36*t;}
`;
const WARP = MOUTH + `
uniform vec4 uPos,uHead;uniform vec3 uNeck;uniform vec4 uEarR4;uniform float uSpin;uniform vec4 uBrow,uPress;uniform vec3 uPressN;uniform vec2 uFace;uniform vec2 uCheek;uniform float uSide;uniform vec3 uSh,uAx;uniform float uElb;uniform mat3 uArmM[2],uForeM[2];uniform vec3 uLean,uBelly,uEarL,uEarR;
vec3 rz(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x-s*v.y,s*v.x+c*v.y,v.z);}vec3 rx(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);}vec3 ry(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);}
vec3 turn(vec3 v,float h){return rz(ry(rx(v,uHead.y*h),uHead.z*h),uHead.x*h);}
float hw(float z){return smoothstep(uNeck.x,uNeck.y,z);}
// skin and fur of the face move together: brow ledge, cheeks, jaw, pouting lips
vec3 face(vec3 p){float f=smoothstep(.0,-.11,p.y);if(f<=0.)return p;vec3 o=p;vec2 F=vec2(p.x/uFace.x,(p.z-uMk.y)/uFace.y+.618); // место на лице в пропорциях первого героя
 for(int i=0;i<2;i++){float s=i==0?-1.:1.,b=i==0?uBrow.x:uBrow.y,X=(F.x-s*.105)/.115,Z=(F.y-.782)/.056,k=exp(-X*X*X*X-Z*Z)*f;o.z+=k*(b*.040-uBrow.z*.030*X*s);o.y+=k*(min(b,0.)*.016+max(b,0.)*.012);
  float c=s<0.?uCheek.x:uCheek.y;vec2 d=vec2(F.x-s*.165,F.y-.655)/vec2(.075,.060);k=exp(-dot(d,d))*f*c;o+=k*vec3(s*.010,-.020,.020);}
 float dz=p.z-uMk.y,open=uMa.w,j=smoothstep(.02,-.07,dz)*smoothstep(uMk.y-.26,uMk.y-.13,p.z)*(1.-smoothstep(.13,.25,abs(p.x)))*f;o.z-=j*open*.36;o.y+=j*open*.10;
 vec2 e=vec2(p.x,dz+.01);o.y-=uMk.z*.030*exp(-dot(e,e)/.0065)*f;
 return o;}
// arms are rigid parts with a soft elbow; the joint is hidden in the fur
vec3 limb(vec3 v,bool point,vec3 at,float side){int i=side>0.?1:0;vec3 c=vec3(side*uSh.x,uSh.yz),ax=vec3(side*uAx.x,uAx.yz),q=at-c;float k=smoothstep(uElb-.06,uElb+.06,dot(q,ax));
 if(!point)return uArmM[i]*mix(v,uForeM[i]*v,k);vec3 e=ax*uElb;q=mix(q,e+uForeM[i]*(q-e),k);return c+uArmM[i]*q;}
vec3 warpS(vec3 p,float side){float h;
 if(side!=0.){p=limb(p,true,p,side);h=0.;}
 else{h=hw(p.z);p=face(p);vec3 b=p-vec3(0.,-.17,.25);p+=uBelly*exp(-dot(b,b)/.026);
  b=p-uPress.xyz;float d2=dot(b,b);p+=uPressN*uPress.w*exp(-d2/.014)-.55*normalize(b+uPressN*.12)*uPress.w*(d2/.03)*exp(-d2/.022); // палец вдавил мягкий бок, вокруг валик
  p+=(p.x>0.?uEarR:uEarL)*smoothstep(uEarR4.x,uEarR4.y,p.z)*smoothstep(uEarR4.z,uEarR4.w,abs(p.x));}
 vec3 c=vec3(0.,.02,uNeck.z);p=turn(p-c,h)+c;
 float s=1.+uPos.w,k=1./sqrt(s);p*=vec3(k,k,s);p=rz(p,uLean.z*(.35+.65*p.z));p=rz(p,uSpin);p.xy+=uLean.xy*p.z*p.z;return p+uPos.xyz;}
vec3 wdirS(vec3 v,vec3 p,float side){float h=0.;if(side!=0.)v=limb(v,false,p,side);else h=hw(p.z);v=turn(v,h);return rz(v,uLean.z*(.35+.65*p.z)+uSpin);}
vec3 warp(vec3 p){return warpS(p,uSide);}vec3 wdir(vec3 v,vec3 p){return wdirS(v,p,uSide);}
`;
/** base — папка с A/B/C.bin.gz и items/. lost — графика остановилась. */
export async function start(canvas, base, first = 'A', lost = () => {}, onProgress = () => {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw Error('WebGL 2 недоступен');
  { const c = getComputedStyle(canvas).backgroundColor.match(/[\d.]+/g).map((v) => v / 255); gl.clearColor(c[0], c[1], c[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); } // пока модель грузится, холст не чёрный, а цвета своего фона
  const unpack = async (url, step) => {
    const res = await fetch(url); if (!res.ok) throw Error('Не загрузился ' + url);
    let raw; if (step) { const all = +res.headers.get('content-length') || 3.4e6, parts = [], r = res.body.getReader(); let got = 0; for (let c; !(c = await r.read()).done;) { parts.push(c.value); got += c.value.length; step(Math.min(1, got / all)); } raw = await new Blob(parts).arrayBuffer(); } else raw = await res.arrayBuffer();
    const h = new Uint8Array(raw, 0, 2);
    if (h[0] === 31 && h[1] === 139) raw = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const hl = new Uint32Array(raw, 0, 1)[0]; return { buf: raw, base: 4 + hl, head: JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, hl))) };
  };
  const prog = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;precision highp sampler2D;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); } return { p, u }; };
  const buffer = (data, type = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, gl.STATIC_DRAW); return b; };
  const attr = (l, n, t, norm, st, o, div = 0, int = false) => { gl.enableVertexAttribArray(l); int ? gl.vertexAttribIPointer(l, n, t, st, o) : gl.vertexAttribPointer(l, n, t, norm, st, o); gl.vertexAttribDivisor(l, div); };
  const meshOf = (f, p) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = buffer(new Uint8Array(f.buf, f.base + p.v, p.n * 16)); attr(0, 4, gl.SHORT, true, 16, 0); attr(1, 4, gl.BYTE, true, 16, 8); attr(2, 4, gl.UNSIGNED_BYTE, true, 16, 12); const ib = buffer(new Uint8Array(f.buf, f.base + p.i, p.ni * (p.big ? 4 : 2)), gl.ELEMENT_ARRAY_BUFFER); return { ...p, vao, vb, ib, type: p.big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT }; };
  function heroOf(f) {
    const H = f.head.hair, hair = gl.createVertexArray(); gl.bindVertexArray(hair); const hb = buffer(new Uint8Array(f.buf, f.base + H.o, H.n * 32));
    attr(0, 4, gl.SHORT, true, 32, 0, 1); attr(1, 4, gl.BYTE, true, 32, 8, 1); attr(2, 4, gl.BYTE, true, 32, 12, 1); attr(3, 4, gl.BYTE, true, 32, 16, 1); attr(4, 4, gl.UNSIGNED_BYTE, true, 32, 20, 1); attr(5, 1, gl.UNSIGNED_INT, false, 32, 24, 1, true); attr(6, 4, gl.UNSIGNED_BYTE, true, 32, 28, 1);
    return { head: f.head, parts: f.head.parts.map((p) => meshOf(f, p)), hair, hb, n: H.n, G: new Float32Array(f.buf.slice(f.base + f.head.guides.o, f.base + f.head.guides.o + f.head.guides.n * 32)) };
  }
  const items = {};   // 'A/crown' → Promise<{ attach, keep, parts }>
  const fetchItem = (h, id) => items[h + '/' + id] ??= unpack(`${base}items/${h}/${id}.bin.gz`).then((f) => ({ ...f.head, parts: f.head.parts.map((m) => meshOf(f, m)) }), (e) => { delete items[h + '/' + id]; throw e; });
  const riggedOf = (H) => { const own = H.rig.K !== undefined, muzzle = H.parts.find((p) => p.kind === 'mouth').grid;
    const [a, b] = H.rig.arm, ax = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); return { own, sh: a, ax, elb: L * .52, muzzle, tusks: H.tusks, teeth: [1, 1], jelly: 1, flop: 1, face: [1, 1], iris: [[.012, .10, .24], [.10, .47, .78]], irisR: 1, lum: 1, exp: 1.12, two: 0, wide: H.look === 'B' ? .00098 : .00087, K: { A: .150, B: .142, C: .142 }[H.look], mouth: .618, tooth: { A: [.30, .035, .30], B: [.27, .04, .42], C: [.34, .085, .46] }[H.look], frame: { A: [[1.27, .90, .455], [.80, .62, .60]], B: [[1.40, .90, .515], [.92, .62, .64]], C: [[1.30, .98, .46], [.86, .72, .57]] }[H.look], ...H.rig }; };
  const heroes = {}, loading = {}; let hero = null;
  const fetchHero = (id) => loading[id] ??= unpack(`${base}${id}.bin.gz`, (k) => { if (id === api.wanted) api.onProgress(k); }).then((f) => heroes[id] = heroOf(f), (e) => { delete loading[id]; throw e; });
  // наклейки: один атлас, белая кромка вокруг рисунка
  const ids = Object.keys(STICKERS), atlas = gl.createTexture(); { const S = 384, c = document.createElement('canvas'); c.width = S * ids.length; c.height = S; const x = c.getContext('2d'); ids.forEach((id, i) => { x.setTransform(S / 116, 0, 0, S / 116, i * S + S * 8 / 116, S * 8 / 116); x.lineJoin = 'round'; const o = new Path2D(STICKERS[id][0][0]); x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = 12; x.stroke(o); x.fill(o); for (const [d, f] of STICKERS[id]) { x.fillStyle = f; x.fill(new Path2D(d)); } });
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
  const empty = gl.createVertexArray();

  const MESHV = WARP + `layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;uniform mat4 uVP,uM;uniform float uPuff;uniform vec4 uRigid;uniform vec3 uCloth;uniform float uT;out vec3 w,n,q,rv;out vec4 k;out float mt;uniform vec3 uEyeV;
   void main(){q=a.xyz*1.2;vec3 p=(uM*vec4(q,1.)).xyz,m=normalize(mat3(uM)*b.xyz);if(uCloth.z>-9.){float W=c.w*c.w;p+=W*(uCloth+m*.010*sin(uT*2.3+p.z*22.+p.x*9.)+vec3(0.,.012*sin(uT*1.4+p.x*7.),0.));}
    if(uRigid.w>.5){vec3 r=uRigid.xyz,d=p-r;w=warp(r)+wdir(d,r);n=normalize(wdir(m,r));}else if(uSide!=0.){w=warp(p+m*uPuff);n=normalize(wdir(m,p));}else{w=warp(p+m*uPuff);n=normalize(wdir(m,p));}
    k=vec4(c.rgb,a.w);mt=b.w;{vec3 e=normalize(uEyeV-w);rv=vec3(dot(e,wdir(vec3(1,0,0),p)),dot(e,wdir(vec3(0,1,0),p)),dot(e,wdir(vec3(0,0,1),p)));}gl_Position=uVP*vec4(w,1.);}`;
  const P = {
    depth: prog(MESHV, `out vec4 o;void main(){o=vec4(1.);}`),
    mesh: prog(MESHV, LIGHT + MOUTH + `in vec3 w,n,q;in vec4 k;in float mt;out vec4 o;uniform float uKind;uniform vec3 uTint;uniform sampler2D uAtlas;uniform vec2 uStick;uniform float uPupil,uDyed,uAlpha;uniform vec3 uTooth,uIrA,uIrB;uniform float uIrR,uTwo;uniform vec2 uOwn;in vec3 rv;
     float cover(float d,float aa){return 1.-smoothstep(-aa,aa,d);}
     // one row of big teeth hanging from an edge; y grows away from the gum: mask, shade
     vec2 row(float x,float y,float len,float pitch,float aa){float X=x/pitch,id=floor(X),f=(X-id-.5)*pitch,n=abs(id+.5)-.5,l=len*(1.-.05*n*n)*(n<.5?1.06:1.),r=min(uTooth.z*pitch,l*.8);
      vec2 d=abs(vec2(f,y))-vec2(pitch*(.5-uTooth.y),l)+r;float k=length(max(d,0.))+min(max(d.x,d.y),0.)-r;float e=f/(pitch*.5);return vec2(cover(k,aa),1.-.30*e*e*e*e);}
     vec4 mouth(vec3 N,vec3 V,vec3 skin,float sh,float ao){
      vec2 p=vec2(q.x,q.z-uMk.y),vt=rv.xz/max(-rv.y,.35);float K=uMk.x,w0=uMa.x,open=uMa.z+uMa.w,aa=max(.00035,length(fwidth(p))*.6),x=(p.x-uMb.w)/w0;
      float d=mouthD(p);vec2 L=lips(p.x);float mid=(L.x+L.y)*.5,low=smoothstep(-.005,.005,mid-p.y),gape=smoothstep(.02,.16,open/K);
      float nl=clamp((dot(N,KEY)+.25)/1.25,0.,1.);vec3 li=cKEY*.44*nl*nl*mix(.08,1.,sh)+sky(N)*1.15*ao;
      // skin rolls into the mouth: shadow above, a lit lower lip
      float lw=mix(.0065,mix(.008,.016,low),gape)*mix(.6,1.,bow(x,2.)),e=clamp(d/lw,0.,1.);
      vec3 lip=skin*li*mix(mix(.35,.95,e),mix(.75,1.12,sin(e*3.14)),low*gape);lip+=cKEY*.10*sh*pow(max(dot(normalize(N+vec3(0.,-.1,.25*sin(e*3.14))),normalize(V+KEY)),0.),40.)*low*gape;
      float line=cover(d-mix(.0032,.0008,gape)*mix(.4,1.,bow(x,2.)),aa*1.2)*(1.-gape*.6);lip=mix(lip,skin*li*vec3(.10,.06,.07),line);
      float al=d<0.?1.:1.-smoothstep(.55,1.,e);vec3 c=lip;float in_=cover(d,aa)*smoothstep(.015,.06,open/K);
      if(in_>0.){float h=clamp((p.y-L.y)/max(L.x-L.y,.0005),0.,1.);
       vec3 room=sky(vec3(0.,-1.,0.))*1.5+cKEY*.16*mix(.3,1.,sh);                 // light that reaches inside
       vec3 m=mix(vec3(.105,.010,.015),vec3(.011,.0012,.0022),smoothstep(0.,.5,h))*room;
       vec2 p2=p-vt*K*.42;vec2 L2=lips(p2.x);float H=uMc.z*open*.5;vec2 t=vec2((p2.x-uMb.w)/(w0*.72),(p2.y-lips(uMb.w).y+H*.35)/max(H*1.25,.0005));t.y+=.13*exp(-t.x*t.x*30.);
       float r=length(t),dome=sqrt(max(0.,1.-r*r));vec3 pink=mix(vec3(.20,.018,.026),vec3(.66,.13,.15),.2+.8*dome)*(1.-.35*exp(-t.x*t.x*60.));
       vec3 tn=normalize(vec3(t.x*.7,-dome-.2,t.y*.8+.3));m=mix(m,pink*room*1.5+vec3(.8)*pow(max(dot(tn,normalize(vec3(.25,-1.,.55))),0.),50.)*.16,cover(r-1.,.05)*smoothstep(.05,.2,uMc.z));
       vec2 p1=p-vt*K*.12;vec2 L1=lips(p1.x);float X=p1.x-uMb.w,sd=smoothstep(1.,.70,abs(X)/w0),P=uTooth.x*K;
       vec3 ivory=vec3(.90,.83,.72)*(room*1.55+cKEY*.10*nl*sh)*(.35+.65*sd);
       vec2 lo=row(X+P*.5,p1.y-L1.y,uMc.y*K,P*.9,aa*1.3),up=row(X,L1.x-p1.y,uMc.x*K,P,aa*1.3);float ry=(L1.x-p1.y)/K;
       m=mix(m,ivory*.70*lo.y,lo.x*step(.02,uMc.y));m*=1.-.4*up.x;
       m=mix(m,ivory*up.y*mix(.42,1.05,smoothstep(-.01,.14,ry))+vec3(.55)*smoothstep(.05,.0,abs(ry-.15)-.01)*exp(-pow(fract(X/P)-.36,2.)*70.)*.35*sd,up.x*step(.02,uMc.x)*step(abs(X)/w0,uTwo>.5?P*.995/w0:.965));
       m*=mix(.35,1.,smoothstep(0.,.010,-d));c=mix(c,m,in_);}
      if(uMc.w>.04){float t=outD(p),k=cover(t,aa)*step(p.y,lips(uMb.w).x),z=clamp(-t/(.3*uMc.w*K),0.,1.),gx=(p.x-uMb.w-.16*w0)/(.46*w0);vec3 f=mix(vec3(.42,.05,.07),vec3(.88,.22,.24),sqrt(z))*li;f*=1.-.3*exp(-gx*gx*50.)*smoothstep(0.,.5,z);f+=vec3(.5)*exp(-pow((gx+.35)*4.,2.)-pow((z-.6)*3.,2.))*.25;f*=mix(.4,1.,smoothstep(0.,.012,abs(p.y-mid)+.001));c=mix(c,f,k);al=max(al,k);}
      return vec4(c,al);}

     void main(){vec3 N=normalize(n),V=normalize(uEye-w),c=k.rgb*k.rgb*uTint;if(uKind<-.5||uKind>5.5&&uKind<6.5||uKind>.05&&uKind<.28){c=mix(c,vec3(dot(c,vec3(.34)))*1.18,uDyed);c*=mix(vec3(1.),coat(uKind>.05&&uKind<.28?.72:q.z)*1.04,.96);}if(dot(N,V)<0.&&uKind>3.5)N=-N;float ao=k.a,j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);
      if(uKind>2.5&&uKind<3.5){o=vec4(agx(vec3(3.2)),1.);return;}
      float sh=shadow(w,N,j,.018),d=dot(N,KEY);vec3 col;
      if(uKind>5.5&&uKind<6.5){vec4 m=mouth(N,V,c,sh,ao);if(m.a<.02)discard;o=vec4(agx(m.rgb),m.a);return;}
      if(uKind>3.5){
       float cov=1.,m=mt;if(uKind>4.5&&uKind<5.5){vec4 t=texture(uAtlas,vec2((clamp(k.x,.004,.996)+uStick.x)/uStick.y,k.y));if(t.a<.35)discard;cov=t.a;c=t.rgb/max(t.a,.01);c*=c*1.25;m=.5;
        // vinyl with a rolled edge: the rim of the sticker catches light
        vec2 g=vec2(dFdx(t.a),dFdy(t.a));}
       float wr=clamp((d+.25)/1.25,0.,1.);vec3 R=reflect(-V,N),h=normalize(V+KEY);float nv=max(dot(N,V),0.),fr=pow(1.-nv,4.);
       vec3 amb=sky(N)*1.2*ao;vec3 dif=c*(cKEY*.44*wr*wr*mix(.06,1.,sh)+amb);
       if(m>.9){ // metal: mostly reflections of the room
        vec3 env=mix(uSkyA*.7,uSkyB*3.2,smoothstep(-.2,.75,R.z+.25*R.x))+cKEY*.62*smoothstep(.55,.97,dot(R,KEY))*mix(.15,1.,sh)+cL*.16*smoothstep(.4,.95,dot(R,RIML));
        col=c*env*1.25*mix(.45,1.,ao)+c*cKEY*.10*wr*sh+vec3(1.,.95,.85)*pow(max(dot(N,h),0.),220.)*2.2*sh;}
       else if(m>.65){col=c*2.6+sky(R)*.05;} // glowing
       else if(m>.4){col=dif+cKEY*.5*(pow(max(dot(N,h),0.),180.)*.9+pow(max(dot(N,h),0.),24.)*.05)*mix(.1,1.,sh)+sky(R)*(.05+.6*fr);}
       else if(m>.15){col=dif+(cKEY*.10*pow(max(dot(N,h),0.),14.)*mix(.1,1.,sh)+sky(R)*.10)*mix(vec3(1.),c*2.,.5)+c*amb*pow(1.-nv,3.)*.5;} // satin, leather
       else{col=dif*(1.+.10*sin(q.x*1500.)*sin(q.z*1500.+q.y*900.))+c*(cKEY*.10*sh+amb*.35)*pow(1.-nv,2.5);} // cloth: a fuzzy sheen
       col+=ao*pow(1.-nv,3.)*(cL*max(dot(N,RIML),0.)+cR*max(dot(N,RIMR),0.))*.22*mix(c,vec3(1.),.3);
       if(uKind>6.5){float a=clamp(pow(uAlpha,1.7)+fr*.5,0.,1.);col=c*(cKEY*.30*wr+amb)*1.1+sky(R)*(.18+1.2*fr)+cKEY*pow(max(dot(N,h),0.),260.)*1.6;vec3 hl=normalize(V+CATCH);col+=vec3(.9)*smoothstep(.988,.994,dot(N,hl))*.35;o=vec4(agx(col),a);return;}
       o=vec4(agx(col),cov);return;}float gloss=30.,spec=.04;
      if(uKind>1.5&&uKind<2.5){ // eye: the iris sits below a clear cornea
       vec3 L=normalize(q);float r=length(L.xz);vec3 e=c;float big=smoothstep(1.4,1.5,uIrR);
       vec2 uv=L.xz*(1.-.10*(1.-smoothstep(.0,.7,r)))/uIrR;float R=length(uv),an=atan(uv.x,uv.y);
       float f=.5+.5*sin(an*31.+3.*sin(an*7.))*sin(an*17.+R*9.);
       float Rp=R/uPupil;vec3 iris=mix(uIrA,uIrB,smoothstep(.43,.56,R))*(.72+.5*f);
       iris*=1.+1.15*smoothstep(.1,1.,dot(normalize(uv+1e-4),vec2(-.45,-.85)))*smoothstep(.36,.6,R); // light gathered on the far side
       iris=mix(iris,uIrA*.2,smoothstep(.60,.665,R));
       iris=mix(vec3(.0015,.002,.003),iris,smoothstep(.395,.43,Rp));
       e=mix(iris,vec3(.86,.83,.80),smoothstep(.675,.715,R));if(L.y>0.)e=mix(vec3(.86,.83,.80),uIrA*.2,big);
       float lid=smoothstep(.36,-.15,L.z); // soft shadow of the lid and brow
       col=e*(cKEY*.20*smoothstep(-.35,1.,d)*mix(.35,1.,sh)*mix(.25,1.,lid)+sky(N)*1.5*mix(.42,1.,lid));
       float fr=.03+.6*pow(1.-max(dot(N,V),0.),5.);col+=sky(reflect(-V,N))*fr*.8;gloss=900.;spec=.6;
       vec3 h=normalize(V+KEY);col+=cKEY*.5*spec*pow(max(dot(N,h),0.),gloss)*lid;o=vec4(agx(col),1.);return;}
      float wrap=clamp((d+.35)/1.35,0.,1.);vec3 sss=mix(vec3(1.),vec3(1.05,.86,.82),(1.-abs(d))*.35);
      col=c*(cKEY*.44*wrap*wrap*sss*mix(.05+.43*uOwn.x,1.,sh)+sky(N)*1.15*ao*mix(vec3(ao),vec3(1.),.4));
      if(uKind>.5){gloss=60.;spec=.35;}
      vec3 h=normalize(V+KEY),h2=normalize(V+CATCH);col+=(cKEY*.5*sh*pow(max(dot(N,h),0.),gloss)+vec3(.6)*pow(max(dot(N,h2),0.),gloss))*spec*ao;
      float rim=pow(1.-max(dot(N,V),0.),3.);col+=rim*ao*(cL*max(dot(N,RIML),0.)+cR*max(dot(N,RIMR),0.))*.4;
      o=vec4(agx(col),1.);}`),
    hair: prog(LIGHT + WARP + `
     layout(location=0)in vec4 a4;layout(location=1)in vec4 b;layout(location=2)in vec4 e1;layout(location=3)in vec4 e2;layout(location=4)in vec4 c;layout(location=5)in uint gi;layout(location=6)in vec4 gw;
     uniform mat4 uVP;uniform sampler2D uG;uniform float uW,uPx;uniform vec4 uKeep[12];out vec4 k;
     vec3 fetch(int row){return texelFetch(uG,ivec2(int(gi&1023u),row),0).xyz*gw.x+texelFetch(uG,ivec2(int((gi>>10)&1023u),row),0).xyz*gw.y+texelFetch(uG,ivec2(int(gi>>20),row),0).xyz*gw.z;}
     uniform float uPuffUp,uBlush,uDyed;uniform vec2 uOwn;
     // no fur in the mouth; it gets shorter towards the lips, and hairs above never hang over the opening
     float lipFur(vec3 p,float len,out float near){near=0.;if(p.y>-.03)return 1.;vec2 q=vec2(p.x,p.z-uMk.y);if(abs(q.x)>.26||q.y>.12||q.y<-.20)return 1.;
      float d=mouthD(q);if(uMc.w>.1)d=min(d,outD(q));near=smoothstep(.05,.0,d);return clamp((d-.0035)*(q.y>lips(q.x).x?1.05:2.2)/max(len,.001),0.,1.);}
     // fur lies flat under a hat, a bow or a sticker
     vec2 kept(vec3 p){float f=1.,o=1.;for(int i=0;i<12;i++){vec4 q=uKeep[i];if(q.w>0.){float d=distance(p,q.xyz)/q.w;f=min(f,mix(.20,1.,smoothstep(.82,1.18,d)));o=min(o,mix(q.w<.075?.80:.50,1.,smoothstep(.75,1.55,d)));}else if(q.w<0.){float z=p.z-q.z+.055*max(-p.y,0.);f=min(f,mix(.25,1.,smoothstep(.75,1.25,abs(z)/-q.w)));o=min(o,mix(.45,1.,smoothstep(.6,z<0.?3.2:1.6,abs(z)/-q.w)));}}return vec2(f,o);}
     void main(){float side=b.w>.5?1.:b.w<-.5?-1.:0.;float u=float(gl_VertexID>>1)/5.,sd=(gl_VertexID&1)==0?1.:-1.,rnd=a4.w;vec3 a=a4.xyz*1.2;
      vec3 r=warpS(a,side),N=normalize(wdirS(b.xyz,a,side)),V=normalize(uEye-r);if(dot(N,V)<-.42){gl_Position=vec4(0.,0.,-9.,1.);return;}
      vec2 kp=kept(a);float len=gw.w*.2*kp.x,bw=0.;if(side==0.)len*=lipFur(a,len,bw);
      vec3 g1=e1.xyz,g2=e2.xyz;g1=mix(g1,b.xyz*.5+g1*.35,uPuffUp);g2=mix(g2,b.xyz*.95+g2*.35,uPuffUp);len*=1.+.12*abs(uPuffUp);
      vec3 A=wdirS(g1*len,a,side),B=wdirS(g2*len,a,side);float la=length(A)+1e-6,lb=length(B-A)+1e-6,L=la+lb;
      // the spring offsets are stored for a unit of length
      vec3 d1=fetch(0),d2=fetch(1);vec3 a1=normalize(A+d1*la)*la,b1=a1+normalize(B-A+(d2*2.-d1)*lb)*lb;
      float up1=dot(a1,N),up2=dot(b1,N);a1+=N*max(0.,.16*la-up1);b1+=N*max(0.,.14*L-up2);
      vec3 p=a1*(4.*u*(1.-u))+b1*(u*(2.*u-1.)),T=normalize(a1*(4.-8.*u)+b1*(4.*u-1.)+1e-6),w=r+p;w.z=max(w.z,.002+.004*rnd);
      vec3 S=normalize(cross(T,V)+1e-6);float wd=uW*mix(.75,1.2,fract(rnd*7.3))*(1.-.80*pow(u,1.6)),mn=uPx*.62;w+=S*sd*max(wd,mn);
      // ---- light
      vec3 fur=coat(a.z);{vec2 q=vec2(abs(a.x)/uFace.x-.185,(a.z-uMk.y)/uFace.y+.618-.635)/vec2(.062,.046);fur=mix(fur,vec3(1.,.25,.30),uBlush*.62*exp(-dot(q,q))*step(a.y,-.02));}vec3 own=c.rgb*c.rgb;own=mix(own,vec3(min(1.1,dot(own,vec3(.3,.5,.2))/uOwn.y)),uDyed*uOwn.x);vec3 col=own*fur;float ao=c.a*kp.y;
      vec3 alb=mix(mix(uRoot*mix(vec3(1.),fur,.6),col*col*.35+col*.42,uOwn.x)*mix(.75,1.,ao),col,smoothstep(0.,.5,u));alb=mix(alb,min(vec3(1.),col*1.13+.03),smoothstep(.5,1.,u));
      float nl=dot(N,KEY),sh=shadow(r+N*L*.35*u,N,rnd,.05),tl=dot(T,KEY),sin1=sqrt(max(0.,1.-tl*tl));
      float dens=exp(-14.*L*(1.-u)/max(.3,nl+.15));                       // hairs above shade the ones below
      float wrap=clamp((nl+.20)/1.20,0.,1.);vec3 key=cKEY*.56*mix(wrap*wrap,sin1*wrap,.35)*mix(.14+.34*uOwn.x,1.,sh*mix(.45,1.,kp.y))*mix(.55,1.,dens);
      vec3 amb=sky(normalize(N+T*.25))*1.28*mix(.52,1.,pow(u,.7))*mix(ao*ao,ao,.6);
      vec3 lit=alb*(key+amb)+alb*alb*(key+amb)*.18;                              // light bouncing between white hairs
      vec3 H1=normalize(V+KEY),j=N*(fract(rnd*13.7)-.5)*.22;float t1=dot(normalize(T-N*.08+j),H1),t2=dot(normalize(T+N*.12+j),H1);
      float R1=pow(max(0.,1.-t1*t1),45.),R2=pow(max(0.,1.-t2*t2),9.);
      lit+=cKEY*sh*smoothstep(-.1,.5,nl)*smoothstep(.1,.7,u)*(R1*.09+R2*.06*alb)*mix(.4,1.,dens);
      float thin=u*u,fres=pow(1.-clamp(dot(N,V),0.,1.),2.2);
      float sl=sqrt(max(0.,1.-pow(dot(T,RIML),2.))),sr=sqrt(max(0.,1.-pow(dot(T,RIMR),2.)));
      lit+=ao*(cL*smoothstep(-.1,.6,dot(N,RIML))*sl+cR*smoothstep(-.1,.6,dot(N,RIMR))*sr)*(.10+.95*fres)*mix(.35,1.,u)*alb;
      lit+=alb*cL*pow(clamp(dot(-V,RIML),0.,1.),5.)*thin*fres*.9;                 // light coming through the tips
      k=vec4(agx(lit),min(1.,wd/mn)*(1.-.45*u*u*u));gl_Position=uVP*vec4(w,1.);}`, `in vec4 k;out vec4 o;void main(){o=k;}`),
    bg: prog(`out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(q,1.,1.);}`, LIGHT + `in vec2 q;out vec4 o;uniform mat4 uIV;uniform vec4 uFeet[2],uPos;uniform vec3 uWall[2],uFloor,uFx;uniform float uT;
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
     void main(){vec4 f=uIV*vec4(q,1.,1.);vec3 D=normalize(f.xyz/f.w-uEye);vec2 P=vec2(atan(D.x,D.y),D.z)/.138;float t=-uEye.z/min(D.z,-1e-4);vec3 p=uEye+D*t;vec3 wall=mix(uWall[1],uWall[0],smoothstep(-1.05,.65,P.y+P.x*.12));
      wall=mix(scene(uFx.x,P,wall),scene(uFx.y,P,wall),uFx.z);
      float fl=D.z<0.?smoothstep(1.5,.55,p.y):0.;float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);
      float s=0.;vec3 m=(uSM*vec4(p,1.)).xyz*.5+.5;for(int i=0;i<20;i++){float r=sqrt((float(i)+.5)/20.)*(.012+.05*smoothstep(0.,.9,length(p.xy-uPos.xy))),k=j*6.28+float(i)*2.4;s+=texture(uShadow,vec3(m.xy+vec2(cos(k),sin(k))*r,m.z-.001));}s/=20.;
      float key=.30*exp(-dot(p.xy-vec2(.1,-.1),p.xy-vec2(.1,-.1))*.55);
      float occ=1.;for(int i=0;i<2;i++){vec2 e=p.xy-uFeet[i].xy;float h=max(uFeet[i].z,0.),g=.095+.5*h;occ*=1.-.86/(1.+pow(h/.07,2.))*exp(-dot(e,e)/(g*g));}vec2 e=p.xy-uPos.xy;occ*=1.-.38/(1.+pow(max(uPos.z,0.)/.15,2.))*exp(-dot(e,e)/.09);
      vec3 fc=uFloor*(cKEY*key*s+uSkyB*1.25*occ)*mix(.75,1.,occ);
      vec3 c=mix(wall,fc,fl);c=mix(air(uFx.x,P,c),air(uFx.y,P,c),uFx.z);
      o=vec4(agx(c)+(j-.5)/200.,1.);}`),
  };
  // shadow map
  const SZ = 1024, stex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, stex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SZ, SZ);
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, stex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  // guides
  const NG = 640, gtex = gl.createTexture(), gdata = new Float32Array(NG * 8);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gtex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, NG, 2); for (const a of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, a, gl.NEAREST);
  const g = { x: new Float32Array(NG * 3), px: new Float32Array(NG * 3), pv: new Float32Array(NG * 3), d1: new Float32Array(NG * 3), v1: new Float32Array(NG * 3), d2: new Float32Array(NG * 3), v2: new Float32Array(NG * 3), comb: new Float32Array(NG * 3), slow: new Float32Array(NG * 3), init: false }; let G = null, rig = null;

  // ---- body: one damped spring per moving thing
  const spring = (hz, z, n = 1) => ({ w: hz * 2 * Math.PI, z, x: new Float32Array(n), v: new Float32Array(n), t: new Float32Array(n) });
  const S = { x: spring(2.1, .62), lean: spring(2.6, .34, 2), sq: spring(3.2, .30), yaw: spring(1.7, .75), spin: spring(1.5, .62), head: spring(3, .7, 3), belly: spring(3.5, .20, 3), earL: spring(4.6, .20, 3), earR: spring(4.9, .20, 3), armL: spring(2.6, .30, 2), armR: spring(2.6, .30, 2), jolt: spring(2.8, .30), cloth: spring(1.7, .28, 3), press: spring(3.4, .17), ear: spring(2.6, .42), nod: spring(3, .4, 3) };
  const step = (s, h) => { for (let i = 0; i < s.x.length; i++) { s.v[i] = (s.v[i] + h * s.w * s.w * (s.t[i] - s.x[i])) / (1 + 2 * h * s.z * s.w + h * h * s.w * s.w); s.x[i] += h * s.v[i]; } };
  const B = { z: 0, vz: 0, air: false, crouch: 0, t: 0, wind: 0, windT: 0, shake: 9, drag: null, stroke: null, gaze: [0, 0], look: [0, 0], nextLook: 1.6, blink: 9, nextBlink: 2.4, pointer: [0, 0], pointerT: -9, petting: 0, voice: null, press: { p: [0, -.3, .3], n: [0, 1, 0] } };
  const headA = [0, 0, 0];
  const armM = [new Float32Array(9), new Float32Array(9)], foreM = [new Float32Array(9), new Float32Array(9)];
  const m3 = (a, b) => { const o = new Float32Array(9); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) o[c * 3 + r] += a[k * 3 + r] * b[c * 3 + k]; return o; };
  const rx3 = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, s, 0, -s, c]; }, ry3 = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 1, 0, s, 0, c]; }, rz3 = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1]; };
  function arms() { [[-1, pose.armL, S.armL.x], [1, pose.armR, S.armR.x]].forEach(([side, a, j], i) => { armM[i] = m3(ry3(-side * (a.out + j[0])), m3(rx3(-(a.fwd + j[1])), rz3(side * (a.twist || 0)))); foreM[i] = new Float32Array(rx3(-a.bend)); }); }
  function warp(px, py, pz, o, k, side = 0) {
    let h, x, y, z;
    if (side) {
      const i = side > 0 ? 1 : 0, c = rig.sh, ax = side * rig.ax[0], A = armM[i], F = foreM[i]; let qx = px - side * c[0], qy = py - c[1], qz = pz - c[2]; const e = rig.elb, kk = ss(e - .06, e + .06, qx * ax + qy * rig.ax[1] + qz * rig.ax[2]);
      const rx = qx - ax * e, ry = qy - rig.ax[1] * e, rz = qz - rig.ax[2] * e; qx = mix(qx, ax * e + F[0] * rx + F[3] * ry + F[6] * rz, kk); qy = mix(qy, rig.ax[1] * e + F[1] * rx + F[4] * ry + F[7] * rz, kk); qz = mix(qz, rig.ax[2] * e + F[2] * rx + F[5] * ry + F[8] * rz, kk);
      x = side * c[0] + A[0] * qx + A[3] * qy + A[6] * qz; y = c[1] + A[1] * qx + A[4] * qy + A[7] * qz; z = c[2] + A[2] * qx + A[5] * qy + A[8] * qz; h = 0;
    } else {
      h = ss(rig.neck[0], rig.neck[1], pz); const by = py + .17, bz = pz - .25, be = Math.exp(-(px * px + by * by + bz * bz) / .026), E = px > 0 ? S.earR.x : S.earL.x, ew = ss(rig.earz[0], rig.earz[1], pz) * ss(rig.earx[0], rig.earx[1], Math.abs(px));
      x = px + S.belly.x[0] * be + E[0] * ew; y = py + S.belly.x[1] * be + E[1] * ew; z = pz + S.belly.x[2] * be + (E[2] + S.ear.x[0]) * ew;
      { const P = B.press, w = S.press.x[0]; if (Math.abs(w) > 1e-4) { const a = x - P.p[0], b = y - P.p[1], c = z - P.p[2], k = w * Math.exp(-(a * a + b * b + c * c) / .014); x += P.n[0] * k; y += P.n[1] * k; z += P.n[2] * k; } }
    }
    let a = headA[1] * h, c = Math.cos(a), s = Math.sin(a), Y = y - .02, Z = z - rig.neck[2]; let y1 = c * Y - s * Z, z1 = s * Y + c * Z; a = headA[2] * h; c = Math.cos(a); s = Math.sin(a); let x1 = c * x + s * z1; z1 = -s * x + c * z1; a = headA[0] * h; c = Math.cos(a); s = Math.sin(a); x = c * x1 - s * y1; y = s * x1 + c * y1 + .02; z = z1 + rig.neck[2];
    const q = 1 + S.sq.x[0], kk = 1 / Math.sqrt(q); x *= kk; y *= kk; z *= q; a = (S.yaw.x[0] + pose.twist) * (.35 + .65 * z); c = Math.cos(a); s = Math.sin(a); x1 = c * x - s * y; y = s * x + c * y; x = x1; c = Math.cos(S.spin.x[0]); s = Math.sin(S.spin.x[0]); x1 = c * x - s * y; y = s * x + c * y; x = x1 + S.lean.x[0] * z * z; y += S.lean.x[1] * z * z;
    o[k] = x + S.x.x[0]; o[k + 1] = y; o[k + 2] = z + B.z;
  }
  const HZ = 1 / 120; let acc = 0;
  const arm0 = () => ({ out: 0, fwd: 0, bend: 0, twist: 0 });
  // everything an actor may set; missing channels keep these values
  const REST = { browL: 0, browR: 0, browTilt: 0, lidUL: .58, lidUR: .58, lidLow: 0, lidTilt: 0, cheek: 0, gazeX: 0, gazeY: 0, pupil: 1, mouth: POSES.grump, headYaw: 0, headPitch: 0, headRoll: 0, ear: 0, lean: 0, leanSide: 0, twist: 0, squash: 0, hopV: null, armL: arm0(), armR: arm0(), puff: 0, blush: 0 };
  let pose = { ...REST }, actor = null; const LAB = {};
  function sim(h) {
    B.t += h;
    const talk = B.voice; if (actor) pose = { ...REST, ...actor.step(h, { level: talk ? talk.level : 0, speechTime: talk ? talk.time() : null, look: B.stroke || B.t - B.pointerT < 2.5 ? [clamp(B.pointer[0] - S.spin.x[0], -.9, .9), B.pointer[1]] : null, petting: B.petting, reduced: LAB.reduced }) };
    if (LAB.pose) pose = { ...pose, ...LAB.pose };
    B.petting += ((B.stroke && B.stroke.f > .05 ? 1 : 0) - B.petting) * (1 - Math.exp(-h * (B.stroke ? 5 : 1.2)));
    if (B.petting > .6 && !B.petted) { B.petted = true; api.onPet(); } else if (B.petting < .1) B.petted = false;
    if (pose.hopV != null && !B.air) { B.vz = pose.hopV; B.air = true; B.own = true; }
    if (pose.shake) B.shake = 0;
    if (B.crouch > 0) { B.crouch -= h; S.jolt.t[0] = -.14; if (B.crouch <= 0) { B.vz = 2.5; B.air = true; B.own = false; S.jolt.t[0] = 0; S.jolt.v[0] = 1.7; } }
    const vz0 = B.vz; if (B.air) { B.vz -= GRAVITY * h; B.z += B.vz * h; if (B.z <= 0) { if (!B.own) S.jolt.v[0] += B.vz * 1.15; S.belly.v[2] += B.vz * .9; B.z = 0; B.vz = 0; B.air = false; } }
    step(S.jolt, h); S.sq.x[0] = clamp(pose.squash + S.jolt.x[0], -.26, .2);
    const v0 = S.x.v[0]; S.x.t[0] = 0; step(S.x, h); const ax = (S.x.v[0] - v0) / h, l0 = S.lean.v[0]; for (const [i, v] of [[0, pose.leanSide], [1, -pose.lean]]) { S.lean.v[i] = clamp((v - S.lean.x[i]) / h, -6, 6); S.lean.x[i] = v; }
    B.shake += h; const sh = B.shake < .95 ? Math.sin(Math.PI * B.shake / .95) : 0, tw = sh * Math.sin(B.shake * 2 * Math.PI * 5.2); step(S.yaw, h); step(S.spin, h); if (sh) S.yaw.v[0] += tw * 620 * h;
    const hy0 = headA[0], hp0 = headA[1], hr0 = headA[2]; headA[0] = clamp(pose.headYaw + tw * .28, -.9, .9); headA[1] = clamp(pose.headPitch, -.5, .5); headA[2] = clamp(pose.headRoll, -.5, .5);
    B.gaze[0] = pose.gazeX; B.gaze[1] = pose.gazeY;
    // soft parts are dragged by whatever carries them
    const az = B.air ? -GRAVITY : (B.vz - vz0) / h, hv = clamp((headA[0] - hy0) / h, -12, 12), hr = clamp((headA[2] - hr0) / h, -12, 12), hp = clamp((headA[1] - hp0) / h, -12, 12);
    const push = (q, k, ex = 0, ey = 0, lim = .06) => { q.v[0] -= (clamp(ax, -40, 40) * k + ex) * h; q.v[1] -= ey * h; q.v[2] -= clamp(az, -30, 30) * k * h; step(q, h); for (let i = 0; i < 3; i++) q.x[i] = clamp(q.x[i], -lim, lim); };
    const jl = rig.jelly, fl = rig.flop; S.ear.t[0] = pose.ear * .075; step(S.ear, h); step(S.press, h);
    push(S.belly, .30 * jl, (S.yaw.v[0] * .6 + S.lean.v[0] * 3 + S.spin.v[0] * .5) * jl, 0, .06 + .02 * (jl - 1)); push(S.earL, .8 * fl, (hv * 2.5 + hr * 6 + S.lean.v[0] * 12 + tw * 40) * fl, hp * 5 * fl, .04 + .025 * fl); push(S.earR, .8 * fl, (hv * 2.5 + hr * 6 + S.lean.v[0] * 12 + tw * 36) * fl, hp * 5 * fl, .04 + .025 * fl); if (rig.earx[0] < 0) S.earL.x.set(S.earR.x);
    for (const [q, side] of [[S.armL, -1], [S.armR, 1]]) { q.v[0] += (-clamp(az, -30, 30) * 1.3 * h) * .5 + side * (-S.lean.v[0] * 5 + tw * 55 - S.spin.v[0] * 1.5) * h + Math.abs(S.spin.v[0]) * 2 * h; q.v[1] += (S.lean.v[1] * 8 + S.yaw.v[0] * side * 3) * h; step(q, h); q.x[0] = clamp(q.x[0], -.12, .7); q.x[1] = clamp(q.x[1], -.4, .4); }
    { const q = S.cloth, w = B.wind; q.v[0] -= (clamp(ax, -40, 40) * .6 + S.lean.v[0] * 6 + tw * 30) * h; q.t[0] = -S.spin.v[0] * .025 + w * .05 * (.6 + .4 * Math.sin(B.t * 4)); q.t[1] = .012 + Math.abs(S.spin.v[0]) * .02 + w * .05 * (1 + .5 * Math.sin(B.t * 5.3)); q.v[1] += Math.abs(tw) * 4 * h; q.v[2] -= clamp(az, -30, 30) * .55 * h; step(q, h); q.x[0] = clamp(q.x[0], -.2, .2); q.x[1] = clamp(q.x[1], -.03, .24); q.x[2] = clamp(q.x[2], -.04, .16); }
    arms();
    B.wind += ((B.windT > 0 ? 1 : .10) - B.wind) * (1 - Math.exp(-h * 2.5)); B.windT -= h;
    // ---- fur: two linked nodes per guide, implicit so it never explodes
    const x = g.x, W = B.wind;
    for (let i = 0; i < NG; i++) {
      const k = i * 3, q = i * 8; warp(G[q], G[q + 1], G[q + 2], x, k, G[q + 7]); const len = Math.max(.02, G[q + 6]);
      if (!g.init) { for (let a = 0; a < 3; a++) { g.px[k + a] = x[k + a]; g.pv[k + a] = 0; } }
      const w1 = 2 * Math.PI * clamp(4.6 * Math.sqrt(.04 / len), 3, 7), w2 = w1 * .62, z1 = .30, z2 = .26;
      const gust = W * (.55 + .45 * Math.sin(B.t * 5.2 - x[k] * 9 + x[k + 2] * 5) + .25 * Math.sin(B.t * 11.3 + x[k + 2] * 17));
      for (let a = 0; a < 3; a++) {
        const v = (x[k + a] - g.px[k + a]) / h, ac = clamp((v - g.pv[k + a]) / h, -60, 60); g.px[k + a] = x[k + a]; g.pv[k + a] = v;
        const wind = a === 0 ? gust * 300 : a === 2 ? gust * 70 * Math.sin(B.t * 3 + x[k] * 8) : gust * 20, f = -ac * 6.5 - v * 26 + wind, tg = g.comb[k + a] + g.slow[k + a];
        g.v1[k + a] = (g.v1[k + a] + h * (f * .55 + w1 * w1 * (tg - g.d1[k + a]))) / (1 + 2 * h * z1 * w1 + h * h * w1 * w1); g.d1[k + a] = clamp(g.d1[k + a] + h * g.v1[k + a], -1.1, 1.1);
        g.v2[k + a] = (g.v2[k + a] + h * (f * .8 + w2 * w2 * (g.d1[k + a] * 1.25 - g.d2[k + a]))) / (1 + 2 * h * z2 * w2 + h * h * w2 * w2); g.d2[k + a] = clamp(g.d2[k + a] + h * g.v2[k + a], -1.5, 1.5);
        g.comb[k + a] *= 1 - h / .45; g.slow[k + a] *= 1 - h / 4;
      }
      if (B.stroke) { const s = B.stroke, dx = x[k] - s.p[0], dy = x[k + 1] - s.p[1], dz = x[k + 2] - s.p[2], wgt = Math.exp(-(dx * dx + dy * dy + dz * dz) / .0075); if (wgt > .01) { const r = 1 - Math.exp(-20 * wgt * s.f * h); for (let a = 0; a < 3; a++) { const t = s.d[a] * 1.15 - G[q + 3 + a] * .55; g.comb[k + a] += (t * .75 - g.comb[k + a]) * r; g.slow[k + a] += (t * .4 - g.slow[k + a]) * r * .5; } } }
    }
    if (B.stroke) B.stroke.f *= 1 - h * 6;
    g.init = true;
  }
  const eyeP = [0, -4.6, .62], cam = { yaw: 0 }; let pixel = .001, VP, IV, width = 1, height = 1, SM;
  { const c = [0, 0, .5], l = [.585, -.516, .626], v = lookAt([c[0] + l[0] * 3, c[1] + l[1] * 3, c[2] + l[2] * 3], c), r = .92; SM = mul(new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / 5, 0, 0, 0, -1.2, 1]), v); }
  const inv = (m) => { const M = Array.from({ length: 4 }, (_, r) => Array.from({ length: 8 }, (_, c) => c < 4 ? m[c * 4 + r] : +(c - 4 === r))); for (let i = 0; i < 4; i++) { let p = i; for (let r = i; r < 4; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; const d = M[i][i]; M[i] = M[i].map((v) => v / d); for (let r = 0; r < 4; r++) if (r !== i) { const f = M[r][i]; M[r] = M[r].map((v, c) => v - f * M[i][c]); } } const o = new Float32Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = M[r][c + 4]; return o; };
  function camera() {
    const dpr = Math.min(devicePixelRatio || 1, 2) * quality.scale; width = Math.round(canvas.clientWidth * dpr); height = Math.round(canvas.clientHeight * dpr); if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    // [высота, ширина, центр] кадра: в полный рост и крупно; снизу и сверху кадр может быть занят кнопками, высокая шляпа отодвигает камеру
    const [far, near] = rig.frame, frame = far.map((v, i) => mix(v, near[i], now.close));
    const [over, under] = now.inset, free = Math.max(.2, 1 - (over + under) / Math.max(1, canvas.clientHeight)), a = width / height, room = Math.max(0, now.top + .07 - frame[2] - frame[0] / 2), aim = frame[2] + room / 2, H2 = Math.max((frame[0] + room) / free, frame[1] / a) / 2 / 4.6 * (quality.zoom || 1),
      n = 1, f = 14, e = [Math.sin(cam.yaw) * 4.6, -Math.cos(cam.yaw) * 4.6, .72]; eyeP.splice(0, 3, ...e);
    pixel = 2 * 4.6 * H2 / height;
    const pr = new Float32Array([1 / (H2 * a), 0, 0, 0, 0, 1 / H2, 0, 0, 0, (over - under) / Math.max(1, canvas.clientHeight), -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]); VP = mul(pr, lookAt(e, [0, 0, quality.aim || aim])); IV = inv(VP);
  }
  const quality = { share: 1, scale: 1 }, glow = [0, 0, 0]; // glow — добавка к главному свету, её даёт лампочка
  const lin = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
  const now = { coat: [[1, 1, 1], [1, 1, 1]], root: [.42, .53, .61], dyed: 0, top: 0, close: 0, inset: [0, 0], scene: structuredClone(SCENES[0]), fx: [0, 0, 1] }, want = { close: 0, inset: [0, 0], coat: now.coat, root: now.root, scene: SCENES[0] }, look = { coat: 'original', scene: 'studio', head: null, neck: null, face: null, stickers: [] };
  const LIT = ['key', 'skyA', 'skyB', 'bounce', 'rimL', 'rimR', 'floor']; let worn = [], keeps = new Float32Array(48);
  let dressing = 0;
  async function dress() {
    if (!hero) return; const mine = ++dressing, h = hero.head.look, got = await Promise.all([look.head, look.neck, look.face].filter(Boolean).map((id) => fetchItem(h, id))); if (mine !== dressing) return;
    worn = got; const list = got.flatMap((i) => i.keep); look.stickers.forEach((s, i) => s && list.push(hero.head.keep['sticker' + i])); keeps.fill(0); list.slice(0, 12).forEach((k, i) => keeps.set(k, i * 4));
  }
  function blend(dt) {
    { const q = 1 - Math.exp(-dt * 3.6); now.close += (want.close - now.close) * q; now.inset = now.inset.map((v, i) => v + (want.inset[i] - v) * q); }
    const q = 1 - Math.exp(-dt * 7), m3 = (a, b) => a.map((v, i) => v + (b[i] - v) * q); now.coat = now.coat.map((c, i) => m3(c, want.coat[i])); now.root = m3(now.root, want.root); now.top += (Math.max(0, ...worn.map((w) => (w.top || 0) + (B.voice ? .14 : 0))) - now.top) * q; now.dyed += ((look.coat === 'original' ? 0 : 1) - now.dyed) * q;
    for (const k of LIT) now.scene[k] = m3(now.scene[k], want.scene[k]); now.scene.wall = now.scene.wall.map((c, i) => m3(c, want.scene.wall[i]));
    if (now.fx[1] !== want.scene.fx) { now.fx = [now.fx[2] > .5 ? now.fx[1] : now.fx[0], want.scene.fx, 0]; } now.fx[2] += (1 - now.fx[2]) * q;
  }
  function common(p) { const u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uSM, false, SM); gl.uniform3fv(u.uEye, eyeP); gl.uniform1i(u.uShadow, 1); gl.uniform1i(u.uG, 0); gl.uniform1i(u.uAtlas, 2); { const c = now.scene; gl.uniform3fv(u.cKEY, c.key.map((v, i) => v + glow[i])); gl.uniform3fv(u.cL, c.rimL); gl.uniform3fv(u.cR, c.rimR); gl.uniform3fv(u.uSkyA, c.skyA); gl.uniform3fv(u.uSkyB, c.skyB); gl.uniform3fv(u.uBounce, c.bounce); gl.uniform3fv(u.uCoatA, now.coat[0]); gl.uniform3fv(u.uCoatB, now.coat[1]); gl.uniform3fv(u.uRoot, now.root); gl.uniform3fv(u.uNeck, rig.neck); gl.uniform4f(u.uEarR4, ...rig.earz, ...rig.earx); gl.uniform1f(u.uSpin, S.spin.x[0]); }
    { const m = pose.mouth, K = rig.K, c = (i, a, b) => clamp(m[i], a, b); gl.uniform4f(u.uMa, Math.max(.12, m[0]) * K, m[1] * K, c(2, 0, 1) * K * .84, c(3, 0, 1.15) * K); gl.uniform4f(u.uMb, Math.max(1.2, m[4]), Math.max(1.2, m[5]), m[9] * K, m[10] * K); gl.uniform4f(u.uMc, c(6, 0, 1) * rig.teeth[0], c(7, 0, 1) * rig.teeth[1], c(8, 0, 1.3), c(12, 0, 1.2)); gl.uniform3f(u.uMk, K, rig.mouth, clamp(m[11], 0, 1)); gl.uniform3fv(u.uTooth, rig.tooth);
      gl.uniform4f(u.uBrow, clamp(pose.browL, -1, 1.2), clamp(pose.browR, -1, 1.2), clamp(pose.browTilt, -1, 1), 0); gl.uniform2f(u.uCheek, pose.cheek, pose.cheek); gl.uniform1f(u.uPupil, pose.pupil); gl.uniform2fv(u.uFace, rig.face); gl.uniform2f(u.uOwn, rig.own ? 1 : 0, rig.lum); gl.uniform3fv(u.uIrA, rig.iris[0]); gl.uniform3fv(u.uIrB, rig.iris[1]); gl.uniform1f(u.uIrR, rig.irisR); gl.uniform1f(u.uTwo, rig.two);  gl.uniform4fv(u.uPress, [...B.press.p, S.press.x[0]]); gl.uniform3fv(u.uPressN, B.press.n); gl.uniform1f(u.uDyed, now.dyed); gl.uniform1f(u.uPuffUp, clamp(pose.puff, -.3, 1) * .55); gl.uniform1f(u.uBlush, pose.blush); gl.uniform3fv(u.uEyeV, eyeP);
      gl.uniform3fv(u.uSh, rig.sh); gl.uniform3fv(u.uAx, rig.ax); gl.uniform1f(u.uElb, rig.elb); gl.uniform1f(u.uSide, 0); gl.uniformMatrix3fv(u['uArmM[0]'], false, [...armM[0], ...armM[1]]); gl.uniformMatrix3fv(u['uForeM[0]'], false, [...foreM[0], ...foreM[1]]); } gl.uniform1f(u.uExp, p === P.bg ? 1.12 : rig.exp); gl.uniform4f(u.uPos, S.x.x[0], 0, B.z, S.sq.x[0]); gl.uniform4f(u.uHead, ...headA, 0); gl.uniform3f(u.uLean, S.lean.x[0], S.lean.x[1], S.yaw.x[0] + pose.twist); gl.uniform3fv(u.uBelly, S.belly.x); gl.uniform3f(u.uEarL, S.earL.x[0] + S.ear.x[0] * .35, S.earL.x[1], S.earL.x[2] + S.ear.x[0]); gl.uniform3f(u.uEarR, S.earR.x[0] - S.ear.x[0] * .35, S.earR.x[1], S.earR.x[2] + S.ear.x[0]); return u; }
  const I4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const bow = (x, k) => Math.max(1 - Math.abs(x) ** k, 0) ** (1 / k), lipLow = (X) => { const m = pose.mouth, K = rig.K, x = clamp((X - m[10] * K) / (Math.max(.12, m[0]) * K), -1, 1); return (m[1] * (x * x - .4) + m[9] * x - clamp(m[3], 0, 1.15) * bow(x, Math.max(1.2, m[5]))) * K; };
  const muzzleY = (x, z) => { const q = rig.muzzle, a = clamp((x + q.x) / (2 * q.x)) * q.nx, b = clamp((z - q.z0) / (q.z1 - q.z0)) * q.nz, i = Math.min(q.nx - 1, a | 0), j = Math.min(q.nz - 1, b | 0), f = a - i, k = b - j, w = q.nx + 1; return mix(mix(q.y[j * w + i], q.y[j * w + i + 1], f), mix(q.y[(j + 1) * w + i], q.y[(j + 1) * w + i + 1], f), k); };
  function meshes(p, u, shadowPass) {
    gl.uniform3f(u.uCloth, 0, 0, -10);
    let lid = 0, tusk = 0;
    const tint = (k) => now.coat[0].map((v, i) => mix(1, mix(v, now.coat[1][i], .3), k)), KIND = { eye: 2, glint: 3, tusk: 1, nail: 1, nose: 1, horn: .3, clawL: 1, clawR: 1, sticker: 5, mouth: 6, lid: .25 }, SKIN = { body: 1, armL: 1, armR: 1 }; let st = 0;
    gl.uniform4f(u.uRigid, 0, 0, 0, 0);
    for (const m of hero.parts) {
      const kind = m.kind; let M = I4;
      if (kind === 'sticker') { const id = look.stickers[st++]; if (!id || shadowPass) continue; gl.uniform2f(u.uStick, ids.indexOf(id), ids.length); }
      if (kind === 'lid') { const i = lid++, up = i % 2 === 0, left = i < 2, c = up ? clamp(left ? pose.lidUL : pose.lidUR, -.1, 1) : clamp(pose.lidLow, 0, 1), shut = clamp(((left ? pose.lidUL : pose.lidUR) - .8) / .2); M = mul(new Float32Array(m.m), rotX(up ? (c < .58 ? -(.58 - c) / .58 * 1.05 : (c - .58) / .42 * .53) : Math.max(c * 1.05, shut * .62)));
        if (pose.lidTilt) { const t = [m.m[12], m.m[13], m.m[14]], a = pose.lidTilt * .34 * (left ? -1 : 1), R = new Float32Array([Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1]); M[12] = M[13] = M[14] = 0; M = mul(R, M); M[12] = t[0]; M[13] = t[1]; M[14] = t[2]; } }
      if (kind === 'eye') { const s = hero.head.eye.r, t = [m.m[12], m.m[13], m.m[14]]; M = mul(rotZ(clamp(B.gaze[0], -1, 1) * .56 - Math.sign(t[0]) * .08), rotX(-clamp(B.gaze[1], -1, 1) * .36)); for (let i = 0; i < 12; i++) M[i] *= s; M[12] = t[0]; M[13] = t[1]; M[14] = t[2]; }
      if (shadowPass && !SKIN[kind]) continue;
      const side = /L$/.test(kind) ? -1 : /R$/.test(kind) ? 1 : 0; gl.uniform1f(u.uSide, side); gl.uniform4f(u.uRigid, 0, 0, 0, 0);
      if (kind === 'tusk') { const t = rig.tusks[tusk++], w = pose.mouth[0] * rig.K, x = Math.sign(t[0]) * clamp(w * .72, .03, Math.abs(t[0])) + pose.mouth[10] * rig.K, l = lipLow(x); const y = muzzleY(x, l), y0 = muzzleY(t[0], t[2] - rig.mouth); M = new Float32Array(I4); M[12] = x - t[0]; M[13] = y - y0; M[14] = rig.mouth + l - t[2]; gl.uniform4f(u.uRigid, x, y, rig.mouth + l, 1); }
      gl.uniform3fv(u.uTint, kind === 'toe' ? tint(.6) : [1, 1, 1]);
      gl.uniformMatrix4fv(u.uM, false, M); gl.uniform1f(u.uPuff, shadowPass && SKIN[kind] ? .010 : 0); gl.uniform1f(u.uKind, SKIN[kind] ? -1 : KIND[kind] || 0); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.ni, m.type, 0);
    }
    wear(u, false);
  }
  function wear(u, lens) {
    gl.uniform3f(u.uTint, 1, 1, 1); gl.uniformMatrix4fv(u.uM, false, I4); gl.uniform1f(u.uPuff, 0); gl.uniform1f(u.uSide, 0); gl.uniform1f(u.uKind, lens ? 7 : 4); gl.uniform1f(u.uT, B.t);
    for (const w of worn) for (const m of w.parts) {
      if (!!m.alpha !== lens) continue; gl.uniform1f(u.uAlpha, m.alpha || 0);
      if (w.attach === 'head') gl.uniform4f(u.uRigid, 0, .02, .80, 1); else gl.uniform4f(u.uRigid, 0, 0, 0, 0);
      if (w.attach === 'cloth') gl.uniform3fv(u.uCloth, S.cloth.x); else gl.uniform3f(u.uCloth, 0, 0, -10);
      gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.ni, m.type, 0);
    }
    gl.uniform3f(u.uCloth, 0, 0, -10);
  }
  function draw() {
    camera(); for (let i = 0; i < NG; i++) for (let a = 0; a < 3; a++) { gdata[i * 4 + a] = g.d1[i * 3 + a]; gdata[(NG + i) * 4 + a] = g.d2[i * 3 + a]; }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gtex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NG, 2, gl.RGBA, gl.FLOAT, gdata);
    gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SZ, SZ); gl.clear(gl.DEPTH_BUFFER_BIT); const vp = VP; VP = SM; let u = common(P.depth); meshes(P.depth, u, true); VP = vp;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, width, height); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); u = common(P.bg); gl.uniformMatrix4fv(u.uIV, false, IV); gl.uniform4fv(u['uFeet[0]'], [-1, 1].flatMap((k) => [k * .115 * Math.cos(S.spin.x[0]) + .05 * Math.sin(S.spin.x[0]) + S.x.x[0], k * .115 * Math.sin(S.spin.x[0]) - .05 * Math.cos(S.spin.x[0]), B.z, 0])); { const c = now.scene; gl.uniform3fv(u['uWall[0]'], c.wall.flat()); gl.uniform3fv(u.uFloor, c.floor); gl.uniform3fv(u.uFx, now.fx); gl.uniform1f(u.uT, B.t); } gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); u = common(P.mesh); meshes(P.mesh, u, false);
    u = common(P.hair); gl.uniform1f(u.uW, rig.wide / Math.sqrt(quality.share)); gl.uniform4fv(u['uKeep[0]'], keeps); gl.uniform1f(u.uPx, pixel); gl.bindVertexArray(hero.hair); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 12, Math.floor(hero.n * quality.share)); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if (worn.some((w) => w.parts.some((m) => m.alpha))) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); wear(common(P.mesh), true); gl.depthMask(true); gl.disable(gl.BLEND); }
  }
  // ---- touch: on the pet it combs the fur, beside it moves him
  const ndc = (ev) => { const r = canvas.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * 2 - 1, 1 - (ev.clientY - r.top) / r.height * 2]; };
  function pick(p) { let best = null, bd = .13; for (let i = 0; i < NG; i++) { const x = g.x[i * 3], y = g.x[i * 3 + 1], z = g.x[i * 3 + 2], w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15], X = (VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w, Y = (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w; { const c = Math.cos(S.spin.x[0]), q = Math.sin(S.spin.x[0]); if (q * G[i * 8 + 3] + c * G[i * 8 + 4] > .1) continue; } const d = Math.hypot((X - p[0]) * width / height, Y - p[1]); if (d < bd) { bd = d; best = [x, y, z]; best.i = i; } } return best; }
  // коротко ткнули: бок вдавился и пружинит, герой отвечает по-своему
  function press(h) { const q = h.i * 8; B.press.p = [G[q], G[q + 1], G[q + 2]]; B.press.n = [-G[q + 3], -G[q + 4], -G[q + 5]]; if (!G[q + 7]) S.press.t[0] = .055; }
  const zone = (h) => { const q = h.i * 8, z = G[q + 2]; return G[q + 7] ? 'hand' : z > rig.mouth + .22 || rig.earx[0] > 0 && Math.abs(G[q]) > rig.earx[1] - .1 ? 'top' : z > rig.mouth - .07 ? 'face' : 'belly'; };
  let last = null, tap = null; const watch = (p) => { B.pointer = [clamp(p[0] * 1.1, -.9, .9), clamp(p[1] * .6 - .15, -.5, .5)]; B.pointerT = B.t; };
  canvas.addEventListener('pointerdown', (ev) => { canvas.setPointerCapture(ev.pointerId); const p = ndc(ev), h = pick(p); last = p; watch(p); tap = null; if (h) { B.stroke = { p: h, d: [0, 0, 0], f: 0 }; press(h); tap = { h, p, t: performance.now() }; } else B.drag = { p, a: S.spin.t[0] }; });
  canvas.addEventListener('pointermove', (ev) => { const p = ndc(ev); watch(p); if (B.stroke && last) { const h = pick(p), dx = (p[0] - last[0]) * width / height, dy = p[1] - last[1], l = Math.hypot(dx, dy); if (h) B.stroke.p = h; if (tap && Math.hypot(p[0] - tap.p[0], p[1] - tap.p[1]) > .06) S.press.t[0] = .018; if (l > .001) { B.stroke.d = [dx / l, 0, dy / l]; B.stroke.f = Math.min(1.6, B.stroke.f + l * 14); } } if (B.drag) S.spin.t[0] = B.drag.a + (p[0] - B.drag.p[0]) * 2.6 * Math.max(1, width / height * .8); last = p; });
  const up = (ev) => { S.press.t[0] = 0; if (tap && ev?.type === 'pointerup' && performance.now() - tap.t < 350 && last && Math.hypot(last[0] - tap.p[0], last[1] - tap.p[1]) < .06) actor.poke(zone(tap.h)); tap = null; if (B.drag) { const full = Math.round(S.spin.t[0] / (2 * Math.PI)) * 2 * Math.PI; if (Math.abs(S.spin.t[0] - full) < .25) S.spin.t[0] = full; } B.stroke = B.drag = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); if (!dead) { dead = true; lost(Error('Графика остановилась')); } });
  let mood = null, dead = false;
  /** Макушка в пикселях холста: u — рост питомца, hat — насколько выше шляпа. */
  const crown = () => { if (!hero || !VP) return null; const top = hero.crown ??= Math.max(...Array.from({ length: NG }, (_, i) => Math.abs(G[i * 8]) < .08 ? G[i * 8 + 2] : 0)), o = [0, 0, 0]; warp(0, .02, top, o, 0); const w = VP[3] * o[0] + VP[7] * o[1] + VP[11] * o[2] + VP[15], u = canvas.clientWidth / width / pixel;
    return { x: ((VP[0] * o[0] + VP[4] * o[1] + VP[8] * o[2] + VP[12]) / w * .5 + .5) * canvas.clientWidth, y: (.5 - (VP[1] * o[0] + VP[5] * o[1] + VP[9] * o[2] + VP[13]) / w * .5) * canvas.clientHeight, u, hat: Math.max(0, now.top - top) * u }; };
  const api = { crown, glow, onPet() {}, jump() { if (!B.air && B.crouch <= 0) B.crouch = .16; }, shake() { B.shake = 0; }, wind() { B.windT = 3.2; }, turn(a) { S.spin.t[0] = a; }, look, now, LAB, get pose() { return pose; }, get actor() { return actor; }, setMood(id) { mood = id; actor?.setMood(id); }, press, zone, poke: (z) => actor.poke(z),
    /** Сказать: то, что даёт play() из audio.js. Губы готовятся заранее, поэтому time() начинается до нуля. */
    say({ cues, duration, level, time, mood: how }) { if (how) mood = how; B.voice = { get level() { return level(); }, time }; actor.say({ cues, duration, mood: how }); },
    hush() { B.voice = null; actor?.stopSay(); },
    /** Крупный план и место, занятое кнопками сверху и снизу, в пикселях. */
    setClose(on) { want.close = on ? 1 : 0; }, setInsets(top, bottom) { want.inset = [top, bottom]; },
    /** Сменить героя: 'A', 'B', 'C'. Файл грузится один раз. */
    async setHero(id) { api.wanted = id; const h = await fetchHero(id); if (api.wanted !== id) return; hero = h; rig = h.rig ??= riggedOf(h.head); actor = new Actor(id); if (mood) actor.setMood(mood); B.voice = null; G = h.G; g.init = false; for (const k of ['d1', 'd2', 'v1', 'v2', 'comb', 'slow']) g[k].fill(0); for (let i = 0; i < NG; i++) warp(G[i * 8], G[i * 8 + 1], G[i * 8 + 2], g.x, i * 3, G[i * 8 + 7]); await dress(); },
    /** coat: id из COATS или '#rrggbb'. */
    setCoat(id) { const own = /^#[0-9a-f]{6}$/i.test(id), c = own ? null : COATS.find((x) => x.id === id); if (!own && !c) throw RangeError('Нет цвета ' + id); look.coat = id; const a = lin(own ? id : c.c[0]), b = own ? a.map((v) => v * .62) : lin(c.c[1]); want.coat = [a, b]; const w = id === 'original'; want.root = w ? [.42, .53, .61] : b.map((v) => .025 + v * .72); },
    setScene(id) { const c = SCENES.find((x) => x.id === id); if (!c) throw RangeError('Нет фона ' + id); look.scene = id; want.scene = c; },
    /** Наряд: { head, neck, face, stickers } — id из каталога приложения. */
    wear(o) { Object.assign(look, o); return dress(); }, settle() { blend(9); now.fx[2] = 1; blend(9); now.fx[2] = 1; }, quality, B, S, g, sim(t) { for (let i = 0; i < Math.round(t / HZ); i++) sim(HZ); }, draw, gl, pick, setStroke(p, d, f) { B.stroke = p && { p, d, f }; }, onProgress() {}, /** Скачать героя заранее. */ prefetch: fetchHero, fps: 0 };
  let prev = 0, slow = 0;
  api.run = () => { const frame = (t) => { if (dead) return; if (!canvas.clientWidth) { prev = t; return requestAnimationFrame(frame); } const dt = Math.min(.05, (t - prev) / 1000); prev = t; acc += dt; let n = 0; while (acc >= HZ && n++ < 6) { sim(HZ); acc -= HZ; } if (n >= 6) acc = 0; blend(dt); draw(); api.fps = mix(api.fps, 1 / Math.max(dt, .001), .05); if (dt > .024) slow++; else slow = Math.max(0, slow - .5); if (slow > 40 && quality.share > .3) { quality.share *= .78; slow = 0; } requestAnimationFrame(frame); }; requestAnimationFrame((t) => { prev = t; frame(t); }); };
  api.onProgress = onProgress; await api.setHero(first); sim(HZ); return api;
}
