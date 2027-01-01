(function (root) {
'use strict';
// Tamaño chico: 1 en las portadas de la app (hasta 320 px de alto), 0 a pantalla completa. Ahí el movimiento necesita más amplitud para notarse.
const VIVA=cv=>{const h=cv.clientHeight;return h?Math.min(Math.max((380-h)/60,0),1):0};
// Franja baja: se compone el cuadro 16:9 entero y se muestra solo la parte del punto de interés, como object-position en la imagen fija.
const FRANJA=(cv,vi,p)=>{const w=cv.width,H=cv.height,h=vi&&w/H>16/9?w*9/16:H;return{h,sube:(h-H)*p/100}};
const CAMARA=(t,v)=>1+v*(.04+.04*Math.sin(t*.39));            // la mirada se acerca y se aleja, muy despacio
// Espejo de agua: la Vía Láctea gira despacio sobre un salar inundado, el agua la refleja con ondas mínimas y el amanecer crece. Sin bibliotecas.
// Imágenes: Vía Láctea (diferencia con el cielo) y estrellas; cielo del amanecer y máscara de las montañas.
const ESPEJO_FS=`precision highp float;uniform float VI;uniform vec2 R;uniform vec3 E;uniform float T,S,X;uniform sampler2D I,M;
const float HZ=634.;
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.7);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
vec2 gira(vec2 q){float a=.020*sin(T*.045);vec2 d=q-vec2(960.,1500.);return vec2(960.,1500.)+vec2(d.x*cos(a)-d.y*sin(a),d.x*sin(a)+d.y*cos(a));}
// el cielo sin montañas: degradado, Vía Láctea y estrellas que titilan
vec3 cielo(vec2 q,float est){
 float y=clamp(q.y,1.,632.),x=clamp(q.x,2.,1918.);vec3 c=texture2D(M,vec2(x/1920.,y/1280.)).rgb;
 vec2 g=gira(q);g=vec2(clamp(g.x,2.,1918.),clamp(g.y,2.,637.));
 float funde=smoothstep(612.,300.,q.y+34.*(ns(g*vec2(.022,.014))-.5));funde*=mix(funde,1.,.45);     // la Vía Láctea se disuelve de a poco en el amanecer
 float baja=smoothstep(610.,410.,q.y);
 vec3 v=(texture2D(I,vec2(g.x/1920.,g.y/1280.)).rgb-.50196)*2.;
 float late=1.+(.16+.16*VI)*sin(T*(.5+.35*VI)+g.y*.012)*baja;c=max(c+v*(1.12*late+.20*S)*funde,0.);
 float vx=(g.x-1035.)/105.;c+=vec3(.150,.105,.088)*exp(-vx*vx)*smoothstep(330.,520.,g.y)*smoothstep(640.,500.,g.y)*(.8+.5*ns(g*vec2(.03,.02)));   // su resplandor sigue hasta el horizonte
 vec3 e=texture2D(I,vec2(g.x/1920.,(g.y+640.)/1280.)).rgb;float ti=.62+.85*ns(g*.12+vec2(T*.10,T*.85));
 return 1.-(1.-min(c,1.))*(1.-min(e*ti*est*baja*(1.-.18*S),1.));}
float monte(vec2 q){return texture2D(M,vec2(clamp(q.x,2.,1918.)/1920.,(clamp(q.y,1.,633.)+640.)/1280.)).r;}
// la luz del amanecer, que crece desde el centro del horizonte
vec3 alba(vec2 q){vec2 d=(q-vec2(985.,HZ-4.))*vec2(1.,2.1);float r=length(d);
 float an=atan(-d.y,d.x),ra=(.5+.5*sin(an*11.+T*.06)*sin(an*6.-T*.045))*smoothstep(30.,190.,r);
 return vec3(1.,.58,.14)*exp(-r/(230.+190.*S))*(.26+.48*S)+vec3(1.,.82,.36)*exp(-r/(52.+66.*S))*(.26+.62*S)+vec3(1.,.96,.80)*exp(-r/(16.+26.*S))*.85*S+vec3(1.,.72,.36)*ra*exp(-r/(190.+210.*S))*.26*S;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y),q=E.xy+p/E.z;vec3 c;
 float dy=q.y-HZ;
 vec3 lu=alba(q);
 // cielo y montañas
 vec3 a=vec3(0.),b=vec3(0.);
 if(dy<1.){a=1.-(1.-cielo(q,1.))*(1.-min(lu,.98));float m=monte(q);
  vec3 mo=mix(vec3(.052,.056,.088),vec3(.030,.030,.044),smoothstep(-34.,-4.,dy))*(.85+.3*ns(q*vec2(.06,.16)))+vec3(.34,.18,.06)*exp(-abs(q.x-985.)/260.)*(.12+.6*S);a=mix(a,mo,m);}
 // agua: el mismo cielo, dado vuelta, con ondas muy finas que se achican hacia el horizonte
 if(dy>-1.){float D=max(dy,.6),z=420./(D+9.);vec2 w=vec2((q.x-985.)*z*.0125,z*3.2);           // punto sobre el agua, en perspectiva
  float fi=1./(1.+z*z*.006);
  vec2 o=vec2(ns(w*vec2(1.6,2.2)+vec2(T*.10,T*.22)),ns(w*vec2(1.3,2.6)+vec2(7.-T*.08,T*.17)))-.5;
  o+=(vec2(ns(w*vec2(5.,7.)+vec2(-T*.21,T*.40)),ns(w*vec2(4.,8.)+vec2(3.+T*.16,-T*.36)))-.5)*.45*fi;
  float am=pow(D,.72);vec2 off=vec2(o.x*.34,o.y*1.05)*am*(.30+.26*VI);
  vec2 s=vec2(q.x+off.x,HZ-D*1.0+off.y);s.y=min(s.y,HZ-1.);
  // si el agua es más alta que el cielo guardado, el reflejo se comprime cerca de la orilla
  s.y=s.y<60.?60.-58.*(1.-exp((s.y-60.)/58.)):s.y;
  float es=.5+D*.0032;vec3 cc=vec3(0.);float mm=0.;
  for(int i=0;i<5;i++){float f=float(i)-2.;vec2 u=s+vec2(0.,f*es);cc+=cielo(u,.95);mm+=monte(u);}
  cc/=5.;mm/=5.;vec3 lr=alba(vec2(s.x,s.y));lr+=vec3(1.,.74,.34)*exp(-abs(q.x-985.+off.x*2.)/(26.+D*.22))*exp(-D/(120.+190.*S))*(.05+.34*S)*(.75+1.1*o.y);
  cc=1.-(1.-cc)*(1.-min(lr*.92,.98));cc=mix(cc,vec3(.050,.050,.070)+vec3(.34,.18,.06)*exp(-abs(q.x-985.)/260.)*(.10+.5*S),mm*.94);
  float fr=mix(.62,.94,exp(-D/210.));b=cc*fr*mix(vec3(.95,.95,1.05),vec3(1.),exp(-D/120.))+vec3(.006,.010,.018);
  b*=1.+(ns(w*vec2(.9,1.5)+vec2(T*.12,T*.95))-.5)*.34*VI*fi;b+=vec3(.9,.7,.45)*max(o.y,0.)*(.03*S+.10*VI)*fi;
  b=mix(b,b*.55,exp(-D/1.6)*.7);}
 c=mix(a,b,smoothstep(-.6,.6,dy));
 c+=(h2(gl_FragCoord.xy+fract(T)*61.)-.5)/255.;gl_FragColor=vec4(c,1.);}`;
const ESPEJO_CICLO=44,ESPEJO_QUIETO=22;                                   // la luz crece hasta la mitad del ciclo y vuelve
function espejoEscena(cv){
 const g=cv.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power'});if(!g)return null;
 const hp=g.getShaderPrecisionFormat(g.FRAGMENT_SHADER,g.HIGH_FLOAT);if(!hp||!hp.precision)return null;
 const sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS)&&!g.isContextLost())throw new Error(g.getShaderInfoLog(o));return o};
 const pr=g.createProgram();g.attachShader(pr,sh(g.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));g.attachShader(pr,sh(g.FRAGMENT_SHADER,ESPEJO_FS));g.linkProgram(pr);if(!g.getProgramParameter(pr,g.LINK_STATUS))return null;g.useProgram(pr);
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);const a=g.getAttribLocation(pr,'a');g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0);
 const U={};for(const n of['VI','R','E','T','S','X','I','M'])U[n]=g.getUniformLocation(pr,n);g.uniform1i(U.I,0);g.uniform1i(U.M,1);let hay=false;
 return{
  suma(i,img,mask){[img,mask].forEach((im,j)=>{g.activeTexture(g.TEXTURE0+j);g.bindTexture(g.TEXTURE_2D,g.createTexture());g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,im);for(const[k,v]of[[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR]])g.texParameteri(g.TEXTURE_2D,k,v)});hay=true},
  listo:()=>hay,
  dibuja(t){if(!hay)return;const w=cv.width,vi=VIVA(cv),{h,sube}=FRANJA(cv,vi,61);
   // la línea del horizonte queda un poco por debajo del centro en horizontal, y al medio en vertical
   const z=Math.max(w/1908,h/1236,Math.min(h/1072,w/900)),an=w/z,alto=h/z,x=Math.min(Math.max((an>1500?960:985)-an/2,6),1914-an),y=alto<1000?Math.max(4,634-alto*.62):4;
   const S=Math.pow(.5-.5*Math.cos(2*Math.PI*(t*(1+.5*vi)+5*vi)/ESPEJO_CICLO),1.3),X=0;
   g.viewport(0,0,w,cv.height);g.uniform2f(U.R,w,sube+cv.height);const ca=CAMARA(t,vi);g.uniform1f(U.VI,vi);g.uniform3f(U.E,985-(985-x)/ca,620-(620-y)/ca,z*ca);g.uniform1f(U.X,X);g.uniform1f(U.T,t%3600);g.uniform1f(U.S,S);g.drawArrays(g.TRIANGLES,0,3)}}}

// Contrato: ver js/cover.js. Partes: [imagen, máscara].
(root.Scenes = root.Scenes || {}).espejo={crear:espejoEscena};
})(window);
