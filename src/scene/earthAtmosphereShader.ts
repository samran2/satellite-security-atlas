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
  return 1.65 * incoming * (1.0 - viewTransmission) * phase;
}

vec3 atmosphericLimb(vec3 space, vec3 tangentPoint, float tangentRadiusSquared, vec3 ray) {
  if (tangentRadiusSquared >= atmosphereTop * atmosphereTop) return space;
  float tangentRadius = max(1.0, sqrt(tangentRadiusSquared));
  vec2 column = fullTangentColumn(tangentRadius);
  // Both halves of the tangent column can cross the edge of Earth's shadow. Include
  // the sparser, higher-altitude tails to avoid cutting off twilight at one height.
  vec3 offset = ray * sqrt(tangentRadius * densityScale.x);
  vec3 mainOffset = 0.70 * offset;
  vec3 highOffset = 2.45 * offset;
  vec3 incoming = 0.44 * (solarBeam(tangentPoint - mainOffset) + solarBeam(tangentPoint + mainOffset))
    + 0.06 * (solarBeam(tangentPoint - highOffset) + solarBeam(tangentPoint + highOffset));
  vec3 viewTransmission = transmittance(column);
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
