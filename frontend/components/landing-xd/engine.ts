// @ts-nocheck
import { backdrop, paperVars, recolor } from './brand';
import { downloadPaperPdf, paperPdfFile } from './paperPdf';
import { shareUrl } from './shareLink';
/*
 * Landing page engine, ported from the original standalone landing script.
 *
 * It is the WebGL carousel (bent sheets of paper, hero colour wave), the pinned "inside" section,
 * the template cards, the live maker form and the send animation. It is kept as one imperative
 * module on purpose: it runs a requestAnimationFrame loop and drives a canvas, which does not map
 * onto React state. React owns all the markup (LandingPage.tsx) and Tailwind owns the styling;
 * this file only reads the elements by id, creates the cards / rows / coins, and reports state
 * through data-* attributes that the Tailwind classes react to.
 *
 * @ts-nocheck: the code is dense untyped DOM + WebGL and was moved over as it was written.
 */
export type InvoiceData = { col?: string; brand: string; client: string; currency: string; taxRate: number; due: string; logo?: string; items: [string, number, number][] };
type Hooks = { onData: (data: InvoiceData) => void; onCards: (holders: HTMLElement[]) => void; onDesign: (design: number) => void };

export type Brand = { logo: string; color: string } | null;
export function initLanding(host: HTMLElement, hooks: Hooks): () => void {
var $=function(s){return document.getElementById(s)},root=document.documentElement,body=document.body;
var dead=false,offs=[];function on(t,e,f,o){t.addEventListener(e,f,o);offs.push(function(){t.removeEventListener(e,f,o)})}
body.classList.add('xd-page');root.classList.add('xd-page');
var calm=matchMedia('(prefers-reduced-motion: reduce)').matches,touch=!matchMedia('(pointer: fine)').matches;
var clamp=function(x,a,b){return Math.max(a==null?0:a,Math.min(b==null?1:b,x))},mix=function(a,b,t){return a+(b-a)*t},mod=function(a,n){return((a%n)+n)%n};
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
/* Tailwind class strings for the nodes this script creates. Kept as whole literal strings so Tailwind's scanner sees them. */
var C={
 wd:'wd inline-block overflow-hidden whitespace-nowrap -mx-[.03em] -mt-[.04em] -mb-[.12em] px-[.03em] pt-[.04em] pb-[.12em]',
 lt:'lt inline-block will-change-transform',
 card:'group/card relative h-[calc(424*var(--w))] cursor-pointer rounded-[calc(24*var(--w))] opacity-0 [translate:0_60px] [transform-style:preserve-3d] [transition:transform_.5s_var(--ease),box-shadow_.5s,opacity_.8s_var(--ease),translate_.9s_var(--ease)] group-data-[seen]/shop:opacity-100 group-data-[seen]/shop:[translate:0_0] max-[819.98px]:h-[min(112vw,470px)] max-[819.98px]:flex-[0_0_min(68vw,300px)] max-[819.98px]:snap-center max-[819.98px]:rounded-[20px]',
 h3:'mt-[calc(24*var(--w))] text-center font-(family-name:--display) text-[calc(25*var(--w))] leading-[1.1] font-normal max-[819.98px]:mt-5 max-[819.98px]:text-[25px]',
 pk:'pk absolute top-[calc(92*var(--w))] left-1/2 ml-[calc(-90*var(--w))] aspect-[400/566] w-[calc(180*var(--w))] [transform:translateZ(30px)] max-[819.98px]:top-[19%] max-[819.98px]:-ml-[33%] max-[819.98px]:w-[66%]',
 cv:'block h-full w-full rounded-[calc(5*var(--w))] shadow-[0_14px_24px_-8px_rgba(50,30,10,.4)] group-data-[gl]/xd:group-data-[live]/card:invisible max-[819.98px]:rounded-[5px]',
 add:'absolute right-[calc(14*var(--w))] bottom-[calc(14*var(--w))] h-[max(38px,calc(42*var(--w)))] rounded-full bg-(--ink) px-[max(15px,calc(17*var(--w)))] text-[max(13px,calc(14.5*var(--w)))]! font-semibold! text-white! [transform:translateZ(44px)] [transition:transform_.25s_var(--ease)] hover:[transform:translateZ(44px)_scale(1.08)] max-[819.98px]:right-3 max-[819.98px]:bottom-3 max-[819.98px]:h-11 max-[819.98px]:px-[18px] max-[819.98px]:text-[15px]!',
 sw:'h-10 flex-1 rounded-xl [transition:flex_.5s_var(--ease),box-shadow_.3s] aria-pressed:flex-[1.9] aria-pressed:shadow-[0_0_0_2px_var(--cream),0_0_0_4px_var(--ink)]',
 it:'it mt-[7px] grid grid-cols-[minmax(0,1fr)_62px_98px_30px] gap-[7px] max-[819.98px]:grid-cols-[minmax(0,1fr)_48px_78px_26px] max-[819.98px]:gap-1.5 max-[359.98px]:grid-cols-[minmax(0,1fr)_46px_74px_26px]',
 inp:'h-[42px] w-full rounded-[11px] border border-[#d9cebd] bg-white px-3 text-[15.5px] font-medium text-(--ink) max-[819.98px]:text-base max-[819.98px]:px-[9px]',
 x:'rounded-lg text-[20px]! text-(--muted)! hover:bg-[#f5e3de] hover:text-[#a3322a]!',
 bit:'xd-tmp pointer-events-none absolute z-3 opacity-0 blur-[1.5px] [&_svg]:block [&_svg]:h-full [&_svg]:w-full',
 pc:'invisible absolute top-0 left-0 will-change-transform [&_svg]:block [&_svg]:h-full [&_svg]:w-full',
 fly:'xd-tmp pointer-events-none fixed top-0 left-0 z-70 w-[130px]',
 cf:'xd-tmp pointer-events-none fixed top-0 left-0 z-69 rounded-[2px]'
};

/* cubic-bezier(x1,y1,x2,y2) solved per frame */
function bez(a,b,c,d){return function(x){if(x<=0)return 0;if(x>=1)return 1;var t=x;for(var i=0;i<7;i++){var u=1-t,f=3*u*u*t*a+3*u*t*t*c+t*t*t-x,g=3*u*u*a+6*u*t*(c-a)+3*t*t*(1-c);if(Math.abs(g)<1e-5)break;t=clamp(t-f/g)}var v=1-t;return 3*v*v*t*b+3*v*t*t*d+t*t*t}}
var GLIDE=bez(.25,.75,.2,1),SOFT=bez(.16,1,.3,1),IO=function(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2};

/* ---------- data ---------- */
var F=[
{id:'sunset',n:['Sunset','Editorial'],c:'#f6a56f',sw:'#e8743b',pb:'#fdf8f1',hc:'#fff',ac:'#cc5530',tx:'#2b2623',so:'#7a6f66',rb:'#f6e3d8',thc:'#b4461f',tb:'#2b2623',tc:'#fff',tr:19,ln:'#eadfd2',hh:138,nc:'#fff'},
{id:'indigo',n:['Indigo','Architect'],c:'#98a5f2',sw:'#3a4fc4',pb:'#f6f7ff',hc:'#fff',ac:'#2a3b8f',tx:'#1c2550',so:'#646c94',rb:'#e6e9fb',thc:'#2a3b8f',tb:'#2a3b8f',tc:'#fff',tr:19,ln:'#d9ddf3',hh:128,nc:'#fff'},
{id:'lime',n:['Lime','Geometric'],c:'#c4df6c',sw:'#a9cf45',pb:'#fafcf2',hc:'#fff',ac:'#56751a',tx:'#1f2a1f',so:'#667060',rb:'#e6f0cc',thc:'#44600f',tb:'#d3ec77',tc:'#1f2a1a',tr:2,ln:'#dfe6cf',hh:142,nc:'#d3ec77'},
{id:'rose',n:['Rose','Modern'],c:'#eba0ae',sw:'#a84d65',pb:'#fff8f6',hc:'#fff',ac:'#8f4457',tx:'#35202a',so:'#806a72',rb:'#f5e4e6',thc:'#8f4457',tb:'#8f4a5c',tc:'#fff',tr:7,ln:'#eedcdd',hh:124,nc:'#fff'},
{id:'teal',n:['Teal','Horizon'],c:'#72c9ba',sw:'#2f9384',pb:'#f3fcfa',hc:'#1d3a36',ac:'#1f7a70',tx:'#1d3a36',so:'#4f7a74',rb:'#1f5048',thc:'#fff',tb:'#1f5048',tc:'#fff',tr:3,ln:'#d3e8e4',hh:134,nc:'#fff'}];
var N=F.length,SAMPLE='Northline Studio';
var d={z:SAMPLE,c:'Harbor & Pine Ltd.',cur:'USD',tax:5,items:[['Brand identity design',1,1200],['Website layout',5,240],['Copywriting',5,60]]};
var due=new Date(Date.now()+14*864e5).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});
function money(n){return new Intl.NumberFormat('en-US',{style:'currency',currency:d.cur,currencyDisplay:'narrowSymbol',minimumFractionDigits:2,maximumFractionDigits:2}).format(n)}
function sums(){var s=d.items.reduce(function(a,r){return a+(+r[1]||0)*(+r[2]||0)},0),x=s*(+d.tax||0)/100;return{s:s,x:x,t:s+x}}

/* ---------- invoice fronts are <InvoicePaper> elements, placed in 3D here. Only the back ("Invoice facts") is drawn on canvas ---------- */
var PW=400,PH=566,logo=new Image();
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function tx(c,s,x,y,z,w,col,al,mw,fam){c.font=w+' '+z+'px '+(fam||'Archivo, Arial, sans-serif');c.fillStyle=col;c.textAlign=al||'left';var m=c.measureText(s).width;if(mw&&m>mw){c.font=w+' '+z*mw/m+'px '+(fam||'Archivo, Arial, sans-serif')}c.fillText(s,x,y)}
function back(cv,i,W){var t=F[i],c=cv.getContext('2d'),A='Aclonica, Georgia, serif';cv.width=W;cv.height=Math.round(W*PH/PW);c.scale(W/PW,W/PW);
  var g=c.createLinearGradient(0,0,PW,PH);g.addColorStop(0,t.sw);g.addColorStop(1,F[(i+1)%N].sw);c.fillStyle=g;c.fillRect(0,0,PW,PH);
  c.fillStyle='#fffdf9';rr(c,24,24,352,518,16);c.fill();
  tx(c,'Invoice facts',44,76,40,400,'#1c1916','left',312,A);tx(c,'Serving size: 1 client, 1 page',44,98,12.5,500,'#5c554c');c.fillStyle='#1c1916';c.fillRect(44,110,312,9);
  var y=119;[['Setup time','60 seconds',1],['Totals','Automatic',1],['Tax','Automatic'],['Format','A4 PDF'],['Sends by','WhatsApp, email'],['Signup needed','None'],['Price','Free',1]].forEach(function(r){tx(c,r[0],44,y+24,r[2]?17:15.5,r[2]?700:500,'#1c1916');tx(c,r[1],356,y+24,r[2]?17:15.5,700,'#1c1916','right');y+=35;c.fillStyle='#d9cfc0';c.fillRect(44,y,312,1)});
  c.fillStyle='#1c1916';c.fillRect(44,y,312,5);tx(c,'Ingredients',44,y+29,12.5,700,'#1c1916');tx(c,'Your name, your client, your prices.',44,y+46,12.5,500,'#5c554c');tx(c,'No spreadsheets added.',44,y+62,12.5,500,'#5c554c');
  if(logo.width){var o=document.createElement('canvas');o.width=260;o.height=170;var q=o.getContext('2d');q.drawImage(logo,0,0,260,170);q.globalCompositeOperation='source-in';q.fillStyle=t.sw;q.fillRect(0,0,260,170);c.drawImage(o,268,458,90,59)}}
/* PDF: real text, so it prints as vectors */
function paper(i){var t=F[i],p=el('div','pp p-'+(gold?'gold':t.id)),s=sums(),h=el('div','hd'),art=el('i','art');
  if(brandColor&&!gold){['--ac','--hb','--tb'].forEach(function(k){p.style.setProperty(k,recolor(BASE[i].sw,brandColor))});p.style.setProperty('--rb',t.rb);p.style.setProperty('--thb',t.rb);p.style.setProperty('--thc',t.ac);p.style.setProperty('--hc','#fff');p.style.setProperty('--tc','#fff');art.hidden=true}
  if(d.mark){var im=el('img');im.src=d.mark;im.style.cssText='display:block;height:38px;max-width:120px;object-fit:contain;background:#fff;border-radius:8px;margin-bottom:4px';h.append(im)}
  h.append(art,el('b','bz',d.z),el('strong','tt','INVOICE'),el('span','no','INV-0042'));
  var b=el('div','bd'),two=el('div','two'),l=el('div'),r=el('div','r');l.append(el('div','k','Billed to'),el('b','',d.c));r.append(el('div','k','Due'),el('b','',due));two.append(l,r);var th=el('div','th');th.append(el('span','','Description'),el('span','','Amount'));b.append(two,th);
  d.items.forEach(function(i){var w=el('div','rw'),a=el('span','',i[0]||'Item');a.append(el('small','',(+i[1]||0)+' × '+money(+i[2]||0)));w.append(a,el('b','',money((+i[1]||0)*(+i[2]||0))));b.append(w)});
  var m=el('div','sm');[['Subtotal',s.s],['Tax ('+(+d.tax||0)+'%)',s.x]].forEach(function(q){var w=el('div');w.append(el('span','',q[0]),el('span','',money(q[1])));m.append(w)});
  var o=el('div','tot');o.append(el('span','','Total due'),el('b','',money(s.t)));b.append(m,o);var f=el('div','ft');f.append(el('span','','Pay within 14 days by bank transfer.'),el('span','','We appreciate your business.'));p.append(h,b,f);return p}

/* ---------- a small WebGL renderer: soft shadows and hero colour.
   One world unit is one CSS pixel at z = 0 because clip w = 1 - z/D. ---------- */
var cvs=$('gl'),gl=null,P={},vw=innerWidth,vh=innerHeight,pr=1,D=1500,H0=566;
/* ten paper elements: slot k always shows design k % 5, so each is rendered once */
var stage=$('stage'),slots=[].slice.call(stage.children);
function prog(v,f){function s(t,x){var o=gl.createShader(t);gl.shaderSource(o,x);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o}
  var p=gl.createProgram();gl.attachShader(p,s(gl.VERTEX_SHADER,v));gl.attachShader(p,s(gl.FRAGMENT_SHADER,f));gl.bindAttribLocation(p,0,'a');gl.linkProgram(p);var o={p:p},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(var i=0;i<n;i++){var u=gl.getActiveUniform(p,i).name;o[u]=gl.getUniformLocation(p,u)}return o}
function initGL(){gl=cvs.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});if(!gl)return false;
  P.shadow=prog('attribute vec2 a;uniform vec3 pos;uniform vec2 V,S;uniform float D,rz;varying vec2 q;void main(){q=a*2.;vec2 p=a*S;p=vec2(cos(rz)*p.x-sin(rz)*p.y,sin(rz)*p.x+cos(rz)*p.y)+pos.xy;gl_Position=vec4(p*2./V,0.,1.-pos.z/D);}',
   'precision mediump float;varying vec2 q;uniform float op;void main(){vec2 k=smoothstep(1.,.42,abs(q));float a=k.x*k.y*op;gl_FragColor=vec4(vec3(.17,.09,.03)*a,a);}');
  P.bg=prog('attribute vec2 a;void main(){gl_Position=vec4(a*2.,0.,1.);}',
   'precision highp float;uniform vec3 A,B;uniform vec2 C;uniform float r,f,U,H,T,on;void main(){vec2 p=vec2(gl_FragCoord.x,H-gl_FragCoord.y)-C;float l=length(p);vec3 c=r>0.?mix(B,A,smoothstep(r-f,r,l)):A;'+
   'float k=l/U-T*9.;float w=abs(fract(k/88.)*2.-1.);float m=1.-smoothstep(260.,1150.,l/U);c=mix(c,vec3(1.),(.02+.15*w)*m*on);c=mix(c,vec3(1.),.34*exp(-l*l/(U*U*62000.)));gl_FragColor=vec4(c,1.);}');
  P.qb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,P.qb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,-.5,.5,-.5,-.5,.5,.5,.5]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);return true}
var hex=function(h){return[1,3,5].map(function(i){return parseInt(h.substr(i,2),16)/255})};
F.forEach(function(f){f.cv=hex(f.c)});
function drawShadow(s){var o=.5*s.op*s.sh;if(o<.01)return;var p=P.shadow,w=s.h/1.415;gl.useProgram(p.p);gl.bindBuffer(gl.ARRAY_BUFFER,P.qb);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.uniform2f(p.V,vw,vh);gl.uniform1f(p.D,D);
  gl.uniform3f(p.pos,s.x-vw/2,vh/2-s.y-.07*s.h,s.z-.2*s.h);gl.uniform2f(p.S,w*1.5*Math.max(.25,Math.abs(Math.cos(s.ry*Math.PI/180))),s.h*1.3);gl.uniform1f(p.rz,-s.rz*Math.PI/180);gl.uniform1f(p.op,o);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
/* same maths as the old WebGL sheets: perspective D from the viewport centre, y pointing down */
function place(list){var used=[],lift=calm?0:clamp(1-scrollY/(vh*.3)); /* idle float: fades out as soon as the page is scrolled */list.forEach(function(q,z){var s=q.s;if(s.op<.01)return;var n=mod(q.j,slots.length),e=slots[n],st=e.style,W=H0*400/566,k=s.h/H0;used[n]=true;var y=s.y+Math.sin(now/850+n*1.7)*s.h*.025*lift;
  st.visibility='visible';st.zIndex=z+1;
  var flat=Math.abs(s.ry%360)<.05&&Math.abs(s.rx)<.05&&Math.abs(s.z)<.5;
  st.transform=flat?'translate('+(s.x-W/2)+'px,'+(y-H0/2)+'px) rotate('+s.rz+'deg) scale('+k*(s.sx||1)+','+k*(s.sy||1)+')':'translate3d('+(s.x-W/2)+'px,'+(y-H0/2)+'px,'+s.z+'px) rotateZ('+s.rz+'deg) rotateY('+s.ry+'deg) rotateX('+-s.rx+'deg) scale('+k*(s.sx||1)+','+k*(s.sy||1)+')';
  st.setProperty('--op',s.op);st.setProperty('--sa',s.sa||0);st.setProperty('--ss',s.ss||1);
  var p=s.pr==null?1:s.pr,hy=(F[n%N].hh+36)/PH;st.setProperty('--print',(hy+(1-hy)*p)*100+'%');st.setProperty('--printing',p<1?1:0)});
  slots.forEach(function(e,n){if(!used[n])e.style.visibility='hidden'})}
/* ---------- small objects: coins and office bits ---------- */
var gid=0;
function coin(s,a,b,k){var g='g'+gid++;return'<svg viewBox="0 0 100 100"><defs><linearGradient id="'+g+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient></defs><circle cx="50" cy="54" r="45" fill="'+k+'"/><circle cx="50" cy="49" r="45" fill="url(#'+g+')"/><circle cx="50" cy="49" r="35" fill="none" stroke="'+k+'" stroke-width="3" opacity=".55"/><text x="50" y="65" text-anchor="middle" font-family="Archivo,Arial" font-weight="700" font-size="'+(s.length>1?32:46)+'" fill="'+k+'">'+s+'</text></svg>'}
var BITS=[coin('$','#ffe9a8','#e2a63a','#9a6414'),coin('€','#fff','#cfd6e6','#5b6788'),coin('Rs','#ffd9b0','#d98246','#7d3c14'),
'<svg viewBox="0 0 100 100"><rect x="20" y="6" width="60" height="86" rx="6" fill="#fffdf8"/><path d="M20 92l7.5-8 7.5 8 7.5-8 7.500 8 7.500-8 7.500 8 7.500-8 7.500 8v-6H20z" fill="#fffdf8"/><path d="M31 24h38M31 38h38M31 52h24" stroke="#a8906b" stroke-width="5" stroke-linecap="round"/><rect x="31" y="63" width="38" height="12" rx="4" fill="#1c1916"/></svg>',
'<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#2f9384"/><path d="m29 52 14 14 28-31" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>'];

/* ---------- hero state ---------- */
var pos=1,target=1,shown=-1,tw=null,rev=null,last=0,now=0,entered=false,born=0,touched=0,autoOn=!calm,drag=null,heroH=vh,U=1,spread=1,big=1,cxA,cyA,phone=false,sv=0,prevY=scrollY,dv=0,printAt=-1e9,stampAt=-1e9;
var SL=[[0,0,424,0,0],[296,26,306,4,17],[512,50,286,8,28],[712,88,268,12,37],[905,128,250,15,44]];
/* Desktop row. Instead of fixed positions, each sheet is placed from the projected outline of its neighbour,
   so the gaps are equal at every window size and the outer sheets end level with the logo and "Get Started". */
var TILT=[0,9,15,20,23],XS=[0,296,512,712,905];
function row(){
  var edge=vw/2-42*Math.min(vw/1440,1)*Math.max(1,Math.min(vw/1440,vh/900)),want=Math.max(14,vw*.022);
  function lay(size,gap){var x=[0],outer=SL[0][2]*U*size/1.415/2,o3=0;
    for(var a=1;a<5;a++){var h=SL[a][2]*U*size,hw=h/1.415/2,c=Math.cos(TILT[a]*Math.PI/180),sn=Math.sin(TILT[a]*Math.PI/180),z=-a*34*U,
      lean=h/2*Math.sin(SL[a][3]*Math.PI/180),
      X=(outer+gap+lean)*(D-z-hw*sn)/D+hw*c;
      x.push(X);outer=(X+hw*c)*D/(D-z+hw*sn)+lean;if(a===3)o3=outer}
    return{x:x,end:o3}}
  /* the gap that makes the third sheet end on the margin */
  function fit(size){var lo=-200,hi=vw/3;for(var n=0;n<30;n++){var m=(lo+hi)/2;if(lay(size,m).end>edge)hi=m;else lo=m}return lo}
  big=1.12;var gap=fit(big);while(gap<want&&big>.6){big-=.02;gap=fit(big)}
  XS=lay(big,gap).x.map(function(v){return v/U});spread=XS[1]/296}
function arcState(k,j,top){var a=Math.min(4,Math.abs(k)),s=k<0?-1:1,i=Math.min(3,Math.floor(a)),f=a-i,p=SL[i],q=SL[i+1],g=function(n){return mix(p[n],q[n],f)},b=0;
  return{x:cxA+s*(phone?g(0)*spread:mix(XS[i],XS[i+1],f))*U,y:top+cyA+g(1)*U-(.5*b+.5)*9*U,h:g(2)*U*big,rz:s*g(3)+.4*b,ry:s*(phone?g(4):mix(TILT[i],TILT[i+1],f)),rx:0,z:-a*34*U,op:a<=3.3?1:clamp((3.9-a)/.6),sh:1,bx:clamp(.35-dv*.5,-1.6,1.6),by:.1,fl:calm?0:.35+Math.min(1,Math.abs(dv)*.6)}}
var ttl=$('title'),cnt=$('count'),cards=[];
function sel(){return mod(Math.round(target),N)}
var mc=document.createElement('canvas').getContext('2d');
function phoneTitle(){return clamp(Math.min(vw*.11,vh*.08),30,60)}
function sizeTitle(i){mc.font='400 100px Aclonica, Georgia, serif';var a=F[i].n,w=mc.measureText(a.join(' ')).width,lw=Math.max(mc.measureText(a[0]).width,mc.measureText(a[1]).width);
  ttl.style.fontSize=phone?Math.min(phoneTitle(),(vw-30)*100/w)+'px':vh<=480&&vw<=900?'':Math.min(84*U,690*U*100/w)+'px'}
function letters(i){return F[i].n.map(function(w){var o=el('span',C.wd);[].forEach.call(w,function(c){o.append(el('span',C.lt,c))});return o})}
function setTitle(i,dir){sizeTitle(i);var old=[].slice.call(ttl.querySelectorAll('.lt')),fresh=function(){var w=letters(i);ttl.replaceChildren(w[0],' ',w[1]);ttl.setAttribute('aria-label',F[i].n.join(' '))};
  if(calm||shown<0){fresh();return}
  old.forEach(function(l,n){l.animate([{transform:'none',opacity:1},{transform:'translateY('+-110*dir+'%)',opacity:0}],{duration:240,delay:n*8,easing:'cubic-bezier(.45,0,.75,.3)',fill:'both'})});
  clearTimeout(setTitle.t);setTitle.t=setTimeout(function(){fresh();ttl.querySelectorAll('.lt').forEach(function(l,n){l.animate([{transform:'translateY('+110*dir+'%)',opacity:0},{transform:'none',opacity:1}],{duration:620,delay:n*22,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'})})},200)}
function swap(e,set,o,i){if(calm){set();return}e.getAnimations().forEach(function(a){a.cancel()});clearTimeout(e._t);e.animate([{translate:'0 0',opacity:1},{translate:'0 -10px',opacity:0}],{duration:o,easing:'cubic-bezier(.5,0,.75,0)',fill:'forwards'});
  e._t=setTimeout(function(){set();e.getAnimations().forEach(function(a){a.cancel()});e.animate([{translate:'0 14px',opacity:0},{translate:'0 0',opacity:1}],{duration:i,easing:'cubic-bezier(.22,1,.36,1)'})},o+40)}
function flav(i){host.style.setProperty('--flav',F[i].c);host.style.setProperty('--theme',F[i].ac)}
function change(dir,quiet){var i=sel();if(i===shown)return;var was=shown;
  if(rev){flav(rev.i);rev=null}
  if(calm||was<0||quiet)flav(i);else rev={i:i,from:was,t0:now};
  hooks.onDesign(i);setTitle(i,dir||1);swap(cnt,function(){cnt.textContent='0'+(sel()+1)},was<0?0:220,380);shown=i;
  cards.forEach(function(c,n){c.toggleAttribute('data-live',n===i)});[].forEach.call($('sw').children,function(b,n){b.setAttribute('aria-pressed',n===i)});
  if(!calm){printAt=now+160;stampAt=now+1250}
  if(step===3)swap(head,function(){setHead(3)},240,460);links()}
function goTo(t,dur,quiet){var dir=t>=pos?1:-1;target=t;touched=now;if(calm||quiet){pos=t;tw=null;change(dir,quiet);return}
  var n=Math.abs(t-pos);tw={a:pos,b:t,t0:now,d:dur||650+160*Math.max(0,n-1),dir:dir,done:false}}

/* ---------- drag, tap, keys ---------- */
var arc=$('arc'),vis=[];
/* a paper is hit when the point lies inside its projected outline */
function hit(x,y){for(var n=vis.length-1;n>=0;n--){var s=vis[n].s,R=Math.PI/180,w=s.h/1.415/2,h=s.h/2,c=Math.cos(s.ry*R),q=Math.sin(s.ry*R),rz=s.rz*R,pt=[[-w,-h],[w,-h],[w,h],[-w,h]].map(function(p){var X=p[0]*c,Z=-p[0]*q+s.z,Y=p[1],k=1/(1-Z/D),px=s.x-vw/2+X*Math.cos(rz)-Y*Math.sin(rz),py=s.y-vh/2+X*Math.sin(rz)+Y*Math.cos(rz);return[vw/2+px*k,vh/2+py*k]}),ins=false;
  for(var i=0,j=3;i<4;j=i++)if((pt[i][1]>y)!==(pt[j][1]>y)&&x<(pt[j][0]-pt[i][0])*(y-pt[i][1])/(pt[j][1]-pt[i][1])+pt[i][0])ins=!ins;if(ins)return vis[n]}return null}
on(arc,'pointerdown',function(e){if(e.button||!entered)return;drag={x:e.clientX,p:pos,on:false,v:0,lx:e.clientX,lt:e.timeStamp};touched=now});
on(arc,'pointermove',function(e){if(!drag){if(!touch)arc.style.cursor=hit(e.clientX,e.clientY)?'pointer':'grab';return}touched=now;var dx=e.clientX-drag.x,sl=296*U*spread;
  if(!drag.on){if(Math.abs(dx)<=6)return;drag.on=true;tw=null;drag.p=pos;drag.x=e.clientX;dx=0;try{arc.setPointerCapture(e.pointerId)}catch(_){}body.classList.add('xd-dragging')}
  pos=drag.p-dx/sl;var dt=Math.max(1,e.timeStamp-drag.lt);drag.v=mix(drag.v,-(e.clientX-drag.lx)/sl/dt,.4);drag.lx=e.clientX;drag.lt=e.timeStamp});
function drop(e){if(!drag)return;var g=drag;drag=null;body.classList.remove('xd-dragging');
  if(!g.on){if(e.type==='pointerup'){var h=hit(e.clientX,e.clientY);if(h)h.j===Math.round(target)?toMaker():goTo(h.j)}return}
  var v=e.timeStamp-g.lt>90?0:g.v,t=Math.round(pos+clamp(v*220,-2,2));goTo(t,Math.max(380,650*Math.min(1,Math.abs(t-pos)+.35)))}
on(arc,'pointerup',drop);on(arc,'pointercancel',drop);
on(window,'keydown',function(e){if(/INPUT|SELECT/.test(e.target.tagName)||scrollY>vh*.5||!entered)return;if(e.key==='ArrowRight')goTo(Math.round(target)+1);if(e.key==='ArrowLeft')goTo(Math.round(target)-1)});


/* ---------- section 2 ---------- */
var head=$('head'),cap=$('cap'),num=$('num'),step=-1,ang=0,flip=null,icons=$('icons').children;
var ST=[[['Type','it once'],'Client, items, prices. Totals and tax add themselves up.',0],[['Read','the back'],'Every fact about it, printed like a snack label.',180],[['Sent.','Then paid.'],'One tap to WhatsApp or email. The client gets a clean page.',360],[null,'Print-ready PDF, no signup, in the look you picked.',720]];
function setHead(s){var l=ST[s][0]||F[sel()].n;head.replaceChildren(l[0],el('br'),l[1])}
function setStep(s,first){if(s===step)return;var back2=step;step=s;host.dataset.step=s;[].forEach.call(icons,function(b,i){b.toggleAttribute('data-act',i===s)});var to=ST[s][2],go=function(){};
  if(first||calm){ang=to;flip=null;setHead(s);cap.textContent=ST[s][1];num.textContent='0'+(s+1);return}
  var dd=720*clamp(Math.abs(to-ang)/180,.5,2);flip={a:ang,b:to,t0:now,d:dd};clearTimeout(setStep.t);
  setStep.t=setTimeout(function(){swap(head,function(){setHead(step)},220,460);swap(num,function(){num.textContent='0'+(step+1)},220,460);swap(cap,function(){cap.textContent=ST[step][1]},220,460)},120)}
var stamp2=1e12; /* PAID is stamped once the demo payment is made */
var payNext;on(host,'xd-pay',function(e){stamp2=e.detail?performance.now():1e12;clearTimeout(payNext);
  /* let the stamp land, then carry on to the next step without any scrolling */
  if(e.detail)payNext=setTimeout(function(){if(!dead&&step===2)icons[3].click()},1400)});
[].forEach.call(icons,function(b,i){b.onclick=function(){var r=$('inside').getBoundingClientRect();glideTo(scrollY+r.top+(r.height-vh)*(.19*i+.095))}});
var pcs=[],seed=7;function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
for(var i=0;i<20;i++){var e=el('div',C.pc);e.innerHTML=BITS[Math.floor(rnd()*5)];$('storm').append(e);pcs.push({e:e,a:i/20*6.283*3+rnd()*1.2,ph:i/20+rnd()*.03,sp:(rnd()*2-1)*360,f:.7+rnd()*.7,o:false})}

/* ---------- cards ---------- */
F.forEach(function(f,i){var c=el('article',C.card),h=el('h3',C.h3,f.n.join(' ')),p=el('div',C.pk),v=el('div',C.cv),b=el('button',C.add,'Use it');b.type='button';b.setAttribute('aria-label','Use '+f.n.join(' '));c.style.background=f.c;p.append(v);c.append(h,p,b);c._v=v;c._t=[0,0];c._k=0;$('cards').append(c);cards.push(c);
  c.style.transitionDelay='0s,0s,'+i*.08+'s,'+i*.08+'s';
  if(!touch&&!calm){c.addEventListener('pointermove',function(e){var r=c.getBoundingClientRect(),x=clamp((e.clientX-r.left)/r.width)-.5,y=clamp((e.clientY-r.top)/r.height)-.5;c._t=[x,y];c.style.transition='transform .15s,box-shadow .3s';c.style.transform='perspective(1100px) translateY(-8px) rotateX('+-y*12+'deg) rotateY('+x*12+'deg)';c.style.boxShadow='0 26px 42px -18px rgba(60,40,15,.45)'});
    c.addEventListener('pointerleave',function(){c._t=[0,0];c.style.transition='';c.style.transform='';c.style.boxShadow=''})}
  c.addEventListener('click',function(e){pick(i);c._k=now;if(e.target===b)toMaker()})});
function pick(i){var t=Math.round(target),k=mod(i-t+2,N)-2;if(k)goTo(t+k,0,true)}
F.forEach(function(f,i){var b=el('button',C.sw);b.type='button';b.style.background=f.sw;b.title=f.n.join(' ');b.setAttribute('aria-label',f.n.join(' '));b.onclick=function(){pick(i);if(!calm)$('live').animate([{transform:'perspective(1200px) rotateY(-88deg)'},{transform:'none'}],{duration:760,easing:'cubic-bezier(.2,1.2,.4,1)'})};$('sw').append(b)});

/* ---------- the user's data goes to React, which renders every invoice ---------- */
var live=$('live');
function redraw(){hooks.onData({col:brandColor||undefined,logo:d.mark,brand:d.z,client:d.c,currency:d.cur,taxRate:+d.tax||0,due:due,items:d.items.map(function(r){return[r[0]||'Item',+r[1]||0,+r[2]||0]})});links()}
function links(){var url=shareUrl({v:sel(),b:d.z,c:d.c,cur:d.cur,tax:+d.tax||0,due:due,items:d.items.map(function(r){return[r[0]||'Item',+r[1]||0,+r[2]||0]}),col:brandColor||undefined});var m='Invoice INV-0042 from '+d.z+' to '+d.c+'\n'+d.items.map(function(i){return(i[0]||'Item')+': '+money(i[1]*i[2])}).join('\n')+'\nTotal due: '+money(sums().t)+'\nDue: '+due+'\n\nView and download PDF:\n'+url;$('wa').href='https://wa.me/?text='+encodeURIComponent(m);$('mail').href='mailto:?subject='+encodeURIComponent('Invoice INV-0042 from '+d.z)+'&body='+encodeURIComponent(m)}

/* ---------- maker ---------- */
var biz=$('biz'),fz=$('fz');
function name(v,from){d.z=v.trim()||SAMPLE;if(from!==biz)biz.value=v;if(from!==fz)fz.value=v;redraw()}
biz.oninput=function(){touched=now+4000;name(biz.value,biz)};biz.onfocus=function(){touched=now+6000};fz.oninput=function(){name(fz.value,fz)};
$('make').onsubmit=function(e){e.preventDefault();biz.blur();toMaker()};
/* "Make mine" travels at one steady pace (1.6s per screen height, soft start and stop), so every step on the way can be seen */
function cruise(q){var a=.08,n=2*a*(1-a);return q<a?q*q/n:q>1-a?1-(1-q)*(1-q)/n:(q-a/2)/(1-a)}
function toMaker(){travel(scrollY+$('range').getBoundingClientRect().top)}
$('fc').value=d.c;$('ftax').value=d.tax;
$('fc').oninput=function(){d.c=this.value.trim()||'Your client';redraw()};$('fcur').onchange=function(){d.cur=this.value;redraw()};$('ftax').oninput=function(){d.tax=Math.max(0,+this.value||0);redraw()};$('form').onsubmit=function(e){e.preventDefault()};
function rows(){$('items').replaceChildren.apply($('items'),d.items.map(function(it,n){var r=el('div',C.it);[['text','Description'],['number','Quantity'],['number','Price']].forEach(function(q,j){var i=el('input',C.inp);i.type=q[0];i.value=it[j];i.setAttribute('aria-label',q[1]+', line '+(n+1));if(j){i.min=0;i.step='any';i.inputMode='decimal'}else i.maxLength=40;i.oninput=function(){it[j]=i.value;redraw()};r.append(i)});
  var x=el('button',C.x,'×');x.type='button';x.setAttribute('aria-label','Remove line '+(n+1));x.onclick=function(){if(d.items.length>1){d.items.splice(n,1);rows();redraw()}};r.append(x);return r}));$('add').disabled=d.items.length>=5}
$('add').onclick=function(){d.items.push(['',1,0]);rows();redraw();$('items').lastChild.querySelector('input').focus()};
/* sending: the page folds into a paper plane and flies into the tray in the nav */
var made=0,flying=false;
function landed(){if(!$('tray'))return;made++;$('badge').textContent=made;$('badge').setAttribute('data-on','');$('tray').setAttribute('aria-label','Invoices made: '+made);if(!calm)$('tray').animate([{scale:1},{scale:1.35},{scale:1}],{duration:380,easing:'ease-out'})}
function fly(after){if(calm||flying){if(!flying)landed();after&&after();return}flying=true;var b=$('sheet').getBoundingClientRect(),t=$('tray')?$('tray').getBoundingClientRect():{left:vw-60,top:20,width:36,height:36},x=b.left+b.width/2,y=clamp(b.top+b.height/2,90,vh-90),X=t.left+t.width/2,Y=t.top+t.height/2,f=F[sel()];
  var a=live.animate([{transform:'none',opacity:1},{transform:'perspective(1200px) rotateX(58deg) rotateZ(-24deg) scale(.6)',opacity:1,offset:.6},{transform:'perspective(1200px) rotateX(74deg) rotateZ(-40deg) scale(.2)',opacity:0}],{duration:600,easing:'cubic-bezier(.6,0,.8,.6)',fill:'forwards'});
  var p=el('div',C.fly);p.innerHTML='<svg viewBox="0 0 150 110"><path d="M4 58 146 4 62 72z" fill="#fff"/><path d="M146 4 62 72l8 34z" fill="'+f.sw+'"/><path d="M62 72l8 34 14-22z" fill="'+f.ac+'"/><path d="M146 4 62 72l40 26z" fill="#efe6d8"/></svg>';body.append(p);
  var T=function(a,c,r,s){return'translate('+(a-65)+'px,'+(c-48)+'px) rotate('+r+'deg) scale('+s+')'};
  p.animate([{transform:T(x,y,10,.1),opacity:0},{transform:T(x,y,12,1),opacity:1,offset:.18},{transform:T(x-vw*.2,y+vh*.14,30,1.2),offset:.4},{transform:T(x-vw*.36,y-vh*.1,-46,1.3),offset:.6},{transform:T(mix(x,X,.3)-vw*.06,Y+vh*.2,2,1.1),offset:.78},{transform:T(X,Y,-16,.18),opacity:1}],{duration:2000,delay:420,easing:'cubic-bezier(.45,.05,.45,1)',fill:'both'}).onfinish=function(){p.remove();landed();a.cancel();live.animate([{transform:'translateY(60px) scale(.92)',opacity:0},{transform:'none',opacity:1}],{duration:600,easing:'cubic-bezier(.16,1,.3,1)'});flying=false;after&&setTimeout(after,250)};
  setTimeout(function(){for(var i=0;i<34;i++)conf(x,y)},480)}
function conf(x,y){var e=el('i',C.cf),s=7+Math.random()*9,a=Math.random()*6.283,v=140+Math.random()*320,X=x+Math.cos(a)*v,Y=y+Math.sin(a)*v-140;e.style.cssText='width:'+s+'px;height:'+s*1.4+'px;background:'+(Math.random()<.3?'#f1d9a8':F[Math.random()*N|0].c);body.append(e);
  e.animate([{transform:'translate('+x+'px,'+y+'px) scale(.3)',opacity:1},{transform:'translate('+X+'px,'+Y+'px) rotate3d(1,1,.4,400deg)',opacity:1,offset:.42,easing:'ease-in'},{transform:'translate('+(X+20)+'px,'+(Y+360)+'px) rotate3d(1,1,.4,1000deg)',opacity:0}],{duration:1500+Math.random()*700,easing:'cubic-bezier(.1,.8,.4,1)'}).onfinish=function(){e.remove()}}
/* ---------- the visitor's logo: its colour takes over the page and the sheets ---------- */
var gold=false;on(host,'xd-gold',function(e){gold=e.detail});
var BASE=F.map(function(f){return{c:f.c,sw:f.sw,pb:f.pb,ac:f.ac,tb:f.tb,rb:f.rb}}),brandColor=null;
function setBrand(b){brandColor=b?b.color:null;d.mark=b?b.logo:undefined;
  F.forEach(function(f,i){var o=BASE[i];['sw','pb','ac','tb','rb'].forEach(function(k){f[k]=b?recolor(o[k],b.color):o[k]});f.c=b?backdrop(b.color,i):o.c;f.cv=hex(f.c);
    cards[i].style.background=f.c;$('sw').children[i].style.background=f.sw});
  paperVars(b?b.color:'#000000').forEach(function(v){b?host.style.setProperty(v[0],v[1]):host.style.removeProperty(v[0])});
  slots.forEach(function(e,n){back(e.querySelector('canvas'),n%N,1600)});
  rev=null;flav(Math.max(0,shown));redraw()}
on(host,'xd-brand',function(e){setBrand(e.detail)});

var saving=false; /* one save at a time, so the one-time Gold sheet cannot be saved twice */
$('pdf').onclick=function(){if(saving)return;saving=true;var i=sel(),used=gold;
  function spend(){if(used)host.dispatchEvent(new CustomEvent('xd-gold-used'))}
  downloadPaperPdf(live.querySelector('svg'),'Invoice-INV-0042-'+d.z+'.pdf').then(function(){spend();fly()},
    function(){$('print').replaceChildren(paper(i));print();spend()}).finally(function(){saving=false})};
$('mail').onclick=function(){fly()};
/* WhatsApp: the PDF itself, through the share sheet. Where the browser cannot share files, the chat link opens
   with the message and the invoice link, and the PDF is downloaded so it can be attached. */
$('wa').onclick=function(e){
  var name='Invoice-INV-0042-'+d.z+'.pdf',svg=live.querySelector('svg'),used=gold;
  function sent(){if(used)host.dispatchEvent(new CustomEvent('xd-gold-used'));fly()}
  var files=!!(navigator.canShare&&navigator.canShare({files:[new File([''],'i.pdf',{type:'application/pdf'})]}));
  if(!files){downloadPaperPdf(svg,name).then(sent,function(){fly()});return}
  e.preventDefault();if(saving)return;saving=true;
  var link=$('wa').href,text=decodeURIComponent(link.split('text=')[1]);
  paperPdfFile(svg,name).then(function(file){return navigator.share({files:[file],text:text})}).then(sent,
    function(err){if(err.name!=='AbortError')location.href=link}).finally(function(){saving=false})};

/* ---------- scrolling: the wheel feeds a target, the page glides to it ---------- */
var sTo=scrollY,sCur=scrollY,gliding=false,tour=null;
function maxY(){return root.scrollHeight-vh}
function glideTo(y,dur){y=clamp(y,0,maxY());if(calm){scrollTo(0,y);return}tour={a:scrollY,b:y,t0:now,d:dur||clamp(Math.abs(y-scrollY)*.55,700,1800)};gliding=false}
/* long journeys travel at one steady pace (soft start and stop), up or down; pace is ms per screen height */
function travel(y,pace){glideTo(y);if(tour){tour.d=Math.max(900,Math.abs(tour.b-tour.a)/vh*(pace||1600));tour.ease=cruise}}
/* The "inside" section is pinned: the page scrolls but the screen seems to stand still. A journey that passes
   through it covers that stretch up to 1.6x faster, speeding up and slowing down gradually so there is no jerk. */
function brisk(){var r=$('inside').getBoundingClientRect(),a=tour.a,b=tour.b,from=r.top+scrollY,to=from+r.height-vh,soft=vh*.6,N=400,sum=[0],i,y;
  for(i=0;i<N;i++){y=a+(b-a)*(i+.5)/N;sum.push(sum[i]+1-.375*IO(clamp((y-from)/soft+.5)*clamp((to-y)/soft+.5)))}
  var cost=sum[N];tour.d*=cost/N;tour.nav=true;
  tour.ease=function(q){var u=cruise(q)*cost,lo=0,hi=N;while(hi-lo>1){var m=(lo+hi)>>1;sum[m]<u?lo=m:hi=m}return(lo+clamp((u-sum[lo])/(sum[hi]-sum[lo])))/N}}
function native(){gliding=false;tour=null}
on(window,'wheel',function(e){if(e.ctrlKey||calm||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;if(touch)return;e.preventDefault();tour=null;if(!gliding){sTo=sCur=scrollY;gliding=true}sTo=clamp(sTo+e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?vh:1),0,maxY())},{passive:false});
on(window,'touchstart',native,{passive:true});on(window,'keydown',function(e){if(/^(Page|Home|End|Arrow| |Tab)/.test(e.key))native()});on(window,'pointerdown',function(e){if(e.clientX>=root.clientWidth)native()});
document.querySelectorAll('a[href^="#"]').forEach(function(a){on(a,'click',function(e){e.preventDefault();var t=document.querySelector(a.getAttribute('href')).getBoundingClientRect().top+scrollY;travel(t+(a.hash==='#inside'?2:0),1300);if(tour)brisk()})});

/* ---------- nav ---------- */
var nav=$('nav'),pl=$('pill'),as=[].slice.call(pl.querySelectorAll('a')),hl=pl.querySelector('.hl'),secs=['flavors','inside','shop','range'].map($),actN=-1;
function navTo(n){if(n===actN)return;actN=n;as.forEach(function(a,i){a.toggleAttribute('data-act',i===n);i===n?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current')});hl.style.left=as[n].offsetLeft+'px';hl.style.width=as[n].offsetWidth+'px'}

/* ---------- layout ---------- */
function resize(){vw=root.clientWidth;vh=innerHeight;phone=matchMedia('(max-width:819.98px)').matches;heroH=$('flavors').offsetHeight;U=phone?Math.min(vw/560,heroH/980):Math.min(vw/1440,heroH/900);spread=phone?1.02:1;cxA=vw/2;cyA=phone?heroH*(heroH<480?.42:.375):heroH/2-68*U;
  if(phone&&heroH<700){var top=72,bot=heroH-(vh<=480?62:138)-phoneTitle()*1.08-8;U=Math.min(vw/560,Math.max(120,bot-top)/424);cyA=(top+bot)/2}
  D=clamp(1500*Math.min(vw/1440,vh/900),1000,2200);pr=Math.min(devicePixelRatio||1,phone?1.75:2);pr=Math.min(pr,Math.sqrt(3.2e6/(vw*vh)));
  if(gl){cvs.width=Math.round(vw*pr);cvs.height=Math.round(vh*pr);cvs.style.width=vw+'px';cvs.style.height=vh+'px'}
  big=1;spread=phone?1.02:1;if(!phone)row();
  var k=phone?Math.min(vw/390,vh/780):Math.min(vw/1440,vh/900);
  /* papers are laid out near their largest on-screen size, so they stay sharp */
  H0=Math.round(Math.max(424*U*big,625*k));stage.style.width=vw+'px';stage.style.height=vh+'px';stage.style.perspective=D+'px';
  slots.forEach(function(e){e.style.width=H0*400/566+'px';e.style.height=H0+'px'});host.style.setProperty('--k',k);
  host.style.setProperty('--z',Math.max(1,Math.min(vw/1440,vh/900))); /* nav and name box grow with the hero on large / zoomed-out screens */if(shown>=0)sizeTitle(shown);actN=-1}

/* Window size changes are applied inside frame(), so everything is laid out in the same paint.
   The reader stays at the same place in the same section, because section heights follow the window. */
var dirty=false,anchor=null;
on(window,'resize',function(){dirty=true});
function relayout(){dirty=false;var w=vw;resize();if(anchor&&(!touch||w!==vw)){var r=anchor.e.getBoundingClientRect();tour=null;gliding=false;scrollTo(0,scrollY+r.top+anchor.f*r.height);prevY=scrollY}}
function keep(){for(var i=secs.length-1;i>=0;i--){var r=secs[i].getBoundingClientRect();if(r.top<=1||!i){anchor={e:secs[i],f:-r.top/r.height};return}}}

/* ---------- frame ---------- */
var FK=['x','y','h','rz','ry','rx','z','op','sh','bx','by','fl'];
function lerpS(a,b,t){var o={};FK.forEach(function(k){o[k]=mix(a[k],b[k],t)});return o}
function box(e){var r=e.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2,h:r.height}}
var RI=$('inside'),RS=$('shop'),RR=$('range'),RF=$('inFront'),inB=$('inBar'),sheet=$('sheet'),drk=$('dark'),fr2=$('fr'),blank=false,strip=false,stormOn=false,slow=0;
function frame(t){if(dead)return;requestAnimationFrame(frame);var dt=Math.min(t-last,50);last=t;now=t;
  if(dirty)relayout();
  if(tour){tour.e=(tour.e||0)+dt;var q=clamp(tour.e/tour.d); /* a slow frame delays the journey instead of jumping ahead */scrollTo(0,mix(tour.a,tour.b,(tour.ease||IO)(q)));if(q>=1)tour=null}
  else if(gliding){sCur+=(sTo-sCur)*(1-Math.exp(-dt/120));if(Math.abs(sTo-sCur)<.5){sCur=sTo;gliding=false}scrollTo(0,sCur)}
  keep();
  var y=scrollY,vs=(y-prevY)/Math.max(dt,1);prevY=y;sv+=(clamp(vs,-4,4)-sv)*(1-Math.exp(-dt/110)); /* smoothed scroll speed bends the paper */
  var pp=pos;if(tw){q=clamp((t-tw.t0)/tw.d);pos=mix(tw.a,tw.b,(tw.ease||GLIDE)(q));if(!tw.done&&q>=.12){tw.done=true;change(tw.dir)}if(q>=1)tw=null}
  dv+=((pos-pp)/Math.max(dt,1)*260-dv)*(1-Math.exp(-dt/90));
  if(autoOn&&entered&&!drag&&!tw&&!document.hidden&&y<vh*.4&&t-touched>3200)goTo(Math.round(target)+1);
  var it=RI.getBoundingClientRect(),st=RS.getBoundingClientRect().top,gt=RR.getBoundingClientRect().top,ht=-y,run=it.height-vh;
  var p=clamp(-it.top/run),q2=clamp((p-.76)/.24),p1=clamp(1-it.top/vh),p3=clamp((vh-st)/(.7*vh)),p4=clamp((vh-gt)/(.86*vh));
  navTo(gt<vh*.35?3:st<vh*.35?2:it.top<vh*.35?1:0);nav.dataset.theme=gt<40?'dark':st<vh*.1?'light':'';
  if(step<0)setStep(0,true);if(p1>.3&&!(tour&&tour.nav))setStep(Math.floor(Math.min(p,.759)/.19));
  if(flip){q=clamp((t-flip.t0)/flip.d);ang=mix(flip.a,flip.b,-(Math.cos(Math.PI*q)-1)/2);if(q>=1)flip=null}
  /* front text layer follows the pinned section, but can sit above the canvas */
  var on=it.top<vh&&it.bottom>0;RF.style.visibility=on?'visible':'hidden';
  if(on){RF.style.transform='translateY('+(it.top>0?it.top:it.bottom<vh?it.bottom-vh:0)+'px)';var fo=1-clamp(q2*4);fr2.style.opacity=fo;fr2.style.visibility=fo<.02?'hidden':'';num.parentNode.style.opacity=fo;drk.style.opacity=clamp(q2*3.5)*.5}
  if(on&&q2>0&&q2<1&&!calm){stormOn=true;var Rm=.55*Math.hypot(vw,vh),bs=.095*Math.min(vw,vh);pcs.forEach(function(c){var s=clamp((q2-.45*c.ph)/.55);if(s<=0||s>=1){if(c.o){c.o=false;c.e.style.visibility='hidden'}return}
      if(!c.o){c.o=true;c.e.style.visibility='visible'}var r=(.06+Math.pow(s,1.5)*.95)*Rm,sz=bs*c.f;if(c.w!==sz){c.w=sz;c.e.style.width=c.e.style.height=sz*2+'px'}
      c.e.style.transform='translate('+(vw/2+Math.cos(c.a)*r-sz)+'px,'+(vh/2+Math.sin(c.a)*r*.8-sz)+'px) rotate('+c.sp*s+'deg) scale('+(.2+1.7*s)/2+')';c.e.style.opacity=Math.min(1,Math.sin(Math.PI*s)*1.6)*clamp(5*q2)*clamp(6*(1-q2))})}
  else if(stormOn){stormOn=false;pcs.forEach(function(c){c.o=false;c.e.style.visibility='hidden'})}
  if(phone&&p3>0&&!strip){strip=true;var sc=$('cards'),lc=cards[sel()];sc.scrollTo({left:lc.offsetLeft-(sc.clientWidth-lc.offsetWidth)/2,behavior:calm?'auto':'smooth'})}if(p3===0)strip=false;
  var done=p4>=.999;sheet.toggleAttribute('data-wait',!done);
  var hero=y<heroH;vis=[];
  if(done&&!hero){place(vis);if(gl&&!blank){blank=true;gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}cards[Math.max(0,shown)].removeAttribute('data-live');return}blank=false;
  if(shown>=0)cards[shown].toggleAttribute('data-live',p4<.35);
  if(gl){gl.viewport(0,0,cvs.width,cvs.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}
  if(hero&&gl){var b=P.bg,Hc=cvs.height,bot=Math.round((vh-(heroH-y))*pr),a=F[Math.max(0,rev?rev.from:shown<0?1:shown)].cv,r0=0,far=0;gl.enable(gl.SCISSOR_TEST);gl.scissor(0,Math.max(0,bot),cvs.width,Hc);gl.useProgram(b.p);gl.bindBuffer(gl.ARRAY_BUFFER,P.qb);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    var Cy=(cyA-y);if(rev){q=(t-rev.t0)/620;far=1.42*Math.hypot(vw/2,Math.max(cyA,heroH-cyA));r0=far*GLIDE(q)*pr;if(q>=1){flav(rev.i);a=F[rev.i].cv;rev=null;r0=0}}
    gl.uniform3fv(b.A,a);gl.uniform3fv(b.B,rev?F[rev.i].cv:a);gl.uniform2f(b.C,cxA*pr,Cy*pr);gl.uniform1f(b.r,r0);gl.uniform1f(b.f,Math.max(60*pr,r0*.35));gl.uniform1f(b.U,U*pr);gl.uniform1f(b.H,Hc);gl.uniform1f(b.T,calm?0:t/1000%977.77);gl.uniform1f(b.on,entered?clamp((t-born)/1100):0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disable(gl.SCISSOR_TEST)}
  var jT=Math.round(target),fade=1-clamp(1.6*p1);
  if(hero&&entered)for(var j=Math.floor(pos)-5;j<=Math.floor(pos)+5;j++){if(j===jT)continue;var s=arcState(j-pos,j,ht);s.op*=fade;if(s.op>.01)vis.push({s:s,j:j})}
  vis.sort(function(a,b){return a.s.z-b.s.z});
  /* the traveller: hero slot, then the pinned section, then its own card, then the live preview */
  if(entered){var A=arcState(jT-pos,jT,ht),S=A;S.pr=calm?1:clamp((t-printAt)/1000);var e1=IO(p1),ry=ang+(calm?0:720*q2);
    if(p1>0){var B=box(inB);B={x:B.x,y:B.y,h:B.h,rz:7,ry:ry,rx:0,z:0,op:1,sh:1,bx:.3,by:.12,fl:calm?0:.3};
      if(flip){var sp=Math.sin(Math.PI*clamp((t-flip.t0)/flip.d));B.bx+=sp*1.1;B.fl+=sp*.9;B.h*=1+.07*sp}
      B.by+=clamp(sv*.55,-1.1,1.1);B.fl+=q2>0?.8*Math.sin(Math.PI*q2):0;var pS=S.pr;S=lerpS(A,B,e1);S.pr=pS}
    if(p3>0){var lc2=cards[mod(jT,N)],C=box(lc2.querySelector('.pk')),flat=Math.round(ry/360)*360,k=(t-lc2._k)/500,sx=1,sy=1;C={x:C.x,y:C.y,h:C.h,rz:0,ry:flat+lc2._t[0]*14,rx:-lc2._t[1]*14*-1,z:0,op:1,sh:.6,bx:0,by:clamp(sv*.3,-.6,.6),fl:0};
      S=lerpS(S,C,IO(p3));if(k>=0&&k<1){var w=Math.sin(k*Math.PI*3)*(1-k);S.sx=1+.07*w;S.sy=1-.08*w}
      if(p4>0){var G=box(sheet);G={x:G.x,y:G.y,h:G.h,rz:0,ry:flat+360,rx:0,z:0,op:1,sh:.5,bx:0,by:0,fl:0};var e4=IO(p4),arcU=Math.sin(Math.PI*e4);S=lerpS(S,G,e4);S.z=arcU*160;S.rz=arcU*-14;S.fl=arcU*.9;S.bx=arcU*.7}
      S.shine=1-Math.max(p3,p4)*.9}
    if(calm&&step>=2&&stamp2<1e12&&p1===1){S.sa=1;S.ss=1}
    if(!calm){var h1=clamp((t-stampAt)/260),st1=t>stampAt&&y<vh*.6&&!tw?1:0,h2=step>=2&&t>stamp2&&q2===0&&p1===1?1:0;if(h2){var z2=clamp((t-stamp2)/260);S.sa=z2;S.ss=mix(3,1,SOFT(z2))}else if(st1){S.sa=h1*(1-clamp(p1*3));S.ss=mix(3,1,SOFT(h1))}}
    vis.push({s:S,j:jT})}
  if(gl)for(j=0;j<vis.length;j++)drawShadow(vis[j].s);place(vis);
  if(pr>1&&entered&&t-born>4000){slow=dt>26?slow+1:Math.max(0,slow-2);if(slow>60){slow=0;pr=1;cvs.width=vw;cvs.height=vh}}}

/* ---------- start ---------- */
function enter(){if(entered||dead)return;entered=true;born=now;touched=now+1200;
  if(calm){change(1);return}
  pos=-3.2;target=0;tw={a:-3.2,b:0,t0:now,d:1900,dir:1,done:false,ease:SOFT}}
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.setAttribute('data-seen','');io.unobserve(e.target)}})},{threshold:.12});io.observe(RS);io.observe(RR);
if('scrollRestoration' in history)history.scrollRestoration='manual';scrollTo(0,0);
hooks.onCards(cards.map(function(c){return c._v}));
rows();var lg=new Promise(function(r){logo.onload=logo.onerror=r;logo.src='/landing-xd/logo.png'});
Promise.race([Promise.all([document.fonts.load('400 40px Aclonica'),document.fonts.load('700 40px Archivo'),document.fonts.load('400 40px Archivo'),lg]),new Promise(function(r){setTimeout(r,2500)})]).then(function(){
  if(dead)return;
  slots.forEach(function(e,n){back(e.querySelector('canvas'),n%N,1600)});
  try{if(initGL())host.setAttribute('data-gl','');else gl=null}catch(e){gl=null;console.warn(e)}
  on(cvs,'webglcontextlost',function(e){e.preventDefault()});on(cvs,'webglcontextrestored',function(){initGL();blank=false});
  resize();redraw();requestAnimationFrame(function(t){last=now=t;frame(t);enter()})});

  /* ---------- unmount: undo everything this script added to the page ---------- */
  return function dispose(){
    dead=true;slots.forEach(function(e){e.style.visibility='hidden'});hooks.onCards([]);offs.forEach(function(f){f()});offs=[];
    try{io.disconnect()}catch(_){}
    if(gl){try{[P.shadow,P.bg].forEach(function(p){p&&gl.deleteProgram(p.p)});gl.deleteBuffer(P.qb)}catch(_){}}
    ['cards','sw','items','storm','title'].forEach(function(id){var e=$(id);e&&e.replaceChildren()});
    document.querySelectorAll('.xd-tmp').forEach(function(e){e.remove()});
    [$('shop'),$('range')].forEach(function(e){e&&e.removeAttribute('data-seen')});
    nav.removeAttribute('data-theme');
    host.removeAttribute('data-gl');host.style.removeProperty('--flav');host.style.removeProperty('--k');host.style.removeProperty('--z');
    body.classList.remove('xd-dragging','xd-page');root.classList.remove('xd-page');
    if('scrollRestoration' in history)history.scrollRestoration='auto';
  };
}
