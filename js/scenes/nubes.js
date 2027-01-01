(function (root) {
'use strict';
// Tamaño chico: 1 en las portadas de la app (hasta 320 px de alto), 0 a pantalla completa. Ahí el movimiento necesita más amplitud para notarse.
const VIVA=cv=>{const h=cv.clientHeight;return h?Math.min(Math.max((380-h)/60,0),1):0};
// Franja baja: se compone el cuadro 16:9 entero y se muestra solo la parte del punto de interés, como object-position en la imagen fija.
const FRANJA=(cv,vi,p)=>{const w=cv.width,H=cv.height,h=vi&&w/H>16/9?w*9/16:H;return{h,sube:(h-H)*p/100}};
const CAMARA=(t,v)=>1+v*(.04+.04*Math.sin(t*.39));            // la mirada se acerca y se aleja, muy despacio
// Mar de nubes: las nubes fluyen despacio entre las cimas, la luz las recorre y el sol crece. Una sola imagen. Sin bibliotecas.
// Máscara: rojo = nubes, verde = pasto, azul = cielo (arriba del horizonte) o ladera junto a las nubes (abajo).
const NUBES_FS=`precision highp float;uniform float VI;uniform vec2 R;uniform vec3 E;uniform float T,N,S;uniform sampler2D I,M;
const vec2 D=vec2(1920.,1640.),SOL=vec2(959.,1076.);const float HZ=1147.;
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.7);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.5+ns(p*2.07+3.1)*.27+ns(p*4.2+7.7)*.15+ns(p*8.6+1.3)*.08;}
vec3 im(vec2 q){return texture2D(I,q/D).rgb;}vec3 ma(vec2 q){return clamp((texture2D(M,q/D).rgb-.03)/.94,0.,1.);}
void main(){
 vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y),q=E.xy+p/E.z;vec3 m=ma(q);bool alto=q.y<HZ+3.;
 vec2 v=q-SOL;float r=length(v),cie=alto?m.b:0.,lad=alto?0.:m.b;
 // pasto con brisa
 float gu=.4+.6*ns(vec2(q.x*.003-T*.2,T*.08)),fa=q.x*.012+q.y*.010;
 vec2 sw=(vec2(sin(T*1.1+fa)+.5*sin(T*2.+fa*2.6+ns(q*.02)*4.),.25*sin(T*1.4+fa*1.7))*gu*2.4+(vec2(ns(q*.04+T*.5),ns(q*.04-T*.45))-.5)*2.)*m.g*smoothstep(1440.,1560.,q.y);
 vec3 c=im(q-sw);
 float h=max(q.y-HZ,1.),pr=clamp(h/420.,0.,1.);
 // las nubes avanzan entre las cimas: tres copias desfasadas que se relevan sin que se note
 if(m.r>.01){
  vec2 G=vec2((q.x-960.)/(h+60.),log(h+30.));
  vec2 gi=(vec2(fb(G*vec2(1.3,2.2)+vec2(0.,T*.020)),fb(G*vec2(1.3,2.2)+vec2(5.2,-T*.020)))-.5)*2.;
  vec2 dir=(vec2(1.,.10+.10*sin(q.x*.004))*(16.+110.*pr)+gi*(8.+52.*pr))*smoothstep(.0,.8,m.r);
  vec2 ond=(vec2(ns(q*.007+vec2(T*.05,0.)),ns(q*.007+vec2(7.,-T*.06)))-.5)*(3.+16.*pr)*m.r*(1.+.5*VI);
  vec3 a=vec3(0.);float W=0.;
  for(int i=0;i<3;i++){float f=fract(T/(24.-13.*VI)+float(i)/3.),k=.5-.5*cos(6.2831853*f);k*=k;vec2 s=q-dir*(f-.5)-ond;
   float w=ma(s).r;s=mix(q-ond*.3,s,smoothstep(.25,.85,w));a+=im(s)*k;W+=k;}
  a/=W;float L=dot(a,vec3(.3,.55,.15));
  a=mix(vec3(L),a,1.05);a=(a-.5)*1.07+.5;                                               // devuelve el contraste que quita la mezcla
  // la luz del sol recorre las crestas, del horizonte hacia aquí
  float on=log(h+20.)*2.1+abs(v.x)*.0011-T*(.24+.36*VI)+fb(G*1.6)*1.4,lz=pow(.5+.5*sin(on),3.);
  a+=vec3(1.,.66,.30)*smoothstep(.38,.80,L)*(lz*(.13+.17*VI)+S*.10)*exp(-abs(v.x)/900.);
  c=mix(c,a,m.r);}
 // jirones que suben por las laderas y se deshacen
 if(lad>.01){vec2 u=q*vec2(.0042,.0085);float d=fb(u+vec2(-T*.030,T*.012)+.9*vec2(fb(u*1.7+T*.012),fb(u*1.7+4.-T*.010)));
  vec2 aj=q+vec2(30.*sin(T*.07+q.y*.01),62.+26.*d);float hay=smoothstep(.5,.9,ma(aj).r);                  // el jirón toma su textura de la nube que tiene debajo
  float ny=smoothstep(.50,.86,d+(lad-.70)*.62)*smoothstep(0.,.6,lad)*(.75+.25*sin(T*.21+q.x*.006))*hay;c=mix(c,im(aj),ny*.55);}
 c=mix(c,im(vec2(q.x,q.y*.70)),N*cie*smoothstep(760.,560.,q.y));                      // en vertical, los rayos se disuelven en el cielo agregado
 // el sol crece y los rayos de la imagen respiran con él
 float L=dot(c,vec3(.3,.55,.15)),la=.5-.5*cos(T*.52);
 c*=1.+cie*exp(-r/620.)*smoothstep(.45,.8,L)*(.05*la+.13*S-.02);
 vec3 lu=vec3(1.,.72,.32)*exp(-r/(62.+120.*S+10.*la))*(.05+.42*S+.05*la)+vec3(1.,.82,.54)*S*(.03+.20*exp(-r/420.));
 c=1.-(1.-clamp(c,0.,1.))*(1.-clamp(lu,0.,.94));
 c+=(h2(gl_FragCoord.xy+fract(T)*61.)-.5)/255.;gl_FragColor=vec4(c,1.);}`;
const NUBES_CICLO=36,NUBES_QUIETO=18;                                     // el sol crece hasta la mitad del ciclo y vuelve
function nubesEscena(cv){
 const g=cv.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power'});if(!g)return null;
 const hp=g.getShaderPrecisionFormat(g.FRAGMENT_SHADER,g.HIGH_FLOAT);if(!hp||!hp.precision)return null;
 const sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS)&&!g.isContextLost())throw new Error(g.getShaderInfoLog(o));return o};
 const pr=g.createProgram();g.attachShader(pr,sh(g.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));g.attachShader(pr,sh(g.FRAGMENT_SHADER,NUBES_FS));g.linkProgram(pr);if(!g.getProgramParameter(pr,g.LINK_STATUS))return null;g.useProgram(pr);
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);const a=g.getAttribLocation(pr,'a');g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0);
 const U={};for(const n of['VI','R','E','T','N','S','I','M'])U[n]=g.getUniformLocation(pr,n);g.uniform1i(U.I,0);g.uniform1i(U.M,1);let hay=false;
 return{
  suma(i,img,mask){[img,mask].forEach((im,j)=>{g.activeTexture(g.TEXTURE0+j);g.bindTexture(g.TEXTURE_2D,g.createTexture());g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,im);for(const[k,v]of[[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE],[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR]])g.texParameteri(g.TEXTURE_2D,k,v)});hay=true},
  listo:()=>hay,
  dibuja(t){if(!hay)return;const w=cv.width,vi=VIVA(cv),{h,sube}=FRANJA(cv,vi,52);
   // en horizontal se ve la imagen entera; en vertical, el sol, las nubes y la cumbre, con cielo agregado arriba
   const z=Math.max(w/1908,h/1632,Math.min(h/1072,w/780)),an=w/z,alto=h/z,cx=960,x=Math.min(Math.max(cx-an/2,6),1914-an);
   const y=alto>1072?1634-alto:Math.min(Math.max(1130-alto*.52,564),1634-alto);
   const S=Math.pow(.5-.5*Math.cos(2*Math.PI*(t*(1+.35*vi)+4*vi)/NUBES_CICLO),1.6);
   g.viewport(0,0,w,cv.height);g.uniform2f(U.R,w,sube+cv.height);const ca=CAMARA(t,vi);g.uniform1f(U.VI,vi);g.uniform3f(U.E,959-(959-x)/ca,1076-(1076-y)/ca,z*ca);g.uniform1f(U.N,alto>1080?1:0);g.uniform1f(U.T,t%3600);g.uniform1f(U.S,S);g.drawArrays(g.TRIANGLES,0,3)}}}

// Contrato: ver js/cover.js. Partes: [imagen, máscara].
(root.Scenes = root.Scenes || {}).nubes={crear:nubesEscena};
})(window);
