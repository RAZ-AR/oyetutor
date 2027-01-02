// Картинка монстров: свет, кожа, шерсть, глаза, рот, сцена. Движение и кости — в monsters.js.
export const LIGHT = `
uniform vec3 uEye,uKey,cKEY,cL,cR,uSkyA,uSkyB,uBounce;uniform mat4 uSM;uniform sampler2DShadow uShadow;uniform float uT,uExp;
const vec3 RIML=vec3(-.66,.60,.45),RIMR=vec3(.72,.58,.38);
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float pcf(vec3 q,float j,float r){float s=0.,a=j*6.283;for(int i=0;i<8;i++){float k=a+float(i)*2.4,d=r*sqrt((float(i)+.5)/8.);s+=texture(uShadow,vec3(q.xy+vec2(cos(k),sin(k))*d,q.z));}return s/8.;}
float shadow(vec3 w,vec3 n,float j,float r){vec3 q=(uSM*vec4(w+n*.020,1.)).xyz*.5+.5;q.z-=.006;return pcf(q,j,r);}
// листва за окном: мягкие пятна света ползут по полу, стене и по самому монстру
float leaves(vec3 w){vec3 x=normalize(cross(vec3(0,0,1),uKey)),y=cross(uKey,x);vec2 p=vec2(dot(w,x),dot(w,y))*1.0;p+=.05*vec2(sin(uT*.7+p.y*2.),cos(uT*.53+p.x*2.3));
 float a=ns(p*2.3+vec2(uT*.05,3.))*.6+ns(p*4.9+vec2(7.-uT*.09,uT*.06))*.4;return smoothstep(.34,.62,a);}
vec3 sky(vec3 n){float f=.5+.5*dot(n,vec3(-.62,-.70,.35));return mix(uSkyA,uSkyB,f)*mix(.72,1.15,.5+.5*n.z)+uBounce*max(0.,.15-n.z);}
// что отражается: окно с переплётом слева сверху, тёплый пол, полоски контрового света
vec3 WX(){return normalize(cross(vec3(0,0,1),uKey));}
float window(vec3 R,float rough){vec3 k=normalize(uKey*vec3(1.,1.25,.9)+vec3(0.,-.15,0.)),x=normalize(cross(vec3(0,0,1),k)),y=cross(k,x);float f=dot(R,k);if(f<=0.)return 0.;vec2 q=vec2(dot(R,x),dot(R,y))/f;float e=.02+rough;vec2 b=smoothstep(vec2(.42+e),vec2(.42-e),abs(q));float bar=1.-(1.-rough*2.)*max(smoothstep(.045+e*.5,.045-e*.5,abs(q.x)),smoothstep(.045+e*.5,.045-e*.5,abs(q.y)));return b.x*b.y*clamp(bar,0.,1.);}
vec3 env(vec3 R,float rough){vec3 c=sky(R)*(.6+.6*smoothstep(-.2,.6,R.z));c=mix(c,uBounce*2.6,smoothstep(.05,-.45,R.z)*.7);c+=cKEY*.9*window(R,rough)/(1.+rough*9.);c+=cL*.35*smoothstep(.72+rough*-.3,.95,dot(R,RIML))+cR*.35*smoothstep(.72+rough*-.3,.95,dot(R,RIMR));return c;}
vec3 agx(vec3 c){c=mat3(.842479,.0423282,.0423757,.0784336,.8784686,.0784336,.0792237,.0791661,.879143)*(c*uExp);c=clamp((log2(max(c,1e-6))+12.47393)/16.5,0.,1.);vec3 a=c*c,b=a*a;c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;c=pow(max(c,0.),vec3(1.24));c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.34);
 return clamp(mat3(1.196879,-.0528969,-.0529716,-.0980209,1.1519031,-.0980435,-.0990297,-.0989612,1.1510737)*c,0.,1.);}
`;
export const MOUTH = `
// Рот — контур на морде. uMa: полуширина, изгиб, верх, низ · uMb: форма верха и низа, перекос, сдвиг · uMc: зубы верх/низ, язык, язык наружу · uMk: K, высота, трубочка, просадка челюсти
uniform vec4 uMa,uMb,uMc,uMk;uniform float uFit[8];
float bow(float x,float k){return pow(max(1.-pow(abs(x),k),0.),1./k);}
vec2 lips(float X){float x=clamp((X-uMb.w)/uMa.x,-1.,1.),m=uMa.y*(x*x-.4)+uMb.z*x;return vec2(m+uMa.z*bow(x,uMb.x),m-uMa.w*bow(x,uMb.y));}
float mouthD(vec2 q){float X=q.x-uMb.w,c=abs(X)-uMa.x;vec2 e=lips(sign(X)*uMa.x+uMb.w);float corner=length(vec2(c,q.y-e.x));if(c>=0.)return corner;
 float h=uMk.x*.01;vec2 L=lips(q.x),D=(lips(q.x+h)-lips(q.x-h))/(2.*h);float a=(q.y-L.x)/sqrt(1.+D.x*D.x),b=(L.y-q.y)/sqrt(1.+D.y*D.y),d=max(a,b);return d>0.?min(d,corner):d;}
float fitY(vec2 q){vec2 p=clamp(q/uMk.x,vec2(-1.35,-1.2),vec2(1.35,.75));float a=p.x*p.x,z=p.y;return uFit[0]+uFit[1]*a+uFit[2]*z+uFit[3]*z*z+uFit[4]*a*z+uFit[5]*a*a+uFit[6]*z*z*z+uFit[7]*a*z*z;}
vec3 fitN(vec2 q){float e=uMk.x*.05;return normalize(vec3(fitY(q+vec2(e,0))-fitY(q-vec2(e,0)),-2.*e,fitY(q+vec2(0,e))-fitY(q-vec2(0,e))));}
`;
export const WARP = MOUTH + `
uniform mat4 uB[48];uniform vec4 uEy[3];uniform vec3 uBr[3];uniform vec2 uCheek;uniform vec4 uPress;uniform vec3 uPressN,uBelly;uniform vec4 uBellyC;uniform int uNE;uniform float uJawR;
// мимика до костей: брови, щёки, челюсть, губы трубочкой, живот
vec3 face(vec3 p){float f=smoothstep(.0,-.09,p.y);vec3 o=p;
 for(int i=0;i<uNE;i++){vec3 d=p-uEy[i].xyz;float r=uEy[i].w,X=d.x/(1.35*r),Z=(d.z-1.45*r)/(.75*r),k=exp(-X*X*X*X-Z*Z)*f;o.z+=k*r*(.80*uBr[i].x-.42*uBr[i].y*X);o.y-=k*r*.16*max(-uBr[i].x,0.);}
 float dz=p.z-uMk.y;vec2 K=vec2(uMk.x);
 for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec2 e=(vec2(p.x,dz)-vec2(s*1.02,.42)*K)/(vec2(.46,.40)*K);o+=exp(-dot(e,e))*f*(i==0?uCheek.x:uCheek.y)*uMk.x*vec3(s*.07,-.15,.16);}
 float j=smoothstep(.02*uMk.x,-.16*uMk.x,dz-uMa.y*(min(1.,p.x*p.x/(uMa.x*uMa.x))-.4))*smoothstep(-uJawR,-uJawR*.42,dz)*(1.-smoothstep(1.05,2.0,abs(p.x)/uMk.x))*f;o.z-=j*uMk.w;o.y+=j*uMk.w*.18;
 vec2 e=vec2(p.x-uMb.w,dz)/uMk.x;o.y-=uMk.z*uMk.x*.22*exp(-dot(e,e)*5.)*f;
 vec3 b=p-uBellyC.xyz;o+=uBelly*exp(-dot(b,b)/uBellyC.w);
 b=p-uPress.xyz;float d2=dot(b,b);o+=uPressN*uPress.w*exp(-d2/.012)-.5*normalize(b+uPressN*.12)*uPress.w*(d2/.028)*exp(-d2/.02);
 return o;}
mat4 bones(uvec4 b,vec4 w){return uB[b.x]*w.x+uB[b.y]*w.y+uB[b.z]*w.z+uB[b.w]*w.w;}
`;
// общая отделка: кожа, губы, веки, рога, зубы
const SKIN = LIGHT + `
float hN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=i.xy+i.z*vec2(37.,17.),b=a+vec2(37.,17.);return mix(mix(mix(h1(a),h1(a+vec2(1,0)),f.x),mix(h1(a+vec2(0,1)),h1(a+1.),f.x),f.y),mix(mix(h1(b),h1(b+vec2(1,0)),f.x),mix(h1(b+vec2(0,1)),h1(b+1.),f.x),f.y),f.z);}
// бугорки: ячейки кожи ящерицы и поры
float bumps(vec3 q){vec3 p=q*uSkin.x-.5,i=floor(p),f=fract(p);float d=9.;for(int x=0;x<=1;x++)for(int y=0;y<=1;y++)for(int z=0;z<=1;z++){vec3 g=vec3(x,y,z),o=vec3(h1(i.xy+g.xy+(i.z+g.z)*19.),h1(i.yz+g.yz+(i.x+g.x)*23.),h1(i.zx+g.zx+(i.y+g.y)*29.));d=min(d,length(g+(o-.5)*.6-f));}return 1.-smoothstep(.05,.75,d);}
vec3 relief(vec3 N,vec3 w,float h,float k){vec3 a=dFdx(w),b=dFdy(w),r1=cross(b,N),r2=cross(N,a);float D=dot(a,r1);vec3 g=sign(D)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(D)*N-k*g);}
float ggx(float nh,float r){float a=r*r,a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.14*d*d);}
vec3 lit(vec3 c,vec3 N,vec3 V,vec3 w,float ao,float rough,float spec,float sss,float j){
 float d=dot(N,uKey),sh=shadow(w,N,j,.010)*mix(.45,1.,leaves(w)),nv=max(dot(N,V),0.);vec3 h=normalize(V+uKey);
 // свет заходит под кожу: граница тени теплее и мягче
 vec3 wr=clamp((vec3(d)+sss*vec3(.55,.28,.22))/(1.+sss*vec3(.55,.28,.22)),0.,1.);vec3 shc=mix(vec3(sh),pow(vec3(max(sh,.001)),vec3(.45,.9,1.)),sss);
 vec3 col=c*(cKEY*.46*wr*shc+sky(N)*1.15*mix(vec3(ao*ao),mix(vec3(ao),c,.35*(1.-ao)),.7));
 col+=c*uBounce*.9*max(0.,-N.z*.6+.25)*ao;
 float fr=.04+.96*pow(1.-nv,5.);vec3 R=reflect(-V,N);col+=(cKEY*.35*sh*max(d,0.)*min(ggx(max(dot(N,h),0.),rough),12.)*(.25+fr)+env(R,rough)*(fr*mix(1.,.35,rough))*ao)*spec;
 float rim=pow(1.-nv,2.6);col+=rim*ao*(cL*max(dot(N,RIML),0.)+cR*max(dot(N,RIMR),0.))*(.30+.6*c);
 return col;}
`;
// другая расцветка: цвет берём новый, а полоски, пятна и бровь остаются светлее или темнее, как были
const DYE = `
uniform vec3 uCoatA,uCoatB;uniform vec2 uDye;vec3 dye(vec3 c,float z,float k){return mix(c,mix(uCoatB,uCoatA,.7*smoothstep(.12,.80,z))*clamp(pow(dot(c,vec3(.2126,.7152,.0722))/uDye.y,.9),.22,1.45),uDye.x*k);}
`;
const J = `float j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));`;
const ITEMV = `layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;layout(location=3)in uvec4 bi;layout(location=4)in vec4 bw;uniform mat4 uB[48],uVP;uniform vec4 uCloth,uBellyC;uniform vec3 uBelly;uniform float uT;out vec3 w,n,q;out vec4 k;out float mt;
  void main(){q=a.xyz*1.25;mat4 M=uB[bi.x]*bw.x+uB[bi.y]*bw.y+uB[bi.z]*bw.z+uB[bi.w]*bw.w;vec3 p=q,m=normalize(b.xyz),d=p-uBellyC.xyz;p+=uBelly*exp(-dot(d,d)/uBellyC.w);if(uCloth.w>0.){float W=c.w*c.w;p+=W*(uCloth.xyz+m*.010*sin(uT*2.3+p.z*22.+p.x*9.)+vec3(0.,.012*sin(uT*1.4+p.x*7.),0.));}
   n=mat3(M)*m;w=(M*vec4(p,1.)).xyz;w.z=max(w.z,.004);k=vec4(c.rgb,a.w);mt=b.w;gl_Position=uVP*vec4(w,1.);}`;
export const SHADERS = {
  depth: [WARP + `layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;layout(location=3)in uvec4 bi;layout(location=4)in vec4 bw;uniform mat4 uVP;uniform float uPuff;void main(){vec3 q=a.xyz*1.25;gl_Position=uVP*bones(bi,bw)*vec4(face(q)+b.xyz*uPuff*c.a,1.);}`, `out vec4 o;void main(){o=vec4(1.);}`],
  skin: [WARP + `layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;layout(location=3)in uvec4 bi;layout(location=4)in vec4 bw;uniform mat4 uVP;out vec3 w,n,q;out vec4 k;out vec2 mt;
    void main(){q=a.xyz*1.25;mat4 M=bones(bi,bw);vec3 p=face(q),N=b.xyz;vec3 t=normalize(cross(N,abs(N.z)<.9?vec3(0,0,1):vec3(1,0,0))),s=cross(N,t);float e=.004;n=mat3(M)*(q.y<.02?cross(face(q+t*e)-p,face(q+s*e)-p):cross(t,s));n*=sign(dot(n,mat3(M)*N));w=(M*vec4(p,1.)).xyz;k=vec4(c.rgb*c.rgb,a.w);mt=vec2(b.w*127./30.,c.a);gl_Position=uVP*vec4(w,1.);}`,
  `uniform vec4 uSkin;uniform float uBare;` + SKIN + MOUTH + DYE + `in vec3 w,n,q;in vec4 k;in vec2 mt;out vec4 o;void main(){` + J + `
    if(q.y<-.02&&abs(q.x)<uMk.x*2.){vec2 p=vec2(q.x,q.z-uMk.y);if(p.y<uMk.x&&p.y>-uMk.x*1.3&&q.y<fitY(p)+uMk.x*.35&&mouthD(p)<-.0005)discard;}
    vec3 N=normalize(n),V=normalize(uEye-w),c=k.rgb;c=dye(c,q.z,mt.x>.5?0.:uBare>.5?smoothstep(0.,.08,(c.b-c.g)/max(c.r,c.b)):mt.y);float ao=k.a,rough=uSkin.z,spec=uSkin.w,sss=1.;
    if(mt.x<.5){float dist=length(uEye-w),h=bumps(q)*.7+.3*hN(q*230.);float fade=1.-smoothstep(.10,.42,length(fwidth(q))*uSkin.x);N=relief(N,w,h,uSkin.y*fade);rough=mix(rough+.10,rough,fade);c*=.86+.22*h*smoothstep(0.,.0004,uSkin.y);}
    else if(mt.x<1.5){rough=.34;spec=1.;sss=.25;N=relief(N,w,hN(q*vec3(60.,60.,160.)),.0010);}else if(mt.x<2.5){rough=.22;spec=1.;sss=.1;}else{rough=.20;spec=1.3;sss=.5;N=relief(N,w,bumps(q*1.4),.0011);}
    o=vec4(agx(lit(c,N,V,w,ao,rough,spec,sss,j)),1.);}`],
  // губы, полость рта, зубы и язык — настоящая геометрия, которая следует за контуром
  mouth: [WARP + `layout(location=0)in vec2 a;uniform mat4 uVP,uH;uniform int uPart;uniform vec4 uTo;uniform vec2 uTo2;uniform vec3 uLip,uTong,uGum;out vec3 w,n;out vec4 k;
    vec3 edge(float t,out vec2 nn,out float x){float s=t*2.,u=s<1.?1.:0.;if(s>=1.)s-=1.;x=-cos(3.14159*s)*(u*2.-1.);float X=uMb.w+x*uMa.x;float h=uMa.x*.02;vec2 A=lips(X-h),B=lips(X+h);vec2 L=lips(X);float sl=u>.5?(B.x-A.x)/(2.*h):(B.y-A.y)/(2.*h);nn=u>.5?vec2(-sl,1.):vec2(sl,-1.);nn=normalize(mix(normalize(nn),vec2(sign(x),0.),pow(abs(x),14.)));return vec3(X,u>.5?L.x:L.y,u);}
    vec3 anchor;vec3 P(float u,float v){
     if(uPart==0){vec2 nn;float x;vec3 e=edge(u,nn,x);float R=uMk.x*mix(.074,.056,e.z)*(1.-.66*pow(abs(x),3.))*(1.+.7*uMk.z);vec3 F=fitN(e.xy),c=vec3(e.x,fitY(e.xy)+R*.40,e.y+uMk.y)+vec3(nn.x,0.,nn.y)*R*.72;float g=v*6.28318;return c+R*(cos(g)*vec3(nn.x,0.,nn.y)+sin(g)*F*.95);}
     if(uPart==1){vec2 nn;float x;vec3 e=edge(u,nn,x);float d=sin(v*1.5708)*uMk.x*.95,s=pow(max(cos(v*1.5708),0.),.55);vec2 c=vec2(uMb.w,(lips(uMb.w).x+lips(uMb.w).y)*.5);vec2 q=c+(e.xy-c)*s;q+=nn*uMk.x*.035*(1.-v);return vec3(q.x,mix(fitY(e.xy),fitY(c),v)+d+uMk.x*.02,q.y+uMk.y);}
     if(uPart==2){ // зуб: ряд, место, ширина, длина / наклон, наружу
      float X=uMb.w+uTo.y*uMa.x;vec2 L=lips(X);bool up=uTo.x>.5;float s=up?-1.:1.,wd=uTo.z*.5,ln=uTo.w*(uTo2.y>.5?1.:mix(.35,1.,clamp((L.x-L.y)/(uMk.x*.25),0.,1.)));float th=v*3.14159,ph=u*6.28318;vec3 b=vec3(sin(th)*cos(ph),sin(th)*sin(ph),-cos(th));b=sign(b)*pow(abs(b),vec3(uTo2.y>.5?.85:.62));
      float zz=b.z*.5+.5;vec3 p=vec3(b.x*wd*mix(1.,uTo2.y>.5?.42:.86,zz*zz),b.y*wd*.62*mix(1.,.6,zz),(zz-.22)*ln);p.x+=uTo2.x*p.z;float y=fitY(vec2(X,up?L.x:L.y));if(uTo2.y>.5)p.y-=.10*ln*sin(zz*2.2);
      anchor=vec3(X,y,uMk.y+(up?L.x+uMk.x*.03:L.y));return vec3(p.x,p.y+(uTo2.y>.5?-.004:uMk.x*.17),s*p.z);}
     // язык
     vec2 L=lips(uMb.w);float open=L.x-L.y,W=uMa.x*.62,out_=uMc.w,l=1.-pow(max(u*2.-1.,0.),3.);float g=v*6.28318;vec3 c;float yy=fitY(vec2(uMb.w,L.y)),lift=clamp(uMc.z,0.,1.2);
     float y1=yy+uMk.x*mix(.95,mix(.20,-.45,out_),u);c=vec3(uMb.w,y1,uMk.y+L.y+uMk.x*.06+open*.30*lift*sin(u*2.4)+uMk.x*.12*out_*sin(u*3.)-uMk.x*.75*out_*out_*pow(max(u-.62,0.)/.38,1.6));
     float rr=sqrt(max(1.-pow(abs(u-.40)/.60,3.2),0.));float H=uMk.x*.15*rr;vec3 p=c+vec3(cos(g)*W*rr*mix(1.,.8,out_),0.,sin(g)*H);if(sin(g)>0.)p.z-=H*.26*exp(-pow(cos(g)*3.2,2.));return p;}
    vec3 W(float u,float v){vec3 p=P(u,v);return uPart==2?face(anchor)+p:face(p);} // зуб не тянется, а едет целиком вместе с губой
    void main(){vec3 p=W(a.x,a.y);float e=uPart==2?.02:.01;vec3 du=W(a.x+e*.5,a.y)-W(a.x-e*.5,a.y),dv=W(a.x,min(a.y+e,1.))-W(a.x,max(a.y-e,0.));n=mat3(uH)*cross(du,dv);w=(uH*vec4(p,1.)).xyz;
     vec2 L=lips(uMb.w);float open=clamp((L.x-L.y)/uMk.x,0.,1.);if(uPart==0)k=vec4(uLip,1.);else if(uPart==1)k=vec4(mix(uGum,vec3(.30,.015,.05),smoothstep(.0,.8,a.y)),mix(.9,.30,smoothstep(0.,.9,a.y)));else if(uPart==2)k=vec4(mix(vec3(.95,.86,.66),vec3(1.,.96,.86),a.y),uTo2.y>.5?1.:mix(.35,1.,a.y));else k=vec4(uTong,mix(.45,1.,smoothstep(.1,.7,a.x)));gl_Position=uVP*vec4(w,1.);}`,
  `uniform vec4 uSkin;uniform int uPart;` + SKIN + `in vec3 w,n;in vec4 k;out vec4 o;void main(){` + J + `vec3 N=normalize(n),V=normalize(uEye-w);if(dot(N,V)<0.)N=-N;vec3 c=k.rgb;float rough=.30,spec=1.,sss=1.;if(uPart==0){rough=.36;spec=.9;}else if(uPart==1){rough=.35;spec=.35*k.a;}else if(uPart==2){rough=.16;spec=1.1;sss=.35;}else{rough=.26;spec=1.;N=relief(N,w,hN(w*260.),.0009);}
    vec3 L=lit(c,N,V,w,k.a,rough,spec,sss,j);if(uPart==1)L*=mix(.25,1.,k.a);if(uPart>1)L=mix(L*.55,L,k.a);o=vec4(agx(L),1.);}`],
  // глаз: роговица, под ней утопленная радужка, влажная кромка у века, окно в отражении
  eye: [`layout(location=0)in vec3 a;uniform mat4 uVP,uM;uniform float uR;out vec3 w,l;void main(){l=a;float c=smoothstep(.80,1.,-a.y);w=(uM*vec4(a*uR*(1.+.045*c),1.)).xyz;gl_Position=uVP*vec4(w,1.);}`,
  LIGHT + `in vec3 w,l;out vec4 o;uniform mat4 uM;uniform vec4 uLid;uniform vec3 uIrA,uIrB,uLidC,uLf;uniform float uPupil,uSeed;void main(){` + J + `vec3 L=normalize(l),V=normalize(uEye-w);mat3 M=mat3(uM);float front=smoothstep(.55,.98,-L.y);
    vec3 N=normalize(M*L),Nc=normalize(M*normalize(L+vec3(L.x,0.,L.z)*.30*smoothstep(.76,.84,-L.y)*(1.-smoothstep(.90,.985,-L.y)*.7)));
    // луч преломляется в роговице и ложится на плоскость радужки
    vec3 v=normalize(transpose(M)*-V),rf=refract(v,L,1./1.36);float t=(-.80-L.y)/min(rf.y,1e9);vec2 u=L.xz;if(-L.y>.72&&rf.y>0.)u=L.xz+rf.xz*max(0.,(-L.y-.80)/-rf.y*-1.);float R=length(u)/.60,an=atan(u.x,u.y)+uSeed;
    float fib=.5+.5*sin(an*46.+4.*sin(an*9.)+R*5.),f2=ns(vec2(an*9.,R*3.5)),f3=ns(vec2(an*26.,R*2.));float P=uPupil*.50;
    vec3 ir=mix(uIrA,uIrB,smoothstep(P-.02,.86,R+.22*(f2-.5)));ir*=.55+.55*f3+.35*fib*smoothstep(P,.8,R);ir=mix(ir,uIrB*1.5+.05,.55*exp(-pow((R-P-.11-.05*f2)/.05,2.)));ir*=mix(1.,.10,smoothstep(.80,1.0,R));
    vec3 kl=transpose(M)*uKey;float ca=smoothstep(-.1,1.,dot(normalize(u+1e-4),-normalize(kl.xz+1e-4)))*smoothstep(P,.75,R)*(1.-smoothstep(.85,1.,R));ir*=1.+1.9*ca; // каустика: свет собирается на дальней стороне
    ir=mix(vec3(.002,.0015,.004),ir,smoothstep(P-.03,P+.03,R));float lim=smoothstep(.96,1.05,R);
    vec3 wh=mix(vec3(.93,.90,.88),vec3(.88,.62,.58),smoothstep(.35,-.25,-L.y));wh*=1.-.10*smoothstep(.62,.9,ns(vec2(an*7.,R*2.3)))*smoothstep(1.2,2.2,R);vec3 c=mix(ir,wh,lim);
    // тень века: угол от взгляда вверх, в глазнице
    vec3 q=transpose(mat3(uM))*N;vec3 F=normalize(vec3(dot(N,uLf.xyz),0.,0.));float up=uLid.x-dot(N,vec3(0.,0.,1.))*0.;float lidA=uLid.z;
    float d=dot(N,uKey),sh=shadow(w,N,j,.012)*mix(.6,1.,leaves(w));float occ=smoothstep(.0,uLid.y,uLid.x-asin(clamp(N.z,-1.,1.)))*mix(.55,1.,smoothstep(.0,.35,asin(clamp(N.z,-1.,1.))-uLid.w));
    vec3 col=c*(cKEY*.34*pow(clamp(d*.6+.4,0.,1.),1.4)*mix(.25,1.,sh)+sky(N)*1.35)*mix(vec3(.30,.18,.22),vec3(1.),occ);
    vec3 RR=reflect(-V,Nc);float fr=.035+.965*pow(1.-max(dot(Nc,V),0.),5.);float hl=window(RR,.012);col+=env(RR,.03)*fr*mix(.4,1.,occ)*.9;col+=vec3(1.,.98,.94)*hl*2.6*mix(.15,1.,occ);
    vec3 k2=normalize(vec3(-uKey.x*1.4,uKey.y,-uKey.z*.9));col+=vec3(.8)*smoothstep(.985,.994,dot(RR,k2))*occ;
    float wet=exp(-pow((asin(clamp(N.z,-1.,1.))-uLid.w-.045)/.022,2.));col+=wet*vec3(.55)*smoothstep(.2,.8,-L.y);o=vec4(agx(col),1.);}`],
  // веко: оболочка, которая скользит по глазу вокруг оси «ухо — ухо»
  lid: [`layout(location=0)in vec2 a;uniform mat4 uVP,uM;uniform float uR,uUp;uniform vec4 uLid;out vec3 w,n;out float e;
    vec3 anchor;vec3 P(float u,float v){float la=(u-.5)*3.02,s=uUp;float x=u*2.-1.;float th0=s>0.?uLid.x+uLid.y*x+uLid.w*(abs(x)-.35)-uLid.z*(x*x-.3):uLid.x+uLid.y*x-uLid.z*(x*x-.3);float R=1.0,th=th0;if(v<.24){float q=v/.24*2.6;R=1.012+.0315*(1.-cos(q*1.0));th=th0+s*(.075*(sin(q-1.57)+1.)*.5);}else{float q=(v-.24)/.76;th=mix(th0+s*.075,s*2.2,q*q*.4+q*.6);float fold=exp(-pow((abs(th-th0)-.42)/.07,2.));R=1.0755+.02*smoothstep(0.,.3,q)-(s>0.?.030:.018)*fold;}
     return vec3(sin(la)*R,-cos(la)*cos(th)*R,cos(la)*sin(th)*R)*uR;}
    void main(){vec3 p=P(a.x,a.y),du=P(a.x+.004,a.y)-P(a.x-.004,a.y),dv=P(a.x,min(a.y+.006,1.))-P(a.x,max(a.y-.006,0.));n=mat3(uM)*cross(du,dv)*-uUp;w=(uM*vec4(p,1.)).xyz;e=a.y;gl_Position=uVP*vec4(w,1.);}`,
  `uniform vec4 uSkin;uniform vec3 uLidC;uniform float uUp,uShut;` + SKIN + `in vec3 w,n;in float e;out vec4 o;void main(){` + J + `vec3 N=normalize(n),V=normalize(uEye-w);if(dot(N,V)<0.)N=-N;N=relief(N,w,bumps(w*.9)*.6+.4*hN(w*240.),uSkin.y*.7);vec3 c=mix(uLidC*vec3(.62,.42,.50),uLidC,smoothstep(.02,.26,e));c*=mix(vec3(.12,.05,.09),vec3(1.),smoothstep(.03,.11,e+(1.-uShut)*.2));c*=mix(vec3(.12,.05,.09),vec3(1.),smoothstep(.03,.11,e+(1.-uShut)*.2));c*=mix(vec3(.12,.05,.09),vec3(1.),smoothstep(.03,.11,e+(1.-uShut)*.2));c*=mix(vec3(.12,.05,.09),vec3(1.),smoothstep(.03,.11,e+(1.-uShut)*.2));c*=mix(vec3(.12,.05,.09),vec3(1.),smoothstep(.24,.31,e+(1.-uShut)*.4));o=vec4(agx(lit(c,N,V,w,mix(.75,1.,smoothstep(0.,.2,e)),.33,1.,1.,j)),1.);}`],
  hair: [LIGHT + WARP + DYE + `
    layout(location=0)in vec4 a4;layout(location=1)in vec4 b;layout(location=2)in vec4 e1;layout(location=3)in vec4 e2;layout(location=4)in vec4 c;layout(location=5)in uint gi;layout(location=6)in vec4 gw;layout(location=7)in uvec4 bi;layout(location=8)in vec4 bw;layout(location=9)in float flat_;
    uniform mat4 uVP;uniform sampler2D uG;uniform float uW,uPx,uPuffUp;out vec4 k;
    vec3 fetch(int row){return texelFetch(uG,ivec2(int(gi&1023u),row),0).xyz*gw.x+texelFetch(uG,ivec2(int((gi>>10)&1023u),row),0).xyz*gw.y+texelFetch(uG,ivec2(int(gi>>20),row),0).xyz*gw.z;}
    void main(){float u=float(gl_VertexID>>1)/5.,sd=(gl_VertexID&1)==0?1.:-1.,rnd=a4.w;vec3 a=a4.xyz*1.25;mat4 M4=bones(bi,bw);mat3 M=mat3(M4);vec3 r=(M4*vec4(face(a),1.)).xyz,N=normalize(M*b.xyz),V=normalize(uEye-r);if(dot(N,V)<-.45){gl_Position=vec4(0.,0.,-9.,1.);return;}
     float len=gw.w*.2*flat_;if(a.y<-.03){vec2 q=vec2(a.x,a.z-uMk.y);if(abs(q.x)<uMk.x*1.6&&abs(q.y)<uMk.x*1.4)len*=clamp((mouthD(q)-uMk.x*.05)*3./max(len,.001),0.,1.);}
     vec3 g1=e1.xyz,g2=e2.xyz;g1=mix(g1,b.xyz*.5+g1*.35,uPuffUp);g2=mix(g2,b.xyz*.95+g2*.35,uPuffUp);len*=1.+.14*abs(uPuffUp);
     vec3 A=M*(g1*len),B=M*(g2*len);float la=length(A)+1e-6,lb=length(B-A)+1e-6,L=la+lb;vec3 d1=fetch(0),d2=fetch(1);vec3 a1=normalize(A+d1*la)*la,b1=a1+normalize(B-A+(d2*2.-d1)*lb)*lb;
     float up1=dot(a1,N),up2=dot(b1,N);a1+=N*max(0.,.16*la-up1);b1+=N*max(0.,.14*L-up2);
     vec3 p=a1*(4.*u*(1.-u))+b1*(u*(2.*u-1.)),T=normalize(a1*(4.-8.*u)+b1*(4.*u-1.)+1e-6),w=r+p;w.z=max(w.z,.002+.004*rnd);
     vec3 S=normalize(cross(T,V)+1e-6);float wd=uW*mix(.75,1.2,fract(rnd*7.3))*(1.-.80*pow(u,1.6)),mn=uPx*.62;w+=S*sd*max(wd,mn);
     vec3 own=dye(c.rgb*c.rgb,a.z,1.);float ao=c.a*mix(.5,1.,flat_),sat=mix(.42,1.,smoothstep(0.,.55,u));vec3 alb=mix(own*own*.6+own*.16,own,smoothstep(.0,.6,u));alb=mix(alb,min(vec3(1.),own*1.12+.02),smoothstep(.6,1.,u)*.8);
     float nl=dot(N,uKey),sh=shadow(r+N*L*.35*u,N,rnd,.020)*mix(.42,1.,leaves(r)),tl=dot(T,uKey),s1=sqrt(max(0.,1.-tl*tl)),dens=exp(-13.*L*(1.-u)/max(.3,nl+.15)),wrap=clamp((nl+.22)/1.22,0.,1.);
     vec3 key=cKEY*.60*mix(wrap*wrap,s1*wrap,.35)*sh*mix(.45,1.,dens),amb=sky(normalize(N+T*.25))*1.25*mix(.42,1.,pow(u,.7))*mix(ao*ao,ao,.6)+uBounce*max(0.,.1-N.z)*.8*ao;
     vec3 l=alb*(key+amb)+alb*alb*(key+amb)*.30;vec3 H=normalize(V+uKey),j=N*(fract(rnd*13.7)-.5)*.22;float t1=dot(normalize(T-N*.08+j),H),t2=dot(normalize(T+N*.12+j),H);
     float R1=pow(max(0.,1.-t1*t1),60.),R2=pow(max(0.,1.-t2*t2),10.);l+=cKEY*sh*smoothstep(-.1,.5,nl)*smoothstep(.15,.8,u)*(R1*.085+R2*.13*alb)*mix(.4,1.,dens);
     float fres=pow(1.-clamp(dot(N,V),0.,1.),2.),sl=sqrt(max(0.,1.-pow(dot(T,RIML),2.))),sr=sqrt(max(0.,1.-pow(dot(T,RIMR),2.)));l+=ao*(cL*smoothstep(-.1,.6,dot(N,RIML))*sl+cR*smoothstep(-.1,.6,dot(N,RIMR))*sr)*(.06+1.05*fres)*mix(.3,1.,u)*(alb*.85+.05);
     k=vec4(agx(l),clamp(min(1.,wd/mn)*(1.-.45*u*u*u)+(fract(rnd*31.7)-.5)*.8,0.,1.));gl_Position=uVP*vec4(w,1.);}`, `in vec4 k;out vec4 o;void main(){o=k;}`],
  // вещь: сидит на костях; mt: 0 ткань, .25 кожа, .5 пластик и наклейка, .75 светится, 1 металл
  item: [ITEMV, `uniform vec4 uSkin;uniform float uAlpha;` + SKIN + `in vec3 w,n,q;in vec4 k;in float mt;out vec4 o;void main(){` + J + `
    vec3 N=normalize(n),V=normalize(uEye-w),c=k.rgb*k.rgb;if(dot(N,V)<0.)N=-N;float ao=k.a,nv=max(dot(N,V),0.);vec3 R=reflect(-V,N);
    if(uAlpha>0.){vec3 g=c*(cKEY*.30*clamp(dot(N,uKey)*.8+.2,0.,1.)+sky(N))*1.1+env(R,.03)*(.05+.9*pow(1.-nv,4.));g+=vec3(1.,.98,.94)*window(R,.02)*1.3;o=vec4(agx(g),clamp(pow(uAlpha,1.7)+pow(1.-nv,4.)*.5+window(R,.02)*.5,0.,1.));return;}
    if(mt>.9){float sh=shadow(w,N,j,.010)*mix(.45,1.,leaves(w));vec3 e=env(R,.10)*1.5+cKEY*.30*clamp(dot(N,uKey),0.,1.)*sh+sky(N)*.5;e+=cKEY*.8*window(R,.05)*sh;o=vec4(agx(c*e*mix(.4,1.,ao)),1.);return;}
    if(mt>.65){o=vec4(agx(c*2.6+env(R,.1)*.08),1.);return;}
    vec3 l;if(mt>.4)l=lit(c,N,V,w,ao,.20,1.,.15,j);else if(mt>.15){N=relief(N,w,hN(q*300.),.0006);l=lit(c,N,V,w,ao,.42,.7,.1,j);}
    else{N=relief(N,w,sin(q.x*1500.)*sin(q.z*1500.+q.y*900.),.00016*(1.-smoothstep(.0006,.0018,length(fwidth(q)))));l=lit(c,N,V,w,ao,.75,.25,.25,j)+c*sky(N)*pow(1.-nv,2.5)*.6;}
    o=vec4(agx(l),1.);}`],
  // наклейка: гнётся вместе с мимикой, как кожа под ней; на открытом рту её не видно
  stick: [WARP + `layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;layout(location=3)in uvec4 bi;layout(location=4)in vec4 bw;uniform mat4 uVP;uniform vec4 uGrow;out vec3 w,n,q;out vec2 u;
    void main(){q=uGrow.xyz+(a.xyz*1.25-uGrow.xyz)*uGrow.w;mat4 M=bones(bi,bw);n=mat3(M)*b.xyz;w=(M*vec4(face(q),1.)).xyz;u=c.rg;gl_Position=uVP*vec4(w,1.);}`,
  `uniform vec4 uSkin;uniform sampler2D uAtlas;uniform vec2 uStick;` + SKIN + MOUTH + `in vec3 w,n,q;in vec2 u;out vec4 o;void main(){` + J + `
    if(q.y<-.02&&abs(q.x)<uMk.x*2.){vec2 p=vec2(q.x,q.z-uMk.y);if(p.y<uMk.x&&p.y>-uMk.x*1.6&&mouthD(p)<uMk.x*.07)discard;}
    vec4 t=texture(uAtlas,vec2((clamp(u.x,.004,.996)+uStick.x)/uStick.y,u.y));if(t.a<.35)discard;vec3 N=normalize(n),V=normalize(uEye-w),c=t.rgb/max(t.a,.01);if(dot(N,V)<0.)N=-N;c*=c;c=max(vec3(0.),mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.45))*1.2;o=vec4(agx(lit(c,N,V,w,1.,.28,.7,.15,j)),t.a);}`],
  itemDepth: [ITEMV, `in vec4 k;out vec4 o;void main(){o=vec4(1.);}`],
  // сцена: пол плавно переходит в стену, на них настоящая тень, пятна листвы и отсвет от монстра
  bg: [`uniform mat4 uVP;out vec3 w,n;void main(){int i=gl_VertexID;int cx=i&1,row=i>>1;float t=float(row)/63.;w.x=(float(cx)*2.-1.)*7.;float R=1.1,y0=1.15;float s=t*(4.+R*1.5708+4.);if(s<4.){w.y=y0-4.+s;w.z=0.;n=vec3(0,0,1);}else if(s<4.+R*1.5708){float g=(s-4.)/R;w.y=y0+R*sin(g);w.z=R*(1.-cos(g));n=vec3(0.,-sin(g),cos(g));}else{w.y=y0+R;w.z=R+(s-4.-R*1.5708);n=vec3(0,-1,0);}gl_Position=uVP*vec4(w,1.);}`,
  LIGHT + `uniform vec3 uWall[2],uFloor,uGlow,uFx;uniform vec4 uFeet[2];uniform vec3 uPos;in vec3 w,n;out vec4 o;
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
    void main(){` + J + `vec3 N=normalize(n),V=normalize(uEye-w),D=-V;vec2 P=vec2(atan(D.x,D.y),D.z)/.138;vec3 q=(uSM*vec4(w,1.)).xyz*.5+.5;q.z-=.004;
    float far=clamp(length(w-uPos)*.022,.004,.06),sh=1.;if(all(greaterThan(q.xy,vec2(0.)))&&all(lessThan(q.xy,vec2(1.))))sh=(pcf(q,j,far)+pcf(q,fract(j+.37),far*.55))*.5;
    float lf=leaves(w),pic=mix(step(.5,uFx.x),step(.5,uFx.y),uFx.z),wall=smoothstep(.0,mix(1.1,.30,pic),w.z);
    vec3 back=mix(uWall[1],uWall[0],smoothstep(-1.05,.65,P.y+P.x*.12));back=mix(scene(uFx.x,P,back),scene(uFx.y,P,back),uFx.z)*mix(mix(.84,1.,lf)*mix(.8,1.,sh),1.,pic);
    vec2 d=(w.xy-uPos.xy);float pool=exp(-dot(d,d)*.16);float ao=1.;for(int i=0;i<2;i++){vec2 e=(w.xy-uFeet[i].xy)/vec2(.115,.14);ao*=1.-.80*exp(-dot(e,e)*.9)*smoothstep(.5,.0,w.z+uFeet[i].z*4.);}ao*=1.-.42*exp(-dot(d,d)*4.5)*smoothstep(.6,0.,w.z)*exp(-uPos.z*3.);
    vec3 key=cKEY*.24*max(N.z,0.)*sh*mix(.40,1.,lf)*mix(.55,1.,pool);vec3 col=uFloor*(key+uSkyB*1.15*ao)+uGlow*uFloor*.5*exp(-dot(d,d)*3.)*ao;
    float fr=pow(1.-max(dot(N,V),0.),4.);col+=fr*mix(uWall[1],uWall[0],.4)*.25*ao+cKEY*.04*sh*lf*pow(max(dot(reflect(-V,N),uKey),0.),18.);col=mix(col,back,wall);
    col=mix(air(uFx.x,P,col),air(uFx.y,P,col),uFx.z);col+=(j-.5)*.004;o=vec4(agx(col),1.);}`],
};
