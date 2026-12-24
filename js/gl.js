// Small WebGL2 helpers.
export function context(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  return gl;
}
const QUAD = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
export const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`;
export function program(gl, frag, vert = QUAD) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) + src.split('\n').map((l, i) => `${i + 1} ${l}`).slice(0, 80).join('\n'));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i), n = a.name.replace('[0]', ''); u[n] = [gl.getUniformLocation(p, a.name), a.type]; }
  return { p, set(o) {
    gl.useProgram(p); let unit = 0;
    for (const k in o) {
      const q = u[k], v = o[k]; if (!q) continue; const [l, t] = q;
      if (t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, unit++); }
      else if (t === gl.FLOAT) typeof v === 'number' ? gl.uniform1f(l, v) : gl.uniform1fv(l, v); else if (t === gl.INT || t === gl.BOOL) gl.uniform1i(l, v);
      else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (t === gl.FLOAT_MAT3) gl.uniformMatrix3fv(l, false, v);
    }
  } };
}
export function texture(gl, w, h, format = 'RGBA32F', data = null, filter = gl.NEAREST) {
  const t = gl.createTexture(), [f, ty] = { RGBA32F: [gl.RGBA, gl.FLOAT], RG32F: [gl.RG, gl.FLOAT], RGBA16F: [gl.RGBA, gl.HALF_FLOAT], RGBA8: [gl.RGBA, gl.UNSIGNED_BYTE], R32F: [gl.RED, gl.FLOAT] }[format];
  gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl[format], w, h, 0, f, ty, data);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
export function target(gl, w, h, format, n = 1, filter) {
  const f = gl.createFramebuffer(), tex = Array.from({ length: n }, () => texture(gl, w, h, format, null, filter)); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  return { f, tex, t: tex[0], w, h, free() { tex.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(f); } };
}
export function pass(gl, prog, to, uniforms) { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); if (to) gl.viewport(0, 0, to.w, to.h); prog.set(uniforms); gl.drawArrays(gl.TRIANGLES, 0, 3); }
