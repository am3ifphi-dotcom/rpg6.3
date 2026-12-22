// GLSL for the deferred pixel-art renderer. Internal buffers are y-down (row 0 = top of screen).
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
float bayer(ivec2 p){ const float b[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (b[(p.y&3)*4+(p.x&3)]+.5)/16.; }
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
`;
export const VS_FULL = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

export const FS_WORLD = HEAD + `
uniform sampler2D uAlb,uNrm,uAux; uniform ivec2 uCam,uMap;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy)+uCam;
  if(any(lessThan(p,ivec2(0)))||any(greaterThanEqual(p,uMap))){ o0=vec4(0.); o1=vec4(.5,.5,0.,1.); o2=vec4(1.,1.,9./16.,1.); gl_FragDepth=0.; return; }
  vec3 a=texelFetch(uAlb,p,0).rgb,n=texelFetch(uNrm,p,0).rgb,x=texelFetch(uAux,p,0).rgb; int mb=int(x.b*255.+.5); int m=mb>>4;
  // micro relief from albedo luminance
  vec2 bp=vec2(0.); if(m!=8&&m!=9){ vec3 w=vec3(.3,.6,.1); float c=dot(a,w); bp.x=c-dot(texelFetch(uAlb,p+ivec2(1,0),0).rgb,w); bp.y=c-dot(texelFetch(uAlb,p+ivec2(0,1),0).rgb,w); }
  float D=n.b*510.-156.; vec2 nn=(n.rg*255.-128.)/120.+bp*.55;
  o0=vec4(a,float(mb&15)/15.); o1=vec4((nn*120.+128.)/255.,n.b,1.); o2=vec4(min(1.,x.r*1.012),x.g,float(m)/16.,1.);
  gl_FragDepth=m==9?0.:(D+512.)/2048.; }`;

export const VS_SPRITE = `#version 300 es
precision highp float;
layout(location=0) in vec2 q; layout(location=1) in vec4 a0; layout(location=2) in vec4 a1; layout(location=3) in vec4 a2; layout(location=4) in vec4 a3; layout(location=5) in vec4 a4; layout(location=6) in vec4 a5; layout(location=7) in vec4 a6;
uniform vec2 uRes; uniform int uPass; uniform vec2 uK;
out vec2 tc; flat out vec4 vR,vF,vT,vE; flat out vec4 vN; out float vH;
void main(){ float pad=a6.w!=0.?abs(a6.w)*1.7+2.:0.; vec2 t=q*(a1.xy+2.*pad)-pad; vec2 p=t-a1.zw; p*=a3.yz; p.x+=a3.w*(-p.y); float c=cos(a3.x),s=sin(a3.x); p=vec2(c*p.x-s*p.y,s*p.x+c*p.y);
  float mode=a2.z; float lift=a0.w; vec2 scr; float D; float hg=lift-p.y; bool kill=false;
  if(uPass==0){ scr=vec2(a0.x,a0.y-lift)+p; D=mode==1.?a0.z+1.5:a0.z+hg+1.5+a2.w; if(mode==2.)kill=true; if(mode==3.)D=-150.; }
  else if(uPass==1){ hg=max(hg,0.); scr=vec2(a0.x+p.x,a0.y)+uK*hg; D=0.; if(mode!=0.)kill=true; }
  else { scr=mode==2.?vec2(a0.x,a0.y)+p:vec2(a0.x+p.x,a0.y+hg*.94); D=mode==2.?-400.:a0.y; if(mode==1.||mode==3.)kill=true; }
  tc=t; vR=vec4(a2.xy,a1.xy); vF=a4; vT=a5; vE=a6; vN=vec4(c,s,sign(a3.y),sign(a3.z)); vH=hg;
  gl_Position=kill?vec4(2.,2.,2.,1.):vec4(scr/uRes*2.-1.,clamp((D+512.)/2048.,0.,1.)*2.-1.,1.); }`;

const SPR_FETCH = `
in vec2 tc; flat in vec4 vR,vF,vT,vE,vN; in float vH; uniform sampler2D uAtlas,uAtlasN; uniform float uTime;
ivec2 ipos(){ vec2 t=tc; float w=vE.w; if(w!=0.){ float k=w>0.?1.-t.y/vR.w:t.y/vR.w; k=clamp(k,0.,1.); float ph=vR.x*.13+vN.x; t.x+=floor(abs(w)*k*(sin(t.y*.05+uTime*1.9+ph)*.7+sin(t.y*.13-uTime*2.7+t.x*.03+ph)*.4)+.5); }
  if(any(lessThan(t,vec2(0.)))||any(greaterThanEqual(t,vR.zw))) return ivec2(-1); return ivec2(vR.xy)+ivec2(t); }
`;
export const FS_SPRITE = HEAD + SPR_FETCH + `
uniform int uOcc;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){ ivec2 ip=ipos(); if(ip.x<0) discard; vec4 c=texelFetch(uAtlas,ip,0); if(c.a<.2) discard; ivec2 fp=ivec2(gl_FragCoord.xy);
  if(vT.a<.999&&vT.a<=bayer(fp)) discard;
  if(uOcc==1){ if(((fp.x+fp.y)&1)==1) discard; o0=vec4(.32,.5,.95,.75); o1=vec4(.5,.5,.4,1.); o2=vec4(0.,1.,0.,0.); return; }
  float em=c.a>.995?0.:(1.-c.a)*2.125; vec3 n=texelFetch(uAtlasN,ip,0).xyz*2.-1.; n.xy*=vN.zw; n.xy=vec2(vN.x*n.x-vN.y*n.y,vN.y*n.x+vN.x*n.y);
  vec3 wn=normalize(vec3(n.x,.707*(n.y+n.z),.707*(n.z-n.y))); vec3 col=c.rgb*vT.rgb; col=mix(col,vF.rgb,vF.a);
  o0=vec4(col,clamp(em+vE.x+vF.a*.8,0.,1.)); o1=vec4((wn.xy*120.+128.)/255.,clamp((vH+0.+156.)/510.,0.,1.),1.); o2=vec4(vE.y,1.,vE.z/16.,0.); }`;
export const FS_SPR_SHADOW = HEAD + SPR_FETCH + `out vec4 o; void main(){ ivec2 ip=ipos(); if(ip.x<0) discard; if(texelFetch(uAtlas,ip,0).a<.2) discard; if(vT.a<.999&&vT.a<=bayer(ivec2(gl_FragCoord.xy))) discard; o=vec4(1.); }`;
export const FS_SPR_REFL = HEAD + SPR_FETCH + `uniform vec3 uTint; out vec4 o; void main(){ ivec2 ip=ipos(); if(ip.x<0) discard; vec4 c=texelFetch(uAtlas,ip,0); if(c.a<.2) discard; if(vT.a<.999&&vT.a<=bayer(ivec2(gl_FragCoord.xy))) discard; float em=c.a>.995?0.:(1.-c.a)*2.125; vec3 k=c.rgb*vT.rgb; k=mix(k,vF.rgb,vF.a); o=vec4(k*mix(uTint,vec3(1.35),clamp(em+vE.x,0.,1.)),1.); }`;

export const VS_GRASS = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec2 q; layout(location=1) in vec4 b0; layout(location=2) in vec4 b1; layout(location=3) in vec4 b2;
uniform vec2 uRes,uCam; uniform float uTime,uWind; uniform sampler2D uNoise,uAux; uniform vec3 uPush[6];
out vec2 tc; flat out vec4 vR; flat out vec4 vT; flat out float vS; out float vD;
void main(){ vec2 sz=b1.zw; vec2 t=q*sz; vec2 p=vec2(t.x-floor(sz.x*.5),t.y-sz.y); float k=-p.y/sz.y;
  float g=textureLod(uNoise,b0.xy*.0017+uTime*vec2(-.045,-.017),0.).r; float gu=smoothstep(.42,.78,g); float sw=(sin(uTime*2.3+b0.w)*.7+gu*5.5*uWind-1.)*k*b2.w;
  for(int i=0;i<6;i++){ vec2 d=b0.xy-uPush[i].xy; float l=length(d*vec2(1.,1.4)); float f=max(0.,1.-l/max(uPush[i].z,.01)); sw+=(d.x<0.?-1.:1.)*f*7.*k; p.y*=1.-.3*f; }
  p.x+=floor(sw+.5); vec2 ft=b0.xy-uCam-vec2(0.,b0.z); vec2 scr=ft+p; vD=b0.z-p.y; tc=t; vR=vec4(b1.xy,sz); vT=vec4(b2.rgb,gu); ivec2 ap=ivec2(b0.x,b0.y-b0.z); vS=texelFetch(uAux,clamp(ap,ivec2(0),textureSize(uAux,0)-1),0).r;
  gl_Position=vec4(scr/uRes*2.-1.,clamp((vD+1.+512.)/2048.,0.,1.)*2.-1.,1.); }`;
export const FS_GRASS = HEAD + `
in vec2 tc; flat in vec4 vR,vT; flat in float vS; in float vD; uniform sampler2D uAtlas;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){ if(any(greaterThanEqual(tc,vR.zw))||any(lessThan(tc,vec2(0.)))) discard; vec4 c=texelFetch(uAtlas,ivec2(vR.xy)+ivec2(tc),0); if(c.a<.2) discard; float em=c.a>.995?0.:(1.-c.a)*2.125; float up=1.-tc.y/vR.w;
  o0=vec4(c.rgb*vT.rgb*(.74+.3*up+vT.a*.2*up),em); o1=vec4(.5,.56,clamp((vD+156.)/510.,0.,1.),1.); o2=vec4(vS,1.,1./16.,1.); }`;

export const VS_LIGHT = `#version 300 es
precision highp float; layout(location=0) in vec2 q; layout(location=1) in vec4 l0; layout(location=2) in vec4 l1; uniform vec2 uRes; flat out vec4 vL,vC;
void main(){ float r=l0.w; vec2 c=vec2(l0.x,l0.y-l0.z*.5); vec2 e=vec2(r,r+l0.z*.5+20.); vec2 s=c+(q*2.-1.)*e; vL=l0; vC=l1; gl_Position=vec4(s/uRes*2.-1.,0.,1.); }`;
export const FS_LIGHT = HEAD + `flat in vec4 vL,vC; uniform sampler2D uG1,uG2; out vec4 o;
void main(){ ivec2 ip=ivec2(gl_FragCoord.xy); vec4 g=texelFetch(uG1,ip,0); if(g.b<=0.002) discard; float D=g.b*510.-156.; vec3 P=vec3(gl_FragCoord.x,gl_FragCoord.y+D,D); vec3 d=vL.xyz-P; float r=length(d)/vL.w; if(r>=1.) discard; float at=1.-r*r; at*=at; at=mix(at,at*at,.35);
  vec2 n2=(g.rg*255.-128.)/120.; vec3 n=vec3(n2,sqrt(max(0.,1.-dot(n2,n2)))); float nl=dot(n,normalize(d+vec3(0.,0.,3.))); float sp=texelFetch(uG2,ip,0).a; nl=sp<.5?.5+.6*nl:.22+.85*max(nl,0.); o=vec4(vC.rgb*vC.a*at*max(nl,0.),1.); }`;

export const FS_RIPPLE = HEAD + `uniform sampler2D uPrev; uniform ivec2 uShift; uniform vec4 uDrops[14]; uniform int uND; out vec4 o;
void main(){ ivec2 s=textureSize(uPrev,0); ivec2 p=ivec2(gl_FragCoord.xy)+uShift; if(any(lessThan(p,ivec2(1)))||any(greaterThanEqual(p,s-1))){ o=vec4(0.); return; }
  vec2 c=texelFetch(uPrev,p,0).rg; float a=texelFetch(uPrev,p+ivec2(1,0),0).r+texelFetch(uPrev,p-ivec2(1,0),0).r+texelFetch(uPrev,p+ivec2(0,1),0).r+texelFetch(uPrev,p-ivec2(0,1),0).r; float h=(a*.5-c.g)*.982; 
  for(int i=0;i<uND;i++){ float d=length((gl_FragCoord.xy-uDrops[i].xy)*vec2(1.,1.25)); h+=uDrops[i].w*smoothstep(uDrops[i].z,0.,d); } o=vec4(clamp(h,-1.5,1.5),c.r,0.,1.); }`;

export const FS_COMP = HEAD + `
uniform sampler2D uG0,uG1,uG2,uShadow,uLight,uRefl,uNoise,uSky,uCloud,uRip;
uniform vec3 uAmb,uKey,uL,uFill,uFogC,uVoidT,uWaterT; uniform vec2 uCam,uRes; uniform float uTime,uFog,uRays,uCloudSh,uSkyS,uMirror,uVoid,uSat,uWarp; uniform sampler2D uTitle; uniform vec4 uTt,uTk; out vec4 o;
vec3 cosmos(vec2 p){ vec2 s=vec2(textureSize(uSky,0)); vec3 c=texture(uSky,(floor(p)+.5)/s).rgb; float l=max(c.r,max(c.g,c.b)); if(l>.55){ float tw=.65+.6*sin(uTime*2.6+h21(floor(p/3.))*40.); c*=tw*1.25; } return c; }
vec3 clouds(vec2 sp){ vec2 s=vec2(textureSize(uCloud,0)); vec2 a=sp+uCam*.34+vec2(uTime*5.,0.); vec2 b=sp+uCam*.62+vec2(uTime*11.+137.,61.); vec3 c1=texture(uCloud,(floor(a)+.5)/s).rgb*vec3(.5,.52,.72); vec3 c2=texture(uCloud,(floor(b)+.5)/s).rgb; float m=texture(uNoise,b*.0016+vec2(uTime*.004,0.)).r*.7+texture(uNoise,b*.006).g*.3; float l=dot(c2,vec3(.33)); float k=step(.5,m+(l-.45)*.35); vec3 c=mix(c1,c2*.92,k); float g=texture(uNoise,sp*.002+uCam*.001-uTime*.006).b; return c*uVoidT*(.72+.6*g); }
vec3 pic(vec2 u){ ivec2 s=textureSize(uTitle,0); return texelFetch(uTitle,clamp(ivec2(floor(u)),ivec2(0),s-1),0).rgb; }
vec3 living(vec2 fp){ vec2 u=(fp-uTt.yz)/uTt.x; float by=bayer(ivec2(fp)); float cl=smoothstep(uTk.x,uTk.x+46.,u.y+14.*texture(uNoise,vec2(u.x*.006,.2)).r); float p0=fract(uTime*.045),p1=fract(p0+.5); vec2 fl=vec2(9.,1.)*(.6+.9*texture(uNoise,u*.004).g)*cl; vec3 a=pic(u-fl*(p0-.5)),b=pic(u-fl*(p1-.5)); vec3 c=by<abs(1.-2.*p0)?b:a;
  float l=max(c.r,max(c.g,c.b)); if(cl<.05&&l>.5&&uTk.y>0.) c*=.62+.75*(.5+.5*sin(uTime*2.4+h21(floor(u/3.))*50.));
  if(uTk.y>0.){ vec2 d=u-vec2(361.,48.); float r=length(d); float pu=.8+.2*sin(uTime*1.3); c+=vec3(1.,.74,.34)*(exp(-r*.06)*.34+exp(-r*.014)*.1)*pu; c+=vec3(1.,.8,.45)*(exp(-abs(d.y)*1.1)*exp(-abs(d.x)*.018)+exp(-abs(d.x)*1.1)*exp(-abs(d.y)*.022))*.6*pu;
    vec2 h=u-vec2(468.,84.); float hr=length(h); float an=atan(h.y,h.x); float ring=smoothstep(8.,0.,abs(hr-58.)); c+=c*ring*1.3*pow(max(0.,cos(an*1.5-uTime*.7)),6.)+vec3(1.,.7,.3)*exp(-abs(hr-58.)*.09)*.12*pu;
    float e=min(length((u-vec2(447.,107.))*vec2(1.,2.2)),length((u-vec2(463.,107.))*vec2(1.,2.2))); c+=vec3(1.3,1.,.55)*uTt.w*(exp(-e*.5)*3.+exp(-e*.06)*.8); c+=vec3(1.,.8,.5)*uTt.w*.12; }
  else { float w=smoothstep(.8,1.1,c.r+c.g*.5-c.b*.6); c+=c*w*(.35+.35*sin(uTime*5.+u.x*.15+u.y*.1))*uTk.z; }
  return c*uVoidT; }
void main(){ ivec2 ip=ivec2(gl_FragCoord.xy); vec2 fp=vec2(ip); vec4 g0=texelFetch(uG0,ip,0),g1=texelFetch(uG1,ip,0),g2=texelFetch(uG2,ip,0); int m=int(g2.b*16.+.5); float D=g1.b*510.-156.; float spr=1.-g2.a; float by=bayer(ip);
  vec2 wp=fp+uCam; vec3 col; vec3 lt=texelFetch(uLight,ip,0).rgb*.62; lt=lt/(1.+.42*max(lt.r,max(lt.g,lt.b))); float lm=max(lt.r,max(lt.g,lt.b)); if(lm>.001){ float q=(floor(lm*7.+by*.9)+.35)/7.; lt*=mix(1.,q/lm,.75); }
  float cs=smoothstep(.36,.62,texture(uNoise,(wp+vec2(0.,D))*.0011+uTime*vec2(.011,.005)).r); cs=mix(1.,.35+.65*cs,uCloudSh);
  if(m==9){ if(uVoid>1.5){ o=vec4(living(fp),1.); return; } col=uVoid<.5?clouds(fp):cosmos(fp+uCam*.3+vec2(uTime*2.,0.))*uVoidT; if(uVoid>.5){ float n=texture(uNoise,(fp+uCam*.5)*.0024+uTime*.008).r; col+=uFogC*smoothstep(.5,.85,n)*.35; } o=vec4(col,1.); return; }
  if(m==8){ vec2 rt=vec2(textureSize(uRip,0)); vec2 rc=(fp+.5)*.5/rt; vec2 e=1./rt; float hx=texture(uRip,rc+vec2(e.x,0.)).r-texture(uRip,rc-vec2(e.x,0.)).r, hy=texture(uRip,rc+vec2(0.,e.y)).r-texture(uRip,rc-vec2(0.,e.y)).r; vec2 rn=vec2(hx,hy);
    float n1=texture(uNoise,wp*vec2(.0042,.0075)+vec2(uTime*.021,uTime*.013)).r,n2=texture(uNoise,wp*vec2(.009,.016)-vec2(uTime*.017,uTime*.024)).g; vec2 ds=floor(rn*34.+(vec2(n1,n2)-.5)*vec2(9.,13.)+.5);
    vec3 sky=cosmos(fp+uCam*uSkyS+ds)*uWaterT; float gx=texture(uNoise,(fp+uCam*.4)*.0019+uTime*.006).b; sky+=vec3(.05,.22,.34)*smoothstep(.45,.8,gx)*.55+vec3(.3,.06,.28)*smoothstep(.5,.85,texture(uNoise,(fp+uCam*.4)*.0014-uTime*.005+.4).a)*.45;
    ivec2 rp=clamp(ip+ivec2(ds*vec2(.8,.7)),ivec2(0),ivec2(uRes)-1); vec4 rf=texelFetch(uRefl,rp,0); col=mix(sky,rf.rgb*.9,rf.a*.72);
    float sd=g2.g; col=mix(uFogC*.55+vec3(.1,.2,.3)*uAmb,col,smoothstep(0.,.55,sd+(n1-.5)*.2)); float sh=texelFetch(uShadow,ip,0).r; col*=(1.-.3*sh)*mix(.72,1.,g2.r);
    float f=sd*46.-3.5-3.*sin(uTime*1.1+n1*14.+wp.x*.03); if(abs(f)<.9||abs(f-6.)<.45) col+=vec3(.42,.5,.62)*(1.-sd); float sl=rn.x*-.8+rn.y*-1.; col+=vec3(.75,.9,1.25)*smoothstep(.05,.34,sl)*.85; col-=vec3(.1,.08,.05)*smoothstep(.05,.3,-sl); float gl=smoothstep(.735,.76,n1*.5+n2*.5+by*.02); col+=vec3(.35,.5,.75)*gl*.5; col+=lt*(.16+.6*smoothstep(.02,.2,abs(sl)))*.8; }
  else { vec2 n2=(g1.rg*255.-128.)/120.; vec3 n=vec3(n2,sqrt(max(0.,1.-dot(n2,n2)))); float nl=dot(n,uL); float sun=g2.r; if(spr<.5) sun*=1.-.82*texelFetch(uShadow,ip,0).r; sun*=cs;
    float k=spr>.5?clamp(nl*.8+.32,0.,1.):max(nl,0.); k*=sun; k=(floor(k*6.+by*.85))/6.; float fl=max(0.,dot(n,normalize(vec3(.35,.8,.45)))); 
    vec3 li=uAmb*g2.g*(.78+.3*n.z)+uKey*k*1.25+uFill*fl+lt; float rim=spr*smoothstep(.45,.95,dot(n,normalize(vec3(uL.xy,.25))))*sun; col=g0.rgb*li+uKey*rim*.16; col+=g0.rgb*g0.a*1.25;
    if(m==12){ vec3 cs2=cosmos(fp*1.+uCam*.35+vec2(D,-D)*.3+vec2(uTime*7.,uTime*3.)); col=mix(col,cs2*1.7+g0.rgb*.35,.8); }
    if((m==7||m==11)&&uMirror>0.){ float w=texture(uNoise,wp*.02).r; ivec2 rp=clamp(ip+ivec2(vec2(w-.5,w-.5)*4.),ivec2(0),ivec2(uRes)-1); vec4 rf=texelFetch(uRefl,rp,0); vec3 rs=cosmos(fp+uCam*.45)*.55; col+=mix(rs,rf.rgb*.95,rf.a)*uMirror*(m==7?1.:.4)*g2.g; }
    if(D<-6.){ float v=smoothstep(-20.,-150.,D+18.*(texture(uNoise,wp*.005+uTime*.01).r-.5)); vec3 vc=uVoid<.5?clouds(fp):cosmos(fp+uCam*.3)*uVoidT; col=mix(col,vc,floor(v*8.+by)/8.); } }
  // drifting ground mist, lit by lamps
  float fn=texture(uNoise,(wp+vec2(0.,D*.6))*vec2(.0013,.0026)+uTime*vec2(.009,.002)).r*.6+texture(uNoise,(wp+vec2(0.,D*.6))*vec2(.0041,.0075)-uTime*vec2(.013,0.)).b*.4; float fa=uFog*smoothstep(.36,.74,fn)*smoothstep(130.,-10.,D); fa=(floor(fa*10.+by*.8))/10.; col=mix(col,uFogC*(.45+.55*uAmb.b)+lt*.24,clamp(fa,0.,.8));
  // god rays
  if(uRays>0.){ vec2 rd=normalize(vec2(-uL.x,-uL.y+.55)); float u=dot(fp+uCam*.85,vec2(-rd.y,rd.x)); float ry=texture(uNoise,vec2(u*.0017+uTime*.004,.31)).r*.6+texture(uNoise,vec2(u*.0049-uTime*.006,.72)).g*.4; ry=smoothstep(.5,.74,ry)*(1.1-.8*fp.y/uRes.y); ry=(floor(ry*6.+by*.9))/6.; col+=uKey*ry*uRays; }
  float g=dot(col,vec3(.3,.59,.11)); col=mix(vec3(g),col,uSat); o=vec4(max(col,0.),1.); }`;

export const VS_PART = `#version 300 es
precision highp float; layout(location=0) in vec2 q; layout(location=1) in vec4 p0; layout(location=2) in vec4 p1; layout(location=3) in vec4 p2; layout(location=4) in vec4 p3; uniform vec2 uRes; out vec2 uv; flat out vec4 vC,vK,vX;
void main(){ vec2 e=(q*2.-1.); uv=e; vec2 s=vec2(p0.w*.5,p3.x*.5); vec2 p=e*s; float c=cos(p2.y),n=sin(p2.y); p=vec2(c*p.x-n*p.y,n*p.x+c*p.y); vec2 scr=p0.xy+p; vC=p1; vK=p2; vX=vec4(p3.xyz,p0.w); gl_Position=vec4(scr/uRes*2.-1.,clamp((p0.z+512.)/2048.,0.,1.)*2.-1.,1.); }`;
export const FS_PART = HEAD + `in vec2 uv; flat in vec4 vC,vK,vX; uniform float uTime; out vec4 o;
float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; float t=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*t); }
void main(){ int k=int(vK.x+.5); float a=1.; vec3 c=vC.rgb; float r=length(uv); vec2 px=uv*vec2(vX.w,vX.x)*.5; ivec2 ip=ivec2(gl_FragCoord.xy); float by=bayer(ip);
  if(k==0){} else if(k==1){ a=max(0.,1.-r); a*=a; } 
  else if(k==2){ float e=abs(uv.y)+uv.x*uv.x*.75; if(e>.8) discard; if(uv.y>.1) c*=.62; }
  else if(k==3){ float w=vX.y; float d=abs(r-.9)*vX.w*.5; if(d>w) discard; }
  else if(k==4){ a=(1.-abs(uv.y))*smoothstep(-1.,.8,uv.x); if(abs(uv.y)>.75) discard; }
  else if(k==5){ float d=min(abs(uv.x)*abs(uv.x)*1.+abs(uv.y)*9.,abs(uv.y)*abs(uv.y)*1.+abs(uv.x)*9.); a=max(0.,1.-d)*max(0.,1.-r*.6); }
  else if(k==6){ float n=h21(floor(px/2.)+floor(vK.y*10.)); if(r+n*.35>1.) discard; if(vC.a<by) discard; a=1.; c*=.8+.35*step(uv.y,-.1); o=vec4(c,1.); return; }
  else if(k==8){ // circle telegraph
    if(r>1.) discard; float R=vX.w*.5; float edge=(1.-r)*R; float pr=vX.y; a=edge<1.6?1.:(r<pr?.42:.14); float st=step(.5,fract((px.x+px.y)*.09-uTime*1.6)); if(edge>=1.6) a*=.75+.45*st; if(abs(r-pr)*R<1.3) a=1.; }
  else if(k==9){ // line telegraph
    vec2 h=vec2(vX.w,vX.x)*.5; float ed=min(h.x-abs(px.x),h.y-abs(px.y)); float pr=vX.y; a=ed<1.6?1.:((uv.x*.5+.5)<pr?.42:.14); if(ed>=1.6) a*=.7+.5*step(.5,fract(px.x*.05-uTime*2.4+abs(px.y)*.05)); }
  else if(k==10){ // rune circle
    float R=vX.w*.5; float an=atan(uv.y,uv.x)+uTime*.35*vX.z; float d=min(abs(r-.96),abs(r-.86))*R; float e=1e3; for(int i=0;i<8;i++){ float t=float(i)*.785398+uTime*.35*vX.z,u=t+2.35619; e=min(e,seg(uv,vec2(cos(t),sin(t))*.84,vec2(cos(u),sin(u))*.84)*R); } float ru=step(.35,h21(vec2(floor(an*14.),3.)))*step(.88,r)*step(r,.94)*step(.4,fract(an*14.)); float cc=abs(r-.34)*R; a=(d<1.?1.:0.)+(e<.8?.75:0.)+ru*.9+(cc<1.?1.:0.)+max(0.,.22-r*.18); if(r>1.) discard; a*=step(r,vX.y); }
  else if(k==11){ float w=vX.y; float d=(r-.92)*vX.w*.5; if(d>1.||d<-w) discard; a=smoothstep(-w,0.,d); a=floor(a*5.+by)/5.; }
  else if(k==12){ a=max(0.,1.-r); a=floor(a*5.+by*.9)/5.; }
  else if(k==13){ // beam (x along)
    float v=abs(uv.y); float n=.8+.2*sin(px.x*.12-uTime*40.); float core=smoothstep(.5*n,.2,v); a=(max(0.,1.-v/n)*.6+core*1.2)*smoothstep(-1.,-.97,uv.x); c=mix(c,vec3(1.3),core); }
  a*=vC.a; o=vec4(c*a,a*(1.-vK.z)); }`;

export const VS_TRI = `#version 300 es
precision highp float; layout(location=0) in vec4 t0; layout(location=1) in vec4 t1; layout(location=2) in vec4 t2; uniform vec2 uRes; out vec4 vC; out vec4 vX;
void main(){ vC=t1; vX=t2; gl_Position=vec4(t0.xy/uRes*2.-1.,clamp((t0.z+512.)/2048.,0.,1.)*2.-1.,1.); }`;
// ribbon into g-buffer: t2 = (across -1..1, along, emissive, sun)
export const FS_RIBBON = HEAD + `in vec4 vC,vX; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){ float v=vX.x; vec3 c=vC.rgb*(v>.35?.6:v<-.45?1.3:1.); c*=.88+.24*step(.5,fract(vX.y*.18)); vec3 n=normalize(vec3(0.,v*.7+.4,.7)); o0=vec4(c,vX.z); o1=vec4((n.xy*120.+128.)/255.,.4,1.); o2=vec4(vX.w,1.,0.,0.); }`;
// slash trail: t2 = (across 0..1, along 0..1, age, seed)
export const FS_SLASH = HEAD + `in vec4 vC,vX; uniform sampler2D uNoise; out vec4 o;
void main(){ float a=vX.x,l=vX.y,t=vX.z; float n=texture(uNoise,vec2(l*.5+vX.w,a*.35+t*.2)).r; float w=a; float cut=t*1.25+(1.-l)*.55; if(w*.8+n*.45<cut) discard; float core=smoothstep(.6,.92,a); vec3 c=mix(vC.rgb,vec3(1.35),core); float al=vC.a*(a>.9?1.:.35+.6*a); al=floor(al*5.+bayer(ivec2(gl_FragCoord.xy))*.9)/5.; o=vec4(c*al,al*.35); }`;

export const FS_BRIGHT = HEAD + `uniform sampler2D uT; uniform float uTh; out vec4 o; void main(){ vec2 s=vec2(textureSize(uT,0)); vec2 u=gl_FragCoord.xy*2./s; vec2 e=.5/s; vec3 c=(texture(uT,u+e*vec2(-1.,-1.)).rgb+texture(uT,u+e*vec2(1.,-1.)).rgb+texture(uT,u+e*vec2(-1.,1.)).rgb+texture(uT,u+e*vec2(1.,1.)).rgb)*.25; float l=max(c.r,max(c.g,c.b)); o=vec4(min(c*smoothstep(uTh,uTh+.55,l),vec3(3.)),1.); }`;
export const FS_DOWN = HEAD + `uniform sampler2D uT; out vec4 o; void main(){ vec2 s=vec2(textureSize(uT,0)); vec2 u=gl_FragCoord.xy*2./s; vec2 e=1./s; vec3 c=texture(uT,u).rgb*.4+(texture(uT,u+e*vec2(-1.5,-1.5)).rgb+texture(uT,u+e*vec2(1.5,-1.5)).rgb+texture(uT,u+e*vec2(-1.5,1.5)).rgb+texture(uT,u+e*vec2(1.5,1.5)).rgb)*.15; o=vec4(c,1.); }`;
export const FS_UP = HEAD + `uniform sampler2D uT,uB; uniform float uMix; out vec4 o; void main(){ vec2 s=vec2(textureSize(uB,0)); vec2 u=gl_FragCoord.xy/s; vec2 e=1./vec2(textureSize(uT,0)); vec3 c=(texture(uT,u+e*vec2(-1.,0.)).rgb+texture(uT,u+e*vec2(1.,0.)).rgb+texture(uT,u+e*vec2(0.,-1.)).rgb+texture(uT,u+e*vec2(0.,1.)).rgb)*.25; o=vec4(texture(uB,u).rgb+c*uMix,1.); }`;
export const FS_FINAL = HEAD + `uniform sampler2D uS,uBl; uniform vec2 uOut,uSub,uRes; uniform float uScale,uBloom,uCA,uFade,uTime,uVig,uZoom,uDmg; uniform vec3 uFlash,uFadeC,uLift,uGain; uniform float uFlashA; out vec4 o;
vec3 smp(vec2 p){ return texelFetch(uS,clamp(ivec2(floor(p)),ivec2(0),ivec2(uRes)-1),0).rgb; }
void main(){ vec2 f=vec2(gl_FragCoord.x,uOut.y-gl_FragCoord.y); vec2 c0=uOut*.5; f=c0+(f-c0)/uZoom; vec2 p=f/uScale+uSub; vec2 v=(f/uOut-.5); vec3 c=smp(p); if(uCA>.01){ vec2 d=v*uCA*6.; c.r=smp(p+d).r; c.b=smp(p-d).b; }
  vec3 b=texture(uBl,p/uRes).rgb; c+=b*uBloom*.26; c=c*uGain+uLift; vec3 hi=.72+(1.-exp(-(max(c,.72)-.72)*1.9))*.3; c=mix(c,hi,step(.72,c));
  float vg=dot(v*vec2(.95,1.05),v*vec2(.95,1.05)); c*=1.-uVig*smoothstep(.08,.62,vg*1.5); c=mix(c,vec3(.75,.05,.12)*(.3+c),uDmg*smoothstep(.1,.5,vg*1.6)); c=mix(c,uFlash,uFlashA); c=mix(c,uFadeC,uFade); o=vec4(pow(max(c,0.),vec3(.94)),1.); }`;
