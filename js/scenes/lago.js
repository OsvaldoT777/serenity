(function (root) {
'use strict';
// Tamaño chico: 1 en las portadas de la app (hasta 320 px de alto), 0 a pantalla completa. Ahí el movimiento necesita más amplitud para notarse.
const VIVA=cv=>{const h=cv.clientHeight;return h?Math.min(Math.max((380-h)/60,0),1):0};
// Franja baja: se compone el cuadro 16:9 entero y se muestra solo la parte del punto de interés, como object-position en la imagen fija.
const FRANJA=(cv,vi,p)=>{const w=cv.width,H=cv.height,h=vi&&w/H>16/9?w*9/16:H;return{h,sube:(h-H)*p/100}};
const CAMARA=(t,v)=>1+v*(.04+.04*Math.sin(t*.39));            // la mirada se acerca y se aleja, muy despacio
// Meditación 01: da movimiento a una sola imagen. La máscara indica qué es agua (rojo), hojas (verde) y cielo (azul). Sin bibliotecas.
const LAGO_FS=`precision highp float;uniform float VI,CA,RY;uniform vec2 R;uniform float T,A0;uniform sampler2D I,M;
const vec2 ONDA=vec2(960.,665.);const float HZ=440.,K=1171.,U=4300.,PI2=6.283185;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.7);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float np(float a,float N,float o,float k){float x=a*N+o,i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(h1(mod(i,N)+k),h1(mod(i+1.,N)+k),f);}
float pulso(float t){float p=fract(t/7.);return smoothstep(0.,.42,p)*(1.-smoothstep(.42,1.,p));}
vec3 im(vec2 q){return texture2D(I,q/vec2(1920.,1080.)).rgb;}
vec3 ms(vec2 q){return texture2D(M,q/vec2(1920.,1080.)).rgb;}
vec2 plano(vec2 q){float g=1./max(q.y-HZ,30.);return vec2((q.x-ONDA.x)*g/K,g-1./(ONDA.y-HZ))*U;}          // de la foto a la superficie del lago
vec2 foto(vec2 P){float g=max(P.y/U+1./(ONDA.y-HZ),1./900.);return vec2(P.x/U*K/g+ONDA.x,1./g+HZ);}
float seg(vec2 p,vec2 a,vec2 b,float w){vec2 v=b-a;float h=clamp(dot(p-a,v)/dot(v,v),0.,1.);return length(p-a-v*h)-w*(1.-.75*h);}
float ave(vec2 p,float f,float s){p/=s;p.x=abs(p.x);float a=f*.62+.18;vec2 c=vec2(cos(a),-sin(a))*4.6,e=c+vec2(cos(a*.35-.18),-sin(a*.35-.18))*5.2;return min(min(seg(p,vec2(0.),c,.95),seg(p,c,e,.72)),length(p*vec2(1.,.55))-1.1)*s;}
void main(){vec2 p=vec2(gl_FragCoord.x,RY-gl_FragCoord.y);float s=max(R.x/1920.,R.y/1080.);p=(p-.5*R)/s+vec2(960.,540.);p=vec2(960.,440.)+(p-vec2(960.,440.))/CA;
 float am0=A0;vec2 SOL=vec2(961.,mix(441.,322.,am0));   // el sol sale desde detrás del bosque
 vec3 m=clamp((ms(p)-.05)/.9,0.,1.);if(p.y<500.)m.r=0.;float b=pulso(T)*(.40+.60*am0);vec3 c;
 // hojas: ráfagas lentas que recorren el bosque
 float gu=.45+.55*ns(vec2(p.x*.0022-T*.16,T*.07)),fa=p.x*.013+p.y*.009;
 vec2 sw=vec2(sin(T*1.05+fa)+.55*sin(T*1.9+fa*2.7+ns(p*.02)*4.),.45*sin(T*1.3+fa*1.8+1.))*gu*m.g*3.4*(1.+1.0*VI);
 sw+=(vec2(ns(p*.045+T*.55),ns(p*.045+vec2(9.,-T*.5)))-.5)*m.g*3.2;
 c=im(p-sw);
 if(m.r>0.){vec2 P=plano(p);float r=length(P)+1e-3;vec2 d=P/r;float f=T/(2.9-.7*VI),en=smoothstep(10.5,7.,r)*smoothstep(.2,1.4,r)*m.r;
  // pequeñas olas que rizan todo el lago
  vec2 q=vec2(P.x*.9,P.y*2.2);float far=clamp((p.y-500.)/160.,.12,1.);
  vec2 w=vec2(ns(q*1.3+vec2(T*.5,-T*.35))-.5,ns(q*1.7+vec2(-T*.42,T*.55)+7.)-.5)*m.r*far*vec2(5.,4.2)*(1.+1.2*VI);
  w+=vec2(0.,sin(p.y*.35-T*1.1+3.*ns(vec2(p.x*.02,T*.25))))*.7*m.r*far;
  // las ondas de la foto avanzan hacia afuera: dos copias desfasadas que se relevan
  float a1=fract(f),a2=fract(f+.5),k=abs(2.*a1-1.);
  vec3 c1=im(foto(P-d*(a1-.5)*en)+w),c2=im(foto(P-d*(a2-.5)*en)+w);
  // ondas nuevas que siguen abriéndose y se pierden antes de la orilla
  float an=0.;for(int i=0;i<3;i++){float t=mod(T+7.*float(i),21.),x=r-t*.72;an+=cos(x*PI2*.62)*exp(-x*x/(1.6+t*.10))*smoothstep(0.,1.5,t)*(1.-smoothstep(11.,19.,t));}
  an+=.30*cos((r-f)*PI2)*exp(-r*.13)*smoothstep(.2,1.5,r);an*=m.r*smoothstep(1080.,900.,p.y);
  vec2 g=vec2(d.x*2.,d.y*-7.)*an*(.9+.9*VI);c=mix(im(foto(P-d*(a1-.5)*en)+w+g),im(foto(P-d*(a2-.5)*en)+w+g),k);
  float L=dot(c,vec3(.3,.55,.15));c*=1.+an*(.13+.16*VI);c+=vec3(.95,.86,.62)*max(an,0.)*(.045+.05*VI);c*=1.+(ns(vec2(P.x*.55,P.y*1.5-T*1.1))-.5)*.42*VI*m.r;
  // brillo del sol sobre el agua: respira con la luz y centellea
  float cx=(p.x-960.)/(36.+.22*(p.y-500.)),es=exp(-cx*cx);vec2 pg=p*mix(1.,.55,VI);float gl=ns(vec2(pg.x*.05,pg.y*.16-T*.9))*ns(vec2(pg.x*.09+T*.4,pg.y*.3+T*.5));c+=vec3(1.,.93,.74)*smoothstep(.40,.72,gl)*.30*VI*m.r*smoothstep(.12,.5,L);
  c+=vec3(1.,.68,.22)*es*m.r*(b*.16+smoothstep(.34,.72,gl)*.42)*smoothstep(.10,.55,L)*smoothstep(960.,760.,p.y);
  c+=vec3(1.,.56,.16)*b*.13*m.r*exp(-pow((p.x-960.)/300.,2.))*exp(-(p.y-505.)/120.);
 }
 // amanecer: la escena empieza en penumbra cálida y se aclara con el sol
 c*=mix(vec3(.80,.76,.84),vec3(1.),smoothstep(0.,.75,am0));
 {float q0=1.-smoothstep(0.,.62,am0),lq=dot(c,vec3(.3,.55,.15));if(p.y>505.)c=mix(c,lq*vec3(1.12,.64,.20),q0*.85*smoothstep(.30,.70,lq)*exp(-pow((p.x-960.)/75.,2.)));
  c*=mix(vec3(1.),vec3(1.,.83,.70),(1.-smoothstep(0.,.8,am0))*m.b*exp(-length((p-vec2(961.,415.))*vec2(.7,1.))/85.));}
 // sol: halo y rayos difusos que laten; el bosque los deja pasar, no los recorta
 vec2 v=p-SOL;float D=length(v),A=atan(v.y,v.x)/PI2+1.,lu=dot(c,vec3(.3,.55,.15));
 float ry=np(A,26.,T*.035,20.)*.6+np(A,44.,-T*.05,50.)*.4;ry=smoothstep(.42,.86,ry);
 float pasa=mix(.16+.75*lu,1.,m.b)*(1.-.85*m.r);
 // color tomado de una foto real de amanecer: centro blanco, halo amarillo intenso, naranja profundo que se apaga
 float cie=m.b*smoothstep(436.,424.,p.y),arr=max(SOL.y-p.y,0.),tn=clamp((.62+.30*(1.-am0))*exp(-pow(D/205.,1.35))+.42*exp(-max(432.-p.y,0.)/62.)*exp(-pow((p.x-960.)/420.,2.)),0.,.95)*cie;
 c=mix(c,mix(vec3(.945,.555,.165),vec3(.86,.62,.38),clamp(D/420.,0.,1.))*mix(.93,1.,am0),tn);
 vec3 luz=vec3(1.,.47,.09)*((.10+.26*b)*exp(-D/(74.+40.*b))+(.03+.08*b)*exp(-D/330.))+vec3(1.,.66,.26)*ry*(.05+.07*am0+.42*b)*exp(-D/(250.+210.*b))*smoothstep(16.,80.,D);
 luz*=pasa;c=1.-(1.-c)*(1.-clamp(luz,0.,.95));
 float hl=clamp(1.12*exp(-pow(max(D-22.,0.)/(23.+4.*b),1.25)),0.,1.);vec3 ob=im(p);float libre=smoothstep(.60,.71,dot(ob,vec3(.3,.59,.11)))*smoothstep(434.,428.,p.y);   // las copas lo tapan mientras sale
 c=mix(c,mix(vec3(.995,.985,.34),vec3(.965,.73,.20),clamp((D-24.)/38.,0.,1.)),hl*(.10+.90*libre));
 c=mix(c,mix(vec3(1.),vec3(1.,1.,.62),smoothstep(.62,1.,D/24.)),smoothstep(1.08,.93,D/24.)*libre);
 c+=c*vec3(1.,.80,.40)*m.g*(1.-m.b)*lu*b*.34*exp(-abs(D-560.)/420.);
 // aves: una bandada pequeña cruza despacio y se pierde
 float tb=mod(T+9.,46.),fl=smoothstep(0.,4.,tb)*(1.-smoothstep(34.,40.,tb));
 if(fl>0.&&p.y<330.){float am=0.;vec2 o=vec2(760.+tb*10.5,236.-tb*2.3+3.*sin(T*.5));
  for(int i=0;i<6;i++){float n=float(i),h=h1(n+3.);vec2 e=o+vec2(-n*25.+h*17.,(mod(n,2.)*2.-1.)*n*6.5+h*9.)+vec2(sin(T*.4+n*2.),cos(T*.5+n))*2.6;
   float ph=T*(5.2+h)+n*2.1,gl=smoothstep(-.2,.7,sin(T*.55+n*1.7));float z=ave(p-e,sin(ph)*mix(.25,1.,gl),.62+.30*h);am=max(am,1.-smoothstep(-.5,.9,z));}
  c=mix(c,vec3(.17,.17,.19),am*.78*fl*m.b);}
 // polen dorado en la luz de los árboles
 vec3 po=vec3(0.);for(int i=0;i<12;i++){float n=float(i),x0=mod(n,2.)<.5?230.+h1(n)*330.:1440.+h1(n)*290.,y0=300.+h1(n+40.)*420.;vec2 e=vec2(x0+26.*sin(T*.16+n*3.)+9.*sin(T*.43+n),y0-mod(T*(5.+3.*h1(n+9.))+n*31.,130.)+60.);float li=mod(T*(5.+3.*h1(n+9.))+n*31.,130.)/130.;float z=length(p-e);po+=vec3(1.,.84,.45)*(exp(-z*z/5.)*.75+exp(-z*z/60.)*.12)*sin(li*3.1416)*(.45+.55*sin(T*.9+n*4.));}
 c+=max(po,0.)*(1.-m.r);
 c+=(h2(gl_FragCoord.xy+fract(T)*61.)-.5)/255.;gl_FragColor=vec4(c,1.);}`;
function lago(cv,img,mask,amanecer){   // amanecer: segundos que tarda el sol en salir; después queda arriba, latiendo
 const g=cv.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power'});if(!g)return null;
 const hp=g.getShaderPrecisionFormat(g.FRAGMENT_SHADER,g.HIGH_FLOAT);if(!hp||!hp.precision)return null;
 const sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS)&&!g.isContextLost())throw new Error(g.getShaderInfoLog(o));return o};
 const pr=g.createProgram();g.attachShader(pr,sh(g.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));g.attachShader(pr,sh(g.FRAGMENT_SHADER,LAGO_FS));g.linkProgram(pr);if(!g.getProgramParameter(pr,g.LINK_STATUS))return null;g.useProgram(pr);
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);const a=g.getAttribLocation(pr,'a');g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0);
 [[img,'I'],[mask,'M']].forEach(([im,n],i)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,g.createTexture());g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,im);for(const[k,v]of[[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR]])g.texParameteri(g.TEXTURE_2D,k,v);g.uniform1i(g.getUniformLocation(pr,n),i)});
 const uR=g.getUniformLocation(pr,'R'),uT=g.getUniformLocation(pr,'T'),uA=g.getUniformLocation(pr,'A0'),uV=g.getUniformLocation(pr,'VI'),uC=g.getUniformLocation(pr,'CA'),uY=g.getUniformLocation(pr,'RY');
 // el reloj vuelve a cero a los 966 s: múltiplo de los ciclos de ondas (21 s), pulsos (7 s) y aves (46 s)
 return t=>{const vi=VIVA(cv),{h,sube}=FRANJA(cv,vi,48);g.uniform1f(uY,sube+cv.height);g.uniform1f(uV,vi);g.uniform1f(uC,CAMARA(t,vi*.8));g.viewport(0,0,cv.width,cv.height);g.uniform2f(uR,cv.width,h);g.uniform1f(uT,t%966);g.uniform1f(uA,1-Math.pow(1-Math.min(t/amanecer,1),1.5+1.3*vi));g.drawArrays(g.TRIANGLES,0,3)}}

// Contrato: ver js/cover.js. Partes: [imagen, máscara].
(root.Scenes = root.Scenes || {}).lago={crear(canvas,{arrival=50}={}){let pinta=null;return{suma(i,img,masc){if(!i)pinta=lago(canvas,img,masc,arrival)},dibuja(t){if(pinta)pinta(t)}}}};
})(window);
