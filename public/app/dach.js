// Dachflächen der Hamburger Gebäude als eigene 3D-Ebene der Karte (MapLibre-Custom-Layer, WebGL 2).
// Daten: tiles/hh/dach/x_y.bin je Kachel der Zoomstufe 14, Aufbau in tools/hamburg/build.py.
// Die Wände bis zur Traufe zeichnet die Karte selbst aus den Grundrissen (Ebene hh3d).
const Z = 14, E = 8192, N = 2 ** Z * E, ZS = 0.02, UMFANG = 40075016.686, MAX = 48;
const VS = `#version 300 es
in vec3 a_p; uniform mat4 u_m; uniform vec3 u_k; out vec3 v_w;
void main(){ float z = a_p.z * u_k.z; v_w = vec3(a_p.x * u_k.x, -a_p.y * u_k.x, z); gl_Position = u_m * vec4(a_p.xy, z, 1.0); }`;
const FS = `#version 300 es
precision highp float;
in vec3 v_w; uniform vec3 u_sonne; uniform vec3 u_licht; uniform vec3 u_ton; out vec4 o;
vec3 stufe(float h){ vec3 a = vec3(.24,.29,.47), b = vec3(.45,.52,.78), c = vec3(.76,.67,.82), d = vec3(1.,.82,.4);
  return h < 25. ? mix(a, b, h / 25.) : h < 70. ? mix(b, c, (h - 25.) / 45.) : mix(c, d, min(1., (h - 70.) / 70.)); }
void main(){ vec3 n = normalize(cross(dFdx(v_w), dFdy(v_w)));
  float hell = u_licht.x + u_licht.y * max(dot(n, u_sonne), 0.) + .08 * n.z;
  o = vec4(stufe(v_w.z) * hell * u_ton, 1.0); }`;

// abZoom: ab dieser Zoomstufe werden Dächer geladen und gezeichnet; weit: auch die übernächsten Kacheln laden (mehr Daten)
export function dachEbene(basis, abZoom, weit, beiBereit) {
  const kacheln = new Map();
  let map, prog, ok = false, uM, uK, uS, uL, uT, sonne = [0.35, -0.5, 0.79], licht = [0.62, 0.55, 0], ton = [1, 1, 1], zaehler = 0;
  const lade = (gl, k, x, y) => {
    const t = { x, y, teile: [], da: false, zuletzt: 0 };
    kacheln.set(k, t);
    fetch(basis + x + '_' + y + '.bin').then((r) => (r.ok ? r.arrayBuffer() : null)).then((buf) => {
      if (!buf || buf.byteLength < 4 || !kacheln.has(k)) return;
      const dv = new DataView(buf); let o = 4;
      for (let i = 0, n = dv.getUint32(0, true); i < n; i++) {
        const nv = dv.getUint32(o, true), ni = dv.getUint32(o + 4, true); o += 8;
        const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, o, nv * 6), gl.STATIC_DRAW); o += nv * 6;
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 6, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(buf, o, ni * 2), gl.STATIC_DRAW); o += ni * 2 + (ni % 2) * 2;
        t.teile.push({ vao, vb, ib, ni });
      }
      gl.bindVertexArray(null); t.da = true; map.triggerRepaint();
    }).catch(() => {});
    return t;
  };
  const weg = (gl, k) => { const t = kacheln.get(k); if (!t) return; for (const s of t.teile) { gl.deleteVertexArray(s.vao); gl.deleteBuffer(s.vb); gl.deleteBuffer(s.ib); } kacheln.delete(k); };
  return {
    id: 'hhdach', type: 'custom', renderingMode: '3d',
    bereit: () => ok,
    // Richtung zur Sonne: Azimut in Grad von Nord im Uhrzeigersinn, Höhe in Grad über dem Horizont
    sonne(az, alt) {
      const a = az * Math.PI / 180, h = Math.max(alt, 3) * Math.PI / 180, tag = Math.max(0, Math.min(1, (alt + 6) / 12));
      sonne = [Math.sin(a) * Math.cos(h), Math.cos(a) * Math.cos(h), Math.sin(h)]; licht = [0.4 + 0.22 * tag, 0.6 * tag, 0];
      ton = alt > 10 ? [1, 1, 1] : alt > -2 ? [0.95, 0.84, 0.72] : [0.62, 0.7, 0.95];   // wie das Licht der Blöcke: Tag, Dämmerung, Nacht
      if (map) map.triggerRepaint();
    },
    onAdd(m, gl) {
      map = m;
      if (typeof WebGL2RenderingContext === 'undefined' || !(gl instanceof WebGL2RenderingContext)) return;
      const sh = (art, q) => { const s = gl.createShader(art); gl.shaderSource(s, q); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
      const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS); if (!v || !f) return;
      prog = gl.createProgram(); gl.attachShader(prog, v); gl.attachShader(prog, f); gl.bindAttribLocation(prog, 0, 'a_p'); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
      uM = gl.getUniformLocation(prog, 'u_m'); uK = gl.getUniformLocation(prog, 'u_k'); uS = gl.getUniformLocation(prog, 'u_sonne'); uL = gl.getUniformLocation(prog, 'u_licht'); uT = gl.getUniformLocation(prog, 'u_ton');
      ok = true; if (beiBereit) beiBereit();
    },
    onRemove(m, gl) { for (const k of [...kacheln.keys()]) weg(gl, k); },
    render(gl, matrix) {
      if (!ok || map.getZoom() < abZoom) return;
      const c = map.getCenter(), n = 2 ** Z, s = Math.sin(c.lat * Math.PI / 180);
      const cx = (c.lng + 180) / 360 * n, cy = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n, r = weit && map.getZoom() < 16 ? 2 : 1;
      zaehler++;
      const liste = [];
      for (let x = Math.floor(cx) - r; x <= Math.floor(cx) + r; x++) for (let y = Math.floor(cy) - r; y <= Math.floor(cy) + r; y++) {
        const k = x + '_' + y, t = kacheln.get(k) || lade(gl, k, x, y); t.zuletzt = zaehler; if (t.da) liste.push(t);
      }
      if (kacheln.size > MAX) for (const [k, t] of [...kacheln].sort((a, b) => a[1].zuletzt - b[1].zuletzt).slice(0, kacheln.size - MAX)) if (t.zuletzt < zaehler) weg(gl, k);
      if (!liste.length) return;
      const mpe = UMFANG * Math.cos(c.lat * Math.PI / 180) / N, sz = 1 / (UMFANG * Math.cos(c.lat * Math.PI / 180)), m = matrix, M = new Float32Array(16);
      gl.useProgram(prog); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
      gl.uniform3f(uK, mpe, 0, ZS); gl.uniform3f(uS, sonne[0], sonne[1], sonne[2]); gl.uniform3f(uL, licht[0], licht[1], licht[2]); gl.uniform3f(uT, ton[0], ton[1], ton[2]);
      for (const t of liste) {
        const tx = t.x / n, ty = t.y / n;
        for (let i = 0; i < 4; i++) { M[i] = m[i] / N; M[4 + i] = m[4 + i] / N; M[8 + i] = m[8 + i] * sz; M[12 + i] = m[i] * tx + m[4 + i] * ty + m[12 + i]; }
        gl.uniformMatrix4fv(uM, false, M);
        for (const q of t.teile) { gl.bindVertexArray(q.vao); gl.drawElements(gl.TRIANGLES, q.ni, gl.UNSIGNED_SHORT, 0); }
      }
      gl.bindVertexArray(null);
    },
  };
}
