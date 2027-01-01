// Portadas del cielo y del amanecer. Un solo motor las dibuja a todas: cada una se registra con su nombre.
// Contrato: ver js/cover.js. Partes: [imagen] o, en miAmanecer, [imagen, máscara]; en bajoLasPleyades, [imagen, persona, halo].
(function (root) {
'use strict';
// Tamaño chico: 1 en las portadas de la app (hasta 320 px de alto), 0 a pantalla completa. Ahí el movimiento necesita más amplitud para notarse.
const VIVA=cv=>{const h=cv.clientHeight;return h?Math.min(Math.max((380-h)/60,0),1):0};
// Franja baja: se compone el cuadro 16:9 entero y se muestra solo la parte del punto de interés, como object-position en la imagen fija.
const FRANJA=(cv,vi,p)=>{const w=cv.width,H=cv.height,h=vi&&w/H>16/9?w*9/16:H;return{h,sube:(h-H)*p/100}};
const CAMARA=(t,v)=>1+v*(.032+.032*Math.sin(t*.39));            // la mirada se acerca y se aleja, muy despacio
// Portadas del espacio: da vida a una foto real. Un solo motor WebGL dibuja todas las portadas. Sin bibliotecas.
const CIELO_FS=`precision highp float;uniform vec2 R,F,D,L;uniform vec4 X,V;uniform float RY,T,Z,G,A,M,S,P,Y,O;uniform sampler2D I,N;
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec2 p=vec2(gl_FragCoord.x,RY-gl_FragCoord.y);float s=max(R.x/D.x,R.y/D.y);
 vec2 mar=max(vec2(0.),.5*D-.5*R/s/Z),foco=.5*D+clamp(F*D-.5*D,-mar,mar);   // el foco queda al centro si la foto alcanza
 vec2 q=(p-.5*R)/s;float cg=cos(G),sg=sin(G);q=mat2(cg,sg,-sg,cg)*q/Z+foco;
 float e=1600./D.x;
 if(M>1.5){                                                  // paisaje: hojas que se mecen, y un sol cuya luz baña los árboles y el césped
  vec2 w=q-L*D;float r=length(w)*e;vec3 k0=texture2D(N,q/D).rgb;float a=smoothstep(0.,1.,A),b=.5-.5*cos(T*.785);
  vec2 ho=(vec2(n3(vec3(q*e*.022,T*.55)),n3(vec3(q*e*.022+30.,T*.6)))-.5)*5./e*(1.-k0.b)*smoothstep(110.,380.,r);
  vec2 u=(q+ho)/D;vec3 c=texture2D(I,u).rgb,k=texture2D(N,u).rgb;float l=dot(c,vec3(.3,.55,.15));
  c*=mix(vec3(.50,.50,.60),vec3(1.),clamp(a+(1.-a)*exp(-r/170.),0.,1.));
  // cuánto cielo libre hay entre este punto y el sol: los rayos pasan entre los árboles, no por encima
  float li=0.;for(int i=0;i<12;i++){float f=(float(i)+.5+.6*(h3(vec3(gl_FragCoord.xy,1.))-.5))/12.;li+=texture2D(N,(L*D+w*f)/D).b;}li/=12.;
  float an=atan(w.y,w.x);
  float ra=smoothstep(.30,.92,.5+.5*sin(an*11.+T*.10)*sin(an*7.-T*.07))+.55*smoothstep(.38,.95,.5+.5*sin(an*23.-T*.09)*sin(an*17.+T*.06));
  // velo cálido de la foto real: naranja profundo que baña lo que rodea al sol
  float ve=(.64*exp(-r/(115.+22.*O))+(.46+.13*O)*exp(-r/(330.+110.*O)))*(1.-k.b)*(.25+.75*a+.10*b);
  c=mix(c,mix(vec3(.99,.45,.02),vec3(1.,.53,.03),min(O*.5,1.))*(.42+(.95+.22*O)*l),clamp(ve,0.,.88));
  // hojas: el borde y las puntas que miran al sol se vuelven doradas
  vec2 al=-normalize(w);float bo=k.g*max(texture2D(N,u+al*9./e/D).b,texture2D(N,u+al*20./e/D).b*.7);
  c+=vec3(1.,.66,.16)*k.g*(bo*(.18+1.5*l)*.62*smoothstep(60.,240.,r)*exp(-r/560.)+smoothstep(.20,.52,l)*.42*exp(-r/560.))*(.10+.90*a)*(.85+.25*b)*(1.+.60*O);
  // césped: franjas de luz y sombras largas que salen desde el sol
  float hz=q.y-(L.y*D.y+34./e);if(hz>0.){float s=(q.x-L.x*D.x)/(hz+26./e);
   float fr=smoothstep(.30,.72,n3(vec3(s*2.3+20.,T*.020,1.))*.68+n3(vec3(s*6.1+50.,T*.030,4.))*.32),ce=exp(-abs(s)*.42),le=exp(-hz*e/430.),lej=1.-smoothstep(2.6,5.,abs(s));fr=mix(.5,fr,lej*smoothstep(0.,60.,hz*e));
   c*=mix(1.,mix(.72,1.12,fr),k.r*a*(.35+.65*ce));
   c+=vec3(1.,.67,.14)*k.r*(fr*(.10+.95*l)*(.30+.55*ce)+exp(-s*s*5.)*(.16+.8*l)*.55)*le*(.08+.62*a+.14*b)*(1.+.42*O);}
  // baño dorado de la escena y del cielo bajo; el celeste de arriba no se toca
  float ba=O*a*(1.-k.b)*exp(-r/900.)*.20;c=mix(c,vec3(1.18,.80,.20)*(l*1.25+.02),ba);
  float cb=O*a*k.b*exp(-r/(150.+30.*O))*.34;c=mix(c,vec3(1.,.66,.06),clamp(cb,0.,.8));
  // rayos y halo con los tonos medidos en la foto: blanco, amarillo intenso, dorado, naranja
  vec3 lu=vec3(1.,.70,.20)*ra*exp(-r/(190.+300.*a+50.*b))*smoothstep(24.,84.,r)*(.05+.23*a+.09*b)*(1.+.22*O)*mix(.10+1.0*li*(.35+.65*k.b),.16,k.r);
  c=1.-(1.-clamp(c,0.,1.))*(1.-clamp(lu,0.,.95));
  float d=r/18.5;float d2=1.+(d-1.)/(1.+.30*O*step(1.,d));vec3 so=mix(vec3(1.,1.,.86),mix(vec3(.995,.985,.10),vec3(1.,.93,.16),min(O,1.)),smoothstep(.95,1.75,d));so=mix(so,mix(vec3(.995,.80,.03),vec3(1.,.77,.05),min(O,1.)),smoothstep(1.9-.35*min(O,1.),3.6-.6*min(O,1.),d));so=mix(so,vec3(.99,.50,.01),smoothstep(3.4,7.5,d2));
  float ha=clamp(1.25*exp(-pow(max(d-1.,0.)/(2.3+1.1*a+.35*b+1.15*O*a),1.05)),0.,1.);c=mix(c,so,ha*(.45+.55*a));
  c+=(h3(vec3(gl_FragCoord.xy,fract(T)*61.))-.5)/255.;gl_FragColor=vec4(c,1.);return;}
 vec2 u=q/D;vec3 c=texture2D(I,u).rgb;
 if(V.z>0.){vec2 w=q-V.xy;float r=length(w),k=1.-smoothstep(V.z*.55,V.z,r);if(k>0.){   // la galaxia gira: dos copias desfasadas que se relevan
  float f=T/V.w,a1=fract(f)-.5,a2=fract(f+.5)-.5,w1=k*1.5*(1.-.45*r/V.z);
  vec2 q1=V.xy+mat2(cos(a1*w1),-sin(a1*w1),sin(a1*w1),cos(a1*w1))*w,q2=V.xy+mat2(cos(a2*w1),-sin(a2*w1),sin(a2*w1),cos(a2*w1))*w;
  c=mix(c,mix(texture2D(I,q1/D).rgb,texture2D(I,q2/D).rgb,abs(2.*fract(f)-1.)),smoothstep(0.,.25,k));}}
 vec3 m=texture2D(I,u,4.6).rgb,g=texture2D(I,u,6.2).rgb;float lib=1.;if(X.z>0.){vec2 b=abs(q-X.xy)-X.zw;lib=smoothstep(0.,14.,max(b.x,b.y));}   // zona con texto: no titila
 q*=e;
 if(M<.5){                                                   // cielo estrellado
  float mx=max(m.r,max(m.g,m.b));vec3 k=max(c-m*1.05,0.);float hi=dot(k,vec3(.34));
  float t1=n3(vec3(q*.030,T*.85)),t2=n3(vec3(q*.075+40.,T*1.7));
  float tw=(smoothstep(.22,.78,t1)-.5)*1.05+(t2-.5)*.75;tw=max(tw,-.42);float gr=1.-smoothstep(.42,.75,max(m.r,max(m.g,m.b)));tw=mix(max(tw,0.)*.35,tw,gr);     // titileo suave, distinto en cada zona
  c+=k*tw*S*lib*smoothstep(.05,.30,hi);
  float v=n3(vec3(q*.0042+vec2(T*.020,-T*.012),T*.055))*.65+n3(vec3(q*.0105-vec2(T*.03,0.),T*.09))*.35;
  c+=(m*.45+g*.75)*max(smoothstep(.25,.78,v)-.36,-.12*gr)*A*lib;            // velos y brazos: la luz los recorre despacio
  float br=n3(vec3(q*.0045+9.,T*.22));c+=m*mx*(.35+.65*br)*.30*A*lib;
  if(P>0.){vec2 d=q-L*D*e;float rr=length(d)/Y,b=.5-.5*cos(T*.785),fr=fract(T/8.);           // la luz central late y suelta una onda que se expande
   c+=(c*.55+m*.45)*P*(.10+.55*b)*exp(-rr*2.6);float o=fr*1.5;c+=c*P*.55*exp(-pow((rr-o)/.13,2.))*(1.-fr)*smoothstep(0.,.12,fr);}
 }else{                                                      // amanecer sobre la Tierra: la luz nace en el sol y corre por el horizonte
  vec2 d=q-vec2(800.,470.);float r=length(d),an=atan(d.y,d.x);float b=.5-.5*cos(T*.785);
  float ab=smoothstep(0.,1.,A);float lim2=mix(90.,1250.,ab*ab*.35+.65*ab);
  float hor=exp(-pow((d.y-d.x*d.x*8.4e-5)/46.,2.));
  float luz=mix(1.-smoothstep(mix(20.,520.,ab),mix(170.,900.,ab),r),1.-smoothstep(lim2*.45,lim2*1.15,abs(d.x)),hor);
  luz=max(luz,1.-smoothstep(50.,125.+260.*ab,r));
  float ry=.5+.5*sin(an*9.+T*.21)*sin(an*14.-T*.17);
  float cor=mix(1.,.80+.34*ry+.16*b,smoothstep(40.,170.,r)*(1.-hor));
  c*=mix(.03,1.,luz)*mix(.72,1.,ab)*cor;
  c+=vec3(1.,.97,.9)*exp(-r*r/2600.)*(1.-ab)*.55+vec3(1.,.86,.62)*exp(-r/(60.+70.*ab+26.*b))*(.10+.22*ab+.12*b)+vec3(.35,.55,1.)*hor*luz*(.02+.05*b)*exp(-abs(d.x)/700.);
 }
 c+=(h3(vec3(gl_FragCoord.xy,fract(T)*61.))-.5)/255.;gl_FragColor=vec4(c,1.);}`;

const AMANECE=26;                                             // segundos que tarda la luz en recorrer el horizonte
function motorCielo(){
 const cv=document.createElement('canvas'),g=cv.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'low-power'});if(!g)return null;
 const hp=g.getShaderPrecisionFormat(g.FRAGMENT_SHADER,g.HIGH_FLOAT);if(!hp||!hp.precision)return null;
 const sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS)&&!g.isContextLost())throw new Error(g.getShaderInfoLog(o));return o};
 const pr=g.createProgram();g.attachShader(pr,sh(g.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));g.attachShader(pr,sh(g.FRAGMENT_SHADER,CIELO_FS));g.linkProgram(pr);if(!g.getProgramParameter(pr,g.LINK_STATUS))return null;g.useProgram(pr);
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);const a=g.getAttribLocation(pr,'a');g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0);
 const U={};for(const n of['RY','R','F','D','L','X','V','T','Z','G','A','M','S','P','Y','O','I','N'])U[n]=g.getUniformLocation(pr,n);g.uniform1i(U.I,0);g.uniform1i(U.N,1);
 const me={cv,perdido:false,
 textura(img,masc){                                              // potencia de dos, para poder usar versiones reducidas y que las estrellas no parpadeen al alejarse
   const c=document.createElement('canvas');const w=img.naturalWidth,h=img.naturalHeight;c.width=w>=h*1.3?2048:1024;c.height=h>=w*1.3?2048:1024;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(img,0,0,c.width,c.height);
   const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,c);g.generateMipmap(g.TEXTURE_2D);for(const[k,v]of[[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR]])g.texParameteri(g.TEXTURE_2D,k,v);return{t,w,h,m:masc?me.textura(masc).t:null}},
  dibujar(out,tex,o,t){const w=out.width,H=out.height,vi=VIVA(out),{h,sube}=FRANJA(out,vi,o.punto||50);if(vi){if(o.astros)t+=1.7*vi;o={...o,velo:o.velo*(1+.35*vi),titila:(o.titila||0)*(1+.5*vi),pulso:(o.pulso||0)*(1+.35*vi),giro:(o.giro||0)*(1+.6*vi)}}if(o.persona&&w>=h)o=encuadre(o,w,h,tex);if(cv.width!==w||cv.height!==H){cv.width=w;cv.height=H}
   const sol=o.modo>0,ida=.5-.5*Math.cos(t*2*Math.PI/o.ciclo);   // va y vuelve sin saltos
   const zo=(o.zoom[0]+(o.zoom[1]-o.zoom[0])*ida)*CAMARA(t,vi);
   g.viewport(0,0,w,H);g.uniform1f(U.RY,sube+H);if(tex.m){g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,tex.m);g.activeTexture(g.TEXTURE0)}g.bindTexture(g.TEXTURE_2D,tex.t);g.uniform2f(U.R,w,h);g.uniform2f(U.D,tex.w,tex.h);g.uniform2f(U.L,...(o.luz||[0,0]));g.uniform4f(U.X,...(o.texto||[0,0,0,0]));g.uniform4f(U.V,...(o.gira||[0,0,0,1]));g.uniform1f(U.P,o.pulso||0);g.uniform1f(U.Y,o.alcance||600);g.uniform1f(U.O,o.oro||0);g.uniform2f(U.F,o.foco[0],o.foco[1]);g.uniform1f(U.T,(t*(1+.4*vi))%3600);g.uniform1f(U.Z,zo);g.uniform1f(U.G,(o.giro||0)*Math.sin(t*2*Math.PI/o.ciclo));
   g.uniform1f(U.A,sol?1-Math.pow(1-Math.min(.10+.24*vi*(o.modo===1)+(.9-.24*vi*(o.modo===1))*t/AMANECE,1),1.6):o.velo);g.uniform1f(U.M,o.modo||0);g.uniform1f(U.S,o.titila||0);g.drawArrays(g.TRIANGLES,0,3);out.getContext('2d').drawImage(cv,0,0);
   if(!o.astros)return;const c=out.getContext('2d');c.save();c.translate(0,-sube);(o.persona?delante:encender)(out,o,tex,t,zo,h,vi,H<h);c.restore()}};
 cv.addEventListener('webglcontextlost',()=>{me.perdido=true});return me}
// Las Pléyades: las estrellas se encienden de la más brillante a la más tenue, muestran su nombre y se unen con puntos.
// Lugares medidos sobre la foto (1438 x 968) y comprobados con las coordenadas de catálogo. [nombre, x, y, tamaño, lado del nombre]
const ASTROS=[['Alcíone',695.5,517,1,'abajo'],['Atlas',466,627.4,.8,'abajo'],['Electra',1066.5,389.5,.8,'abajo'],['Maya',879.6,274.7,.78,'izquierda'],['Mérope',893.1,561,.74,'abajo'],['Táigete',945.6,183.2,.68,'arriba'],['Pléyone',445.6,576.3,.58,'arriba'],['Celeno',1040.1,275.5,.54,'derecha'],['Estérope',827.9,161.8,.52,'izquierda']];
const UNIONES=[[1,0],[0,3],[0,4],[4,2],[6,1],[2,7],[7,5],[5,8],[8,3]],PRIMERA=2,CADA=4,TODAS=PRIMERA+CADA*9+3;
const suave=(a,b,x)=>{x=Math.min(Math.max((x-a)/(b-a),0),1);return x*x*(3-2*x)};
let sombra=null;
function encender(cv,o,tex,t,zoom,h=cv.height,vi=0,franja=false){
 const c=cv.getContext('2d'),w=cv.width,css=w/Math.max(1,cv.clientWidth||w),S=Math.max(w/tex.w,h/tex.h)*zoom,s=S*(o.mapa?Math.hypot(o.mapa[0],o.mapa[1])*.92:1),gi=o.mapa?Math.atan2(o.mapa[1],o.mapa[0]):0,su=o.mapa?.72:1,m=(D,R,f)=>{const mar=Math.max(0,.5*D-.5*R/S);return .5*D+Math.min(Math.max(f*D-.5*D,-mar),mar)},fx=m(tex.w,w,o.foco[0]),fy=m(tex.h,h,o.foco[1]);
 const [ox,oy]=o.corre||[0,0],Q=o.mapa||[1,0,ox,oy],pt=ASTROS.map(a=>[(Q[0]*a[1]-Q[1]*a[2]+Q[2]-fx)*S+w/2,(Q[1]*a[1]+Q[0]*a[2]+Q[3]-fy)*S+h/2]),luz=ASTROS.map((a,i)=>suave(0,1.6,t-PRIMERA-CADA*i));
 const vivo=ASTROS.map((a,i)=>{const v=(t-TODAS-2)/CADA-i,x=t>TODAS+2?(v<0?-1:v%9):(t-PRIMERA-CADA*i)/CADA;return x>=0&&x<1.6?Math.pow(Math.sin(Math.PI*Math.min(x/1.6,1)),1.5):0});
 // penumbra que cada estrella va abriendo; al final queda el cielo entero
 const nw=Math.ceil(w/6),nh=Math.ceil(h/6);if(!sombra)sombra=document.createElement('canvas');sombra.width=nw;sombra.height=nh;const k=sombra.getContext('2d');k.fillStyle='rgba(34,56,112,'+(.96-.44*vi-(.86-.44*vi)*suave(TODAS-14,TODAS+3,t))+')';k.fillRect(0,0,nw,nh);k.globalCompositeOperation='destination-out';
 pt.forEach(([x,y],i)=>{const r=(120+190*ASTROS[i][3])*s*(.35+.65*luz[i])/6,g=k.createRadialGradient(x/6,y/6,0,x/6,y/6,r);g.addColorStop(0,'rgba(0,0,0,'+luz[i]+')');g.addColorStop(.35,'rgba(0,0,0,'+.62*luz[i]+')');g.addColorStop(1,'rgba(0,0,0,0)');k.fillStyle=g;k.fillRect(0,0,nw,nh)});
 c.save();c.imageSmoothingEnabled=true;c.globalCompositeOperation='multiply';c.drawImage(sombra,0,0,w,h);
 // brillo
 c.globalCompositeOperation='lighter';
 pt.forEach(([x,y],i)=>{if(!luz[i])return;const z=ASTROS[i][3],ti=.5+.5*Math.sin(t*(1.1+.17*i)+i*2),e=(luz[i]*(.20+.12*ti)+.62*vivo[i])*su,r=(46+58*z)*s*(1+.55*vivo[i]);let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(225,240,255,${Math.min(e*.95,1)})`);g.addColorStop(.18,`rgba(130,190,255,${e*.50})`);g.addColorStop(1,'rgba(60,120,255,0)');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  const R=(38+62*z)*s*(.75+.9*vivo[i]);for(const an of[Math.PI/4+gi,-Math.PI/4+gi]){const ux=Math.cos(an),uy=Math.sin(an);for(const q of[1,-1]){g=c.createLinearGradient(x,y,x+ux*R*q,y+uy*R*q);g.addColorStop(0,`rgba(215,235,255,${Math.min(e*1.1,1)})`);g.addColorStop(1,'rgba(150,200,255,0)');c.strokeStyle=g;c.lineWidth=Math.max(css,2.1*s*z);c.beginPath();c.moveTo(x,y);c.lineTo(x+ux*R*q,y+uy*R*q);c.stroke()}}});
 c.globalCompositeOperation='source-over';
 // uniones de puntos, que crecen de una estrella a la otra
 for(const[a,b]of UNIONES){const f=suave(0,2.4,t-PRIMERA-CADA*Math.max(a,b)-.9);if(!f)continue;const[A,B]=a<b?[a,b]:[b,a],p=pt[A],q=pt[B],dx=q[0]-p[0],dy=q[1]-p[1],L=Math.hypot(dx,dy),ha=(12+16*ASTROS[A][3])*s,hb=(12+16*ASTROS[B][3])*s,paso=Math.max(6*css,11*s);c.fillStyle='rgba(214,233,255,.92)';
  for(let d=ha;d<ha+(L-ha-hb)*f;d+=paso){c.beginPath();c.arc(p[0]+dx*d/L,p[1]+dy*d/L,Math.max(1.05*css,1.7*s),0,7);c.fill()}}
 // nombres: solo cuando hay lugar para leerlos
 if(!franja&&w/css>=520||h>w){const px=Math.max(15*css,Math.min(19*s,24*css));c.font=`500 ${px}px Inter,system-ui,sans-serif`;c.lineJoin='round';
  pt.forEach(([x,y],i)=>{const f=suave(.5,1.9,t-PRIMERA-CADA*i);if(!f)return;const[n,,,z,l0]=ASTROS[i],l=h>w&&l0==='derecha'?'arriba':l0,d=(24+20*z)*s+3*css,ty=l==='abajo'?y+d+px*.55:l==='arriba'?y-d-px*.25:y,tx=l==='derecha'?x+d*.9:l==='izquierda'?x-d*.9:x+(h>w&&l0==='derecha'?px*.9:0);c.textAlign=l==='derecha'?'left':l==='izquierda'?'right':'center';c.textBaseline='middle';
   c.globalAlpha=f;c.strokeStyle='rgba(3,8,24,.72)';c.lineWidth=px*.30;c.strokeText(n,tx,ty);c.fillStyle=vivo[i]>.25?'#FFF3C9':'#EAF2FF';c.fillText(n,tx,ty)});}
 c.restore()}
// Una persona medita bajo las Pléyades. La figura queda siempre debajo de las estrellas con nombre.
const FIG={ancho:3100,alto:324,cabeza:40,halo:[500,374,-50]};let figura=null,oscura=null,halo=null;
const traeFigura=(f,q)=>{figura=f;halo=q;oscura=document.createElement('canvas');oscura.width=FIG.ancho;oscura.height=FIG.alto;const k=oscura.getContext('2d');k.drawImage(f,0,0);k.globalCompositeOperation='source-in';k.fillStyle='#02040a';k.fillRect(0,0,FIG.ancho,FIG.alto)};
const encuadre=(o,w,h,tex)=>{const v=Math.min(1,(h/w)/(tex.h/tex.w));return{...o,foco:[.5,Math.min(.17,1-v)+v/2]}};      // muy apaisada: primero, que entren todas las estrellas
function delante(cv,o,tex,t,zoom,h=cv.height,vi=0,franja=false){
 encender(cv,o,tex,t,zoom,h,vi,franja);if(!figura)return;
 const c=cv.getContext('2d'),w=cv.width,S=Math.max(w/tex.w,h/tex.h)*zoom,mar=Math.max(0,.5*tex.h-.5*h/S),fy=.5*tex.h+Math.min(Math.max(o.foco[1]*tex.h-.5*tex.h,-mar),mar);
 const e=S*o.figura*(1-.13*vi),x=w/2,pie=(tex.h-fy)*S+h/2+2,y=pie-.055*h*vi;            // en chico la figura sube un poco, para que entre en las franjas bajas junto con las estrellas
 const L=x-FIG.ancho/2*e,A=y-FIG.alto*e,luz=.12+.30*vi+(.88-.30*vi)*suave(PRIMERA,TODAS-6,t),b=.5-.5*Math.cos(t*.785);
 c.save();let g=c.createLinearGradient(0,y-190*e,0,y);g.addColorStop(0,'rgba(50,64,82,0)');g.addColorStop(1,'rgba(50,64,82,'+.42*luz+')');c.fillStyle=g;c.fillRect(0,y-190*e,w,190*e);   // bruma del horizonte
 c.globalAlpha=luz*(.62+.30*b);c.globalCompositeOperation='lighter';c.drawImage(halo,x-FIG.halo[0]/2*e,A+FIG.halo[2]*e,FIG.halo[0]*e,FIG.halo[1]*e);
 c.globalCompositeOperation='source-over';c.globalAlpha=1;c.drawImage(figura,L,A,FIG.ancho*e,FIG.alto*e);if(pie>y+1){const g=c.createLinearGradient(0,y-70*e,0,y-2);g.addColorStop(0,'rgba(6,10,18,0)');g.addColorStop(1,'rgb(6,10,18)');c.fillStyle=g;c.fillRect(0,y-70*e,w,pie-y+70*e+2)} /* el suelo se pierde en la noche */c.globalAlpha=.80*(1-luz);c.drawImage(oscura,L,A,FIG.ancho*e,FIG.alto*e);
 c.restore()}
const ESCENAS={
 'siete-hermanas':{punto:48,foco:[.526,.42],zoom:[1.02,1.07],ciclo:120,velo:.7,titila:.9,astros:true,desde:TODAS},
 'bajo-las-pleyades':{punto:66,foco:[.5,.5],zoom:[1,1.05],ciclo:120,velo:.6,titila:.9,astros:true,persona:true,figura:1.12,mapa:[0.83847, 0.29735, 419.81618, -115.44318],desde:TODAS},
 'bajo-las-pleyades-alto':{foco:[.5,.5],zoom:[1,1.03],ciclo:120,velo:.6,titila:.9,astros:true,persona:true,figura:2.55,mapa:[1.1856, 0.42045, -169.27992, 0.26335]},
 'siete-hermanas-alto':{foco:[.5,.47],zoom:[1.0,1.03],ciclo:120,velo:.7,titila:.9,astros:true,corre:[-306,490]},
 pleyades:{foco:[.56,.47],zoom:[1.06,1.24],ciclo:110,velo:.75,titila:1.25},
 'pleyades-cerca':{punto:61,foco:[.52,.52],zoom:[1.02,1.16],ciclo:120,velo:.85,titila:.8},
 tauro:{punto:12,foco:[.50,.42],zoom:[1.02,1.18],ciclo:120,velo:.5,titila:1.5},
 sirio:{punto:50,foco:[.5,.5],zoom:[1.02,1.22],ciclo:110,velo:.7,titila:1.4},
 orion:{punto:38,foco:[.42,.55],zoom:[1.02,1.16],ciclo:120,velo:.7,titila:1.4},
 remolino:{punto:47,foco:[.42,.5],zoom:[1.12,1.30],ciclo:130,velo:.7,titila:.8,giro:.07},
 portal:{punto:47,foco:[.5,.425],zoom:[1,1.10],ciclo:100,velo:.18,titila:.5,luz:[.505,.423],pulso:.5,alcance:560},
 corazon:{punto:32,foco:[.5,.47],zoom:[1,1.10],ciclo:100,velo:.45,titila:1.1,luz:[.505,.497],pulso:.55,alcance:640},
 rayo:{punto:94,foco:[.5,.525],zoom:[1,1.08],ciclo:100,velo:.06,titila:.2,luz:[.5,.745],pulso:.42,alcance:420},
 universo:{punto:96,foco:[.5,.5],zoom:[1,1.10],ciclo:110,velo:.6,titila:.9,luz:[.5,.44],pulso:.45,alcance:700,gira:[672,334,112,16]},
 'mi-amanecer':{punto:63,foco:[.5086,.6],zoom:[1.02,1.10],ciclo:100,velo:0,modo:2,oro:1,luz:[.5086,.6061],mascara:'mi-amanecer-m.jpg'},
 'mi-amanecer-intenso':{foco:[.5086,.6],zoom:[1.02,1.10],ciclo:100,velo:0,modo:2,oro:2,imagen:'mi-amanecer',luz:[.5086,.6061],mascara:'mi-amanecer-m.jpg'},
 amanecer:{punto:48,foco:[.5,.52],zoom:[1,1.06],ciclo:90,velo:0,modo:1}};

let motor=null;const guardadas=new WeakMap();                  // cada foto se sube una sola vez, aunque la usen Hoy y el reproductor
const escena=o=>({crear(canvas){
 if(!motor||motor.perdido){try{motor=motorCielo()}catch(e){motor=null}if(!motor)return null}
 const m=motor;let tex=null;
 return{suma(i,img,masc,extra){if(i)return;if(o.persona){traeFigura(masc,extra);masc=null}const g=guardadas.get(img);if(g&&g.m===m){tex=g.tex;return}tex=m.textura(img,masc);guardadas.set(img,{m,tex})},
  dibuja(t){if(!tex)return;if(m.perdido){canvas.dispatchEvent(new Event('webglcontextlost'));return}m.dibujar(canvas,tex,o,t)}}}});
const S=root.Scenes=root.Scenes||{},N={miAmanecer:'mi-amanecer',sieteHermanas:'siete-hermanas',bajoLasPleyades:'bajo-las-pleyades',portal:'portal',corazon:'corazon',rayo:'rayo',universo:'universo',tierra:'amanecer',remolino:'remolino',pleyades:'pleyades-cerca',sirio:'sirio',orion:'orion',tauro:'tauro'};
for(const n in N)S[n]=escena(ESCENAS[N[n]]);
})(window);
