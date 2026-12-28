import * as THREE from 'three';

export interface PigeonVoxelRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  torsoMesh: THREE.Mesh;
  headGroup: THREE.Group;
  wingLeftPivot: THREE.Group;
  wingRightPivot: THREE.Group;
  neckUniforms: { uTime: { value: number } };
  scanRingMat: THREE.MeshBasicMaterial;
  moteGeo: THREE.BufferGeometry;
  moteSeeds: Array<{ baseY: number; angle: number; radius: number; speed: number }>;
  flapSparklePoints: THREE.Points;
  flapSparkleMat: THREE.PointsMaterial;
  dispose: () => void;
}

function createPlumageTexture(withWingBars: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#92A2B4';
  ctx.fillRect(0, 0, 64, 64);

  let seed = withWingBars ? 41 : 17;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const n = rand();
      const shade = y > 46 ? -18 : y < 16 ? 12 : 0;
      const jitter = n > 0.72 ? 16 : n < 0.24 ? -16 : 0;
      const r = Math.max(70, Math.min(220, 148 + shade + jitter));
      const g = Math.max(82, Math.min(228, 162 + shade + jitter));
      const b = Math.max(96, Math.min(238, 180 + shade + jitter));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  if (withWingBars) {
    // Two iconic dark charcoal wing bars across lower-rear wing
    ctx.fillStyle = '#1E2736';
    ctx.fillRect(0, 34, 64, 6);
    ctx.fillRect(0, 45, 64, 6);
    // Darkened primary wingtips below the bars
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 53, 64, 11);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTailTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#374355';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = '#161D29';
  ctx.fillRect(0, 20, 32, 12);
  ctx.fillStyle = '#EEF4FA';
  ctx.fillRect(0, 0, 3, 28);
  ctx.fillRect(29, 0, 3, 28);
  ctx.fillRect(0, 28, 32, 2);

  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * FIX 6: Sculpted 0.70x Hi-Bit 3D Rock Pigeon Rig with Articulated Shoulder-Pivoted Wings!
 * - Total draw calls <= 15 (strictly 14 including scanline ring + ambient dust + 2 flap sparkles).
 * - Left and right wings (with dark double wing bars) are clean child THREE.Group pivots anchored
 *   accurately at the pigeon's shoulder joints so flapping lifts cleanly ~42-50° without detachment!
 */
export function buildPigeonVoxelRig(scene: THREE.Scene): PigeonVoxelRig {
  const root = new THREE.Group();
  // FIX 6: 30% smaller (0.70x) & centered harmoniously inside the 4:3 midnight blueprint grid
  root.scale.setScalar(0.7);
  scene.add(root);

  // Body sub-group allows joyful 2-voxel mini-hop off the cyan scanline during wing-flaps!
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const torsoTex = createPlumageTexture(false);
  const wingTex = createPlumageTexture(true);
  const tailTex = createTailTexture();

  const torsoMat = new THREE.MeshLambertMaterial({ map: torsoTex });
  const wingMat = new THREE.MeshLambertMaterial({ map: wingTex });
  const tailMat = new THREE.MeshLambertMaterial({ map: tailTex });
  const headMat = new THREE.MeshLambertMaterial({ color: 0x7a8ca0 });
  const beakMat = new THREE.MeshLambertMaterial({ color: 0x263140 });
  const cereMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
  const eyeIrisMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const eyePupilMat = new THREE.MeshBasicMaterial({ color: 0x090d14 });
  const coralFootMat = new THREE.MeshLambertMaterial({ color: 0xfb7185 });

  // 360° View-Dependent Magenta-Violet -> Emerald-Mint Iridescent Neck Band Shader
  const neckUniforms = { uTime: { value: 0 } };
  const neckMat = new THREE.ShaderMaterial({
    uniforms: neckUniforms,
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      precision mediump float;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        float ndv = clamp(dot(normalize(vNormalView), normalize(vViewDir)), 0.0, 1.0);
        float angleBand = fract(vUv.x * 1.6 + ndv * 0.85 + sin(uTime * 0.7) * 0.04);
        vec3 magenta = vec3(0.92, 0.36, 0.88);
        vec3 emerald = vec3(0.24, 0.94, 0.72);
        vec3 pearl   = vec3(0.84, 0.98, 0.94);

        vec3 col = mix(magenta, emerald, smoothstep(0.18, 0.62, ndv));
        col = mix(col, pearl, smoothstep(0.68, 0.96, ndv) * 0.72);
        float stripe = step(0.5, fract(vUv.y * 8.0 + angleBand)) * 0.08;
        float lit = 0.72 + 0.35 * max(0.0, vNormalView.y * 0.6 + 0.5);
        gl_FragColor = vec4(col * lit + stripe, 1.0);
      }
    `,
  });

  // (1) Plump egg-round keel torso
  const torsoGeo = new THREE.SphereGeometry(0.56, 16, 14);
  torsoGeo.scale(0.86, 0.86, 1.12);
  const torsoMesh = new THREE.Mesh(torsoGeo, torsoMat);
  torsoMesh.position.set(0, 0.67, 0.02);
  torsoMesh.rotation.x = -0.18;
  bodyGroup.add(torsoMesh);

  // (2) Iridescent Neck Band
  const neckGeo = new THREE.CylinderGeometry(0.23, 0.34, 0.34, 16, 4);
  const neckMesh = new THREE.Mesh(neckGeo, neckMat);
  neckMesh.position.set(0, 1.05, 0.24);
  neckMesh.rotation.x = 0.14;
  bodyGroup.add(neckMesh);

  // (3 & 4) Articulated Left & Right Wing Groups pivoted accurately at shoulder joints!
  // Placing the pivot at the upper shoulder joint (x=±0.28, y=0.88, z=0.06) ensures wings stay
  // 100% attached to the torso when fanning outward & lifting ~45° during "拍拍翼"!
  const wingGeo = new THREE.SphereGeometry(0.46, 12, 10);
  wingGeo.scale(0.36, 0.74, 1.18);

  const wingLeftPivot = new THREE.Group();
  wingLeftPivot.position.set(-0.27, 0.88, 0.05);
  bodyGroup.add(wingLeftPivot);

  const wingL = new THREE.Mesh(wingGeo, wingMat);
  // Offset below & slightly rear of shoulder pivot so folded rest pose hugs torso identically
  wingL.position.set(-0.09, -0.18, -0.13);
  wingL.rotation.set(-0.28, -0.14, 0.14);
  wingLeftPivot.add(wingL);

  const wingRightPivot = new THREE.Group();
  wingRightPivot.position.set(0.27, 0.88, 0.05);
  bodyGroup.add(wingRightPivot);

  const wingR = new THREE.Mesh(wingGeo, wingMat);
  wingR.position.set(0.09, -0.18, -0.13);
  wingR.rotation.set(-0.28, 0.14, -0.14);
  wingRightPivot.add(wingR);

  // (5) Fanned Dark Tail with White Edges
  const tailGeo = new THREE.BoxGeometry(0.46, 0.08, 0.64);
  const tailMesh = new THREE.Mesh(tailGeo, tailMat);
  tailMesh.position.set(0, 0.42, -0.62);
  tailMesh.rotation.x = -0.26;
  bodyGroup.add(tailMesh);

  // Head Pivot Group (micro head-bob on COO! & Tap)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.28, 0.27);
  bodyGroup.add(headGroup);

  // (6) Round Head
  const headGeo = new THREE.SphereGeometry(0.245, 14, 12);
  headGeo.scale(0.94, 0.96, 1.04);
  const headMesh = new THREE.Mesh(headGeo, headMat);
  headMesh.position.set(0, 0.05, 0);
  headGroup.add(headMesh);

  // (7 & 8) Dark Charcoal Beak + White Cere ("白鼻哥")
  const beakGeo = new THREE.ConeGeometry(0.068, 0.24, 8);
  beakGeo.rotateX(Math.PI / 2);
  const beakMesh = new THREE.Mesh(beakGeo, beakMat);
  beakMesh.position.set(0, 0.02, 0.31);
  headGroup.add(beakMesh);

  const cereGeo = new THREE.SphereGeometry(0.058, 10, 8);
  cereGeo.scale(1.15, 0.78, 0.9);
  const cereMesh = new THREE.Mesh(cereGeo, cereMat);
  cereMesh.position.set(0, 0.065, 0.24);
  headGroup.add(cereMesh);

  // (9 & 10) Bright Lateral Amber-Orange Eyes + Pupils (InstancedMesh = 2 draw calls)
  const irisGeo = new THREE.SphereGeometry(0.066, 10, 8);
  const irisInst = new THREE.InstancedMesh(irisGeo, eyeIrisMat, 2);
  const pupilGeo = new THREE.SphereGeometry(0.04, 8, 8);
  const pupilInst = new THREE.InstancedMesh(pupilGeo, eyePupilMat, 2);

  const dummy = new THREE.Object3D();
  [-1, 1].forEach((side, idx) => {
    dummy.position.set(side * 0.195, 0.095, 0.085);
    dummy.scale.set(0.75, 1, 1);
    dummy.updateMatrix();
    irisInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(side * 0.225, 0.095, 0.098);
    dummy.scale.set(0.72, 1, 1);
    dummy.updateMatrix();
    pupilInst.setMatrixAt(idx, dummy.matrix);
  });
  irisInst.instanceMatrix.needsUpdate = true;
  pupilInst.instanceMatrix.needsUpdate = true;
  headGroup.add(irisInst, pupilInst);

  // (11) Grounded Coral-Pink Legs & 3+1 Toes ("粉紅3+1趾") — 1 InstancedMesh draw call
  const footPartGeo = new THREE.BoxGeometry(1, 1, 1);
  const footMatrices: THREE.Matrix4[] = [];
  const pushFootBox = (pos: [number, number, number], scl: [number, number, number], rotY = 0) => {
    dummy.position.set(pos[0], pos[1], pos[2]);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(scl[0], scl[1], scl[2]);
    dummy.updateMatrix();
    footMatrices.push(dummy.matrix.clone());
  };

  [-0.13, 0.13].forEach((fx) => {
    pushFootBox([fx, 0.18, 0.03], [0.065, 0.3, 0.065], 0);
    pushFootBox([fx, 0.025, 0.14], [0.038, 0.048, 0.22], 0);
    pushFootBox([fx - 0.055, 0.025, 0.12], [0.035, 0.046, 0.19], -0.38);
    pushFootBox([fx + 0.055, 0.025, 0.12], [0.035, 0.046, 0.19], 0.38);
    pushFootBox([fx, 0.025, -0.06], [0.038, 0.046, 0.13], 0);
  });

  const feetInst = new THREE.InstancedMesh(footPartGeo, coralFootMat, footMatrices.length);
  footMatrices.forEach((m, i) => feetInst.setMatrixAt(i, m));
  feetInst.instanceMatrix.needsUpdate = true;
  bodyGroup.add(feetInst);

  // (12) Glowing Cyan Pixel Scanline Ring under grounded feet (scaled cleanly for 0.70x pigeon)
  const scanRingGeo = new THREE.RingGeometry(0.41, 0.465, 32);
  scanRingGeo.rotateX(-Math.PI / 2);
  const scanRingMat = new THREE.MeshBasicMaterial({
    color: 0x5ce1ff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });
  const scanRing = new THREE.Mesh(scanRingGeo, scanRingMat);
  scanRing.position.set(0, 0.002, 0.03);
  scene.add(scanRing);

  // (13) Floating Tiny Gold & Cyan Pixel Dust Motes
  const moteCount = 14;
  const motePositions = new Float32Array(moteCount * 3);
  const moteColors = new Float32Array(moteCount * 3);
  const moteSeeds: Array<{ baseY: number; angle: number; radius: number; speed: number }> = [];
  const goldC = new THREE.Color(0xfacc15);
  const cyanC = new THREE.Color(0x38bdf8);

  for (let i = 0; i < moteCount; i++) {
    const a = (i / moteCount) * Math.PI * 2;
    const rad = 0.78 + (i % 4) * 0.28;
    const by = 0.18 + ((i * 0.25) % 1.15);
    moteSeeds.push({ baseY: by, angle: a, radius: rad, speed: 0.35 + (i % 3) * 0.18 });
    motePositions[i * 3] = Math.cos(a) * rad;
    motePositions[i * 3 + 1] = by;
    motePositions[i * 3 + 2] = Math.sin(a) * rad;
    const c = i % 2 === 0 ? goldC : cyanC;
    moteColors[i * 3] = c.r;
    moteColors[i * 3 + 1] = c.g;
    moteColors[i * 3 + 2] = c.b;
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(moteColors, 3));
  const moteMat = new THREE.PointsMaterial({
    size: 0.05,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    sizeAttenuation: true,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  scene.add(motePoints);

  // (14) 2 Golden Pixel Sparkles emitted around wingtips during "拍一拍翼" (TOTAL = 14 draw calls <= 15!)
  const sparklePos = new Float32Array([-0.68, 1.05, 0.05, 0.68, 1.05, 0.05]);
  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePos, 3));
  const flapSparkleMat = new THREE.PointsMaterial({
    size: 0.09,
    color: 0xfde047,
    transparent: true,
    opacity: 0.0,
    sizeAttenuation: true,
  });
  const flapSparklePoints = new THREE.Points(sparkleGeo, flapSparkleMat);
  bodyGroup.add(flapSparklePoints);

  const dispose = () => {
    torsoGeo.dispose();
    neckGeo.dispose();
    wingGeo.dispose();
    tailGeo.dispose();
    headGeo.dispose();
    beakGeo.dispose();
    cereGeo.dispose();
    irisGeo.dispose();
    pupilGeo.dispose();
    footPartGeo.dispose();
    scanRingGeo.dispose();
    moteGeo.dispose();
    sparkleGeo.dispose();
    torsoTex.dispose();
    wingTex.dispose();
    tailTex.dispose();
    torsoMat.dispose();
    wingMat.dispose();
    tailMat.dispose();
    headMat.dispose();
    beakMat.dispose();
    cereMat.dispose();
    eyeIrisMat.dispose();
    eyePupilMat.dispose();
    coralFootMat.dispose();
    neckMat.dispose();
    scanRingMat.dispose();
    moteMat.dispose();
    flapSparkleMat.dispose();
  };

  return {
    root,
    bodyGroup,
    torsoMesh,
    headGroup,
    wingLeftPivot,
    wingRightPivot,
    neckUniforms,
    scanRingMat,
    moteGeo,
    moteSeeds,
    flapSparklePoints,
    flapSparkleMat,
    dispose,
  };
}
