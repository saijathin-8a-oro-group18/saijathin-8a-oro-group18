import * as THREE from 'three';
import type { FighterProfile } from './types';
import { createComicSuitTexture, createContactShadowTexture } from './textures';

export interface StickmanPoseInput {
  t: number;
  dt: number;
  moveSpeed: number;
  facing: number;
  y: number;
  velY: number;
  attackKind: 'none' | 'jab' | 'cross' | 'uppercut' | 'kick' | 'special';
  attackTimer: number;
  blocking: boolean;
  parryFlash: boolean;
  hitTimer: number;
  dashing: boolean;
  ko: boolean;
  koTimer: number;
  victory: boolean;
  specialReady: boolean;
}

export interface StickmanRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  shadow: THREE.Mesh;
  auraRing: THREE.Mesh;
  setProfile: (profile: FighterProfile) => void;
  updatePose: (input: StickmanPoseInput) => void;
  dispose: () => void;
}

/**
 * High-detail muscular 90s comic-book superhero 3D rig with:
 * - Glossy clearcoat suit with black comic-inked muscle contours
 * - Sculpted pecs, abs, lats, biceps, forearms, quads & calves
 * - Tactical yellow/accent utility belt with pouches & X-emblem buckle
 * - Diagonal chest harness strap with circular badge
 * - Double-buckled thigh straps, cuffed tactical gauntlets & knee-high boots
 * - Sculpted jaw/skin lower face, wrap-around visor & swept comic hair
 */
export function createStickmanRig(initialProfile: FighterProfile): StickmanRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  let disposables: Array<{ dispose: () => void }> = [];
  let parts: {
    hip: THREE.Group;
    torso: THREE.Group;
    head: THREE.Group;
    leftShoulder: THREE.Group;
    leftElbow: THREE.Group;
    rightShoulder: THREE.Group;
    rightElbow: THREE.Group;
    leftHip: THREE.Group;
    leftKnee: THREE.Group;
    rightHip: THREE.Group;
    rightKnee: THREE.Group;
    capeSegments: THREE.Group[];
    shieldDome: THREE.Mesh;
    suitMat: THREE.MeshPhysicalMaterial;
    gearMat: THREE.MeshStandardMaterial;
    eyeMat: THREE.MeshStandardMaterial;
    gloveMats: THREE.MeshStandardMaterial[];
  } | null = null;

  // Grounded studio contact shadow directly beneath hero feet
  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(1.9, 1.15);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;

  // Subtle foot energy aura ring when special >= 70%
  const auraGeo = new THREE.RingGeometry(0.58, 0.78, 36);
  const auraMat = new THREE.MeshBasicMaterial({
    color: initialProfile.accentColor,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(auraGeo, auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.025;

  const buildFromProfile = (profile: FighterProfile): void => {
    while (bodyPivot.children.length > 0) {
      bodyPivot.remove(bodyPivot.children[0]);
    }
    disposables.forEach((d) => d.dispose());
    disposables = [];

    const track = <T extends { dispose: () => void }>(d: T): T => {
      disposables.push(d);
      return d;
    };

    const bulk = profile.bulk;

    // Comic-inked glossy muscle textures
    const torsoTex = track(createComicSuitTexture(profile.primaryColor, 'torso', 4));
    const limbTex = track(createComicSuitTexture(profile.primaryColor, 'limb', 4));

    // High-gloss comic suit (like the shiny cobalt blue & black inked figure in the screenshot!)
    const suitMat = track(
      new THREE.MeshPhysicalMaterial({
        map: torsoTex,
        color: 0xffffff,
        roughness: 0.3,
        metalness: 0.2,
        clearcoat: 0.92,
        clearcoatRoughness: 0.14,
      })
    );
    const limbSuitMat = track(
      new THREE.MeshPhysicalMaterial({
        map: limbTex,
        color: 0xffffff,
        roughness: 0.3,
        metalness: 0.2,
        clearcoat: 0.92,
        clearcoatRoughness: 0.14,
      })
    );

    // Satin comic yellow/gold tactical gear (boots, gloves, belt, harness, straps, briefs)
    const gearMat = track(
      new THREE.MeshStandardMaterial({
        color: profile.accentColor,
        roughness: 0.44,
        metalness: 0.14,
      })
    );
    const buckleMat = track(
      new THREE.MeshStandardMaterial({
        color: profile.secondaryColor,
        roughness: 0.35,
        metalness: 0.65,
      })
    );
    const redBadgeMat = track(
      new THREE.MeshStandardMaterial({
        color: profile.id === 'blaze' || profile.id === 'darklord' ? 0xe11d48 : profile.eyeColor,
        emissive: profile.id === 'blaze' || profile.id === 'darklord' ? 0x991b1b : 0x000000,
        emissiveIntensity: 0.55,
        roughness: 0.28,
        metalness: 0.35,
      })
    );
    const skinMat = track(
      new THREE.MeshStandardMaterial({
        color: profile.isHero ? 0xe8b69b : profile.id === 'frost' ? 0xc7e6f5 : 0x52525b,
        roughness: 0.58,
        metalness: 0.04,
      })
    );
    const hairMat = track(
      new THREE.MeshStandardMaterial({
        color:
          profile.id === 'blaze'
            ? 0x7c2214 // iconic auburn-red swept hair!
            : profile.id === 'lion'
              ? 0xd97706
              : profile.id === 'volt'
                ? 0xfacc15
                : profile.secondaryColor,
        roughness: 0.46,
        metalness: 0.12,
      })
    );
    const eyeMat = track(
      new THREE.MeshStandardMaterial({
        color: profile.eyeColor,
        emissive: profile.eyeColor,
        emissiveIntensity: 1.9,
        roughness: 0.12,
      })
    );

    const gloveMatL = gearMat.clone();
    const gloveMatR = gearMat.clone();
    track(gloveMatL);
    track(gloveMatR);

    auraMat.color.setHex(profile.accentColor);

    // Note: Local +X faces forward (toward opponent), Y is up, Z is left/right width
    const hip = new THREE.Group();
    hip.position.y = 1.06;
    bodyPivot.add(hip);

    // --- SCULPTED PELVIS / BRIEFS & TACTICAL UTILITY BELT ---
    const briefsGeo = track(new THREE.CylinderGeometry(0.24 * bulk, 0.15 * bulk, 0.28, 16));
    const briefs = new THREE.Mesh(briefsGeo, gearMat);
    briefs.scale.set(0.76, 1, 1.18);
    briefs.position.y = -0.02;
    briefs.castShadow = true;
    hip.add(briefs);

    const groinCapGeo = track(new THREE.SphereGeometry(0.155 * bulk, 12, 10));
    const groinCap = new THREE.Mesh(groinCapGeo, gearMat);
    groinCap.scale.set(0.95, 0.78, 0.85);
    groinCap.position.set(0.06 * bulk, -0.14, 0);
    hip.add(groinCap);

    // Utility Belt band
    const beltGeo = track(new THREE.CylinderGeometry(0.255 * bulk, 0.245 * bulk, 0.11, 20));
    const belt = new THREE.Mesh(beltGeo, gearMat);
    belt.scale.set(0.78, 1, 1.18);
    belt.position.y = 0.12;
    belt.castShadow = true;
    hip.add(belt);

    // Sculpted tactical utility pouches all around belt
    const pouchGeo = track(new THREE.BoxGeometry(0.085, 0.11, 0.08));
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      if (Math.cos(ang) > 0.82) continue; // leave space for front center buckle
      const pouch = new THREE.Mesh(pouchGeo, gearMat);
      pouch.position.set(
        Math.cos(ang) * 0.2 * bulk,
        0.125,
        Math.sin(ang) * 0.3 * bulk
      );
      pouch.rotation.y = -ang;
      pouch.castShadow = true;
      hip.add(pouch);
    }

    // Center X-emblem belt buckle
    const buckleFrameGeo = track(new THREE.BoxGeometry(0.07, 0.135, 0.165));
    const buckleFrame = new THREE.Mesh(buckleFrameGeo, buckleMat);
    buckleFrame.position.set(0.19 * bulk, 0.125, 0);
    hip.add(buckleFrame);

    const buckleCoreGeo = track(new THREE.BoxGeometry(0.08, 0.095, 0.115));
    const buckleCore = new THREE.Mesh(buckleCoreGeo, redBadgeMat);
    buckleCore.position.set(0.195 * bulk, 0.125, 0);
    hip.add(buckleCore);

    // Cross bars making the iconic X inside buckle
    const xBarGeo = track(new THREE.BoxGeometry(0.085, 0.115, 0.022));
    for (const rot of [0.78, -0.78]) {
      const bar = new THREE.Mesh(xBarGeo, buckleMat);
      bar.position.set(0.2 * bulk, 0.125, 0);
      bar.rotation.x = rot;
      hip.add(bar);
    }

    // --- SCULPTED V-TAPERED HERO TORSO ---
    const torso = new THREE.Group();
    torso.position.y = 0.15;
    hip.add(torso);

    // Tapered muscular abdomen
    const absGeo = track(new THREE.CylinderGeometry(0.26 * bulk, 0.21 * bulk, 0.34, 16));
    const abs = new THREE.Mesh(absGeo, suitMat);
    abs.scale.set(0.78, 1, 1.15);
    abs.position.y = 0.16;
    abs.castShadow = true;
    torso.add(abs);

    // Broad muscular ribcage & lats
    const chestGeo = track(new THREE.CylinderGeometry(0.32 * bulk, 0.25 * bulk, 0.44, 18));
    const chest = new THREE.Mesh(chestGeo, suitMat);
    chest.scale.set(0.78, 1, 1.24);
    chest.position.y = 0.5;
    chest.castShadow = true;
    torso.add(chest);

    // Sculpted dual pectoral plates for heroic comic chest volume
    const pecGeo = track(new THREE.SphereGeometry(0.165 * bulk, 14, 12));
    for (const side of [-1, 1]) {
      const pec = new THREE.Mesh(pecGeo, suitMat);
      pec.scale.set(0.88, 0.85, 1.1);
      pec.position.set(0.13 * bulk, 0.53, side * 0.155 * bulk);
      pec.castShadow = true;
      torso.add(pec);
    }

    // Upper trapezius slope connecting chest to neck
    const trapGeo = track(new THREE.CylinderGeometry(0.14 * bulk, 0.29 * bulk, 0.16, 14));
    const trap = new THREE.Mesh(trapGeo, suitMat);
    trap.scale.set(0.75, 1, 1.18);
    trap.position.y = 0.74;
    torso.add(trap);

    // Iconic diagonal tactical yellow chest harness strap + vertical belly strap
    const diagStrapGeo = track(new THREE.BoxGeometry(0.39 * bulk, 0.11, 0.56 * bulk));
    const diagStrap = new THREE.Mesh(diagStrapGeo, gearMat);
    diagStrap.position.set(0.05 * bulk, 0.52, -0.02);
    diagStrap.rotation.x = 0.58;
    diagStrap.scale.set(1.06, 0.9, 1.05);
    torso.add(diagStrap);

    const vStrapGeo = track(new THREE.BoxGeometry(0.075, 0.54, 0.085));
    const vStrap = new THREE.Mesh(vStrapGeo, gearMat);
    vStrap.position.set(0.22 * bulk, 0.29, 0.11 * bulk);
    torso.add(vStrap);

    // Circular chest emblem badge on strap
    const badgeOuterGeo = track(new THREE.CylinderGeometry(0.095, 0.095, 0.055, 16));
    const badgeOuter = new THREE.Mesh(badgeOuterGeo, buckleMat);
    badgeOuter.rotation.z = Math.PI / 2;
    badgeOuter.position.set(0.265 * bulk, 0.56, 0.125 * bulk);
    torso.add(badgeOuter);

    const badgeInnerGeo = track(new THREE.CylinderGeometry(0.068, 0.068, 0.06, 16));
    const badgeInner = new THREE.Mesh(badgeInnerGeo, redBadgeMat);
    badgeInner.rotation.z = Math.PI / 2;
    badgeInner.position.set(0.272 * bulk, 0.56, 0.125 * bulk);
    torso.add(badgeInner);

    // --- HEAD, SCULPTED JAW, VISOR & COMIC HAIR ---
    const head = new THREE.Group();
    head.position.set(0, 0.82, 0);
    torso.add(head);

    const neckGeo = track(new THREE.CylinderGeometry(0.095 * bulk, 0.115 * bulk, 0.16, 12));
    const neck = new THREE.Mesh(neckGeo, suitMat);
    neck.position.y = 0.06;
    head.add(neck);

    // Cranium cowl (suit colored)
    const skullGeo = track(new THREE.SphereGeometry(0.215, 20, 18));
    const skull = new THREE.Mesh(skullGeo, suitMat);
    skull.scale.set(0.95, 1.12, 0.9);
    skull.position.y = 0.27;
    skull.castShadow = true;
    head.add(skull);

    // Exposed sculpted lower face / strong comic jawline
    const jawGeo = track(new THREE.BoxGeometry(0.22, 0.165, 0.24));
    const jaw = new THREE.Mesh(jawGeo, skinMat);
    jaw.position.set(0.095, 0.205, 0);
    head.add(jaw);

    const chinGeo = track(new THREE.SphereGeometry(0.105, 12, 10));
    const chin = new THREE.Mesh(chinGeo, skinMat);
    chin.scale.set(0.95, 0.72, 0.95);
    chin.position.set(0.125, 0.135, 0);
    head.add(chin);

    const noseGeo = track(new THREE.ConeGeometry(0.036, 0.085, 6));
    const nose = new THREE.Mesh(noseGeo, skinMat);
    nose.rotation.z = -Math.PI / 2.2;
    nose.position.set(0.21, 0.255, 0);
    head.add(nose);

    // Iconic wrap-around tactical visor with glowing slit (matching reference!)
    const visorHousingGeo = track(new THREE.CylinderGeometry(0.215, 0.205, 0.105, 20, 1, false, -1.15, 2.3));
    const visorHousing = new THREE.Mesh(visorHousingGeo, gearMat);
    visorHousing.rotation.y = Math.PI / 2;
    visorHousing.position.set(0.035, 0.305, 0);
    head.add(visorHousing);

    const visorSlitGeo = track(new THREE.CylinderGeometry(0.224, 0.218, 0.046, 20, 1, false, -1.0, 2.0));
    const visorSlit = new THREE.Mesh(visorSlitGeo, eyeMat);
    visorSlit.rotation.y = Math.PI / 2;
    visorSlit.position.set(0.04, 0.308, 0);
    head.add(visorSlit);

    // Hair / Crest / Helmet details
    if (profile.crest === 'visor' || profile.crest === 'lightning') {
      // Swept sculpted comic hero hair volume (auburn-red for Blaze!)
      const hairBaseGeo = track(new THREE.SphereGeometry(0.22, 14, 12));
      const hairBase = new THREE.Mesh(hairBaseGeo, hairMat);
      hairBase.scale.set(1.06, 0.52, 0.96);
      hairBase.position.set(0.0, 0.435, 0);
      head.add(hairBase);

      const lockGeo = track(new THREE.SphereGeometry(0.095, 10, 8));
      for (let i = -2; i <= 2; i++) {
        const lock = new THREE.Mesh(lockGeo, hairMat);
        lock.scale.set(1.45, 0.72, 0.72);
        lock.position.set(0.08 - Math.abs(i) * 0.045, 0.45 + (i === 0 ? 0.03 : 0), i * 0.075);
        lock.rotation.z = -0.25;
        lock.rotation.y = i * 0.14;
        head.add(lock);
      }
    } else if (profile.crest === 'mane') {
      const spikeGeo = track(new THREE.ConeGeometry(0.09, 0.28, 6));
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const sp = new THREE.Mesh(spikeGeo, hairMat);
        sp.position.set(-0.04, 0.3 + Math.cos(ang) * 0.22, Math.sin(ang) * 0.22);
        sp.rotation.x = ang;
        sp.rotation.z = 0.3;
        head.add(sp);
      }
    } else if (profile.crest === 'horns') {
      const hornGeo = track(new THREE.ConeGeometry(0.068, 0.38, 8));
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(hornGeo, gearMat);
        horn.position.set(0.04, 0.5, side * 0.18);
        horn.rotation.x = side * 0.45;
        horn.rotation.z = -0.28;
        head.add(horn);
      }
    } else if (profile.crest === 'shield') {
      const finGeo = track(new THREE.BoxGeometry(0.36, 0.1, 0.1));
      const fin = new THREE.Mesh(finGeo, gearMat);
      fin.position.set(0.02, 0.49, 0);
      head.add(fin);
    } else if (profile.crest === 'crown' || profile.crest === 'spikes') {
      const cGeo = track(new THREE.ConeGeometry(0.055, 0.24, 5));
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const c = new THREE.Mesh(cGeo, gearMat);
        c.position.set(Math.cos(ang) * 0.14, 0.49, Math.sin(ang) * 0.14);
        head.add(c);
      }
    }

    // Optional segmented heroic cape (only for fighters with capeColor)
    const capeSegments: THREE.Group[] = [];
    if (profile.capeColor !== null) {
      const capeMat = track(
        new THREE.MeshStandardMaterial({
          color: profile.capeColor,
          roughness: 0.72,
          metalness: 0.06,
          side: THREE.DoubleSide,
        })
      );
      let parent: THREE.Object3D = torso;
      for (let i = 0; i < 3; i++) {
        const seg = new THREE.Group();
        seg.position.set(i === 0 ? -0.22 * bulk : 0, i === 0 ? 0.68 : -0.36, 0);
        const w = 0.52 + i * 0.08;
        const h = 0.4;
        const mesh = new THREE.Mesh(track(new THREE.PlaneGeometry(w, h)), capeMat);
        mesh.position.y = -h / 2;
        mesh.rotation.y = Math.PI / 2;
        mesh.castShadow = true;
        seg.add(mesh);
        parent.add(seg);
        capeSegments.push(seg);
        parent = seg;
      }
    }

    // --- MUSCULAR ARMS & CUFFED TACTICAL GAUNTLETS ---
    const makeArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(0, 0.66, side * 0.36 * bulk);
      torso.add(shoulder);

      // Sculpted spherical deltoid cap
      const deltGeo = track(new THREE.SphereGeometry(0.145 * bulk, 14, 12));
      const delt = new THREE.Mesh(deltGeo, limbSuitMat);
      delt.scale.set(0.95, 1.05, 0.95);
      delt.castShadow = true;
      shoulder.add(delt);

      // Bulging bicep / tricep upper arm
      const upperGeo = track(new THREE.CylinderGeometry(0.115 * bulk, 0.092 * bulk, 0.38, 12));
      const upper = new THREE.Mesh(upperGeo, limbSuitMat);
      upper.position.y = -0.2;
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.4;
      shoulder.add(elbow);

      // Muscular forearm + yellow cuffed tactical glove
      const gloveMat = side === -1 ? gloveMatL : gloveMatR;
      const forearmGeo = track(new THREE.CylinderGeometry(0.095 * bulk, 0.082 * bulk, 0.16, 12));
      const forearm = new THREE.Mesh(forearmGeo, limbSuitMat);
      forearm.position.y = -0.07;
      forearm.castShadow = true;
      elbow.add(forearm);

      const cuffGeo = track(new THREE.CylinderGeometry(0.118 * bulk, 0.094 * bulk, 0.25, 12));
      const cuff = new THREE.Mesh(cuffGeo, gloveMat);
      cuff.position.y = -0.23;
      cuff.castShadow = true;
      elbow.add(cuff);

      // Wrist strap bands on gauntlet
      const wristBandGeo = track(new THREE.TorusGeometry(0.102 * bulk, 0.018, 6, 16));
      for (const wy of [-0.15, -0.29]) {
        const band = new THREE.Mesh(wristBandGeo, gloveMat);
        band.rotation.x = Math.PI / 2;
        band.position.y = wy;
        elbow.add(band);
      }

      // Chunky comic fist
      const fistGeo = track(new THREE.BoxGeometry(0.155 * bulk, 0.16 * bulk, 0.14 * bulk));
      const fist = new THREE.Mesh(fistGeo, gloveMat);
      fist.position.set(0.015, -0.42, 0);
      fist.castShadow = true;
      elbow.add(fist);

      return { shoulder, elbow };
    };

    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);

    // --- MUSCULAR LEGS, DOUBLE THIGH STRAPS & KNEE-HIGH BOOTS ---
    const makeLeg = (side: -1 | 1) => {
      const legHip = new THREE.Group();
      legHip.position.set(0, -0.08, side * 0.175 * bulk);
      hip.add(legHip);

      // Thick sculpted thigh (quadriceps)
      const thighGeo = track(new THREE.CylinderGeometry(0.15 * bulk, 0.11 * bulk, 0.52, 14));
      const thigh = new THREE.Mesh(thighGeo, limbSuitMat);
      thigh.scale.set(1.06, 1, 0.96);
      thigh.position.y = -0.26;
      thigh.castShadow = true;
      legHip.add(thigh);

      // Iconic yellow tactical thigh strap(s) with side buckle clasps!
      const strapCount = side === 1 ? 2 : 1;
      for (let s = 0; s < strapCount; s++) {
        const sy = -0.26 - s * 0.11;
        const strapGeo = track(new THREE.TorusGeometry(0.128 * bulk, 0.025, 8, 20));
        const strap = new THREE.Mesh(strapGeo, gearMat);
        strap.rotation.x = Math.PI / 2;
        strap.position.y = sy;
        legHip.add(strap);

        const claspGeo = track(new THREE.BoxGeometry(0.06, 0.052, 0.05));
        const clasp = new THREE.Mesh(claspGeo, buckleMat);
        clasp.position.set(0.0, sy, side * 0.145 * bulk);
        legHip.add(clasp);
      }

      const knee = new THREE.Group();
      knee.position.y = -0.52;
      legHip.add(knee);

      // Sculpted knee cap
      const kneeCapGeo = track(new THREE.SphereGeometry(0.105 * bulk, 12, 10));
      const kneeCap = new THREE.Mesh(kneeCapGeo, limbSuitMat);
      kneeCap.position.set(0.03, 0, 0);
      knee.add(kneeCap);

      // Knee-high cuffed yellow combat boot!
      const bootCuffGeo = track(new THREE.CylinderGeometry(0.132 * bulk, 0.118 * bulk, 0.13, 14));
      const bootCuff = new THREE.Mesh(bootCuffGeo, gearMat);
      bootCuff.position.y = -0.07;
      bootCuff.castShadow = true;
      knee.add(bootCuff);

      const bootBandGeo = track(new THREE.TorusGeometry(0.122 * bulk, 0.018, 6, 16));
      const bootBand = new THREE.Mesh(bootBandGeo, gearMat);
      bootBand.rotation.x = Math.PI / 2;
      bootBand.position.y = -0.14;
      knee.add(bootBand);

      const shinGeo = track(new THREE.CylinderGeometry(0.115 * bulk, 0.088 * bulk, 0.36, 14));
      const shin = new THREE.Mesh(shinGeo, gearMat);
      shin.position.y = -0.28;
      shin.castShadow = true;
      knee.add(shin);

      // Sculpted armored boot foot + toe cap
      const footGeo = track(new THREE.BoxGeometry(0.32 * bulk, 0.125, 0.165 * bulk));
      const foot = new THREE.Mesh(footGeo, gearMat);
      foot.position.set(0.085, -0.44, 0);
      foot.castShadow = true;
      knee.add(foot);

      const toeGeo = track(new THREE.SphereGeometry(0.088 * bulk, 10, 8));
      const toe = new THREE.Mesh(toeGeo, gearMat);
      toe.scale.set(1.15, 0.65, 0.92);
      toe.position.set(0.22 * bulk, -0.45, 0);
      knee.add(toe);

      return { legHip, knee };
    };

    const leftLeg = makeLeg(-1);
    const rightLeg = makeLeg(1);

    // Translucent energy shield sphere shown while blocking
    const shieldGeo = track(new THREE.SphereGeometry(1.02, 20, 14));
    const shieldMat = track(
      new THREE.MeshBasicMaterial({
        color: profile.accentColor,
        transparent: true,
        opacity: 0.25,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const shieldDome = new THREE.Mesh(shieldGeo, shieldMat);
    shieldDome.position.set(0.22, 1.38, 0);
    shieldDome.visible = false;
    bodyPivot.add(shieldDome);

    parts = {
      hip,
      torso,
      head,
      leftShoulder: leftArm.shoulder,
      leftElbow: leftArm.elbow,
      rightShoulder: rightArm.shoulder,
      rightElbow: rightArm.elbow,
      leftHip: leftLeg.legHip,
      leftKnee: leftLeg.knee,
      rightHip: rightLeg.legHip,
      rightKnee: rightLeg.knee,
      capeSegments,
      shieldDome,
      suitMat,
      gearMat,
      eyeMat,
      gloveMats: [gloveMatL, gloveMatR],
    };
  };

  buildFromProfile(initialProfile);

  let currentProfile = initialProfile;

  const setProfile = (profile: FighterProfile): void => {
    currentProfile = profile;
    buildFromProfile(profile);
  };

  const updatePose = (input: StickmanPoseInput): void => {
    if (!parts) return;
    const {
      t,
      moveSpeed,
      facing,
      y,
      velY,
      attackKind,
      attackTimer,
      blocking,
      parryFlash,
      hitTimer,
      dashing,
      ko,
      koTimer,
      victory,
      specialReady,
    } = input;

    bodyPivot.rotation.y = facing >= 0 ? 0 : Math.PI;
    bodyPivot.rotation.x = 0;
    bodyPivot.position.y = y;
    bodyPivot.rotation.z = 0;

    // Grounded contact shadow tracks fighter X and scales with jump height
    const shadowScale = Math.max(0.45, 1 - y * 0.22);
    shadow.scale.set(shadowScale, shadowScale, 1);
    shadowMat.opacity = Math.max(0.18, 0.72 - y * 0.16);

    // Special-ready ground aura
    if (specialReady && !ko) {
      auraMat.opacity = 0.42 + Math.sin(t * 9) * 0.18;
      const s = 1 + Math.sin(t * 7) * 0.07;
      auraRing.scale.set(s, s, 1);
    } else {
      auraMat.opacity = 0;
    }

    // Hit / Parry emissive flash
    if (hitTimer > 0) {
      parts.suitMat.emissive.setHex(0xffffff);
      parts.suitMat.emissiveIntensity = Math.min(1.4, hitTimer * 7);
    } else if (parryFlash) {
      parts.suitMat.emissive.setHex(0xfbbf24);
      parts.suitMat.emissiveIntensity = 1.0;
    } else {
      parts.suitMat.emissive.setHex(0x000000);
      parts.suitMat.emissiveIntensity = 0;
    }

    // Shield visibility
    parts.shieldDome.visible = blocking && !ko;
    if (blocking) {
      const mat = parts.shieldDome.material as THREE.MeshBasicMaterial;
      mat.color.setHex(parryFlash ? 0xfbbf24 : currentProfile.accentColor);
      mat.opacity = parryFlash ? 0.52 : 0.22 + Math.sin(t * 14) * 0.04;
    }

    // Glove glow during attacks
    const atkGlow = attackKind !== 'none' ? (attackKind === 'special' ? 1.5 : 0.65) : 0;
    parts.gloveMats[0].emissive.setHex(currentProfile.accentColor);
    parts.gloveMats[1].emissive.setHex(currentProfile.accentColor);
    parts.gloveMats[0].emissiveIntensity = atkGlow;
    parts.gloveMats[1].emissiveIntensity = atkGlow;

    const absMove = Math.min(1, Math.abs(moveSpeed));
    const idleBob = Math.sin(t * 3.8) * 0.032;
    const walkPhase = t * 13.5;
    const legSwing = Math.sin(walkPhase) * 0.6 * absMove;

    // Athletic comic-book hero fighting stance (slightly angled toward camera to show off chest gear & visor!)
    parts.hip.position.y = 1.04 + idleBob - (blocking ? 0.08 : 0);
    parts.hip.rotation.set(0, -0.32, -0.04 * absMove);
    parts.torso.rotation.set(0, 0.34, -0.06);
    parts.head.rotation.set(0, -0.1, 0.04);

    // Guard arms
    parts.leftShoulder.rotation.set(0, 0, 0.56);
    parts.leftElbow.rotation.set(0, 0, 1.38);
    parts.rightShoulder.rotation.set(0, 0, 0.42);
    parts.rightElbow.rotation.set(0, 0, 1.52);

    // Athletic planted legs / running stride
    parts.leftHip.rotation.set(0, 0, 0.14 + legSwing);
    parts.leftKnee.rotation.set(0, 0, -0.18 - Math.max(0, -legSwing) * 0.55);
    parts.rightHip.rotation.set(0, 0, -0.18 - legSwing);
    parts.rightKnee.rotation.set(0, 0, -0.2 - Math.max(0, legSwing) * 0.55);

    if (y > 0.08) {
      const airFactor = THREE.MathUtils.clamp(velY / 6, -1, 1);
      parts.torso.rotation.z = -0.14 - airFactor * 0.12;
      parts.leftHip.rotation.z = 0.62;
      parts.leftKnee.rotation.z = -1.08;
      parts.rightHip.rotation.z = -0.28;
      parts.rightKnee.rotation.z = -0.68;
      parts.leftShoulder.rotation.z = 0.92;
      parts.rightShoulder.rotation.z = 0.35;
    }

    if (dashing) {
      parts.torso.rotation.z = -0.42;
      parts.hip.position.y = 0.94;
      parts.leftShoulder.rotation.z = -0.58;
      parts.rightShoulder.rotation.z = -0.4;
    }

    if (blocking) {
      parts.torso.rotation.z = 0.14;
      parts.leftShoulder.rotation.z = 1.24;
      parts.leftElbow.rotation.z = 1.3;
      parts.rightShoulder.rotation.z = 1.15;
      parts.rightElbow.rotation.z = 1.4;
    }

    if (attackKind !== 'none') {
      const p = Math.sin(attackTimer * Math.PI);
      if (attackKind === 'jab') {
        parts.torso.rotation.y = 0.55 * p;
        parts.torso.rotation.z = -0.16 * p;
        parts.leftShoulder.rotation.z = 1.55 * p + 0.5 * (1 - p);
        parts.leftElbow.rotation.z = 0.08 * p + 1.2 * (1 - p);
      } else if (attackKind === 'cross') {
        parts.torso.rotation.y = -0.62 * p;
        parts.torso.rotation.z = -0.24 * p;
        parts.rightShoulder.rotation.z = 1.62 * p + 0.4 * (1 - p);
        parts.rightElbow.rotation.z = 0.08 * p + 1.2 * (1 - p);
      } else if (attackKind === 'uppercut') {
        parts.torso.rotation.y = -0.45 * p;
        parts.torso.rotation.z = 0.28 * p;
        parts.rightShoulder.rotation.z = 2.65 * p;
        parts.rightElbow.rotation.z = 0.42;
      } else if (attackKind === 'kick') {
        parts.torso.rotation.z = 0.35 * p;
        parts.rightHip.rotation.z = 1.55 * p;
        parts.rightKnee.rotation.z = -0.05;
        parts.leftShoulder.rotation.z = 0.88;
        parts.rightShoulder.rotation.z = -0.5;
      } else if (attackKind === 'special') {
        // Iconic optic-blast visor salute pose when launching special!
        parts.torso.rotation.z = -0.18 * p;
        parts.rightShoulder.rotation.z = 1.95 * p + 0.5 * (1 - p);
        parts.rightElbow.rotation.z = 1.78 * p + 1.2 * (1 - p);
        parts.leftShoulder.rotation.z = 1.55;
        parts.leftElbow.rotation.z = 0.08;
      }
    }

    if (hitTimer > 0 && !ko) {
      const recoil = Math.min(1, hitTimer * 4);
      parts.torso.rotation.z = 0.45 * recoil;
      parts.head.rotation.z = 0.32 * recoil;
      parts.leftShoulder.rotation.z = -0.25;
      parts.rightShoulder.rotation.z = -0.35;
    }

    if (victory && !ko) {
      parts.hip.position.y = 1.04 + Math.abs(Math.sin(t * 4)) * 0.04;
      // Confident comic visor-salute pose!
      parts.torso.rotation.y = 0.12;
      parts.torso.rotation.z = 0.05;
      parts.rightShoulder.rotation.z = 1.9;
      parts.rightElbow.rotation.z = 1.75;
      parts.leftShoulder.rotation.z = 0.35;
      parts.leftElbow.rotation.z = 0.72;
    }

    if (ko) {
      const fall = Math.min(1, koTimer * 2.4);
      const eased = 1 - Math.pow(1 - fall, 3);
      bodyPivot.rotation.z = eased * (Math.PI / 2 - 0.06);
      bodyPivot.position.y = 0.24 * eased + y * (1 - eased);
      parts.leftShoulder.rotation.z = 1.85;
      parts.rightShoulder.rotation.z = 1.15;
    }

    const windSpeed = 0.3 + absMove * 0.42 + (dashing ? 0.5 : 0) + (y > 0.1 ? 0.32 : 0);
    parts.capeSegments.forEach((seg, idx) => {
      const wave = Math.sin(t * (7 + idx * 1.4) - idx * 0.85) * (0.14 + absMove * 0.12);
      seg.rotation.z = ko ? 0.05 : -windSpeed * (idx === 0 ? 1.15 : 0.45) + wave;
    });
  };

  const dispose = (): void => {
    disposables.forEach((d) => d.dispose());
    shadowTex.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
    auraGeo.dispose();
    auraMat.dispose();
  };

  return { root, bodyPivot, shadow, auraRing, setProfile, updatePose, dispose };
}
