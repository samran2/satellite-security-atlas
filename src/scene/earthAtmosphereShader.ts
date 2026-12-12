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
  return space * viewTransmission + scatteredLight(column, incoming, ray, viewTransmission);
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
  vec3 east = normalize(vec3(point.z, 0.0, -point.x));
  vec2 light = vec2(dot(east, sunlight), dot(cross(point, east), sunlight));
  vec2 slope = a.gb * mat2(0.8, 0.6, -0.6, 0.8) + b.gb * mat2(0.31, -0.46, 0.46, 0.31);
  return clamp(0.75 * a.r + 0.36 * b.r + 0.92 * dot(slope, light), -0.48, 0.48);
}

vec3 earthSurface(vec3 point, vec3 ray, float distance, vec3 rayDx, vec3 rayDy) {
  float longitude = atan(-point.z, point.x) - greenwich;
  float latitude = asin(clamp(point.y, -1.0, 1.0));
  vec2 uv = vec2(longitude / (2.0 * PI), latitude / PI) + 0.5;
  vec2 uvDx = equirectangularGradient(point, ray, distance, rayDx);
  vec2 uvDy = equirectangularGradient(point, ray, distance, rayDy);
  vec3 albedo = sampleEarthDay(uv, uvDx, uvDy);
  float solarCosine = dot(point, sunlight);
  float viewCosine = max(0.0, dot(point, -ray));
  vec2 column = outwardColumn(1.0, viewCosine);
  vec3 viewTransmission = transmittance(column);
  // The day texture remains the terrain's reflectance. Diffuse twilight fades into the unlit surface.
  float diffuse = smoothstep(-0.15, 0.27, solarCosine);
  vec3 ambient = vec3(0.0014) + vec3(0.074, 0.084, 0.101) * diffuse;
  vec3 surfaceSun = 1.65 * solarBeam(point);
  vec3 direct = max(solarCosine, 0.0) * surfaceSun;
  vec3 surfaceIrradiance = (ambient + direct) * viewTransmission;
  // Blue Marble is already color-balanced. Preserve the column's luminance without
  // applying a second strong white balance to daylit terrain and cloud albedo.
  float brightness = dot(surfaceIrradiance, vec3(0.2126, 0.7152, 0.0722));
  float daylightBalance = 0.95 * smoothstep(0.085, 0.37, solarCosine);
  vec3 surfaceColor = albedo * mix(surfaceIrradiance, vec3(brightness), daylightBalance);
  float neutralAlbedo = min(min(albedo.r, albedo.g), albedo.b);
  float cover = smoothstep(0.027, 0.20, neutralAlbedo)
    * (1.0 - smoothstep(0.78, 0.95, abs(point.y)))
    * smoothstep(0.04, 0.21, viewCosine) * smoothstep(0.0, 0.12, solarCosine);
  if (cover > 0.0) {
    float chroma = max(max(albedo.r, albedo.g), albedo.b) - neutralAlbedo;
    cover *= 1.0 - smoothstep(0.075, 0.32, chroma);
    float edgeLight = 1.0 - smoothstep(0.15, 0.78, neutralAlbedo);
    surfaceColor *= 1.0 + cover * (0.85 + 0.85 * edgeLight) * cloudShading(point, uv, uvDx, uvDy);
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
      float waterCoverage = textureGrad(waterMask, uv, uvDx, uvDy).r;
      // The observed composite already includes clouds and sea ice. Use the
      // weakest linear-light channel to estimate how much open water is visible.
      float clearWater = waterCoverage * (1.0 - smoothstep(0.016, 0.30, neutralAlbedo));
      surfaceColor += clearWater * glint * surfaceSun * viewTransmission;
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
  return surfaceColor + airlight;
}
`
