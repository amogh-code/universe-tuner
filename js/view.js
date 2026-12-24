// Draws whatever is in the window: the cosmos, one cloud, or one star.
import { HEAD, program, target, pass } from './gl.js';

const NOISE = `float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
vec2 cr(vec3 p){vec3 i=floor(p),f=fract(p);vec2 d=vec2(9);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),q=i+g;vec3 o=vec3(h3(q),h3(q+17.3),h3(q+41.7));vec3 r=g+o-f;float l=dot(r,r);if(l<d.x){d.y=d.x;d.x=l;}else if(l<d.y)d.y=l;}return sqrt(d);}
`;
export class View {
  constructor(gl, sim) {
    this.gl = gl; this.sim = sim; const W = sim.W;
    this.dust = program(gl, `${HEAD}in vec4 c;flat in float big;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;float a=big>0.?exp(-r*7.)+.9*exp(-r*70.):exp(-r*3.)*(1.-r);o=vec4(c.rgb*a,1);}`, `${HEAD}
uniform sampler2D pos,vel;uniform mat3 rot;uniform vec3 eye,cold,warm,starA,starB,starC;uniform vec2 aspect;uniform float zoom,dt,size,lit,bright,now,fate,spread,box,fine,tear;uniform bool cloud;out vec4 c;flat out float big;
float hash(int n){uint x=uint(n)*747796405u+2891336453u;x=((x>>((x>>28)+4u))^x)*277803737u;return float((x>>22)^x)/4294967295.;}
void main(){int id=gl_VertexID;ivec2 t=ivec2(id%${W},id/${W});vec4 P=texelFetch(pos,t,0),V=texelFetch(vel,t,0);vec3 x=P.xyz+V.xyz*dt;x=fract(x-eye+.5)-.5;if(cloud)x=P.xyz+V.xyz*dt-eye;x*=1.+tear;
float r=length(x),h=hash(id),h2=fract(h*613.7),fade=cloud?1.-smoothstep(.34,.49,max(abs(x.x),max(abs(x.y),abs(x.z)))):1.-smoothstep(.36*(1.+tear),.5*(1.+tear),r);vec3 q=rot*x;float z=2.2-q.z*zoom*.6;big=0.;
gl_Position=vec4(q.xy*zoom/aspect*2.1,0,max(z,.02));float w=max(gl_Position.w,.2);if(z<.05){gl_Position=vec4(9,9,9,1);return;}
float d=max(V.w,0.),ld=log2(1.+d),px=max(size*fine*pow(d+.05,-.36)/w,1.3),thin=1.7/(px*px);
if(!cloud){float g=smoothstep(1.,6.5,ld);float a=(.55+5.*g*g+1.2*g)*fade*bright*size*size/w/w*thin;vec3 col=mix(cold*.55,cold,g);
float on=lit*smoothstep(3.3,6.,ld)*step(h,.05+.5*lit);vec3 star=h2<.7?starA:h2<.93?starB:starC;
c=vec4(col*a+star*on*(.5+1.7*h2*h2)*fade/w,1);gl_PointSize=on>.5?max(1.5,size*2./w):px;if(on>.5&&h>.02&&h<.0235){big=1.;gl_PointSize=size*(5.+9.*h2)/w;c.rgb=star*.55*fade;}}
else{bool s=P.w>0.;if(s){float age=now-P.w,up=smoothstep(0.,.12,age),m=h2;float k=fate>.5?1.:0.;big=1.;vec3 star=m<.72?starA:m<.95?starB:starC;float pw=m<.72?.35+m*.5:m<.95?1.1:2.1;
gl_PointSize=size*(k>0.?(4.+9.*pw)*(1.+2.*exp(-age*9.))*up+1.:2.5)/w;c=vec4(k>0.?star*pw*up*(1.+3.*exp(-age*9.)):cold*.10,1);}
else{float g=smoothstep(0.,7.,ld);c=vec4(mix(cold*.6,warm,g*g)*(.5+.5*g)*fade*bright*(1.-spread)*size*size/w/w*thin,1);gl_PointSize=px;}}}`);
    this.star = program(gl, `${HEAD}${NOISE}uniform vec2 res,at;uniform float R,t,grain,boil,power,churn,hole,cool;uniform vec3 col,hot;out vec4 o;
void main(){vec2 p=(gl_FragCoord.xy-at)/R;float r=length(p);vec3 c=vec3(0);
if(hole>.5){float a=atan(p.y,p.x);float ring=exp(-pow((r-1.32)*9.,2.))*1.6+exp(-pow((r-1.75)*3.2,2.))*.5*(.6+.8*fb(vec3(p*3.,t*.3)))*(1.+.7*p.x/r);c=step(1.,r)*col*ring;o=vec4(c,1);return;}
if(r<1.){float z=sqrt(1.-r*r);vec3 n=vec3(p,z);float a=t*.05;vec3 s=vec3(n.x*cos(a)+n.z*sin(a),n.y,n.z*cos(a)-n.x*sin(a));
vec3 wob=vec3(fb(s*3.+t*.03),fb(s*3.+9.-t*.03),fb(s*3.+21.))-.5;vec2 k=cr(s*grain+wob*2.2+vec3(0,0,t*.12));float cell=smoothstep(-.02,.5,k.y-k.x);cell=mix(cell,fb(s*grain*.8+t*.05)*1.5,.4);float patches=fb(s*2.4+wob+t*.01);
float gran=mix(1.,mix(.52,1.18,cell),.35+.65*boil);float spot=smoothstep(.31,.25,patches)*boil;float limb=.12+.88*pow(z,.85);float edge=smoothstep(1.,1.-2./R,r);
vec3 body=mix(col*vec3(1.,.82,.62),col,pow(z,.6));c=body*gran*(1.-.72*spot)*(.55+.8*patches)*limb*power*edge;c+=cool*col*.02*z;}
if(r>.995){float d=r-1.,ang=atan(p.y,p.x);float st=.75+.5*ns(vec3(cos(ang)*4.,sin(ang)*4.,t*.08))*exp(-d*.7);c+=col*power*(.16*exp(-d*9.)+.035*exp(-d*1.7)*st)*churn;}
o=vec4(c,1);}`);
    this.down = program(gl, `${HEAD}uniform sampler2D src;uniform vec2 px;uniform float cut;out vec4 o;void main(){vec2 u=gl_FragCoord.xy*px;vec3 c=vec3(0);for(int x=-1;x<=1;x+=2)for(int y=-1;y<=1;y+=2)c+=min(texture(src,u+vec2(x,y)*px*.25).rgb,vec3(12));c*=.25;o=vec4(max(c-cut,0.),1);}`);
    this.blur = program(gl, `${HEAD}uniform sampler2D src;uniform vec2 px,d;out vec4 o;void main(){vec2 u=gl_FragCoord.xy*px;vec3 c=texture(src,u).rgb*.2;float w[4]=float[4](.18,.12,.07,.03);for(int i=1;i<5;i++){vec2 e=d*px*(float(i)*1.6);c+=(texture(src,u+e).rgb+texture(src,u-e).rgb)*w[i-1];}o=vec4(c,1);}`);
    this.show = program(gl, `${HEAD}uniform sampler2D src,soft;uniform vec2 px;uniform vec3 fog;uniform float bloom,mixin,expo;out vec4 o;
void main(){vec2 u=gl_FragCoord.xy*px;vec3 c=texture(src,u).rgb+texture(soft,u).rgb*bloom;c=c*expo*mixin+fog;c=c/(1.+max(max(c.r,c.g),c.b)*.62)*1.25;c=pow(clamp(c,0.,1.),vec3(1./2.2));
float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);o=vec4(c+(n-.5)/255.,1);}`);
    this.vao = gl.createVertexArray();
  }
  size(w, h) { if (this.w === w && this.h === h) return; for (const k of ['hdr', 'b1', 'b2']) this[k]?.free(); const gl = this.gl; this.w = w; this.h = h; this.hdr = target(gl, w, h, 'RGBA16F', 1, gl.LINEAR); const a = Math.max(1, w >> 2), b = Math.max(1, h >> 2); this.b1 = target(gl, a, b, 'RGBA16F', 1, gl.LINEAR); this.b2 = target(gl, a, b, 'RGBA16F', 1, gl.LINEAR); }
  draw(o) {
    const gl = this.gl, { w, h } = this, sim = this.sim; gl.bindVertexArray(this.vao); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.hdr.f); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    if (o.kind === 'star') pass(gl, this.star, this.hdr, { res: [w, h], ...o });
    else if (sim.s || sim.gas) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const fit = Math.min(w, h * (o.kind === 'cosmos' ? 1.5 : 1.16)), m = o.kind === 'cosmos' ? Math.max(fit, w * 0.72) : fit, a = Math.cos(o.yaw), b = Math.sin(o.yaw), c = Math.cos(o.pitch), d = Math.sin(o.pitch);
      this.dust.set({ pos: sim.p[0].tex[0], vel: sim.p[0].tex[1], rot: [a, b * d, b * c, 0, c, -d, -b, a * d, a * c], aspect: [w / m, h / m], cloud: o.kind === 'cloud', ...o, fine: o.fine * m / fit }); gl.drawArrays(gl.POINTS, 0, sim.N); gl.disable(gl.BLEND);
    }
    pass(gl, this.down, this.b1, { src: this.hdr.t, px: [1 / this.b1.w, 1 / this.b1.h], cut: o.cut ?? 0.25 });
    for (const [x, y] of [[1, 0], [0, 1], [2.3, 0], [0, 2.3]]) { pass(gl, this.blur, this.b2, { src: this.b1.t, px: [1 / this.b1.w, 1 / this.b1.h], d: [x, y] });[this.b1, this.b2] = [this.b2, this.b1]; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); this.show.set({ src: this.hdr.t, soft: this.b1.t, px: [1 / w, 1 / h], fog: o.fog ?? [0, 0, 0], bloom: o.bloom ?? 0.7, mixin: o.mixin ?? 1, expo: o.expo ?? 1 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
