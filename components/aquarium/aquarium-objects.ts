import * as T from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

type LitMaterial = T.MeshStandardMaterial | T.MeshPhysicalMaterial;

export function makeAquariumObjects(scene: T.Scene, clock: { value: number }, small: boolean) {
  let seed = 137;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const between = (min: number, max: number) => min + (max - min) * random();

  function lightPattern(material: LitMaterial, surface: "sand" | "stone" | "solid" = "solid") {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = clock;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vTankPosition;")
        .replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
          vec4 tankPosition = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            tankPosition = instanceMatrix * tankPosition;
          #endif
          vTankPosition = (modelMatrix * tankPosition).xyz;`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
          uniform float uTime;
          varying vec3 vTankPosition;
          float grain(vec3 p) { return fract(sin(dot(p, vec3(27.17, 83.42, 17.32))) * 43758.54); }
          float strata(vec3 p) {
            return sin(p.x*5.9 + p.y*9.4 + p.z*5.5) * sin(p.z*6.0-p.x*2.8+p.y*3.7) * .48
              + sin(p.y*22.0+p.z*10.1+cos(p.x*7.7)*1.4) * .21
              + sin(p.x*41.0-p.z*36.0+p.y*18.0) * .12;
          }
          float caustic(vec2 p, float t) {
            vec2 q = vec2(p.x + sin(p.y * 1.4 + t) * .36, p.y + sin(p.x * 1.65 - t * .7) * .39);
            float a = sin(q.x * 2.9 + q.y * 1.8 + sin(q.y * 2.1 - t) * .79);
            float b = sin(q.y * 3.7 - q.x * 1.2 + cos(q.x * 2.9 + t * .8) * .8);
            return pow(1.0 - abs(a * b), 15.0) * (.35 + .65 * abs(a - b) * .5);
          }`)
        .replace("#include <color_fragment>", `#include <color_fragment>
          float speckle = grain(floor(vTankPosition * ${surface === "sand" ? "145.0" : "82.0"}));
          diffuseColor.rgb *= ${{
            sand: ".69 + speckle * .46 + strata(vTankPosition) * .23",
            stone: ".74 + speckle * .31 + strata(vTankPosition) * .72",
            solid: ".94 + speckle * .11",
          }[surface]};`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          ${surface === "stone" ? "float etch = strata(vTankPosition * 2.4); normal = normalize(normal + vec3(dFdx(etch), dFdy(etch), 0.) * .42);" : ""}`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          vec2 projected = vec2(vTankPosition.x + vTankPosition.y * .34, vTankPosition.z - vTankPosition.y * .92);
          float rays = caustic(projected * 1.8, uTime * .54) * .65
            + caustic(projected * 3.1 + vec2(9.0, -4.0), uTime * .38) * .35;
          float pool = exp(-abs(vTankPosition.x + vTankPosition.z * .23) * .22);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(.52, 1.22, 1.23) * rays * pool * ${surface === "sand" ? "1.32" : ".61"};`);
    };
    material.customProgramCacheKey = () => surface;
    return material;
  }

  const bottom = new T.PlaneGeometry(10.5, 3.7, 76, 32);
  bottom.rotateX(-Math.PI / 2);
  const floor = bottom.attributes.position;
  const sandHeight = (x: number, z: number) =>
    -1.78 + .052 * Math.sin(x * 1.2 + z * 1.9) + .034 * Math.sin(x * 3 - z * 4)
    + .16 * Math.exp(-Math.pow(x + 3.8, 2)) + .13 * Math.exp(-Math.pow(x - 3.6, 2));
  for (let i = 0; i < floor.count; i++) floor.setY(i, sandHeight(floor.getX(i), floor.getZ(i)));
  bottom.computeVertexNormals();
  const sand = lightPattern(new T.MeshStandardMaterial({ color: 0x8b7150, roughness: .98 }), "sand");
  const seabed = new T.Mesh(bottom, sand);
  seabed.receiveShadow = true;
  scene.add(seabed);
  const sediment = new T.PlaneGeometry(10.5, 1, 76, 1);
  const sedimentVertices = sediment.attributes.position;
  for (let i = 0; i < sedimentVertices.count; i++) {
    const x = sedimentVertices.getX(i);
    sedimentVertices.setXYZ(i, x, sedimentVertices.getY(i) > 0 ? sandHeight(x, 1.85) + .009 : -1.94, 1.85);
  }
  sediment.computeVertexNormals();
  const sandEdge = new T.Mesh(sediment, sand);
  sandEdge.receiveShadow = true;
  scene.add(sandEdge);

  const dummy = new T.Object3D();
  const grains = new T.InstancedMesh(new T.IcosahedronGeometry(.022, 0), sand, small ? 520 : 1250);
  const speck = new T.Color();
  for (let i = 0; i < grains.count; i++) {
    const x = between(-5.21, 5.21);
    const z = between(-1.82, 1.82);
    dummy.position.set(x, sandHeight(x, z) + .009, z);
    dummy.scale.setScalar(between(.27, 1.32));
    dummy.rotation.set(between(0, 3), between(0, 3), between(0, 3));
    dummy.updateMatrix();
    grains.setMatrixAt(i, dummy.matrix);
    grains.setColorAt(i, speck.setRGB(between(.52, 1.1), between(.58, 1), between(.48, .85)));
  }
  grains.receiveShadow = true;
  scene.add(grains);

  const rawStone = new T.IcosahedronGeometry(1, 4);
  rawStone.deleteAttribute("normal");
  rawStone.deleteAttribute("uv");
  const stone = mergeVertices(rawStone);
  rawStone.dispose();
  const points = stone.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
    const erosion = 1 + Math.sin(x * 14 + z * 9) * .085 + Math.cos(y * 13 - z * 6) * .13 + Math.sin(y * 19 + x * 9) * .044;
    points.setXYZ(i, x * erosion, y * erosion, z * erosion);
  }
  stone.computeVertexNormals();
  const rockTones = [0x515b4b, 0x495859, 0x665c48, 0x354042].map((color) =>
    lightPattern(new T.MeshStandardMaterial({ color, roughness: .91 }), "stone"));
  const rocks = [
    [-4.04, -.53, .95, .64, .76], [-4.60, .46, .59, .48, .55], [-3.42, .36, .60, .36, .45],
    [4.17, -.65, .96, .66, .72], [4.51, .61, .67, .37, .46], [3.45, .52, .64, .36, .41],
    [-2.96, 1.25, .33, .19, .25], [3.11, -.92, .38, .25, .32], [-.91, -1.32, .49, .20, .29],
  ];
  rocks.forEach(([position, z, sx, sy, sz], i) => {
    const x = position * (small ? .88 : 1);
    const rock = new T.Mesh(stone, rockTones[i % rockTones.length]);
    rock.position.set(x, sandHeight(x, z) + sy * .38, z);
    rock.scale.set(sx, sy, sz);
    rock.rotation.set(between(-.2, .2), between(0, 6), between(-.45, .45));
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
  });
  const pebbles = new T.InstancedMesh(stone, rockTones[2], 46);
  for (let i = 0; i < pebbles.count; i++) {
    const x = between(-4.95, 4.95), z = between(-1.75, 1.75), s = between(.038, .13);
    dummy.position.set(x, sandHeight(x, z) + s * .26, z);
    dummy.rotation.set(between(0, 3), between(0, 6), between(0, 3));
    dummy.scale.set(s * 1.2, s * .66, s);
    dummy.updateMatrix();
    pebbles.setMatrixAt(i, dummy.matrix);
    pebbles.setColorAt(i, speck.setScalar(between(.38, 1.05)));
  }
  pebbles.castShadow = true;
  pebbles.receiveShadow = true;
  scene.add(pebbles);

  const foliage = new T.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, side: T.DoubleSide, roughness: .68, metalness: .06,
  });
  foliage.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = clock;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime; attribute vec2 aSway;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        transformed.x += sin(uTime * 1.27 + aSway.y + position.y * 2.1) * aSway.x * .105;
        transformed.z += cos(uTime * .89 + aSway.y) * aSway.x * .091;`);
  };
  const leafPositions: number[] = [], leafColors: number[] = [], leafSway: number[] = [], leafIndices: number[] = [];
  const foliageTones = [0x42986b, 0x286a46, 0x65964c, 0x328e78, 0x427352, 0x7c7839].map((color) => new T.Color(color));
  const clumps = [
    [-4.72, -.92, 2.72, 1], [-3.55, -1.42, 2.06, 1], [-4.65, .88, 1.21, 0],
    [-2.92, -1.34, 1.26, 0], [4.83, -.86, 2.54, 1], [3.72, -1.25, 2.10, 0],
    [4.35, .81, 1.38, 0], [2.89, -1.24, .99, 0], [-3.47, .83, .61, 1], [3.54, 1.05, .65, 1],
  ];
  for (const [position, z, height, grass] of clumps) {
    const x = position * (small ? .87 : 1);
    for (let leaf = 0; leaf < (grass ? 19 : 13); leaf++) {
      const size = height * between(.32, 1);
      const width = between(.047, .146) * (grass ? .46 : 1.1);
      const angle = between(0, 6.28), lean = between(.17, .87);
      const x0 = x + between(-.26, .26), z0 = z + between(-.20, .20);
      const y0 = sandHeight(x0, z0) - .028;
      const tone = foliageTones[Math.floor(random() * foliageTones.length)];
      const phase = between(0, 6.28);
      const start = leafPositions.length / 3;
      const segments = 14;
      for (let j = 0; j <= segments; j++) {
        const t = j / segments;
        const curve = lean * t * t + Math.sin(t * 6 + phase) * t * .12;
        const blade = Math.max(.012, Math.pow(Math.sin(Math.PI * t), grass ? .69 : 1.08)) * width;
        for (let side = -1; side <= 1; side++) {
          leafPositions.push(
            x0 + Math.cos(angle) * curve + Math.sin(angle + t * .65) * side * blade,
            y0 + size * t + (1 - Math.abs(side)) * blade * .43,
            z0 + Math.sin(angle) * curve - Math.cos(angle + t * .65) * side * blade,
          );
          const shade = (.37 + .74 * t) * (side === 0 ? 1.26 : .86 + .11 * Math.sin(phase + j * 3));
          leafColors.push(tone.r * shade, tone.g * shade, tone.b * shade);
          leafSway.push(t * t, phase);
        }
        for (let side = 0; j < segments && side < 2; side++) {
          const a = start + j * 3 + side;
          leafIndices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
        }
      }
    }
  }
  const leaves = new T.BufferGeometry();
  leaves.setAttribute("position", new T.Float32BufferAttribute(leafPositions, 3));
  leaves.setAttribute("color", new T.Float32BufferAttribute(leafColors, 3));
  leaves.setAttribute("aSway", new T.Float32BufferAttribute(leafSway, 2));
  leaves.setIndex(leafIndices);
  leaves.computeVertexNormals();
  scene.add(new T.Mesh(leaves, foliage));

  return { lightPattern, random, between, sandHeight };
}
