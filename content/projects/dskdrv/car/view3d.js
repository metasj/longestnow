// The car in the round: a thinned model of a real Civic (mesh.js, 5spokehubcap, CC BY 4.0), wearing the flat panels as its skin.
// No libraries. Hovering draws the scene a second time, in code-colours, to learn which panel and where lies under the pointer.
(function (g) {
  'use strict';
  const D = g.DSK || require('./layout.js');
  const IDS = ['L', 'R', 'hood', 'roof', 'trunktop', 'trunkback', 'fbumper', 'rbumper', 'rearwindow', 'hubcaps', 'tyre', 'mirror', 'metal', 'trim', 'red', 'clear', 'headlamp', 'dash', 'cuecat', 'windscreen'];   // see-through ones last

  const FLAT = { metal: [196, 200, 206, 255], mirror: [58, 60, 68, 255], trim: [26, 26, 30, 255], red: [180, 21, 28, 255], clear: [207, 214, 212, 255] };
  const SKINS = ['L', 'R', 'hood', 'roof', 'trunktop', 'trunkback', 'fbumper', 'rbumper', 'rearwindow'];

  // car millimetres to the drawing's space: centred, a third the size, +z to the car's left
  const to3 = (X, Y, Z) => [(X - 2180) * D.S, (Z - 650) * D.S, Y * D.S];
  // ---- the body: a real Civic, thinned (mesh.js), wearing the flat panels by projection ----
  const MESH = g.DSK_MESH || (typeof require === 'function' ? require('./mesh.js') : null);
  const bytes = s => typeof atob === 'function' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : new Uint8Array(Buffer.from(s, 'base64'));
  const L = D.lerp;
  // the height of the shoulder along the model, and where the panels draw it: [X, Z]
  const SHOULDER = [[0, 600], [150, 696], [300, 741], [600, 804], [900, 851], [1270, 930], [3000, 950], [3900, 1008], [4400, 990]];
  const DRAWN = [[0, 700], [300, 862], [555, 906], [1270, 926], [3000, 926], [3700, 1075], [4400, 1050]];
  const lift = (X, Z) => {                       // a height on the model, as a height on the flat panels
    const m = L(SHOULDER, X), d = L(DRAWN, X);
    return Z <= 300 ? Z : Z <= m ? 300 + (Z - 300) * (d - 300) / (m - 300) : d + (Z - m) * (1436 - d) / Math.max(60, 1355 - m);
  };
  const ALONG = { hood: [[80, 40], [1270, 1205]], windscreen: [[1050, 1205], [2500, 1920]], rearwindow: [[3200, 3215], [3900, 3720]] };
  // how far round a bumper a point is, from the middle of the car's end
  function round_(plan, X, y) {
    let best = 1e18, at = 0, s = 0;
    for (let i = 1; i < plan.length; i++) {
      const [ax, ay] = plan[i - 1], [bx, by] = plan[i], len = Math.hypot(bx - ax, by - ay);
      const t = Math.max(0, Math.min(i === plan.length - 1 ? 4 : 1, ((X - ax) * (bx - ax) + (y - ay) * (by - ay)) / (len * len)));
      const d = Math.hypot(X - ax - (bx - ax) * t, y - ay - (by - ay) * t);
      if (d < best) { best = d; at = s + t * len; }
      s += len;
    }
    return at;
  }
  const lampArtBox = {};

  function build() {
    const tris = {}; IDS.forEach(i => tris[i] = []);
    const clamp = t => Math.max(0, Math.min(1, t));
    const uv = (id, [X, Y, Z]) => {
      const V = D.VIEWS[id];
      if (!V) return [0, 0];
      if (id === 'fbumper' || id === 'rbumper') {
        const front = id === 'fbumper', s = round_(D.bumpers[id[0]], X, Math.abs(Y)) * Math.sign(Y);
        const u = front ? 1070 + s : 925 - s;
        const v = front ? L([[190, 690], [350, 520], [575, 295], [620, 235], [860, 0]], Z) : L([[248, 370], [334, 370], [424, 285], [600, 125], [668, 0]], Z);
        return [u * D.S / V.w, v * D.S / V.h];
      }
      const q = V.to(ALONG[id] ? L(ALONG[id], X) : X, Y, lift(X, Z));
      return [q[0] / V.w, q[1] / V.h];
    };
    const tri = (id, pts, uvs, shades) => pts.forEach((p, i) => tris[id].push(...to3(...p), ...uvs[i].map(clamp), shades[i]));
    const shadeOf = n => .62 + .38 * Math.abs(n[1] * .2 + n[2] * .85 + n[0] * .48) / (Math.hypot(...n) || 1);
    const cross = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };

    // every triangle of the model, sorted to the panel that lies on it
    const lamps = [];
    Object.entries(MESH).forEach(([kind, m]) => {
      if (kind === 'tyre') return;
      const v = new Int16Array(bytes(m.v).buffer), f = new Uint16Array(bytes(m.f).buffer);
      const P = i => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]], sum = new Float64Array(v.length);
      // (X, Y, Z) is left-handed, so a face's normal in it is the cross product turned about; the winding holds in the drawing's space
      const faces = [];
      for (let i = 0; i < f.length; i += 3) faces.push([f[i], f[i + 1], f[i + 2]]);
      const norms = faces.map(t => cross(...t.map(P)).map(x => -x));
      faces.forEach((t, k) => t.forEach(i => norms[k].forEach((x, j) => sum[i * 3 + j] += x)));
      faces.forEach((t, k) => {
        const pts = t.map(P), n = norms[k], len = Math.hypot(...n) || 1;
        const shades = t.map(i => { const s = [sum[i * 3], sum[i * 3 + 1], sum[i * 3 + 2]], dot = (s[0] * n[0] + s[1] * n[1] + s[2] * n[2]) / (len * (Math.hypot(...s) || 1)); return shadeOf(dot > .7 ? s : n); });
        const [X, Y, Z] = [0, 1, 2].map(j => (pts[0][j] + pts[1][j] + pts[2][j]) / 3), [ax, ay, az] = n.map(Math.abs);
        const up = n[2] / len > .6, side = Y > 0 ? 'L' : 'R';
        let id = kind;
        if (kind === 'side' || kind === 'doorglass') id = side;
        else if (kind === 'tail') id = Z > 797 ? 'clear' : 'red';
        else if (kind === 'body') id = up && X > 1900 && X < 3215 && Math.abs(Y) < 570 ? 'roof' : up && X > 3760 && Math.abs(Y) < 660 ? 'trunktop'
          : ax > ay && X < 500 ? 'fbumper' : ax > ay && X > 4050 ? (Z < 620 ? 'rbumper' : 'trunkback') : side;
        else if (kind === 'trunk') id = az > ax ? 'trunktop' : 'trunkback';
        else if ((kind === 'clear' || kind === 'orange' || kind === 'lampdark') && X < 900) return lamps.push({ pts, shades });
        // the insides of the boot are black
        if ((id === 'trunkback' && n[0] < 0) || (id === 'trunktop' && n[2] < 0)) id = 'trim';
        const flat = !D.VIEWS[id];
        tri(id, pts, flat ? [[0, 0], [0, 0], [0, 0]] : pts.map(p => uv(id, p)), shades);
      });
    });
    // the headlamps keep their eyes: one face, spread over each lamp from its outer end inwards
    [1, -1].forEach(s => {
      const mine = lamps.filter(t => t.pts[0][1] * s > 0), all = mine.flatMap(t => t.pts);
      const y = all.map(p => Math.abs(p[1])), z = all.map(p => p[2]), y0 = Math.min(...y), y1 = Math.max(...y), z0 = Math.min(...z), z1 = Math.max(...z);
      mine.forEach(t => tri('headlamp', t.pts, t.pts.map(p => [(y1 - Math.abs(p[1])) / (y1 - y0), (z1 - p[2]) / (z1 - z0)]), t.shades.map(x => .55 + x * .45)));
    });

    // plain flat pieces of our own
    const vertUV = (id, m, u, v) => [...to3(...m), u, v];
    const quad = (id, a, b, c, d) => [a, b, c, a, c, d].forEach(p => tris[id].push(...p, .9));
    const face = (id, a, b, c, d) => quad(id, ...[a, b, c, d].map(m => vertUV(id, m, 0, 0)));
    // inside: a floor, the dashboard under the windscreen, and on it, a cat
    face('tyre', [1200, -720, 870], [1200, 720, 870], [1640, 760, 870], [1640, -760, 870]);
    face('tyre', [1500, -790, 430], [1500, 790, 430], [3500, 790, 430], [3500, -790, 430]);
    face('tyre', [1640, -760, 870], [1640, 760, 870], [1660, 760, 430], [1660, -760, 430]);
    const cat = (x, y) => vertUV('cuecat', [1380 + y * 230, (x - .5) * 130, 915 + (1 - y) * 12], x, y);
    quad('cuecat', cat(0, 0), cat(1, 0), cat(1, 1), cat(0, 1));
    const chips = (x, y) => vertUV('dash', [1262 + y * 55, -640 + x * 1280, 897], x, y);
    quad('dash', chips(0, 0), chips(1, 0), chips(1, 1), chips(0, 1));
    // the model has a sunroof and this car has none: roof runs under the opening
    [[2000, 1300], [2100, 1315], [2300, 1330], [2550, 1338], [2800, 1336], [3000, 1324]].reduce((a, b) => {
      const p = [[a[0], -470, a[1]], [a[0], 470, a[1]], [b[0], 470, b[1]], [b[0], -470, b[1]]];
      [[0, 1, 2], [0, 2, 3]].forEach(t => tri('roof', t.map(i => p[i]), t.map(i => uv('roof', p[i])), [.95, .95, .95]));
      return b;
    });
    // the number plate, proud of its recess
    const plate = [[4292, -160, 700], [4292, 160, 700], [4292, 160, 842], [4292, -160, 842]];
    [[0, 2, 1], [0, 3, 2]].forEach(t => tri('trunkback', t.map(i => plate[i]), t.map(i => uv('trunkback', plate[i])), [.95, .95, .95]));
    // behind the grille and the bumper's mouth, the dark
    face('tyre', [330, -620, 230], [330, 620, 230], [330, 620, 560], [330, -620, 560]);
    // the wipers, lying along the foot of the windscreen
    D.model.wipers.forEach(([[y0, x0], [y1, x1]]) => {
      const on = (x, y, z) => [x, y, 915 + (x - 1200) * .58 + z];
      face('mirror', on(x0, y0, 30), on(x1, y1, 26), on(x1 + 26, y1, 28), on(x0 + 26, y0, 32));
      face('metal', on(x0 + 9, y0, 36), on(x1 + 9, y1, 32), on(x1 + 15, y1, 32), on(x0 + 15, y0, 36));
    });
    // wheels, a little larger here than on the flat panels, to fill the model's arches
    D.wheels.forEach((w, wi) => [1, -1].forEach(s => {
      const hub = (s > 0 ? 0 : 2) + wi, out = s * 812, inn = s * 610, N = 32, r = 298, zc = 300;
      for (let i = 0; i < N; i++) {
        const [a, b] = [i, i + 1].map(k => k / N * 2 * Math.PI);
        const rim = (t, y) => [...to3(w.x + Math.cos(t) * r, y, zc + Math.sin(t) * r), 0, 0];
        const cap = t => [...to3(w.x + Math.cos(t) * r, out, zc + Math.sin(t) * r), (100 + hub * 200 + s * Math.cos(t) * 98) / 800, (100 - Math.sin(t) * 98) / 200];
        const mid = [...to3(w.x, out, zc), (100 + hub * 200) / 800, .5];
        quad('hubcaps', mid, cap(a), cap(b), mid);
        quad('tyre', rim(a, out), rim(b, out), rim(b, inn), rim(a, inn));
      }
    }));
    // the antenna, a whip from the front left of the roof
    const { x, y, z, tip } = D.antenna;
    [[9, 0], [0, 9]].forEach(([dy, dz]) => face('metal', [x, y - dy, z - dz], [x, y + dy, z + dz], [tip[0], tip[1] + dy / 2, tip[2] + dz / 2], [tip[0], tip[1] - dy / 2, tip[2] - dz / 2]));
    return tris;
  }

  const VS = 'attribute vec3 p;attribute vec2 t;attribute float s;uniform mat4 m;varying vec2 v;varying float k;void main(){v=t;k=s;gl_Position=m*vec4(p,1.);}';
  const FS = 'precision highp float;uniform sampler2D tex;uniform float id;uniform float pick;uniform float thin;uniform float skin;varying vec2 v;varying float k;' +
    'void main(){if(skin>.5&&!gl_FrontFacing){gl_FragColor=pick>.5?vec4(0.):vec4(.03,.03,.035,1.);return;}vec4 c=texture2D(tex,v);if(thin>.5&&c.a<(pick>.5?.6:.02))discard;if(pick>.5){gl_FragColor=vec4(v,id/255.,1.);}else if(thin>.5){gl_FragColor=vec4(c.rgb*k,c.a);}else{vec3 b=vec3(.075,.075,.086);gl_FragColor=vec4(mix(b,c.rgb,c.a)*k,1.);}}';

  // canvas: where to draw. onHover({panel, x, y} or null).
  function view(canvas, onHover) {
    const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const loc = n => gl.getAttribLocation(pr, n), uni = n => gl.getUniformLocation(pr, n);
    const A = [loc('p'), loc('t'), loc('s')]; A.forEach(a => gl.enableVertexAttribArray(a));
    const U = { m: uni('m'), id: uni('id'), pick: uni('pick'), thin: uni('thin'), skin: uni('skin') };
    const mesh = build(), buffers = {}, textures = {};
    IDS.forEach(id => {
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh[id]), gl.STATIC_DRAW);
      buffers[id] = [b, mesh[id].length / 6];
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(FLAT[id] || [22, 22, 25, 255]));
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      textures[id] = t;
    });
    if (D.lampArt) { gl.bindTexture(gl.TEXTURE_2D, textures.headlamp); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, D.lampArt()); }
    if (D.dashArt) { gl.bindTexture(gl.TEXTURE_2D, textures.dash); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, D.dashArt()); }
    let yaw = .55, pitch = .3, dist = 3000, waiting = false;

    function matrix() {
      const a = canvas.width / canvas.height, f = 1 / Math.tan(.3), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const d = dist * .72 * Math.max(1, 1.5 / a), near = 100, far = 12000;
      // view = translate(0,0,-d) · rotateX(pitch) · rotateY(-yaw), then perspective; column major
      const V = [cy, sp * sy, -cp * sy, 0, 0, cp, sp, 0, sy, -sp * cy, cp * cy, 0, 0, -30, -d, 1];
      const P = [f / a, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
      const M = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) M[c * 4 + r] += P[k * 4 + r] * V[c * 4 + k];
      return M;
    }
    function render(pick) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      gl.uniformMatrix4fv(U.m, false, matrix()); gl.uniform1f(U.pick, pick ? 1 : 0);
      IDS.forEach((id, i) => {
        const [b, n] = buffers[id];
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.vertexAttribPointer(A[0], 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(A[1], 2, gl.FLOAT, false, 24, 12); gl.vertexAttribPointer(A[2], 1, gl.FLOAT, false, 24, 20);
        gl.bindTexture(gl.TEXTURE_2D, textures[id]); gl.uniform1f(U.id, i + 1);
        const thin = id === 'windscreen' || id === 'cuecat' || id === 'dash';
        gl.uniform1f(U.thin, thin ? 1 : 0); gl.uniform1f(U.skin, SKINS.includes(id) ? 1 : 0);
        if (thin && !pick) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND);
        gl.drawArrays(gl.TRIANGLES, 0, n);
      });
    }
    function draw() {
      if (waiting) return; waiting = true;
      requestAnimationFrame(() => {
        waiting = false;
        const w = Math.round(canvas.clientWidth * (g.devicePixelRatio || 1)), h = Math.round(canvas.clientHeight * (g.devicePixelRatio || 1));
        if (w && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
        render(false);
      });
    }
    function pickAt(e) {
      const r = canvas.getBoundingClientRect(), px = new Uint8Array(4);
      render(true);
      gl.readPixels(Math.round((e.clientX - r.left) / r.width * canvas.width), Math.round((r.bottom - e.clientY) / r.height * canvas.height), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      render(false);
      const id = px[3] === 255 && IDS[px[2] - 1];
      if (!id || !D.panels[id]) return null;
      const p = D.panels[id];
      return { panel: id, x: px[0] / 255 * p.w, y: px[1] / 255 * p.h };
    }

    const fingers = new Map(); let pinch = 0;
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); onHover(pickAt(e)); });
    ['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, e => { fingers.delete(e.pointerId); pinch = 0; }));
    canvas.addEventListener('pointermove', e => {
      const was = fingers.get(e.pointerId);
      if (!was) return onHover(pickAt(e));
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) zoomBy(pinch / d); pinch = d;
      } else turn((was[0] - e.clientX) * .008, (e.clientY - was[1]) * .006);
    });
    const turn = (dy, dp) => { yaw += dy; pitch = Math.max(-.05, Math.min(1.45, pitch + dp)); draw(); };
    const zoomBy = f => { dist = Math.max(1100, Math.min(5200, dist * f)); draw(); };
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(e.deltaY * .001)); }, { passive: false });
    canvas.tabIndex = 0;
    canvas.addEventListener('keydown', e => {
      const k = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key];
      if (k) { turn(...k); e.preventDefault(); }
    });
    new ResizeObserver(draw).observe(canvas);

    return {
      wear(sources) {                      // {panel: canvas}
        Object.entries(sources).forEach(([id, src]) => {
          if (!textures[id]) return;
          gl.bindTexture(gl.TEXTURE_2D, textures[id]);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        });
        draw();
      },
      look(y, p) { yaw = y; pitch = p === undefined ? pitch : p; draw(); },
      draw
    };
  }
  D.view3d = view; D.buildMesh = build;
  if (typeof module !== 'undefined') module.exports = { build, IDS };
})(this);
