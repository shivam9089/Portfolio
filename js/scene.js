// WebGL scene: an iridescent, noise-displaced orb that travels between poses
// as you scroll, plus rings, orbiting dust and an infinite parallax starfield.
import * as THREE from 'three';

/* ---- Ashima 3D simplex noise (MIT) ---- */
const NOISE = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const ORB_VERT = /* glsl */`
uniform float uTime, uAmp, uFreq, uPulse, uHover;
uniform vec3 uHoverDir;
varying vec3 vN; varying vec3 vView; varying float vDisp;
${NOISE}
float field(vec3 n){
  float t = uTime * 0.28;
  float d = snoise(n * uFreq + vec3(t, t * 0.7, -t * 0.5));
  d += 0.28 * snoise(n * uFreq * 2.3 + vec3(-t * 0.8, t, t * 0.35));
  d *= uAmp;
  d += uPulse * 0.22 * snoise(n * 3.5 + uTime * 2.0);
  d += uHover * 0.32 * pow(max(dot(n, uHoverDir), 0.0), 7.0);
  return d;
}
vec3 disp(vec3 n){ return n * (1.0 + field(n)); }
void main(){
  vec3 n = normalize(position);
  vec3 tang = normalize(abs(n.y) > 0.99 ? cross(n, vec3(1.0, 0.0, 0.0)) : cross(n, vec3(0.0, 1.0, 0.0)));
  vec3 bit = normalize(cross(n, tang));
  float e = 0.012;
  vec3 p0 = disp(n);
  vec3 p1 = disp(normalize(n + tang * e));
  vec3 p2 = disp(normalize(n + bit * e));
  vec3 nn = normalize(cross(p1 - p0, p2 - p0));
  if (dot(nn, n) < 0.0) nn = -nn;
  vDisp = length(p0) - 1.0;
  vN = normalize(normalMatrix * nn);
  vec4 mv = modelViewMatrix * vec4(p0, 1.0);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const ORB_FRAG = /* glsl */`
uniform float uTime, uDim;
uniform vec3 uPhase, uTint;
varying vec3 vN; varying vec3 vView; varying float vDisp;
void main(){
  vec3 N = normalize(vN); vec3 V = normalize(vView);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.6);
  float t = ndv * 0.85 + vDisp * 2.2 + uTime * 0.035;
  vec3 irid = 0.5 + 0.5 * cos(6.28318 * (t + uPhase));
  vec3 L1 = normalize(vec3(0.55, 0.75, 0.7));
  vec3 L2 = normalize(vec3(-0.8, -0.35, 0.45));
  float dif = max(dot(N, L1), 0.0);
  float spec = pow(max(dot(reflect(-L1, N), V), 0.0), 48.0);
  float back = pow(max(dot(N, L2), 0.0), 2.0);
  vec3 deep = vec3(0.025, 0.02, 0.06);
  vec3 col = mix(deep, irid * 0.8, 0.12 + 0.62 * dif);
  col += uTint * back * 0.55;
  col += fres * mix(irid, uTint, 0.45) * 1.35;
  col += spec * 0.85;
  col += smoothstep(0.12, 0.3, vDisp) * uTint * 0.25;
  gl_FragColor = vec4(col * uDim, 1.0);
}`;

const GLOW_VERT = /* glsl */`
varying vec3 vN; varying vec3 vView;
void main(){
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const GLOW_FRAG = /* glsl */`
uniform vec3 uTint; uniform float uDim;
varying vec3 vN; varying vec3 vView;
void main(){
  // back faces: -dot is ~0.65 at the orb's edge and 0 at the halo's rim
  float i = smoothstep(0.0, 0.7, -dot(normalize(vN), normalize(vView)));
  i = pow(i, 2.5) * 0.55;
  gl_FragColor = vec4(uTint * i * uDim, i);
}`;

const POINTS_VERT = /* glsl */`
attribute float aSize; attribute float aSeed; attribute vec3 aColor;
uniform float uTime, uScroll, uPR, uWrap;
varying float vAlpha; varying vec3 vColor;
void main(){
  vec3 p = position;
  if (uWrap > 0.0) p.y = mod(p.y + uScroll * (0.35 + aSeed * 0.9) + uWrap, uWrap * 2.0) - uWrap;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vAlpha = 0.55 + 0.45 * sin(uTime * (0.8 + aSeed * 2.0) + aSeed * 40.0);
  vColor = aColor;
  gl_PointSize = aSize * uPR * (14.0 / -mv.z);
}`;
const POINTS_FRAG = /* glsl */`
varying float vAlpha; varying vec3 vColor;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  a *= a;
  gl_FragColor = vec4(vColor * a * vAlpha, a * vAlpha);
}`;

const TINTS = {
  lime: new THREE.Color(0.78, 1.0, 0.3),
  violet: new THREE.Color(0.55, 0.42, 1.0),
  ember: new THREE.Color(1.0, 0.48, 0.27),
  ice: new THREE.Color(0.27, 0.84, 1.0),
};

// One pose per section (hero, about, experience, deskflow, design-to-code, orbit board, open source, skills, education, contact).
// x/y are fractions of the visible half-width/height at z = 0; s is radius in world units.
const POSES_WIDE = [
  { x: .46, y: .02, s: 1.45, amp: .2, dim: 1, phase: [0.0, 0.33, 0.67], tint: 'lime', spin: 1 },
  { x: -.78, y: .6, s: 1.05, amp: .2, dim: .55, phase: [0.5, 0.6, 0.75], tint: 'violet', spin: .7 },
  { x: .72, y: -.05, s: 1.25, amp: .24, dim: .85, phase: [0.05, 0.15, 0.3], tint: 'ember', spin: 1.2 },
  { x: .86, y: .82, s: .9, amp: .22, dim: .6, phase: [0.15, 0.45, 0.75], tint: 'violet', spin: 1 },
  { x: .88, y: .8, s: .9, amp: .24, dim: .6, phase: [0.05, 0.15, 0.3], tint: 'ember', spin: 1.2 },
  { x: .86, y: .82, s: .9, amp: .2, dim: .6, phase: [0.5, 0.6, 0.75], tint: 'ice', spin: .9 },
  { x: .84, y: .7, s: 1.05, amp: .22, dim: .7, phase: [0.6, 0.4, 0.2], tint: 'ice', spin: .8 },
  { anchor: '.sphere-wrap', s: .4, amp: .26, dim: 1, phase: [0.0, 0.33, 0.67], tint: 'lime', spin: 1.6 },
  { x: .7, y: -.1, s: 1.15, amp: .24, dim: .8, phase: [0.3, 0.2, 0.2], tint: 'ice', spin: 1 },
  { x: 0, y: .05, s: 1.6, amp: .26, dim: .5, phase: [0.0, 0.33, 0.67], tint: 'lime', spin: 1.4 },
];
const POSES_NARROW = [
  { x: .1, y: .66, s: .78, amp: .2, dim: .6, phase: [0.0, 0.33, 0.67], tint: 'lime', spin: 1 },
  { x: .9, y: .75, s: .7, amp: .2, dim: .45, phase: [0.5, 0.6, 0.75], tint: 'violet', spin: .7 },
  { x: -.95, y: .3, s: .75, amp: .24, dim: .45, phase: [0.05, 0.15, 0.3], tint: 'ember', spin: 1.2 },
  { x: -.9, y: .8, s: .7, amp: .22, dim: .45, phase: [0.15, 0.45, 0.75], tint: 'violet', spin: 1 },
  { x: .9, y: .8, s: .7, amp: .24, dim: .45, phase: [0.05, 0.15, 0.3], tint: 'ember', spin: 1.2 },
  { x: -.9, y: .8, s: .7, amp: .2, dim: .45, phase: [0.5, 0.6, 0.75], tint: 'ice', spin: .9 },
  { x: .95, y: .78, s: .7, amp: .22, dim: .45, phase: [0.6, 0.4, 0.2], tint: 'ice', spin: .8 },
  { anchor: '.sphere-wrap', s: .4, amp: .26, dim: .85, phase: [0.0, 0.33, 0.67], tint: 'lime', spin: 1.6 },
  { x: .9, y: .7, s: .7, amp: .24, dim: .45, phase: [0.3, 0.2, 0.2], tint: 'ice', spin: 1 },
  { x: 0, y: .1, s: 1.05, amp: .26, dim: .42, phase: [0.0, 0.33, 0.67], tint: 'lime', spin: 1.4 },
];

export function initScene(canvas, state) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    return false;
  }
  if (!renderer.getContext()) return false;

  const narrowQuery = matchMedia('(max-width: 760px)');
  const lowPower = narrowQuery.matches || (navigator.hardwareConcurrency || 8) <= 4;
  renderer.setClearColor(0x06060a, 1);
  renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(0, 0, 8);
  const halfH = () => Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;

  /* ---------- Orb ---------- */
  const orbGroup = new THREE.Group();
  scene.add(orbGroup);

  const uniforms = {
    uTime: { value: 0 }, uAmp: { value: .2 }, uFreq: { value: 1.35 }, uPulse: { value: 0 },
    uHover: { value: 0 }, uHoverDir: { value: new THREE.Vector3(0, 0, 1) },
    uPhase: { value: new THREE.Vector3(0, .33, .67) }, uTint: { value: TINTS.lime.clone() }, uDim: { value: 1 },
  };
  const orb = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, lowPower ? 26 : 44),
    new THREE.ShaderMaterial({ uniforms, vertexShader: ORB_VERT, fragmentShader: ORB_FRAG })
  );
  orbGroup.add(orb);

  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(1.32, 64, 64),
    new THREE.ShaderMaterial({
      uniforms: { uTint: uniforms.uTint, uDim: uniforms.uDim },
      vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG,
      side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    })
  );
  orbGroup.add(glow);

  // rings + satellites
  const ringMat = new THREE.MeshBasicMaterial({ color: TINTS.lime, transparent: true, opacity: .35, depthWrite: false });
  const ringMat2 = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .14, depthWrite: false });
  const rings = new THREE.Group();
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.62, .006, 8, 220), ringMat);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(2.05, .004, 8, 220), ringMat2);
  ringA.rotation.set(1.25, .25, 0);
  ringB.rotation.set(1.05, -.5, .3);
  rings.add(ringA, ringB);
  const sats = [];
  const satGeo = new THREE.SphereGeometry(.035, 16, 16);
  [[ringA, 1.62, 0], [ringA, 1.62, Math.PI], [ringB, 2.05, 1.2]].forEach(([ring, r, a], i) => {
    const m = new THREE.Mesh(satGeo, new THREE.MeshBasicMaterial({ color: i === 2 ? 0xffffff : TINTS.lime }));
    ring.add(m);
    sats.push({ m, r, a, speed: i === 2 ? -.25 : .4 });
  });
  orbGroup.add(rings);

  // orbiting dust shell
  const dust = makePoints(lowPower ? 380 : 800, i => {
    const r = 1.45 + Math.random() * 1.3;
    const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    return [r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * .55, r * Math.sin(ph) * Math.sin(th)];
  }, () => .6 + Math.random() * 1.6, i => (Math.random() < .25 ? [.78, 1, .3] : [.8, .82, 1]), 0);
  orbGroup.add(dust.points);

  // starfield (wraps vertically, scroll-driven parallax)
  const WRAP = 16;
  const stars = makePoints(lowPower ? 900 : 2000, () => [
    (Math.random() - .5) * 40, (Math.random() - .5) * WRAP * 2, -28 + Math.random() * 30,
  ], () => .8 + Math.random() * 2.6, () => {
    const r = Math.random();
    if (r < .08) return [.78, 1, .3];
    if (r < .18) return [.6, .45, 1];
    if (r < .24) return [1, .55, .35];
    return [.85, .88, 1];
  }, WRAP);
  scene.add(stars.points);

  function makePoints(count, posFn, sizeFn, colorFn, wrap) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), size = new Float32Array(count), seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos.set(posFn(i), i * 3); col.set(colorFn(i), i * 3); size[i] = sizeFn(i); seed[i] = Math.random();
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const u = { uTime: { value: 0 }, uScroll: { value: 0 }, uPR: { value: renderer.getPixelRatio() }, uWrap: { value: wrap } };
    const m = new THREE.ShaderMaterial({
      uniforms: u, vertexShader: POINTS_VERT, fragmentShader: POINTS_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    return { points: new THREE.Points(g, m), uniforms: u };
  }

  /* ---------- Pose targets ---------- */
  const cur = {
    pos: new THREE.Vector3(), s: 1.45, amp: .2, dim: 1, spin: 1,
    phase: new THREE.Vector3(0, .33, .67), tint: TINTS.lime.clone(),
  };
  const tmpA = {}, tmpB = {};
  const tintTmp = new THREE.Color();

  function poseValues(p, out) {
    const hh = halfH(), hw = hh * camera.aspect;
    if (p.anchor) {
      const el = document.querySelector(p.anchor);
      const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 300, height: 300 };
      out.x = (((r.left + r.width / 2) / innerWidth) * 2 - 1) * hw;
      out.y = (-((r.top + r.height / 2) / innerHeight) * 2 + 1) * hh;
      out.s = (r.width * p.s / innerHeight) * hh * 2 * .5; // ~ p.s of the element's half-width
    } else {
      out.x = p.x * hw; out.y = p.y * hh; out.s = p.s;
    }
    out.amp = p.amp; out.dim = p.dim; out.spin = p.spin; out.phase = p.phase; out.tint = TINTS[p.tint];
    return out;
  }

  /* ---------- Interaction: hover dent, drag spin, click pulse ---------- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const sphere = new THREE.Sphere();
  const hit = new THREE.Vector3();
  let hovering = false, pointerTarget = null, dragging = false, downAt = null;
  const spinVel = new THREE.Vector2(0, 0);
  const blockSel = 'a, button, input, textarea, .glass, .terminal, .sphere-wrap, .header, .side-nav, .overlay-nav';

  addEventListener('pointermove', e => {
    pointerTarget = e.target;
    if (dragging) {
      spinVel.x += (e.movementY || 0) * .0009;
      spinVel.y += (e.movementX || 0) * .0009;
    }
  }, { passive: true });
  addEventListener('pointerdown', e => {
    if (!hovering || e.button !== 0) return;
    downAt = { x: e.clientX, y: e.clientY };
    if (e.pointerType === 'mouse') { dragging = true; e.preventDefault(); }
  });
  addEventListener('pointerup', e => {
    if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 6 && !state.reduceMotion) uniforms.uPulse.value = 1;
    dragging = false; downAt = null;
  });

  function updateHover() {
    const blocked = pointerTarget && pointerTarget.closest && pointerTarget.closest(blockSel);
    ndc.set(state.pointer.x, state.pointer.y);
    raycaster.setFromCamera(ndc, camera);
    sphere.set(orbGroup.position, cur.s * 1.05);
    const isHit = !blocked && raycaster.ray.intersectSphere(sphere, hit);
    if (isHit) {
      const local = orb.worldToLocal(hit.clone()).normalize();
      uniforms.uHoverDir.value.lerp(local, .25).normalize();
    }
    const now = !!isHit || dragging;
    if (now !== hovering) { hovering = now; state.onOrbHover(now); }
  }

  /* ---------- Resize ---------- */
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false);
    stars.uniforms.uPR.value = dust.uniforms.uPR.value = renderer.getPixelRatio();
  }
  addEventListener('resize', resize);

  /* ---------- Loop ---------- */
  const clock = new THREE.Clock();
  let elapsed = 0;
  let lastScene = state.scene;
  let running = true;

  function frame() {
    if (!running) return;
    if (state.paused) { clock.getDelta(); requestAnimationFrame(frame); return; }
    const dt = Math.min(clock.getDelta(), 1 / 20);
    const speed = state.reduceMotion ? .25 : 1;
    elapsed += dt * speed;

    // pose interpolation between the two nearest sections
    const poses = narrowQuery.matches ? POSES_NARROW : POSES_WIDE;
    const sIdx = THREE.MathUtils.clamp(state.scene, 0, poses.length - 1);
    const i0 = Math.floor(sIdx), i1 = Math.min(i0 + 1, poses.length - 1), f = sIdx - i0;
    const a = poseValues(poses[i0], tmpA), b = poseValues(poses[i1], tmpB);
    const k = 1 - Math.pow(.0009, dt);          // frame-rate independent damping
    const kc = 1 - Math.pow(.02, dt);

    cur.pos.x += (THREE.MathUtils.lerp(a.x, b.x, f) - cur.pos.x) * k;
    cur.pos.y += (THREE.MathUtils.lerp(a.y, b.y, f) - cur.pos.y) * k;
    cur.s += (THREE.MathUtils.lerp(a.s, b.s, f) - cur.s) * k;
    cur.amp += (THREE.MathUtils.lerp(a.amp, b.amp, f) - cur.amp) * kc;
    cur.dim += (THREE.MathUtils.lerp(a.dim, b.dim, f) - cur.dim) * kc;
    cur.spin += (THREE.MathUtils.lerp(a.spin, b.spin, f) - cur.spin) * kc;
    cur.phase.x += (THREE.MathUtils.lerp(a.phase[0], b.phase[0], f) - cur.phase.x) * kc;
    cur.phase.y += (THREE.MathUtils.lerp(a.phase[1], b.phase[1], f) - cur.phase.y) * kc;
    cur.phase.z += (THREE.MathUtils.lerp(a.phase[2], b.phase[2], f) - cur.phase.z) * kc;
    tintTmp.copy(a.tint).lerp(b.tint, f);
    cur.tint.lerp(tintTmp, kc);

    // a gentle bob, plus travel "stretch" when moving between poses
    const travel = Math.abs(state.scene - lastScene) / Math.max(dt, 1e-3);
    lastScene = state.scene;
    orbGroup.position.set(cur.pos.x, cur.pos.y + Math.sin(elapsed * .8) * .06, 0);
    orbGroup.scale.setScalar(cur.s);

    // rotation: idle spin + drag inertia + pointer lean
    spinVel.multiplyScalar(Math.pow(.04, dt));
    orb.rotation.y += (dt * .12 * cur.spin) + spinVel.y;
    orb.rotation.x += spinVel.x;
    rings.rotation.y += dt * .18 * cur.spin;
    rings.rotation.z = Math.sin(elapsed * .25) * .15;
    orbGroup.rotation.x += ((-state.pointer.y * .25) - orbGroup.rotation.x) * .04;
    orbGroup.rotation.y += ((state.pointer.x * .35) - orbGroup.rotation.y) * .04;
    sats.forEach(s => {
      s.a += dt * s.speed * speed;
      s.m.position.set(Math.cos(s.a) * s.r, Math.sin(s.a) * s.r, 0);
    });
    dust.points.rotation.y -= dt * .05 * speed;

    updateHover();
    const scrollBoost = Math.min(Math.abs(state.velocity) * .004, .22);
    uniforms.uTime.value = elapsed;
    uniforms.uAmp.value = cur.amp + scrollBoost + Math.min(travel * .02, .12) + (hovering ? .04 : 0);
    uniforms.uHover.value += ((hovering && !state.reduceMotion ? 1 : 0) - uniforms.uHover.value) * .08;
    uniforms.uPulse.value *= Math.pow(.15, dt);
    uniforms.uPhase.value.copy(cur.phase);
    uniforms.uTint.value.copy(cur.tint);
    uniforms.uDim.value = cur.dim;
    ringMat.color.copy(cur.tint);
    sats[0].m.material.color.copy(cur.tint); sats[1].m.material.color.copy(cur.tint);

    stars.uniforms.uTime.value = dust.uniforms.uTime.value = elapsed;
    stars.uniforms.uScroll.value = scrollY * .0035;

    // camera parallax
    camera.position.x += (state.pointer.x * .35 - camera.position.x) * .05;
    camera.position.y += (state.pointer.y * .25 - camera.position.y) * .05;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); running = false; document.documentElement.classList.add('no-webgl'); });

  // compile shaders up front so the first visible frame doesn't stall
  renderer.compile(scene, camera);
  requestAnimationFrame(frame);
  return true;
}
