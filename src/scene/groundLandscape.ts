import {
  BufferAttribute, BufferGeometry, Color, DataTexture, DodecahedronGeometry, DoubleSide, Group,
  InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshLambertMaterial, MeshStandardMaterial,
  Object3D, PlaneGeometry, RepeatWrapping, SRGBColorSpace,
} from 'three'
import type { StationId as Site } from '../domain/navigation.ts'

const tau = 2 * Math.PI
const seaLevel = -17

function randomStream(seed: number) {
  return () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 4294967296
  }
}

function smooth(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const random = randomStream(72148)
const field = Float32Array.from({ length: 256 ** 2 }, () => random() * 2 - 1)

function noise(x: number, z: number, mask = 255) {
  const i = Math.floor(x), j = Math.floor(z)
  const left = i & mask, right = (i + 1) & mask
  const top = (j & mask) << 8, bottom = ((j + 1) & mask) << 8
  const u = smooth(0, 1, x - i), v = smooth(0, 1, z - j)
  return (1 - v) * (field[top + left] * (1 - u) + field[top + right] * u)
    + v * (field[bottom + left] * (1 - u) + field[bottom + right] * u)
}

function apronDistance(x: number, z: number) {
  return Math.max(Math.abs(x + 1.5) - 22.5, Math.abs(z + 5) - 18)
}

function driveDistance(x: number, z: number) {
  return Math.abs(x - 5.6 - 2.4 * smooth(2, 12, z) - 16 * smooth(15, 44, z))
}

// Elevation is shared by the land mesh and the scatterers. The first metre
// beyond the fence stays on grade so even the perimeter footings sit flush.
function elevation(site: Site, x: number, z: number) {
  const edge = apronDistance(x, z)
  if (edge < 1) return 0
  const r = Math.sqrt(x * x + z * z)
  const shoulder = z > 0 ? smooth(2.5, 6, driveDistance(x, z)) : 1
  const ground = smooth(1, 14, edge) * (shoulder * (
    0.18 * noise(x * 0.41, z * 0.41) + 0.53 * noise(x * 0.14, z * 0.14)
    + 1.35 * noise(x * 0.057, z * 0.057)
  ) + 0.48 * noise(x * 0.03, z * 0.03))
  const hills = smooth(40, 160, r) * (0.028 + 0.05 * noise(x / 133, z / 133)
    + 0.026 * noise(x / 39, z / 39) + 0.008 * noise(x / 13, z / 13)) * Math.min(r, 430)

  if (site === 'coast') {
    // An Atlantic headland, a smaller promontory and a broken offshore stack.
    const shore = Math.max(
      z + 0.57 * x + 53,
      52 - Math.hypot((x + 163) * 0.52, z + 127),
      20 - Math.hypot((x - 17) * 0.66, z + 198),
    ) + 8 * noise(x / 25, z / 24) + 3 * noise(x / 7, z / 9)
    const headland = smooth(62, 150, r) * (11 + 16 * noise(x / 66, z / 70))
    const cliff = smooth(-10, 8, shore)
    return ground + smooth(1, 13, edge) * ((hills + headland + 26) * cliff - 26)
  }
  if (r < 160) return ground + hills

  // Fold a warped noise field back on itself. Successively finer folds leave
  // sharp arêtes with sheltered bowls between them, even at grazing angles.
  const u = x + noise(x / 200, z / 220) * 87
  const v = z + noise(x / 230, z / 200) * 74
  const facets = 0.077 * noise(x / 43, z / 43) + 0.038 * noise(u / 18, v / 18) + 0.018 * noise(x / 6, z / 6)
  const range = smooth(160, 880, r) * Math.min(218, r * 0.174)
  if (site === 'ridge') {
    // Broad sandstone benches beneath a drier, eroded plateau.
    const fold = noise(17 + u / 321, 29 + v / 216) + 0.31 * noise(x / 96, z / 117)
    const bench = smooth(-0.02, 0.52, fold) + 0.69 * smooth(0.55, 0.71, fold)
    return ground + hills + range * (0.17 + 0.13 * fold + 0.24 * bench + 0.47 * facets)
  }
  const ridge = 1 - Math.abs(noise(u / 235, v / 235))
  const relief = 0.57 * ridge * ridge + 0.25 * (1 - Math.abs(noise(u / 96, v / 96))) + facets
  return ground + hills + range * relief * (0.89 + 0.26 * noise(x / 503, z / 482))
}

function landGeometry(site: Site) {
  // Polar rings keep the silhouette dense in screen space without tessellating
  // a kilometre of distant rock at the same scale as the gravel apron.
  const slices = 608, rings = 107
  const count = 1 + slices * rings
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const uvs = new Float32Array(count * 2)
  const indices = new Uint16Array(slices * (rings * 2 - 1) * 3)
  const rand = randomStream(98321)
  let index = 0
  for (let row = 0; row < rings; row++) {
    for (let i = 0; i < slices; i++) {
      const current = 1 + row * slices + i
      const next = 1 + row * slices + (i + 1) % slices
      const angle = tau * (i + 0.42 * rand()) / slices
      const radius = 11 * Math.exp((row + 0.38 * rand()) * 0.052)
      const x = Math.sin(angle) * radius, z = Math.cos(angle) * radius
      positions[current * 3] = uvs[current * 2] = x
      positions[current * 3 + 1] = elevation(site, x, z)
      positions[current * 3 + 2] = uvs[current * 2 + 1] = z
      indices[index++] = row ? current - slices : 0
      indices[index++] = current
      indices[index++] = next
      if (row) {
        indices[index++] = current - slices
        indices[index++] = next
        indices[index++] = next - slices
      }
    }
  }
  // Soften single-sample spires left by the progressively coarser rings.
  const heights = positions.slice()
  for (let i = slices + 1; i < count - slices; i++) {
    const r = Math.hypot(positions[3 * i], positions[3 * i + 2])
    if (r < 90) continue
    const j = 3 * i + 1
    const shoulder = heights[j - 3] + heights[j + 3]
    const ridge = heights[j - 3 * slices] + heights[j + 3 * slices]
    positions[j] += smooth(90, 490, r) * (0.25 * shoulder + 0.1 * ridge - 0.7 * heights[j])
  }
  const geo = new BufferGeometry()
  geo.setIndex(new BufferAttribute(indices, 1))
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setAttribute('uv', new BufferAttribute(uvs, 2))
  geo.computeVertexNormals()
  const normals = geo.getAttribute('normal')
  const paint = new Color()
  const rock = new Color(site === 'ridge' ? 0x9e6650 : 0x656971)
  const soil = new Color(site === 'ridge' ? 0xbd9161 : site === 'north' ? 0x77734d : 0x959457)
  const low = new Color(site === 'ridge' ? 0x916044 : site === 'north' ? 0x384c39 : 0x4c672e)
  const snow = new Color(0xe4edf4)
  const surf = new Color(0x596568)
  for (let i = 0; i < count; i++) {
    const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2]
    const slope = 1 - normals.getY(i)
    const cover = noise(x / 16, z / 19) * 0.51 + noise(x / 6, z / 6) * 0.29
    const flecks = noise(x * 0.82, z * 0.82)
    paint.copy(soil).lerp(low, smooth(-0.49, 0.43, cover + 0.22 * flecks))
    paint.lerp(rock, smooth(0.022, 0.36, slope + 0.07 * flecks + Math.max(0, y - 25) * 0.005))
    if (site === 'north') {
      const drift = smooth(0.27, 0.54, -cover + 0.1 * flecks) * (1 - smooth(8, 29, y))
      const glacier = smooth(49, 88, y + 27 * cover + 18 * flecks - 86 * slope)
      paint.lerp(snow, Math.max(drift, glacier))
    } else if (site === 'coast') {
      paint.lerp(surf, 1 - smooth(0, 5, Math.abs(y - seaLevel)))
    } else {
      paint.multiplyScalar(1 + 0.09 * Math.sin(y * 0.73 + x * 0.007))
    }
    paint.multiplyScalar(0.88 + 0.1 * flecks + 0.13 * noise(x / 57, z / 59)).toArray(colors, i * 3)
  }
  geo.setAttribute('color', new BufferAttribute(colors, 3))
  return geo
}

function mappedPixels(data: Uint8Array, width: number, height: number) {
  const map = new DataTexture(data, width, height)
  map.generateMipmaps = true
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.needsUpdate = true
  return map
}

// RGB stores three independent, tileable scales of mineral detail. Reusing the
// same texture at different scales avoids a giant texture for the whole site.
function aggregateMap() {
  const size = 256
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      data[i] = 127 + field[i / 4] * 127
      data[i + 1] = 127 + noise(x / 4, y / 4, 63) * 80 + noise(x / 2, y / 2, 127) * 47
      data[i + 2] = 127 + noise(x / 16, y / 16, 15) * 93 + noise(x / 8, y / 8, 31) * 34
      data[i + 3] = 255
    }
  }
  const map = mappedPixels(data, size, size)
  map.wrapS = map.wrapT = RepeatWrapping
  map.anisotropy = 4
  return map
}

// Add a shallow layer of valley haze before the long-range atmospheric fog.
const haze = /* glsl */ `
  #ifdef USE_FOG
    float mist = 0.31 * (1.0 - exp(-0.0065 * max(vFogDepth - 34.0, 0.0)));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, mist);
  #endif
  #include <fog_fragment>
`

// UVs are site coordinates in metres. Drawing the concrete, roadway and
// contact shade in the same pass keeps them on grade without decal z-fighting.
const surface = /* glsl */ `
  #include <color_fragment>
  vec2 p = vMapUv;
  vec3 grit = texture2D(map, p / 4.7).rgb - 0.5;
  vec3 chips = texture2D(map, p / 18.1).rgb - 0.5;
  float grain = dot(grit, vec3(0.64, 0.52, 0.36)) + dot(chips, vec3(0.26, 0.43, 0.52));
  float swale = texture2D(map, p / 105.0).b - 0.5;
  diffuseColor.rgb *= max(0.24, 1.0 + grain + 0.59 * swale);

  // Use elevation as a texture axis on cliffs, where a top-down projection
  // would stretch a single sample across tens of metres of near-vertical rock.
  vec2 face = vec2(p.x - 0.47 * p.y, vRelief.x + 0.19 * p.x + 0.25 * p.y);
  vec3 cracks = texture2D(map, face * vec2(0.0071, 0.0043)).rgb - 0.5;
  vec3 bedding = texture2D(map, face * vec2(0.0019, 0.0061)).rgb - 0.5;
  float exposed = smoothstep(0.028, 0.59, 1.0 - vRelief.y);
  float detail = dot(cracks, vec3(0.44, 0.58, 0.73)) + dot(bedding, vec3(0.33, 0.5, 0.51));
  diffuseColor.rgb *= max(0.18, 1.0 + exposed * detail);

  float footprint = clamp(max(fwidth(p.x), fwidth(p.y)), 0.003, 0.55);
  vec2 perimeter = abs(p + vec2(1.5, 5.0)) - vec2(22.5, 18.0);
  float edge = max(perimeter.x, perimeter.y);
  float drive = abs(p.x - 5.6 - 2.4 * smoothstep(2.0, 12.0, p.y) - 16.0 * smoothstep(15.0, 44.0, p.y));
  float road = max(drive - 2.4, -2.05 - p.y);
  float verge = min(edge - 0.85, road - 0.57) + grain * 0.74 + chips.b * 1.4;
  vec3 gravel = vec3(0.262, 0.248, 0.224) * max(0.25, 1.0 + grain * 0.9 + swale * 0.26);
  diffuseColor.rgb = mix(gravel, diffuseColor.rgb, smoothstep(-0.3, 0.63, verge));

  // Water stains, faded edge paint and a pair of well-travelled wheel paths.
  float tracks = 1.0 - smoothstep(0.09, 0.42, abs(drive - 0.84 + 0.09 * chips.b));
  vec3 asphalt = vec3(0.091, 0.096, 0.096) * (1.0 + grain * 0.78 - tracks * 0.23 + swale * 0.43);
  float line = 1.0 - smoothstep(0.022, 0.065 + footprint * 0.35, abs(drive - 2.15));
  float wear = smoothstep(-0.24, 0.35, 0.16 + grain + chips.b);
  asphalt += vec3(0.43, 0.41, 0.33) * wear * line * smoothstep(4.0, 7.0, p.y);
  diffuseColor.rgb = mix(asphalt, diffuseColor.rgb, smoothstep(-0.05, 0.1, road + grain * 0.13));

  vec2 office = abs(p - vec2(10.0, -7.0)) - vec2(6.14, 3.64);
  vec2 power = abs(p - vec2(12.0, 2.0)) - vec2(3.4, 1.95);
  float structures = min(max(office.x, office.y), max(power.x, power.y));
  float primary = distance(p, vec2(-5.0, 2.0)) - 3.45;
  float auxiliary = distance(p, vec2(-18.0, -13.0)) - 2.12;
  float dome = distance(p, vec2(0.0, -17.0)) - 3.8;
  float base = min(min(primary, auxiliary), min(dome, structures));
  float apron = min(base - 1.18, max(abs(p.x - 10.1) - 6.9, abs(p.y + 1.8) - 1.72));
  vec2 slab = 2.45 * (0.5 - abs(fract((p + 0.36) / 2.45) - 0.5));
  float seam = min(min(slab.x, slab.y), abs(apron));
  float joints = (1.0 - smoothstep(0.007, 0.021 + footprint, seam)) / (1.0 + 19.0 * footprint);
  vec3 cement = vec3(0.40, 0.39, 0.36) * (1.0 + grain * 0.45 + swale * 0.22 - 0.59 * joints);
  diffuseColor.rgb = mix(cement, diffuseColor.rgb, smoothstep(-0.018, 0.018 + footprint, apron));
  float ao = max(0.0, base + 0.038 * grit.g);
  diffuseColor.rgb *= 1.0 - 0.61 * exp(-ao * 5.2) - 0.17 * exp(-ao * 0.77);
  diffuseColor.rgb *= 1.0 - 0.15 * exp(-3.0 * abs(edge)) * smoothstep(2.7, 3.0, drive);
  float shade = texture2D(map, 0.5 + p / 256.0).a;
  diffuseColor.rgb *= mix(shade, 1.0, smoothstep(110.0, 124.0, max(abs(p.x), abs(p.y))));
`

function terrain(site: Site) {
  const map = aggregateMap()
  const material = new MeshLambertMaterial({ map, vertexColors: true })
  material.onBeforeCompile = shader => {
    const relief = 'varying vec2 vRelief;\n'
    shader.vertexShader = relief + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vRelief = vec2(position.y, normal.y);')
    shader.fragmentShader = relief + shader.fragmentShader.replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', surface)
      .replace('#include <fog_fragment>', haze)
  }
  const mesh = new Mesh(landGeometry(site), material)
  mesh.receiveShadow = true
  return { mesh, map }
}

function ocean() {
  const map = aggregateMap()
  map.repeat.set(48, 132)
  const material = new MeshStandardMaterial({
    color: 0x275972, roughness: 0.37, bumpMap: map, bumpScale: 0.24,
  })
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
      vec2 p = (vBumpMapUv / vec2(48., 132.) - 0.5) * vec2(6500., -6500.);
      float shore = max(p.y + 0.57 * p.x + 53., max(
        52. - length((p + vec2(163., 127.)) * vec2(0.52, 1.)),
        20. - length((p - vec2(17., -198.)) * vec2(0.66, 1.))));
      vec3 swell = texture2D(bumpMap, vBumpMapUv * vec2(0.48, 0.39)).rgb;
      vec3 chop = texture2D(bumpMap, vBumpMapUv + 0.06 * swell.gb).rgb;
      float wave = 0.54 * chop.g + 0.31 * swell.g + 0.15 * chop.b;
      float shoal = smoothstep(-34., 3., shore + (swell.b - 0.5) * 29.);
      float breaker = smoothstep(0.68 - shoal * 0.31, 0.91 - shoal * 0.29, wave);
      diffuseColor.rgb *= 0.23 + 0.57 * swell.b + 0.99 * wave;
      diffuseColor.rgb += vec3(0.06, 0.15, 0.14) * shoal;
      diffuseColor.rgb += breaker * vec3(0.53, 0.66, 0.71);
    `).replace('#include <fog_fragment>', haze)
  }
  const mesh = new Mesh(new PlaneGeometry(6500, 6500), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = seaLevel
  return mesh
}

// A small, mipmapped cutout keeps individual boughs visible along the skyline.
// The two intersecting cards are instanced for the entire forest.
function spruceMap() {
  const rand = randomStream(7296)
  const width = 128, height = 320
  const pixels = new Uint8Array(width * height * 4)
  function dab(x: number, y: number, radius: number, value: number) {
    for (let j = Math.floor(y - radius); j <= y + radius; j++) {
      for (let i = Math.floor(x - radius); i <= x + radius; i++) {
        if (i < 0 || j < 0 || i >= width || j >= height) continue
        if ((i - x) ** 2 + (j - y) ** 2 > radius ** 2) continue
        const k = (j * width + i) * 4
        pixels[k] = value * 0.70
        pixels[k + 1] = value
        pixels[k + 2] = value * 0.81
        pixels[k + 3] = 255
      }
    }
  }
  for (let i = 0; i < height; i++) dab(64, i, 3.8 - 3 * i / height, 54)
  for (let i = 0; i < 154; i++) {
    const t = i / 154, y = 44 + 271 * t
    const direction = i % 2 ? 1 : -1
    const span = (2 + 54 * Math.pow(1 - t, 0.83)) * (0.38 + rand() * 0.70)
    const droop = span * (rand() * 0.55 + 0.16 - 0.38 * t)
    const light = (52 + 49 * rand() + 25 * t) * (direction < 0 ? 1.15 : 0.93)
    for (let j = 0; j < span; j++) {
      const x = 64 + direction * j
      const tip = y - droop * Math.sin(j / span * 1.95)
      dab(x, tip, 1 + rand() * 1.9, light)
      const length = (0.4 + rand() * 0.6) * (13 - 9 * j / span)
      for (let k = 1; k < length; k++) dab(x + k * 0.35 * direction, tip - k, 1.3, light * (0.6 + rand() * 0.44))
    }
  }
  const map = mappedPixels(pixels, width, height)
  map.colorSpace = SRGBColorSpace
  return map
}

function tussock() {
  const rand = randomStream(98102)
  const vertices: number[] = [], colors: number[] = []
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, r = 0.29 * rand()
    const x = Math.sin(a), z = Math.cos(a)
    const reach = 0.2 + 1.8 * r
    vertices.push(x * r - z * 0.05, 0, z * r + x * 0.05, x * r + z * 0.05, 0, z * r - x * 0.05,
      x * reach, 0.32 + 0.64 * rand(), z * reach)
    colors.push(0.15, 0.11, 0.06, 0.28, 0.21, 0.16, 1.15, 1.1, 0.93)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(vertices), 3))
  geo.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  geo.computeVertexNormals()
  return geo
}

function boulder() {
  const geo = new DodecahedronGeometry(1)
  const p = geo.getAttribute('position'), n = geo.getAttribute('normal')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const scale = 1 + 0.21 * noise(x * 2.8 + y, z * 4.1)
    p.setXYZ(i, x * scale, y * scale, z * scale)
    n.setXYZ(i, n.getX(i) + x, n.getY(i) + y, n.getZ(i) + z)
  }
  geo.normalizeNormals()
  return geo
}

// Bake local contact shade into the spare channel of the mineral map. Trees
// beyond the compound shadow camera then cast soft, sun-oriented shadows.
function contact(map: DataTexture, x: number, z: number, radius: number) {
  const data = map.image.data!
  const cx = x + 127.5, cz = z + 127.5
  for (let j = Math.max(0, Math.floor(cz - radius)); j <= Math.min(255, cz + radius); j++) {
    for (let i = Math.max(0, Math.floor(cx - radius)); i <= Math.min(255, cx + radius); i++) {
      const shade = smooth(0, radius * radius, (i - cx) ** 2 + (j - cz) ** 2)
      const pixel = 4 * (j * 256 + i) + 3
      data[pixel] = Math.min(data[pixel], 99 + shade * 156)
    }
  }
}

// Sample the final triangles, including the coarse ones on slopes. Sampling
// the analytical height instead could leave roots floating above a hollow.
function scatter(site: Site, land: BufferGeometry, map: DataTexture, kind: 'spruce' | 'rock' | 'grass') {
  const tree = kind === 'spruce', rock = kind === 'rock'
  const count = tree ? 3200 : rock ? 690 : site === 'ridge' ? 850 : 1980
  const geo = tree ? new PlaneGeometry(1, 1).translate(0, 0.5, 0) : rock ? boulder() : tussock()
  const material = new MeshLambertMaterial({
    side: DoubleSide, map: tree ? spruceMap() : rock ? map : null, alphaTest: tree ? 0.29 : 0, vertexColors: kind === 'grass',
  })
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', haze)
    if (rock) shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', /* glsl */ `
      vec3 mineral = texture2D(map, vMapUv).rgb - 0.5;
      diffuseColor.rgb *= max(0.25, 1.0 + dot(mineral, vec3(0.31, 0.64, 0.88)));
    `)
  }
  const mesh = new InstancedMesh(geo, material, tree ? count * 2 : count)
  const dummy = new Object3D(), tint = new Color()
  const rand = randomStream(tree ? 2201 : rock ? 9228 : 7081)
  const positions = land.getAttribute('position').array
  const index = land.getIndex()!.array
  let drawn = 0
  for (let attempt = 0; attempt < count * 11 && drawn < mesh.count; attempt++) {
    const tri = Math.floor(rand() * index.length / 3) * 3
    const i = index[tri] * 3, j = index[tri + 1] * 3, k = index[tri + 2] * 3
    const a = rand(), b = rand() * (1 - a), c = 1 - a - b
    const x = positions[i] * a + positions[j] * b + positions[k] * c
    const z = positions[i + 2] * a + positions[j + 2] * b + positions[k + 2] * c
    const r = Math.sqrt(x * x + z * z)
    if (r > (tree ? 530 : rock ? 173 : 64) || (tree && r < 46)) continue
    const border = apronDistance(x, z)
    if (border < 0.9 || (z > 0 && driveDistance(x, z) < (tree ? 6 : 3.1))) continue
    const y = positions[i + 1] * a + positions[j + 1] * b + positions[k + 1] * c
    if (y < -4 || (rock && site === 'coast' && y > 6)) continue
    const patch = noise(x / 14, z / 17)
    if (!rock && patch + rand() * 0.6 < (tree ? -0.07 : 0.03)) continue

    let size: number
    if (tree) {
      size = 3.4 + rand() * 6.4 + 2.7 * patch
      const width = size * (0.47 + 0.36 * rand())
      dummy.scale.set(width, size, width)
      const warm = Math.min(1, rand() * 0.8 + patch * 0.2)
      tint.setRGB(0.94 + warm, 0.98 + warm * 0.16, 1.22 - 0.58 * warm).multiplyScalar(0.67 + 1.1 * rand())
      if (r < 134) {
        contact(map, x, z, width * 0.71)
        contact(map, x + size * 0.42, z - size * 0.35, width * 0.54)
      }
    } else if (rock) {
      size = Math.min(border * 0.35, 0.045 + rand() ** 3 * Math.max(0.5, r * 0.025))
      dummy.scale.set(size, size * (0.3 + rand() * 0.65), size * (0.66 + rand()))
      tint.setHex(site === 'ridge' ? 0xb47c55 : 0x777673).multiplyScalar(0.47 + rand() * 0.78)
      contact(map, x, z, size * 1.39)
    } else {
      size = 0.13 + rand() ** 2 * (site === 'coast' ? 0.59 : 0.36)
      dummy.scale.set(size, size, size)
      tint.setHex(site === 'ridge' ? 0xbba36b : site === 'coast' ? 0xadb451 : 0xb8a568)
        .multiplyScalar(0.58 + rand() * 0.76)
    }
    dummy.position.set(x, y - size * 0.032, z)
    dummy.rotation.set(rock ? rand() * 0.56 : 0, tau * rand(), tree ? (rand() - 0.5) * 0.13 : 0, 'YXZ')
    for (let side = 0; side < (tree ? 2 : 1); side++) {
      dummy.updateMatrix()
      mesh.setMatrixAt(drawn, dummy.matrix)
      mesh.setColorAt(drawn++, tint)
      dummy.rotation.y += Math.PI / 2
    }
  }
  mesh.count = drawn
  mesh.castShadow = rock
  mesh.receiveShadow = !tree
  return mesh
}

export function createGroundLandscape(site: Site): Group {
  const group = new Group()
  const { mesh, map } = terrain(site)
  group.add(mesh, scatter(site, mesh.geometry, map, 'rock'), scatter(site, mesh.geometry, map, 'grass'))
  if (site === 'north') group.add(scatter(site, mesh.geometry, map, 'spruce'))
  if (site === 'coast') group.add(ocean())
  return group
}
