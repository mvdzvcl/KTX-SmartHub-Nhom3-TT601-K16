import * as THREE from 'three';

export type CtechSceneMode = 'ai_glb' | 'room';
export type CtechLightingMood = 'day' | 'sunset' | 'night';

export interface SceneBuildResult {
  interactables: THREE.Object3D[];
  animatedFans: THREE.Object3D[];
  beaconGroup?: THREE.Object3D;
  emissiveNightMaterials: Array<{
    mat: THREE.MeshStandardMaterial;
    dayIntensity: number;
    sunsetIntensity: number;
    nightIntensity: number;
  }>;
  disposables: Array<{ dispose: () => void }>;
}

function createTracker() {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  return { disposables, track };
}

/**
 * Lightweight architectural stage for the full Blender 3D CTECH Tòa N02 Campus Diorama (.glb).
 * Since the sculpted gold-trimmed pedestal, Quảng trường Hoa Sen, asphalt road, crosswalk,
 * benches & trees are now built directly inside Blender (`ctech-n02-ai.glb`), this stage
 * only adds the gentle floating student locator beacon cleanly above the twin star roofs.
 */
export function buildAiGlbDioramaStage(
  scene: THREE.Scene,
  mood: CtechLightingMood
): SceneBuildResult {
  const { disposables, track } = createTracker();
  const interactables: THREE.Object3D[] = [];
  const animatedFans: THREE.Object3D[] = [];
  const emissiveNightMaterials: SceneBuildResult['emissiveNightMaterials'] = [];

  const root = new THREE.Group();
  scene.add(root);

  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(0, 6.25, 0);
  beaconGroup.userData.baseY = 6.25;

  const gemIntensity = mood === 'night' ? 2.0 : mood === 'sunset' ? 1.25 : 0.7;
  const haloIntensity = mood === 'night' ? 1.6 : mood === 'sunset' ? 1.0 : 0.5;

  const beaconGemGeo = track(new THREE.OctahedronGeometry(0.32, 0));
  const beaconGemMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: gemIntensity,
      roughness: 0.18,
      metalness: 0.3,
    })
  );
  emissiveNightMaterials.push({
    mat: beaconGemMat,
    dayIntensity: 0.7,
    sunsetIntensity: 1.25,
    nightIntensity: 2.0,
  });
  const beaconGem = new THREE.Mesh(beaconGemGeo, beaconGemMat);

  const beaconHaloGeo = track(new THREE.TorusGeometry(0.56, 0.034, 12, 36));
  const beaconHaloMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xfacc15,
      emissiveIntensity: haloIntensity,
      roughness: 0.25,
    })
  );
  emissiveNightMaterials.push({
    mat: beaconHaloMat,
    dayIntensity: 0.5,
    sunsetIntensity: 1.0,
    nightIntensity: 1.6,
  });
  const beaconHalo = new THREE.Mesh(beaconHaloGeo, beaconHaloMat);
  beaconHalo.rotation.x = Math.PI / 2;

  beaconGroup.add(beaconGem, beaconHalo);
  root.add(beaconGroup);

  return {
    interactables,
    animatedFans,
    beaconGroup,
    emissiveNightMaterials,
    disposables,
  };
}

/**
 * Clean architectural studio floor stage for our Blender 3D Cutaway 8-Bed Dorm Room (.glb)
 */
export function buildRoomBlenderStage(
  scene: THREE.Scene,
  mood: CtechLightingMood
): SceneBuildResult {
  const { disposables, track } = createTracker();
  const interactables: THREE.Object3D[] = [];
  const animatedFans: THREE.Object3D[] = [];
  const emissiveNightMaterials: SceneBuildResult['emissiveNightMaterials'] = [];

  const root = new THREE.Group();
  scene.add(root);

  const discGeo = track(new THREE.CylinderGeometry(6.8, 7.1, 0.16, 48));
  const discMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b2a1e,
      roughness: 0.78,
      metalness: 0.1,
    })
  );
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.y = -0.14;
  disc.receiveShadow = true;
  root.add(disc);

  const ringI = mood === 'night' ? 1.85 : mood === 'sunset' ? 1.1 : 0.45;
  const ringGeo = track(new THREE.TorusGeometry(6.85, 0.045, 12, 72));
  const ringMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: ringI,
      roughness: 0.28,
    })
  );
  emissiveNightMaterials.push({
    mat: ringMat,
    dayIntensity: 0.45,
    sunsetIntensity: 1.1,
    nightIntensity: 1.85,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.05;
  root.add(ring);

  return {
    interactables,
    animatedFans,
    emissiveNightMaterials,
    disposables,
  };
}

/**
 * 3-Mood High-Res Panoramic Atmospheric Sky Dome (1024x512):
 * - 'day': Sunlit azure sky with glowing sun halo & soft volumetric cumulus clouds
 * - 'sunset': Dramatic Golden Hour amber-coral-indigo twilight with backlit clouds
 * - 'night': Deep starry sapphire sky with luminous moon halo & subtle emerald aurora
 */
export function createAtmosphericSkyDome(scene: THREE.Scene, initialMood: CtechLightingMood) {
  const drawSky = (mood: CtechLightingMood): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 512);

    if (mood === 'night') {
      grad.addColorStop(0.0, '#010510');
      grad.addColorStop(0.32, '#041126');
      grad.addColorStop(0.58, '#082338');
      grad.addColorStop(0.80, '#07241e');
      grad.addColorStop(1.0, '#030e12');
    } else if (mood === 'sunset') {
      grad.addColorStop(0.0, '#16244f');
      grad.addColorStop(0.24, '#473668');
      grad.addColorStop(0.46, '#a94f56');
      grad.addColorStop(0.65, '#eb8c47');
      grad.addColorStop(0.82, '#fdcf8b');
      grad.addColorStop(1.0, '#e3b380');
    } else {
      grad.addColorStop(0.0, '#1f62ad');
      grad.addColorStop(0.32, '#5ca8e8');
      grad.addColorStop(0.60, '#bfe0fa');
      grad.addColorStop(0.82, '#eaf6f3');
      grad.addColorStop(1.0, '#cfe5dc');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    if (mood === 'night') {
      // Subtle emerald-teal aurora band across upper horizon
      const aurora = ctx.createRadialGradient(540, 235, 30, 540, 235, 380);
      aurora.addColorStop(0.0, 'rgba(16, 185, 129, 0.22)');
      aurora.addColorStop(0.5, 'rgba(56, 189, 248, 0.08)');
      aurora.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aurora;
      ctx.fillRect(0, 80, 1024, 280);

      // Soft luminous moon glow
      const moon = ctx.createRadialGradient(780, 145, 4, 780, 145, 58);
      moon.addColorStop(0.0, 'rgba(248, 250, 252, 0.92)');
      moon.addColorStop(0.22, 'rgba(224, 242, 254, 0.45)');
      moon.addColorStop(1.0, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = moon;
      ctx.beginPath();
      ctx.arc(780, 145, 58, 0, Math.PI * 2);
      ctx.fill();

      // Crisp multi-scale starfield
      for (let i = 0; i < 360; i++) {
        const sx = (i * 293.7 + 19) % 1024;
        const sy = (i * 89.3 + 7) % 256;
        const r = i % 11 === 0 ? 1.8 : i % 4 === 0 ? 1.15 : 0.75;
        ctx.fillStyle =
          i % 7 === 0
            ? 'rgba(167,243,208,0.92)'
            : i % 9 === 0
              ? 'rgba(254,240,138,0.85)'
              : 'rgba(241,245,249,0.78)';
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (mood === 'sunset') {
      // Glowing low Golden Hour sun disc
      const sunGlow = ctx.createRadialGradient(280, 278, 12, 280, 278, 195);
      sunGlow.addColorStop(0.0, 'rgba(255, 248, 220, 0.95)');
      sunGlow.addColorStop(0.25, 'rgba(255, 198, 118, 0.62)');
      sunGlow.addColorStop(0.6, 'rgba(249, 115, 72, 0.22)');
      sunGlow.addColorStop(1.0, 'rgba(249, 115, 72, 0)');
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(280, 278, 195, 0, Math.PI * 2);
      ctx.fill();

      // Layered sunlit twilight clouds
      for (let i = 0; i < 24; i++) {
        const cx = ((i * 191 + 40) % 980) + 22;
        const cy = 148 + ((i * 39) % 120);
        const rw = 58 + (i % 4) * 24;
        const rh = 9 + (i % 3) * 5;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 220, 170, 0.30)' : 'rgba(251, 146, 116, 0.22)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Warm sunlit sky disc
      const daySun = ctx.createRadialGradient(740, 148, 10, 740, 148, 150);
      daySun.addColorStop(0.0, 'rgba(255, 253, 240, 0.90)');
      daySun.addColorStop(0.3, 'rgba(255, 247, 214, 0.38)');
      daySun.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = daySun;
      ctx.beginPath();
      ctx.arc(740, 148, 150, 0, Math.PI * 2);
      ctx.fill();

      // Soft multi-puff sunlit cumulus clouds
      for (let i = 0; i < 22; i++) {
        const cx = ((i * 179 + 30) % 980) + 22;
        const cy = 128 + ((i * 41) % 118);
        const rw = 56 + (i % 4) * 20;
        const rh = 13 + (i % 3) * 5;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.beginPath();
        ctx.ellipse(cx + rw * 0.28, cy - rh * 0.45, rw * 0.58, rh * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  };

  const textures: Record<CtechLightingMood, THREE.CanvasTexture> = {
    day: drawSky('day'),
    sunset: drawSky('sunset'),
    night: drawSky('night'),
  };

  const geo = new THREE.SphereGeometry(105, 36, 22);
  const mat = new THREE.MeshBasicMaterial({
    map: textures[initialMood],
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh);

  return {
    mesh,
    setMood(mood: CtechLightingMood) {
      mat.map = textures[mood];
      mat.needsUpdate = true;
    },
    dispose() {
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
      textures.day.dispose();
      textures.sunset.dispose();
      textures.night.dispose();
    },
  };
}

/**
 * Lightweight GPU-friendly floating atmospheric particles (`THREE.Points`):
 * - 'day': whisper-soft sunlit pollen motes
 * - 'sunset': warm glowing Golden Hour dust motes
 * - 'night': magical drifting emerald & amber campus fireflies
 */
export function createAtmosphericParticles(
  scene: THREE.Scene,
  isRoom: boolean,
  initialMood: CtechLightingMood
) {
  const count = isRoom ? 42 : 96;
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const baseY = new Float32Array(count);

  const spreadX = isRoom ? 3.2 : 13.5;
  const spreadZ = isRoom ? 3.8 : 13.5;
  const minY = isRoom ? 0.5 : 0.45;
  const maxY = isRoom ? 2.85 : 6.4;

  for (let i = 0; i < count; i++) {
    // Deterministic pseudo-random distribution for clean visual balance
    const s1 = Math.sin(i * 12.9898 + 1.23) * 43758.5453;
    const s2 = Math.sin(i * 78.233 + 4.56) * 43758.5453;
    const s3 = Math.sin(i * 39.425 + 7.89) * 43758.5453;
    const rx = (s1 - Math.floor(s1)) * 2 - 1;
    const ry = s2 - Math.floor(s2);
    const rz = (s3 - Math.floor(s3)) * 2 - 1;

    positions[i * 3] = rx * spreadX;
    positions[i * 3 + 1] = minY + ry * (maxY - minY);
    positions[i * 3 + 2] = rz * spreadZ;
    baseY[i] = positions[i * 3 + 1];
    phases[i] = (i * 0.73) % (Math.PI * 2);
  }

  // Soft glowing radial sprite texture
  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = 64;
  spriteCanvas.height = 64;
  const sctx = spriteCanvas.getContext('2d')!;
  const rg = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  rg.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  rg.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  rg.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  sctx.fillStyle = rg;
  sctx.fillRect(0, 0, 64, 64);
  const spriteTex = new THREE.CanvasTexture(spriteCanvas);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const getMoodStyle = (mood: CtechLightingMood) => {
    if (mood === 'night') {
      return { color: isRoom ? 0xfde68a : 0x6ee7b7, opacity: isRoom ? 0.42 : 0.85, size: isRoom ? 0.14 : 0.28 };
    }
    if (mood === 'sunset') {
      return { color: 0xffd28a, opacity: isRoom ? 0.36 : 0.62, size: isRoom ? 0.12 : 0.24 };
    }
    return { color: 0xffffff, opacity: isRoom ? 0.14 : 0.16, size: isRoom ? 0.09 : 0.17 };
  };

  const initStyle = getMoodStyle(initialMood);
  const mat = new THREE.PointsMaterial({
    map: spriteTex,
    color: initStyle.color,
    size: initStyle.size,
    transparent: true,
    opacity: initStyle.opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });

  const points = new THREE.Points(geo, mat);
  scene.add(points);

  return {
    setMood(mood: CtechLightingMood) {
      const st = getMoodStyle(mood);
      mat.color.setHex(st.color);
      mat.opacity = st.opacity;
      mat.size = st.size;
      mat.needsUpdate = true;
    },
    update(elapsed: number, dt: number) {
      points.rotation.y += dt * (isRoom ? 0.025 : 0.018);
      const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < count; i++) {
        const ph = phases[i];
        posAttr.setY(i, baseY[i] + Math.sin(elapsed * 1.15 + ph) * (isRoom ? 0.10 : 0.26));
      }
      posAttr.needsUpdate = true;
    },
    dispose() {
      scene.remove(points);
      geo.dispose();
      mat.dispose();
      spriteTex.dispose();
    },
  };
}
