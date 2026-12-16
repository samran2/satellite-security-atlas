export const earthDetailShader = /* glsl */ `
uniform sampler2D earthDayTiles[8];
uniform vec4 observations;
uniform float comparisonEdge;
uniform float earthDayTileWeights[8];
uniform float earthTileAnisotropy;
uniform sampler2D terrainTiles[4];
uniform vec3 terrainLocations[4];

const float earthTileCore = 2048.0;
const float earthTileGutter = 4.0;
const float earthTileSize = earthTileCore + 2.0 * earthTileGutter;
const vec2 earthTileGrid = vec2(4.0, 2.0);

// A 4 x 4 cubic B-spline reconstructed with four bilinear reads. A single
// bilinear footprint leaves a visible kink at every source texel near nadir.
vec3 filteredDay(sampler2D map, vec2 uv, vec2 dx, vec2 dy) {
  vec2 size = vec2(textureSize(map, 0));
  vec2 sx = dx * size;
  vec2 sy = dy * size;
  float footprint = max(dot(sx, sx), dot(sy, sy));
  if (footprint >= 0.49) return textureGrad(map, uv, dx, dy).rgb;

  vec2 p = uv * size - 0.5;
  vec2 f = fract(p);
  vec2 g = 1.0 - f;
  vec2 w0 = g * g * g / 6.0;
  vec2 w3 = f * f * f / 6.0;
  vec2 left = w0 + (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0;
  vec2 a = (floor(p) + 0.5 - w0 / left) / size;
  vec2 b = (floor(p) + 1.5 + w3 / (1.0 - left)) / size;
  vec3 top = mix(textureLod(map, vec2(b.x, a.y), 0.0).rgb, textureLod(map, a, 0.0).rgb, left.x);
  vec3 bottom = mix(textureLod(map, b, 0.0).rgb, textureLod(map, vec2(a.x, b.y), 0.0).rgb, left.x);
  vec3 cubic = mix(bottom, top, left.y);
  if (footprint <= 0.0625) return cubic;
  return mix(cubic, textureGrad(map, uv, dx, dy).rgb, smoothstep(0.0625, 0.49, footprint));
}

vec3 sampleEarthTile(int tile, vec2 uv, vec2 uvDx, vec2 uvDy) {
  // WebGL requires each sampler array access to have a constant index.
  if (tile == 0) return filteredDay(earthDayTiles[0], uv, uvDx, uvDy);
  if (tile == 1) return filteredDay(earthDayTiles[1], uv, uvDx, uvDy);
  if (tile == 2) return filteredDay(earthDayTiles[2], uv, uvDx, uvDy);
  if (tile == 3) return filteredDay(earthDayTiles[3], uv, uvDx, uvDy);
  if (tile == 4) return filteredDay(earthDayTiles[4], uv, uvDx, uvDy);
  if (tile == 5) return filteredDay(earthDayTiles[5], uv, uvDx, uvDy);
  if (tile == 6) return filteredDay(earthDayTiles[6], uv, uvDx, uvDy);
  return filteredDay(earthDayTiles[7], uv, uvDx, uvDy);
}

ivec3 earthTileNeighbors(int row, int column, vec2 local) {
  int neighborColumn = (column + (local.x < 0.5 ? 3 : 1)) % 4;
  int neighborRow = clamp(row + (local.y < 0.5 ? 1 : -1), 0, 1);
  return ivec3(row * 4 + neighborColumn, neighborRow * 4 + column, neighborRow * 4 + neighborColumn);
}

float coherentTileWeight(int tile, ivec3 neighbors, vec2 inside) {
  float current = earthDayTileWeights[tile];
  // Neighbors use identical edge and corner weights even when their loads finish at
  // different times. This makes the transition to the globe-wide texture continuous.
  float sharedX = min(current, earthDayTileWeights[neighbors.x]);
  float sharedY = min(current, earthDayTileWeights[neighbors.y]);
  float sharedCorner = min(min(sharedX, sharedY), earthDayTileWeights[neighbors.z]);
  return mix(mix(sharedCorner, sharedY, inside.x), mix(sharedX, current, inside.x), inside.y);
}

vec3 sampleCoherentEarthTile(int tile, ivec3 neighbors, vec2 local, vec2 localDx, vec2 localDy) {
  const float coreRatio = earthTileCore / earthTileSize;
  vec2 tileUv = (vec2(earthTileGutter) + local * earthTileCore) / earthTileSize;
  vec2 dx = localDx * coreRatio;
  vec2 dy = localDy * coreRatio;
  vec2 nearEdge = 0.5 * (1.0 - smoothstep(vec2(0.0), vec2(2.0 / earthTileCore), min(local, 1.0 - local)));
  if (neighbors.y == tile) nearEdge.y = 0.0;
  // Only a two-texel seam needs neighbouring samples. Keep one call site
  // so software WebGL compilers don't inline the cubic filter four times.
  vec2 offset = mix(vec2(coreRatio), vec2(-coreRatio), step(vec2(0.5), local));
  ivec4 ids = ivec4(tile, neighbors);
  int taps = nearEdge.x + nearEdge.y > 0.0 ? 4 : 1;
  vec3 result = vec3(0.0);
  float amount = 0.0;
  for (int i = 0; i < taps; i++) {
    vec2 side = vec2(i % 2, i / 2);
    vec2 weights = mix(1.0 - nearEdge, nearEdge, side);
    float part = weights.x * weights.y;
    if (part > 0.0 && earthDayTileWeights[ids[i]] > 0.0) {
      result += part * sampleEarthTile(ids[i], tileUv + offset * side, dx, dy);
      amount += part;
    }
  }
  return result / amount;
}

#ifdef USE_OBSERVATIONS
// Visible-light mosaics can contain black swath gaps. Blend satellite
// coverage continuously, preferring the least oblique GOES observation.
float signalStrength(vec3 rgb) {
  return smoothstep(0.0015, 0.008, max(rgb.r, max(rgb.g, rgb.b)));
}

vec3 observationColour(vec2 uv, vec2 dx, vec2 dy, bool smoothClose) {
  vec3 base = textureGrad(earthMap, uv, dx, dy).rgb;
  vec4 mask = textureLod(earthDayTiles[4], uv, 0.0) * observations;
  if (observations.x > 0.0) {
    vec3 daily = smoothClose ? filteredDay(earthDayTiles[0], uv, dx, dy)
                             : textureGrad(earthDayTiles[0], uv, dx, dy).rgb;
    base = mix(base, daily, mask.x * signalStrength(daily));
  }
  if (observations.w > 0.0) {
    vec3 incoming = smoothClose ? filteredDay(earthDayTiles[3], uv, dx, dy)
                                : textureGrad(earthDayTiles[3], uv, dx, dy).rgb;
    base = mix(base, incoming, mask.w * signalStrength(incoming));
  }
  float longitude = (uv.x - 0.5) * 2.0 * PI;
  vec2 cosine = cos(longitude + radians(vec2(75.2, 137.0))) * cos((uv.y - 0.5) * PI);
  vec2 weight = smoothstep(vec2(0.28), vec2(0.58), cosine) * mask.yz;
  vec3 east = vec3(0.0), west = vec3(0.0);
  if (weight.x > 0.0) {
    east = smoothClose ? filteredDay(earthDayTiles[1], uv, dx, dy) : textureGrad(earthDayTiles[1], uv, dx, dy).rgb;
    weight.x *= signalStrength(east);
  }
  if (weight.y > 0.0) {
    west = smoothClose ? filteredDay(earthDayTiles[2], uv, dx, dy) : textureGrad(earthDayTiles[2], uv, dx, dy).rgb;
    weight.y *= signalStrength(west);
  }
  float useGeo = max(weight.x, weight.y);
  weight *= exp2(14.0 * (cosine - max(cosine.x, cosine.y)));
  vec3 geo = (weight.x * east + weight.y * west) / max(0.000001, weight.x + weight.y);
  return mix(base, geo, useGeo);
}

bool observing() { return screen.x >= comparisonEdge; }

vec3 cloudReference(vec2 uv, vec2 dx, vec2 dy) {
  if (observing()) return observationColour(uv, dx, dy, false);
  return textureGrad(earthMap, uv, dx, dy).rgb;
}

#else
bool observing() { return false; }
vec3 cloudReference(vec2 uv, vec2 dx, vec2 dy) {
  return textureGrad(earthMap, uv, dx, dy).rgb;
}
#endif

vec3 sampleEarthDay(vec2 uv, vec2 uvDx, vec2 uvDy) {
  #ifdef USE_OBSERVATIONS
  if (!observing()) return filteredDay(earthMap, uv, uvDx, uvDy);
  return observationColour(uv, uvDx, uvDy, true);
  #else
  vec2 inGrid = vec2(fract(uv.x), clamp(uv.y, 0.0, 1.0)) * earthTileGrid;
  ivec2 cell = ivec2(min(floor(inGrid), earthTileGrid - 1.0));
  int row = 1 - cell.y; // The assets are named north-to-south; texture V increases northwards.
  int tile = row * 4 + cell.x;
  float blend = earthDayTileWeights[tile];
  vec2 localDx = uvDx * earthTileGrid;
  vec2 localDy = uvDy * earthTileGrid;
  // Singular values of the UV Jacobian give the ellipse axes in texels per pixel.
  vec2 perpendicularDy = vec2(localDy.y, -localDy.x);
  float sumLength = length(localDx + perpendicularDy);
  float differenceLength = length(localDx - perpendicularDy);
  float major = 0.5 * earthTileCore * (sumLength + differenceLength);
  float minor = 0.5 * earthTileCore * abs(sumLength - differenceLength);
  // Within the sampler's available anisotropy, a long footprint can retain detail
  // across its narrow axis until it approaches the four-texel tile gutter.
  vec2 local = inGrid - vec2(cell);
  vec2 width = max(vec2(8.0 / earthTileCore), 2.0 * (abs(localDx) + abs(localDy)));
  vec2 inside = smoothstep(vec2(0.0), width, min(local, 1.0 - local));
  float footprint = mix(major, max(minor, major / earthTileAnisotropy), min(inside.x, inside.y));
  float fine = 1.0 - smoothstep(3.0, 8.0, footprint);

  ivec3 neighbors = earthTileNeighbors(row, cell.x, local);
  blend = coherentTileWeight(tile, neighbors, inside) * fine;
  vec3 base = vec3(0.0);
  if (blend < 1.0) base = filteredDay(earthMap, uv, uvDx, uvDy);
  if (blend <= 0.0) return base;
  vec3 detail = sampleCoherentEarthTile(tile, neighbors, local, localDx, localDy);
  return mix(base, detail, blend);
  #endif
}

// The two NASA products are from different dates. Transfer only short-scale
// relief and coastline contrast from the finer one, retaining the colour,
// sea ice and cloud locations from the global composite.
vec3 terrainBand(sampler2D map, vec2 local, vec2 dx, vec2 dy) {
  vec2 texel = (local * 1800.0 + 4.0) / 1808.0;
  vec3 fine = filteredDay(map, texel, dx, dy);
  vec3 coarse = textureLod(map, texel, 2.15).rgb;
  return clamp((fine - coarse) / (0.043 + coarse), vec3(-0.74), vec3(1.05));
}

vec3 resolveTerrain(vec3 albedo, vec2 uv, vec2 dx, vec2 dy, float viewCosine) {
  if (viewCosine <= 0.04 || (terrainLocations[0].z + terrainLocations[1].z
      + terrainLocations[2].z + terrainLocations[3].z) <= 0.0) return albedo;
  const vec2 grid = vec2(12.0, 6.0);
  vec2 cell = vec2(fract(uv.x), clamp(uv.y, 0.0, 1.0)) * grid;
  vec2 tile = min(floor(cell), grid - 1.0);
  vec2 local = cell - tile;
  int slot = -1;
  float weight = 0.0;
  for (int i = 0; i < 4; i++) {
    if (all(equal(tile, terrainLocations[i].xy)) && terrainLocations[i].z > 0.0) {
      slot = i;
      weight = terrainLocations[i].z;
    }
  }
  if (slot < 0) return albedo;
  vec2 tx = dx * grid * (1800.0 / 1808.0);
  vec2 ty = dy * grid * (1800.0 / 1808.0);
  vec2 orthogonal = vec2(ty.y, -ty.x);
  float a = length(tx + orthogonal);
  float b = length(tx - orthogonal);
  float major = 904.0 * (a + b);
  float minor = 904.0 * abs(a - b);
  float footprint = max(minor, major / earthTileAnisotropy);
  weight *= (1.0 - smoothstep(1.0, 3.5, footprint)) * smoothstep(0.04, 0.20, viewCosine);
  // Fade the high-frequency residual itself at the edge, including while
  // a neighbour is absent. The lower-frequency globe is continuous beneath it.
  vec2 border = min(local, 1.0 - local) * 1800.0;
  weight *= smoothstep(1.5, 10.0 + major, min(border.x, border.y));
  float neutral = min(albedo.r, min(albedo.g, albedo.b));
  float colour = max(albedo.r, max(albedo.g, albedo.b)) - neutral;
  float cloud = smoothstep(0.045, 0.31, neutral) * (1.0 - smoothstep(0.06, 0.21, colour));
  weight *= 1.0 - cloud;
  if (weight <= 0.0) return albedo;
  vec3 band;
  if (slot == 0) band = terrainBand(terrainTiles[0], local, tx, ty);
  else if (slot == 1) band = terrainBand(terrainTiles[1], local, tx, ty);
  else if (slot == 2) band = terrainBand(terrainTiles[2], local, tx, ty);
  else band = terrainBand(terrainTiles[3], local, tx, ty);
  float relief = dot(band, vec3(0.32, 0.55, 0.13));
  return clamp(albedo * (1.0 + weight * (0.93 * relief + 0.27 * band)), 0.0, 1.0);
}
`
