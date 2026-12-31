/**
 * 과일 껍질과 단면을 GPU에서 한 번만 구워 둔다.
 * 껍질은 큐브맵(이음매 없음), 단면은 동그란 그림 한 장. 저마다 색 한 장과 요철·윤기 한 장.
 */
import { GLSL3, LinearFilter, LinearMipmapLinearFilter, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, RawShaderMaterial, Scene, UnsignedByteType, WebGLCubeRenderTarget, WebGLRenderTarget } from 'three'

export const KINDS = ['watermelon', 'orange', 'lemon', 'kiwi', 'pomegranate', 'strawberry', 'blueberry', 'gold']

const NOISE = /* glsl */`
float hash1(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
vec3 hash3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vnoise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash1(i),hash1(i+vec3(1,0,0)),f.x),mix(hash1(i+vec3(0,1,0)),hash1(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash1(i+vec3(0,0,1)),hash1(i+vec3(1,0,1)),f.x),mix(hash1(i+vec3(0,1,1)),hash1(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+7.1; a*=.5; } return s/.9375; }
// 가장 가까운 점까지의 거리, 두 번째까지의 거리, 그 칸의 난수
vec3 cells(vec3 p){ vec3 i=floor(p), f=fract(p); float a=9., b=9., id=0.;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z), h=hash3(i+g); float d=length(g+h*.86+.07-f); if(d<a){ b=a; a=d; id=hash1(i+g+3.7); } else b=min(b,d); }
  return vec3(a,b,id); }
vec4 cells2(vec2 p){ vec2 i=floor(p), f=fract(p), o=vec2(0); float a=9., b=9., id=0.;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ vec2 g=vec2(x,y); vec3 h=hash3(vec3(i+g,1.7)); float d=length(g+h.xy*.86+.07-f); if(d<a){ b=a; a=d; id=h.z; } else b=min(b,d); }
  return vec4(a,b,id,0.); }
float sm(float a,float b,float x){ return smoothstep(a,b,x); }
`

/** vec4(색, 윤기), 높이는 out. d는 꼭지가 +y인 방향. */
const SKINS = /* glsl */`
vec4 skin(vec3 d, out float h){
  float phi=atan(d.z,d.x), lat=acos(clamp(d.y,-1.,1.)), polar=1.-abs(d.y), gloss=.6; vec3 c; h=0.;
#if KIND==0
  float w=(fbm(vec3(d.x,d.y*2.6,d.z)*4.)-.5)*1.25+(vnoise(d*17.)-.5)*.28;
  float s=abs(fract(phi*11./6.28318+w*.62)-.5)*2.;
  float dark=sm(.42,.62,s+(vnoise(vec3(d.x*26.,d.y*9.,d.z*26.))-.5)*.42);
  float veins=sm(.75,.98,1.-abs(fbm(vec3(d.x*9.,d.y*5.,d.z*9.))-.5)*7.)*.35;
  vec3 pale=mix(vec3(.50,.66,.22),vec3(.72,.80,.40),fbm(d*9.));
  c=mix(pale,vec3(.055,.19,.06)*(.75+.6*fbm(d*12.)),clamp(dark+veins*(1.-dark)*.8,0.,1.));
  c=mix(c,vec3(.75,.70,.42),sm(.985,.998,d.y)*.8); c=mix(c,vec3(.86,.74,.35),sm(.8,.97,-d.y)*(.2+.4*fbm(d*5.))); h=fbm(d*20.)*.012; gloss=.78;
#elif KIND==1 || KIND==2
  float tone=fbm(d*3.);
#if KIND==1
  c=mix(vec3(.96,.36,.02),vec3(1.,.53,.06),tone); vec3 pore=cells(d*19.); float fine=cells(d*37.).x;
  h=-(1.-sm(.0,.42,pore.x))*.030-(1.-sm(0.,.45,fine))*.010+tone*.02; c*=.80+.22*sm(.05,.4,pore.x); gloss=.62;
  float cap=sm(.989,.994,d.y); c=mix(c,vec3(.28,.33,.10)*(.6+.8*fbm(d*60.)),cap); h+=cap*.03; c=mix(c,vec3(.75,.55,.12),sm(.965,.988,d.y)*(1.-cap)*.5);
#else
  c=mix(vec3(.97,.74,.05),vec3(1.,.86,.16),tone); vec3 pore=cells(d*15.); h=-(1.-sm(.0,.38,pore.x))*.026+fbm(d*6.)*.05; c*=.86+.16*sm(.05,.35,pore.x);
  c=mix(c,vec3(.68,.72,.12),sm(.86,1.,abs(d.y))*.55); c=mix(c,vec3(.36,.27,.10),sm(.996,.999,d.y)); gloss=.66;
#endif
#elif KIND==3
  float hair=fbm(vec3(phi*22.,lat*5.,1.)+fbm(d*7.)*3.), hair2=vnoise(vec3(d.x*70.,d.y*13.,d.z*70.));
  c=mix(vec3(.36,.24,.12),vec3(.68,.51,.30),hair*.65+hair2*.35); c*=.75+.45*fbm(d*5.); h=(hair*.5+hair2*.5)*.06;
  float eye=sm(.982,.992,abs(d.y)); c=mix(c,vec3(.13,.08,.04),eye); h-=eye*.05; gloss=.08;
#elif KIND==4
  float patches=fbm(d*2.6+4.); c=mix(vec3(.62,.045,.055),vec3(.86,.23,.11),sm(.42,.75,patches)); c=mix(c,vec3(.93,.63,.28),sm(.66,.92,patches+(1.-polar)*.12)*.6);
  float speck=1.-sm(.03,.12,cells(d*26.).x); c=mix(c,vec3(.45,.13,.07),speck*.55); c*=.86+.24*fbm(d*14.); h=fbm(d*7.)*.05-speck*.01; gloss=.6;
  c=mix(c,vec3(.80,.52,.22),sm(.90,.985,d.y)*.7);
#elif KIND==5
  c=mix(vec3(.80,.015,.02),vec3(.93,.07,.04),fbm(d*3.)); c=mix(c,vec3(.97,.52,.32),sm(.86,.99,d.y)*.65);
  float rows=15., v=lat/3.14159*rows, best=9.; vec2 at=vec2(0);
  for(int k=-1;k<=1;k++){ float row=floor(v)+float(k); if(row<0.||row>rows-1.) continue; float mid=(row+.5)/rows*3.14159, n=max(3.,floor(sin(mid)*19.)); float u=phi/6.28318*n+mod(row,2.)*.5; vec2 q=vec2((fract(u)-.5)/n*6.28318*sin(mid),lat-mid); float e=length(q*vec2(1.5,.92)); if(e<best){ best=e; at=q; } }
  float dent=1.-sm(.035,.105,best), seed=1.-sm(.028,.036,best);
  h=-dent*.075+seed*.055+fbm(d*8.)*.01; c=mix(c*(1.-dent*.35),mix(vec3(.93,.72,.24),vec3(.80,.42,.12),sm(-.03,.03,at.y)),seed); gloss=.82;
#elif KIND==6
  float bloom=fbm(d*2.6)*.55+fbm(d*9.)*.3+vnoise(d*42.)*.15; c=mix(vec3(.13,.16,.33),vec3(.42,.51,.70),sm(.22,.78,bloom)); c=mix(c,vec3(.09,.10,.24),(1.-sm(.0,.05,abs(fbm(d*3.3+5.)-.5)))*.30);
  float r=lat, star=.235+.055*cos(phi*5.)+.012*vnoise(vec3(phi*3.,1.,1.)); float ring=sm(star-.10,star-.03,r)*(1.-sm(star,star+.03,r)), hole=1.-sm(star-.12,star-.05,r);
  c=mix(c,vec3(.10,.09,.13),ring*.85); c=mix(c,vec3(.03,.025,.04),hole*.9); h=ring*.16-hole*.13+bloom*.01; gloss=.20;
#else
  float fold=fbm(d*5.+fbm(d*3.)*2.); float crease=1.-sm(0.,.07,abs(fbm(d*4.2+9.)-.5)); c=mix(vec3(.90,.55,.12),vec3(1.,.80,.36),fold); c*=.82+.3*vnoise(d*33.); h=fold*.10-crease*.035; gloss=.86;
  c=mix(c,vec3(.35,.18,.04),sm(.975,.995,d.y)*.7);
#endif
  return vec4(c,gloss); }

// 물방울: 볼록한 반구를 껍질 위에 얹는다. 과일마다 자리가 다르다.
float drops(vec3 d, float scale, float keep, float grow){ vec3 p=d*scale+float(KIND)*13.7, i=floor(p), f=fract(p); float best=0.;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z), o=hash3(i+g); float id=hash1(i+g+9.1); if(id>keep) continue; float r=grow*(.35+.65*fract(id*37.3)); vec3 q=g+o*.7+.15-f; q.y*=.86; float t=1.-dot(q,q)/(r*r); if(t>0.) best=max(best,sqrt(t)*r); }
  return best; }
float wet(vec3 d){
#ifdef LITE
  return 0.;
#elif KIND==3 || KIND==7
  return drops(d,7.,.07,.30)/7.;
#elif KIND==6
  return max(drops(d,5.,.42,.40)/5.,drops(d,13.,.35,.36)/13.);
#else
  return max(max(drops(d,5.,.30,.40)/5.,drops(d,11.,.42,.40)/11.),drops(d,24.,.38,.34)/24.);
#endif
}
`

/** 단면. q는 -1..1 원판, rho는 반지름, a는 각도(꼭지 쪽이 +y). */
const SECTIONS = /* glsl */`
vec4 flesh(vec2 q, out float h){
  float r=length(q), a=atan(q.y,q.x), gloss=.7; vec3 c; h=0.; vec3 Q=vec3(q,.3);
  float wob=(fbm(Q*4.)-.5);
#if KIND==0
  float grain=cells2(q*46.).x, grain2=cells2(q*21.+4.).x, ray=vnoise(vec3(a*14.,r*5.,2.));
  vec3 red=mix(vec3(.80,.035,.05),vec3(.98,.20,.17),grain*.55+ray*.25+fbm(Q*7.)*.35); red=mix(red,vec3(1.,.44,.36),sm(.62,.86,r)*.55); red=mix(red,vec3(1.,.55,.47),(1.-sm(.0,.10,abs(fbm(Q*5.+2.)-.5)))*.28);
  float edge=r+wob*.018; c=mix(red,vec3(.96,.90,.72),sm(.855,.90,edge)); c=mix(c,vec3(.80,.88,.55),sm(.915,.945,edge)); c=mix(c,vec3(.10,.30,.09),sm(.962,.975,edge)); h=(grain*.05+grain2*.05)*(1.-sm(.84,.9,edge)); gloss=.85-.35*sm(.86,.9,edge);
  for(int k=0;k<3;k++){ float ring=.40+.165*float(k), n=7.+5.*float(k), u=a/6.28318*n+float(k)*.37, id=floor(u); vec3 o=hash3(vec3(mod(id,n),float(k),5.)); if(o.z<.16) continue; float rr=ring+(o.x-.5)*.10, aa=(id+.5+(o.y-.5)*.5-float(k)*.37)/n*6.28318; vec2 at=vec2(cos(aa),sin(aa))*rr, e=vec2(cos(aa+(o.x-.5)*.9),sin(aa+(o.x-.5)*.9)), l=q-at; vec2 s=vec2(dot(l,e),dot(l,vec2(-e.y,e.x))); float shape=length(vec2(s.x/.048,s.y/(.026*(1.-s.x*7.)))); 
    float pit=1.-sm(1.,1.55,shape), seed=1.-sm(.88,1.,shape); c=mix(c,c*.62,pit*(1.-seed)); c=mix(c,mix(vec3(.045,.022,.015),vec3(.20,.10,.05),sm(.5,1.,shape)*.6),seed); h+=-pit*.05+seed*(.12+.05*(1.-shape)); gloss=mix(gloss,1.,seed); }
#elif KIND==1 || KIND==2
#if KIND==1
  const float N=10.; vec3 deep=vec3(.96,.29,.01), lite=vec3(1.,.60,.10), peel=vec3(1.,.45,.03); float pithIn=.865, pithOut=.945;
#else
  const float N=9.; vec3 deep=vec3(.88,.66,.06), lite=vec3(.99,.92,.42), peel=vec3(1.,.80,.10); float pithIn=.845, pithOut=.945;
#endif
  float u=a/6.28318*N, seg=floor(u), v=fract(u)-.5+(vnoise(vec3(seg,r*2.,8.))-.5)*.05; float half_=3.14159/N;
  float side=r*sin(max(0.,half_-abs(v)*2.*half_)), top=pithIn-r+wob*.015, core=r-.085;
  float k=.07, dist=min(side,min(top,core)); float round_=min(side,top)-max(k-abs(side-top),0.)*max(k-abs(side-top),0.)/(4.*k); dist=min(round_,core);
  float in_=sm(.010,.024,dist);
  // 물주머니: 가운데에서 바깥으로 길쭉한 알갱이
  vec2 cell=vec2((v+.5)*(3.+9.*r)+seg*17.,(r+.12*abs(v))*6.5+hash1(vec3(seg,1.,1.))*4.); vec4 ves=cells2(cell+vec2(0.,(fbm(Q*9.)-.5)*.6)); float wall=ves.y-ves.x;
  vec3 pulp=mix(deep,lite,ves.z*.55+.35*fbm(Q*12.)); pulp=mix(pulp,lite*1.06,(1.-sm(.02,.13,wall))*.75); pulp=mix(pulp,vec3(1.,.97,.85),(1.-sm(.0,.05,wall))*.18); pulp*=.88+.2*sm(.0,.10,dist);
  vec3 pith=mix(vec3(.98,.90,.72),vec3(1.,.96,.86),fbm(Q*24.)); c=mix(pith,pulp,in_); c=mix(c,peel,sm(pithOut,pithOut+.018,r+wob*.01)); c=mix(c,peel*.78,sm(.975,1.,r));
  h=in_*(.06+.09*sm(.0,.30,wall)*(1.-ves.x*.5))-(1.-in_)*(.0)+fbm(Q*30.)*.02*(1.-in_); gloss=mix(.35,.95,in_);
  float pip=hash1(vec3(seg,4.,float(KIND))); if(pip<(KIND==2?.5:.25)){ float aa=(seg+.5)/N*6.28318; vec2 e=vec2(cos(aa),sin(aa)), l=q-e*.22; vec2 s=vec2(dot(l,e),dot(l,vec2(-e.y,e.x))); float shape=length(vec2(s.x/.075,s.y/(.032*(1.+s.x*5.)))); float seed=1.-sm(.9,1.,shape); c=mix(c,mix(vec3(.93,.84,.58),vec3(.75,.60,.32),shape*.7),seed); h+=seed*.12*(1.-shape*shape); }
#elif KIND==3
  float e=length(q*vec2(1.18,1.)), ray=fbm(vec3(cos(a)*11.,sin(a)*11.,r*1.6)), fineR=vnoise(vec3(cos(a)*38.,sin(a)*38.,r*3.)); 
  vec3 green=mix(vec3(.33,.45,.05),vec3(.62,.74,.17),ray*.75+fineR*.25); green=mix(green,vec3(.76,.83,.36),sm(.45,.20,e)*.6); green=mix(green,vec3(.24,.36,.04),sm(.80,.95,r)*.55); green=mix(green,vec3(.72,.82,.30),sm(.55,.9,1.-abs(ray-.5)*6.)*.28);
  float coreEdge=.215+.03*(ray-.5)+.018*cos(a*9.); c=mix(vec3(.93,.93,.72),green,sm(coreEdge-.015,coreEdge+.05,e)); c=mix(c,vec3(.98,.97,.84),(1.-sm(.05,.2,e))*.5);
  float skin_=sm(.965,.98,r+wob*.01); c=mix(c,vec3(.32,.20,.09),skin_); h=ray*.05+fineR*.02; gloss=.9*(1.-skin_*.8);
  for(int k=0;k<2;k++){ float n=k==0?24.:19., u=a/6.28318*n+float(k)*.45, id=floor(u); vec3 o=hash3(vec3(mod(id,n),float(k),2.)); float rr=(k==0?.315:.405)+(o.x-.5)*.07, aa=(id+.5+(o.y-.5)*.35-float(k)*.45)/n*6.28318; vec2 d1=vec2(cos(aa),sin(aa)), l=q-d1*rr/vec2(1.12,1.); vec2 s=vec2(dot(l,d1),dot(l,vec2(-d1.y,d1.x))); float shape=length(vec2(s.x/.042,s.y/(.019*(1.+s.x*9.)))); float halo=1.-sm(1.,1.9,shape), seed=1.-sm(.86,1.,shape); c=mix(c,vec3(.42,.58,.10),halo*.55*(1.-seed)); c=mix(c,vec3(.03,.022,.025),seed); h+=seed*(.14-.08*shape*shape)-halo*.03*(1.-seed); gloss=mix(gloss,1.,seed); }
#elif KIND==4
  float rind=sm(.875,.905,r+wob*.03); float u=a/6.28318*6.+.2+(fbm(Q*2.5)-.5)*.55, v=abs(fract(u)-.5); float wallD=r*sin((.5-v)*1.0472)+.0, coreD=r-.10-.05*fbm(Q*6.);
  float room=min(min(wallD-.022,coreD),.885-r+wob*.03); vec4 k=cells2(q*8.6+vec2(3.1,7.7)+(fbm(Q*5.)-.5)*.5); float gap=k.y-k.x, aril=sm(.03,.12,gap)*sm(.0,.035,room);
  float dome=clamp(1.-k.x*1.25,0.,1.); vec3 jewel=mix(vec3(.38,.0,.03),vec3(.86,.03,.09),dome*.6+k.z*.45); jewel=mix(jewel,vec3(1.,.36,.36),pow(dome,3.)*.42); jewel=mix(jewel,vec3(.95,.72,.62),(1.-sm(.0,.17,k.x))*.30);
  vec3 film=mix(vec3(.90,.72,.48),vec3(.98,.90,.72),fbm(Q*16.)); vec3 peel=mix(vec3(.95,.82,.55),vec3(.80,.18,.10),sm(.945,.985,r)); c=mix(mix(film,peel,rind),jewel,aril*(1.-rind)); c=mix(c,c*.45,(1.-aril)*(1.-rind)*sm(.0,.05,room)*.8);
  h=aril*(1.-rind)*(.10+.20*sqrt(max(0.,dome))); gloss=mix(.35,1.,aril*(1.-rind));
#elif KIND==5
  float ray=fbm(vec3(cos(a)*7.,sin(a)*7.,r*1.3)), depth=r+(fbm(Q*3.)-.5)*.10; vec2 o=vec2(q.x*1.9,q.y-.08); float hollow=length(o); 
  c=mix(vec3(1.,.80,.72),vec3(.95,.20,.13),sm(.28,.78,depth)); c=mix(c,vec3(.80,.02,.03),sm(.80,.97,depth)); c=mix(c,vec3(1.,.93,.88),(1.-sm(.12,.42,hollow))*.75);
  // 가운데에서 씨앗으로 이어지는 흰 결
  float n=26., fu=a/6.28318*n, fv=abs(fract(fu)-.5+(vnoise(vec3(fu*.7,r*4.,3.))-.5)*.35); float fiber=(1.-sm(.02,.13+.05*r,fv*(.4+r)))*sm(.25,.42,r)*(1.-sm(.84,.95,r)); c=mix(c,vec3(1.,.82,.72),fiber*.55);
  c*=.90+.16*fbm(Q*18.); float hole=1.-sm(.12,.17,hollow+(fbm(Q*8.)-.5)*.10); c=mix(c,vec3(.93,.55,.48),hole*.8); h=-hole*.12+fiber*.03+fbm(Q*12.)*.05+ray*.03; gloss=.88; c=mix(c,vec3(.66,.01,.02),sm(.972,1.,r));
#elif KIND==6
  float ray=fbm(vec3(cos(a)*6.,sin(a)*6.,r*2.)); c=mix(vec3(.80,.83,.60),vec3(.68,.72,.50),fbm(Q*9.)); c=mix(c,vec3(.50,.14,.40),sm(.70,.95,r+wob*.16)*.9); float u=a/6.28318*5., v=abs(fract(u)-.5); float room=(1.-sm(.10,.30,abs(r-.34)+v*.35)); c=mix(c,vec3(.86,.86,.62),room*.5); c=mix(c,vec3(.55,.22,.36),(1.-sm(.0,.05,abs(fbm(Q*4.)-.5)))*.35);
  h=ray*.07-room*.05; gloss=.9; vec4 k=cells2(q*13.); float seed=(1.-sm(.20,.28,k.x))*sm(.16,.24,r)*(1.-sm(.46,.54,r))*step(.35,k.z); c=mix(c,vec3(.42,.20,.07),seed); h+=seed*.10; c=mix(c,vec3(.05,.035,.13),sm(.945,.965,r)); gloss*=1.-.6*sm(.945,.965,r);
#else
  float grain=cells2(q*30.).x; c=mix(vec3(.98,.66,.14),vec3(1.,.86,.44),fbm(Q*6.)*.7+grain*.4); c=mix(c,vec3(1.,.95,.70),(1.-sm(.2,.75,r))*.45); float n=5., u=a/6.28318*n+.25, id=floor(u), aa=(id+.5-.25)/n*6.28318; vec2 e=vec2(cos(aa),sin(aa)), l=q-e*.19; vec2 s=vec2(dot(l,e),dot(l,vec2(-e.y,e.x))); float room=length(vec2(s.x/.13,s.y/.062)), seed=length(vec2((s.x+.01)/.075,s.y/(.034*(1.-s.x*5.)))); c=mix(c,vec3(.86,.56,.16),1.-sm(.85,1.05,room)); c=mix(c,vec3(.25,.10,.02),1.-sm(.88,1.,seed)); h=grain*.05-(1.-sm(.7,1.1,room))*.09+(1.-sm(.7,1.,seed))*.14; float line=1.-sm(.0,.012,abs(r-.42-.03*cos(a*5.))); c=mix(c,vec3(.93,.62,.2),line*.5); c=mix(c,vec3(.80,.42,.06),sm(.955,.98,r)); gloss=.9;
#endif
  return vec4(c,gloss); }
`

const VERTEX = 'in vec3 position; out vec2 at; void main(){ at=position.xy; gl_Position=vec4(position.xy,0.,1.); }'
const HEAD = 'precision highp float; precision highp int; in vec2 at; out vec4 result; uniform mat3 face; uniform float texel;\n'
const SKIN_MAIN = /* glsl */`
#if KIND==5
#define DEEP .62
#elif KIND==3 || KIND==6
#define DEEP .55
#else
#define DEEP .34
#endif
void main(){ vec3 d=normalize(face*vec3(at,1.)); float h, e=texel; vec4 c=skin(d,h); h*=DEEP; float w=wet(d), full=h+w*.7;
#if defined(RELIEF) && defined(LITE)
  result=vec4(d*.5+.5,c.a);
#elif defined(RELIEF)
  vec3 t=normalize(abs(d.y)<.99?cross(vec3(0,1,0),d):vec3(1,0,0)), b=cross(d,t); float h1,h2; vec3 d1=normalize(d+t*e), d2=normalize(d+b*e); skin(d1,h1); skin(d2,h2); h1=h1*DEEP+wet(d1)*.7; h2=h2*DEEP+wet(d2)*.7;
  vec3 n=normalize(d-t*(h1-full)/e-b*(h2-full)/e); result=vec4(n*.5+.5,mix(c.a,1.,sm(.0,.004,w)));
#else
  // 물방울 아래 껍질은 살짝 진하고, 방울 둘레에는 가는 그늘이 진다.
  float wetness=sm(.0,.006,w); result=vec4(clamp(c.rgb*(1.-.14*wetness),0.,1.),wetness);
#endif
}`
const FLESH_MAIN = /* glsl */`
void main(){ vec2 q=at*1.06; float h, e=texel; vec4 c=flesh(q,h);
#if defined(RELIEF) && defined(LITE)
  result=vec4(.5,.5,1.,c.a);
#elif defined(RELIEF)
  float h1,h2; flesh(q+vec2(e,0.),h1); flesh(q+vec2(0.,e),h2); vec3 n=normalize(vec3(-(h1-h)/e,-(h2-h)/e,1.6)); result=vec4(n*.5+.5,c.a);
#else
  result=vec4(clamp(c.rgb,0.,1.),1.);
#endif
}`
// WebGL 큐브맵의 여섯 면 방향 (오른쪽, 위, 앞)
const FACES = [
  [[0, 0, -1], [0, -1, 0], [1, 0, 0]], [[0, 0, 1], [0, -1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[1, 0, 0], [0, -1, 0], [0, 0, 1]], [[-1, 0, 0], [0, -1, 0], [0, 0, -1]],
].map((axes) => axes.flat())

export function createBakery(renderer, { skinSize, fleshSize, lite = false }) {
  const plane = new PlaneGeometry(2, 2), scene = new Scene(), camera = new OrthographicCamera(), quad = new Mesh(plane)
  quad.frustumCulled = false; scene.add(quad)
  const options = { type: UnsignedByteType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, depthBuffer: false }
  const shelf = new Map()

  function material(kind, body, main, relief) {
    return new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: `${relief ? '#define RELIEF\n' : ''}${lite ? '#define LITE\n' : ''}#define KIND ${kind}\n${HEAD}${NOISE}${body}${main}`, uniforms: { face: { value: [1, 0, 0, 0, 1, 0, 0, 0, 1] }, texel: { value: 0.004 } }, depthTest: false, depthWrite: false, blending: NoBlending })
  }
  /** 과일 하나를 네 장(껍질·단면의 색과 요철)으로 나눠 굽는다. 셰이더가 준비된 장부터 한 프레임에 하나씩 칠한다. */
  function* cook(kind) {
    const number = KINDS.indexOf(kind), look = {}, jobs = [false, true].flatMap((relief) => [
      { name: relief ? 'skinRelief' : 'skin', shader: material(number, SKINS, SKIN_MAIN, relief), target: new WebGLCubeRenderTarget(skinSize, options), faces: FACES, texel: 2.4 / skinSize },
      { name: relief ? 'fleshRelief' : 'flesh', shader: material(number, SECTIONS, FLESH_MAIN, relief), target: new WebGLRenderTarget(fleshSize, fleshSize, options), faces: [FACES[4]], texel: 2.6 / fleshSize },
    ])
    raw.push(...jobs)
    for (const { shader, texel } of jobs) { shader.uniforms.texel.value = texel; quad.material = shader; renderer.compile(scene, camera); yield false }
    for (const { name, shader, target, faces } of jobs) {
      while (!renderer.info.programs.every((program) => program.isReady())) yield false
      const before = renderer.getRenderTarget()
      quad.material = shader
      for (const [i, axes] of faces.entries()) { shader.uniforms.face.value = axes; shader.uniformsNeedUpdate = true; renderer.setRenderTarget(target, i); renderer.render(scene, camera) }
      renderer.setRenderTarget(before)
      shader.dispose()
      if (faces.length === 1) target.texture.anisotropy = 4
      look[name] = target
      yield false
    }
    raw.length = 0
    shelf.set(kind, look)
  }
  const raw = []

  return {
    cook,
    get(kind) { if (!shelf.has(kind)) { const work = cook(kind); while (!work.next().done); } return shelf.get(kind) },
    dispose() { plane.dispose(); for (const { shader, target } of raw) { shader.dispose(); target.dispose() } for (const look of shelf.values()) for (const target of Object.values(look)) target.dispose(); shelf.clear() },
  }
}
