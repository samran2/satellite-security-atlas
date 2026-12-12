import {
  BackSide, Color, DirectionalLight, FogExp2, Group, HemisphereLight, Mesh, MeshStandardMaterial,
  ShaderMaterial, SphereGeometry, Vector3,
} from 'three'
import type { Scene } from 'three'
import type { StationId } from '../domain/navigation.ts'
import { batchMeshes, box, cylinder } from './geometry.ts'

const climate = {
  north: { sky: 0x24649b, haze: 0xc3d7e4, sun: 0xffe6c6, density: 0.0007, clouds: 0.49, height: 29 },
  coast: { sky: 0x3e718c, haze: 0xd7e3e7, sun: 0xfff0d9, density: 0.00085, clouds: 0.403, height: 35 },
  ridge: { sky: 0x205d92, haze: 0xf1d3af, sun: 0xffdcaf, density: 0.00052, clouds: 0.63, height: 22 },
}

export function stationLight(scene: Scene, site: StationId, small: boolean) {
  const air = climate[site]
  const key = new DirectionalLight(air.sun, 3.35)
  key.position.set(-30, air.height, 25)
  key.castShadow = true
  const size = small ? 1024 : 2048
  key.shadow.mapSize.set(size, size)
  key.shadow.normalBias = 0.035
  key.shadow.bias = -0.00018
  key.shadow.radius = 1.65
  Object.assign(key.shadow.camera, { left: -33, right: 33, bottom: -31, top: 31, near: 0.4, far: 103 })
  key.shadow.camera.updateProjectionMatrix()
  const fill = new HemisphereLight(0xdceeff, site === 'ridge' ? 0xb5967e : 0x8c969d, 1.6)
  scene.fog = new FogExp2(air.haze, air.density)
  scene.background = new Color(air.haze)
  // Directions on a sky sphere projected onto a horizontal layer of clouds.
  const mat = new ShaderMaterial({
    uniforms: {
      zenith: { value: new Color(air.sky) }, horizon: { value: new Color(air.haze) },
      solar: { value: new Vector3().copy(key.position).normalize() }, cover: { value: air.clouds },
    },
    depthWrite: false, side: BackSide, toneMapped: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction=position;
        gl_Position=(projectionMatrix * vec4(mat3(viewMatrix)*position,1.)).xyww;
      }
    `,
    fragmentShader: `
      uniform vec3 zenith, horizon, solar;
      uniform float cover;
      varying vec3 direction;
      float hash(vec2 p) {
        vec3 p3=fract(vec3(p.xyx)*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float valueNoise(vec2 p) {
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
      }
      float layer(vec2 p){
        float n=0.,w=.52;
        for(int i=0;i<6;i++) {
          n+=w*valueNoise(p);
          p=mat2(1.76,-1.07,1.07,1.76)*p+13.17;
          w*=.49;
        }
        return n;
      }
      void main() {
        vec3 d=normalize(direction);
        float h=clamp(d.y,0.,1.), s=max(0.,dot(d,solar));
        vec3 color=mix(horizon,zenith,1.-exp(-4.4*h));
        if (d.y>0.) {
          vec2 uv=vec2(1.75,2.1)*d.xz/(h+.026);
          float detail=layer(uv);
          float cloud=smoothstep(cover,cover+.21,detail);
          float light=clamp(.97+2.7*(detail-layer(uv+.036*solar.xz))-.25*cloud,.52,1.04);
          color=mix(color,mix(horizon,vec3(1.,.992,.974)*light,.83),cloud*smoothstep(.02,.23,h));
        }
        color+=vec3(1.,.86,.68)*(.19*pow(s,7.)+.64*pow(s,240.)+1.3*smoothstep(.999960,.999995,s));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }
    `,
  })
  const sky = new Mesh(new SphereGeometry(1, 36, 24), mat)
  sky.frustumCulled = false
  sky.renderOrder = 20
  scene.add(key, fill, sky)
  return key
}

export function perimeter() {
  const fence = new Group()
  const steel = new MeshStandardMaterial({ color: 0x757d83, metalness: 0.42, roughness: 0.65 })
  const white = new MeshStandardMaterial({ color: 0xe9ecea })
  const amber = new MeshStandardMaterial({ color: 0xe67b26 })
  function edge(x: number, z: number, length: number, side = false) {
    const row = new Group()
    row.position.set(x, 0, z)
    if (side) row.rotation.y = Math.PI / 2
    const n = Math.ceil(length / 3)
    for (let i = 0; i <= n; i++) {
      const px = i * length / n
      cylinder(row, steel, [0.048, 0.055], 1.54, [px, 0.72, 0], 'y', 8)
      cylinder(row, white, [0.084, 0.115], 0.17, [px, 0.075, 0], 'y', 8)
    }
    for (const y of [0.24, 0.82, 1.4]) box(row, steel, [length, 0.025, 0.03], [length / 2, y, 0])
    fence.add(row)
  }
  edge(-24, -23, 45)
  edge(-24, 13, 36, true)
  edge(21, 13, 36, true)
  edge(-24, 13, 29)
  edge(11, 13, 10)
  for (const x of [5, 11]) {
    box(fence, white, [0.28, 1.4, 0.3], [x, 0.7, 13])
    for (const y of [0.71, 1.14]) box(fence, amber, [0.29, 0.2, 0.31], [x, y, 13])
  }
  return batchMeshes(fence)
}
