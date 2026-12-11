export const earthDetailShader = /* glsl */ `
uniform sampler2D earthDayTiles[8];
uniform float earthDayTileWeights[8];
uniform float earthTileAnisotropy;

const float earthTileCore = 2048.0;
const float earthTileGutter = 4.0;
const float earthTileSize = earthTileCore + 2.0 * earthTileGutter;
const vec2 earthTileGrid = vec2(4.0, 2.0);

vec3 sampleEarthTile(int tile, vec2 uv, vec2 uvDx, vec2 uvDy) {
  // WebGL requires each sampler array access to have a constant index.
  if (tile == 0) return textureGrad(earthDayTiles[0], uv, uvDx, uvDy).rgb;
  if (tile == 1) return textureGrad(earthDayTiles[1], uv, uvDx, uvDy).rgb;
  if (tile == 2) return textureGrad(earthDayTiles[2], uv, uvDx, uvDy).rgb;
  if (tile == 3) return textureGrad(earthDayTiles[3], uv, uvDx, uvDy).rgb;
  if (tile == 4) return textureGrad(earthDayTiles[4], uv, uvDx, uvDy).rgb;
  if (tile == 5) return textureGrad(earthDayTiles[5], uv, uvDx, uvDy).rgb;
  if (tile == 6) return textureGrad(earthDayTiles[6], uv, uvDx, uvDy).rgb;
  return textureGrad(earthDayTiles[7], uv, uvDx, uvDy).rgb;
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
  vec3 center = sampleEarthTile(tile, tileUv, dx, dy);
  vec2 nearEdge = 0.5 * (1.0 - smoothstep(vec2(0.0), vec2(2.0 / earthTileCore), min(local, 1.0 - local)));
  if (neighbors.y == tile) nearEdge.y = 0.0;
  if (nearEdge.x + nearEdge.y <= 0.0) return center;

  // Tiles are encoded independently. Blend their same-location gutter samples across
  // the seam so slight compression differences do not form a hard line.
  vec2 offset = mix(vec2(coreRatio), vec2(-coreRatio), step(vec2(0.5), local));
  float amount = (1.0 - nearEdge.x) * (1.0 - nearEdge.y);
  vec3 result = center * amount;
  if (nearEdge.x > 0.0 && earthDayTileWeights[neighbors.x] > 0.0) {
    float part = nearEdge.x * (1.0 - nearEdge.y);
    result += part * sampleEarthTile(neighbors.x, tileUv + vec2(offset.x, 0.0), dx, dy);
    amount += part;
  }
  if (nearEdge.y > 0.0 && earthDayTileWeights[neighbors.y] > 0.0) {
    float part = (1.0 - nearEdge.x) * nearEdge.y;
    result += part * sampleEarthTile(neighbors.y, tileUv + vec2(0.0, offset.y), dx, dy);
    amount += part;
  }
  if (nearEdge.x * nearEdge.y > 0.0 && earthDayTileWeights[neighbors.z] > 0.0) {
    float part = nearEdge.x * nearEdge.y;
    result += part * sampleEarthTile(neighbors.z, tileUv + offset, dx, dy);
    amount += part;
  }
  return result / amount;
}

vec3 sampleEarthDay(vec2 uv, vec2 uvDx, vec2 uvDy) {
  vec2 inGrid = vec2(fract(uv.x), clamp(uv.y, 0.0, 1.0)) * earthTileGrid;
  ivec2 cell = ivec2(min(floor(inGrid), earthTileGrid - 1.0));
  int row = 1 - cell.y; // The assets are named north-to-south; texture V increases northwards.
  int tile = row * 4 + cell.x;
  float blend = earthDayTileWeights[tile];
  if (blend <= 0.0) return textureGrad(earthMap, uv, uvDx, uvDy).rgb;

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
  if (fine <= 0.0) return textureGrad(earthMap, uv, uvDx, uvDy).rgb;

  ivec3 neighbors = earthTileNeighbors(row, cell.x, local);
  blend = coherentTileWeight(tile, neighbors, inside) * fine;
  if (blend <= 0.0) return textureGrad(earthMap, uv, uvDx, uvDy).rgb;
  vec3 detail = sampleCoherentEarthTile(tile, neighbors, local, localDx, localDy);
  if (blend >= 1.0) return detail;
  return mix(textureGrad(earthMap, uv, uvDx, uvDy).rgb, detail, blend);
}
`
