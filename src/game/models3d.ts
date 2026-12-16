import * as THREE from 'three';
import type { ExeId, MapId, SurvivorId } from '../types/game';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  spinBall: THREE.Group;
  shieldMesh?: THREE.Mesh;
  tailsGroup?: THREE.Group;
  hammerPivot?: THREE.Group;
  auraLight?: THREE.PointLight;
}

function mat(
  color: number,
  roughness = 0.45,
  metalness = 0.08,
  emissive = 0x000000,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

function createShoe(shoeColor: number, strapColor = 0xffffff): THREE.Group {
  const g = new THREE.Group();
  const sole = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.14, 0.48),
    mat(0xe2e8f0, 0.6, 0.05)
  );
  sole.position.set(0, 0.07, 0.06);
  sole.castShadow = true;

  const upper = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.2, 0.44),
    mat(shoeColor, 0.35, 0.12)
  );
  upper.position.set(0, 0.2, 0.05);
  upper.castShadow = true;

  const strap = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.07, 0.14),
    mat(strapColor, 0.35, 0.1)
  );
  strap.position.set(0, 0.23, 0.06);

  const cuff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.15, 0.12, 10),
    mat(0xffffff, 0.65, 0.05)
  );
  cuff.position.set(0, 0.34, -0.02);

  g.add(sole, upper, strap, cuff);
  return g;
}

function createGlove(color = 0xffffff, spiked = false): THREE.Group {
  const g = new THREE.Group();
  const cuff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.11, 0.14, 10),
    mat(color, 0.6, 0.05)
  );
  cuff.position.y = -0.18;

  const fist = new THREE.Mesh(
    new THREE.SphereGeometry(spiked ? 0.22 : 0.16, 12, 10),
    mat(color, 0.45, 0.05)
  );
  fist.position.y = -0.34;
  fist.castShadow = true;
  g.add(cuff, fist);

  if (spiked) {
    const spikeMat = mat(0xf8fafc, 0.25, 0.35);
    for (const offset of [-0.08, 0.08]) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.15, 8), spikeMat);
      sp.rotation.x = Math.PI / 2;
      sp.position.set(offset, -0.34, 0.21);
      g.add(sp);
    }
  }
  return g;
}

export function buildSurvivorRig(id: SurvivorId): CharacterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const headGroup = new THREE.Group();
  root.add(bodyGroup);

  const palette = {
    sonic: {
      fur: 0x1d4ed8,
      muzzle: 0xf6c992,
      belly: 0xf6c992,
      eye: 0x10b981,
      shoe: 0xdc2626,
      spin: 0x38bdf8,
    },
    tails: {
      fur: 0xea8c15,
      muzzle: 0xfffbeb,
      belly: 0xfffbeb,
      eye: 0x0284c7,
      shoe: 0xdc2626,
      spin: 0xfbbf24,
    },
    knuckles: {
      fur: 0xdc2626,
      muzzle: 0xf6c992,
      belly: 0xdc2626,
      eye: 0x7c3aed,
      shoe: 0xdc2626,
      spin: 0xf43f5e,
    },
    amy: {
      fur: 0xf472b6,
      muzzle: 0xf6c992,
      belly: 0xef4444,
      eye: 0x10b981,
      shoe: 0xef4444,
      spin: 0xec4899,
    },
    eggman: {
      fur: 0xdc2626,
      muzzle: 0xf6c992,
      belly: 0x1e293b,
      eye: 0x38bdf8,
      shoe: 0x1e293b,
      spin: 0xf97316,
    },
  }[id];

  const furMat = mat(palette.fur, 0.42, 0.08);
  const muzzleMat = mat(palette.muzzle, 0.55, 0.04);
  const eyeWhiteMat = mat(0xffffff, 0.25, 0.05);
  const irisMat = mat(palette.eye, 0.2, 0.15);
  const pupilMat = mat(0x090d16, 0.15, 0.2);

  // Contact shadow disc
  const shadowGeo = new THREE.CircleGeometry(0.62, 20);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  // Torso
  if (id === 'amy') {
    const dress = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.44, 0.72, 14),
      mat(0xef4444, 0.45, 0.08)
    );
    dress.position.y = 0.96;
    dress.castShadow = true;
    bodyGroup.add(dress);
  } else if (id === 'eggman') {
    const eggTorso = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 16, 14),
      furMat
    );
    eggTorso.scale.set(1.06, 1.08, 0.96);
    eggTorso.position.y = 1.02;
    eggTorso.castShadow = true;
    bodyGroup.add(eggTorso);

    // Gold jacket clasps & cape trim
    const goldMat = mat(0xfacc15, 0.25, 0.65);
    for (const yPos of [1.18, 1.02, 0.86]) {
      const clasp = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.06, 0.08),
        goldMat
      );
      clasp.position.set(0, yPos, 0.42);
      bodyGroup.add(clasp);
    }

    // Twin-thruster Jetpack on back
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.48, 0.26),
      mat(0x475569, 0.35, 0.7)
    );
    pack.position.set(0, 1.05, -0.42);
    pack.castShadow = true;
    bodyGroup.add(pack);
    for (const side of [-1, 1]) {
      const nozzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.13, 0.26, 10),
        mat(0x1e293b, 0.4, 0.7)
      );
      nozzle.position.set(side * 0.14, 0.76, -0.44);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.24, 8),
        mat(0xf97316, 0.2, 0.1, 0xf59e0b, 1.4)
      );
      flame.rotation.x = Math.PI;
      flame.position.set(side * 0.14, 0.56, -0.44);
      bodyGroup.add(nozzle, flame);
    }
  } else {
    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.28, 0.34, 8, 12),
      furMat
    );
    torso.position.y = 0.98;
    torso.castShadow = true;
    bodyGroup.add(torso);

    const belly = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 10),
      id === 'knuckles' ? mat(0xffffff, 0.5, 0.05) : muzzleMat
    );
    belly.scale.set(0.95, 1.15, 0.65);
    belly.position.set(0, 0.96, id === 'knuckles' ? 0.18 : 0.16);
    if (id === 'knuckles') {
      belly.scale.set(1.1, 0.45, 0.55);
      belly.position.y = 1.08;
    }
    bodyGroup.add(belly);
  }

  // Head
  headGroup.position.y = id === 'eggman' ? 1.72 : 1.62;
  bodyGroup.add(headGroup);

  if (id === 'eggman') {
    const eggHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 18, 14),
      muzzleMat
    );
    eggHead.scale.set(0.96, 1.06, 0.96);
    eggHead.castShadow = true;
    headGroup.add(eggHead);

    // Pink nose
    const eggNose = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 10, 8),
      mat(0xfb7185, 0.45, 0.05)
    );
    eggNose.position.set(0, -0.02, 0.4);
    headGroup.add(eggNose);

    // Bushy signature brown mustache
    const stacheMat = mat(0x78350f, 0.72, 0.05);
    for (const side of [-1, 1]) {
      const stacheMain = new THREE.Mesh(
        new THREE.ConeGeometry(0.13, 0.48, 7),
        stacheMat
      );
      stacheMain.rotation.z = side * 1.28;
      stacheMain.position.set(side * 0.24, -0.1, 0.34);
      const stacheTip = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.32, 6),
        stacheMat
      );
      stacheTip.rotation.z = side * 0.9;
      stacheTip.position.set(side * 0.34, -0.2, 0.28);
      headGroup.add(stacheMain, stacheTip);
    }

    // Blue pince-nez glasses + green forehead goggles
    const glassMat = mat(0x0284c7, 0.12, 0.4, 0x38bdf8, 0.45);
    const goggleMat = mat(0x10b981, 0.2, 0.3, 0x059669, 0.4);
    const frameMat = mat(0x334155, 0.3, 0.6);
    for (const side of [-1, 1]) {
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12),
        glassMat
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(side * 0.14, 0.05, 0.36);

      const topGoggle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.08, 10),
        goggleMat
      );
      topGoggle.rotation.x = Math.PI / 2;
      topGoggle.position.set(side * 0.13, 0.26, 0.31);

      headGroup.add(lens, topGoggle);
    }
    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(0.39, 0.04, 6, 18),
      frameMat
    );
    strap.rotation.x = Math.PI / 2 - 0.35;
    strap.position.set(0, 0.18, 0.02);
    headGroup.add(strap);
  } else {
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), furMat);
    skull.castShadow = true;
    headGroup.add(skull);

    // Muzzle
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10), muzzleMat);
    muzzle.scale.set(1.18, 0.72, 0.85);
    muzzle.position.set(0, -0.1, 0.28);
    headGroup.add(muzzle);

    // Nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), pupilMat);
    nose.position.set(0, -0.02, 0.49);
    headGroup.add(nose);

    // Eyes
    for (const side of [-1, 1]) {
      const eyeSocket = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 12, 10),
        eyeWhiteMat
      );
      eyeSocket.scale.set(0.85, 1.2, 0.55);
      eyeSocket.position.set(side * 0.13, 0.07, 0.35);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), irisMat);
      iris.scale.set(0.85, 1.2, 0.5);
      iris.position.set(side * 0.13, 0.07, 0.4);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), pupilMat);
      pupil.position.set(side * 0.13, 0.07, 0.43);

      headGroup.add(eyeSocket, iris, pupil);

      // Ears
      const ear = new THREE.Mesh(
        new THREE.ConeGeometry(id === 'tails' ? 0.16 : 0.12, id === 'tails' ? 0.3 : 0.24, 6),
        furMat
      );
      ear.position.set(side * 0.26, 0.38, 0.02);
      ear.rotation.z = -side * 0.42;
      headGroup.add(ear);
    }
  }

  // Character-specific head quills / dreads / headband
  if (id === 'sonic') {
    for (const [yOff, zRot, len] of [
      [0.2, -0.35, 0.56],
      [0.02, -0.65, 0.52],
      [-0.14, -0.95, 0.44],
    ]) {
      const q = new THREE.Mesh(new THREE.ConeGeometry(0.15, len, 8), furMat);
      q.rotation.x = -Math.PI / 2 + zRot * 0.4;
      q.position.set(0, yOff, -0.38);
      q.castShadow = true;
      headGroup.add(q);
    }
  } else if (id === 'tails') {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 6), furMat);
    tuft.position.set(0, 0.38, 0.24);
    tuft.rotation.x = 0.5;
    headGroup.add(tuft);
  } else if (id === 'knuckles') {
    for (const side of [-1, 1]) {
      for (const zOff of [-0.08, 0.08]) {
        const dread = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.06, 0.55, 8),
          furMat
        );
        dread.position.set(side * 0.39, -0.14, zOff);
        dread.rotation.z = side * 0.32;
        dread.castShadow = true;
        headGroup.add(dread);
      }
    }
  } else if (id === 'amy') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.39, 0.055, 8, 20, Math.PI * 1.15),
      mat(0xef4444, 0.35, 0.1)
    );
    band.rotation.y = Math.PI * 0.42;
    band.rotation.x = -0.3;
    band.position.set(0, 0.16, 0.05);
    headGroup.add(band);

    for (const side of [-1, 1]) {
      const bob = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), furMat);
      bob.scale.set(0.85, 1.35, 0.9);
      bob.position.set(side * 0.34, -0.14, -0.08);
      headGroup.add(bob);
    }
  }

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(id === 'eggman' ? -0.46 : -0.34, 1.22, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(id === 'eggman' ? 0.46 : 0.34, 1.22, 0);

  for (const arm of [leftArm, rightArm]) {
    const limb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.07, 0.36, 8),
      id === 'sonic' ? muzzleMat : furMat
    );
    limb.position.y = -0.16;
    arm.add(limb);
    arm.add(createGlove(0xffffff, id === 'knuckles'));
  }
  bodyGroup.add(leftArm, rightArm);

  // Amy's Piko-Piko Hammer
  let hammerPivot: THREE.Group | undefined;
  if (id === 'amy') {
    hammerPivot = new THREE.Group();
    hammerPivot.position.set(0, -0.34, 0.08);
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.95, 8),
      mat(0xfbbf24, 0.35, 0.35)
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.z = 0.42;

    const headHammer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.58, 14),
      mat(0xef4444, 0.35, 0.15)
    );
    headHammer.rotation.z = Math.PI / 2;
    headHammer.position.z = 0.88;
    headHammer.castShadow = true;

    const bandHammer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.25, 0.24, 14),
      mat(0xfbbf24, 0.3, 0.45)
    );
    bandHammer.rotation.z = Math.PI / 2;
    bandHammer.position.z = 0.88;

    hammerPivot.add(handle, headHammer, bandHammer);
    rightArm.add(hammerPivot);
  }

  // Tails' twin tails
  let tailsGroup: THREE.Group | undefined;
  if (id === 'tails') {
    tailsGroup = new THREE.Group();
    tailsGroup.position.set(0, 0.78, -0.24);
    for (const side of [-1, 1]) {
      const t = new THREE.Group();
      t.rotation.y = side * 0.45;
      t.rotation.x = -0.65;
      const base = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.68, 10),
        furMat
      );
      base.rotation.x = -Math.PI / 2;
      base.position.z = -0.32;
      const tip = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 8),
        mat(0xfffbeb, 0.5, 0.05)
      );
      tip.position.z = -0.6;
      t.add(base, tip);
      tailsGroup.add(t);
    }
    bodyGroup.add(tailsGroup);
  }

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.16, 0.66, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.16, 0.66, 0);
  for (const leg of [leftLeg, rightLeg]) {
    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.065, 0.34, 8),
      furMat
    );
    thigh.position.y = -0.17;
    const shoe = createShoe(
      palette.shoe,
      id === 'knuckles' ? 0xfacc15 : 0xffffff
    );
    shoe.position.y = -0.64;
    leg.add(thigh, shoe);
  }
  bodyGroup.add(leftLeg, rightLeg);

  // Spin Ball Mesh (for Drop Dash / Dodge Roll)
  const spinBall = new THREE.Group();
  spinBall.position.y = 0.72;
  spinBall.visible = false;
  const ballCore = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.68, 1),
    mat(palette.fur, 0.25, 0.25, palette.spin, 0.45)
  );
  ballCore.castShadow = true;
  const ballRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.74, 0.07, 8, 20),
    mat(palette.spin, 0.2, 0.3, palette.spin, 0.75)
  );
  spinBall.add(ballCore, ballRing);
  root.add(spinBall);

  // Shield Bubble Mesh (for Escudo de Onda / Postura Férrea)
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 20, 16),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.32,
      roughness: 0.15,
      metalness: 0.2,
      depthWrite: false,
    })
  );
  shieldMesh.position.y = 1.05;
  shieldMesh.visible = false;
  root.add(shieldMesh);

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    spinBall,
    shieldMesh,
    tailsGroup,
    hammerPivot,
  };
}

export function buildExeRig(exeId: ExeId = 'x2011'): CharacterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const headGroup = new THREE.Group();
  root.add(bodyGroup);

  const isKolossos = exeId === 'kolossos';
  const isFleetway = exeId === 'fleetway';
  const isTripwire = exeId === 'tripwire';

  const furColor = isKolossos
    ? 0x3b1219
    : isFleetway
    ? 0xfacc15
    : isTripwire
    ? 0xc2781a
    : 0x1e293b;
  const muzzleColor = isKolossos
    ? 0x9f8589
    : isFleetway
    ? 0xfde68a
    : isTripwire
    ? 0xfef3c7
    : 0xcbd5e1;

  const furMat = mat(furColor, 0.45, isFleetway ? 0.25 : 0.15, isFleetway ? 0xca8a04 : 0x000000, isFleetway ? 0.25 : 0);
  const muzzleMat = mat(muzzleColor, 0.6, 0.05);
  const voidMat = mat(0x020617, 0.1, 0.1);
  const crimsonGlowMat = mat(0xef4444, 0.2, 0.2, 0xdc2626, 1.9);
  const crimsonClawMat = mat(0x991b1b, 0.3, 0.25, 0x7f1d1d, 0.45);

  if (isKolossos) {
    root.scale.set(1.24, 1.24, 1.24);
  } else if (isTripwire) {
    root.scale.set(0.92, 0.92, 0.92);
  }

  // Contact shadow
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(isKolossos ? 0.95 : 0.78, 22),
    new THREE.MeshBasicMaterial({
      color: isFleetway ? 0x78350f : 0x450a0a,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  // Torso
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(isKolossos ? 0.42 : 0.32, 0.44, 8, 12),
    furMat
  );
  torso.position.y = 1.12;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), muzzleMat);
  chest.scale.set(0.95, 1.15, 0.62);
  chest.position.set(0, 1.1, isKolossos ? 0.26 : 0.18);
  bodyGroup.add(chest);

  if (isKolossos) {
    // Exposed mutated shoulder spikes & rib scars
    const shoulderSpike = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.55, 7),
      crimsonClawMat
    );
    shoulderSpike.position.set(-0.46, 1.56, 0);
    shoulderSpike.rotation.z = 0.65;
    bodyGroup.add(shoulderSpike);
  } else if (!isFleetway && !isTripwire) {
    // Torn crimson scarf for 2011X
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.075, 8, 18),
      mat(0x991b1b, 0.55, 0.1, 0x450a0a, 0.3)
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.46;
    bodyGroup.add(scarf);
  }

  // Head
  headGroup.position.y = 1.86;
  bodyGroup.add(headGroup);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14), furMat);
  skull.castShadow = true;
  headGroup.add(skull);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), muzzleMat);
  muzzle.scale.set(1.22, 0.72, 0.85);
  muzzle.position.set(0, -0.11, 0.31);
  headGroup.add(muzzle);

  // Grin or stitched plush mouth
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(isTripwire ? 0.28 : 0.36, isTripwire ? 0.04 : 0.08, 0.08),
    voidMat
  );
  mouth.position.set(0, -0.17, 0.5);
  headGroup.add(mouth);

  // Eyes
  for (const side of [-1, 1]) {
    const socket = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 10),
      isFleetway ? mat(0xfef08a, 0.2, 0.1) : voidMat
    );
    socket.scale.set(0.9, 1.25, 0.55);
    socket.position.set(side * 0.14, 0.08, 0.38);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(isFleetway ? 0.068 : 0.052, 10, 8),
      crimsonGlowMat
    );
    pupil.position.set(side * 0.14, 0.08, 0.45);

    const ear = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, isTripwire ? 0.32 : 0.28, 6),
      furMat
    );
    ear.position.set(side * 0.28, 0.42, 0.02);
    ear.rotation.z = -side * 0.42;

    headGroup.add(socket, pupil, ear);
  }

  if (isTripwire) {
    // Iconic floating crimson antenna gem above Tails Doll's head
    const stalk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.48, 6),
      mat(0x475569, 0.4, 0.5)
    );
    stalk.position.set(0, 0.62, 0.08);
    stalk.rotation.x = 0.25;
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      crimsonGlowMat
    );
    gem.position.set(0, 0.88, 0.15);
    headGroup.add(stalk, gem);
  } else {
    // Spikes / upturned Super-Fleetway quills
    const quillPitch = isFleetway ? 0.45 : -0.3;
    for (const [yOff, zRot, len] of [
      [0.24, quillPitch, 0.68],
      [0.04, quillPitch - 0.32, 0.62],
      [-0.16, quillPitch - 0.62, 0.52],
    ]) {
      const q = new THREE.Mesh(new THREE.ConeGeometry(0.16, len, 7), furMat);
      q.rotation.x = -Math.PI / 2 + zRot * 0.42;
      q.position.set(0, yOff, -0.42);
      q.castShadow = true;
      headGroup.add(q);
    }
  }

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(isKolossos ? -0.48 : -0.4, 1.38, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(isKolossos ? 0.48 : 0.4, 1.38, 0);

  for (const [idx, arm] of [leftArm, rightArm].entries()) {
    const limb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.075, 0.42, 8),
      furMat
    );
    limb.position.y = -0.2;
    const hand = createGlove(
      isFleetway ? 0xffffff : isTripwire ? 0xfef3c7 : 0x334155,
      false
    );
    arm.add(limb, hand);

    if (isKolossos && idx === 1) {
      // Giant mutated spike blade on Kolossos' right arm
      const blade = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 1.1, 6),
        crimsonClawMat
      );
      blade.rotation.x = Math.PI / 2;
      blade.position.set(0, -0.34, 0.62);
      blade.castShadow = true;
      arm.add(blade);
    } else if (!isTripwire) {
      const claws = new THREE.Mesh(
        new THREE.ConeGeometry(0.06, 0.22, 6),
        isFleetway ? mat(0xfef08a, 0.2, 0.2, 0xf59e0b, 0.6) : crimsonClawMat
      );
      claws.rotation.x = Math.PI / 2;
      claws.position.set(0, -0.36, 0.22);
      arm.add(claws);
    }
  }
  bodyGroup.add(leftArm, rightArm);

  // Tripwire plush tails
  let tailsGroup: THREE.Group | undefined;
  if (isTripwire) {
    tailsGroup = new THREE.Group();
    tailsGroup.position.set(0, 0.82, -0.24);
    for (const side of [-1, 1]) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.64, 8), furMat);
      t.rotation.x = -Math.PI / 2 - 0.35;
      t.rotation.z = side * 0.4;
      t.position.set(side * 0.14, 0, -0.3);
      tailsGroup.add(t);
    }
    bodyGroup.add(tailsGroup);
  }

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.74, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.18, 0.74, 0);
  for (const leg of [leftLeg, rightLeg]) {
    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.07, 0.4, 8),
      furMat
    );
    thigh.position.y = -0.2;
    const shoe = createShoe(
      isFleetway ? 0xdc2626 : isTripwire ? 0x92400e : 0x7f1d1d,
      isFleetway ? 0xfacc15 : 0x94a3b8
    );
    shoe.position.y = -0.7;
    leg.add(thigh, shoe);
  }
  bodyGroup.add(leftLeg, rightLeg);

  const spinBall = new THREE.Group();
  spinBall.visible = false;
  root.add(spinBall);

  // Colored PointLight Aura
  const auraLight = new THREE.PointLight(
    isFleetway ? 0xf59e0b : 0xdc2626,
    isFleetway ? 3.4 : 2.8,
    10
  );
  auraLight.position.set(0, 1.5, 0);
  root.add(auraLight);

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    spinBall,
    tailsGroup,
    auraLight,
  };
}

export function createMapFloorTexture(
  mapId: MapId,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const palettes: Record<MapId, { a: string; b: string; speckA: string; speckB: string }> = {
    green_hill: {
      a: '#142B24',
      b: '#0D1C19',
      speckA: 'rgba(34, 197, 94, 0.09)',
      speckB: 'rgba(15, 23, 42, 0.16)',
    },
    you_cant_run: {
      a: '#21242E',
      b: '#171921',
      speckA: 'rgba(249, 115, 22, 0.14)',
      speckB: 'rgba(220, 38, 38, 0.12)',
    },
    angel_island: {
      a: '#2B2216',
      b: '#1C1711',
      speckA: 'rgba(245, 158, 11, 0.14)',
      speckB: 'rgba(34, 197, 94, 0.08)',
    },
    castle_of_x: {
      a: '#1C1326',
      b: '#120C1A',
      speckA: 'rgba(168, 85, 247, 0.14)',
      speckB: 'rgba(225, 29, 72, 0.12)',
    },
    not_perfect: {
      a: '#1A132B',
      b: '#0E0A17',
      speckA: 'rgba(236, 72, 153, 0.22)',
      speckB: 'rgba(56, 189, 248, 0.16)',
    },
  };

  const pal = palettes[mapId];
  const cells = 4;
  const cellSize = size / cells;
  for (let gx = 0; gx < cells; gx++) {
    for (let gy = 0; gy < cells; gy++) {
      const even = (gx + gy) % 2 === 0;
      ctx.fillStyle = even ? pal.a : pal.b;
      ctx.fillRect(gx * cellSize, gy * cellSize, cellSize, cellSize);

      if (mapId === 'you_cant_run' || mapId === 'castle_of_x') {
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 3;
        ctx.strokeRect(gx * cellSize + 4, gy * cellSize + 4, cellSize - 8, cellSize - 8);
      }

      if (mapId === 'not_perfect' && (gx + gy) % 3 === 0) {
        ctx.fillStyle = 'rgba(236, 72, 153, 0.16)';
        ctx.fillRect(gx * cellSize + 8, gy * cellSize + 18, cellSize - 16, 6);
      }

      ctx.fillStyle = even ? pal.speckA : pal.speckB;
      for (let i = 0; i < 16; i++) {
        ctx.fillRect(
          gx * cellSize + Math.random() * cellSize,
          gy * cellSize + Math.random() * cellSize,
          4,
          4
        );
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.anisotropy = maxAnisotropy;
  return tex;
}
