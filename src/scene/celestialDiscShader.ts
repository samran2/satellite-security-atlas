export const celestialDiscShader = /* glsl */ `
uniform int celestialCount;
uniform vec3 celestialDirection[9], celestialSunward[9], celestialColor[9];
uniform float celestialRadiusSine[9], celestialStrength[9];
uniform int celestialKind[9];
uniform float pixelAngle;

vec3 drawCelestialBodies(vec3 sky, vec3 ray) {
  float edgeWidth = max(pixelAngle * 0.5, 0.000001);
  float pointSigma = max(pixelAngle * 0.425, 0.000001);

  for (int i = 0; i < 9; i++) {
    if (i >= celestialCount) break;
    vec3 direction = celestialDirection[i];
    float alignment = dot(ray, direction);
    if (alignment <= 0.0) continue;

    vec3 transverse = cross(ray, direction);
    float separationSquared = dot(transverse, transverse);
    vec3 radiance = celestialColor[i] * celestialStrength[i];

    // Planet strengths already represent integrated apparent brightness.
    // Spread it over the point-spread function of one display pixel.
    if (celestialKind[i] == 2) {
      float pointDistanceSquared = separationSquared / (pointSigma * pointSigma);
      if (pointDistanceSquared < 12.25) sky += radiance * exp(-0.5 * pointDistanceSquared);
      continue;
    }

    float radius = celestialRadiusSine[i];
    float outerEdge = radius + edgeWidth;
    if (separationSquared >= outerEdge * outerEdge) continue;

    float coverage = 1.0 - smoothstep(max(0.0, radius - edgeWidth), outerEdge, sqrt(separationSquared));
    // The sphere center is one unit away. The sine of its angular radius
    // is its radius in these units.
    float chord = sqrt(max(0.0, radius * radius - separationSquared));
    vec3 surfaceNormal = normalize(ray * (alignment - chord) - direction);

    if (celestialKind[i] == 0) {
      float centerToLimb = max(0.0, dot(surfaceNormal, -ray));
      radiance *= 0.56 + 0.44 * centerToLimb;
    } else {
      float lunarDaylight = max(0.0, dot(surfaceNormal, celestialSunward[i]));
      radiance *= 0.008 + 0.992 * lunarDaylight;
    }
    // Farther objects were drawn first. The Moon remains opaque in shadow.
    sky = mix(sky, radiance, coverage);
  }
  return sky;
}
`
