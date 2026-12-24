// A real gravity simulation on the graphics chip. Every particle pulls on every other one:
// drop the mass on a grid, solve gravity with Fourier transforms, push, move, repeat.
// The same code runs two worlds: the whole cosmos, and one cloud of gas (which also has pressure and friction).
import { HEAD, program, texture, target, pass } from './gl.js';

export class Gravity {
  constructor(gl, M) {
    this.gl = gl; this.M = M; const TX = M === 128 ? 16 : 8; this.W = M * TX; this.H = M * M * M / this.W; this.N = M ** 3;
    const { W, H } = this, G = `${HEAD}
const int M=${M},TX=${TX},W=${W};
ivec2 at(ivec3 p){return ivec2(p.x+(p.z%TX)*M,p.y+(p.z/TX)*M);}
ivec3 cell(ivec2 f){return ivec3(f.x%M,f.y%M,(f.y/M)*TX+f.x/M);}
`;
    const near = `vec4 around(sampler2D t,vec3 x){vec3 g=x*float(M)-.5,b=floor(g),f=g-b;ivec3 i=ivec3(b);vec4 s=vec4(0);
for(int n=0;n<8;n++){ivec3 o=ivec3(n&1,(n>>1)&1,n>>2);vec3 w=mix(1.-f,f,vec3(o));s+=w.x*w.y*w.z*texelFetch(t,at((i+o+M)%M),0);}return s;}
`;
    this.fft = program(gl, `${G}uniform sampler2D src;uniform int axis,ns;uniform float dir,scale;out vec4 o;
void main(){ivec3 c=cell(ivec2(gl_FragCoord.xy));int i=c[axis],k=i%ns,j=(i/(2*ns))*ns+k;c[axis]=j;vec4 a=texelFetch(src,at(c),0);c[axis]=j+M/2;vec4 b=texelFetch(src,at(c),0);
float t=dir*3.14159265359*float(k)/float(ns);vec2 w=vec2(cos(t),sin(t));b=vec4(b.x*w.x-b.y*w.y,b.x*w.y+b.y*w.x,b.z*w.x-b.w*w.y,b.z*w.y+b.w*w.x);o=((i/ns)%2==0?a+b:a-b)*scale;}`);
    // Density in, gravity out. Two real fields ride in each complex one.
    this.solve = program(gl, `${G}uniform sampler2D src,amp;uniform bool seed;uniform float soft;out vec4 o;
void main(){ivec3 c=cell(ivec2(gl_FragCoord.xy));ivec3 n=ivec3(c.x>M/2?c.x-M:c.x,c.y>M/2?c.y-M:c.y,c.z>M/2?c.z-M:c.z);
if(n==ivec3(0)){o=vec4(0);return;}vec3 k=vec3(n);float l=length(k);vec2 d=texelFetch(src,ivec2(gl_FragCoord.xy),0).xy;
if(seed)d*=texelFetch(amp,ivec2(int(min(l*4.,1023.)),0),0).x;else d*=exp(-l*l*soft);
vec2 g=d/(l*l*6.28318530718);if(c.x==M/2)k.x=0.;if(c.y==M/2)k.y=0.;if(c.z==M/2)k.z=0.;
o=vec4(-k.y*g.x-k.x*g.y,-k.y*g.y+k.x*g.x,-k.z*g.y-d.y,k.z*g.x+d.x);}`);
    // Gas also pushes back: add the slope of its pressure.
    this.push = program(gl, `${G}uniform sampler2D pull,mass;uniform float cs2,stiff,grav;out vec4 o;
float r(ivec3 c){return texelFetch(mass,at((c+M)%M),0).w;}
void main(){ivec3 c=cell(ivec2(gl_FragCoord.xy));vec4 f=texelFetch(pull,ivec2(gl_FragCoord.xy),0);float d=r(c)+.4;
vec3 s=vec3(r(c+ivec3(1,0,0))-r(c-ivec3(1,0,0)),r(c+ivec3(0,1,0))-r(c-ivec3(0,1,0)),r(c+ivec3(0,0,1))-r(c-ivec3(0,0,1)))*float(M)*.5;
o=vec4(f.xyz*grav-s*(cs2/d+stiff),f.w);}`);
    this.drop = program(gl, `${HEAD}in vec4 v;out vec4 o;void main(){o=v;}`, `${G}uniform sampler2D pos,vel;out vec4 v;
void main(){ivec2 t=ivec2(gl_VertexID%W,gl_VertexID/W);vec3 x=texelFetch(pos,t,0).xyz;vec3 g=x*float(M)-.5,b=floor(g),f=g-b;int n=gl_InstanceID;ivec3 q=ivec3(n&1,(n>>1)&1,n>>2);
vec3 w=mix(1.-f,f,vec3(q));float m=w.x*w.y*w.z;v=vec4(texelFetch(vel,t,0).xyz*m,m);vec2 p=(vec2(at((ivec3(b)+q+M)%M))+.5)/vec2(${W}.,${H}.);gl_Position=vec4(p*2.-1.,0,1);gl_PointSize=1.;}`);
    this.over = program(gl, `${G}uniform sampler2D src;out vec4 o;void main(){o=vec4(texelFetch(src,ivec2(gl_FragCoord.xy),0).w-1.,0,0,0);}`);
    this.move = program(gl, `${G}${near}uniform sampler2D pos,vel,pull,mass;uniform float s,ds,stick,light,now,chance,box;uniform bool gas;layout(location=0) out vec4 P;layout(location=1) out vec4 V;
float hash(int n){uint x=uint(n)*747796405u+2891336453u;x=((x>>((x>>28)+4u))^x)*277803737u;return float((x>>22)^x)/4294967295.;}
void main(){ivec2 t=ivec2(gl_FragCoord.xy);P=texelFetch(pos,t,0);V=texelFetch(vel,t,0);vec4 F=around(pull,P.xyz),m=around(mass,P.xyz);
if(gas){vec3 a=F.xyz;bool lit=P.w>0.;if(lit)a=F.xyz*.9;else{vec3 mean=m.xyz/max(m.w,1e-3);V.xyz=mix(V.xyz,mean,stick);}
V.xyz+=a*ds;V.xyz*=1.-.02*ds;float h=hash(t.y*W+t.x);if(!lit&&m.w>light*(.6+h*7.)&&fract(h*977.)<chance)P.w=now;V.w=mix(V.w,m.w,.3);}
else{float k=1.5*ds/s;V.xyz=(V.xyz*(1.-k*.5)+k*F.xyz/s)/(1.+k*.5);V.w=mix(V.w,F.w+1.,.35);}
P.xyz=fract(P.xyz+V.xyz*ds+1.);}`);
    this.start = program(gl, `${G}uniform sampler2D psi;uniform float s;layout(location=0) out vec4 P;layout(location=1) out vec4 V;
void main(){ivec3 c=cell(ivec2(gl_FragCoord.xy));vec3 q=(vec3(c)+.5)/float(M),u=texelFetch(psi,ivec2(gl_FragCoord.xy),0).xyz;P=vec4(fract(q+u*s+1.),0);V=vec4(u,1);}`);
    // A cloud: a ball of gas, stirred.
    this.puff = program(gl, `${G}uniform sampler2D psi;uniform float size,stir;layout(location=0) out vec4 P;layout(location=1) out vec4 V;
void main(){ivec3 c=cell(ivec2(gl_FragCoord.xy));vec3 q=(vec3(c)+.5)/float(M)*2.-1.;float r=max(max(abs(q.x),abs(q.y)),abs(q.z)),l=length(q);vec3 x=l>0.?q*(r/l):q;x*=pow(r,.05);x+=(fract(sin(vec3(dot(q,vec3(127.1,311.7,74.7)),dot(q,vec3(269.5,183.3,246.1)),dot(q,vec3(113.5,271.9,124.6))))*43758.5453)-.5)*2./float(M);
vec4 f=texelFetch(psi,ivec2(gl_FragCoord.xy),0);x*=vec3(1.18,.86,1.);P=vec4(.5+x*size+f.yzx*.03,0);V=vec4(f.xyz*stir+vec3(-x.z,0,x.x)*.12,1);}`);
    this.A = target(gl, W, H, 'RGBA32F'); this.B = target(gl, W, H, 'RGBA32F'); this.F = target(gl, W, H, 'RGBA32F'); this.D = target(gl, W, H, 'RGBA16F');
    this.p = [target(gl, W, H, 'RGBA32F', 2), target(gl, W, H, 'RGBA32F', 2)]; this.vao = gl.createVertexArray(); this.amp = texture(gl, 1024, 1, 'R32F', new Float32Array(1024)); this.queue = []; this.s = 0;
  }
  transform(dir, scale) { const gl = this.gl; for (let axis = 0; axis < 3; axis++) for (let ns = 1; ns < this.M; ns *= 2) { pass(gl, this.fft, this.B, { src: this.A.t, axis, ns, dir, scale });[this.A, this.B] = [this.B, this.A]; } }
  noise(seed) {
    let a = seed >>> 0; const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const d = new Float32Array(this.N * 4); for (let i = 0; i < this.N; i += 2) { const q = Math.sqrt(-2 * Math.log(1 - r())), t = 2 * Math.PI * r(); d[i * 4] = q * Math.cos(t); d[i * 4 + 4] = q * Math.sin(t); }
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.A.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.W, this.H, gl.RGBA, gl.FLOAT, d);
  }
  seed(n, amp) {                                            // amp(l): strength of waves that fit l times across the box
    const gl = this.gl, d = new Float32Array(1024); for (let i = 4; i < 1024; i++) d[i] = amp(i / 4) * Math.sqrt(this.N);
    this.ready(); this.noise(n); gl.bindTexture(gl.TEXTURE_2D, this.amp); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, 1, gl.RED, gl.FLOAT, d);
    this.transform(-1, 0.5); pass(gl, this.solve, this.B, { src: this.A.t, amp: this.amp, seed: 1, soft: 0 });[this.A, this.B] = [this.B, this.A]; this.transform(1, 1);
  }
  cosmos(n, amp, s) { this.queue = []; this.seed(n, amp); pass(this.gl, this.start, this.p[0], { psi: this.A.t, s }); this.s = s; this.last = 0; this.gas = false; this.age = 0; }
  cloud(n, o) { this.queue = []; this.seed(n, l => (l < 22 ? 1.8 / l : 0)); pass(this.gl, this.puff, this.p[0], { psi: this.A.t, size: 0.25, stir: o.stir }); this.gas = true; this.age = 0; this.last = 0; this.o = o; this.s = 0; }
  ready() { const gl = this.gl; gl.disable(gl.BLEND); gl.bindVertexArray(this.vao); }
  // One step, cut into slices so no single frame has to pay for all of it.
  step(ds) {
    const gl = this.gl, q = this.queue, me = this, o = this.o; me.last = ds;
    q.push(() => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, me.D.f); gl.viewport(0, 0, me.W, me.H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      me.drop.set({ pos: me.p[0].tex[0], vel: me.p[0].tex[1] }); gl.drawArraysInstanced(gl.POINTS, 0, me.N, 8); gl.disable(gl.BLEND); pass(gl, me.over, me.A, { src: me.D.t });
    });
    const line = (dir, scale) => { for (let axis = 0; axis < 3; axis++) q.push(() => { for (let ns = 1; ns < me.M; ns *= 2) { pass(gl, me.fft, me.B, { src: me.A.t, axis, ns, dir, scale });[me.A, me.B] = [me.B, me.A]; } }); };
    line(-1, 0.5); q.push(() => { pass(gl, me.solve, me.B, { src: me.A.t, seed: 0, soft: 1.1 / me.M ** 2 * 4, amp: me.amp });[me.A, me.B] = [me.B, me.A]; }); line(1, 1);
    q.push(() => {
      if (me.gas) pass(gl, me.push, me.F, { pull: me.A.t, mass: me.D.t, cs2: o.cs2, stiff: o.stiff, grav: o.grav }); else[me.F, me.A] = [me.A, me.F];
      pass(gl, me.move, me.p[1], { pos: me.p[0].tex[0], vel: me.p[0].tex[1], pull: me.F.t, mass: me.D.t, s: me.s, ds, gas: me.gas, stick: o ? o.stick : 0, light: o ? o.light : 1e9, chance: o ? o.chance : 0, now: me.age + ds });
      me.p.reverse(); me.s += ds; me.age += ds; me.stepped = performance.now();
    });
  }
  get busy() { return this.queue.length > 0; }
  work(n) { if (!this.queue.length) return; this.ready(); while (n-- > 0 && this.queue.length) this.queue.shift()(); }
  finish() { this.work(1e9); }
  free() { for (const t of [this.A, this.B, this.F, this.D, ...this.p]) t.free(); this.gl.deleteTexture(this.amp); this.queue = []; }
}
