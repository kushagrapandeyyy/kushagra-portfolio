import * as T from "three";
import type { makeAquariumObjects } from "./aquarium-objects";

type AquariumObjects = ReturnType<typeof makeAquariumObjects>;

export function makeTypography(scene: T.Scene, { lightPattern }: AquariumObjects) {
  function polygon(points: number[][], path: T.Path) {
    points.forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y));
    path.closePath();
    return path;
  }
  function capsule(path: T.Path, x: number, y: number, w: number, h: number, r: number) {
    path.moveTo(x + r, y);
    path.lineTo(x + w - r, y);
    path.quadraticCurveTo(x + w, y, x + w, y + r);
    path.lineTo(x + w, y + h - r);
    path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    path.lineTo(x + r, y + h);
    path.quadraticCurveTo(x, y + h, x, y + h - r);
    path.lineTo(x, y + r);
    path.quadraticCurveTo(x, y, x + r, y);
    path.closePath();
  }

  const zero = new T.Shape();
  capsule(zero, 0, 0, 1.49, 2, .68);
  const counter = new T.Path();
  capsule(counter, .40, .36, .69, 1.28, .34);
  zero.holes.push(counter);
  const four = new T.Shape();
  polygon([[0, .47], [0, .81], [.99, 2], [1.32, 2], [1.32, .84], [1.55, .84], [1.55, .47], [1.32, .47], [1.32, 0], [.91, 0], [.91, .47]], four);
  four.holes.push(polygon([[.43, .84], [.92, 1.45], [.92, .84]], new T.Path()));
  const o = new T.Shape();
  capsule(o, 0, 0, 1.35, 2, .59);
  const oCounter = new T.Path();
  capsule(oCounter, .32, .31, .71, 1.38, .34);
  o.holes.push(oCounter);
  const shapes = {
    "4": four, "0": zero, O: o,
    F: polygon([[0, 0], [.34, 0], [.34, .83], [1.03, .83], [1.03, 1.12], [.34, 1.12], [.34, 1.68], [1.17, 1.68], [1.17, 2], [0, 2]], new T.Shape()) as T.Shape,
    L: polygon([[0, 0], [1.1, 0], [1.1, .32], [.34, .32], [.34, 2], [0, 2]], new T.Shape()) as T.Shape,
    I: polygon([[0, 0], [.36, 0], [.36, 2], [0, 2]], new T.Shape()) as T.Shape,
    N: polygon([[0, 0], [.33, 0], [.33, 1.34], [1.03, 0], [1.34, 0], [1.34, 2], [1.01, 2], [1.01, .67], [.31, 2], [0, 2]], new T.Shape()) as T.Shape,
    E: polygon([[0, 0], [1.15, 0], [1.15, .32], [.34, .32], [.34, .85], [1.03, .85], [1.03, 1.16], [.34, 1.16], [.34, 1.68], [1.15, 1.68], [1.15, 2], [0, 2]], new T.Shape()) as T.Shape,
  };
  const face = lightPattern(new T.MeshPhysicalMaterial({
    color: 0xa5d4d0, roughness: .3, metalness: .25, clearcoat: .72,
    clearcoatRoughness: .24, emissive: 0x1e5954, emissiveIntensity: .14,
  }));
  const edge = lightPattern(new T.MeshPhysicalMaterial({
    color: 0x4c9592, roughness: .28, metalness: .48, clearcoat: .8, clearcoatRoughness: .18,
  }));
  function word(value: (keyof typeof shapes)[], scale: number, spacing: number) {
    const group = new T.Group();
    scene.add(group);
    const letters = value.map((letter) => {
      const geometry = new T.ExtrudeGeometry(shapes[letter], {
        depth: .37, steps: 1, curveSegments: 22, bevelEnabled: true,
        bevelThickness: .083, bevelSize: .075, bevelSegments: 5,
      });
      geometry.computeBoundingBox();
      const width = geometry.boundingBox!.max.x - geometry.boundingBox!.min.x;
      geometry.center();
      const mesh = new T.Mesh(geometry, [face, edge]);
      mesh.scale.setScalar(scale);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return { mesh, width: width * scale };
    });
    const width = letters.reduce((sum, letter) => sum + letter.width, 0) + spacing * (letters.length - 1);
    let x = -width / 2;
    return {
      group,
      letters: letters.map(({ mesh, width: w }) => {
        const center = x + w / 2;
        x += w + spacing;
        return { mesh, center };
      }),
    };
  }
  return { notFound: word(["4", "0", "4"], 1.11, .13), offline: word(["O", "F", "F", "L", "I", "N", "E"], .71, .071) };
}

export function makeWildlife(scene: T.Scene, { between, random }: AquariumObjects, small: boolean) {
  const bodyPositions: number[] = [], bodyIndices: number[] = [];
  const length = 34, radial = 24;
  for (let i = 0; i <= length; i++) {
    const t = i / length;
    const thickness = Math.max(.022, Math.sin(Math.PI * t) ** .80) * (.58 + t * .75);
    for (let j = 0; j <= radial; j++) {
      const a = j / radial * Math.PI * 2;
      bodyPositions.push(-.52 + t * .99, Math.cos(a) * thickness * .205 + .023 * Math.sin(t * 3), Math.sin(a) * thickness * .117);
      if (i < length && j < radial) {
        const n = i * (radial + 1) + j;
        bodyIndices.push(n, n + 1, n + radial + 1, n + 1, n + radial + 2, n + radial + 1);
      }
    }
  }
  const bodyGeometry = new T.BufferGeometry();
  bodyGeometry.setAttribute("position", new T.Float32BufferAttribute(bodyPositions, 3));
  bodyGeometry.setIndex(bodyIndices);
  bodyGeometry.computeVertexNormals();

  function fin(outline: number[][]) {
    const shape = new T.Shape();
    shape.moveTo(outline[0][0], outline[0][1]);
    for (let i = 1; i < outline.length - 1; i++) {
      shape.quadraticCurveTo(outline[i][0], outline[i][1], (outline[i][0] + outline[i + 1][0]) / 2, (outline[i][1] + outline[i + 1][1]) / 2);
    }
    shape.lineTo(outline[0][0], outline[0][1]);
    return new T.ShapeGeometry(shape, 10);
  }

  const tailGeometry = fin([[.01, .01], [-.20, .21], [-.40, .26], [-.32, .11], [-.22, .005], [-.35, -.16], [-.39, -.23], [-.24, -.19], [.015, -.015]]);
  const dorsalGeometry = fin([[.18, .11], [.012, .32], [-.14, .32], [-.36, .105], [-.42, .069], [-.21, .08]]);
  const pelvicGeometry = fin([[.20, -.095], [-.06, -.27], [-.23, -.24], [-.21, -.12], [.01, -.09]]);
  const pectoralGeometry = fin([[.16, -.016], [-.10, -.19], [-.25, -.18], [-.16, -.06], [.10, .012]]);
  const eyeGeo = new T.SphereGeometry(.038, 12, 8);
  const pupilGeo = new T.SphereGeometry(.023, 10, 7);
  const iris = new T.MeshStandardMaterial({ color: 0xe5b872, metalness: .53, roughness: .21 });
  const pupil = new T.MeshPhysicalMaterial({ color: 0x070d0e, roughness: .14, clearcoat: 1 });
  const palettes = [
    [0xe1984c, 0xffce7c, 0x722916],
    [0x559f9d, 0xc1e2d3, 0x173c52],
    [0xd8a96f, 0xe8e5ba, 0x8e4e25],
  ];
  const materials = palettes.map(([base, belly, back], species) => {
    const skin = new T.MeshPhysicalMaterial({
      color: 0xffffff, metalness: .38, roughness: .34, clearcoat: .64, clearcoatRoughness: .3,
    });
    skin.onBeforeCompile = (shader) => {
      shader.uniforms.uBody = { value: new T.Color(base) };
      shader.uniforms.uBelly = { value: new T.Color(belly) };
      shader.uniforms.uBack = { value: new T.Color(back) };
      shader.uniforms.uSpecies = { value: species };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vFish;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFish = position;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vFish; uniform vec3 uBody, uBelly, uBack; uniform float uSpecies;")
        .replace("#include <color_fragment>", `#include <color_fragment>
          vec2 tile = vec2(vFish.x * 36.0, atan(vFish.y - .02, abs(vFish.z)) * 7.0);
          tile.x += .5 * mod(floor(tile.y), 2.0);
          vec2 cell = fract(tile) - .5;
          float scales = smoothstep(.32, .49, length(cell * vec2(.89, 1.1)));
          float stripes = sin(vFish.x * 35.0 + vFish.y * 12.0) * .5 + .5;
          float gill = 1.0 - smoothstep(.008, .021, abs(vFish.x - (.235 - .85 * pow(vFish.y + .03, 2.0))));
          vec3 fish = mix(uBelly, uBody, smoothstep(-.14, .045, vFish.y));
          fish = mix(fish, uBack, smoothstep(.06, .205, vFish.y) * .80);
          fish *= 1.13 - scales * .27 - stripes * (uSpecies == 0.0 ? .27 : .11) - gill * .48;
          fish += uBelly * pow(max(0.0, 1.0 - abs(vFish.y + .025) * 19.0), 3.0) * .22;
          diffuseColor.rgb *= fish;`);
    };
    const fins = new T.MeshStandardMaterial({
      color: base, side: T.DoubleSide, transparent: true, opacity: .82, roughness: .52,
    });
    fins.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vFin;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFin = position.xy;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vFin;")
        .replace("#include <color_fragment>", `#include <color_fragment>
          float rays = pow(abs(sin(atan(vFin.y, -vFin.x + .032) * 24.0)), 6.0);
          diffuseColor.rgb *= .49 + rays * .57 + max(0.0, vFin.y) * .6;`);
    };
    return { skin, fins };
  });

  const fish = Array.from({ length: small ? 7 : 10 }, (_, i) => {
    const group = new T.Group();
    const { skin, fins } = materials[i % materials.length];
    const body = new T.Mesh(bodyGeometry, skin);
    group.add(body);
    const tail = new T.Mesh(tailGeometry, fins);
    tail.position.x = -.46;
    group.add(tail, new T.Mesh(dorsalGeometry, fins), new T.Mesh(pelvicGeometry, fins));
    const paddles = [-1, 1].map((side) => {
      const fin = new T.Mesh(pectoralGeometry, fins);
      fin.position.z = side * .087;
      group.add(fin);
      const ring = new T.Mesh(eyeGeo, iris);
      ring.position.set(.317, .073, side * .070);
      ring.scale.z = .58;
      const dot = new T.Mesh(pupilGeo, pupil);
      dot.position.set(.324, .074, side * .09);
      dot.scale.z = .65;
      group.add(ring, dot);
      return fin;
    });
    group.scale.setScalar((i === 0 ? 1.22 : between(.48, .89)) * (i < 4 ? 1 : .91));
    scene.add(group);
    return { group, tail, paddles, phase: i * 2.399 + random(), speed: between(.23, .43),
      level: i === 0 ? .88 : between(-.96, .96), span: between(3.34, 4.48), depth: i < 4 ? 1.14 : -1.05 };
  });

  const bubbleMaterial = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vBubble;
      void main() {
        vBubble = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vBubble;
      void main() {
        vec3 n = normalize(vBubble);
        float rim = pow(1.0 - max(n.z, 0.0), 3.2);
        float gleam = pow(max(0.0, dot(n, normalize(vec3(-.45,.60,.54)))), 24.0);
        float reflected = pow(max(0.0, dot(n, normalize(vec3(.42,-.68,.45)))), 21.0);
        gl_FragColor = vec4(mix(vec3(.25,.61,.63), vec3(.91,1.,.97), gleam), rim*.46 + gleam*.82 + reflected*.24);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const bubbleMesh = new T.InstancedMesh(new T.SphereGeometry(1, 12, 9), bubbleMaterial, small ? 42 : 73);
  bubbleMesh.frustumCulled = false;
  scene.add(bubbleMesh);
  const bubbles = Array.from({ length: bubbleMesh.count }, (_, i) => ({
    x: (i % 3 === 0 ? -3.95 : i % 3 === 1 ? 3.92 : -.62) + between(-.45, .45),
    z: between(-1.2, 1.48), velocity: between(.25, .77), offset: random(),
    radius: between(.012, .052), phase: between(0, 6.28),
  }));
  const bubble = new T.Object3D();
  const motes = new Float32Array((small ? 100 : 220) * 3);
  for (let i = 0; i < motes.length; i += 3) {
    motes[i] = between(-5.1, 5.1);
    motes[i + 1] = between(-1.65, 1.28);
    motes[i + 2] = between(-1.75, 1.75);
  }
  const dustGeometry = new T.BufferGeometry();
  dustGeometry.setAttribute("position", new T.BufferAttribute(motes, 3));
  const dust = new T.Points(dustGeometry, new T.PointsMaterial({
    color: 0xa9d7bb, size: .019, transparent: true, opacity: .38, depthWrite: false,
  }));
  scene.add(dust);

  function animate(time: number, surfaceY: number) {
    for (const { group, tail, paddles, phase, speed, level, span, depth } of fish) {
      const t = time * speed + phase;
      group.position.set(Math.sin(t) * span, level + Math.sin(t * 2 + phase) * .17, depth + Math.cos(t) * .51);
      const heading = Math.atan2(Math.sin(t) * .67, Math.cos(t) * span);
      group.rotation.set(.08 * Math.sin(t * 3), heading + Math.sin(time * 7 + phase) * .074, .08 * Math.cos(t * 2));
      tail.rotation.y = Math.sin(time * (8 + speed * 5) + phase) * .56;
      paddles.forEach((fin, i) => { fin.rotation.y = (i * 2 - 1) * (.53 + .28 * Math.cos(time * 7 + phase)); });
    }
    bubbles.forEach(({ x, z, velocity, offset, radius, phase }, i) => {
      const age = (time * velocity / 3 + offset) % 1;
      const y = -1.67 + age * (surfaceY + 1.67);
      bubble.position.set(x + Math.sin(time * 1.2 + phase) * (.045 + age * .1), y, z + Math.cos(y * 4 + phase) * .06);
      const r = radius * (.62 + age * .56) * Math.min(1, (1 - age) * 40);
      bubble.scale.set(r, r * (1 + .13 * Math.sin(time * 5 + phase)), r);
      bubble.updateMatrix();
      bubbleMesh.setMatrixAt(i, bubble.matrix);
    });
    bubbleMesh.instanceMatrix.needsUpdate = true;
    dust.position.set(Math.sin(time * .23) * .04, Math.cos(time * .39) * .044, 0);
  }

  return animate;
}
