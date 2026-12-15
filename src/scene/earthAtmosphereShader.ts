import { EARTH_RADIUS_KM } from './circularOrbit.ts'

export const earthAtmosphereShader = /* glsl */ `
// Integrate a spherical, exponential atmosphere in Earth-radius units.
const float atmosphereTop = 1.0 + 100.0 / ${EARTH_RADIUS_KM}.0;
const vec2 densityScale = vec2(8.0, 1.2) / ${EARTH_RADIUS_KM}.0;
const vec3 rayleighDepth = vec3(0.046, 0.108, 0.265);
const float aerosolDepth = 0.018;
const float aerosolExtinction = 1.12;
const float solarHalfAngle = 0.00465;

vec2 localDensity(float radius) {
  return exp(-max(radius - 1.0, 0.0) / densityScale);
}

vec2 outwardColumn(float radius, float cosine) {
  // Match a vertical column on-axis and the half-Gaussian column at the tangent.
  vec2 curvature = (8.0 / PI) * densityScale / radius;
  return localDensity(radius) * (2.0 / (cosine + sqrt(cosine * cosine + curvature)));
}

vec2 fullTangentColumn(float tangentRadius) {
  return localDensity(tangentRadius) * sqrt(2.0 * PI * tangentRadius / densityScale);
}

vec3 transmittance(vec2 column) {
  return exp(-rayleighDepth * column.x - aerosolDepth * aerosolExtinction * column.y);
}

vec3 solarBeam(vec3 point) {
  float radius = length(point);
  float solarProjection = dot(point, sunlight);
  float solarCosine = solarProjection / radius;
  float tangentRadiusSquared = radius * radius - solarProjection * solarProjection;
  float horizonCosine = -sqrt(max(1.0 - 1.0 / (radius * radius), 0.0));
  float visibleSun = smoothstep(horizonCosine - solarHalfAngle, horizonCosine + solarHalfAngle, solarCosine);
  if (visibleSun <= 0.0) return vec3(0.0);
  vec2 column = outwardColumn(radius, abs(solarCosine));
  if (solarCosine < 0.0) {
    float tangentRadius = sqrt(max(tangentRadiusSquared, 1.0));
    column = max(fullTangentColumn(tangentRadius) - column, vec2(0.0));
  }
  return transmittance(column) * visibleSun;
}

vec3 scatteredLight(vec2 column, vec3 incoming, vec3 ray, vec3 viewTransmission) {
  float cosine = clamp(dot(ray, sunlight), -1.0, 1.0);
  float molecularPhase = (3.0 / (16.0 * PI)) * (1.0 + cosine * cosine);
  const float anisotropy = 0.76;
  float aerosolAngle = inversesqrt(1.0 + anisotropy * anisotropy - 2.0 * anisotropy * cosine);
  float aerosolPhase = (1.0 - anisotropy * anisotropy) / (4.0 * PI)
    * aerosolAngle * aerosolAngle * aerosolAngle;
  vec3 molecular = rayleighDepth * column.x;
  float aerosol = aerosolDepth * column.y;
  vec3 extinction = molecular + aerosol * aerosolExtinction;
  vec3 phase = (molecular * molecularPhase + aerosol * aerosolPhase) / max(extinction, vec3(0.00001));
  // Diffuse sky fill approximates light scattered again along long slant paths.
  // Let the surviving red/green beam illuminate the blue end in twilight.
  vec3 loss = 1.0 - viewTransmission;
  float skylight = dot(incoming, vec3(0.23, 0.54, 0.23));
  vec3 diffuseSky = vec3(0.012, 0.048, 0.105) * skylight * loss.b;
  return loss * (1.65 * incoming * phase + diffuseSky);
}

vec3 nightAirglow(vec3 tangentPoint, float impactSquared, vec3 ray, vec3 farTransmission) {
  // An oxygen-emitting layer centered at 90 km, tapering to zero at 80 and 100 km.
  const float inner = 1.0 + 80.0 / ${EARTH_RADIUS_KM}.0;
  const float outer = atmosphereTop;
  float start = sqrt(max(inner * inner - impactSquared, 0.0));
  float end = sqrt(max(outer * outer - impactSquared, 0.0));
  float mid = 0.5 * (end + start);
  float halfSpan = 0.5 * (end - start);
  // Integrate the parabolic density along the actual spherical chord. It is
  // quartic in ray distance, so three-point Gauss–Legendre integration is exact.
  vec3 distances = mid + halfSpan * vec3(-0.77459667, 0.0, 0.77459667);
  vec3 layer = clamp((impactSquared - inner * inner + distances * distances) / (outer * outer - inner * inner), 0.0, 1.0);
  float column = halfSpan * dot(4.0 * layer * (1.0 - layer), vec3(5.0, 8.0, 5.0) / 9.0);
  float sunAtTangent = dot(tangentPoint, sunlight);
  float sunOffset = mid * dot(ray, sunlight);
  vec2 night = 1.0 - smoothstep(-0.16, 0.0, sunAtTangent + vec2(-sunOffset, sunOffset));
  // Near emission is above the dense lower atmosphere. Far emission passes
  // through it, and the solid Earth blocks it for surface-intersecting rays.
  return darkAdaptation * column * vec3(0.025, 0.109, 0.015) * (night.x + farTransmission * night.y);
}

vec3 atmosphericLimb(vec3 space, vec3 tangentPoint, float tangentRadiusSquared, vec3 ray) {
  if (tangentRadiusSquared >= atmosphereTop * atmosphereTop) return space;
  float tangentRadius = max(1.0, sqrt(tangentRadiusSquared));
  vec2 column = fullTangentColumn(tangentRadius);
  // The near half of the atmosphere also covers the far half. Resolve the two
  // source terms in viewing order, including their different twilight lighting.
  vec3 offset = ray * sqrt(tangentRadius * densityScale.x);
  vec3 halfTransmission = transmittance(0.5 * column);
  // At sea level this is the same near-side column length used by earthSurface.
  vec3 nearStep = sqrt(0.5 * PI) * offset;
  vec3 nearSun = mix(solarBeam(tangentPoint - 0.82 * nearStep), solarBeam(tangentPoint - 1.90 * nearStep),
    (1.0 - halfTransmission.g) * 0.56);
  vec3 farSun = mix(solarBeam(tangentPoint + 0.70 * offset), solarBeam(tangentPoint + 2.45 * offset), 0.12);
  vec3 incoming = (nearSun + halfTransmission * farSun) / (1.0 + halfTransmission);
  vec3 viewTransmission = halfTransmission * halfTransmission;
  vec3 limb = space * viewTransmission + scatteredLight(column, incoming, ray, viewTransmission);
  if (darkAdaptation > 0.0) limb += nightAirglow(tangentPoint, tangentRadiusSquared, ray, viewTransmission);
  return limb;
}

vec2 equirectangularGradient(vec3 point, vec3 ray, float distance, vec3 rayGradient) {
  // Differentiate the sphere intersection and then longitude/latitude. Sampling with this
  // gradient keeps the antimeridian's longitude jump out of mip and anisotropy selection.
  float grazing = max(-dot(point, ray), 0.0005);
  vec3 surfaceGradient = distance * (rayGradient + ray * (dot(point, rayGradient) / grazing));
  float equatorialRadiusSquared = max(dot(point.xz, point.xz), 0.00001);
  return vec2(
    (point.z * surfaceGradient.x - point.x * surfaceGradient.z) / (2.0 * PI * equatorialRadiusSquared),
    surfaceGradient.y * inversesqrt(equatorialRadiusSquared) / PI
  );
}

float oceanGlint(vec3 normal, vec3 ray, float sunCosine, float viewCosine) {
  // Only wave facets with this normal reflect the Sun toward the observer.
  vec3 bisector = sunlight - ray;
  float lengthSquared = dot(bisector, bisector);
  if (lengthSquared < 0.000001) return 0.0;
  vec3 facet = bisector * inversesqrt(lengthSquared);
  float normalCosine = clamp(dot(normal, facet), 0.0, 1.0);
  if (normalCosine < 0.82) return 0.0; // Slopes this steep have negligible probability.
  float cosineSquared = normalCosine * normalCosine;
  float slopeSquared = (1.0 - cosineSquared) / cosineSquared;
  // Isotropic Cox–Munk slopes for an illustrative 5 m/s surface wind.
  const float meanSquareSlope = 0.003 + 0.00512 * 5.0;
  float distribution = exp(-slopeSquared / meanSquareSlope) / (PI * meanSquareSlope * cosineSquared * cosineSquared);
  float incident = clamp(dot(sunlight, facet), 0.0001, 1.0);
  // Unpolarized air-to-water Fresnel reflectance and geometric wave masking.
  const float waterIndex = 1.333;
  float transmitted = sqrt(1.0 - (1.0 - incident * incident) / (waterIndex * waterIndex));
  float rs = (incident - waterIndex * transmitted) / (incident + waterIndex * transmitted);
  float rp = (waterIndex * incident - transmitted) / (waterIndex * incident + transmitted);
  float fresnel = 0.5 * (rs * rs + rp * rp);
  float masking = min(1.0, 2.0 * normalCosine * min(sunCosine, viewCosine) / incident);
  return distribution * fresnel * masking / (4.0 * max(viewCosine, 0.0001));
}

// The composite does not resolve cloud tops at orbital viewing distances.
// Layer two mip-filtered slopes in Earth-fixed coordinates, with whole turns
// around longitude so both samples agree across the date line.
float cloudShading(vec3 point, vec2 uv, vec2 dx, vec2 dy) {
  const mat2 coarse = mat2(51.0, 38.0, -19.0, 25.5);
  const mat2 fine = mat2(136.0, -203.0, 101.5, 68.0);
  vec3 a = textureGrad(cloudShape, coarse * uv, coarse * dx, coarse * dy).rgb - 0.5;
  vec3 b = textureGrad(cloudShape, fine * uv, fine * dx, fine * dy).rgb - 0.5;
  // Band-limited small-scale relief remains locked to the cloud field on zoom.
  const mat2 micro = mat2(447.0, 226.0, -113.0, 223.5);
  vec3 c = textureGrad(cloudShape, micro * uv, micro * dx, micro * dy).rgb - 0.5;
  vec3 east = vec3(point.z, 0.0, -point.x) * inversesqrt(max(dot(point.xz, point.xz), 0.000001));
  vec2 light = vec2(dot(east, sunlight), dot(cross(point, east), sunlight));
  vec2 slope = a.gb * mat2(0.8, 0.6, -0.6, 0.8) + b.gb * mat2(0.31, -0.46, 0.46, 0.31);
  slope += c.gb * mat2(0.31, 0.16, -0.16, 0.31);
  return clamp(0.64 * a.r + 0.52 * b.r + 0.28 * c.r + 1.18 * dot(slope, light), -0.44, 0.44);
}

const mat2 cloudCells = mat2(81.0, 49.0, -24.5, 40.5);

// Sub-grid cloud structure. The composite fixes the large-scale coverage.
// The detail texture encodes zero-mean contrasts measured in three MODIS
// cloud fields. Whole longitudinal turns keep the date line continuous.
vec3 cloudDetail(vec3 albedo, vec3 point, vec2 uv, vec2 dx, vec2 dy, vec2 parallax, float water, float amount) {
  float base = min(albedo.r, min(albedo.g, albedo.b));
  float chroma = max(albedo.r, max(albedo.g, albedo.b)) - base;
  float marine = smoothstep(0.65, 1.0, water);
  float landCloud = smoothstep(0.052, 0.21, base) * (1.0 - smoothstep(0.065, 0.21, chroma));
  float mask = mix(landCloud, smoothstep(0.003, 0.024, base), marine);
  if (mask * amount <= 0.0) return albedo;

  // Stretch the veil along a different axis and view it above the cell tops.
  // Both layers use Earth-fixed UVs, with separate mip footprints.
  const mat2 veil = mat2(23.0, -173.0, 16.0, 24.0);
  const mat2 filaments = mat2(159.0, -233.0, 116.5, 79.5);
  const mat2 wisps = mat2(501.0, 208.0, -104.0, 250.5);
  vec3 a = textureGrad(cloudShape, cloudCells * uv, cloudCells * dx, cloudCells * dy).rgb - 0.5;
  vec3 veilShape = textureGrad(cloudShape, veil * (uv + parallax), veil * dx, veil * dy).rgb - 0.5;
  vec3 b = textureGrad(cloudShape, filaments * uv, filaments * dx, filaments * dy).rgb - 0.5;
  vec3 c = textureGrad(cloudShape, wisps * uv, wisps * dx, wisps * dy).rgb - 0.5;

  float dense = smoothstep(0.08, 0.56, base);
  float layer = mix(0.82 * a.g + 0.65 * a.r, a.r, dense)
    + 0.56 * b.r + 0.42 * b.g + 0.32 * c.b + 0.20 * c.g;
  float thin = (1.0 - smoothstep(0.035, 0.19, base)) * marine;
  layer = mix(layer, 0.72 * veilShape.r + 0.48 * veilShape.b + 0.30 * layer, 0.55 * thin);
  vec3 east = normalize(vec3(point.z, 0.0, -point.x));
  vec2 light = vec2(dot(east, sunlight) / (2.0 * length(point.xz)), dot(cross(point, east), sunlight));
  vec2 stepSun = light * (1.1 / (PI * ${EARTH_RADIUS_KM}.0));
  vec3 upSun = textureGrad(cloudShape, cloudCells * (uv + stepSun), cloudCells * dx, cloudCells * dy).rgb - 0.5;
  vec3 downSun = textureGrad(cloudShape, cloudCells * (uv - stepSun), cloudCells * dx, cloudCells * dy).rgb - 0.5;
  float rim = mix(downSun.g - upSun.g, downSun.r - upSun.r, dense);
  float occlusion = max(0.0, mix(upSun.g - a.g, upSun.r - a.r, dense));

  // Low sunlight also resolves the much larger slopes of cloud banks.
  // Sample a softer octave to avoid outlining individual cells twice.
  vec2 stepBank = stepSun * 9.0;
  vec3 lit = cloudReference(uv + stepBank, dx, dy);
  vec3 lee = cloudReference(uv - stepBank, dx, dy);
  float sunward = min(lit.r, min(lit.g, lit.b));
  float leeward = min(lee.r, min(lee.g, lee.b));
  float slope = clamp((leeward - sunward) / (0.25 + base), -1.0, 1.0);
  float relief = smoothstep(0.025, 0.32, base) * (1.0 - smoothstep(0.4, 0.95, dot(point, sunlight)));
  float bank = relief * (0.53 * slope - 0.54 * max(0.0, sunward - base));
  // Vary optical thickness most at broken edges. Keep the unclouded
  // background and cap the highlights of optically thick cloud banks.
  float contrast = mix(3.65, 0.74, dense);
  float gain = exp2(clamp(contrast * layer + bank + 0.66 * rim - 0.64 * occlusion - 0.32 * (1.0 - dense), -3.6, 2.45));
  vec3 cloud = mix(vec3(max(0.0, base - 0.004)), max(albedo - vec3(0.004, 0.008, 0.037), 0.0), marine);
  vec3 changed = clamp(albedo + cloud * (gain - 1.0), 0.0, 1.0);
  float shade = amount * mask * clamp(occlusion + max(0.0, -bank), 0.0, 1.0);
  return mix(albedo, changed, amount * mask) * mix(vec3(1.0), vec3(0.74, 0.90, 1.06), shade);
}

vec3 earthSurface(vec3 point, vec3 ray, float distance, vec3 rayDx, vec3 rayDy) {
  float longitude = atan(-point.z, point.x) - greenwich;
  float latitude = asin(clamp(point.y, -1.0, 1.0));
  vec2 uv = vec2(longitude / (2.0 * PI), latitude / PI) + 0.5;
  vec2 uvDx = equirectangularGradient(point, ray, distance, rayDx);
  vec2 uvDy = equirectangularGradient(point, ray, distance, rayDy);
  float solarCosine = dot(point, sunlight);
  float viewCosine = max(0.0, dot(point, -ray));
  float waterCoverage = 0.0;
  if (waterMaskReady && solarCosine > 0.0) waterCoverage = textureGrad(waterMask, uv, uvDx, uvDy).r;
  // Intersect a representative 4 km cloud deck before the water surface.
  // Fade the displacement near shorelines and the limb, where the composite
  // cannot separate cloud from ground or resolve the far side of the deck.
  const float deck = 4.0 / ${EARTH_RADIUS_KM}.0;
  vec2 dayUv = uv;
  if (waterCoverage > 0.65 && viewCosine > 0.16 && abs(point.y) < 0.91 && solarCosine > 0.0) {
    float chord = sqrt(viewCosine * viewCosine + deck * (2.0 + deck)) - viewCosine;
    vec3 top = (point - ray * chord) / (1.0 + deck);
    vec2 delta = vec2((atan(-top.z, top.x) - greenwich - longitude) / (2.0 * PI),
                      (asin(top.y) - latitude) / PI);
    delta.x -= floor(delta.x + 0.5);
    float openSea = min(waterCoverage, textureGrad(waterMask, uv + delta, uvDx, uvDy).r);
    dayUv += delta * smoothstep(0.65, 1.0, openSea) * smoothstep(0.16, 0.45, viewCosine)
      * smoothstep(0.0, 0.14, solarCosine) * (1.0 - smoothstep(0.76, 0.91, abs(point.y)));
  }
  vec3 albedo = sampleEarthDay(dayUv, uvDx, uvDy);
  if (solarCosine > -0.05) albedo = resolveTerrain(albedo, uv, uvDx, uvDy, viewCosine);
  if (cloudDetailReady && solarCosine > 0.0 && abs(point.y) < 0.95) {
    vec2 sampleScale = vec2(8192.0, 4096.0);
    vec2 ax = uvDx * sampleScale;
    vec2 ay = uvDy * sampleScale;
    float major = max(length(ax), length(ay));
    float footprint = max(major / earthTileAnisotropy, abs(ax.x * ay.y - ax.y * ay.x) / max(major, 0.00001));
    float cloudAmount = (1.0 - smoothstep(0.45, 1.85, footprint)) * smoothstep(0.04, 0.25, viewCosine)
      * smoothstep(0.0, 0.12, solarCosine) * (1.0 - smoothstep(0.78, 0.95, abs(point.y)));
    albedo = cloudDetail(albedo, point, dayUv, uvDx, uvDy, dayUv - uv, waterCoverage, cloudAmount);
  }
  vec2 column = outwardColumn(1.0, viewCosine);
  vec3 viewTransmission = transmittance(column);
  // The day texture remains the terrain's reflectance. Diffuse twilight fades into the unlit surface.
  float diffuse = smoothstep(-0.15, 0.27, solarCosine);
  vec3 ambient = vec3(0.0014) + darkAdaptation * vec3(0.004, 0.006, 0.010)
    + vec3(0.074, 0.084, 0.101) * diffuse;
  vec3 surfaceSun = 1.65 * solarBeam(point);
  vec3 direct = max(solarCosine, 0.0) * surfaceSun;
  vec3 surfaceIrradiance = (ambient + direct) * viewTransmission;
  // Higher, bright cloud tops see the Sun through a shorter atmospheric
  // column. Model their illumination separately, including the first
  // sunlight just before the surface reaches the terminator.
  float neutralAlbedo = min(min(albedo.r, albedo.g), albedo.b);
  float chroma = max(max(albedo.r, albedo.g), albedo.b) - neutralAlbedo;
  float cloudTop = smoothstep(0.035, 0.36, neutralAlbedo) * (1.0 - smoothstep(0.065, 0.21, chroma))
    * (1.0 - smoothstep(0.76, 0.92, abs(point.y))) * smoothstep(0.045, 0.21, viewCosine)
    * smoothstep(-0.04, 0.04, solarCosine);
  if (cloudTop > 0.0) {
    vec3 incoming = solarBeam(point * (1.0 + deck));
    vec3 above = transmittance(outwardColumn(1.0 + deck, viewCosine));
    float exposure = 1.65 * max(0.0, solarCosine + 0.035);
    vec3 skyFill = vec3(0.024, 0.037, 0.066) * diffuse;
    vec3 elevated = (ambient + skyFill + exposure * incoming) * above;
    surfaceIrradiance = mix(surfaceIrradiance, elevated, 0.83 * cloudTop);
  }
  // Blue Marble is already color-balanced. Preserve the column's luminance without
  // applying a second strong white balance to daylit terrain and cloud albedo.
  float brightness = dot(surfaceIrradiance, vec3(0.2126, 0.7152, 0.0722));
  float daylightBalance = 0.95 * smoothstep(0.085, 0.37, solarCosine);
  vec3 surfaceColor = albedo * mix(surfaceIrradiance, vec3(brightness), daylightBalance);
  float photographicDay = smoothstep(0.12, 0.42, solarCosine) * smoothstep(0.08, 0.32, viewCosine);
  if (photographicDay > 0.0) {
    // The global composite skews violet over dark water. Balance those pixels
    // separately so shallow seas, desert tones, and cloud whites retain detail.
    float blueWater = waterCoverage * (1.0 - smoothstep(0.018, 0.21, neutralAlbedo))
      * smoothstep(0.0, 0.055, albedo.b - albedo.r);
    surfaceColor *= mix(vec3(1.0), vec3(0.68, 1.16, 0.93), photographicDay * blueWater);
    float dryLand = (1.0 - waterCoverage) * smoothstep(0.07, 0.30, albedo.r - albedo.b);
    surfaceColor *= mix(vec3(1.0), vec3(1.035, 0.97, 1.025), photographicDay * dryLand);
    if (portrait) surfaceColor *= mix(vec3(1.0), vec3(0.84, 0.76, 0.97), photographicDay * dryLand);
    float cloudWhite = cloudTop;
    float grey = dot(surfaceColor, vec3(0.2126, 0.7152, 0.0722));
    // Neutral sunlit tops, cooler light through thin maritime clouds.
    float marineCloud = smoothstep(0.52, 1.0, waterCoverage) * smoothstep(0.005, 0.065, neutralAlbedo);
    cloudWhite = max(cloudWhite, marineCloud);
    float thin = 1.0 - smoothstep(0.045, 0.45, neutralAlbedo);
    vec3 tint = mix(vec3(1.0, 1.015, 1.04), vec3(0.75, 0.99, 1.39), thin);
    vec3 whiteBalanced = (1.32 + 0.12 * thin) * mix(surfaceColor, grey * tint, 0.86);
    surfaceColor = mix(surfaceColor, whiteBalanced, photographicDay * cloudWhite);
  }
  float cover = smoothstep(0.027, 0.20, neutralAlbedo)
    * (1.0 - smoothstep(0.78, 0.95, abs(point.y)))
    * smoothstep(0.04, 0.21, viewCosine) * smoothstep(0.0, 0.12, solarCosine);
  if (!cloudDetailReady && cover > 0.0) {
    cover *= 1.0 - smoothstep(0.075, 0.32, chroma);
    float edgeLight = 1.0 - smoothstep(0.15, 0.78, neutralAlbedo);
    surfaceColor *= 1.0 + cover * (0.85 + 0.85 * edgeLight) * cloudShading(point, uv, uvDx, uvDy);
  }
  // Approximate cloud shadows with an offset along the local sun direction.
  // Limit the estimate to visibly neutral clouds above open water to avoid
  // casting shadows from hills, snow or bright deserts in the RGB composite.
  float cloudShadow = 0.0;
  if (waterCoverage > 0.4 && solarCosine > 0.065 && abs(point.y) < 0.91 && neutralAlbedo < 0.32) {
    vec3 east = normalize(vec3(point.z, 0.0, -point.x));
    vec2 localSun = vec2(dot(east, sunlight), dot(cross(point, east), sunlight));
    vec2 shift = localSun * (deck / (max(0.16, solarCosine) * PI));
    shift.x /= 2.0 * length(point.xz);
    vec3 overhead = observing() ? cloudReference(uv + shift, uvDx, uvDy) : filteredDay(earthMap, uv + shift, uvDx, uvDy);
    float white = min(overhead.r, min(overhead.g, overhead.b));
    // Classify the original colour before modulating cloud opacity.
    float grey = 1.0 - smoothstep(0.07, 0.18, max(overhead.r, max(overhead.g, overhead.b)) - white);
    if (cloudDetailReady) {
      float opacity = textureGrad(cloudShape, cloudCells * (uv + shift), 2.0 * cloudCells * uvDx, 2.0 * cloudCells * uvDy).g;
      white *= 0.5 + opacity;
    }
    cloudShadow = grey * smoothstep(0.03, 0.30, white - neutralAlbedo) * smoothstep(0.4, 1.0, waterCoverage)
      * (1.0 - smoothstep(0.085, 0.32, neutralAlbedo))
      * smoothstep(0.065, 0.23, solarCosine) * (1.0 - smoothstep(0.76, 0.91, abs(point.y)));
    surfaceColor *= 1.0 - vec3(0.60, 0.52, 0.40) * cloudShadow;
  }
  // Open the midtones in low daylight, preserving deep eclipse and the
  // physical brightness falloff at the limb. Compress only the highlights.
  float lowSun = smoothstep(-0.09, 0.06, solarCosine) * (1.0 - smoothstep(0.12, 0.68, solarCosine));
  surfaceColor *= 1.0 + 1.18 * lowSun;
  float peak = max(max(surfaceColor.r, surfaceColor.g), surfaceColor.b);
  if (peak > 0.70) surfaceColor *= (1.0 - 0.09 / (peak - 0.4)) / peak;
  if (waterMaskReady && solarCosine > 0.0 && viewCosine > 0.0 && neutralAlbedo < 0.30) {
    float glint = oceanGlint(point, ray, solarCosine, viewCosine);
    if (glint > 0.0) {
      // The observed composite already includes clouds and sea ice. Use the
      // weakest linear-light channel to estimate how much open water is visible.
      float clearWater = waterCoverage * (1.0 - smoothstep(0.016, 0.30, neutralAlbedo));
      surfaceColor += (1.0 - cloudShadow) * clearWater * glint * surfaceSun * viewTransmission;
    }
  }
  if (nightLightsReady && solarCosine < -0.035) {
    float darkness = 1.0 - smoothstep(-0.16, -0.035, solarCosine);
    // The daylight composite has clouds baked in. Bright neutral albedo approximates cloud veiling.
    float neutralCover = smoothstep(0.24, 0.68, neutralAlbedo);
    float emission = textureGrad(nightLights, uv, uvDx, uvDy).r * darkness * (1.0 - 0.72 * neutralCover);
    surfaceColor += vec3(0.21, 0.16, 0.112) * emission * viewTransmission;
  }
  // Evaluate sunlight within the near-side atmospheric column, above the surface.
  vec3 columnStep = ray * (densityScale.x * column.x);
  vec3 incoming = solarBeam(point - 0.82 * columnStep);
  if (viewCosine < 0.18) {
    float upperWeight = (1.0 - smoothstep(0.025, 0.18, viewCosine)) * (1.0 - viewTransmission.g) * 0.56;
    incoming = mix(incoming, solarBeam(point - 1.90 * columnStep), upperWeight);
  }
  vec3 airlight = scatteredLight(column, incoming, ray, viewTransmission);
  if (portrait) {
    float slant = (1.0 - smoothstep(0.05, 0.58, viewCosine)) * smoothstep(0.04, 0.35, solarCosine);
    airlight *= vec3(1.0) + slant * vec3(0.14, 0.32, 0.48);
  }
  if (darkAdaptation > 0.0) {
    vec3 tangentPoint = point + viewCosine * ray;
    airlight += nightAirglow(tangentPoint, dot(tangentPoint, tangentPoint), ray, vec3(0.0));
  }
  return surfaceColor + airlight;
}
`
