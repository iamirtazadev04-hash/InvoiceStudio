import { F } from '../data/templates';
import { PH, rr } from './papers';

/* ---------- a small WebGL renderer: bent sheets of paper, soft shadows, hero colour.
   One world unit is one CSS pixel at z = 0 because clip w = 1 - z/D. ---------- */
/* view = {vw,vh,pr,D,now,rows} is shared with the engine and read on every draw. */
export function createRenderer(cvs, view, fr, bk) {
  var gl = null,
    P = {},
    tf = [],
    tb = [],
    stampTex,
    nIdx;
  function prog(v, f) {
    function s(t, x) {
      var o = gl.createShader(t);
      gl.shaderSource(o, x);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o));
      return o;
    }
    var p = gl.createProgram();
    gl.attachShader(p, s(gl.VERTEX_SHADER, v));
    gl.attachShader(p, s(gl.FRAGMENT_SHADER, f));
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    var o = { p: p },
      n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) {
      var u = gl.getActiveUniform(p, i).name;
      o[u] = gl.getUniformLocation(p, u);
    }
    return o;
  }
  function tex(src, old, mip) {
    var t = old || gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (mip) {
      gl.generateMipmap(gl.TEXTURE_2D);
      var e = gl.getExtension('EXT_texture_filter_anisotropic');
      e && gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
    return t;
  }
  var ROT =
    'mat3 rot(vec3 r){vec3 c=cos(r),s=sin(r);return mat3(c.z,s.z,0.,-s.z,c.z,0.,0.,0.,1.)*mat3(c.y,0.,-s.y,0.,1.,0.,s.y,0.,c.y)*mat3(1.,0.,0.,0.,c.x,s.x,0.,-s.x,c.x);}';
  function init() {
    gl = cvs.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
    if (!gl) return false;
    P.paper = prog(
      'attribute vec2 a;uniform vec3 pos,r;uniform vec2 V,S,bend;uniform float D,fl,T;varying vec2 uv;varying vec3 n;' +
        ROT +
        'void main(){uv=a+.5;vec2 q=vec2(a.x,a.y*1.415);float ph=q.x*5.+q.y*4.+T*3.2;float z=bend.x*(q.x*q.x*4.-.33)*.16+bend.y*(q.y*q.y*2.-.33)*.17+fl*sin(ph)*.028;' +
        'vec3 m=vec3(-(bend.x*q.x*1.28+fl*cos(ph)*.14),-(bend.y*q.y*.68+fl*cos(ph)*.112),1.);mat3 R=rot(r);n=R*normalize(m);vec3 p=R*vec3(q*S,z*S.y)+pos;gl_Position=vec4(p.x*2./V.x,p.y*2./V.y,-p.z/6000.,1.-p.z/D);}',
      'precision highp float;varying vec2 uv;varying vec3 n;uniform sampler2D A,B,ST;uniform float op,pr,hy,sc,sa,sh,ew,sy;uniform vec3 pc,ac;' +
        'void main(){vec2 u=uv;bool f=gl_FrontFacing;vec2 e=(abs(uv-.5)-(.5-vec2(.016,.0113)))/vec2(.016,.0113);float dd=length(max(e,0.));float w=ew;float al=1.-smoothstep(1.-w,1.,dd);if(al<.01)discard;' +
        'vec3 c;if(f){c=texture2D(A,vec2(u.x,1.-u.y)).rgb;float y=1.-u.y;' +
        /* the page prints itself: rows below the header appear behind a bright line */
        'if(pr<1.){float e2=hy+(1.-hy)*pr;float k=smoothstep(e2-.004,e2,y);c=mix(c,pc,k*step(hy,y));c+=ac*0.+vec3(.0);c=mix(c,ac,(1.-smoothstep(0.,.006,abs(y-e2)))*.85*step(hy,y));}' +
        'if(sa>.01){vec2 s=(u-vec2(.3,sy))*vec2(1.,1.415);float g=.22;s=vec2(cos(g)*s.x+sin(g)*s.y,-sin(g)*s.x+cos(g)*s.y)/sc;s=s/vec2(.38,.19)+.5;if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.)c=mix(c,ac,texture2D(ST,vec2(s.x,1.-s.y)).a*sa);}' +
        '}else c=texture2D(B,vec2(1.-u.x,1.-u.y)).rgb;' +
        'vec3 N=normalize(f?n:-n),L=vec3(-.35,.45,.82);float df=clamp(dot(N,L)/.82,0.,1.35);c*=mix(1.,df,.3);float sp=pow(max(dot(N,normalize(vec3(-.18,.23,.96))),0.),90.);c+=vec3(1.,.97,.9)*sp*.13*sh;' +
        'float o=al*op;gl_FragColor=vec4(c*o,o);}',
    );
    P.shadow = prog(
      'attribute vec2 a;uniform vec3 pos;uniform vec2 V,S;uniform float D,rz;varying vec2 q;void main(){q=a*2.;vec2 p=a*S;p=vec2(cos(rz)*p.x-sin(rz)*p.y,sin(rz)*p.x+cos(rz)*p.y)+pos.xy;gl_Position=vec4(p*2./V,0.,1.-pos.z/D);}',
      'precision mediump float;varying vec2 q;uniform float op;void main(){vec2 k=smoothstep(1.,.42,abs(q));float a=k.x*k.y*op;gl_FragColor=vec4(vec3(.17,.09,.03)*a,a);}',
    );
    P.bg = prog(
      'attribute vec2 a;void main(){gl_Position=vec4(a*2.,0.,1.);}',
      'precision highp float;uniform vec3 A,B;uniform vec2 C;uniform float r,f,U,H,T,on;void main(){vec2 p=vec2(gl_FragCoord.x,H-gl_FragCoord.y)-C;float l=length(p);vec3 c=r>0.?mix(B,A,smoothstep(r-f,r,l)):A;' +
        'float k=l/U-T*9.;float w=abs(fract(k/88.)*2.-1.);float m=1.-smoothstep(260.,1150.,l/U);c=mix(c,vec3(1.),(.02+.15*w)*m*on);c=mix(c,vec3(1.),.34*exp(-l*l/(U*U*62000.)));gl_FragColor=vec4(c,1.);}',
    );
    var X = 20,
      Y = 28,
      v = [],
      ix = [];
    for (var j = 0; j <= Y; j++) for (var i = 0; i <= X; i++) v.push(i / X - 0.5, j / Y - 0.5);
    for (j = 0; j < Y; j++)
      for (i = 0; i < X; i++) {
        var a = j * (X + 1) + i;
        ix.push(a, a + 1, a + X + 1, a + 1, a + X + 2, a + X + 1);
      }
    nIdx = ix.length;
    P.vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, P.vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    P.ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, P.ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    P.qb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, P.qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LEQUAL);
    var s = document.createElement('canvas');
    s.width = 380;
    s.height = 190;
    var c = s.getContext('2d');
    c.lineWidth = 15;
    rr(c, 14, 14, 352, 162, 26);
    c.stroke();
    c.font = '700 118px Archivo, Arial, sans-serif';
    c.textAlign = 'center';
    c.fillText('PAID', 190, 137);
    stampTex = tex(s, null, true);
    tf = fr.map(function (c) {
      return tex(c, null, true);
    });
    tb = bk.map(function (c) {
      return tex(c, null, true);
    });
    return true;
  }
  var hex = function (h) {
    return [1, 3, 5].map(function (i) {
      return parseInt(h.substr(i, 2), 16) / 255;
    });
  };
  F.forEach(function (f) {
    f.pcv = hex(f.pb);
    f.acv = hex(f.ac);
    f.cv = hex(f.c);
  });
  function drawShadow(s) {
    var o = 0.5 * s.op * s.sh;
    if (o < 0.01) return;
    var p = P.shadow,
      w = s.h / 1.415;
    gl.useProgram(p.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, P.qb);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(p.V, view.vw, view.vh);
    gl.uniform1f(p.D, view.D);
    gl.uniform3f(p.pos, s.x - view.vw / 2, view.vh / 2 - s.y - 0.07 * s.h, s.z - 0.2 * s.h);
    gl.uniform2f(p.S, w * 1.5 * Math.max(0.25, Math.abs(Math.cos((s.ry * Math.PI) / 180))), s.h * 1.3);
    gl.uniform1f(p.rz, (-s.rz * Math.PI) / 180);
    gl.uniform1f(p.op, o);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function drawPaper(s, i) {
    if (s.op < 0.01) return;
    var p = P.paper,
      R = Math.PI / 180,
      f = F[i];
    gl.useProgram(p.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, P.vb);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(p.V, view.vw, view.vh);
    gl.uniform1f(p.D, view.D);
    gl.uniform1f(p.T, (view.now / 1000) % 1000);
    gl.uniform3f(p.pos, s.x - view.vw / 2, view.vh / 2 - s.y, s.z);
    gl.uniform3f(p.r, s.rx * R, s.ry * R, -s.rz * R);
    var w = s.h / 1.415;
    gl.uniform2f(p.S, w * (s.sx || 1), w * (s.sy || 1));
    gl.uniform2f(p.bend, s.bx, s.by);
    gl.uniform1f(p.fl, s.fl);
    gl.uniform1f(p.ew, Math.min(1, 1 / (0.016 * w * view.pr)));
    gl.uniform1f(p.op, s.op);
    gl.uniform1f(p.sh, s.shine == null ? 1 : s.shine);
    gl.uniform1f(p.pr, s.pr == null ? 1 : s.pr);
    gl.uniform1f(p.hy, (f.hh + 36) / PH);
    gl.uniform1f(p.sc, s.ss || 1);
    var rn = view.rows;
    gl.uniform1f(p.sy, Math.max(0.09, 1 - (f.hh + 173 + (rn > 4 ? 31 : 37) * rn + 42) / PH));
    /* just under the total */ gl.uniform1f(p.sa, s.sa || 0);
    gl.uniform3fv(p.pc, f.pcv);
    gl.uniform3fv(p.ac, f.acv);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, stampTex);
    gl.uniform1i(p.ST, 2);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, tb[i]);
    gl.uniform1i(p.B, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tf[i]);
    gl.uniform1i(p.A, 0);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.DEPTH_TEST);
  }
  if (!init()) return null;
  return {
    gl: gl,
    P: P,
    init: init,
    drawShadow: drawShadow,
    drawPaper: drawPaper,
    updateFront: function (i) {
      tex(fr[i], tf[i], true);
    },
  };
}
