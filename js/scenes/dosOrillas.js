(function (root) {
'use strict';
// Tamaño chico: 1 en las portadas de la app (hasta 320 px de alto), 0 a pantalla completa. Ahí el movimiento necesita más amplitud para notarse.
const VIVA=cv=>{const h=cv.clientHeight;return h?Math.min(Math.max((380-h)/60,0),1):0};
// Franja baja: se compone el cuadro 16:9 entero y se muestra solo la parte del punto de interés, como object-position en la imagen fija.
const FRANJA=(cv,vi,p)=>{const w=cv.width,H=cv.height,h=vi&&w/H>16/9?w*9/16:H;return{h,sube:(h-H)*p/100}};
// Meditación 02: el río va hacia el mar y la luz dorada llega de las dos orillas a la vez hasta unirse en el sol. Una sola imagen, sin avance de cámara. Sin bibliotecas.
// Máscara: rojo = agua, verde = hojas, azul = cielo.
const DOS_FS=`precision highp float;uniform float VI;uniform vec2 R;uniform vec3 E;uniform float T,F,A,S,V,N;uniform sampler2D I,M;
const vec2 D=vec2(1920.,1600.),SOL=vec2(957.,1062.);const float HZ=1151.;
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.7);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
vec3 im(vec2 q){return texture2D(I,q/D).rgb;}vec3 ma(vec2 q){return clamp((texture2D(M,q/D).rgb-.03)/.94,0.,1.);}
void main(){
 vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y),q=E.xy+p/E.z;vec3 m=ma(q);
 vec2 v=q-SOL;float r=length(v),ax=abs(v.x)/V;                                   // ax: 0 en el sol, 1 en el borde de lo que se ve
 // hojas y nubes
 float gu=.45+.55*ns(vec2(q.x*.0022-T*.15,T*.07)),fa=q.x*.013+q.y*.009;
 vec2 sw=(vec2(sin(T*.95+fa)+.5*sin(T*1.7+fa*2.7+ns(q*.02)*4.),.4*sin(T*1.2+fa*1.8+1.))*gu*2.6+(vec2(ns(q*.045+T*.5),ns(q*.045+vec2(9.,-T*.45)))-.5)*2.6)*m.g*smoothstep(80.,420.,r)*(1.+1.0*VI);
 float lejos=smoothstep(70.,260.,r)*m.b*m.b;sw+=vec2(sin(T*.0785)*7.,0.)*lejos;
 vec3 c=im(q-sw);float g1=0.,es=0.;
 if(m.r>.01&&q.y>HZ-2.){
  float h=max(q.y-HZ,5.),lh=log(h),g=1./h;vec2 P=vec2((q.x-SOL.x)*g,g);           // superficie del agua en perspectiva
  float f=T/(3.4-.5*VI),a1=fract(f),a2=fract(f+.5),k=abs(2.*a1-1.),fu=smoothstep(.35,.95,m.r);
  float pa=min(.085*h,30.)*fu*(1.+1.0*VI);vec2 dir=-normalize(vec2((q.x-SOL.x)*.62,h+26.));     // la corriente se aleja, hacia el mar
  vec2 rz=vec2(ns(vec2(P.x*9.,lh*7.+T*.8))-.5,ns(vec2(P.x*7.+5.,lh*9.+T*1.1))-.5)*vec2(.030,.022)*h*m.r+vec2(ns(q*.05+vec2(T*.6,T))-.5,ns(q*vec2(.04,.09)+vec2(0.,T*1.2))-.5)*vec2(2.,1.6)*m.r;rz*=1.+1.1*VI;
  float ref=exp(-pow(v.x/(30.+.10*h),2.));                                          // columna del reflejo del sol
  rz.x+=ref*(sin(lh*21.+T*2.3)+.7*sin(lh*37.-T*3.1))*min(1.2+.016*h,6.)*m.r;        // tiembla
  rz.y+=sin(lh*17.+T*1.7+3.*ns(vec2(P.x*6.,T*.3)))*min(h*.005+.2,1.5)*m.r;
  vec2 s1=q-dir*pa*(a1-.5)+rz,s2=q-dir*pa*(a2-.5)+rz;
  s1=mix(q+rz*.3,s1,smoothstep(.2,.6,ma(s1).r));s2=mix(q+rz*.3,s2,smoothstep(.2,.6,ma(s2).r));   // no arrastra piedras ni orillas
  vec3 a=mix(im(s1),im(s2),k);
  vec2 qe=q*mix(1.,.5,VI);es=ns(vec2(qe.x*.055,qe.y*.16+T*.9))*ns(vec2(qe.x*.11-T*.5,qe.y*.27+T*1.2));float La=dot(a,vec3(.3,.55,.15)),Lb=dot(mix(im(s1+vec2(0.,5.))+im(s1-vec2(0.,5.)),im(s2+vec2(0.,5.))+im(s2-vec2(0.,5.)),k),vec3(.15,.275,.075));
  g1=smoothstep(.16,.42,es)*smoothstep(.015,.11,La-Lb);                              // destellos solo en las crestas de las ondas
  g1=mix(g1,smoothstep(.13,.36,es)*smoothstep(.0,.09,La-Lb),VI);a+=vec3(1.,.80,.42)*ref*g1*.55*fu+vec3(1.,.90,.66)*g1*fu*.34*VI*smoothstep(.10,.40,La);a*=1.+ref*.16*(ns(vec2(T*2.,lh*12.+T*1.5))-.5);
  a*=1.+(ns(vec2(P.x*5.,lh*7.+T*.8))-.5)*.14*fu;a*=1.+(ns(vec2(P.x*3.4,lh*4.6+T*1.0))-.5)*.50*VI*fu;
  c=mix(c,a,smoothstep(0.,.25,m.r));}
 // la luz que entra por los dos lados y se queda encendida detrás de su frente
 c=mix(c,im(vec2(1200.,min(q.y,440.))),N*smoothstep(720.,535.,q.y));                // en vertical, las nubes se disuelven en el cielo agregado
 float L=dot(c,vec3(.3,.55,.15)),on=ax+.16*(ns(q*.0042+vec2(0.,T*.10))-.5)+.05*(ns(q*.016-T*.12)-.5)+.10*smoothstep(HZ,HZ-600.,q.y);
 float de=smoothstep(F-.10,F+.34,on)*A,bo=exp(-pow((on-F-.07)/.13,2.))*A;           // lo ya iluminado, y el borde que avanza
 vec3 oro=vec3(1.,.70,.24);
 float man=.55+.75*ns(q*.021+vec2(T*.10,-T*.05));
 vec3 hoja=c*vec3(2.1,1.35,.50)*de*man+oro*(smoothstep(.06,.45,L)*.55+.09)*bo;
 float sr=ns(vec2(q.x*.008-T*.10,log(max(q.y-HZ,5.))*13.+T*1.1));
 vec3 agua=oro*(de*(.05+.34*smoothstep(.45,.85,sr)*(.4+L))+bo*(.16+.24*smoothstep(.4,.8,sr)))+vec3(1.,.80,.50)*g1*(de*.75+bo*.9);
 vec3 cie=(oro*(smoothstep(.42,.80,L)*.20+.04)*de+oro*.13*bo)*smoothstep(HZ-820.,HZ-260.,q.y);
 vec3 tie=c*vec3(1.2,.75,.25)*de+oro*L*.35*bo;
 float rs=max(1.-m.r-m.g-m.b,0.)*smoothstep(HZ-30.,HZ+6.,q.y);
 // el cielo que asoma entre las hojas y junto a las copas no recibe la luz de los árboles
 float cp=smoothstep(HZ-60.,HZ-170.,q.y),ci=smoothstep(0.,.14,c.b-c.r)*smoothstep(.28,.46,L)*cp;
 hoja=mix(hoja,c*vec3(2.1,1.35,.50)*(de*man+bo*.8)*max(1.-L/.62,0.),cp);           // suma menos cuanto más claro es el punto: conserva el dibujo de las hojas
 vec3 lu=hoja*(1.-ci)*m.g*m.g*.78*mix(.42,1.,smoothstep(120.,520.,r))+agua*m.r+cie*m.b*.9+tie*rs*.7;
 // el encuentro en el sol
 float e=E.z*r,an=atan(v.y,v.x),la=.5-.5*cos(T*.785);
 float ra=smoothstep(.35,.9,.5+.5*sin(an*11.+T*.10)*sin(an*7.-T*.07))+.5*smoothstep(.4,.95,.5+.5*sin(an*23.-T*.09)*sin(an*17.+T*.06));
 lu+=vec3(1.,.66,.22)*ra*exp(-r/(170.+430.*S))*smoothstep(30.,110.,r)*(.035+.30*S+.035*la)+vec3(1.,.66,.24)*exp(-r/(70.+230.*S+16.*la))*(.03+.46*S+.05*la)+vec3(1.,.80,.50)*S*S*(.06+.36*exp(-r/430.));
 c=1.-(1.-clamp(c,0.,1.))*(1.-clamp(lu,0.,.95));
 c+=(h2(gl_FragCoord.xy+fract(T)*61.)-.5)/255.;gl_FragColor=vec4(c,1.);}`;
const DOS_CICLO=30,ENCUENTRO=16.5;                                      // segundos de cada ciclo y momento en que las dos luces se unen
function dosOrillas(cv,{stay=false}={}){   // stay: al unirse, la luz se queda (reproductor); si no, el ciclo vuelve a empezar
 const g=cv.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power'});if(!g)return null;
 const hp=g.getShaderPrecisionFormat(g.FRAGMENT_SHADER,g.HIGH_FLOAT);if(!hp||!hp.precision)return null;
 const sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS)&&!g.isContextLost())throw new Error(g.getShaderInfoLog(o));return o};
 const pr=g.createProgram();g.attachShader(pr,sh(g.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));g.attachShader(pr,sh(g.FRAGMENT_SHADER,DOS_FS));g.linkProgram(pr);if(!g.getProgramParameter(pr,g.LINK_STATUS))return null;g.useProgram(pr);
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);const a=g.getAttribLocation(pr,'a');g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0);
 const U={};for(const n of['VI','R','E','T','F','A','S','V','N','I','M'])U[n]=g.getUniformLocation(pr,n);g.uniform1i(U.I,0);g.uniform1i(U.M,1);
 let hay=false;const paso=(a,b,x)=>{x=Math.min(Math.max((x-a)/(b-a),0),1);return x*x*(3-2*x)};
 return{
  suma(i,img,mask){[img,mask].forEach((im,j)=>{g.activeTexture(g.TEXTURE0+j);g.bindTexture(g.TEXTURE_2D,g.createTexture());g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,im);for(const[k,v]of[[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR]])g.texParameteri(g.TEXTURE_2D,k,v)});hay=true},
  listo:()=>hay,
  dibuja(t){if(!hay)return;const w=cv.width,vi=VIVA(cv),{h,sube}=FRANJA(cv,vi,68);
   // la imagen ocupa 1920×1080 abajo; encima hay cielo para la vista vertical, donde así se ven las dos orillas
   const z=Math.max(w/1908,h/1580,Math.min(h/1072,w/760)),x=Math.min(Math.max(957-w/z/2,6),1914-w/z),alto=h/z;
   const y=alto>1072?1594-alto:Math.min(Math.max(1062-alto*.50,524),1594-alto);
   const u=t*(1+.25*vi)+1.6*vi,c=stay?Math.min(u,ENCUENTRO+2):u%DOS_CICLO,A=paso(0,3,c)*(1-paso(20.5,29.5,c)),F=1.12-1.27*(.35*Math.min(c/ENCUENTRO,1)+.65*paso(0,ENCUENTRO,c)),S=paso(ENCUENTRO-6,ENCUENTRO+1.5,c)*(1-paso(19.5,29.5,c));
   g.viewport(0,0,w,cv.height);g.uniform2f(U.R,w,sube+cv.height);g.uniform1f(U.VI,vi);g.uniform3f(U.E,x,y,z);g.uniform1f(U.V,Math.max(957-x,x+w/z-957));g.uniform1f(U.T,t%3600);g.uniform1f(U.F,F);g.uniform1f(U.A,A);g.uniform1f(U.S,S);g.uniform1f(U.N,alto>1080?1:0);g.drawArrays(g.TRIANGLES,0,3)}}}

// Contrato: ver js/cover.js. Partes: [imagen, máscara].
(root.Scenes = root.Scenes || {}).dosOrillas={crear:dosOrillas};
})(window);
