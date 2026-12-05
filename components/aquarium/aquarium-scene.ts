import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { makeAquariumObjects } from "./aquarium-objects";
import { makeTypography, makeWildlife } from "./aquarium-wildlife";
import { createWaves, surfaceSampling } from "./waves";

const halfWidth = 5.25;
const halfDepth = 1.86;
const bottom = -1.89;
const clamp = T.MathUtils.clamp;

const planeVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

type Sensor<T> = { requestPermission?: () => Promise<"granted" | "denied"> } & (new () => T);

export function mountAquarium(host: HTMLDivElement, setReady: (ready: boolean) => void) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = host.clientWidth < 660;
  const waterline = small ? 2.30 : 1.37;
  const top = waterline + .59;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.19;

  const canvas = renderer.domElement;
  host.appendChild(canvas);
  let disposed = false;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(33, 1, .1, 60);
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, .065);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = .24;

  const hemi = new T.HemisphereLight(0xc5fff3, 0x426380, .89);
  const key = new T.DirectionalLight(0xd5fff1, 2.7);
  key.position.set(-3.6, 6, 3.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 4.6, bottom: -4.6, near: .2, far: 16 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = .027;
  key.shadow.bias = -.00025;
  key.shadow.radius = 2;
  const rim = new T.DirectionalLight(0x43c9f3, 1.22);
  rim.position.set(3, 3, -4);
  const underlight = new T.PointLight(0x559cbc, 11, 9, 2);
  underlight.position.set(-3.4, -.49, 1.16);
  scene.add(hemi, key, rim, underlight);

  const clock = { value: 0 };
  const waves = createWaves();
  if (!reduced) {
    waves.velocity[0] = .85;
    waves.impulse(.31, .70, .19, 15);
  }
  const slope = { value: new T.Vector2() };
  const objects = makeAquariumObjects(scene, clock, small);
  const typography = makeTypography(scene, objects);
  const wildlife = makeWildlife(scene, objects, small);
  let isOffline = false;

  const backing = new T.Mesh(new T.PlaneGeometry(halfWidth * 2, top - bottom), new T.ShaderMaterial({
    uniforms: { uTime: clock, uWet: { value: (waterline - bottom) / (top - bottom) } },
    transparent: true,
    vertexShader: planeVertex,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uWet;
      void main() {
        vec2 uv = vUv;
        float depth = 1.0 - uv.y;
        float pool = exp(-pow((uv.x - .48) * 2.35, 2.0));
        float fog = exp(-depth * 2.55) * pool;
        float tx = uv.x + depth * .17;
        float rays = pow(.5 + .5*sin(tx * 45.0 + sin(tx * 9.0 - uTime * .37) * 1.38), 8.0) * .55;
        rays += pow(.5 + .5*sin(tx * 67.0 - uTime * .2), 15.0) * .23;
        float shine = pow(.5 + .5 * cos(tx * 110.0 + sin(uv.y * 24.0 + uTime * .8)), 9.0) * exp(-depth * 10.0);
        float wash = 1.0 - smoothstep(.025, .09, abs(uv.y - uWet));
        vec3 color = vec3(.006,.027,.033) + vec3(.016,.105,.107) * fog;
        color += vec3(.041,.177,.153) * (rays * fog * smoothstep(.13,.23,depth) + shine * .30) * pool;
        color += vec3(.021,.089,.084) * wash;
        color *= 1.0 - smoothstep(.32, .54, abs(uv.x - .5)) * .62;
        gl_FragColor = vec4(color, 1. - smoothstep(uWet-.11,uWet+.04,uv.y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  backing.position.set(0, (top + bottom) / 2, -halfDepth + .003);
  scene.add(backing);

  const base = new T.MeshPhysicalMaterial({ color: 0x121e22, roughness: .37, metalness: .59, clearcoat: .6 });
  const frame = new T.MeshPhysicalMaterial({
    color: 0x5a9b98, metalness: .52, roughness: .22, clearcoat: .95, emissive: 0x102c2b, emissiveIntensity: .65,
  });
  const darkSeam = new T.MeshStandardMaterial({ color: 0x102729, metalness: .42, roughness: .38 });
  function bar(x: number, y: number, z: number, w: number, h: number, d: number, material: T.Material) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    scene.add(mesh);
  }
  bar(0, -1.995, 0, 10.69, .18, 3.9, base);
  bar(0, -2.101, 0, 10.52, .055, 3.75, darkSeam);
  bar(0, -1.89, 0, 10.54, .038, 3.75, frame);
  for (const x of [-halfWidth, halfWidth]) {
    bar(x, (waterline + bottom) / 2, halfDepth, .024, waterline - bottom, .031, frame);
    bar(x, bottom, 0, .037, .033, halfDepth * 2, frame);
  }

  const shadow = new T.Mesh(new T.PlaneGeometry(15, 8), new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: planeVertex,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vec2 p = abs(vUv - .5);
        float soft = exp(-pow(p.x * 2.9, 8.) - pow(p.y * 4.7, 2.));
        float fade = 1. - smoothstep(.33,.5,max(p.x,p.y));
        gl_FragColor = vec4(.002,.009,.013,soft * fade * .72);
      }`,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -2.14;
  scene.add(shadow);

  const surfaceGeometry = new T.PlaneGeometry(halfWidth * 2, halfDepth * 2, 112, 44);
  const surface = new T.Mesh(surfaceGeometry, new T.ShaderMaterial({
    uniforms: { uField: { value: waves.texture }, uSlope: slope, uTime: clock },
    transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: /* glsl */ `
      ${surfaceSampling}
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorld;
      varying vec3 vNormal;
      void main() {
        vUv = uv;
        float h = surface(uv,uTime);
        vec3 p = vec3(position.x, h, position.y);
        float dx = surface(uv + vec2(.009,0.),uTime) - surface(uv - vec2(.009,0.),uTime);
        float dz = surface(uv + vec2(0.,.013),uTime) - surface(uv - vec2(0.,.013),uTime);
        vNormal = normalize(vec3(-dx/.189,1.,-dz/.097));
        vWorld = (modelMatrix * vec4(p,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      varying vec3 vNormal;
      uniform float uTime;
      void main() {
        vec3 n = normalize(vNormal + vec3(
          sin(vWorld.x * 33. + vWorld.z * 17. - uTime * 1.9) * .016, 0.,
          sin(vWorld.z * 40. - vWorld.x * 13. + uTime * 2.1) * .021));
        vec3 view = normalize(cameraPosition - vWorld);
        vec3 reflected = reflect(-view,n);
        float fresnel = .027 + .973 * pow(1. - abs(dot(n,view)), 5.);
        float light = pow(max(0., dot(reflected, normalize(vec3(-.37,.74,-.56)))), 64.);
        float ribbon = exp(-abs(reflected.z + .83 + reflected.x * .12) * 22.);
        float strip = exp(-abs(reflected.x + .21 - reflected.y * .28) * 22.) * smoothstep(.08,.56,reflected.y);
        vec2 edge = min(vUv, 1. - vUv);
        float meniscus = exp(-min(edge.x * 2.1, edge.y) * 205.);
        float streak = .63 + .37 * sin(vWorld.x * 18. + vWorld.z * 12. + uTime * 1.8);
        vec3 color = vec3(.012,.069,.069) + vec3(.12,.34,.31) * fresnel;
        color += vec3(.59,.83,.75) * (light * 1.08 + strip * .47 + ribbon * .17) + meniscus * streak * vec3(.24,.56,.53);
        float alpha = .12 + fresnel * .61 + .31 * strip + .40 * light + .45 * meniscus;
        gl_FragColor = vec4(color, clamp(alpha, 0., .94));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  surface.position.y = waterline;
  surface.renderOrder = 2;
  scene.add(surface);

  // Distort the tank render through its front and side panes in one screen pass.
  const target = new T.WebGLRenderTarget(1, 1, { samples: small ? 0 : 2, type: T.HalfFloatType });
  const glassMaterial = new T.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true,
    uniforms: {
      uScene: { value: target.texture }, uField: { value: waves.texture }, uSlope: slope, uTime: clock,
      uInverseProjection: { value: camera.projectionMatrixInverse }, uCameraMatrix: { value: camera.matrixWorld },
      uWaterline: { value: waterline }, uTankTop: { value: top },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy,0.,1.); }
    `,
    fragmentShader: /* glsl */ `
      ${surfaceSampling}
      uniform sampler2D uScene;
      uniform float uTime;
      uniform float uWaterline, uTankTop;
      uniform mat4 uInverseProjection;
      uniform mat4 uCameraMatrix;
      varying vec2 vUv;
      void main() {
        vec4 original = texture2D(uScene, vUv);
        vec3 eye = uCameraMatrix[3].xyz;
        vec4 clip = uInverseProjection * vec4(vUv*2.-1.,.5,1.);
        vec3 dir = normalize(mat3(uCameraMatrix) * (clip.xyz / clip.w));
        vec3 p = eye + dir * ((1.86 - eye.z)/dir.z);
        bool front = abs(p.x) < 5.25 && p.y > -1.89 && p.y < uTankTop;
        float sideX = eye.x > 0. ? 5.25 : -5.25;
        vec3 side = eye + dir * ((sideX - eye.x) / dir.x);
        bool sidePane = !front && abs(eye.x) > 5.25 && abs(side.z) < 1.86 && side.y > -1.89 && side.y < uTankTop;
        vec4 result = original;
        if (front || sidePane) {
          if (sidePane) p = side;
          vec2 uv = vec2(p.x / 10.5 + .5, p.z / 3.72 + .5);
          float line = uWaterline + surface(uv,uTime);
          float submerged = 1. - smoothstep(line - .035, line + .015, p.y);
          float edgeDist = min((5.25-abs(p.x))/10.5, (p.y+1.89)/(uTankTop+1.89));
          if (sidePane) edgeDist = min((1.86-abs(p.z))/3.72, (p.y+1.89)/(uTankTop+1.89));
          float mask = smoothstep(.001,.027,edgeDist);
          float tilt = surface(vec2(uv.x + .013,uv.y),uTime) - surface(vec2(uv.x - .013,uv.y),uTime);
          float depth = max(0.,line-p.y);
          vec2 warp = vec2(
            sin(p.y * 7.5 + p.x * 2.7 + uTime * 1.32) * .00105 + tilt * .039,
            cos(p.x * 7.7 - p.y * 4.3 + uTime * 1.51) * .00134 + wave(uv) * .024
          ) * submerged * mask * (.38 + .62 * exp(-depth*.54));
          vec4 refracted = texture2D(uScene, vUv + warp);
          refracted.r = texture2D(uScene,vUv + warp * 1.27).r;
          refracted.b = texture2D(uScene,vUv + warp * .74).b;
          float bands = exp(-abs(p.x + p.y * .63 + 3.54)*11.)*.39
                      + exp(-abs(p.x + p.y * .63 + 3.17)*36.)*.24
                      + exp(-abs(p.x - p.y * .61 - 4.18)*15.)*.27;
          float rim = exp(-edgeDist * 180.) * .12;
          float meniscus = exp(-abs(p.y-line)*105.)*(.61 + .39 * sin(p.x*33. + uTime*2.));
          vec3 reflection = vec3(.21,.66,.65) * (bands * .089 + rim + meniscus * .19);
          vec3 tint = mix(vec3(1.),vec3(.58,.88,.91),submerged * (.27 + depth * .11));
          float shaftX = p.x + depth * .68 + sin(uTime * .39 + p.x * .7) * .12;
          float shafts = pow(.5 + .5 * sin(shaftX * 9.7), 9.) * .43
            + pow(.5 + .5 * sin(shaftX * 5.1 + .58), 7.) * .57;
          float beam = shafts * submerged * exp(-depth * 1.05) * exp(-pow(p.x * .23, 2.));
          vec3 volume = submerged * vec3(.004,.022,.024) * (.23 + exp(-depth * .77));
          result = vec4(refracted.rgb * tint + reflection + volume + beam * vec3(.023,.069,.061),
            max(refracted.a, submerged * .38 + meniscus * .38 + rim * .25));
        }
        result.rgb /= max(.001,result.a);
        gl_FragColor = result;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const screen = new T.Scene();
  const screenGeometry = new T.PlaneGeometry(2, 2);
  screen.add(new T.Mesh(screenGeometry, glassMaterial));
  const screenCamera = new T.Camera();

  const size = new T.Vector2();
  const floorEdge = new T.Vector3();
  function resize() {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    const aspect = width / height;
    const projectionAspect = Math.max(.80, aspect);
    const frontWidth = aspect < .90 ? 8.65 : 9.85;
    const waterDistance = frontWidth / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * projectionAspect);
    const distance = waterDistance + halfDepth;
    camera.position.set(distance * .017, 1.17 + distance * .115, distance);
    camera.lookAt(0, .27, 0);
    camera.updateMatrixWorld();
    // Keep the front sand line at the bottom while the tank runs past both sides of the viewport.
    camera.setViewOffset(projectionAspect * height, height, 0, 0, projectionAspect * height, height);
    const floorY = floorEdge.set(0, -1.885, halfDepth).project(camera).y;
    camera.setViewOffset(projectionAspect * height, height, 0, (-1.025 - floorY) * height / 2, projectionAspect * height, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.65 : 1.55, Math.sqrt(2_150_000 / (width * height))));
    renderer.setSize(width, height, false);
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(host);

  const input = new AbortController();
  const listener = { signal: input.signal, passive: true };
  let pointerX = 0, pointerY = 0, pointerTime = 0, lastStroke = 0;
  function pointer(event: PointerEvent) {
    if (reduced || (event.pointerType !== "mouse" && !event.buttons && event.type !== "pointerdown")) return;
    const rect = host.getBoundingClientRect();
    const u = (event.clientX - rect.left) / rect.width;
    const v = (event.clientY - rect.top) / rect.height;
    if (u < 0 || u > 1 || v < .28 || v > 1) return;
    const elapsed = clamp(event.timeStamp - pointerTime, 8, 45);
    const distance = Math.hypot(event.clientX - pointerX, event.clientY - pointerY);
    const speed = pointerTime && event.timeStamp - pointerTime < 130 ? distance / elapsed : 0;
    if (event.type === "pointerdown" || (speed > .025 && event.timeStamp - lastStroke > 17)) {
      const strength = event.type === "pointerdown" ? .24 : clamp(.045 + speed * .21, .05, .49);
      waves.impulse(.03 + u * .94, clamp((v - .34) / .61, .04, .97), strength, 5 + strength * 12);
      lastStroke = event.timeStamp;
    }
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerTime = event.timeStamp;
  }
  canvas.addEventListener("pointermove", pointer, listener);
  canvas.addEventListener("pointerdown", pointer, listener);
  canvas.addEventListener("pointerleave", () => { pointerTime = 0; }, listener);

  const motionType = window.DeviceMotionEvent as Sensor<DeviceMotionEvent> | undefined;
  const orientationType = window.DeviceOrientationEvent as Sensor<DeviceOrientationEvent> | undefined;
  let lastShake = 0, motionAttached = false;
  let restGamma: number | null = null, restBeta: number | null = null;
  let lastGamma: number | null = null, lastBeta: number | null = null;
  let lastMotionTime = 0;
  let gravityX = 0, gravityY = 0, gravityZ = 0, gravityReady = false;
  function slosh(x: number, z: number, impact: number) {
    waves.velocity[0] = clamp(waves.velocity[0] + x, -8, 8);
    waves.velocity[1] = clamp(waves.velocity[1] + z, -7, 7);
    if (impact > .01) {
      const u = x < 0 ? .15 : .85;
      waves.impulse(u, z < 0 ? .23 : .77, impact, 15);
      waves.impulse(1 - u, .35, -impact * .57, 12);
    }
  }
  function motion(event: DeviceMotionEvent) {
    let x = event.acceleration?.x, y = event.acceleration?.y, z = event.acceleration?.z;
    if (x == null || y == null || z == null) {
      const { x: gx, y: gy, z: gz } = event.accelerationIncludingGravity ?? {};
      if (gx == null || gy == null || gz == null) return;
      if (!gravityReady) { gravityX = gx; gravityY = gy; gravityZ = gz; gravityReady = true; return; }
      gravityX += (gx - gravityX) * .11;
      gravityY += (gy - gravityY) * .11;
      gravityZ += (gz - gravityZ) * .11;
      x = gx - gravityX; y = gy - gravityY; z = gz - gravityZ;
    }
    const force = Math.hypot(x, y, z);
    if (force < 2.1 || event.timeStamp - lastShake < 80) return;
    const direct = screenAxes(x, y);
    slosh(clamp(-direct[0] * .49, -4.6, 4.6), clamp((-direct[1] + z * .59) * .37, -3.6, 3.6), clamp(force * .054, .11, .67));
    lastShake = event.timeStamp;
  }
  function screenAxes(x: number, y: number) {
    const angle = (window.screen.orientation?.angle ?? 0) * Math.PI / 180;
    return [Math.cos(angle) * x + Math.sin(angle) * y, -Math.sin(angle) * x + Math.cos(angle) * y];
  }
  function orientation(event: DeviceOrientationEvent) {
    if (event.gamma == null || event.beta == null) return;
    const wrap = (angle: number) => ((angle + 540) % 360) - 180;
    restGamma ??= event.gamma;
    restBeta ??= event.beta;
    const [x, z] = screenAxes(wrap(event.gamma - restGamma), wrap(event.beta - restBeta));
    waves.tilt[0] = clamp(x / 31, -1.35, 1.35);
    waves.tilt[1] = clamp(-z / 42, -1.0, 1.0);
    if (lastGamma !== null && lastBeta !== null && event.timeStamp - lastMotionTime > 45) {
      const [dx, dz] = screenAxes(wrap(event.gamma - lastGamma), wrap(event.beta - lastBeta));
      const force = Math.hypot(dx, dz);
      if (force > 3) slosh(dx * .12, -dz * .1, Math.min(.43, force * .022));
      lastMotionTime = event.timeStamp;
    } else if (lastGamma !== null) return;
    lastGamma = event.gamma;
    lastBeta = event.beta;
  }
  function attachSensors(useMotion: boolean, useOrientation: boolean) {
    if (motionAttached || disposed) return;
    if (useMotion) window.addEventListener("devicemotion", motion, listener);
    if (useOrientation) window.addEventListener("deviceorientation", orientation, listener);
    motionAttached = useMotion || useOrientation;
  }
  const hasSensors = !reduced && window.isSecureContext && window.matchMedia("(pointer: coarse)").matches && (motionType || orientationType);
  const needsPermission = Boolean(hasSensors && (motionType?.requestPermission || orientationType?.requestPermission));
  if (hasSensors && !needsPermission) attachSensors(Boolean(motionType), Boolean(orientationType));
  async function enableMotion() {
    const grants = await Promise.allSettled([motionType, orientationType].map((api) =>
      api?.requestPermission ? api.requestPermission() : Promise.resolve(api ? "granted" : "denied")));
    const allowed = grants.map((grant) => grant.status === "fulfilled" && grant.value === "granted");
    attachSensors(allowed[0], allowed[1]);
    return motionAttached;
  }

  let windowX = window.screenX, windowY = window.screenY, vx = 0, vy = 0;
  let windowSample = 0, lastFrame = 0, frameId = 0;
  let displayed = false, shadowTime = -1;
  function moveWindow(now: number) {
    if (now - windowSample < 38 || reduced) return;
    const elapsed = Math.min(160, now - windowSample);
    const x = window.screenX, y = window.screenY;
    const nextX = (x - windowX) * 40 / elapsed;
    const nextY = (y - windowY) * 40 / elapsed;
    const ax = nextX - vx, ay = nextY - vy;
    if (Math.abs(x - windowX) + Math.abs(y - windowY) > 1) {
      slosh(clamp(-ax * .10 - nextX * .061, -6.3, 6.3), clamp(ay * .058 + nextY * .031, -3.8, 3.8),
        clamp((Math.abs(ax) + Math.abs(ay) + Math.abs(nextX) * .8) * .016, .04, .72));
    } else if (Math.hypot(vx, vy) > 3) {
      slosh(clamp(-ax * .081, -4.1, 4.1), clamp(ay * .04, -2.6, 2.6), Math.min(.44, Math.hypot(ax, ay) * .014));
    }
    windowX = x; windowY = y; vx = nextX; vy = nextY; windowSample = now;
  }
  function draw(now: number) {
    const dt = lastFrame ? Math.min((now - lastFrame) / 1000, .06) : 1 / 60;
    lastFrame = now;
    clock.value += dt * (reduced ? .30 : 1);
    moveWindow(now);
    waves.update(dt);
    slope.value.set(waves.slope[0], waves.slope[1]);
    const word = isOffline ? typography.offline : typography.notFound;
    typography.offline.group.visible = isOffline;
    typography.notFound.group.visible = !isOffline;
    word.letters.forEach(({ mesh, center }, i) => {
      const u = center / (halfWidth * 2) + .5;
      const rock = reduced ? 0 : Math.sin(clock.value * 1.27 + i * .78);
      const height = waves.sample(u, .57);
      const ripple = waves.sample(u + .042, .57) - waves.sample(u - .042, .57);
      const approach = 1 - Math.exp(-dt * 7);
      mesh.position.x = center + height * .056;
      mesh.position.y = T.MathUtils.lerp(mesh.position.y, -.21 + rock * .06 + height * .36, approach);
      mesh.position.z = .18 + rock * .025 + height * .10;
      mesh.rotation.x = .012 + rock * .022 + height * .095;
      mesh.rotation.y = -.035 + .014 * rock + ripple * .16;
      const drift = isOffline ? Math.sin(i * 2.2) * .042 : [.115, -.155, .078][i];
      mesh.rotation.z = T.MathUtils.lerp(mesh.rotation.z, drift + rock * .02 + ripple * .56, approach);
    });
    wildlife(clock.value, waterline);
    if (clock.value - shadowTime > .085) {
      renderer.shadowMap.needsUpdate = true;
      shadowTime = clock.value;
    }
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(screen, screenCamera);
    if (!displayed) { displayed = true; setReady(true); }
    if (!document.hidden) frameId = requestAnimationFrame(draw);
  }
  function visibility() {
    cancelAnimationFrame(frameId);
    lastFrame = 0;
    windowSample = 0;
    windowX = window.screenX;
    windowY = window.screenY;
    vx = vy = 0;
    if (!document.hidden) frameId = requestAnimationFrame(draw);
  }
  let lost = false;
  document.addEventListener("visibilitychange", () => { if (!lost) visibility(); }, listener);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    lost = true;
    displayed = false;
    cancelAnimationFrame(frameId);
    setReady(false);
  }, { signal: input.signal });
  canvas.addEventListener("webglcontextrestored", () => { lost = false; visibility(); }, listener);
  frameId = requestAnimationFrame(draw);

  return {
    motion: (needsPermission ? "enable" : motionAttached ? "active" : "hidden") as "enable" | "active" | "hidden",
    enableMotion,
    setOffline(next: boolean) { isOffline = next; },
    dispose() {
      disposed = true;
      input.abort();
      observer.disconnect();
      cancelAnimationFrame(frameId);
      const materials = new Set<T.Material>(), geometries = new Set<T.BufferGeometry>();
      for (const root of [scene, screen]) root.traverse((object) => {
        if (object instanceof T.Mesh || object instanceof T.Points) {
          geometries.add(object.geometry);
          for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
        }
        if (object instanceof T.InstancedMesh) object.dispose();
      });
      materials.forEach((material) => material.dispose());
      geometries.forEach((geometry) => geometry.dispose());
      waves.texture.dispose();
      target.dispose();
      environment.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
