// Картинка питомцев: светлое гладкое тело, студийные блики, а пастельный цвет настроения живёт в тенях и по краям,
// будто светит изнутри. Лицо нарисовано прямо на поверхности. Вещи и фоны освещены так же.
/** Столько в единице int16 у моделей и вещей; то же число в art/friends. */
export const FAR = 3.2;
const HEAD = `#version 300 es
precision highp float;precision highp int;
`;
const COMMON = HEAD + `uniform vec3 uPal[3],uOld[3];uniform float uDay,uT;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}
uniform vec3 uLit,uAmb;uniform float uLamp;
float hash3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
`;
const STUDIO = `
// светящаяся панель студии в направлении c
float box(vec3 d,vec3 c,vec2 sz,float soft){vec3 z=normalize(c),x=normalize(cross(vec3(0,1,0),z)),y=cross(z,x);float k=dot(d,z);if(k<=0.)return 0.;vec2 q=abs(vec2(dot(d,x),dot(d,y))/k)-sz+min(sz.x,sz.y)*.8;float l=length(max(q,0.))+min(max(q.x,q.y),0.)-min(sz.x,sz.y)*.8;return smoothstep(soft,-soft*.4,l);}
// большое окно слева сверху, узкая полоса справа, отсвет от пола, полоска сверху; gl — блеск
float panels(vec3 R,float gl){float sf=1.-gl;return box(R,vec3(-.62,.72,.62),vec2(.24,.34),.05+.5*sf*sf)*mix(.25,.92,gl)+box(R,vec3(.98,.2,.35),vec2(.07,.8),.06+.4*sf)*.6*gl*gl+box(R,vec3(.3,-.75,.6),vec2(.8,.12),.25)*.16*gl+box(R,vec3(-.1,.98,.25),vec2(.5,.10),.05)*.6*gl*gl;}
vec3 room(vec3 R){return mix(mix(vec3(.10,.10,.17),vec3(.50,.50,.62),smoothstep(-.4,.9,R.y)),mix(vec3(.86,.85,.91),vec3(1.),smoothstep(-.3,.6,R.y)),uDay)*uAmb;}
// лампочка идеи над головой
vec3 lamplight(vec3 n){return vec3(1.,.80,.42)*uLamp*.24*smoothstep(-.1,1.,n.y);}
`;
const BODY_V = HEAD + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in uvec4 aB;layout(location=3)in vec4 aW;layout(location=4)in float aPart;
uniform mat4 uVP,uB[21];uniform float uFlip,uAir,uPress;uniform vec3 uPoke;uniform float uDent;
out vec3 vB,vN,vW,vS;out float vHead;flat out float vPart;
void main(){vec3 p=aP+aN*uAir,n=aN;vec3 q=aP-uPoke;float e=uDent*exp(-dot(q,q)*13.);p-=n*e;n=normalize(n-(q-n*dot(q,n))*26.*e);
 mat4 m=uB[aB.x]*aW.x+uB[aB.y]*aW.y+uB[aB.z]*aW.z+uB[aB.w]*aW.w;
 vec4 w=m*vec4(p,1.);vN=mat3(m)*n;if(uPress>0.)w.y=max(w.y,.004);w.y*=uFlip;vN.y*=uFlip;vB=aP;vS=aN;vW=w.xyz;vPart=aPart;gl_Position=uVP*w;}`;
const BODY_F = COMMON + STUDIO + `in vec3 vB,vN,vW,vS;flat in float vPart;out vec4 o;
// наклейки: место и 1/размер, нормаль и номер рисунка, «вправо» и свечение. Лежат прямо на коже, поэтому гнутся вместе с ней
uniform vec4 uStickP[10],uStickN[10],uStickX[10];uniform int uSticks,uStickOn;uniform sampler2D uArt;uniform vec2 uArtGrid;uniform float uSpark,uGlass;
uniform vec3 uEye,uGlow,uTouch;uniform vec4 uFlow,uFlowOld,uBall[12];uniform float uBallPart[12];uniform int uBalls;
uniform float uPhase,uPhaseOld,uFront,uRing,uLight,uH,uFlip,uFace,uProp,uTint,uTintOld,uPen;
uniform vec2 uEyes[64],uLips[36];uniform vec4 uLids[2],uLook[2],uBox,uTongue,uLick,uCheek;uniform float uShine[2],uOpen[2];uniform vec3 uBase,uLow,uInk,uBlush,uRouge;uniform float uGloss,uMouth,uTear;
float ell(vec2 p,vec2 r){float k=length(p/r),g=length(p/(r*r));return g<1e-4?-min(r.x,r.y):k*(k-1.)/g;}
float seg(vec2 p,vec2 a,vec2 b){vec2 e=b-a,w=p-a;return length(w-e*clamp(dot(w,e)/max(dot(e,e),1e-9),0.,1.));}
/** Расстояние до замкнутого контура; если он схлопнулся в линию, получается ровный штрих. */
#define POLY(NAME,ARR) float NAME(vec2 p,int from,int n){float d=1e9,s=1.;for(int i=0,j=n-1;i<n;j=i,i++){vec2 a=ARR[from+i],b=ARR[from+j],e=b-a,w=p-a,q=w-e*clamp(dot(w,e)/max(dot(e,e),1e-9),0.,1.);d=min(d,dot(q,q));bvec3 c=bvec3(p.y>=a.y,p.y<b.y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;}return s*sqrt(d);}
POLY(eyeD,uEyes)
POLY(lipD,uLips)
vec3 blend(vec3 c[3],vec4 fl,float ph,vec3 n){
 vec3 q=vB-uGlow;float w=sin(vB.x*1.7+uT*.19)*sin(vB.y*1.5-uT*.15);
 float s=5.*(fl.x*vB.y/uH*.8+fl.y*length(q)*.45)+fl.z*atan(vB.x,vB.z)-ph+w*.7+n.x*1.1+n.y*.7;
 return mix(mix(c[0],c[1],smoothstep(.1,.9,.5+.5*sin(s))),c[2],smoothstep(.35,.95,.5+.5*sin(s*.63+1.9-n.x*.9)));}
vec4 sticker(float id,vec2 u,vec2 a,vec2 b){if(max(abs(u.x-.5),abs(u.y-.5))>.495)return vec4(0.);return textureGrad(uArt,(vec2(mod(id,uArtGrid.x),floor(id/uArtGrid.x))+u)/uArtGrid,a/uArtGrid,b/uArtGrid);}
void main(){
 vec3 N=normalize(vN),V=normalize(uEye-vW),up=vec3(1,uFlip,1),n=N*up;float nv=clamp(dot(N,V),0.,1.),fr=pow(1.-nv,2.2),f5=pow(1.-nv,5.);
 float gd=length(vB-uGlow),k=smoothstep(uFront,uFront-.7,gd),edge=smoothstep(.45,0.,abs(gd-uFront+.2))*step(uFront,3.);
 vec3 tone=mix(blend(uOld,uFlowOld,uPhaseOld,n),blend(uPal,uFlow,uPhase,n),k);float tint=mix(uTintOld,uTint,k);
 // соседние части отбрасывают мягкую тень: рука видна на фоне живота
 float oc=0.;for(int i=0;i<uBalls;i++){if(abs(uBallPart[i]-vPart)<.5)continue;vec3 d=uBall[i].xyz-vW*up;float l=length(d),q=clamp(uBall[i].w/l,0.,1.1);oc+=q*q*q*smoothstep(-.35,.9,dot(n,d/l));}
 oc+=.45*smoothstep(.5,0.,abs(vW.y))*clamp(.5-.5*n.y,0.,1.);oc=1.-exp(-oc*1.15);
 float key=smoothstep(-.75,.95,dot(n,normalize(vec3(-.5,.75,.62)))),sky=.5+.5*n.y;
 // цвет прячется в тени и у краёв, лоб и щёки остаются белыми
 float where=clamp(.30+.75*(1.-key)+.55*fr+.35*oc,0.,1.25);
 vec3 own=mix(uLow,uBase,uProp>.5?1.:smoothstep(.15,1.5,vB.y)),white=own*mix(vec3(.92,.92,.95),vec3(.965,.965,.975),uDay),c=mix(white,tone,clamp(tint*where*(1.+uProp),0.,.95));
 vec3 shade=mix(mix(vec3(.66,.67,.76),vec3(.80,.80,.87),uDay),tone,.08+.75*tint);if(uProp<.5)shade=mix(shade,vec3(.90,.83,.84),clamp((.97-own.g)*18.,0.,1.)*clamp((own.r-own.b+.03)*20.,0.,1.)*.8*uDay);
 c*=mix(shade,vec3(1.),key*.8+.2*sky);c*=mix(vec3(1.),mix(vec3(.62,.62,.72),tone,.1+.4*tint),oc*.75);
 c=mix(c,c*mix(vec3(1.),tone,.55)+.02,edge*.7);
 // свет в груди дышит вместе с голосом
 float lamp=exp(-gd*gd*5.5)*min(uLight,1.2);c=mix(c,mix(tone,vec3(1.,.97,.9),.25),lamp*.55*(.4+.6*nv)*(1.-uProp));
 float tr=length(vB-uTouch);c=mix(c,tone,smoothstep(.2,0.,abs(tr-uRing*1.9))*exp(-uRing*1.6)*step(uRing,3.)*.7);
 float glow=0.;if(uSticks>0){vec3 sn=normalize(vS),gx=dFdx(vB),gy=dFdy(vB);for(int i=0;i<uSticks;i++){vec4 P=uStickP[i],D=uStickN[i],X=uStickX[i];vec3 d=vB-P.xyz;float f=dot(sn,D.xyz);if(dot(d,d)*P.w*P.w>.62||f<.1)continue;
  vec3 Y=-cross(D.xyz,X.xyz);vec2 u=vec2(dot(d,X.xyz),dot(d,Y))*P.w+.5,a=vec2(dot(gx,X.xyz),dot(gx,Y))*P.w,b=vec2(dot(gy,X.xyz),dot(gy,Y))*P.w;f=smoothstep(.1,.3,f);
  vec4 t=sticker(D.w,u,a,b)*f;c*=1.-.3*sticker(D.w,u+vec2(-.008,-.028),a,b).a*(1.-t.a)*f;c=c*(1.-t.a)+t.rgb*mix(.84,1.,key);glow=mix(glow,X.w,t.a);
  if(i==uStickOn){vec2 q=u-.5;float l=length(q),w=length(a)+length(b);c=mix(c,mix(vec3(.05,.35,.52),vec3(1.),step(.5,own.g)<.5?1.:0.),smoothstep(w,0.,abs(l-.60)-.012)*smoothstep(-.1,.1,sin(atan(q.y,q.x)*12.+uT*2.))*f*.9);}}}
 vec3 skin=c;
 // лицо лежит на поверхности
 float ink=0.;if(uFace>.5&&vB.z>.05&&vPart<.5){vec2 p=vB.xy;
  vec2 cq=(p-vec2(uCheek.x*sign(p.x)+uBox.x*.5,uCheek.y))/uCheek.z;cq.x/=uBlush.x;float cl=length(cq),ch=mix(exp(-cl*cl*1.2),smoothstep(1.12,.82,cl),uBlush.y);c=mix(c,uRouge*mix(.82,1.,max(own.g,1.-uBlush.y)),min(ch*clamp(uCheek.w,0.,1.3)*mix(.55,.92,uBlush.y),.92));
  if(uBlush.z>0.){vec2 h=cq-vec2(0.,.12);h=vec2(abs(h.x)-.42,h.y);float d=min(length(h),length(cq+vec2(0.,.3)));c=mix(c,c*vec3(.80,.52,.52),smoothstep(.15,.09,d)*.75);} // веснушки
  float px=clamp(fwidth(p.x)+fwidth(p.y),1e-4,.03)*.6;
  for(int i=0;i<2;i++){vec4 e=uLook[i];vec2 q=p-e.xy;if(abs(q.x)>e.z*2.6||abs(q.y)>e.w*2.4+e.z)continue;
   float d=eyeD(p,i*32,32);vec4 l=uLids[i];if(abs(l.z-l.x)>e.z*.3)d=min(d,seg(p,l.xy,l.zw)+uPen*.12);float a=smoothstep(px,-px,d-uPen);
   vec2 g=q/e.zw;float s=smoothstep(.42,.30,length(g-vec2(-.30,.36)))+smoothstep(.22,.14,length(g-vec2(.34,-.38)));
   c=mix(c,mix(mix(uInk,vec3(.045,.04,.06),uOpen[i]),vec3(1.),min(s,1.)*uShine[i]),a);ink=max(ink,a*(1.-.6*s*uShine[i]));}
  if(uTear>.01)for(int i=0;i<2;i++){vec4 e=uLook[i];float k=fract(uT*.45+float(i)*.37),out1=i==0?-1.:1.;{float b=seg(p,vec2(e.x-out1*e.z*.7,e.y+e.w*2.25),vec2(e.x+out1*e.z*.8,e.y+e.w*1.7))-uPen*.75;c=mix(c,uInk,smoothstep(px,-px,b)*uTear*.85);}vec2 q=p-vec2(e.x+out1*e.z*(.55+.25*k),e.y-e.w*(1.15+2.6*k*k));float r=e.z*.66*smoothstep(0.,.25,k);q.y=q.y>0.?q.y*.6:q.y;float d=length(q)-r,a=smoothstep(px,-px,d)*uTear*smoothstep(1.,.85,k);c=mix(c,vec3(.50,.76,1.),a);c=mix(c,vec3(1.),a*smoothstep(r*.45,r*.2,length(q-vec2(-r*.3,r*.2))));}
  vec2 m=p-uBox.xy;if(abs(m.x)<uBox.z&&abs(m.y)<uBox.w+uLick.w){
   float d=lipD(p,0,36),a=smoothstep(px,-px,d-uPen)*uMouth,in1=smoothstep(px,-px,d+uPen*.25);vec2 tq=p-uTongue.xy;float t=smoothstep(px,-px,ell(tq,uTongue.zw))*in1;
   if(uLick.w>uPen*.5){vec2 lq=p-uLick.xy;float r=uLick.z,ld=length(vec2(lq.x,min(0.,lq.y+max(uLick.w-r,0.))))-r;ld=max(ld,lq.y);float la=smoothstep(px,-px,ld-uPen*.6);c=mix(c,vec3(.045,.04,.06),la);c=mix(c,vec3(1.,.70,.72),smoothstep(px,-px,ld+uPen*.6));c=mix(c,vec3(.80,.42,.47),smoothstep(px,-px,seg(lq,vec2(0.),vec2(0.,-uLick.w*.5))-uPen*.3)*la);}
   c=mix(c,mix(mix(uInk,vec3(.045,.04,.06),smoothstep(-uPen*.2,-uPen*.9,d)),vec3(1.,.70,.72),t),a);ink=max(ink,a);}}
 c=c*mix(uAmb,uLit,key)+lamplight(n)*(.4+own);
 vec3 R=reflect(-V,N)*up;c=mix(c,mix(room(R),tone,.08+.5*tint),(.04+.5*f5)*(1.-ink*.5)*mix(.35,1.,uGloss));
 c+=(1.02-c)*clamp(panels(R,uGloss),0.,1.)*mix(.6,1.,uDay)*(1.-oc*.6)*(1.-ink*.9);
 // перламутр по самому краю
 vec3 film=.5+.5*cos(6.283*(vec3(0.,.33,.67)+fr*1.1+n.y*.35+uT*.03));c+=(film-.5)*fr*(.05+.05*tint);
 c=mix(c,skin*1.12,glow*(1.-uDay)*(1.-ink)*.9);c=mix(c,uBase*1.06,uSpark);
 c+=(hash(gl_FragCoord.xy)-.5)/200.;
 if(uGlass>.5){float q=clamp(.10+fr*.75+panels(R,1.)*.8,0.,1.);o=vec4(clamp(mix(c,film*.35+.65,.5),0.,1.)*q,q);return;}
 float a=uFlip<0.?mix(.42,.30,uDay)*exp(vW.y*1.6):1.;o=vec4(clamp(c,0.,1.)*a,a);}`;
const QUAD_V = HEAD + `layout(location=0)in vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,.9999,1);}`;
const SKY_F = COMMON + `in vec2 v;out vec4 o;uniform float uK,uAspect,uFloor,uLight,uPan;uniform vec3 uWall[2],uGround,uKey,uSky,uFx;
vec3 agx(vec3 c){c=mat3(.842479,.0423282,.0423757,.0784336,.8784686,.0784336,.0792237,.0791661,.879143)*c;c=clamp((log2(max(c,1e-6))+12.47393)/16.5,0.,1.);vec3 a=c*c,b=a*a;c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;c=pow(max(c,0.),vec3(1.24));c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.34);
 return clamp(mat3(1.196879,-.0528969,-.0529716,-.0980209,1.1519031,-.0980435,-.0990297,-.0989612,1.1510737)*c,0.,1.);}
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fbm(vec2 p){return ns(p)*.55+ns(p*2.1+3.)*.28+ns(p*4.3+7.)*.17;}
// нерезкий пейзаж. P: x вправо, y вверх, пол встречает стену у y = −.85
vec3 scene(float fx,vec2 P,vec3 c){
 if(fx<.5)return c;
 if(fx<1.5){ // снегопад
  for(int i=0;i<3;i++){float f=float(i),h=-.30-.17*f+.10*sin(P.x*(1.2+f*.5)+f*2.1)+.04*sin(P.x*3.1+f);c=mix(c,mix(vec3(.42,.60,.80),vec3(.74,.85,.94),f*.5),smoothstep(.05,-.05,P.y-h));}
  return c;}
 if(fx<2.5){ // ночь: луна, звёзды, сияние
  vec2 m=P-vec2(-.66,.26);float r=length(m);c+=vec3(1.9,1.85,1.6)*smoothstep(.135,.118,r)*(.55+.55*fbm(P*11.))+vec3(.05,.07,.13)*exp(-r*3.2);
  vec2 g=P*13.;vec2 id=floor(g);float s=h1(id);vec2 o2=vec2(h1(id+3.),h1(id+7.))*.6+.2;c+=step(.80,s)*smoothstep(.11,0.,length(fract(g)-o2))*(.35+.65*sin(uT*(1.+2.*s)+s*40.)*.5+.3)*vec3(.7,.8,1.)*smoothstep(-.6,.0,P.y);
  float a=P.y-.12-.16*sin(P.x*1.7+uT*.12)-.08*fbm(vec2(P.x*2.+uT*.08,1.));c+=(vec3(.02,.30,.20)*exp(-pow(max(a,0.)*3.4,2.))+vec3(.12,.04,.26)*exp(-pow((a-.22)*4.,2.)))*smoothstep(-.10,.06,a)*(.5+.6*fbm(vec2(P.x*7.+uT*.15,2.)));
  float h=-.62+.09*sin(P.x*1.6+1.)+.03*sin(P.x*4.);return mix(c,vec3(.012,.034,.066),smoothstep(.04,-.04,P.y-h));}
 if(fx<3.5){ // закат
  vec2 m=P-vec2(-.52,-.40);float r=length(m);c+=vec3(1.7,.80,.30)*smoothstep(.27,.235,r)+vec3(.55,.20,.05)*exp(-r*2.2);
  float cl=smoothstep(.52,.78,fbm(vec2(P.x*1.1+uT*.01,P.y*4.6)));c=mix(c,vec3(.95,.32,.30),cl*.55*smoothstep(-.7,.1,P.y));
  for(int i=0;i<2;i++){float f=float(i),h=-.56-.15*f+.08*sin(P.x*(1.4+f)+f*3.);c=mix(c,mix(vec3(.30,.10,.20),vec3(.17,.06,.14),f),smoothstep(.035,-.035,P.y-h));}return c;}
 if(fx<4.5){ // поляна
  float cl=smoothstep(.50,.72,fbm(vec2(P.x*1.3-uT*.012,P.y*2.3+4.)));c=mix(c,vec3(2.3,2.35,2.4),cl*.85*smoothstep(-.35,.1,P.y));
  for(int i=0;i<3;i++){float f=float(i),h=-.36-.15*f+.10*sin(P.x*(1.1+f*.4)+f*1.8+.4);c=mix(c,mix(vec3(.20,.46,.30),vec3(.13,.36,.07),f*.5)*(.85+.3*fbm(P*vec2(5.,9.)+f)),smoothstep(.04,-.04,P.y-h));}return c;}
 // праздник: гирлянды и огни
 for(int i=0;i<16;i++){float f=float(i);vec2 p=vec2(h1(vec2(f,1.))*3.6-1.8,h1(vec2(f,2.))*1.7-.95)+.03*vec2(sin(uT*.4+f),cos(uT*.33+f*2.));float r=.07+.10*h1(vec2(f,3.));vec3 k=f<5.?vec3(2.4,1.5,.4):f<10.?vec3(2.4,2.1,1.9):vec3(.9,.45,1.8);c=mix(c,k,.34*smoothstep(r,r-.035,length(P-p)));}
 float g=P.y-.50+.16*cos(mod(P.x+.6,1.2)*5.236-3.1416)*-.6;float tx=fract(P.x*5.)-.5;c=mix(c,h1(vec2(floor(P.x*5.),5.))<.5?vec3(2.4,1.7,.35):vec3(2.6,2.5,2.4),smoothstep(.012,-.012,max(abs(tx)*.36+(-g)*1.05-.15,g)));return c;}
// снег в воздухе
vec3 air(float fx,vec2 P,vec3 c){if(fx>.5&&fx<1.5)for(int i=0;i<4;i++){float f=float(i),z=5.5-f*1.15;vec2 p=P*z+vec2(sin(uT*.5+f*2.+P.y*2.)*.25+f*3.7,uT*(.55+.18*f));vec2 id=floor(p);vec2 e=vec2(h1(id+f),h1(id+f+9.))*.6+.2;c+=vec3(.9)*smoothstep(.10+.025*f,.02,length(fract(p)-e))*step(.55,h1(id+f+4.))*.55;}return c;}
void main(){vec2 p=vec2((v.x-.5)*uAspect,v.y);vec3 a=mix(uOld[0],uPal[0],uK),d=mix(uOld[2],uPal[2],uK);float t=uT*.09,line=uFloor+.10;
 vec2 P=vec2(p.x*3.-uPan*1.2,(p.y-line)*2.7-.85);float plain=1.-mix(step(.5,uFx.x),step(.5,uFx.y),uFx.z);
 vec3 back=mix(uWall[1],uWall[0],smoothstep(-1.05,.9,P.y+P.x*.12));back=mix(scene(uFx.x,P,back),scene(uFx.y,P,back),uFx.z);
 float near=smoothstep(line,uFloor-.05,v.y),pool=exp(-dot(p*vec2(1.6,0.),p*vec2(1.6,0.))*2.);vec3 ground=uGround*(uKey*.24*.62*mix(.75,1.,near*pool)+uSky*1.15);
 vec3 c=agx(mix(back,ground,smoothstep(line+mix(.012,.07,plain),line-mix(.012,.07,plain),v.y)));
 // отсвет настроения на стене
 float s1=exp(-pow(length((p-vec2(-.42+.04*sin(t),uFloor+.20))/vec2(.40,.34)),2.)),s2=exp(-pow(length((p-vec2(.44+.04*cos(t*1.3),uFloor+.42))/vec2(.40,.42)),2.));
 float glow=mix(.16,.26,plain)*mix(.35,1.,uDay);c=mix(c,a,s1*glow);c=mix(c,d,s2*glow);
 c=mix(air(uFx.x,P,c),air(uFx.y,P,c),uFx.z);
 o=vec4(c+(hash(gl_FragCoord.xy)-.5)/160.,1.);}`;
const FLOOR_V = HEAD + `layout(location=0)in vec2 a;uniform mat4 uVP;out vec3 w;void main(){w=vec3(a.x*6.,0.,a.y*6.);gl_Position=uVP*vec4(w,1.);}`;
const FLOOR_F = COMMON + `in vec3 w;out vec4 o;uniform vec4 uBall[12];uniform int uBalls;uniform float uK,uLight;
void main(){vec3 a=mix(uOld[0],uPal[0],uK),d2=mix(uOld[2],uPal[2],uK);float s=0.;vec3 g=vec3(0.);for(int i=0;i<uBalls;i++){vec3 d=uBall[i].xyz-w;float l=length(d),q=min(uBall[i].w/l,1.);s+=q*q*q*max(d.y/l,0.)*.7;g+=mix(a,d2,smoothstep(-.4,.4,w.x-uBall[i].x))*q*q*.10;}
 s=1.-exp(-s*1.6);vec3 c=g*g*(1.3+.6*uLight)*(1.-.6*s);float al=mix(s*.6,s*.46,uDay);o=vec4(mix(c*.3,mix(vec3(.16,.20,.36),mix(a,d2,.5),.2)*al,uDay),al);}`;

// вещь сидит на трёх костях корпуса; mt: 0 ткань, .25 кожа, .5 пластик и наклейка, .75 светится, 1 металл
const ITEM_V = HEAD + `layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;layout(location=3)in vec4 bw;uniform mat4 uB[3],uVP;uniform vec4 uCloth;uniform float uT,uFlip;out vec3 w,n,q;out vec4 k;out float mt;
void main(){q=a.xyz*${FAR};mat4 M=uB[0]*bw.x+uB[1]*bw.y+uB[2]*bw.z;vec3 p=q,m=normalize(b.xyz);if(uCloth.w>0.){float W=c.w*c.w;p+=W*(uCloth.xyz+m*.02*sin(uT*2.3+p.y*11.+p.x*4.5)+vec3(0.,0.,-.024*sin(uT*1.4+p.x*3.5)));}
 n=mat3(M)*m;w=(M*vec4(p,1.)).xyz;w.y=max(w.y,.008)*uFlip;n.y*=uFlip;k=vec4(c.rgb,a.w);mt=b.w;gl_Position=uVP*vec4(w,1.);}`;
const ITEM_F = COMMON + STUDIO + `uniform vec3 uEye;uniform sampler2D uAtlas;uniform vec2 uStick;uniform float uAlpha,uFlip;in vec3 w,n,q;in vec4 k;in float mt;out vec4 o;
void main(){vec3 up=vec3(1,uFlip,1),V=normalize(uEye-w),N=normalize(n);if(dot(N,V)<0.)N=-N;vec3 m=N*up,R=reflect(-V,N)*up,c=k.rgb;float ao=k.a,nv=max(dot(N,V),0.),f5=pow(1.-nv,5.);
 if(uStick.y>0.){vec4 t=texture(uAtlas,vec2((clamp(k.x,.004,.996)+uStick.x)/uStick.y,k.y));if(t.a<.5)discard;c=t.rgb/max(t.a,.01);}
 float key=smoothstep(-.75,.95,dot(m,normalize(vec3(-.5,.75,.62)))),light=mix(.66,1.06,key*.8+.2*(.5+.5*m.y))*mix(.5,1.,ao);vec3 tint=mix(uAmb,uLit,key),l=c*light*tint;
 if(uAlpha>0.){float g=panels(R,1.);o=vec4(mix(l,vec3(1.),clamp(g+f5*.6,0.,1.)),clamp(pow(uAlpha,1.7)+f5*.5+g*.6,0.,1.));return;}
 if(mt>.9){vec3 e=mix(vec3(.52),vec3(1.22),smoothstep(-.7,.75,R.y+.35*sin(R.x*5.)))*tint;l=c*e*mix(.45,1.,ao)+panels(R,.9)*mix(c,vec3(1.),.6)*.85*ao;}
 else if(mt>.65)l=mix(c,vec3(1.),.18);
 else if(mt>.4)l+=(1.-l)*clamp(panels(R,.85)*.8+f5*.35,0.,1.)*ao;
 else if(mt>.15)l+=(1.-l)*(panels(R,.45)*.55+f5*.12)*ao;
 else l+=c*pow(1.-nv,2.5)*.35*ao;
 l+=lamplight(m)*(.3+c);float a=uFlip<0.?mix(.42,.30,uDay)*exp(w.y*1.6):1.;o=vec4(clamp(l,0.,1.)*a,a);}`;

export function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const { name, type } = gl.getActiveUniform(p, i), l = gl.getUniformLocation(p, name); u[name.replace('[0]', '')] = (v) => { const a = v.length !== undefined ? v : [v]; if (!a.length) return; /* нечего рисовать: Safari на пустой список ругается каждый кадр */ type === gl.FLOAT ? gl.uniform1fv(l, a) : type === gl.FLOAT_VEC2 ? gl.uniform2fv(l, a) : type === gl.FLOAT_VEC3 ? gl.uniform3fv(l, a) : type === gl.FLOAT_VEC4 ? gl.uniform4fv(l, a) : type === gl.FLOAT_MAT4 ? gl.uniformMatrix4fv(l, false, a) : gl.uniform1i(l, a[0]); }; }
  return { p, set(o) { for (const k in o) u[k]?.(o[k]); } };
}
export const programs = (gl) => ({ body: program(gl, BODY_V, BODY_F), sky: program(gl, QUAD_V, SKY_F), floor: program(gl, FLOOR_V, FLOOR_F), item: program(gl, ITEM_V, ITEM_F) });
