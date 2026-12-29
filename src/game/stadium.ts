import * as THREE from 'three';
import type { ArenaProfile } from './types';
import {
  createArenaFloorTexture,
  createSkyGradientTexture,
} from './textures';

export interface StadiumHandle {
  group: THREE.Group;
  update: (t: number, dt: number, excitement: number) => void;
  dispose: () => void;
}

/**
 * Sleek dark charcoal studio cyclorama stage inspired by 3D character showcase lighting.
 * Clean, distraction-free backdrop so glossy muscular comic superheroes pop dramatically.
 */
export function buildStadium(
  arena: ArenaProfile,
  maxAnisotropy: number
): StadiumHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- Seamless dark charcoal cyclorama dome ---
  const skyTex = track(createSkyGradientTexture(arena));
  const skyGeo = track(new THREE.SphereGeometry(62, 32, 20));
  const skyMat = track(
    new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // --- Extended matte dark studio floor fading smoothly into horizon fog ---
  const outerGeo = track(new THREE.PlaneGeometry(120, 120));
  const outerMat = track(
    new THREE.MeshStandardMaterial({
      color: arena.fogHex,
      roughness: 0.94,
      metalness: 0.04,
    })
  );
  const outerGround = new THREE.Mesh(outerGeo, outerMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.04;
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // --- Subtle matte spotlight floor canvas directly under fighters (y = 0) ---
  const floorTex = track(createArenaFloorTexture(arena, maxAnisotropy));
  const floorGeo = track(new THREE.CircleGeometry(14.5, 64));
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: arena.id === 'ice' ? 0.35 : 0.86,
      metalness: arena.id === 'ice' ? 0.18 : 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.0;
  floor.receiveShadow = true;
  group.add(floor);

  // --- Minimal low-profile sculpted perimeter rim ring (no towering clutter) ---
  const ringTrimGeo = track(new THREE.TorusGeometry(6.2, 0.032, 8, 80));
  const ringTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: arena.ringAccentHex,
      emissive: arena.ringAccentHex,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.75,
    })
  );
  const ringTrim = new THREE.Mesh(ringTrimGeo, ringTrimMat);
  ringTrim.rotation.x = Math.PI / 2;
  ringTrim.position.y = 0.015;
  group.add(ringTrim);

  // --- Faint overhead softbox glow ring for subtle studio polish ---
  const haloGeo = track(new THREE.RingGeometry(10.5, 10.62, 64));
  const haloMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.07,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 9.5;
  group.add(halo);

  // --- Very subtle atmospheric studio motes (dust / embers / frost) ---
  const particleCount = 65;
  const pPositions = new Float32Array(particleCount * 3);
  const pVelocities = new Float32Array(particleCount);
  for (let i = 0; i < particleCount; i++) {
    pPositions[i * 3] = (Math.random() - 0.5) * 18;
    pPositions[i * 3 + 1] = 0.3 + Math.random() * 7.5;
    pPositions[i * 3 + 2] = (Math.random() - 0.5) * 12;
    pVelocities[i] = 0.18 + Math.random() * 0.45;
  }
  const pGeo = track(new THREE.BufferGeometry());
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  const pMat = track(
    new THREE.PointsMaterial({
      color: arena.particleColor,
      size: arena.particleType === 'snow' ? 0.09 : 0.075,
      transparent: true,
      opacity: arena.id === 'night' || arena.id === 'mega' ? 0.22 : 0.45,
      blending: arena.particleType === 'snow' ? THREE.NormalBlending : THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const particles = new THREE.Points(pGeo, pMat);
  group.add(particles);

  const update = (t: number, dt: number, excitement: number): void => {
    // Subtle rim ring pulse when combat heats up
    ringTrimMat.emissiveIntensity = 0.35 + excitement * 0.55 + Math.sin(t * 2.2) * 0.06;

    // Gentle ambient studio motes
    const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const rise = arena.particleType === 'embers' || arena.particleType === 'sparks';
    for (let i = 0; i < particleCount; i++) {
      const idx = i * 3;
      const spd = pVelocities[i];
      if (rise) {
        arr[idx + 1] += spd * dt * 0.85;
        arr[idx] += Math.sin(t * 0.7 + i) * dt * 0.15;
        if (arr[idx + 1] > 8.2) {
          arr[idx + 1] = 0.25;
          arr[idx] = (Math.random() - 0.5) * 16;
        }
      } else {
        arr[idx + 1] -= spd * dt * 0.9;
        arr[idx] += Math.cos(t * 0.8 + i) * dt * 0.18;
        if (arr[idx + 1] < 0.2) {
          arr[idx + 1] = 8.2;
          arr[idx] = (Math.random() - 0.5) * 18;
        }
      }
    }
    posAttr.needsUpdate = true;
  };

  const dispose = (): void => {
    disposables.forEach((d) => d.dispose());
  };

  return { group, update, dispose };
}
