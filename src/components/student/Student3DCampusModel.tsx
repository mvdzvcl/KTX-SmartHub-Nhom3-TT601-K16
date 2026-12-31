import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Box,
  Camera,
  CheckCircle2,
  Loader2,
  MapPin,
  Moon,
  MousePointerClick,
  Sparkles,
  Sun,
  Sunrise,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { cn, formatCurrency } from '../../utils/format';
import { RadarPulseBadge } from './StudentFx';
import { ThreeUISpringToggle } from './ThreeUIShowcaseKit';
import {
  buildAiGlbDioramaStage,
  buildRoomBlenderStage,
  createAtmosphericParticles,
  createAtmosphericSkyDome,
  type CtechLightingMood,
  type CtechSceneMode,
  type SceneBuildResult,
} from './ctechN02Builders';

const CTECH_N02_BLENDER_GLB_URL = `${import.meta.env.BASE_URL}models/ctech-n02-ai.glb`;
const CTECH_N02_ROOM_GLB_URL = `${import.meta.env.BASE_URL}models/ctech-n02-room.glb`;

type GlbLoadState = 'idle' | 'loading' | 'ready' | 'error';
type CameraPresetKey = 'hero' | 'entrance' | 'aerial' | 'rear';

export interface CampusRoom3DItem {
  id: string;
  code: string;
  floor: number;
  capacity: number;
  occupied: number;
  pricePerMonth: number;
  status: 'available' | 'almost_full' | 'full' | 'maintenance';
}

export interface CampusBuilding3DInfo {
  id: string;
  code: string;
  name: string;
  floors: number;
  occupiedRooms: number;
  totalRooms: number;
  emptyBeds: number;
  rooms?: CampusRoom3DItem[];
}

interface Student3DCampusModelProps {
  buildings: CampusBuilding3DInfo[];
  myBuildingCode?: string;
  myRoomCode?: string;
  initialBed?: number;
  onBedChange?: (bed: number) => void;
  myFloor?: number;
  onSelectBuilding?: (buildingCode: string) => void;
  onOpenRoomsPage?: () => void;
  heightClassName?: string;
  compact?: boolean;
}

class ThreeCanvasBoundary extends Component<
  { children: React.ReactNode; fallback?: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <div className="flex h-full w-full items-center justify-center rounded-2xl bg-[#07142b] text-xs text-slate-300">
            Trình duyệt chưa hỗ trợ WebGL 3D.
          </div>
        )
      );
    }
    return this.props.children;
  }
}

interface CameraTargetState {
  theta: number;
  phi: number;
  radius: number;
  lookAt: THREE.Vector3;
}

function getCameraPresetForScene(
  mode: CtechSceneMode,
  preset: CameraPresetKey
): CameraTargetState {
  if (mode === 'room') {
    return {
      theta: 0.72,
      phi: 1.02,
      radius: 9.4,
      lookAt: new THREE.Vector3(0.0, 1.15, 0.0),
    };
  }

  // 'ai_glb' — 4 curated architectural camera presets around our full Blender 3D CTECH N02 Diorama
  if (preset === 'entrance') {
    return {
      theta: -0.26,
      phi: 1.24,
      radius: 13.6,
      lookAt: new THREE.Vector3(0.0, 1.65, 5.4),
    };
  }
  if (preset === 'aerial') {
    return {
      theta: 0.14,
      phi: 0.56,
      radius: 21.8,
      lookAt: new THREE.Vector3(0.0, 1.0, 0.2),
    };
  }
  if (preset === 'rear') {
    return {
      theta: 2.52,
      phi: 1.04,
      radius: 19.6,
      lookAt: new THREE.Vector3(0.0, 1.7, -1.2),
    };
  }
  // Default 'hero' — sweeping 3/4 architectural diorama angle keeping the entire CTECH Logo medallion cleanly above bottom pills!
  return {
    theta: 0.46,
    phi: 0.98,
    radius: 24.4,
    lookAt: new THREE.Vector3(0.0, 1.05, 1.4),
  };
}

interface RoomPin3DDescriptor {
  room: CampusRoom3DItem;
  isMyRoom: boolean;
  side: -1 | 1;
  slotIdx: number;
}

interface MoodLightingProfile {
  fogHex: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPosExt: [number, number, number];
  fillColor: number;
  fillIntensity: number;
  envActive: boolean;
  envIntensity: number;
  exposure: number;
  pointScale: number;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
}

function getLightingProfile(mood: CtechLightingMood): MoodLightingProfile {
  if (mood === 'night') {
    return {
      fogHex: 0x050e1f,
      fogDensity: 0.0052,
      hemiSky: 0x1e3a6e,
      hemiGround: 0x050b16,
      hemiIntensity: 0.16,
      sunColor: 0x5c90dd,
      sunIntensity: 0.28,
      sunPosExt: [18, 26, 16],
      fillColor: 0x0ea568,
      fillIntensity: 0.12,
      envActive: false,
      envIntensity: 0.06,
      exposure: 1.02,
      pointScale: 1.0,
      bloomStrength: 0.30,
      bloomRadius: 0.48,
      bloomThreshold: 1.20,
    };
  }
  if (mood === 'sunset') {
    return {
      fogHex: 0xd9926d,
      fogDensity: 0.0032,
      hemiSky: 0xffc088,
      hemiGround: 0x3b2c3d,
      hemiIntensity: 0.34,
      sunColor: 0xff9a44,
      sunIntensity: 1.95,
      sunPosExt: [-24, 11, 20], // Low dramatic Golden Hour sunset angle -> long sculptural shadows!
      fillColor: 0x8b7ec8,
      fillIntensity: 0.18,
      envActive: true,
      envIntensity: 0.24,
      exposure: 0.96,
      pointScale: 0.38,
      bloomStrength: 0.15,
      bloomRadius: 0.42,
      bloomThreshold: 1.55,
    };
  }
  return {
    fogHex: 0xcbe4f8,
    fogDensity: 0.0022,
    hemiSky: 0xf4f9ff,
    hemiGround: 0x5c6e68,
    hemiIntensity: 0.48,
    sunColor: 0xfff7e6,
    sunIntensity: 1.85,
    sunPosExt: [20, 28, 18],
    fillColor: 0xcce8ff,
    fillIntensity: 0.22,
    envActive: true,
    envIntensity: 0.36,
    exposure: 0.96,
    pointScale: 0.0,
    bloomStrength: 0.0,
    bloomRadius: 0.32,
    bloomThreshold: 2.0,
  };
}

const ThreeCtechN02Viewport: React.FC<{
  sceneMode: CtechSceneMode;
  cameraPreset: CameraPresetKey;
  cameraPresetTick: number;
  autoOrbit: boolean;
  lightingMood: CtechLightingMood;
  zoomSignal: number;
  roomPins: RoomPin3DDescriptor[];
  selectedFloor: number | null;
  selectedRoomId: string | null;
  bedCount: number;
  isMyRoom: boolean;
  activeRoomOccupiedCount: number;
  selectedBedNumber: number | null;
  onSelectRoomPin: (room: CampusRoom3DItem) => void;
  onSelectBedPin: (bedNum: number) => void;
  onGlbLoadState?: (state: GlbLoadState, progress: number) => void;
}> = ({
  sceneMode,
  cameraPreset,
  cameraPresetTick,
  autoOrbit,
  lightingMood,
  zoomSignal,
  roomPins,
  selectedFloor,
  selectedRoomId,
  bedCount, isMyRoom,
  activeRoomOccupiedCount,
  selectedBedNumber,
  onSelectRoomPin,
  onSelectBedPin,
  onGlbLoadState,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<CtechSceneMode>(sceneMode);
  const presetRef = useRef<CameraPresetKey>(cameraPreset);
  const presetTickRef = useRef<number>(cameraPresetTick);
  const autoOrbitRef = useRef<boolean>(autoOrbit);
  const moodRef = useRef<CtechLightingMood>(lightingMood);
  const selectedFloorRef = useRef<number | null>(selectedFloor);
  const selectedRoomIdRef = useRef<string | null>(selectedRoomId);
  const selectedBedRef = useRef<number | null>(selectedBedNumber);
  const roomPinsRef = useRef<RoomPin3DDescriptor[]>(roomPins);
  const activeRoomOccupiedRef = useRef<number>(activeRoomOccupiedCount);
  const selectRoomPinCbRef = useRef(onSelectRoomPin);
  const selectBedPinCbRef = useRef(onSelectBedPin);
  const glbStateCbRef = useRef(onGlbLoadState);
  const zoomDeltaRef = useRef<number>(0);

  useEffect(() => {
    modeRef.current = sceneMode;
  }, [sceneMode]);

  useEffect(() => {
    presetRef.current = cameraPreset;
    presetTickRef.current = cameraPresetTick;
  }, [cameraPreset, cameraPresetTick]);

  useEffect(() => {
    autoOrbitRef.current = autoOrbit;
  }, [autoOrbit]);

  useEffect(() => {
    moodRef.current = lightingMood;
  }, [lightingMood]);

  useEffect(() => {
    selectedFloorRef.current = selectedFloor;
  }, [selectedFloor]);

  useEffect(() => {
    selectedRoomIdRef.current = selectedRoomId;
  }, [selectedRoomId]);

  useEffect(() => {
    selectedBedRef.current = selectedBedNumber;
  }, [selectedBedNumber]);

  useEffect(() => {
    roomPinsRef.current = roomPins;
  }, [roomPins]);

  useEffect(() => {
    activeRoomOccupiedRef.current = activeRoomOccupiedCount;
  }, [activeRoomOccupiedCount]);

  useEffect(() => {
    selectRoomPinCbRef.current = onSelectRoomPin;
  }, [onSelectRoomPin]);

  useEffect(() => {
    selectBedPinCbRef.current = onSelectBedPin;
  }, [onSelectBedPin]);

  useEffect(() => {
    glbStateCbRef.current = onGlbLoadState;
  }, [onGlbLoadState]);

  useEffect(() => {
    if (zoomSignal === 0) return;
    zoomDeltaRef.current = zoomSignal > 0 ? -2.4 : 2.4;
  }, [zoomSignal]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(260, container.clientHeight);
    const isMobileViewport = window.innerWidth < 768;

    const isAiGlb = sceneMode === 'ai_glb';
    const isRoomGlb = sceneMode === 'room';
    const initialMood = moodRef.current;
    const initProf = getLightingProfile(initialMood);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(initProf.fogHex, initProf.fogDensity);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 220);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isMobileViewport,
      alpha: false,
      powerPreference: 'high-performance',
    });
    const dpr = Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.25 : 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initProf.exposure;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    // Cinematic HDR EffectComposer (4x WebGL2 MSAA + UnrealBloomPass + ACES OutputPass!)
    const composerTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: renderer.capabilities.isWebGL2 && !isMobileViewport ? 4 : 0,
    });
    const composer = new EffectComposer(renderer, composerTarget);
    composer.setPixelRatio(dpr);
    composer.setSize(width, height);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      initProf.bloomStrength,
      initProf.bloomRadius,
      initProf.bloomThreshold
    );
    bloomPass.enabled = initProf.bloomStrength > 0.001;
    const outputPass = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    container.replaceChildren();
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // 3-Mood High-Res Panoramic Sky Dome + Floating Atmospheric Particles (Dust / Fireflies!)
    const skyDome = createAtmosphericSkyDome(scene, initialMood);
    const particles = createAtmosphericParticles(scene, isRoomGlb, initialMood);

    // Architectural Sun, Sky & Shadow Rig
    const hemiLight = new THREE.HemisphereLight(
      initProf.hemiSky,
      initProf.hemiGround,
      initProf.hemiIntensity
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(initProf.sunColor, initProf.sunIntensity);
    if (isRoomGlb) {
      sunLight.position.set(9, 14, 10);
    } else {
      sunLight.position.set(...initProf.sunPosExt);
    }
    sunLight.castShadow = true;
    const smSize = isMobileViewport ? 1024 : 2048;
    sunLight.shadow.mapSize.set(smSize, smSize);
    const halfExtent = isRoomGlb ? 7.5 : 16.5;
    sunLight.shadow.camera.left = -halfExtent;
    sunLight.shadow.camera.right = halfExtent;
    sunLight.shadow.camera.top = halfExtent;
    sunLight.shadow.camera.bottom = -halfExtent;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = isRoomGlb ? 34 : 80;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.032;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(initProf.fillColor, initProf.fillIntensity);
    fillLight.position.set(-16, 12, -14);
    scene.add(fillLight);

    // Balanced Architectural Accent Point Lights (soft gallery lighting, zero specular glare hotspot!)
    const accentPointLights: Array<{ light: THREE.PointLight; baseDay: number; maxNight: number }> = [];
    if (isAiGlb) {
      const canopyGlow = new THREE.PointLight(0xffcb74, 2.8 * initProf.pointScale, 13, 1.85);
      canopyGlow.position.set(0, 1.25, 5.8);
      scene.add(canopyGlow);
      accentPointLights.push({ light: canopyGlow, baseDay: 0, maxNight: 2.8 });

      const courtGlow = new THREE.PointLight(0x34d399, 6.5 * initProf.pointScale, 15, 1.6);
      courtGlow.position.set(0, 2.8, 0.2);
      scene.add(courtGlow);
      accentPointLights.push({ light: courtGlow, baseDay: 0, maxNight: 6.5 });

      const plazaGlow = new THREE.PointLight(0xffe09e, 2.4 * initProf.pointScale, 16, 1.75);
      plazaGlow.position.set(0, 3.2, 11.4);
      scene.add(plazaGlow);
      accentPointLights.push({ light: plazaGlow, baseDay: 0, maxNight: 2.4 });

      const logoGlow = new THREE.PointLight(0x6ee7b7, 1.6 * initProf.pointScale, 13, 1.8);
      logoGlow.position.set(0, 2.8, 8.6);
      scene.add(logoGlow);
      accentPointLights.push({ light: logoGlow, baseDay: 0, maxNight: 1.6 });
    } else if (isRoomGlb) {
      const deskLampLight = new THREE.PointLight(0xffcb74, 1.2 + 8.0 * initProf.pointScale, 9, 1.7);
      deskLampLight.position.set(-1.9, 1.45, -0.9);
      scene.add(deskLampLight);
      accentPointLights.push({ light: deskLampLight, baseDay: 1.2, maxNight: 9.2 });

      const ceilingLedLight = new THREE.PointLight(0xd8f1ff, 1.0 + 5.5 * initProf.pointScale, 11, 1.6);
      ceilingLedLight.position.set(0.2, 3.1, 0.2);
      scene.add(ceilingLedLight);
      accentPointLights.push({ light: ceilingLedLight, baseDay: 1.0, maxNight: 6.5 });
    }

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = initProf.envActive ? envRenderTarget.texture : null;
    roomEnv.dispose();

    const built: SceneBuildResult = isAiGlb
      ? buildAiGlbDioramaStage(scene, initialMood)
      : buildRoomBlenderStage(scene, initialMood);

    let disposed = false;
    let loadedGlbRoot: THREE.Object3D | null = null;
    const glbMaterials: THREE.MeshStandardMaterial[] = [];
    const logoMaterials: Array<{ mat: THREE.MeshStandardMaterial; baseDay: number; baseSunset: number; baseNight: number }> = [];
    const pinEntries: Array<{
      mesh: THREE.Mesh;
      halo: THREE.Mesh;
      room: CampusRoom3DItem;
      floor: number;
      side: -1 | 1;
      basePos: THREE.Vector3;
      isMyRoom: boolean;
    }> = [];
    const bedEntries: Array<{
      mesh: THREE.Mesh;
      bedNum: number;
      baseY: number;
    }> = [];
    let floorHighlightMesh: THREE.Mesh | null = null;
    let structBoxRef: THREE.Box3 | null = null;
    const extraDisposables: Array<{ dispose: () => void }> = [];

    const disposeObjectTree = (obj: THREE.Object3D) => {
      obj.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if (!m) return;
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.normalMap?.dispose();
          std.roughnessMap?.dispose();
          std.metalnessMap?.dispose();
          std.aoMap?.dispose();
          std.emissiveMap?.dispose();
          m.dispose();
        });
      });
    };

    glbStateCbRef.current?.('loading', 8);
    const loader = new GLTFLoader();
    const targetUrl = isRoomGlb ? CTECH_N02_ROOM_GLB_URL : CTECH_N02_BLENDER_GLB_URL;

    loader.load(
      targetUrl,
      (gltf) => {
        if (disposed) {
          disposeObjectTree(gltf.scene);
          return;
        }

        const rawModel = gltf.scene;
        rawModel.updateMatrixWorld(true);
        const initBox = new THREE.Box3().setFromObject(rawModel);
        const initSize = initBox.getSize(new THREE.Vector3());
        const maxHoriz = Math.max(initSize.x, initSize.z, 0.001);
        // Full Blender campus diorama spans 24.4 units cleanly (making Tòa N02 ~15 units long!)
        const targetSpan = isRoomGlb ? 7.6 : 24.4;
        const scaleFactor = targetSpan / maxHoriz;
        rawModel.scale.setScalar(scaleFactor);

        rawModel.updateMatrixWorld(true);
        const scaledBox = new THREE.Box3().setFromObject(rawModel);
        const center = scaledBox.getCenter(new THREE.Vector3());
        rawModel.position.set(-center.x, -scaledBox.min.y + (isRoomGlb ? -0.02 : -0.4), -center.z);
        rawModel.updateMatrixWorld(true);

        const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        const curMood = moodRef.current;
        const curProf = getLightingProfile(curMood);

        // Balanced emissive tuning across Day / Sunset / Night (Signboard stays 100% legible, below HDR bloom threshold!)
        const emissiveTuning: Record<string, { day: number; sunset: number; night: number }> = {
          Mat_Glass_WarmLit: { day: 0.14, sunset: 1.75, night: 2.45 },
          Mat_Lamp_Globe: { day: 0.70, sunset: 2.65, night: 3.60 },
          Mat_LED_Emerald: { day: 0.42, sunset: 2.15, night: 3.10 },
          Mat_LED_Warm: { day: 0.30, sunset: 1.85, night: 2.65 },
          Mat_Sign_CTECH: { day: 0.10, sunset: 0.24, night: 0.52 }, // Always below bloom threshold -> razor-sharp!
          Mat_Plaza_CTECH_Logo: { day: 0.08, sunset: 0.42, night: 0.92 }, // Satin backlit marble onyx medallion inlay!
          Mat_Logo_Gold_3D: { day: 0.12, sunset: 0.34, night: 0.72 },
          Mat_Logo_Emerald_3D: { day: 0.10, sunset: 0.38, night: 0.85 },
          Mat_Logo_Word_3D: { day: 0.08, sunset: 0.34, night: 0.82 },
          R_Lamp_Warm: { day: 1.05, sunset: 2.55, night: 3.40 },
          R_LED_Cool: { day: 0.75, sunset: 1.70, night: 2.45 },
          R_LED_Screen: { day: 0.85, sunset: 1.65, night: 2.20 },
          R_AC_LED: { day: 1.15, sunset: 2.15, night: 2.95 },
        };

        rawModel.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (!mesh.isMesh) return;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const isTransparentGlass = mats.some(
            (m) => m && (m.name === 'Mat_Glass_Canopy' || (m as THREE.MeshStandardMaterial).transparent)
          );
          mesh.castShadow = !isTransparentGlass;
          mesh.receiveShadow = true;

          mats.forEach((m) => {
            if (!m) return;
            if (m instanceof THREE.MeshStandardMaterial) {
              m.envMapIntensity = curProf.envIntensity;
              // Satin honed finish on medallion marble & signboard so specular sunlight never washes out lettering!
              if (m.name === 'Mat_Plaza_CTECH_Logo') {
                m.roughness = 0.64;
                m.metalness = 0.02;
              } else if (m.name === 'Mat_Sign_CTECH') {
                m.roughness = 0.58;
                m.metalness = 0.04;
              }
              if (m.map) {
                m.map.colorSpace = THREE.SRGBColorSpace;
                m.map.anisotropy = maxAniso;
                m.map.needsUpdate = true;
              }
              const tune = emissiveTuning[m.name];
              if (tune) {
                m.emissiveIntensity =
                  curMood === 'night' ? tune.night : curMood === 'sunset' ? tune.sunset : tune.day;
                built.emissiveNightMaterials.push({
                  mat: m,
                  dayIntensity: tune.day,
                  sunsetIntensity: tune.sunset,
                  nightIntensity: tune.night,
                });
                if (m.name === 'Mat_Plaza_CTECH_Logo' || m.name === 'Mat_Logo_Emerald_3D') {
                  logoMaterials.push({
                    mat: m,
                    baseDay: tune.day,
                    baseSunset: tune.sunset,
                    baseNight: tune.night,
                  });
                }
              }
              m.needsUpdate = true;
              glbMaterials.push(m);
            }
          });
        });

        const wrapper = new THREE.Group();
        wrapper.add(rawModel);
        scene.add(wrapper);
        loadedGlbRoot = wrapper;

        if (isAiGlb) {
          const structObj = rawModel.getObjectByName('N02_Structure') ?? rawModel;
          const sBox = new THREE.Box3().setFromObject(structObj);
          structBoxRef = sBox;
          const bSize = sBox.getSize(new THREE.Vector3());
          const bCenter = sBox.getCenter(new THREE.Vector3());

          // Position floating beacon cleanly above the actual roof center
          if (built.beaconGroup) {
            built.beaconGroup.position.set(bCenter.x, sBox.max.y + 1.85, bCenter.z);
            built.beaconGroup.userData.baseY = sBox.max.y + 1.85;
          }

          // Bold Architectural Gold-and-Emerald Floor Highlight Band wrapping Tòa N02!
          const bandW = bSize.x + 0.56;
          const bandD = bSize.z + 0.46;
          const bandH = bSize.y / 4.25;
          const bandMat = new THREE.MeshBasicMaterial({
            color: 0x10b981,
            transparent: true,
            opacity: 0.26,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const bandBoxGeo = new THREE.BoxGeometry(bandW, bandH, bandD);
          const bandMesh = new THREE.Mesh(bandBoxGeo, bandMat);

          const neonBarMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
          const barXGeo = new THREE.BoxGeometry(bandW + 0.08, 0.085, 0.085);
          const barZGeo = new THREE.BoxGeometry(0.085, 0.085, bandD + 0.08);
          [-bandH * 0.5, bandH * 0.5].forEach((by) => {
            const fBar = new THREE.Mesh(barXGeo, neonBarMat);
            fBar.position.set(0, by, bandD * 0.5);
            const bBar = new THREE.Mesh(barXGeo, neonBarMat);
            bBar.position.set(0, by, -bandD * 0.5);
            const lBar = new THREE.Mesh(barZGeo, neonBarMat);
            lBar.position.set(-bandW * 0.5, by, 0);
            const rBar = new THREE.Mesh(barZGeo, neonBarMat);
            rBar.position.set(bandW * 0.5, by, 0);
            bandMesh.add(fBar, bBar, lBar, rBar);
          });

          bandMesh.position.set(bCenter.x, sBox.min.y + bandH * 0.5, bCenter.z);
          bandMesh.visible = selectedFloorRef.current !== null;
          scene.add(bandMesh);
          floorHighlightMesh = bandMesh;
          extraDisposables.push(bandBoxGeo, bandMat, neonBarMat, barXGeo, barZGeo);

          // Sleek Interactive 3D Room Pins (Clean: Toàn tòa shows ONLY your gold pin; picking T1..T4 reveals that floor's rooms!)
          const pinGeo = new THREE.OctahedronGeometry(0.18, 1);
          const haloGeo = new THREE.TorusGeometry(0.26, 0.025, 8, 24);
          extraDisposables.push(pinGeo, haloGeo);

          const zSlots = [
            bCenter.z + bSize.z * 0.28,
            bCenter.z,
            bCenter.z - bSize.z * 0.28,
          ];

          roomPinsRef.current.forEach((desc) => {
            const fl = Math.max(1, Math.min(4, desc.room.floor));
            const yFloor = sBox.min.y + ((fl - 0.45) / 4) * (bSize.y * 0.96);
            const xPos = desc.side === 1 ? sBox.max.x + 0.44 : sBox.min.x - 0.44;
            const zPos = zSlots[desc.slotIdx % zSlots.length] + ((fl % 2 === 0 ? 1 : -1) * 0.42);

            const pinHex = desc.isMyRoom
              ? 0xfacc15
              : desc.room.status === 'available'
                ? 0x10b981
                : desc.room.status === 'almost_full'
                  ? 0xf59e0b
                  : 0xf43f5e;

            const pinMat = new THREE.MeshStandardMaterial({
              color: pinHex,
              emissive: pinHex,
              emissiveIntensity: desc.isMyRoom ? 1.55 : 1.05,
              roughness: 0.22,
              metalness: 0.2,
            });
            const haloMat = new THREE.MeshBasicMaterial({
              color: pinHex,
              transparent: true,
              opacity: 0.78,
              side: THREE.DoubleSide,
            });
            extraDisposables.push(pinMat, haloMat);

            const pinMesh = new THREE.Mesh(pinGeo, pinMat);
            pinMesh.position.set(xPos, yFloor, zPos);
            pinMesh.userData = {
              roomPin: desc.room,
              side: desc.side,
              pinPos: new THREE.Vector3(xPos, yFloor, zPos),
            };
            const haloMesh = new THREE.Mesh(haloGeo, haloMat);
            haloMesh.rotation.y = Math.PI / 2;
            pinMesh.add(haloMesh);

            scene.add(pinMesh);
            built.interactables.push(pinMesh);
            pinEntries.push({
              mesh: pinMesh,
              halo: haloMesh,
              room: desc.room,
              floor: fl,
              side: desc.side,
              basePos: new THREE.Vector3(xPos, yFloor, zPos),
              isMyRoom: desc.isMyRoom,
            });
          });
        } else if (isRoomGlb) {
          // Bind our 2 separate Blender 3D Ceiling Fans for smooth 60fps spinning animation!
          ['Room_Ceiling_Fan_1', 'Room_Ceiling_Fan_2'].forEach((fanName) => {
            const fanObj = rawModel.getObjectByName(fanName);
            if (fanObj) {
              built.animatedFans.push(fanObj);
            }
          });

          const bedCoords: Array<[number, number, number]> = [
            [2.08, 0.85, 2.3],
            [2.08, 1.82, 2.3],
            [2.08, 0.85, 0.14],
            [2.08, 1.82, 0.14],
            [2.08, 0.85, -2.0],
            [2.08, 1.82, -2.0],
            [-2.08, 0.85, 2.3],
            [-2.08, 1.82, 2.3],
          ];
          const bedOrbGeo = new THREE.OctahedronGeometry(0.14, 1);
          extraDisposables.push(bedOrbGeo);

          bedCoords.slice(0, bedCount).forEach(([bx, by, bz], idx) => {
            const bedNum = idx + 1;
            const isOccupied = bedNum <= activeRoomOccupiedRef.current;
            const isMine = isMyRoom && bedNum === 1;
            const hex = isMine ? 0xfacc15 : isOccupied ? 0x10b981 : 0x38bdf8;
            const mat = new THREE.MeshStandardMaterial({
              color: hex,
              emissive: hex,
              emissiveIntensity: 1.2,
              roughness: 0.2,
            });
            extraDisposables.push(mat);
            const orb = new THREE.Mesh(bedOrbGeo, mat);
            orb.position.set(bx, by, bz);
            orb.userData = { bedNum };
            scene.add(orb);
            built.interactables.push(orb);
            bedEntries.push({ mesh: orb, bedNum, baseY: by });
          });
        }

        glbStateCbRef.current?.('ready', 100);
      },
      (xhr) => {
        if (disposed) return;
        if (xhr.total > 0) {
          const pct = Math.min(96, Math.max(12, Math.round((xhr.loaded / xhr.total) * 100)));
          glbStateCbRef.current?.('loading', pct);
        }
      },
      () => {
        if (!disposed) {
          glbStateCbRef.current?.('error', 0);
        }
      }
    );

    const initTarget = getCameraPresetForScene(modeRef.current, presetRef.current);
    let currentTheta = initTarget.theta;
    let currentPhi = initTarget.phi;
    let currentRadius = initTarget.radius;
    const currentLookAt = initTarget.lookAt.clone();

    let desiredTheta = initTarget.theta;
    let desiredPhi = initTarget.phi;
    let desiredRadius = initTarget.radius;
    const desiredLookAt = initTarget.lookAt.clone();

    let lastAppliedPresetTick = presetTickRef.current;
    let lastAppliedFloor: number | null = selectedFloorRef.current;
    let lastAppliedRoomId: string | null = selectedRoomIdRef.current;

    let dragging = false;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let dragDistance = 0;
    let lastX = 0;
    let lastY = 0;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      dragDistance = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        dragDistance += Math.hypot(dx, dy);

        desiredTheta -= dx * 0.008;
        desiredPhi = Math.max(0.24, Math.min(1.46, desiredPhi - dy * 0.0062));
        return;
      }
      if (built.interactables.length > 0 && e.target === renderer.domElement) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const visibleInteractables = built.interactables.filter((o) => o.visible);
        const hits = raycaster.intersectObjects(visibleInteractables, false);
        renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (moved < 8 && dragDistance < 12 && built.interactables.length > 0) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const visibleInteractables = built.interactables.filter((o) => o.visible);
        const hits = raycaster.intersectObjects(visibleInteractables, false);
        const firstHit = hits[0]?.object;
        if (firstHit?.userData?.roomPin) {
          selectRoomPinCbRef.current(firstHit.userData.roomPin as CampusRoom3DItem);
        } else if (typeof firstHit?.userData?.bedNum === 'number') {
          selectBedPinCbRef.current(firstHit.userData.bedNum as number);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const minR = isAiGlb ? 9.0 : 4.6;
      const maxR = isAiGlb ? 36 : 16;
      desiredRadius = Math.max(minR, Math.min(maxR, desiredRadius + e.deltaY * 0.014));
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const resizeObserver = new ResizeObserver(() => {
      const nw = Math.max(280, container.clientWidth);
      const nh = Math.max(240, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      composer.setSize(nw, nh);
      bloomPass.setSize(nw, nh);
    });
    resizeObserver.observe(container);

    let inView = true;
    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 }
    );
    io.observe(container);

    let docHidden = document.hidden;
    const onVisChange = () => {
      docHidden = document.hidden;
    };
    document.addEventListener('visibilitychange', onVisChange);

    let rafId = 0;
    let lastMood: CtechLightingMood = moodRef.current;
    const clock = new THREE.Timer();

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (!inView || docHidden) return;

      clock.update();
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsed();

      // Sync Camera Quick Preset clicks (Toàn cảnh / Sảnh chính / Trên cao / Mặt sau)
      if (presetTickRef.current !== lastAppliedPresetTick) {
        lastAppliedPresetTick = presetTickRef.current;
        const nextCam = getCameraPresetForScene(modeRef.current, presetRef.current);
        desiredTheta = nextCam.theta;
        desiredPhi = nextCam.phi;
        desiredRadius = nextCam.radius;
        desiredLookAt.copy(nextCam.lookAt);
      }

      // Sync Selected Floor laser ring & smooth camera glide on Tòa N02!
      if (isAiGlb && selectedFloorRef.current !== lastAppliedFloor) {
        lastAppliedFloor = selectedFloorRef.current;
        if (floorHighlightMesh && structBoxRef) {
          const bSize = structBoxRef.getSize(new THREE.Vector3());
          const bCenter = structBoxRef.getCenter(new THREE.Vector3());
          if (lastAppliedFloor === null) {
            floorHighlightMesh.visible = false;
            const resetCam = getCameraPresetForScene('ai_glb', presetRef.current);
            desiredRadius = resetCam.radius;
            desiredPhi = resetCam.phi;
            desiredLookAt.copy(resetCam.lookAt);
          } else {
            const yFloor =
              structBoxRef.min.y + ((lastAppliedFloor - 0.45) / 4) * (bSize.y * 0.96);
            floorHighlightMesh.visible = true;
            floorHighlightMesh.position.set(bCenter.x, yFloor, bCenter.z);
            desiredLookAt.set(bCenter.x, yFloor, bCenter.z + 0.4);
            desiredRadius = 17.5;
            desiredPhi = 1.06;
          }
        }
      }

      // Smoothly fly camera to inspect any clicked 3D Room Pin!
      if (isAiGlb && selectedRoomIdRef.current !== lastAppliedRoomId) {
        lastAppliedRoomId = selectedRoomIdRef.current;
        if (lastAppliedRoomId) {
          const matched = pinEntries.find((p) => p.room.id === lastAppliedRoomId);
          if (matched) {
            desiredLookAt.copy(matched.basePos);
            desiredTheta = matched.side === 1 ? 1.02 : -1.02;
            desiredPhi = 1.08;
            desiredRadius = 12.6;
          }
        }
      }

      if (zoomDeltaRef.current !== 0) {
        const minR = isAiGlb ? 9.0 : 4.6;
        const maxR = isAiGlb ? 36 : 16;
        desiredRadius = Math.max(minR, Math.min(maxR, desiredRadius + zoomDeltaRef.current));
        zoomDeltaRef.current = 0;
      }

      // Dynamic 3-Mood Atmospheric Lighting & HDR Bloom Transition (Day <-> Golden Hour Sunset <-> Đêm Neon!)
      if (moodRef.current !== lastMood) {
        lastMood = moodRef.current;
        const prof = getLightingProfile(lastMood);
        skyDome.setMood(lastMood);
        particles.setMood(lastMood);
        bloomPass.strength = prof.bloomStrength;
        bloomPass.radius = prof.bloomRadius;
        bloomPass.threshold = prof.bloomThreshold;
        bloomPass.enabled = prof.bloomStrength > 0.001;
        scene.environment = prof.envActive ? envRenderTarget.texture : null;
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.setHex(prof.fogHex);
          scene.fog.density = prof.fogDensity;
        }
        hemiLight.color.setHex(prof.hemiSky);
        hemiLight.groundColor.setHex(prof.hemiGround);
        hemiLight.intensity = prof.hemiIntensity;
        sunLight.color.setHex(prof.sunColor);
        sunLight.intensity = prof.sunIntensity;
        if (!isRoomGlb) {
          sunLight.position.set(...prof.sunPosExt);
        }
        fillLight.color.setHex(prof.fillColor);
        fillLight.intensity = prof.fillIntensity;
        accentPointLights.forEach(({ light, baseDay, maxNight }) => {
          light.intensity = baseDay + (maxNight - baseDay) * prof.pointScale;
        });
        glbMaterials.forEach((m) => {
          m.envMapIntensity = prof.envIntensity;
        });
        renderer.toneMappingExposure = prof.exposure;
        built.emissiveNightMaterials.forEach(
          ({ mat, dayIntensity, sunsetIntensity, nightIntensity }) => {
            mat.emissiveIntensity =
              lastMood === 'night'
                ? nightIntensity
                : lastMood === 'sunset'
                  ? sunsetIntensity
                  : dayIntensity;
          }
        );
      }

      // Gentle auto-orbit (paused automatically while inspecting a specific room!)
      if (autoOrbitRef.current && !dragging && !selectedRoomIdRef.current) {
        desiredTheta += dt * (isAiGlb ? 0.08 : 0.12);
      }

      const damp = Math.min(1, dt * 5.0);
      currentTheta += (desiredTheta - currentTheta) * damp;
      currentPhi += (desiredPhi - currentPhi) * damp;
      currentRadius += (desiredRadius - currentRadius) * damp;
      currentLookAt.lerp(desiredLookAt, damp);

      const sinPhi = Math.sin(currentPhi);
      camera.position.set(
        currentLookAt.x + currentRadius * sinPhi * Math.sin(currentTheta),
        currentLookAt.y + currentRadius * Math.cos(currentPhi),
        currentLookAt.z + currentRadius * sinPhi * Math.cos(currentTheta)
      );
      camera.lookAt(currentLookAt);

      // Living Atmospheric Effects: drifting sky dome, dust/fireflies, softly breathing CTECH plaza logo & spinning fans!
      skyDome.mesh.rotation.y += dt * (lastMood === 'night' ? 0.006 : 0.011);
      particles.update(elapsed, dt);

      if (logoMaterials.length > 0 && lastMood !== 'day') {
        const pulse = 1 + Math.sin(elapsed * 2.1) * 0.14;
        logoMaterials.forEach(({ mat, baseSunset, baseNight }) => {
          const baseVal = lastMood === 'night' ? baseNight : baseSunset;
          mat.emissiveIntensity = baseVal * pulse;
        });
      }

      if (built.animatedFans.length > 0) {
        built.animatedFans.forEach((fan, idx) => {
          fan.rotation.y += dt * (idx === 0 ? 4.4 : 3.9);
        });
      }

      if (built.beaconGroup) {
        const baseY =
          typeof built.beaconGroup.userData?.baseY === 'number'
            ? built.beaconGroup.userData.baseY
            : 6.25;
        built.beaconGroup.rotation.y = elapsed * 1.1;
        built.beaconGroup.position.y = baseY + Math.sin(elapsed * 2.1) * 0.16;
      }

      // Clean architectural pin visibility: in Toàn tòa show ONLY your gold pin; on T1..T4 show that floor's clickable rooms!
      if (pinEntries.length > 0) {
        const activeFl = selectedFloorRef.current;
        const activeRm = selectedRoomIdRef.current;
        pinEntries.forEach((p, idx) => {
          const isSelected = p.room.id === activeRm;
          const visibleNow =
            activeFl === null ? p.isMyRoom || isSelected : p.floor === activeFl || isSelected;
          p.mesh.visible = visibleNow;
          if (!visibleNow) return;
          const pulse = 1 + Math.sin(elapsed * 3.0 + idx * 0.8) * (isSelected || p.isMyRoom ? 0.15 : 0.08);
          const targetScale = isSelected ? 1.45 : p.isMyRoom ? 1.15 : 1.0;
          p.mesh.scale.setScalar(targetScale * pulse);
          p.mesh.rotation.y = elapsed * 1.4 + idx;
          p.mesh.position.y = p.basePos.y + Math.sin(elapsed * 2.4 + idx) * 0.04;
        });
      }

      if (bedEntries.length > 0) {
        const activeBed = selectedBedRef.current;
        bedEntries.forEach((b, idx) => {
          const isSel = activeBed === b.bedNum;
          b.mesh.scale.setScalar((isSel ? 1.55 : 1.0) * (1 + Math.sin(elapsed * 3 + idx) * 0.08));
          b.mesh.rotation.y = elapsed * 1.6 + idx;
          b.mesh.position.y = b.baseY + Math.sin(elapsed * 2.5 + idx) * 0.04;
        });
      }

      composer.render();
    };

    animate();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      if (loadedGlbRoot) {
        disposeObjectTree(loadedGlbRoot);
        loadedGlbRoot = null;
      }
      extraDisposables.forEach((d) => d.dispose());
      particles.dispose();
      clock.dispose();
      skyDome.dispose();
      bloomPass.dispose();
      composer.dispose();
      composerTarget.dispose();
      envRenderTarget.dispose();
      pmremGenerator.dispose();
      built.disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [sceneMode, bedCount, isMyRoom]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full cursor-grab active:cursor-grabbing"
      aria-label="Mô hình Blender 3D tương tác Tòa N02 và phòng ở Ký túc xá CTECH"
    />
  );
};

export const Student3DCampusModel: React.FC<Student3DCampusModelProps> = ({
  buildings,
  initialBed = 1, onBedChange,
  myRoomCode = '',
  myFloor = 1,
  onOpenRoomsPage,
  heightClassName = 'h-[430px] sm:h-[560px]',
  compact = false,
}) => {
  const [sceneMode, setSceneMode] = useState<CtechSceneMode>('ai_glb');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetKey>('hero');
  const [cameraPresetTick, setCameraPresetTick] = useState<number>(0);
  const [autoOrbit, setAutoOrbit] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [lightingMood, setLightingMood] = useState<CtechLightingMood>('day');
  const [activeDoorLabel, setActiveDoorLabel] = useState<string>(myRoomCode);
  const [activeRoomDetail, setActiveRoomDetail] = useState<CampusRoom3DItem | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<number | null>(null);
  const [selectedRoomPin, setSelectedRoomPin] = useState<CampusRoom3DItem | null>(null);
  const [selectedBedNumber, setSelectedBedNumber] = useState<number | null>(initialBed);
  const [zoomTick, setZoomTick] = useState<number>(0);
  const [glbState, setGlbState] = useState<GlbLoadState>('loading');
  const [glbProgress, setGlbProgress] = useState<number>(10);

  const roomPins = useMemo<RoomPin3DDescriptor[]>(() => {
    const allRooms = buildings.flatMap((b) => b.rooms ?? []);
    const byFloor = new Map<number, CampusRoom3DItem[]>();
    [1, 2, 3, 4].forEach((fl) => byFloor.set(fl, []));

    allRooms.forEach((r) => {
      const fl = Math.max(1, Math.min(4, r.floor || 1));
      const list = byFloor.get(fl)!;
      if (list.length < 6) list.push(r);
    });

    const descriptors: RoomPin3DDescriptor[] = [];
    [1, 2, 3, 4].forEach((fl) => {
      const list = byFloor.get(fl)!;
      list.forEach((room, idx) => {
        descriptors.push({
          room,
          isMyRoom: room.code === myRoomCode,
          side: idx % 2 === 0 ? 1 : -1,
          slotIdx: Math.floor(idx / 2) % 3,
        });
      });
    });
    return descriptors;
  }, [buildings, myRoomCode]);

  const detail = buildings.flatMap(b => b.rooms ?? []).find(r => r.code === activeDoorLabel) ?? activeRoomDetail;
  const bedCount = Math.min(8, detail?.capacity ?? 0);
  const isMyRoom = Boolean(myRoomCode && activeDoorLabel === myRoomCode);
  const chooseBed = (n: number) => {
    if (n < 1 || n > bedCount) return;
    setSelectedBedNumber(n);
    if (isMyRoom) onBedChange?.(n);
  };

  const visibleFloorRooms = useMemo(() => {
    if (selectedFloor === null) return roomPins.slice(0, 5).map((p) => p.room);
    return roomPins.filter((p) => p.room.floor === selectedFloor).map((p) => p.room);
  }, [roomPins, selectedFloor]);

  const handleGlbLoadState = (state: GlbLoadState, progress: number) => {
    setGlbState(state);
    setGlbProgress(progress);
  };

  const handleSelectCameraPreset = (preset: CameraPresetKey) => {
    setSelectedRoomPin(null);
    setSelectedFloor(null);
    setAutoOrbit(false);
    setCameraPreset(preset);
    setCameraPresetTick((t) => t + 1);
  };

  const handleSelectRoomPin = (room: CampusRoom3DItem) => {
    setSelectedRoomPin(room);
    setSelectedFloor(room.floor);
    setAutoOrbit(false);
  };

  const handleEnterBlenderRoom = (room: CampusRoom3DItem) => {
    setActiveDoorLabel(room.code);
    setActiveRoomDetail(room);
    setSelectedBedNumber(1);
    if (room.code === myRoomCode) onBedChange?.(1);
    setSceneMode('room');
  };

  const sceneCaption =
    sceneMode === 'ai_glb'
      ? 'Sa bàn Blender 3D full Tòa N02 & Quảng trường Biểu tượng CTECH · Chọn tầng T1–T4 để xem & bước vào phòng 3D!'
      : `Phòng ở cắt lớp Blender 3D (${activeDoorLabel}) · ${bedCount} chỗ · Nội thất minh họa`;

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'relative overflow-hidden rounded-2xl border transition-colors duration-500 shadow-[0_26px_60px_-20px_rgba(2,18,36,0.55)]',
        lightingMood === 'night'
          ? 'border-emerald-400/35 bg-[#041022] text-white'
          : lightingMood === 'sunset'
            ? 'border-amber-400/40 bg-[#2b1e34] text-white'
            : 'border-emerald-600/25 bg-[#b8dcf7] text-white'
      )}
    >
      {/* Top CTECH N02 Blender 3D Studio Toolbar */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 border-b border-white/15 bg-[#06281c]/[0.96] px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-md ring-1 ring-emerald-300/40">
            <img
              src={`${import.meta.env.BASE_URL}ctech-logo.png`}
              alt="CTECH"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-sm sm:text-base font-semibold tracking-[-0.01em] text-white">
                Mô hình Blender 3D Ký túc xá CTECH — Tòa N02
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-400/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
                <RadarPulseBadge active tone="emerald" />
                Blender PBR · HDR Bloom
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] sm:text-xs text-emerald-100/85">
              {sceneCaption}
            </p>
          </div>
        </div>

        {/* 3-Mood Atmospheric Lighting Selector (Ban ngày / Hoàng hôn / Đêm Neon) + Zoom + Auto-Orbit */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-white/15 bg-white/[0.07] p-0.5">
            {(
              [
                { id: 'day' as const, label: 'Ban ngày', icon: Sun, activeCls: 'bg-amber-400/25 text-amber-100 border-amber-300/45' },
                { id: 'sunset' as const, label: 'Hoàng hôn', icon: Sunrise, activeCls: 'bg-orange-500/30 text-orange-100 border-orange-300/50' },
                { id: 'night' as const, label: 'Đêm Neon', icon: Moon, activeCls: 'bg-sky-500/25 text-sky-100 border-sky-300/45' },
              ]
            ).map((m) => {
              const Icon = m.icon;
              const active = lightingMood === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLightingMood(m.id)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                    active
                      ? m.activeCls
                      : 'border-transparent text-emerald-100/75 hover:bg-white/10 hover:text-white'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{m.label}</span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center rounded-xl border border-white/15 bg-white/[0.08] p-0.5">
            <button
              type="button"
              onClick={() => setZoomTick((v) => (v >= 0 ? v + 1 : 1))}
              aria-label="Phóng to mô hình 3D"
              className="rounded-lg p-1.5 text-emerald-100 hover:bg-white/[0.12]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomTick((v) => (v <= 0 ? v - 1 : -1))}
              aria-label="Thu nhỏ mô hình 3D"
              className="rounded-lg p-1.5 text-emerald-100 hover:bg-white/[0.12]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.08] px-2.5 py-1.5">
            <span className="text-[11px] font-medium text-emerald-100">Xoay 360°</span>
            <ThreeUISpringToggle
              checked={autoOrbit}
              onChange={setAutoOrbit}
              ariaLabel="Bật tắt xoay mô hình 3D tự động"
            />
          </div>
        </div>
      </div>

      {/* Clean 2-Mode Blender Switcher Bar + 1-Click Architectural Camera Angles (Mobile-safe flex-wrap!) */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-[#083525]/[0.96] px-3 py-2 sm:px-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'ai_glb' as const, label: 'Tòa N02 (Blender 3D)', icon: Box },
              { id: 'room' as const, label: 'Bên trong Phòng ở KTX', icon: BedDouble },
            ]
          ).map((tab) => {
            const Icon = tab.icon;
            const active = sceneMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSceneMode(tab.id)}
                className={cn(
                  'relative inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] sm:px-3.5 sm:text-xs font-semibold transition-colors',
                  active
                    ? 'text-white'
                    : 'text-emerald-100/80 hover:bg-white/10 hover:text-white'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="ctech-n02-scene-tab"
                    transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#0ea55e] to-[#059669] shadow-[0_4px_14px_rgba(16,185,129,0.5)]"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 4 Curated Architectural Camera Angles (Toàn cảnh / Sảnh chính / Trên cao / Mặt sau) */}
        {sceneMode === 'ai_glb' && (
          <div className="flex flex-wrap items-center gap-1">
            <Camera className="mr-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300/80" />
            {(
              [
                { id: 'hero' as const, label: 'Toàn cảnh' },
                { id: 'entrance' as const, label: 'Sảnh chính' },
                { id: 'aerial' as const, label: 'Trên cao' },
                { id: 'rear' as const, label: 'Mặt sau' },
              ]
            ).map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => handleSelectCameraPreset(cam.id)}
                className={cn(
                  'rounded-lg border px-2 py-1 text-[10px] sm:px-2.5 sm:text-[11px] font-semibold transition-colors',
                  cameraPreset === cam.id && selectedFloor === null
                    ? 'border-amber-300/60 bg-amber-400/20 text-amber-200'
                    : 'border-white/15 bg-white/[0.06] text-emerald-100/80 hover:bg-white/[0.14] hover:text-white'
                )}
              >
                {cam.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main 3D WebGL Canvas Stage */}
      <div className={cn('relative w-full', heightClassName)}>
        <ThreeCanvasBoundary>
          <ThreeCtechN02Viewport
            sceneMode={sceneMode}
            cameraPreset={cameraPreset}
            cameraPresetTick={cameraPresetTick}
            autoOrbit={autoOrbit}
            lightingMood={lightingMood}
            zoomSignal={zoomTick}
            roomPins={roomPins}
            selectedFloor={selectedFloor}
            selectedRoomId={selectedRoomPin?.id ?? null}
            bedCount={bedCount} isMyRoom={isMyRoom}
            activeRoomOccupiedCount={detail?.occupied ?? 0}
            selectedBedNumber={selectedBedNumber}
            onSelectRoomPin={handleSelectRoomPin}
            onSelectBedPin={chooseBed}
            onGlbLoadState={handleGlbLoadState}
          />
        </ThreeCanvasBoundary>

        {/* Smooth GLB Loading / Error Overlay */}
        <AnimatePresence>
          {glbState === 'loading' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#041a12]/35"
            >
              <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-300/40 bg-[#062219]/[0.95] px-4 py-2.5 text-xs font-semibold text-emerald-100 shadow-2xl">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-300" />
                <span>
                  {sceneMode === 'room'
                    ? `Đang nạp nội thất Phòng 3D Blender (${glbProgress}%)...`
                    : `Đang nạp Sa bàn Blender 3D Tòa N02 (${glbProgress}%)...`}
                </span>
              </div>
            </motion.div>
          )}
          {glbState === 'error' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-10 flex items-center justify-center p-4"
            >
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-amber-300/45 bg-[#062219]/[0.95] px-5 py-4 text-center text-xs text-emerald-100 shadow-2xl">
                <p className="font-semibold text-amber-200">
                  Không thể tải file 3D Blender (.glb) lúc này.
                </p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Thử tải lại
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Top-left Telemetry Pill + Floor Picker Bar */}
        <div className="pointer-events-none absolute left-3.5 top-3.5 z-10 flex flex-col items-start gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-[#062219]/[0.92] px-3 py-1.5 text-xs shadow-lg">
              <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
              <span className="text-emerald-100/90">Phòng của bạn:</span>
              <span className="font-mono font-semibold text-amber-300">
                {myRoomCode} · Tầng {myFloor}
              </span>
            </div>
            {!compact && (
              <div className="hidden lg:inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#062219]/[0.88] px-3 py-1.5 text-[11px] text-emerald-50">
                <MousePointerClick className="h-3.5 w-3.5 text-amber-300" />
                <span>
                  {sceneMode === 'ai_glb'
                    ? 'Chọn T1–T4 hoặc chấm phòng phát sáng để soi chi tiết & bước vào Phòng 3D!'
                    : 'Bấm các chấm giường để xem vị trí giường · Kéo xoay 360°'}
                </span>
              </div>
            )}
          </div>

          {sceneMode === 'ai_glb' && (
            <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-xl border border-emerald-300/35 bg-[#062219]/[0.92] p-1 shadow-lg">
              <button
                type="button"
                onClick={() => {
                  setSelectedFloor(null);
                  setSelectedRoomPin(null);
                }}
                className={cn(
                  'rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors',
                  selectedFloor === null
                    ? 'bg-emerald-500 text-white shadow'
                    : 'text-emerald-100/80 hover:bg-white/10 hover:text-white'
                )}
              >
                Toàn tòa
              </button>
              {[1, 2, 3, 4].map((fl) => (
                <button
                  key={fl}
                  type="button"
                  onClick={() => {
                    setSelectedFloor(fl);
                    setSelectedRoomPin(null);
                  }}
                  className={cn(
                    'rounded-lg px-2 py-1 font-mono text-[11px] font-bold transition-colors',
                    selectedFloor === fl
                      ? 'bg-amber-400 text-[#042415] shadow'
                      : 'text-emerald-100/85 hover:bg-white/10 hover:text-white'
                  )}
                >
                  T{fl}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Floating 3D Room Inspector Card when clicking any Room Pin or Room Chip */}
        <AnimatePresence>
          {sceneMode === 'ai_glb' && selectedRoomPin && (
            <motion.aside
              key={selectedRoomPin.id}
              initial={{ opacity: 0, x: 22, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 22, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 340, damping: 26 }}
              className="absolute right-3.5 top-3.5 z-20 w-[268px] max-w-[calc(100%-1.75rem)] overflow-hidden rounded-2xl border border-emerald-300/45 bg-[#051e15]/[0.96] p-3.5 text-white shadow-[0_20px_50px_-10px_rgba(2,18,12,0.9)]"
            >
              <div className="flex items-start justify-between gap-2 border-b border-white/[0.12] pb-2.5">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-md bg-emerald-500/25 px-1.5 py-0.5 font-mono text-xs font-bold text-emerald-200">
                      {selectedRoomPin.code}
                    </span>
                    {selectedRoomPin.code === myRoomCode && (
                      <span className="rounded-md bg-amber-400/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                        Phòng của bạn
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-emerald-100/80">
                    Tòa N02 · Tầng {selectedRoomPin.floor} · {formatCurrency(selectedRoomPin.pricePerMonth)}/tháng
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRoomPin(null)}
                  className="rounded-lg p-1 text-emerald-200/75 hover:bg-white/10 hover:text-white"
                  aria-label="Đóng thẻ phòng 3D"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-2.5 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-emerald-100/80">Tình trạng giường</span>
                  <span className="font-mono font-semibold text-white">
                    {selectedRoomPin.occupied}/{selectedRoomPin.capacity} sinh viên
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      selectedRoomPin.status === 'available'
                        ? 'bg-emerald-400'
                        : selectedRoomPin.status === 'almost_full'
                          ? 'bg-amber-400'
                          : 'bg-rose-400'
                    )}
                    style={{
                      width: `${Math.min(100, Math.round((selectedRoomPin.occupied / Math.max(1, selectedRoomPin.capacity)) * 100))}%`,
                    }}
                  />
                </div>
                <div className="flex flex-wrap gap-1 pt-0.5 text-[10px] text-emerald-100/90">
                  {['Điều hòa', 'Wifi 6', 'Bàn gỗ 4 ghế', 'Tủ cá nhân'].map((eq) => (
                    <span
                      key={eq}
                      className="rounded-md border border-white/15 bg-white/[0.07] px-1.5 py-0.5"
                    >
                      {eq}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleEnterBlenderRoom(selectedRoomPin)}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0ea55e] to-[#059669] py-2 text-xs font-bold text-white shadow-[0_6px_18px_rgba(16,185,129,0.45)] transition-transform active:scale-95 hover:brightness-110"
                >
                  <BedDouble className="h-3.5 w-3.5" />
                  <span>Bước vào xem Phòng 3D</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                {onOpenRoomsPage && (
                  <button
                    type="button"
                    onClick={onOpenRoomsPage}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300/35 bg-white/[0.07] py-1.5 text-[11px] font-semibold text-emerald-100 hover:bg-white/[0.14]"
                  >
                    <span>Mở Sơ đồ chi tiết</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Bottom Interactive Quick Room Chips + Enter 3D Room CTA (left-aligned so bottom-right Assistant FAB never overlaps!) */}
        {sceneMode === 'ai_glb' && (!compact || selectedFloor !== null) && (
          <div className="absolute bottom-3.5 left-3.5 right-3.5 z-10 flex flex-wrap items-center gap-2 pr-0 sm:pr-44">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-emerald-300/35 bg-[#062219]/[0.94] px-2.5 py-1.5 shadow-lg">
              <span className="text-[11px] font-semibold text-emerald-200">
                {selectedFloor ? `Phòng Tầng ${selectedFloor}:` : 'Xem nhanh phòng:'}
              </span>
              {visibleFloorRooms.slice(0, compact ? 4 : 5).map((rm) => {
                const isSel = selectedRoomPin?.id === rm.id;
                const isMine = rm.code === myRoomCode;
                return (
                  <button
                    key={rm.id}
                    type="button"
                    onClick={() => handleSelectRoomPin(rm)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[11px] font-bold transition-all active:scale-95',
                      isSel
                        ? 'border-amber-300 bg-amber-400 text-[#042415] shadow'
                        : isMine
                          ? 'border-amber-300/60 bg-amber-400/20 text-amber-200 hover:bg-amber-400/30'
                          : 'border-emerald-400/30 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/30'
                    )}
                  >
                    <span
                      className={cn(
                        'h-1.5 w-1.5 rounded-full',
                        isMine
                          ? 'bg-amber-300'
                          : rm.status === 'available'
                            ? 'bg-emerald-400'
                            : rm.status === 'almost_full'
                              ? 'bg-amber-400'
                              : 'bg-rose-400'
                      )}
                    />
                    <span>{rm.code}</span>
                  </button>
                );
              })}
            </div>

            {!compact && (
              <button
                type="button"
                onClick={() => {
                  const targetRm =
                    selectedRoomPin ??
                    roomPins.find((p) => p.isMyRoom)?.room ??
                    roomPins[0]?.room;
                  if (targetRm) handleEnterBlenderRoom(targetRm);
                  else setSceneMode('room');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0ea55e] to-[#059669] px-3.5 py-2 text-xs font-bold text-white shadow-[0_6px_18px_rgba(16,185,129,0.45)] transition-transform active:scale-95 hover:brightness-110"
              >
                <BedDouble className="h-3.5 w-3.5" />
                <span>Vào Phòng 3D ngay</span>
              </button>
            )}
          </div>
        )}

        {/* Blender 3D Cutaway Dorm Room HUD & Clickable G1–G8 Bed Inspector */}
        {sceneMode === 'room' && (
          <>
            {selectedBedNumber !== null && (
              <div className="absolute right-3.5 top-3.5 z-20 max-w-[235px] rounded-2xl border border-emerald-300/45 bg-[#051e15]/[0.95] p-3 text-white shadow-xl">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-amber-300">
                    <BedDouble className="h-3.5 w-3.5" />
                    Giường G{selectedBedNumber} · {selectedBedNumber % 2 === 1 ? 'Tầng dưới' : 'Tầng trên'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedBedNumber(null)}
                    className="rounded p-0.5 text-emerald-200/70 hover:bg-white/10"
                    aria-label="Đóng chi tiết giường"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
                <p className="mt-1 flex items-center gap-1 text-[11px] text-emerald-100/90">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>
                    {detail?.status === 'maintenance' ? 'Phòng đang bảo trì' : isMyRoom && selectedBedNumber === 1
                      ? 'Vị trí của bạn · Gần bàn học & tủ cá nhân'
                      : selectedBedNumber <= (detail?.occupied ?? 0)
                        ? 'Đã có sinh viên lưu trú'
                        : 'Giường trống · Sẵn sàng đăng ký nội trú'}
                  </span>
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {Array.from({ length: bedCount }, (_, i) => i + 1).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => chooseBed(b)}
                      className={cn(
                        'rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold transition-colors',
                        selectedBedNumber === b
                          ? 'bg-amber-400 text-[#042415]'
                          : b <= (detail?.occupied ?? 0)
                            ? 'bg-emerald-500/25 text-emerald-200 hover:bg-emerald-500/40'
                            : 'bg-sky-500/25 text-sky-200 hover:bg-sky-500/40'
                      )}
                    >
                      G{b}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!compact && (
              <div className="absolute bottom-3.5 left-3.5 right-3.5 z-10 flex flex-wrap items-center gap-2 pr-0 sm:pr-44">
                <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-emerald-300/40 bg-[#062219]/[0.94] px-3 py-1.5 text-[11px] text-emerald-100 shadow-lg">
                  <MapPin className="h-3.5 w-3.5 text-emerald-300" />
                  <span>
                    Phòng <strong className="font-mono text-white">{activeDoorLabel}</strong> (Blender 3D) · {bedCount} chỗ · Nội thất minh họa · 2 quạt trần quay · Bàn gỗ 2 laptop · Điều hòa · Tủ cá nhân
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSceneMode('ai_glb')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0ea55e] to-[#059669] px-3.5 py-1.5 text-xs font-bold text-white shadow-md hover:brightness-110"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Quay lại Tòa N02 (Blender 3D)</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </motion.section>
  );
};
