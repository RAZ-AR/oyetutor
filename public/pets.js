// Живые питомцы ¡Oye Tutor! — самостоятельный ES-модуль, WebGL 2, без зависимостей.
// import { createPets } from './pets.js'; см. pets.d.ts
// ---------- maths ----------
const mix=(a,b,t)=>a+(b-a)*t, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k], sub=(a,b)=>add(a,b,-1), dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const len=a=>Math.hypot(a[0],a[1],a[2]), nrm=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]}, cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mix3=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const hex=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255);
// column-major 4x4
const I=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const mul=(a,b)=>{const o=[];for(let c=0;c<4;c++)for(let r=0;r<4;r++)o.push(a[r]*b[c*4]+a[r+4]*b[c*4+1]+a[r+8]*b[c*4+2]+a[r+12]*b[c*4+3]);return o};
const T=(x,y,z)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1], S=(x,y,z)=>[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1];
const R=(ax,a)=>{const[x,y,z]=nrm(ax),c=Math.cos(a),s=Math.sin(a),k=1-c;return[x*x*k+c,x*y*k+z*s,x*z*k-y*s,0,x*y*k-z*s,y*y*k+c,y*z*k+x*s,0,x*z*k+y*s,y*z*k-x*s,z*z*k+c,0,0,0,0,1]};
const RX=a=>R([1,0,0],a),RY=a=>R([0,1,0],a),RZ=a=>R([0,0,1],a);
const chain=(...m)=>m.reduce(mul), about=(p,m)=>chain(T(...p),m,T(-p[0],-p[1],-p[2]));
const aim=(a,b)=>{const c=cross(a,b),l=len(c);return l<1e-5?I():R(c,Math.atan2(l,dot(a,b)))};
const xf=(m,p,w=1)=>[0,1,2].map(i=>m[i]*p[0]+m[i+4]*p[1]+m[i+8]*p[2]+m[i+12]*w);
const inv=m=>{ // affine inverse
  const a=[m[0],m[1],m[2]],b=[m[4],m[5],m[6]],c=[m[8],m[9],m[10]],t=[m[12],m[13],m[14]],bc=cross(b,c),ca=cross(c,a),ab=cross(a,b),d=1/dot(a,bc);
  return[bc[0]*d,ca[0]*d,ab[0]*d,0,bc[1]*d,ca[1]*d,ab[1]*d,0,bc[2]*d,ca[2]*d,ab[2]*d,0,-dot(bc,t)*d,-dot(ca,t)*d,-dot(ab,t)*d,1]};
let seed=7;const rnd=()=>{seed=seed*1664525+1013904223>>>0;return seed/4294967296};
// ---------- distance shapes: the body is one smooth volume ----------
const ell=(p,c,r)=>{const q=[(p[0]-c[0])/r[0],(p[1]-c[1])/r[1],(p[2]-c[2])/r[2]],k0=len(q),k1=Math.hypot(q[0]/r[0],q[1]/r[1],q[2]/r[2]);return k1<1e-6?-Math.min(...r):k0*(k0-1)/k1};
const cap=(p,a,b,ra,rb)=>{const pa=sub(p,a),ba=sub(b,a),h=clamp(dot(pa,ba)/dot(ba,ba));return len(add(pa,ba,-h))-mix(ra,rb,h)};
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k/4};
// limbs: 2,3 arms · 4,5 legs · 6 tail · 7,8 ears.  0 trunk, 1 head
const PET_DEFS=[
{ name:'Розово-голубой', sw:'linear-gradient(#eeb9d6,#76aabb)', hairs:52000, w:.0078, shot:[1.05,3.2,3.05], hc:[0,2.1,0], pad:.1, wear:{bowDir:nrm([.56,.8,.32]),bowS:1.15,neckS:1,bowtie:1.72,medal:1.5,hat:1.02}, spots:[[-.4,1.24,.19,.2],[.42,1.05,.19,-.18],[-.06,.78,.17,.05]], cy:[1.5,1.95,0], c0:['#f2b3d5','#7cbacb'].map(hex), hw:[1.1,1.9], neck:[0,1.35,0], size:1,
  rest:[nrm([-.09,-.42,.04]),nrm([.09,-.42,.04])], trunk:p=>smin(ell(p,[0,1.95,0],[.9,.86,.8]),ell(p,[0,1.2,0],[.95,.86,.84]),.6),
  limbs:[[2,[-.9,1.38,.1],[-1.38,1.24,.14],.1,.1],[3,[.9,1.38,.1],[1.38,1.24,.14],.1,.1],[4,[-.3,.5,0],[-.3,.08,.02],.1,.1],[5,[.3,.5,0],[.3,.08,.02],.1,.1]], k:.06, mc:-.028, neu:{u:.05,l:.02},
  eye:{x:.275,y:2.27,r:.212,out:.3,kind:0,pupil:.42,iris:[.07,.17,.2],white:[.95,.96,.97]}, mouth:{y:2.02,w:.1},
  col:(p,l)=>l>1?hex('#d795bd'):mix3(hex('#5fa9be'),mix3(hex('#94c8d8'),hex('#f2b3d5'),ss(1.5,1.95,p[1])),ss(.35,1.3,p[1])),
  tip:(p,l)=>l>1?hex('#eebddb'):mix3(hex('#d3e8ee'),hex('#fff2fa'),ss(1.2,2.1,p[1])),
  fur:(p,n,l)=>{ // [length, comb down 0..1, chaos, stray chance]
    if(l>1)return[l<4?.13:.1,.5,.3,0];
    const face=ss(.35,.8,n[2])*ss(1.75,2.05,p[1])*(1-ss(2.5,2.8,p[1])), top=ss(1.7,2.6,p[1])*(1-ss(.3,.85,n[2]));
    return[mix(mix(.24,.34,top),.11,face),mix(.82,.18,Math.max(top,ss(1.5,2.4,p[1])*.8)),mix(.42,.14,face),.13*(1-face)]},
  strayLen:1.8, root:.74, tint:[.8,.82,.98], pace:1.05, snap:1.05, waddle:.1, reach:[.02,.42,.9], drop:0, light:nrm([-.35,.8,.6]), key:.44, amb:.76, gloss:.62, rim:.75, rimc:[1,.95,1],
  bg:['#9dbdc2','#b2cfd3','#a6c8cd','#a5bcc2','#83a1a6'], shc:'#4f8290' },
{ name:'Розовый с ушками', sw:'#dc858c', armMax:.9, hairs:66000, w:.0082, shot:[1.1,3.3,3.15], hc:[0,2.25,0], pad:.08, wear:{bowDir:nrm([.42,.85,.42]),bowS:1.1,neckS:1.05,bowtie:1.74,medal:1.5,hat:.88}, spots:[[-.42,1.36,.2,.18],[.42,1.14,.2,-.2],[-.12,.88,.18,.08]], cy:[.2,2.4,1], c0:['#ee979f','#d86f79'].map(hex), hw:[1.2,2.1], neck:[0,1.4,0], size:1,
  rest:[nrm([-.3,-.92,.06]),nrm([.3,-.92,.06])], trunk:p=>smin(smin(smin(ell(p,[0,2.2,0],[.86,.66,.68]),cap(p,[-.4,2.38,0],[.4,2.38,0],.4,.4),.3),ell(p,[0,1.32,0],[.95,.98,.76]),.8),cap(p,[-.42,.78,0],[.42,.78,0],.36,.36),.3),
  limbs:[[2,[-.82,1.68,.04],[-1.62,1.3,.1],.17,.145],[3,[.82,1.68,.04],[1.62,1.3,.1],.17,.145],[4,[-.45,.66,0],[-.41,.16,.02],.29,.15],[5,[.45,.66,0],[.41,.16,.02],.29,.15],[7,[-.52,2.58,0],[-.67,3.03,0],.22,.115],[8,[.52,2.58,0],[.67,3.03,0],.22,.115]], k:.1,
  eye:{x:.45,y:2.17,r:.12,out:.4,kind:1,pupil:.62,iris:[.16,.22,.25],white:[.1,.13,.15]}, mouth:{y:2.1,w:.095},
  col:(p)=>mix3(hex('#d86f79'),hex('#ee979f'),ss(.2,2.4,p[1])), tip:()=>hex('#ffe0df'),
  fur:(p,n,l)=>l>=7?[.11,.15,.16,.02]:l>1&&l<4?[.14,.85,.12,.01]:[mix(.2,.12,ss(1.9,2.8,p[1])),mix(.9,.4,ss(2.3,2.8,p[1])),.15,.015],
  strayLen:1.4, root:.76, tint:[.78,.6,.66], pace:.9, snap:.86, waddle:.13, reach:[.42,.02,.9], drop:0, light:nrm([-.85,.55,.45]), key:.56, amb:.72, gloss:.5, rim:.5, rimc:[1,.82,.82],
  bg:['#e6c2bd','#c98f8e','#dcb2ae','#e2bfbc','#d6b0ac'], shc:'#8f4a50' },
{ name:'Мятный малыш', sw:'#c9e0da', hairs:90000, w:.0066, shot:[.6,2.45,2.95], hc:[0,1.9,0], pad:.06, wear:{bowDir:nrm([.55,.78,.38]),bowS:1.05,neckS:.92,bowtie:1.06,medal:1.0,hat:1.05}, spots:[[-.42,2.26,.17,.25],[.44,2.2,.17,-.22],[.02,2.36,.15,0]], cy:[.3,1.8,1], c0:['#dbe8df','#bdd6d2'].map(hex), hw:[1.12,1.3], neck:[0,1.22,0], size:.92, sits:true,
  trunk:p=>{const q=[Math.abs(p[0]),p[1],p[2]];
    const head=smin(smin(smin(ell(p,[0,1.9,0],[.97,.85,.86]),ell(q,[.27,1.56,.36],[.42,.27,.36]),.4),ell(p,[0,1.575,.8],[.15,.09,.1]),.16),len(sub(p,[0,1.63,.895]))-.022,.05);
    return smin(head,smin(ell(p,[0,.82,-.02],[.88,.54,.6]),ell(p,[0,1.1,0],[.74,.44,.54]),.3),.12)},
  limbs:[[2,[-.6,1.06,.26],[-1.3,.8,.36],.23,.185],[3,[.6,1.06,.26],[1.3,.8,.36],.23,.185],[4,[-.42,.55,.08],[-.44,.24,.08],.25,.16],[5,[.42,.55,.08],[.44,.24,.08],.25,.16],[6,[.85,.52,-.6],[1.22,.74,-.6],.12,.03],[6,[.4,.55,-.42],[.85,.52,-.6],.18,.12]], k:.1,
  toes:true, rest:[nrm([-.28,-.7,.2]),nrm([.28,-.7,.2])], lap:[nrm([.4,-.3,.6]),nrm([-.4,-.3,.6])], splay:.5, drop:.43, eye:{x:.3,y:1.77,r:.148,out:.18,kind:0,pupil:.66,glow:0,iris:[.04,.07,.1],white:[.97,.98,.97],in:.42}, mc:.03, neu:{u:.08,l:.12,br:.15}, mouth:{y:1.5,w:.062,th:.007},
  col:(p,l,toe)=>{if(toe===2)return hex('#bda9a3');if(toe)return hex('#e0d6cd');const c=mix3(hex('#bdd6d2'),hex('#dbe8df'),ss(.3,1.8,p[1]));
    if(l<2)c.forEach((x,i)=>c[i]=x*mix([.72,.83,.85][i],1,ss(.98,1.3,p[1])));if(l===2||l===3)c.forEach((x,i)=>c[i]=x*mix([.76,.86,.88][i],1,ss(.6,1,Math.abs(p[0]))));const d=Math.hypot((Math.abs(p[0])-.29)/1.15,p[1]-1.77);return p[2]>.3&&l<2?mix3([c[0]*.78,c[1]*.86,c[2]*.88],c,ss(.1,.3,d)):c},
  tip:(p,l,toe)=>toe===2?hex('#cdbab3'):toe?hex('#f1ebe3'):hex('#e6efe6'),
  fur:(p,n,l,toe)=>toe?[.022,.5,.1,0]:p[1]>1.2?[mix(.15,.06,ss(.3,.85,n[2])),.2,.5,.03]:[.08,.5,.25,.01],
  strayLen:1.45, root:.92, soft:.6, tint:[.52,.72,.82], pace:.8, snap:1.2, waddle:.12, reach:[.45,.1,.85], light:nrm([-.8,.55,.3]), key:.46, amb:.75, gloss:.4, rim:.45, rimc:[.97,.99,.95],
  bg:['#e6e6e1','#9ab7be','#cbd6d7','#dfe3df','#cfd9d9'], shc:'#5f828a' }];
const GROUP_BG=['#dcd9e4','#b9cddb','#cfd6e0','#d9d8e0','#c4c9d6'];

function shape(P){ // full signed distance + owning limb
  const L=P.limbs, toes=[];
  if(P.toes)for(const l of L){ if(l[0]>5)continue; const arm=l[0]<4,b=l[2];
    if(!arm)toes.push([l[0],[b[0],b[1]-.08,b[2]+.13],.13]);
    for(let i=-1;i<2;i++)toes.push(arm?[l[0],[b[0]+Math.sign(b[0])*(.125-Math.abs(i)*.02),b[1]-.05,b[2]+i*.085+.02],.055]:[l[0],[b[0]+i*.075,b[1]-.1,b[2]+.245-Math.abs(i)*.03],.038]) }
  P.toeList=toes;
  P.sdf=p=>{let d=P.trunk(p);for(const l of L)d=smin(d,cap(p,l[1],l[2],l[3],l[4]),P.k);for(const t of toes)d=smin(d,len(sub(p,t[1]))-t[2],.03);return d};
  P.owner=p=>{let b=9,id=0,td=9,hand=9;for(const l of L){const d=cap(p,l[1],l[2],l[3],l[4]);if(d<b){b=d;id=l[0]}}
    for(const t of toes){const d=len(sub(p,t[1]))-t[2];if(t[2]<.05)td=Math.min(td,d);else if(t[2]<.1)hand=Math.min(hand,d);if(d<b){b=d;id=t[0]}}
    return[id,ss(...(id<4?[-.03,.04]:[-.06,.09]),P.trunk(p)-b),td<.012?2:hand<.02||P.toes&&(id===4||id===5)&&p[1]<.13?1:0]};
  P.grad=p=>{const e=.004,f=P.sdf;return nrm([f([p[0]+e,p[1],p[2]])-f([p[0]-e,p[1],p[2]]),f([p[0],p[1]+e,p[2]])-f([p[0],p[1]-e,p[2]]),f([p[0],p[1],p[2]+e])-f([p[0],p[1],p[2]-e])])};
}
const EDGES=[];for(let i=0;i<8;i++)for(let b=0;b<3;b++)if(!(i>>b&1)){const f=j=>[j&1,j>>1&1,j>>2&1];EDGES.push([f(i),f(i|1<<b)])}
// ---------- emotions: each one is a small performance, not a pose ----------
// u,l upper/lower lid · t lid tilt · br brow height, bt brow tilt (+ worried), ba one brow up · ck cheeks · mc,mo,mw,ma mouth curve/open/width/skew
// hp,hr,hy head pitch/roll/yaw · lean,roll,tw,sq body · aL,aR arms up, af hands to the chest · fl fluff · bl blush · ir shimmer · y jump
const NEU={u:.16,l:.1,t:0,br:0,bt:0,ba:0,ck:0,mc:0,mo:0,mw:1,ma:0,hp:0,hr:0,hy:0,lean:0,roll:0,tw:0,sq:0,aL:0,aR:0,af:0,fl:0,bl:0,ir:.09,gx:0,gy:0,pu:1,y:0};
const sin=Math.sin, bump=(t,a,b,c,d)=>ss(a,b,t)*(1-ss(c,d,t));
// crouch, fly, land: u runs 0..1 over one jump
const jump=(o,u,h)=>{if(u<0||u>1)return;if(u<.3)o.sq-=.17*sin(u/.3*Math.PI*.62);else if(u<.74){const k=(u-.3)/.44;o.y+=4*k*(1-k)*h;o.sq+=.12*(1-k)}else o.sq-=.15*(1-(u-.74)/.26)};
const yawn=(o,t)=>{const k=bump(t,0,.8,1.5,2.1);o.u+=k*.75;o.l+=k*.6;o.mo+=k*.17;o.mw+=k*.1;o.mc-=k*.02;o.hp-=k*.26;o.sq+=k*.07;o.br+=k*.8;o.aR+=k*.55;o.aL+=k*.35};
const MOODS={
'calm':{sp:1},
'joy':{sp:1.3,f(o,t){Object.assign(o,{u:.05,l:.62,ck:.8,br:.55,mc:.1,mo:.15,mw:1.75,bl:.45,ir:.42,fl:.12});const b=t%6;
  if(b<1.6){jump(o,b%.8/.8,.46);o.aL=o.aR=.95;o.hp=-.12}
  else{const h=bump(b,1.9,2.05,3.4,3.6)+bump(b,4.4,4.55,5.6,5.8);o.u=mix(o.u,.52,h);o.l=mix(o.l,1.44,h);o.ck=1.1;o.roll=.09*sin(t*6);o.tw=.22*sin(t*3);o.hr=-.1*sin(t*6-.6);o.aL=.5+.35*sin(t*6);o.aR=.5-.35*sin(t*6);o.y=.05*Math.abs(sin(t*6));o.mo=.11+.05*sin(t*12)}}},
'gotit':{sp:1.2,f(o,t){Object.assign(o,{ir:.55,fl:.2});
  if(t<.5)Object.assign(o,{u:-.1,l:0,br:1,mo:.07,mw:.7,gy:.35,hp:-.08,pu:.85,aR:.1});
  else{Object.assign(o,{u:.02,l:.55,br:.8,ck:.8,mc:.095,mo:.1*(1-ss(1.6,2.2,t)),mw:1.6,pu:1.15,aR:.95-.6*ss(2,3,t),bl:.15});jump(o,(t-.5)/.85,.55);const n=bump(t,1.5,1.7,2.8,3.4)+.5*bump(t%5,3.6,3.8,4.4,4.9);o.hp+=.13*n*sin(t*9);o.hr=.06}}},
'confused':{sp:.6,f(o,t){const s=sin(t*.9)>0?1:-1,k=t%5;Object.assign(o,{u:.24,l:.22,ba:1,br:.15,bt:.25,mc:-.02,ma:.05,mw:.95,hr:.19*s,hy:.12*s,gx:.4*s,gy:.42,roll:.03*s});
  const c=bump(k,1.4,1.8,2.9,3.3);o.aR=c*(.86+.1*sin(t*17));o.hr=mix(o.hr,.2,c);o.u+=c*.12;const l=bump(k,3.4,3.6,4.6,4.9);o.gx*=1-l;o.gy*=1-l;o.hp=-.05*l;o.bt+=.4*l}},
'surprised':{sp:.7,f(o,t){const k=1-ss(1.4,2.6,t);Object.assign(o,{u:mix(.05,-.14,k),l:0,br:mix(.5,1.2,k),mo:mix(.05,.15,k),mw:.8,fl:mix(.35,1,k),pu:mix(1,.68,k),lean:-.13*k,hp:-.08*k,aL:.5*k,aR:.5*k,sq:.06*k});jump(o,t/.6+.18,.32);if(t>1.5&&t<2.1)o.u+=sin((t-1.5)*21)>0?.9:0}},
'sad':{sp:.5,f(o,t){const c=t%5.5,s=bump(c,0,.9,1.1,2),p=bump(c,2.7,3.1,4.6,5);Object.assign(o,{u:.36-.22*p,l:.18,t:.34,bt:1,br:.25*p-.1,mc:-.075,mw:1.15,hp:.2-.16*p,hr:.09*p,lean:.07,sq:-.09+.09*s,fl:-.25,ir:.05,gy:mix(-.45,.18,p),pu:1+.2*p,mo:.02*s})}},
'shy':{sp:.6,f(o,t){const p=bump(t%4,2,2.25,3.1,3.5),w=sin(t*1.7);Object.assign(o,{u:.34-.16*p,l:.42,ck:.6,bt:.5,br:.25,mc:.06,mw:.95,ma:.025,bl:.9,af:.75,tw:.2*w,roll:.05*w,hp:.17-.08*p,hr:-.12+.05*w,hy:-.22+.2*p,gx:mix(-.5,.1,p),gy:mix(-.35,.12,p),sq:-.04})}},
'listen':{sp:0,f(o,t,lv=0){const s=sin(t*.55)>0?1:-1,n=bump(t%2.8,1.4,1.55,2.1,2.4);Object.assign(o,{u:.08,l:.12,br:.45+.3*n,mc:.04,mw:1,hr:.13*s,lean:.07,hp:.1*n*sin(t*13),pu:1.13,ck:.2,hy:.05*s});o.br+=.4*(lv||0);o.lean+=.05*(lv||0)}},
'think':{sp:0,f(o,t){const s=sin(t*.62)>0?1:-1,k=bump(t%4.6,3.1,3.3,4.1,4.4);Object.assign(o,{u:.2,l:.26,br:.35,ba:.55,bt:.1,mc:.012,ma:.045*s,mw:.7+.25*sin(t*1.9),gx:.42*s*(1-k),gy:.42*(1-k)-.1*k,hr:.11*s,hy:.1*s,hp:-.03+.1*k,lean:.03,roll:.035*sin(t*1.24),aR:.16,af:.62,ir:.2+.12*sin(t*2),sq:-.02+.02*sin(t*2.5)});o.u+=.12*k}},
'talk':{sp:0,f(o,t,lv){const on=lv==null?ss(-.75,-.5,sin(t*1.15)):ss(.02,.15,lv),v=lv==null?on*Math.abs(sin(t*10.5)*sin(t*6.1+1)):lv,b=on*sin(t*2.6);Object.assign(o,{u:.12,l:.2+.2*on,br:.3+.6*on*ss(.3,1,sin(t*1.9)),ck:.35,mc:.05,mo:.012+.13*v,mw:1.15+.25*sin(t*7.3)*on,hp:-.06*v,hr:.07*sin(t*1.4),hy:.1*sin(t*.9),sq:.03*v,roll:.03*b,aR:on*(.3+.25*sin(t*5.2)),aL:on*Math.max(0,.35*sin(t*2.3)),lean:.05*on})}},
'worried':{sp:1.6,f(o,t){const s=[0,-1,.2,1,-.4][Math.floor(t*1.3)%5];Object.assign(o,{u:.02,l:.15,t:.2,bt:1.1,br:.6,mc:-.05,mo:.02,mw:1+.15*sin(t*23),af:1,fl:.4,pu:.72,sq:-.08,gx:.6*s,hy:.18*s,hr:.02*sin(t*41),roll:.012*sin(t*37),hp:.05,ir:.05})}},
'sleepy':{sp:.4,f(o,t){const c=t%9;Object.assign(o,{u:.55,l:.25,br:-.15,mc:.02,mw:.8,sq:-.06,ir:.05});if(c<4.2){const k=ss(0,3.5,c),j=ss(3.6,3.7,c);o.u=mix(.5+.5*k,.2,j);o.l=mix(.25+.55*k,.1,j);o.hp=mix(.34*k,-.06,j);o.hr=.1*k*(1-j);o.lean=.1*k*(1-j);o.br+=j*.9}else yawn(o,c-5.2)}}};
// small unprompted things a living creature does while it stands
const ACTS=[
 [2.6,(o,t)=>yawn(o,t)],
 [2.4,(o,t)=>{const k=bump(t,0,.5,1.8,2.3);o.lean+=.17*k;o.hr+=.14*k;o.br+=.7*k;o.u-=.12*k;o.pu+=.12*k}],
 [2.6,(o,t)=>{const k=bump(t,0,.3,2.2,2.6),s=t<1.3?-1:1;o.gx+=.6*s*k;o.hy+=.2*s*k;o.gy+=.25*k;o.br+=.4*k}],
 [1.5,(o,t)=>{const k=bump(t,.15,.3,.9,1.35);o.tw+=.5*k*sin(t*30);o.hr+=.16*k*sin(t*30-.8);o.u+=.8*k;o.l+=.6*k;o.sq-=.05*k}],
 [2.4,(o,t)=>{const k=bump(t,0,.35,1.9,2.4);o.ck+=.9*k;o.l+=1.3*k;o.u+=.38*k;o.mc+=.09*k;o.mw+=.45*k;o.hr-=.1*k;o.br+=.3*k}],
 [2.2,(o,t)=>{const k=bump(t,0,.35,1.7,2.1);o.aR+=k*(.86+.1*sin(t*19));o.hr+=.2*k;o.u+=.45*k;o.l+=.35*k;o.mc+=.03*k}],
 [1.7,(o,t)=>{jump(o,t/.55,.13);jump(o,(t-.6)/.55,.18);o.br+=.5*bump(t,0,.2,1.2,1.6)}]];
// spring stiffness and damping: lids are quick, the head follows, body and arms arrive last and overshoot
const SPR={};for(const[k,w,z]of[['u l t',34,1],['br bt ba ck',22,.75],['mc mo mw ma',24,.72],['hp hr hy',13,.55],['lean roll tw sq',14,.42],['aL aR af',11,.45],['fl',12,.5],['bl ir pu gx gy',9,1]])for(const n of k.split(' '))SPR[n]=[w,z];
const calm=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
// ---------- what a child can choose. Ids are stored by the app: add new ones, never rename old ones ----------
const COATS={sky:['#b3d9f5','#5f9fd8'],lilac:['#d3bcf3','#8f7fd6'],lemon:['#f8e291','#eeb350'],mint:['#aeead0','#52b795'],peach:['#ffcba9','#f0876f']};
const svg=b=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${b}</svg>`, path=(d,f)=>`<path d="${d}" fill="${f}"/>`;
// sticker art: [path, colour] layers on a 100x100 card; the first layer is the outline that gets the white die-cut edge
const ring=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
const STICKERS={
 star:[['M50 12L61.8 36.8 89 40.5 69.2 59.5 74.1 86.5 50 73.4 25.9 86.5 30.8 59.5 11 40.5 38.2 36.8Z','#ffc53d'],[ring(41,50,4),'#7a4b00'],[ring(59,50,4),'#7a4b00'],['M42 58Q50 67 58 58Q50 62 42 58Z','#7a4b00']],
 heart:[['M50 86C10 58 10 36 14 28C22 10 44 14 50 30C56 14 78 10 86 28C90 36 90 58 50 86Z','#ff5a7a'],['M24 32C28 23 37 23 40 28C32 28 27 33 25 41C22 38 22 35 24 32Z','#ffb3c1']],
 bolt:[['M58 10L22 56H46L38 90 78 42H54Z','#ff9f1c'],['M55 20L33 50H42L56 28Z','#ffd08a']],
 moon:[['M62 12A40 40 0 1 0 88 66A32 32 0 0 1 62 12Z','#8c7bff'],[ring(40,48,5),'#6a58e0'],[ring(52,72,4),'#6a58e0']],
 flower:[[ring(50,26,16)+ring(73,43,16)+ring(64,70,16)+ring(36,70,16)+ring(27,43,16)+ring(50,50,18),'#ff8fc7'],[ring(50,51,12),'#ffd23f']],
 paw:[['M50 46C66 46 80 64 76 76C72 88 60 82 50 82C40 82 28 88 24 76C20 64 34 46 50 46Z'+ring(22,46,10)+ring(40,26,11)+ring(61,26,11)+ring(79,46,10),'#4fb6a8']]};
const bowIcon=c=>svg(path('M50 50L14 26Q8 50 14 74ZM50 50L86 26Q92 50 86 74Z',c)+path(ring(50,50,10),c)+path('M44 58L30 90 42 86 50 60ZM56 58L70 90 58 86 50 60Z',c));
export const CATALOG={
 pets:[{id:'puff',name:'Розово-голубой',swatch:'linear-gradient(#f2b3d5,#7cbacb)'},{id:'ears',name:'Розовый с ушками',swatch:'#e58a92'},{id:'mint',name:'Мятный малыш',swatch:'#c9e0da'}],
 moods:Object.entries({calm:'Спокоен',joy:'Радуется',gotit:'Понял!',confused:'Не понял',think:'Думает',listen:'Слушает',talk:'Говорит',surprised:'Удивлён',sad:'Грустит',shy:'Стесняется',worried:'Волнуется',sleepy:'Сонный'}).map(([id,name])=>({id,name})),
 coat:[{id:'original',name:'Свой цвет',swatch:'linear-gradient(135deg,#f2b3d5 50%,#7cbacb 50%)'},...[['sky','Небо'],['lilac','Сирень'],['lemon','Лимон'],['mint','Мята'],['peach','Персик']].map(([id,name])=>({id,name,swatch:`linear-gradient(${COATS[id]})`}))],
 head:[{id:'bow',name:'Красный бант',icon:bowIcon('#e5484d')},{id:'bow-blue',name:'Синий бант',icon:bowIcon('#3e7bfa')},{id:'bow-yellow',name:'Жёлтый бант',icon:bowIcon('#f5b400')},{id:'flower',name:'Цветок',icon:svg(STICKERS.flower.map(l=>path(...l)).join(''))},
  {id:'crown',name:'Корона',reward:10,icon:svg(path('M14 78L10 32 32 52 50 20 68 52 90 32 86 78Z','#f2b632')+path(ring(50,66,6),'#e5484d'))},{id:'cap',name:'Шапочка выпускника',reward:25,icon:svg(path('M26 50V70Q50 84 74 70V50Z','#24315c')+path('M50 22L94 44 50 66 6 44Z','#2f4078')+path('M80 48L84 48 85 76 77 76Z','#f2b632'))}],
 neck:[{id:'bowtie',name:'Бабочка',icon:svg(path('M50 50L12 28V72ZM50 50L88 28V72Z','#7a4fd0')+path(ring(50,50,9),'#6238b8'))},{id:'medal',name:'Медаль',reward:3,icon:svg(path('M26 8H42L54 44H40ZM74 8H58L46 44H60Z','#e5484d')+path(ring(50,64,26),'#f2b632')+path('M50 48L55 59 67 60 58 68 61 80 50 73 39 80 42 68 33 60 45 59Z','#fff1c2'))}],
 face:[{id:'glasses',name:'Очки',icon:svg(`<g fill="none" stroke="#2b2f3a" stroke-width="7"><circle cx="27" cy="52" r="18"/><circle cx="73" cy="52" r="18"/><path d="M45 50Q50 45 55 50"/></g>`)}],
 stickers:[['star','Звезда'],['heart','Сердце'],['bolt','Молния'],['moon','Луна'],['flower','Цветок'],['paw','Лапка']].map(([id,name])=>({id,name,icon:svg(STICKERS[id].map(l=>path(...l)).join(''))})),
 maxStickers:3};
// ---------- things to wear: small solids, modelled like the pets themselves ----------
const box=(p,b,r)=>{const q=p.map((x,i)=>Math.abs(x)-b[i]+r);return len(q.map(x=>Math.max(x,0)))+Math.min(Math.max(...q),0)-r};
const turnY=(p,a)=>[p[0]*Math.cos(a)-p[2]*Math.sin(a),p[1],p[0]*Math.sin(a)+p[2]*Math.cos(a)];
const GOLD=[.98,.74,.2,1];
function bow(c,tails){const C=[...hex(c),.35],D=[...C.slice(0,3).map(x=>x*.82),.35];return{o:[-.36,-.36,-.14],n:[37,28,15],h:.02,
 sdf:p=>{const z=p[2]*1.7,q=[Math.abs(p[0]),p[1],z];let d=smin(cap(q,[.05,0,0],[.21,.02,0],.045,.125),cap(q,[.2,.1,0],[.24,-.05,0],.05,.06),.08);d=Math.max(d,-(ell(q,[.23,.02,.17],[.09,.06,.1])));
  if(tails)d=smin(d,cap(q,[.03,-.04,0],[.13,-.25,0],.03,.055),.03);return smin(d,ell(p,[0,0,.01],[.062,.07,.07]),.012)},
 col:p=>Math.abs(p[0])<.06&&Math.abs(p[1])<.08?D:C}}
const flowerD={o:[-.26,-.26,-.12],n:[27,27,13],h:.02,sdf:p=>{let d=9;for(let i=0;i<5;i++){const a=i*1.2566+Math.PI/2;d=smin(d,ell(p,[.125*Math.cos(a),.125*Math.sin(a),0],[.085,.085,.04]),.02)}return Math.min(d,ell(p,[0,0,.035],[.07,.07,.045]))},col:p=>Math.hypot(p[0],p[1])<.072?[1,.8,.2,.2]:[1,.62,.8,.2]};
const crownD={o:[-.42,-.05,-.42],n:[43,19,43],h:.02,
 sdf:p=>{const a=Math.atan2(p[0],p[2])/(2*Math.PI)*6,k=Math.abs(a-Math.round(a))*2,r=Math.hypot(p[0],p[2])-.32-p[1]*.12,top=.11+.13*(1-k);let d=Math.max(Math.abs(r)-.02,(p[1]-top)*.6,-p[1]);
  for(let i=0;i<6;i++){const b=i*Math.PI/3;d=Math.min(d,len(sub(p,[.352*Math.sin(b),.25,.352*Math.cos(b)]))-.036)}
  for(let i=0;i<6;i++){const b=(i+.5)*Math.PI/3;d=Math.min(d,len(sub(p,[.345*Math.sin(b),.06,.345*Math.cos(b)]))-.03)}return d},
 col:p=>{const a=Math.atan2(p[0],p[2])/(Math.PI/3)-.5,k=Math.abs(a-Math.round(a));return k<.1&&p[1]>.028&&p[1]<.095&&Math.hypot(p[0],p[2])>.345?(Math.round(a)&1?[.2,.5,1,.6]:[.93,.2,.3,.6]):GOLD}};
const capD={o:[-.52,-.26,-.52],n:[44,24,44],h:.0242,
 sdf:p=>{const s=Math.max(ell(p,[0,0,0],[.35,.24,.35]),-p[1]-.05),q=turnY(sub(p,[0,.2,0]),Math.PI/4);let d=smin(s,box(q,[.34,.028,.34],.014),.02);d=Math.min(d,ell(p,[0,.235,0],[.045,.03,.045]),cap(p,[0,.235,0],[.33,.24,.12],.016,.016),cap(p,[.33,.24,.12],[.36,.06,.14],.018,.02),cap(p,[.36,.06,.14],[.365,-.08,.145],.026,.042));return d},
 col:p=>p[1]>.232||p[0]>.3&&Math.abs(p[2]-.135)<.06&&(p[1]<.165||p[1]>.23)?[.98,.76,.24,.3]:[.17,.23,.45,.15]};
const medalD={o:[-.2,-.2,-.08],n:[41,51,17],h:.0102,
 sdf:p=>{const r=Math.hypot(p[0],p[1]),a=Math.atan2(p[0],p[1])/(2*Math.PI)*5,k=Math.abs(a-Math.round(a))*2,st=r-mix(.1,.045,k),rim=Math.max(Math.abs(r-.142)-.014,Math.abs(p[2])-.036);
  const disc=Math.min(Math.max(r-.145,Math.abs(p[2])-.022),rim,Math.max(st*.7,Math.abs(p[2]-.02)-.02)),q=[Math.abs(p[0]),p[1],p[2]*1.6];return Math.min(disc,cap(q,[.02,.15,-.02],[.14,.3,-.05],.035,.04))},
 col:p=>Math.hypot(p[0],p[1])>.158?[.9,.25,.3,.15]:GOLD};
const glassesD=P=>{const x=P.eye.x,R=Math.max(P.eye.r*1.15,.18),t=.02,e=x+R,tor=(p)=>Math.hypot(Math.hypot(Math.abs(p[0])-x,p[1])-R,p[2])-t;
 return{o:[-e-.16,-R-.06,-.62],n:[Math.ceil((2*e+.32)/.021)+1,Math.ceil((2*R+.12)/.021)+1,34],h:.021,sdf:p=>{const q=[Math.abs(p[0]),p[1],p[2]];let d=Math.min(tor(p),cap(q,[e,.03,0],[e+.1,.05,-.55],.02,.02));if(x>R)d=Math.min(d,cap(q,[x-R+.005,.05,0],[0,.1,.015],t,t));return d},col:()=>[.13,.15,.2,.7]}};
const WEAR={bow:bow('#e5484d',1),'bow-blue':bow('#3e7bfa',1),'bow-yellow':bow('#f5b400',1),bowtie:bow('#7a4fd0',0),flower:flowerD,crown:crownD,cap:capD,medal:medalD,glasses:glassesD};

export function createPets(cv,opts={}){
const PETS=PET_DEFS.map((p,i)=>({...p,i}));
// ---------- WebGL ----------
const gl=cv.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
function vao(at,data,idx,div=0){const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  for(const[l,s,st,o]of at){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,st,o);gl.vertexAttribDivisor(l,div)}
  if(idx){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW)}return v}
function prog(vs,fs){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const o=gl.createShader(t);gl.shaderSource(o,'#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n'+s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));gl.attachShader(p,o)}
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i).name.replace('[0]','');u[a]=gl.getUniformLocation(p,a)}return{p,u}}
const COMMON=`uniform mat4 uVP,uB[9];uniform vec3 uEye,uL,uRimC;uniform vec4 uLit;uniform float uT,uIri,uBlush;uniform vec3 uCheek,uTint;uniform vec4 uD[5],uBr[2];uniform vec3 uDo[5];uniform float uFace,uLash,uSoft;
vec3 face(vec3 p){vec3 o=p;if(uFace>.5&&p.z>.15)for(int i=0;i<5;i++){vec3 d=p-uD[i].xyz;o+=uDo[i]*exp(-dot(d,d)/(uD[i].w*uD[i].w));}return o;}
uniform mat4 uSM;uniform sampler2DShadow uSmp;float gS=1.;
// soft shadow of the pet on itself: every hair looks a little to the side, together they blur the edge
float shade(vec3 w,vec3 n,float j){vec3 q=(uSM*vec4(w+n*.13+uL*.05,1.)).xyz*.5+.5;float s=0.,a=j*6.283;for(int i=0;i<4;i++){float k=a+float(i)*1.571;s+=texture(uSmp,vec3(q.xy+vec2(cos(k),sin(k))*(.008+.02*fract(j*7.+float(i)*.31)),q.z));}return s*.25;}
uniform vec3 uCa,uCb;uniform vec2 uCy;vec3 coat(vec3 c,float y,float lw,float s){return c*mix(vec3(1.),mix(uCb,uCa,uFace<.5||(lw>=2.&&fract(lw)>.45)?1.:smoothstep(uCy.x,uCy.y,y)),s);}
float brow(vec3 p){float k=0.;if(uFace>.5&&p.z>.15)for(int i=0;i<2;i++){vec2 q=p.xy-uBr[i].xy;float s=sin(uBr[i].z),c=cos(uBr[i].z),r=uD[i].w;q=vec2(c*q.x+s*q.y,c*q.y-s*q.x);q.y+=q.x*q.x*.9/r;q/=r*vec2(.72,.2);k+=uBr[i].w*exp(-dot(q,q)*dot(q,q));}return k;}
mat4 bone(float hw,float lw){float l=floor(lw),k=fract(lw)/.9;return (uB[0]*(1.-hw)+uB[1]*hw)*(1.-k)+uB[int(l)]*k;}
vec3 iri(vec3 c,float ndv,vec3 p,float k){vec3 h=.5+.5*cos(6.283*(ndv*.9+p.y*.22+p.x*.12+uT*.07)+vec3(0.,2.1,4.2));return c*(1.+uIri*k*(h-.45)*vec3(1.,.4,1.1));}
vec3 light(vec3 c,vec3 n,vec3 v,float ao){float d=dot(n,uL),w=clamp(d*.62+.38,0.,1.)*mix(.4,1.,gS);float sky=.5+.5*n.y;
 c=mix(pow(c,vec3(1.55))*1.12,c,smoothstep(0.,.8,w));return c*mix(uTint,vec3(1.),smoothstep(0.,.85,w))*(uLit.y*mix(.66,1.06,sky)*mix(.9,1.,gS)+uLit.x*w)*mix(.56,1.,ao);}
vec3 cheeks(vec3 c,vec3 p){vec2 q=vec2(abs(p.x),p.y)-uCheek.xy;float k=p.z>0.?exp(-dot(q,q)/(uCheek.z*uCheek.z)):0.;return mix(c,vec3(1.,.42,.52),k*uBlush*uFace)*(1.-.24*brow(p));}`;
let G;
function initGL(){G={
 bg:prog(`out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(q,1.,1.);}`,
 `in vec2 q;out vec4 o;uniform vec3 uC[5],uSh;uniform vec4 uS[3],uCam;uniform vec3 uF;uniform vec2 uLd;uniform mat4 uSM;uniform sampler2DShadow uSmp;
 void main(){vec3 d=vec3(q.x/uF.x,(q.y-uF.z)/uF.y,-1.);vec3 wall=mix(mix(uC[0],uC[1],smoothstep(-1.,1.,q.x+q.y*.15)),uC[2],smoothstep(.7,-.3,q.y));
 float s=.0,fl=0.;vec3 f=wall;if(d.y<-.001){float t=-uCam.y/d.y;vec2 p=vec2(uCam.x,uCam.z)+d.xz*t;fl=smoothstep(-9.,-1.5,p.y);f=mix(uC[3],uC[4],smoothstep(1.,-1.,q.y+.35)*.9);
  f*=1.+.05*smoothstep(3.,.0,length(p*vec2(.5,1.)));
  for(int i=0;i<3;i++){vec4 b=uS[i];if(b.z<=0.)continue;vec2 r=(p-b.xy)/b.z;float h=1./(1.+b.w*2.5);
   float a=.62*h*exp(-dot(r*vec2(1.,1.5),r*vec2(1.,1.5))*1.5*h);vec2 k=r+uLd*.9;a+=.3*h*exp(-dot(k*vec2(.62,1.7),k*vec2(.62,1.7))*1.1);s=1.-(1.-s)*(1.-a);}
  vec3 m=(uSM*vec4(p.x,.02,p.y,1.)).xyz*.5+.5;vec2 e=abs(m.xy-.5);if(max(e.x,e.y)<.5){float c=0.;for(int i=0;i<16;i++){float r=sqrt((float(i)+.5)/16.)*.085,k=float(i)*2.4;c+=1.-texture(uSmp,vec3(m.xy+vec2(cos(k),sin(k))*r,m.z));}s=1.-(1.-s)*(1.-c/16.*.5*exp(-length(p-uS[0].xy)*.38)*(1.-smoothstep(.36,.5,max(e.x,e.y))));}}
 vec3 c=mix(wall,f,fl);c=mix(c,uSh,clamp(s,0.,.9)*max(fl,.0));c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5)/200.;o=vec4(c,1.);}`),
 base:prog(COMMON+`layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;out vec3 vc;
 void main(){mat4 m=bone(b.w,c.w);vec4 w=m*vec4(face(a.xyz),1.);vec3 n=normalize(mat3(m)*b.xyz),v=normalize(uEye-w.xyz);gS=shade(w.xyz,n,.5);vc=light(cheeks(coat(c.rgb,a.y,c.w,1.),a.xyz),n,v,a.w)*min(1.,uLit.w+.1)*(uFace<.5&&c.w>2.5?mix(.74,.2,uLash):1.);gl_Position=uVP*w;}`,
 `in vec3 vc;out vec4 o;void main(){o=vec4(vc,1.);}`),
 depth:prog(COMMON+`layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;void main(){gl_Position=uSM*bone(b.w,c.w)*vec4(face(a.xyz),1.);}`,`void main(){}`),
 hair:prog(COMMON+`layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 d;layout(location=3)in vec4 c;layout(location=4)in vec4 e;
 uniform vec3 uDyn,uTD;uniform vec4 uTouch;uniform float uGloss,uW,uPx,uFl,uWind;out vec4 vc;
 void main(){float t=float(gl_VertexID>>1)/4.,sd=(gl_VertexID&1)==0?1.:-1.,stray=e.w<0.?1.:0.,ao=abs(e.w);
 mat4 m=bone(d.w,c.w);mat3 r=mat3(m);vec3 n=normalize(r*b.xyz),w0=(m*vec4(face(a.xyz),1.)).xyz,v=normalize(uEye-w0);
 if(dot(n,v)<-.45){gl_Position=vec4(0.,0.,-9.,1.);return;}
 float fl=max(uFl,0.),L=b.w*(1.+uFl*.45)*(1.+.22*brow(a.xyz));vec3 dir=normalize(mix(d.xyz,b.xyz,fl*.7));
 vec3 g=normalize(vec3(0.,-1.,0.)+n*n.y+1e-4);float dr=mix(.28,.5,stray)*(1.-fl*.8);
 float ph=uT*1.7+a.x*2.3+a.y*1.9+a.w*1.5;vec3 wv=vec3(sin(ph),.4*cos(ph*.8),.6*sin(ph*.7+2.))*.13*uWind;
 float td=length(w0-uTouch.xyz),tk=uTouch.w*exp(-td*td*7.);
 vec3 bend=g*dr+wv+uDyn*(.7+.6*a.w)+(uTD*1.1-n*.7)*tk;vec3 lk=vec3(sin(a.x*23.+a.y*9.+2.*sin(a.z*11.)),.5*sin(a.y*21.+a.z*13.),sin(a.z*19.-a.y*8.))*.11*(1.-uSoft);bend+=lk;vec3 cu=vec3(sin(a.w*91.+t*5.),0.,cos(a.w*57.+t*4.))*.07;
 vec3 D=r*dir;vec3 P=D*t+bend*t*t+cu*t;P*=1./max(1.,length(P)/max(t,.01));float nn=dot(P,n);P+=n*max(0.,t*.1-nn);
 vec3 tg=normalize(D+2.*bend*t+cu),w=w0+P*L;float dist=length(uEye-w);vec3 sv=normalize(cross(tg,v)+1e-5);
 float wd=uW*(1.-t*.72)*(stray>.5?.62:1.),mn=uPx*dist*.55;w+=sv*sd*max(wd,mn);
 float ndv=clamp(dot(n,v),0.,1.);vec3 col=cheeks(coat(c.rgb,a.y,c.w,1.),a.xyz);vec3 k=mix(col,coat(e.rgb,a.y,c.w,.7),smoothstep(.25,1.,t)*(.42+.4*stray));
 k=iri(k,ndv,a.xyz,smoothstep(.1,.9,t));
 gS=shade(w0,n,a.w);k*=1.+.5*lk.x+.1*(a.w-.5);vec3 lt=light(k,normalize(n+tg*mix(.35,.06,uSoft)),v,ao)*mix(uLit.w,mix(1.08,1.03,uSoft),pow(t,.7));
 // two highlights of a real hair: a narrow white one and a wide one in the colour of the coat
 vec3 hv=normalize(uL+v);float jt=fract(a.w*13.7)-.5,t1=dot(normalize(tg+n*(.12+.3*jt)),hv),t2=dot(normalize(tg-n*(.1+.3*jt)),hv),lit=clamp(dot(n,uL)+.35,0.,1.)*gS*smoothstep(.1,.7,t);
 vec3 sp=lit*uGloss*(mix(k,vec3(1.,.98,.96),.55)*pow(max(0.,1.-t1*t1),60.)*(.3+1.4*fract(a.w*37.3))*.42+k*pow(max(0.,1.-t2*t2),14.)*.3);
 float rim=pow(1.-ndv,2.2)*(.3+.7*t)*uLit.z*mix(.1,1.,smoothstep(-.75,.45,dot(n,uL)));
 vc=vec4(mix(lt+sp,uRimC,clamp(rim,0.,.9)),min(1.,wd/mn)*(1.-.55*t*t*t));gl_Position=uVP*vec4(w,1.);}`,
 `in vec4 vc;out vec4 o;void main(){o=vc;}`),
 eye:prog(`uniform mat4 uVP,uH;uniform vec3 uEye;layout(location=0)in vec3 a;uniform vec4 uC;out vec3 l,wn,wp;void main(){l=a;vec4 w=uH*vec4(uC.xyz+a*uC.w,1.);wn=mat3(uH)*a;wp=w.xyz;gl_Position=uVP*w;}`,
 `in vec3 l,wn,wp;out vec4 o;uniform vec3 uEye,uL,uG,uW,uI,uTint,uUp,uLo;uniform float uPu,uK,uIri,uGl;
 void main(){vec3 n=normalize(wn),q=normalize(l),v=normalize(uEye-wp);float w=smoothstep(-.6,.9,dot(n,uL)),ndv=max(dot(n,v),0.);
 vec3 x=normalize(cross(vec3(0.,1.,0.),uG)),y=cross(uG,x);float a=acos(clamp(dot(q,uG),-1.,1.))/uPu,aa=fwidth(a)+.004;vec2 p=vec2(dot(q,x),dot(q,y))/sin(uPu);if(dot(q,uG)<0.)p*=9.;
 vec3 c=uW*mix(mix(uTint,vec3(1.),.45),vec3(1.03),w);
 if(uK<.5){vec3 h=.55+.45*cos(vec3(0.,2.1,4.2)+p.x*3.-p.y*2.);float g=smoothstep(1.9,1.,a)*smoothstep(.1,.9,dot(normalize(p),vec2(.75,-.66)));c=mix(c,h*vec3(.8,1.,1.15),g*(.32+.3*uIri)*uGl);}
 vec3 i=uI*mix(.55,2.3,smoothstep(.5,-.95,p.y))*mix(1.,.45,smoothstep(.75,1.,a));i=mix(uI*.12,i,smoothstep(.56-aa*2.,.62+aa*2.,a));
 c=mix(i,c,smoothstep(1.-aa,1.+aa,a));
 float up=dot(q,uUp),lo=dot(q,uLo);c*=1.-.42*smoothstep(-.45,.02,up)-.16*smoothstep(-.25,.02,lo);c*=mix(.62,1.,smoothstep(0.,.55,ndv));
 float d1=length(p-vec2(-.36,.4)),d2=length(p-vec2(.38,-.42));c=mix(c,vec3(1.),.92*smoothstep(.27+aa,.27-aa,d1)+.4*smoothstep(.13+aa,.13-aa,d2));
 vec3 hv=normalize(normalize(vec3(-.4,.7,.8))+v);c+=pow(max(dot(n,hv),0.),uK<.5?40.:14.)*(uK<.5?.1:.22);{vec3 rf=reflect(-v,n);float sb=smoothstep(.15,.6,rf.y)*(1.-smoothstep(.8,1.,rf.y))*smoothstep(-.75,-.3,rf.x)*(1.-smoothstep(.1,.55,rf.x));c+=sb*(uK<.5?.1:.2);c+=.14*pow(1.-ndv,3.);}o=vec4(c,1.);}`),
 item:prog(`layout(location=0)in vec3 a;layout(location=1)in vec3 b;layout(location=2)in vec4 c;uniform mat4 uVP,uM;out vec3 n,w;out vec4 k;void main(){vec4 p=uM*vec4(a,1.);w=p.xyz;n=mat3(uM)*b;k=c;gl_Position=uVP*p;}`,
 `in vec3 n,w;in vec4 k;out vec4 o;uniform vec3 uEye,uL;void main(){vec3 N=normalize(n),v=normalize(uEye-w),L=normalize(uL+vec3(0.,.15,.35));if(dot(N,v)<0.)N=-N;float d=dot(N,L)*.5+.5,m=smoothstep(.85,1.,k.a);
 vec3 r=reflect(-v,N);float s=pow(max(dot(N,normalize(L+v)),0.),mix(12.,60.,k.a));vec3 c=k.rgb*mix(k.rgb,vec3(1.),smoothstep(0.,.8,d))*mix(.72,1.08,d);
 c=mix(c,k.rgb*mix(.55,1.5,smoothstep(-.5,.9,r.y+.35*r.x*-1.)),m*.75);c+=s*mix(.12,.75,k.a)*mix(vec3(1.),vec3(1.,.95,.8),m);c+=.1*pow(1.-max(dot(N,v),0.),3.);o=vec4(c,1.);}`),
 stick:prog(`layout(location=0)in vec4 a;layout(location=1)in vec3 b;layout(location=2)in vec2 t;uniform mat4 uVP,uB[2];uniform vec2 uK;out vec3 n,w;out vec2 q;void main(){mat4 m=uB[0]*(1.-a.w)+uB[1]*a.w;vec4 p=m*vec4(a.xyz,1.);w=p.xyz;n=mat3(m)*b;q=vec2((t.x+uK.x)/uK.y,t.y);gl_Position=uVP*p;}`,
 `in vec3 n,w;in vec2 q;out vec4 o;uniform sampler2D uA;uniform vec3 uEye,uL;void main(){vec4 c=texture(uA,q);if(c.a<.03)discard;vec3 N=normalize(n),v=normalize(uEye-w);float d=dot(N,normalize(uL+vec3(0.,.1,.4)))*.5+.5;c.rgb/=max(c.a,.01);c.rgb*=mix(.7,1.04,d);c.rgb+=.16*pow(max(dot(N,normalize(uL+v+vec3(0.,.3,0.))),0.),14.);o=vec4(c.rgb,c.a);}`),
 mouth:prog(`uniform mat4 uVP,uM;uniform vec3 uP,uN;uniform float uS;out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 x=normalize(cross(vec3(0.,1.,0.),uN)),y=cross(uN,x);gl_Position=uVP*uM*vec4(uP+(x*q.x+y*q.y)*uS,1.);gl_Position.z-=.0035*gl_Position.w;q*=uS;}`,
 `in vec2 q;out vec4 o;uniform vec4 uMo;uniform float uSk;void main(){float w=uMo.x,x=q.x/w,cx=clamp(x,-1.,1.),y=uMo.y*(cx*cx-.5)+uSk*cx*.5,th=uMo.w*(1.-.35*cx*cx);float d=length(vec2(q.x-cx*w,(q.y-y)/sqrt(1.+pow((2.*uMo.y*cx+uSk*.5)/w,2.))))-th;
 float low=y-uMo.z*sqrt(max(0.,1.-cx*cx));float in_=max(max(q.y-y,low-q.y),abs(q.x)-w);float d2=min(d,in_-th*.8);float aa=fwidth(q.y)*.9+.0005;
 vec3 c=vec3(.10,.09,.13);if(in_<0.){c=mix(vec3(.2,.05,.1),vec3(.42,.12,.2),clamp((y-q.y)/(uMo.z+.001),0.,1.));vec2 t=vec2(q.x/(w*.72),(q.y-low-uMo.z*.08)/(uMo.z*.42+1e-4));c=mix(vec3(.93,.45,.52),c,smoothstep(.85,1.05,length(t)));}
 float al=smoothstep(aa,-aa,d2);if(al<.03)discard;o=vec4(c,al);}`)};
 const sp=[],ix=[],N=28;for(let i=0;i<=N;i++)for(let j=0;j<=N;j++){const a=i/N*Math.PI,b=j/N*2*Math.PI;sp.push(Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b));if(i<N&&j<N){const k=i*(N+1)+j;ix.push(k,k+1,k+N+1,k+1,k+N+2,k+N+1)}}
 G.tex=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,G.tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT16,512,512);
 for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 gl.activeTexture(gl.TEXTURE0);G.fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.tex,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 G.sphere=vao([[0,3,12,0]],new Float32Array(sp),new Uint16Array(ix));G.sn=ix.length;G.none=gl.createVertexArray()}
function mesher(sdf,o,h,n,e){
  const grad=p=>nrm([0,1,2].map(i=>{const a=[...p],b=[...p];a[i]+=e;b[i]-=e;return sdf(a)-sdf(b)}));
  // surface nets
  const id=(x,y,z)=>x+n[0]*(y+n[1]*z),V=new Float32Array(n[0]*n[1]*n[2]);
  for(let z=0;z<n[2];z++)for(let y=0;y<n[1];y++)for(let x=0;x<n[0];x++)V[id(x,y,z)]=sdf([o[0]+x*h,o[1]+y*h,o[2]+z*h]);
  const vi=new Int32Array(V.length).fill(-1),pos=[],tri=[];
  for(let z=0;z<n[2]-1;z++)for(let y=0;y<n[1]-1;y++)for(let x=0;x<n[0]-1;x++){
    let c=0,s=[0,0,0];const g=(a,b,d)=>V[id(x+a,y+b,z+d)];
    for(const[a,b]of EDGES){const u=g(...a),v=g(...b);if(u<0!==v<0){const t=u/(u-v);c++;s=add(s,mix3(a,b,t))}}
    if(c){let p=[o[0]+(x+s[0]/c)*h,o[1]+(y+s[1]/c)*h,o[2]+(z+s[2]/c)*h];for(let i=0;i<2;i++)p=add(p,grad(p),-sdf(p));vi[id(x,y,z)]=pos.length;pos.push(p)}}
  for(let z=1;z<n[2]-1;z++)for(let y=1;y<n[1]-1;y++)for(let x=1;x<n[0]-1;x++){const a=V[id(x,y,z)]<0;
    for(let k=0;k<3;k++){const e=[0,0,0];e[k]=1;const b=V[id(x+e[0],y+e[1],z+e[2])]<0;if(a===b)continue;
      const u=[0,0,0],v=[0,0,0];u[(k+1)%3]=1;v[(k+2)%3]=1;
      const q=[vi[id(x-u[0]-v[0],y-u[1]-v[1],z-u[2]-v[2])],vi[id(x-v[0],y-v[1],z-v[2])],vi[id(x,y,z)],vi[id(x-u[0],y-u[1],z-u[2])]];
      tri.push(...(a?[q[0],q[1],q[2],q[0],q[2],q[3]]:[q[0],q[2],q[1],q[0],q[3],q[2]]))}}
  return{pos,tri,grad}}
function build(P){
  shape(P);
  const{pos,tri}=mesher(P.sdf,[-1.85,-.08,-1.15],.065,[58,52,37],.004);
  const attr=p=>{const[l,w,toe]=P.owner(p),nn=P.grad(p);return{l,w,toe,n:nn,hw:ss(P.hw[0],P.hw[1],p[1]),ao:clamp(P.sdf(add(p,nn,.3))/.3,.25,1)}};
  const base=new Float32Array(pos.length*12);
  pos.forEach((p,i)=>{const a=attr(p),c=P.col(p,a.w>.5?a.l:0,a.toe);base.set([...p,a.ao,...a.n,a.hw,...(P.soft?mix3(c,P.tip(p,a.w>.5?a.l:0,a.toe),P.soft):c),a.l+Math.min(a.w,.999)*.9],i*12)});
  // face anchors
  const surf=(x,y)=>{let p=[x,y,1.4];for(let i=0;i<40;i++)p[2]-=P.sdf(p)*.8;return p};
  const E=P.eye;P.eyes=[-1,1].map(s=>{const p=surf(s*E.x,E.y);p[2]+=E.r*(E.out-.35);return p});
  P.mouthP=surf(0,P.mouth.y);P.mouthN=P.grad(P.mouthP);P.mouthP=add(P.mouthP,P.mouthN,.045);
  // hairs, area-weighted over the triangles; random order so any prefix is an even, thinner coat
  const cum=[];let A=0;for(let i=0;i<tri.length;i+=3){A+=len(cross(sub(pos[tri[i+1]],pos[tri[i]]),sub(pos[tri[i+2]],pos[tri[i]])));cum.push(A)}
  const H=new Float32Array(P.hairs*20);let k=0;
  while(k<P.hairs){const r=rnd()*A;let a=0,b=cum.length-1;while(a<b){const m=a+b>>1;cum[m]<r?a=m+1:b=m}
    let u=rnd(),v=rnd();if(u+v>1){u=1-u;v=1-v}const t=[0,1,2].map(j=>pos[tri[a*3+j]]);
    const p=add(add(t[0],sub(t[1],t[0]),u),sub(t[2],t[0]),v),q=attr(p),limb=q.w>.5?q.l:0,nn=q.n;
    let[L,comb,chaos,stray]=P.fur(p,nn,limb,q.toe),f=1;
    if(nn[2]>0&&!limb){for(const e of P.eyes){const d=Math.hypot(p[0]-e[0],p[1]-e[1])/E.r;if(d<.82)f=0;f=Math.min(f,mix(.3,1,ss(.9,1.9,d)))}
      f=Math.min(f,mix(.22,1,ss(.6,2.2,Math.hypot((p[0]-P.mouthP[0])/P.mouth.w*.8,(p[1]-P.mouthP[1])/.085))));
      }
    if(!f)continue;
    const isS=rnd()<stray;L*=f*mix(P.soft?.35:.65,1.2,rnd())*(isS?P.strayLen*mix(.8,1.3,rnd()):1);
    if(p[1]<.06)L*=.4;else L*=mix(1,.45,ss(.55,.95,-nn[1]));
    // comb direction: down along the skin; clumped by low-frequency waves
    const ax=limb===2||limb===3?nrm(sub(P.limbs[limb-2][2],P.limbs[limb-2][1])):[0,-1,0];let dn=add(ax,nn,-dot(ax,nn));dn=len(dn)<.05?[0,0,0]:nrm(dn);
    const cl=[Math.sin(p[1]*17+p[0]*11+3*Math.sin(p[2]*9)),Math.sin(p[0]*19+p[2]*13),Math.sin(p[2]*17-p[1]*15)],rr=[rnd()-.5,rnd()-.5,rnd()-.5];
    let d=nrm(add(add(add([nn[0]*(1-comb*.8),nn[1]*(1-comb*.8),nn[2]*(1-comb*.8)],dn,comb),rr,chaos*1.7),cl,chaos*.22));
    const o2=dot(d,nn);if(o2<.14)d=nrm(add(d,nn,.14-o2));
    const c=P.col(p,limb,q.toe),tp=P.tip(p,limb,q.toe),j=P.soft?mix(.955,1.03,rnd()):mix(.93,1.07,rnd());
    H.set([...p,rnd(),...nn,L,...d,q.hw,...c.map(x=>x*j),q.l+Math.min(q.w,.999)*.9,...tp,isS?-q.ao:q.ao],k*20);k++}
  // eyelids: a furry half-shell over each eye, pole up, edge at the horizon
  const lv=[],li=[],R=E.r*1.07,LN=20,lc=P.col([E.x,E.y+E.r*1.6,1],0,0),lt=P.tip([E.x,E.y,1],0,0);
  for(let i=0;i<=11;i++)for(let j=0;j<=LN;j++){const a=[0,.12,.25,.38,.5,.63,.76,.88,.93,.932,1,1][i]*Math.PI/2,b=j/LN*2*Math.PI,q=[sin(a)*Math.cos(b),Math.cos(a),sin(a)*sin(b)],rr=i>10?E.r*.99:R,f=1;
    lv.push(q[0]*rr,q[1]*rr,q[2]*rr,1,...(i>10?[q[0]*.3,-1,q[2]*.3]:q),0,...lc.map(x=>x*f),i>8?3:0);if(i<11&&j<LN){const k=i*(LN+1)+j;li.push(k,k+LN+1,k+1,k+1,k+LN+1,k+LN+2)}}
  const LH=[];P.lidHairs=1500;for(let i=0;i<P.lidHairs;i++){const y=rnd()*.84+.16,b=rnd()*6.283,q=[Math.sqrt(1-y*y)*Math.cos(b),y,Math.sqrt(1-y*y)*sin(b)],dn=nrm(add([0,-1,0],q,y)),d=nrm(add(add(q,dn,1.3),[rnd()-.5,rnd()-.5,rnd()-.5],.4)),j=mix(.94,1.06,rnd());
    LH.push(...q.map(x=>x*R),rnd(),...q,E.r*mix(.2,.34,rnd()),...d,0,...lc.map(x=>x*j),0,...lt,1)}
  P.lid={base:vao([[0,4,48,0],[1,4,48,16],[2,4,48,32]],new Float32Array(lv),new Uint16Array(li)),n:li.length,hair:vao([0,1,2,3,4].map(i=>[i,4,80,i*16]),new Float32Array(LH),null,1)};
  const cz=surf(E.x,E.y-E.r*1.5)[2],bz=surf(E.x,E.y+E.r*1.45)[2];P.rig=[[-E.x,E.y+E.r*1.45,bz,E.r*1.1],[E.x,E.y+E.r*1.45,bz,E.r*1.1],[-E.x*1.12,E.y-E.r*1.5,cz,E.r*1.2],[E.x*1.12,E.y-E.r*1.5,cz,E.r*1.2],[0,P.mouth.y-.1,P.mouthP[2],.17]];
  P.H=H;P.L0=Float32Array.from({length:P.hairs},(_,i)=>H[i*20+7]);
  P.gl={base:vao([[0,4,48,0],[1,4,48,16],[2,4,48,32]],base,new Uint16Array(tri)),n:tri.length,hair:vao([0,1,2,3,4].map(i=>[i,4,80,i*16]),H,null,1)};P.hairBuf=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING);P.keepKey='[]';
}
// ---------- pets as living things ----------
let W=4.6,cam={eye:[0,1.6,14],f:[1,1,0],W:4.6,t:0},mode=opts.pet==='all'?3:Math.max(0,['puff','ears','mint'].indexOf(opts.pet)),now=0;
class Pet{
 constructor(P,i){const ev={};for(const k in NEU)ev[k]=0;Object.assign(this,{P,i,ev,x:0,z:0,yaw:0,tx:0,tz:0,walk:0,ph:0,v:0,wait:2.5+i,mood:'calm',moodT:0,act:null,actT:0,idle:2,e:{...NEU},blink:9,nextBlink:2+i,look:[0,0],gaze:[0,0],eye:[0,0],glance:2,dyn:[0,0,0],dv:[0,0,0],hop:0,sit:P.sits?1:0,pet:0,touch:[0,9,0,0],td:[0,0,0],B:[],px:0,pz:0,pyy:0,turn:0})}
 pick(){const z=mix(-3.2,.9,Math.random()),hw=W/2*(14-z)/14-1;this.tz=z;this.tx=mix(-hw,hw,Math.random());this.act=null}
 setMood(m){this.mood=m;this.moodT=0;this.act=null;this.wait=5;this.tx=this.x;this.tz=this.z;this.turn=0;this.ev.sq-=1.6;this.blink=0}
 doAct(a){if(!calm){this.act=a;this.actT=0;this.wait=Math.max(this.wait,a[0]+.4)}}
 step(dt){
  const P=this.P,e=this.e,ev=this.ev,name=this.pet>.35&&this.mood==='calm'?'joy':this.mood,m=MOODS[name],o={...NEU,mc:P.mc||0,...P.neu};
  // performance
  this.moodT+=dt;if(m.f)m.f(o,calm?1.2:name===this.mood?this.moodT:now%4+2,level);
  if(this.act){this.actT+=dt;if(this.actT>this.act[0]||m.f)this.act=null;else this.act[1](o,this.actT)}
  // walking
  let dx=this.tx-this.x,dz=this.tz-this.z,d=Math.hypot(dx,dz),go=0;
  if(this.pet>.2)this.wait=Math.max(this.wait,1.2);
  if(!roam){this.tx=0;this.tz=near?1.6:.1;this.turn=0;dx=-this.x;dz=this.tz-this.z;d=Math.hypot(dx,dz);go=d>.1?1:0;if(!go&&this.mood==='calm'&&!this.act&&(this.idle-=dt)<0){this.idle=2.5+Math.random()*4;this.doAct(ACTS[Math.floor(Math.random()*ACTS.length)])}}
  else if(this.wait>0){this.wait-=dt;if(m.sp===0||calm)this.wait=Math.max(this.wait,1);else if(this.wait<=0)this.pick()}
  else if(d<.08){this.wait=2+Math.random()*3;this.turn=(Math.random()-.5)*.5;if(this.mood==='calm'&&Math.random()<.75)this.doAct(ACTS[Math.floor(Math.random()*ACTS.length)])}
  else go=1;
  const want=go?Math.atan2(dx,dz)*.7:this.turn*(this.pet>.2?0:1);let dy=want-this.yaw;dy=Math.atan2(sin(dy),Math.cos(dy));this.yaw+=dy*(1-Math.exp(-dt*(go?4:3)));
  if(P.sits)this.sit+=((go||o.y>0||o.aL>.6||o.sq<-.1?0:1)-this.sit)*(1-Math.exp(-dt*6));
  const vt=go&&this.sit<.35?P.pace*(roam?m.sp:Math.max(m.sp,.9))*clamp(Math.cos(dy))*Math.min(1,d*1.8+.25):0,acc=(vt-this.v)*4.5;this.v+=acc*dt;const sp=Math.min(this.v*dt,d);if(d>0){this.x+=dx/d*sp;this.z+=dz/d*sp}
  const w=this.walk=clamp(this.v/(P.pace*.45));
  if(mode===3)for(const q of pets)if(q!==this){const ax=this.x-q.x,az=this.z-q.z,r=Math.hypot(ax,az)||.01;if(r<2.2){const f=(2.2-r)*dt*1.6;this.x+=ax/r*f;this.z+=az/r*f;if(w>.4&&r<1.9&&ax*dx+az*dz<0){this.wait=.8;this.look=[clamp(-ax,-.6,.6),0]}}}
  // the planted foot must not slide: step rate follows real speed
  const A=.5;if(w>.02)this.ph+=dt*2*Math.PI*this.v*.55/(2*A*.45*P.size);
  const ph=this.ph,c2=Math.cos(ph*2);
  o.lean+=clamp(acc*.045,-.16,.16)+w*.05;o.roll+=w*sin(ph)*P.waddle;o.tw+=w*Math.cos(ph)*.13;o.sq-=w*c2*.045;o.hr-=w*sin(ph-.5)*P.waddle*.8;o.hp+=w*c2*.03;
  o.sq+=calm?0:sin(now*(name==='sleepy'?1.3:2.1)+this.i*2)*.014;if(!w&&!calm){o.roll+=.018*sin(now*.8+this.i*3);o.hr+=.025*sin(now*.53+this.i)}
  // gaze: the eyes jump first, the head comes after them, the eyes then re-centre
  this.glance-=dt;if(this.glance<0){this.glance=.7+Math.random()*2.6;const far=Math.random()<.42;this.look=far?[(Math.random()-.5)*1.1,(Math.random()-.35)*.55]:[(Math.random()-.5)*.08,(Math.random()-.5)*.06]}
  let g=[this.look[0]*(m.f?.35:1)+o.gx,this.look[1]*(m.f?.35:1)+o.gy];
  if(ptr.t<1.8)g=[clamp((ptr.w[0]-this.x)*.4-this.yaw*.6,-.9,.9),clamp((ptr.w[1]-2)*.32,-.6,.6)];
  if(Math.hypot(g[0]-this.gaze[0],g[1]-this.gaze[1])>.45&&this.blink>1&&Math.random()<.7)this.blink=0;
  this.gaze=g;o.hy+=g[0]*.4;o.hp-=g[1]*.28;
  const rate=1-Math.exp(-dt*26);this.eye=[mix(this.eye[0],clamp(g[0]-(e.hy+e.tw)*.8-(go?0:this.yaw*.5),-.72,.72),rate),mix(this.eye[1],clamp(g[1]+(e.hp-.0)*.5,-.6,.6),rate)];
  this.blink+=dt;this.nextBlink-=dt;if(this.nextBlink<0){this.blink=0;this.nextBlink=Math.random()<.18?.32:1.5+Math.random()*3.6}
  // springs
  for(let n=0;n<2;n++)for(const k in SPR){const[f,z]=SPR[k],q=f*(f<15?P.snap:1),h=dt/2;ev[k]+=((o[k]-e[k])*q*q-2*z*q*ev[k])*h;e[k]+=ev[k]*h}
  e.sq=clamp(e.sq,-.28,.25);e.y=calm?0:o.y;this.hop=e.y;
  // skeleton
  const s=P.size,st=this.sit,bob=w*(1-c2)*.035,sy=1+e.sq,sx=1/Math.sqrt(sy);
  const M=chain(T(this.x+w*sin(ph)*.05,e.y,this.z),RY(this.yaw),S(s,s,s));
  const B0=chain(M,T(0,-P.drop*st+bob,0),RY(e.tw),RZ(-e.roll),RX(e.lean),S(sx,sy,sx));
  const hd=chain(B0,about(P.neck,chain(RY(e.hy),RZ(e.hr),RX(e.hp))));
  const B=[B0,hd];for(let i=2;i<9;i++)B[i]=i>6?hd:B0;
  for(const l of P.limbs){const id=l[0],side=l[1][0]<0?-1:1,bind=nrm(sub(l[2],l[1]));
   if(id<4){const rest=P.rest[id-2];const up=clamp(id===2?e.aL:e.aR,-.2,1.1)*(P.armMax||1),f=clamp(e.af);let dir=mix3(rest,nrm([side*.95,.75,.25]),up);
     dir=add(add(dir,[0,0,1],w*sin(ph-.45)*side*-.6*(1-up*.7)),[side,0,0],clamp(-ev.sq*.12,-.2,.35)+.05*w);
     if(st>.01)dir=mix3(dir,P.lap[id-2],st*(1-clamp(up)));
     dir=mix3(dir,nrm([-side*P.reach[0],P.reach[1],P.reach[2]]),f*(P.sits?.6:1));
     B[id]=mul(B0,about(l[1],mul(aim(bind,nrm(dir)),P.sits?S(...Array(3).fill(mix(.74,1,st))):I())))}
   else if(id<6){const u=((ph/(2*Math.PI)+(side>0?.5:0))%1+1)%1,sw=(u-.55)/.45,an=A*(u<.55?1-2*u/.55:-1+2*ss(0,1,sw))*w,lift=u<.55?0:sin(Math.PI*sw)*.17*w,air=clamp(e.y*2.2)*.35;
     const lm=chain(M,T(0,-(P.drop-.02)*st+lift,.1*st));
     B[id]=mul(lm,about(l[1],chain(RY(side*(P.splay||0)*st),RX(-an+air-1.42*st+(lift?lift*1.5:0)),RZ(side*air*.5))))}
   else if(id===6){const j=e.ck>.5;B[id]=mul(B0,about(l[1],chain(RY(sin(now*(j?10:2.2))*(j?.32:.14)),RZ(.18*sin(now*1.3)))))}
   else B[id]=mul(hd,about(l[1],chain(RZ(side*(-e.bt*.5+e.br*.12-ev.hp*.03+(calm?0:.16*ss(.96,1,sin(now*.83+side*2))*sin(now*28)))),RX(e.bt*.35-clamp(ev.sq*.1,-.4,.4)))))}
  this.B=B;
  // fur inertia
  const vel=[(this.x-this.px)/dt-ev.roll*.9+ev.tw*.35,(e.y+bob-this.pyy)/dt+ev.sq*1.2,(this.z-this.pz)/dt+ev.lean*.8];this.px=this.x;this.pz=this.z;this.pyy=e.y+bob;
  for(let a=0;a<3;a++){const target=clamp(-vel[a]*(a===1?.15:.3),-.6,.6);this.dv[a]+=((target-this.dyn[a])*110-this.dv[a]*9)*dt;this.dyn[a]=clamp(this.dyn[a]+this.dv[a]*dt,-.8,.8)}
  this.pet=Math.max(0,this.pet-dt*.55);this.touch[3]=Math.max(0,this.touch[3]-dt*2.2);
 }
 // eyelid angles in radians above the eye's horizon
 lids(){const b=this.blink,k=calm&&b>9?0:b<.075?b/.075:b<.11?1:b<.27?1-ss(.11,.27,b):0,e=this.e;return[(70-mix(clamp(e.u,-.15,1),1,k)*92)*Math.PI/180,(-74+mix(clamp(e.l,0,1.5),.78,k)*66)*Math.PI/180]}
}
let pets=[],roam=opts.roam!==false,near=false,level=null,inset={top:0,bottom:0,...opts.insets};
const seen=()=>mode===3?pets:[pets[mode]].filter(Boolean);
// ---------- dressing ----------
const itemCache={};let atlas=null;
function itemMesh(P,id){const key=id==='glasses'?id+P.i:id;if(itemCache[key])return itemCache[key];const D=typeof WEAR[id]==='function'?WEAR[id](P):WEAR[id],{pos,tri,grad}=mesher(D.sdf,D.o,D.h,D.n,.002),a=new Float32Array(pos.length*10);
 pos.forEach((p,i)=>a.set([...p,...grad(p),...D.col(p)],i*10));return itemCache[key]={v:vao([[0,3,40,0],[1,3,40,12],[2,4,40,24]],a,new Uint16Array(tri)),n:tri.length}}
function march(P,from,dir){let p=from;for(let i=0;i<60;i++)p=add(p,dir,P.sdf(p)*.8);return p}
// where a thing sits, in the pet's own rest pose; keep = [centre, radius] spots where fur lies flat under it
function wearAt(P,id){const W=P.wear,c=P.hc,F=P.pad;
 if(id==='glasses'){const z=P.eyes[1][2]+P.eye.r*.98;return{m:T(0,P.eye.y+.035,z),hw:1,keep:[]}}
 if(id==='crown'||id==='cap'){const t=march(P,[0,3.6,0],[0,-1,0]),s=W.hat;return{m:chain(T(0,t[1]-(id==='cap'?-.02:.03),0),RZ(-.1),RX(-.06),S(s,s,s)),hw:1,keep:[[[0,t[1],0],id==='cap'?.42:.36]]}}
 const neck=id==='medal'||id==='bowtie',p=neck?march(P,[0,W[id],2],[0,0,-1]):march(P,add(c,W.bowDir,2),W.bowDir.map(x=>-x)),n=P.grad(p),s=neck?W.neckS:W.bowS,face=neck?mul(RX(-Math.asin(clamp(n[1],-.9,.9))),I()):chain(RY(.25),RZ(-.42),RX(-.25));
 return{m:chain(T(...add(p,n,F)),face,S(s,s,s)),hw:ss(P.hw[0],P.hw[1],p[1]),keep:[[p,(id==='medal'?.17:.24)*s]]}}
function stickerPatch(P,i){const[x,y,r,a]=P.spots[i],N=8,v=[],ix=[],c=march(P,[x,y,2],[0,0,-1]),n=P.grad(c),X=nrm(cross([0,1,0],n)),Y=cross(n,X),ca=Math.cos(a),sa=sin(a);
 for(let j=0;j<=N;j++)for(let k=0;k<=N;k++){const u=k/N*2-1,w=j/N*2-1,q0=add(add(add(c,n,.3),X,(u*ca-w*sa)*r),Y,(u*sa+w*ca)*r),q=march(P,q0,n.map(t=>-t)),g=P.grad(q),o=add(q,g,.05);v.push(...o,ss(P.hw[0],P.hw[1],o[1]),...g,u*.5+.5,.5-w*.5);if(j<N&&k<N){const b=j*(N+1)+k;ix.push(b,b+1,b+N+2,b,b+N+2,b+N+1)}}
 return{v:vao([[0,4,36,0],[1,3,36,16],[2,2,36,28]],new Float32Array(v),new Uint16Array(ix)),n:ix.length,keep:[c,r*.9]}}
function stickerAtlas(){const s=256,ids=Object.keys(STICKERS),c=document.createElement('canvas');c.width=s*ids.length;c.height=s;const x=c.getContext('2d');
 ids.forEach((id,i)=>{x.setTransform(s/112,0,0,s/112,i*s+s*6/112,s*6/112);x.lineJoin='round';const o=new Path2D(STICKERS[id][0][0]);x.strokeStyle=x.fillStyle='#fff';x.lineWidth=13;x.stroke(o);x.fill(o);for(const[d,f]of STICKERS[id]){x.fillStyle=f;x.fill(new Path2D(d))}});
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);atlas=t}
function dress(P){const keep=[];P.items=[outfit.head,outfit.neck,outfit.face].filter(Boolean).map(id=>{const w=wearAt(P,id);keep.push(...w.keep);return{id,...w,mesh:itemMesh(P,id)}});
 P.stick=outfit.stickers.map((id,i)=>{P.patches??=[];const p=P.patches[i]??=stickerPatch(P,i);keep.push(p.keep);return{p,k:Object.keys(STICKERS).indexOf(id)}});if(P.stick.length&&!atlas)stickerAtlas();
 const key=JSON.stringify(keep);if(key===P.keepKey)return;P.keepKey=key;
 const H=P.H;for(let i=0;i<P.hairs;i++){const o=i*20;let f=1;for(const[c,r]of keep){const d=Math.hypot(H[o]-c[0],H[o+1]-c[1],H[o+2]-c[2]);if(d<r*1.25)f=Math.min(f,mix(.16,1,ss(r*.85,r*1.25,d)))}H[o+7]=P.L0[i]*f}
 gl.bindBuffer(gl.ARRAY_BUFFER,P.hairBuf);gl.bufferSubData(gl.ARRAY_BUFFER,0,H)}
function drawWear(p){const P=p.P;if(!P.items)return;
 if(P.items.length){const u=G.item.u;gl.useProgram(G.item.p);gl.uniformMatrix4fv(u.uVP,false,cam.VP);gl.uniform3fv(u.uEye,cam.eye);gl.uniform3fv(u.uL,P.light);
  for(const it of P.items){const b=p.B[0].map((x,i)=>mix(x,p.B[1][i],it.hw)),j=clamp(p.ev.hr*.05-p.dyn[0]*.12,-.25,.25);gl.uniformMatrix4fv(u.uM,false,mul(mul(b,it.m),it.id==='glasses'?I():RZ(j)));gl.bindVertexArray(it.mesh.v);gl.drawElements(gl.TRIANGLES,it.mesh.n,gl.UNSIGNED_SHORT,0)}}
 if(P.stick.length){const u=G.stick.u;gl.useProgram(G.stick.p);gl.uniformMatrix4fv(u.uVP,false,cam.VP);gl.uniformMatrix4fv(u.uB,false,[...p.B[0],...p.B[1]]);gl.uniform3fv(u.uEye,cam.eye);gl.uniform3fv(u.uL,P.light);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,atlas);gl.uniform1i(u.uA,0);gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  for(const s of P.stick){gl.uniform2f(u.uK,s.k,Object.keys(STICKERS).length);gl.bindVertexArray(s.p.v);gl.drawElements(gl.TRIANGLES,s.p.n,gl.UNSIGNED_SHORT,0)}gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)}}
// ---------- drawing ----------
let quality=1,thin=1,outfit=tidy(opts.outfit);
const DPR=()=>clamp(devicePixelRatio||1,1.75,2);
function camera(dt){
 const w=cv.clientWidth||1,h=cv.clientHeight||1,d=DPR(),pw=Math.round(w*d),ph=Math.round(h*d);if(cv.width!==pw||cv.height!==ph){cv.width=pw;cv.height=ph}
 const a=w/h,free=Math.max(.2,1-(inset.top+inset.bottom)/h),target=mode===3?Math.max(7.1,8.6*a,4.1*a/free):Math.max(4.6,7.4*a,4.1*a/free);const p=mode<3&&pets[mode],q=near&&p,k=p?14/(14-p.z):1,shot=p&&p.P.shot,full=q?Math.max(shot[2],(shot[1]-shot[0])*a/free)*k:target,ease=calm||!cam.set?1:1-Math.exp(-dt*3);cam.W=mix(cam.W,full,ease);cam.t=mix(cam.t,q?1:0,ease);cam.eye[0]=mix(cam.eye[0],q?(q.B?xf(q.B[1],q.P.hc)[0]:q.x):0,ease);cam.set=1;W=cam.W;
 const H=W/a,D=14,fx=2*D/W,fy=2*D/H,ui=inset.bottom/h,sh=-1+2*ui+mix(.1+3.2/H,p?(3.2-2*shot[0])*k/H:0,cam.t);cam.f=[fx,fy,sh];
 const n=4,f=40;cam.VP=mul([fx,0,0,0,0,fy,0,0,0,-sh,-(f+n)/(f-n),-1,0,0,-2*f*n/(f-n),0],T(-cam.eye[0],-cam.eye[1],-cam.eye[2]))}
const bgNow=[];let bgT=[];
function coatOf(p){const P=p.P,C=COATS[outfit.coat];if(!C)return{a:[1,1,1],b:[1,1,1],tint:P.tint};let[A,B]=C.map(hex);if(P.cy[2]){B=mix3(A,B,.5)}if(P.soft){A=mix3(A,[1,1,1],.3);B=mix3(B,[1,1,1],.2)}
  const M=Math.max(...B);return{a:A.map((x,i)=>x/P.c0[0][i]),b:B.map((x,i)=>x/P.c0[1][i]),tint:B.map(x=>.52+.4*x/M)}}
function common(o,p){const u=o.u,P=p.P;gl.useProgram(o.p);gl.uniformMatrix4fv(u.uVP,false,cam.VP);gl.uniformMatrix4fv(u.uSM,false,SM);gl.uniform1i(u.uSmp,1);if(u.uB)gl.uniformMatrix4fv(u.uB,false,p.B.flat());gl.uniform3fv(u.uEye,cam.eye);gl.uniform3fv(u.uL,P.light);gl.uniform4f(u.uLit,P.key,P.amb,P.rim,P.root);gl.uniform3fv(u.uRimC,COATS[outfit.coat]?[1,.97,.95]:P.rimc);
 gl.uniform1f(u.uT,calm?0:now);gl.uniform1f(u.uIri,p.e.ir);gl.uniform1f(u.uBlush,p.e.bl*.5);{const C=coatOf(p);gl.uniform3fv(u.uTint,C.tint);gl.uniform3fv(u.uCa,C.a);gl.uniform3fv(u.uCb,C.b);gl.uniform2f(u.uCy,P.cy[0],P.cy[1])}gl.uniform1f(u.uFace,1);gl.uniform1f(u.uSoft,P.soft||0);gl.uniform4fv(u.uD,P.rig.flat());{const e=p.e,k=P.eye.r/.2,b=e.br*.055*k,q=e.ba*.09*k,c=e.ck*.055*k;gl.uniform3fv(u.uDo,[0,b,.02*k,0,b+q,.02*k,-.01,c,c*1.1,.01,c,c*1.1,0,-Math.max(0,e.mo)*.4,0]);const on=clamp(Math.max(Math.abs(e.br)*1.1,Math.abs(e.bt)*1.3,e.ba*1.4)-.15);gl.uniform4fv(u.uBr,[-1,1].flatMap((sd,i)=>[P.rig[i][0],P.rig[i][1]+b+(i?q:0),-sd*e.bt*.5,on]))}gl.uniform3f(u.uCheek,P.eye.x*1.45,P.mouth.y-.02,.17);return u}
function hairU(p){const P=p.P,u=common(G.hair,p);gl.uniform3fv(u.uDyn,p.dyn);gl.uniform4fv(u.uTouch,p.touch);gl.uniform3fv(u.uTD,p.td);gl.uniform1f(u.uW,P.w*.5*thin);gl.uniform1f(u.uGloss,P.gloss);gl.uniform1f(u.uPx,W/14/cv.width);gl.uniform1f(u.uFl,p.e.fl);gl.uniform1f(u.uWind,calm?0:1);return u}
let SM=T(0,0,0);
function shadowPass(vis){const l=vis[0].P.light,x=nrm(cross([0,1,0],l)),y=cross(l,x),R=mode===3?4:2.3,c=mode===3?[0,1.5,0]:[vis[0].x,1.5,vis[0].z],f=(v,k)=>[v[0]*k,v[1]*k,v[2]*k,-dot(v,c)*k],a=f(x,1/R),b=f(y,1/R),d=f(l,-1/5);
 SM=[0,1,2,3].flatMap(i=>[a[i],b[i],d[i],i===3?1:0]);
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.fb);gl.viewport(0,0,512,512);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
 for(const p of vis){common(G.depth,p);gl.bindVertexArray(p.P.gl.base);gl.drawElements(gl.TRIANGLES,p.P.gl.n,gl.UNSIGNED_SHORT,0)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
function draw(){
 const vis=seen();if(!vis.length)return;
 shadowPass(vis);gl.viewport(0,0,cv.width,cv.height);gl.clear(gl.DEPTH_BUFFER_BIT);
 gl.disable(gl.DEPTH_TEST);gl.useProgram(G.bg.p);let u=G.bg.u;gl.uniform3fv(u.uC,bgNow.slice(0,5).flat());gl.uniform3fv(u.uSh,bgNow[5]);gl.uniform4f(u.uCam,...cam.eye,0);gl.uniform3fv(u.uF,cam.f);
 const s=new Float32Array(12);vis.forEach((p,i)=>s.set([p.x,p.z,.92*p.P.size,p.hop],i*4));gl.uniform4fv(u.uS,s);const L=vis[0].P.light;gl.uniform2f(u.uLd,L[0],0);gl.uniformMatrix4fv(u.uSM,false,SM);gl.uniform1i(u.uSmp,1);
 gl.bindVertexArray(G.none);gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.DEPTH_TEST);
 const q=quality*(mode===3?.55:1);thin=1/Math.sqrt(q);
 for(const p of vis){const P=p.P;
  common(G.base,p);gl.bindVertexArray(P.gl.base);gl.drawElements(gl.TRIANGLES,P.gl.n,gl.UNSIGNED_SHORT,0);
  gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  hairU(p);
  gl.bindVertexArray(P.gl.hair);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,10,Math.floor(P.hairs*q));
  gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  const E=P.eye,e=p.e,[ua,la]=p.lids(),H=p.B[1];
  [-1,1].forEach((sd,i)=>{const shut=clamp((la-ua+1.1)/1.1),c=add(P.eyes[i],[0,0,-1],E.r*.42*shut*shut),zt=RZ(-sd*(e.t+e.bt*.12)),U=mul(zt,RX(-ua-(i?e.ba*.12:0))),Lo=chain(zt,RX(-la),RZ(Math.PI));
   gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);gl.useProgram(G.eye.p);u=G.eye.u;gl.uniformMatrix4fv(u.uVP,false,cam.VP);gl.uniformMatrix4fv(u.uH,false,H);gl.uniform3fv(u.uEye,cam.eye);gl.uniform3fv(u.uL,P.light);gl.uniform3fv(u.uTint,P.tint);gl.uniform1f(u.uIri,e.ir);gl.uniform1f(u.uK,E.kind);gl.uniform1f(u.uGl,E.glow??1);
   gl.uniform3fv(u.uW,E.white);gl.uniform3fv(u.uI,E.iris);gl.uniform1f(u.uPu,E.pupil*(E.kind?1:e.pu));gl.uniform4f(u.uC,...c,E.r);gl.uniform3fv(u.uG,nrm([p.eye[0]-sd*(E.in||.07),p.eye[1],1]));gl.uniform3fv(u.uUp,xf(U,[0,1,0],0));gl.uniform3fv(u.uLo,xf(Lo,[0,1,0],0));
   gl.bindVertexArray(G.sphere);gl.drawElements(gl.TRIANGLES,G.sn,gl.UNSIGNED_SHORT,0);
   for(const L of[U,Lo]){const m=chain(H,T(...c),L),bs=[];for(let j=0;j<9;j++)bs.push(...m);
    u=common(G.base,p);gl.uniform1f(u.uFace,0);gl.uniform1f(u.uLash,ss(.45,.95,shut));gl.uniformMatrix4fv(u.uB,false,bs);gl.bindVertexArray(P.lid.base);gl.drawElements(gl.TRIANGLES,P.lid.n,gl.UNSIGNED_SHORT,0);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);u=hairU(p);gl.uniform1f(u.uFace,0);gl.uniform1f(u.uFl,0);gl.uniformMatrix4fv(u.uB,false,bs);gl.bindVertexArray(P.lid.hair);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,10,Math.floor(P.lidHairs*q));gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)}});
  drawWear(p);
  {const mn=xf(p.B[1],P.mouthN,0),mw=xf(p.B[1],P.mouthP);if(dot(nrm(mn),nrm(sub(cam.eye,mw)))<.22)continue}
  u=G.mouth.u;gl.useProgram(G.mouth.p);gl.uniformMatrix4fv(u.uVP,false,cam.VP);gl.uniformMatrix4fv(u.uM,false,p.B[1]);gl.uniform3fv(u.uP,P.mouthP);gl.uniform3fv(u.uN,P.mouthN);gl.uniform1f(u.uS,.34);const ms=P.mouth.w/.1;gl.uniform4f(u.uMo,P.mouth.w*Math.max(.3,e.mw),e.mc*(.4+.6*ms),Math.max(0,e.mo)*(.65+.35*ms),P.mouth.th||.0105);gl.uniform1f(u.uSk,e.ma);
  gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);gl.bindVertexArray(G.none);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
 }}
function setBg(){const c=opts.background,b=c?[c,c,c,c,c,'#'+hex(c).map(x=>Math.round(x*140).toString(16).padStart(2,'0')).join('')]:mode===3?[...GROUP_BG,'#6a7a93']:[...PETS[mode].bg,PETS[mode].shc];bgT=b.map(hex);if(!bgNow.length)bgNow.push(...bgT)}
// ---------- touch ----------
const abort=new AbortController(),ptr={down:false,t:9,w:[0,2,0],last:[0,0],moved:0,on:null};
function ray(ev){const r=cv.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width*2-1,y=1-(ev.clientY-r.top)/r.height*2;return nrm([x/cam.f[0],(y-cam.f[2])/cam.f[1],-1])}
function hit(d){let best=null;for(const p of seen()){const m=inv(p.B[0]),o=xf(m,cam.eye),dl=xf(m,d,0),k=len(dl),dd=nrm(dl);let t=9;
  for(let i=0;i<48&&t<24;i++){const q=add(o,dd,t),s=p.P.sdf(q)-.12;if(s<.02){const w=add(cam.eye,d,t/k);if(!best||w[2]>best.w[2])best={p,w};break}t+=Math.max(s*.8,.02)}}return best}
cv.addEventListener('pointerdown',ev=>{cv.setPointerCapture(ev.pointerId);const d=ray(ev),h=hit(d);ptr.down=true;ptr.moved=0;ptr.on=h&&h.p;ptr.last=[ev.clientX,ev.clientY];move(ev)},{signal:abort.signal});
cv.addEventListener('pointermove',move,{signal:abort.signal});
function move(ev){const d=ray(ev),h=hit(d);ptr.t=0;ptr.w=add(cam.eye,d,cam.eye[2]/-d[2]);
  if(!ptr.down)return;const mx=ev.clientX-ptr.last[0],my=ev.clientY-ptr.last[1],l=Math.hypot(mx,my);ptr.moved+=l;ptr.last=[ev.clientX,ev.clientY];
  if(h){h.p.touch=[...h.w,1];if(l>0)h.p.td=mix3(h.p.td,[mx/l,-my/l,0],.4);h.p.pet=Math.min(1,h.p.pet+l*.0035)}}
function up(ev){if(!ptr.down)return;ptr.down=false;if(ptr.moved<10&&ev.type==='pointerup'){
  if(ptr.on){const p=ptr.on;p.wait=2;p.tx=p.x;p.tz=p.z;p.ev.sq-=3;p.doAct(ACTS[4]);opts.onTouch?.(['puff','ears','mint'][pets.indexOf(p)])}
  else if(roam){const d=ray(ev);let t=d[1]<0?-cam.eye[1]/d[1]:30,w=add(cam.eye,d,t),z=clamp(w[2],-3.5,1.2);
    const near=[...seen()].sort((a,b)=>Math.hypot(a.x-w[0],a.z-z)-Math.hypot(b.x-w[0],b.z-z))[0],lim=W/2*(14-z)/14-.9;near.tx=clamp(w[0],-lim,lim);near.tz=z;near.wait=0}}}
cv.addEventListener('pointerup',up,{signal:abort.signal});cv.addEventListener('pointercancel',up,{signal:abort.signal});
// ---------- public surface ----------
let last=0,slow=0,raf=0,dead=false,paused=false;
const wanted=new Map();
function ensure(i){if(pets[i]?.ready)return;build(PETS[i]);const p=new Pet(PETS[i],i);p.ready=true;if(wanted.has('mood'))p.setMood(wanted.get('mood'));pets[i]=p}
function place(){pets.forEach((p,i)=>{if(!p)return;p.x=p.tx=p.px=mode===3?[-2.05,0,2.05][i]:0;p.z=p.tz=p.pz=mode===3?[-.6,.3,-.2][i]:0;p.yaw=0;p.turn=0;p.wait=2.5+i*.7;p.dyn=[0,0,0];p.dv=[0,0,0];p.v=0;p.act=null});setBg()}
function tick(dt){now+=dt;ptr.t+=dt;camera(dt);bgNow.forEach((c,i)=>bgNow[i]=mix3(c,bgT[i],1-Math.exp(-dt*3)));for(const p of seen())p.step(dt);draw()}
function frame(t){raf=0;if(dead||paused||document.hidden)return;const raw=(t-last)/1000;last=t;
  // thin the coat (and widen hairs) when the device cannot hold ~45 fps
  if(raw<.5){if(raw>.024)slow++;else if(slow)slow-=.5;if(slow>24){quality=Math.max(.3,quality*.8);slow=0}}
  tick(clamp(raw,.001,.04));raf=requestAnimationFrame(frame)}
function run(){if(!raf&&!dead&&!paused&&!document.hidden&&G&&seen().length&&!opts.manual)raf=requestAnimationFrame(t=>{last=t;frame(t)})}
const fail=e=>{dead=true;cancelAnimationFrame(raf);opts.onError?.(e instanceof Error?e:Error(e))};
const IDS=['puff','ears','mint'];
// unknown ids are dropped, so an old app never breaks on a newer outfit
function tidy(o){const has=(k,id)=>CATALOG[k].some(x=>x.id===id)?id:null;return{coat:has('coat',o?.coat)||'original',head:has('head',o?.head),neck:has('neck',o?.neck),face:has('face',o?.face),stickers:(Array.isArray(o?.stickers)?o.stickers:[]).filter(x=>has('stickers',x)).slice(0,CATALOG.maxStickers)}}
const api={
 setPet(id){const m=id==='all'?3:IDS.indexOf(id);if(m<0)throw RangeError('Нет питомца '+id);if(dead)return;mode=m;if(!G)return;try{for(const i of m===3?[0,1,2]:[m])ensure(i);for(const p of seen())dress(p.P);place();run()}catch(e){fail(e)}},
 setMood(id){if(!MOODS[id])throw RangeError('Нет состояния '+id);if((wanted.get('mood')||'calm')===id)return;wanted.set('mood',id);level=null;pets.forEach(p=>p?.setMood(id))},
 setLevel(v){level=v==null?null:clamp(+v||0)},
 setOutfit(o){outfit=tidy(o);try{for(const p of seen())dress(p.P)}catch(e){fail(e)}},
 setRoam(on){roam=!!on;pets.forEach(p=>{if(p){p.wait=roam?.8:0;p.tx=p.x;p.tz=p.z}})},
 setClose(on){near=!!on},
 setInsets(v){inset={...inset,...v}},
 pause(){paused=true;cancelAnimationFrame(raf);raf=0},
 resume(){paused=false;run()},
 destroy(){dead=true;cancelAnimationFrame(raf);abort.abort();pets=[];gl?.getExtension('WEBGL_lose_context')?.loseContext()},
 _debug:()=>({pets,cam,ptr,bgNow,bgT,tick,draw,camera,W,setTime:t=>now=t,setQuality:v=>quality=v,quality}),
};
if(!gl)queueMicrotask(()=>fail('WebGL 2 недоступен'));
else{cv.style.touchAction='none';cv.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!dead)fail('Графика остановилась')},{signal:abort.signal});document.addEventListener('visibilitychange',run,{signal:abort.signal});
 // one frame of delay lets the page paint before the coat is grown
 setTimeout(()=>{if(dead)return;try{initGL();if(opts.mood)api.setMood(opts.mood);api.setPet(mode===3?'all':IDS[mode]);if(!dead)opts.onReady?.()}catch(e){fail(e)}},30)}
return api;
}
