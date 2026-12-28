import * as THREE from 'three';
import {
  SHOP_ITEMS,
  type EnemyKind,
  type PetKind,
  type RpgHeroSave,
  type RpgWorldDef,
} from '../../../types/rpg';

export interface RiggedHero {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
}

export interface RiggedElder {
  group: THREE.Group;
  waveArm: THREE.Group;
  indicator: THREE.Mesh;
  staffOrb: THREE.Mesh;
}

export interface RiggedPortal {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  vortex: THREE.Mesh;
  gems: THREE.Mesh[];
}

export interface RiggedEnemy {
  group: THREE.Group;
  body: THREE.Group;
  leftWing?: THREE.Mesh;
  rightWing?: THREE.Mesh;
}

let _useFastMaterials = false;

export function setFastMaterialsMode(enabled: boolean): void {
  _useFastMaterials = enabled;
}

function makeMat(
  color: string | number,
  roughness = 0.65,
  metalness = 0.05,
  extras?: Partial<THREE.MeshStandardMaterialParameters>
): THREE.Material {
  if (_useFastMaterials) {
    return new THREE.MeshLambertMaterial({
      color,
      emissive: extras?.emissive ?? 0x000000,
      emissiveIntensity: extras?.emissiveIntensity ?? 1,
      transparent: extras?.transparent ?? false,
      opacity: extras?.opacity ?? 1,
      side: extras?.side ?? THREE.FrontSide,
    });
  }
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extras,
  });
}

function addShadowDisc(parent: THREE.Object3D, radius: number, opacity = 0.34): void {
  const geo = new THREE.CircleGeometry(radius, 12);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(geo, mat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.03;
  parent.add(disc);
}

/**
 * Generates a subtle organic ground albedo canvas texture (zero external files).
 */
export function createGroundTexture(
  baseHex: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = _useFastMaterials ? 256 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const patchCount = _useFastMaterials ? 48 : 95;
  const scale = size / 512;
  for (let i = 0; i < patchCount; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = (16 + Math.random() * 44) * scale;
    ctx.fillStyle = i % 3 === 0 ? accentHex : baseHex;
    ctx.globalAlpha = 0.14 + Math.random() * 0.1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = '#ffffff';
  const dotCount = _useFastMaterials ? 48 : 120;
  for (let i = 0; i < dotCount; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillRect(x, y, 3, 3);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.anisotropy = _useFastMaterials ? 1 : Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Composite 3D Hero with gender silhouette (dress vs tunic), 7 hair styles,
 * equipped outfits, hats, capes, and weapons. Bottom-center pivot at y = 0.
 */
export function buildHero3D(hero: RpgHeroSave): RiggedHero {
  const group = new THREE.Group();
  addShadowDisc(group, 0.72, 0.35);

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const skinMat = makeMat('#fed7aa', 0.78, 0.0);
  const outfitColor = hero.equippedOutfit
    ? SHOP_ITEMS.find((i) => i.id === hero.equippedOutfit)?.color ?? hero.outfitColor
    : hero.outfitColor;
  const outfitMat = makeMat(outfitColor, 0.58, hero.equippedOutfit === 'outfit_knight' ? 0.55 : 0.08);
  const hairMat = makeMat(hero.hairColor, 0.72, 0.04);
  const bootMat = makeMat('#451a03', 0.55, 0.08);
  const goldMat = makeMat('#f59e0b', 0.22, 0.88);
  const darkMat = makeMat('#0f172a', 0.35, 0.1);

  // Legs / Boots
  const legGeo = new THREE.CapsuleGeometry(0.16, 0.28, 6, 10);
  const leftLeg = new THREE.Mesh(legGeo, bootMat);
  leftLeg.position.set(-0.21, 0.3, 0);
  leftLeg.castShadow = true;
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, bootMat);
  rightLeg.position.set(0.21, 0.3, 0);
  rightLeg.castShadow = true;
  bodyGroup.add(rightLeg);

  // Torso (cute flared dress for girl, rounded tunic for boy)
  if (hero.gender === 'girl') {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.58, 0.86, 16), outfitMat);
    skirt.position.y = 0.85;
    skirt.castShadow = true;
    bodyGroup.add(skirt);
  } else {
    const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.84, 14), outfitMat);
    tunic.position.y = 0.86;
    tunic.castShadow = true;
    bodyGroup.add(tunic);
  }

  // Belt & golden buckle
  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(hero.gender === 'girl' ? 0.37 : 0.38, 0.055, 8, 20),
    bootMat
  );
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.78;
  bodyGroup.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.09), goldMat);
  buckle.position.set(0, 0.78, 0.4);
  bodyGroup.add(buckle);

  // Royal / Star cape
  if (hero.equippedOutfit === 'outfit_royal' || hero.equippedOutfit === 'outfit_star') {
    const capeMat = makeMat(
      hero.equippedOutfit === 'outfit_star' ? '#5b21b6' : '#991b1b',
      0.7,
      0.08,
      { side: THREE.DoubleSide }
    );
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.07), capeMat);
    cape.position.set(0, 0.88, -0.39);
    cape.rotation.x = 0.18;
    cape.castShadow = true;
    bodyGroup.add(cape);
  }

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.48, 1.12, 0);
  const lSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.28, 6, 8), outfitMat);
  lSleeve.position.y = -0.18;
  lSleeve.castShadow = true;
  leftArm.add(lSleeve);
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 10), skinMat);
  lHand.position.y = -0.4;
  leftArm.add(lHand);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.48, 1.12, 0);
  const rSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.28, 6, 8), outfitMat);
  rSleeve.position.y = -0.18;
  rSleeve.castShadow = true;
  rightArm.add(rSleeve);
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 10), skinMat);
  rHand.position.y = -0.4;
  rightArm.add(rHand);
  bodyGroup.add(rightArm);

  // Equipped Weapon in right hand
  if (hero.equippedWeapon === 'weapon_sun' || hero.equippedWeapon === 'weapon_rainbow') {
    const bladeColor = hero.equippedWeapon === 'weapon_rainbow' ? '#ec4899' : '#fb923c';
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 8), bootMat);
    hilt.position.set(0.08, -0.4, 0.2);
    hilt.rotation.x = Math.PI / 2.6;
    rightArm.add(hilt);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.08), goldMat);
    guard.position.set(0.08, -0.27, 0.34);
    rightArm.add(guard);
    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 0.9, 4),
      makeMat(bladeColor, 0.2, 0.72, { emissive: bladeColor, emissiveIntensity: 0.25 })
    );
    blade.position.set(0.08, 0.14, 0.62);
    blade.rotation.x = Math.PI / 2.6;
    blade.castShadow = true;
    rightArm.add(blade);
  } else {
    const staffMat = makeMat(hero.equippedWeapon ? '#0284c7' : '#854d0e', 0.45, hero.equippedWeapon ? 0.55 : 0.05);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 1.45, 8), staffMat);
    staff.position.set(0.08, -0.05, 0.26);
    staff.rotation.x = 0.2;
    staff.castShadow = true;
    rightArm.add(staff);
    const orbColor = hero.equippedWeapon ? '#38bdf8' : '#fbbf24';
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 12, 12),
      makeMat(orbColor, 0.18, 0.35, { emissive: orbColor, emissiveIntensity: 0.4 })
    );
    orb.position.set(0.08, 0.7, 0.42);
    rightArm.add(orb);
  }

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.72, 0);
  bodyGroup.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.49, 20, 18), skinMat);
  skull.castShadow = true;
  head.add(skull);

  // Cute Eyes + Shine + Rosy Cheeks
  const eyeGeo = new THREE.SphereGeometry(0.068, 10, 10);
  const lEye = new THREE.Mesh(eyeGeo, darkMat);
  lEye.position.set(-0.17, 0.02, 0.44);
  head.add(lEye);
  const rEye = new THREE.Mesh(eyeGeo, darkMat);
  rEye.position.set(0.17, 0.02, 0.44);
  head.add(rEye);

  const cheekGeo = new THREE.SphereGeometry(0.075, 8, 8);
  const cheekMat = makeMat('#fda4af', 0.85, 0);
  const lCheek = new THREE.Mesh(cheekGeo, cheekMat);
  lCheek.scale.set(1.2, 0.65, 0.4);
  lCheek.position.set(-0.27, -0.1, 0.39);
  head.add(lCheek);
  const rCheek = new THREE.Mesh(cheekGeo, cheekMat);
  rCheek.scale.set(1.2, 0.65, 0.4);
  rCheek.position.set(0.27, -0.1, 0.39);
  head.add(rCheek);

  // Smile
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 6, 12, Math.PI), bootMat);
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.12, 0.46);
  head.add(smile);

  // Hair base dome
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.525, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCap.position.y = 0.04;
  hairCap.rotation.x = -0.12;
  hairCap.castShadow = true;
  head.add(hairCap);

  if (hero.hairStyle === 'curly') {
    const offsets = [
      [-0.36, 0.28, 0.14],
      [0.36, 0.28, 0.14],
      [-0.2, 0.45, 0.1],
      [0.2, 0.45, 0.1],
      [0, 0.48, -0.05],
    ];
    for (const [ox, oy, oz] of offsets) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), hairMat);
      puff.position.set(ox, oy, oz);
      head.add(puff);
    }
  } else if (hero.hairStyle === 'long') {
    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.88, 0.34), hairMat);
    backHair.position.set(0, -0.26, -0.29);
    backHair.castShadow = true;
    head.add(backHair);
  } else if (hero.hairStyle === 'spiky') {
    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 6), hairMat);
      spike.position.set(i * 0.17, 0.52, -0.02 + Math.abs(i) * 0.05);
      spike.rotation.z = -i * 0.24;
      head.add(spike);
    }
  } else if (hero.hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 12), hairMat);
    bun.position.set(0, 0.56, -0.12);
    head.add(bun);
  } else if (hero.hairStyle === 'ponytail') {
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.46, 6, 10), hairMat);
    tail.position.set(0, 0.06, -0.56);
    tail.rotation.x = 0.52;
    head.add(tail);
  } else if (hero.hairStyle === 'buns') {
    const lb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), hairMat);
    lb.position.set(-0.42, 0.42, -0.08);
    head.add(lb);
    const rb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), hairMat);
    rb.position.set(0.42, 0.42, -0.08);
    head.add(rb);
  }

  // Cute Girl Ribbon Bow if no hat
  if (hero.gender === 'girl' && !hero.equippedHat) {
    const bowMat = makeMat('#fb7185', 0.5, 0.05);
    const lBow = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), bowMat);
    lBow.scale.set(1.2, 0.8, 0.55);
    lBow.position.set(0.18, 0.48, 0.24);
    head.add(lBow);
    const rBow = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), bowMat);
    rBow.scale.set(1.2, 0.8, 0.55);
    rBow.position.set(0.37, 0.44, 0.22);
    head.add(rBow);
  }

  // Equipped Hats
  if (hero.equippedHat === 'hat_wizard') {
    const hatMat = makeMat('#1d4ed8', 0.62, 0.08);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 0.08, 18), hatMat);
    brim.position.y = 0.38;
    head.add(brim);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.92, 16), hatMat);
    cone.position.set(0, 0.82, -0.04);
    cone.rotation.x = -0.14;
    cone.castShadow = true;
    head.add(cone);
  } else if (hero.equippedHat === 'hat_crown' || hero.equippedHat === 'hat_celestial') {
    const cMat =
      hero.equippedHat === 'hat_celestial'
        ? makeMat('#38bdf8', 0.16, 0.9, { emissive: '#0284c7', emissiveIntensity: 0.35 })
        : goldMat;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.37, 0.22, 12), cMat);
    band.position.y = 0.48;
    head.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 5), cMat);
      point.position.set(Math.cos(a) * 0.34, 0.68, Math.sin(a) * 0.34);
      head.add(point);
    }
  }

  return { group, bodyGroup, leftArm, rightArm, leftLeg, rightLeg };
}

/**
 * Animated Bilge Dede with wizard hat, fluffy beard, glasses, orb staff,
 * waving arm, and floating quest crystal above his head.
 */
export function buildElder3D(): RiggedElder {
  const group = new THREE.Group();
  addShadowDisc(group, 0.88, 0.38);

  const robeMat = makeMat('#2563eb', 0.65, 0.08);
  const trimMat = makeMat('#1e3a8a', 0.62, 0.12);
  const goldMat = makeMat('#fbbf24', 0.25, 0.85);
  const skinMat = makeMat('#fed7aa', 0.78, 0);
  const whiteMat = makeMat('#f8fafc', 0.88, 0);

  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.7, 1.35, 16), robeMat);
  robe.position.y = 0.7;
  robe.castShadow = true;
  group.add(robe);

  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.25, 0.66), trimMat);
  sash.position.set(0, 0.68, 0.1);
  group.add(sash);

  // Waving left arm
  const waveArm = new THREE.Group();
  waveArm.position.set(-0.56, 1.22, 0);
  const wSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.34, 6, 8), robeMat);
  wSleeve.position.y = -0.18;
  waveArm.add(wSleeve);
  const wHand = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), skinMat);
  wHand.position.y = -0.4;
  waveArm.add(wHand);
  group.add(waveArm);

  // Staff right side
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.0, 8), makeMat('#78350f', 0.6, 0.05));
  staff.position.set(0.68, 1.0, 0.22);
  staff.castShadow = true;
  group.add(staff);

  const staffOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 14, 14),
    makeMat('#38bdf8', 0.15, 0.4, { emissive: '#38bdf8', emissiveIntensity: 0.7 })
  );
  staffOrb.position.set(0.68, 2.1, 0.22);
  group.add(staffOrb);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 16), skinMat);
  head.position.y = 1.76;
  head.castShadow = true;
  group.add(head);

  // Fluffy beard (3 overlapping spheres/cones)
  const beardMain = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.85, 14), whiteMat);
  beardMain.position.set(0, 1.32, 0.32);
  beardMain.rotation.x = Math.PI + 0.18;
  group.add(beardMain);
  const beardL = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), whiteMat);
  beardL.position.set(-0.22, 1.5, 0.34);
  group.add(beardL);
  const beardR = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), whiteMat);
  beardR.position.set(0.22, 1.5, 0.34);
  group.add(beardR);

  // Glasses
  const glassMat = makeMat('#334155', 0.3, 0.75);
  const gL = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 14), glassMat);
  gL.position.set(-0.18, 1.8, 0.46);
  group.add(gL);
  const gR = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 14), glassMat);
  gR.position.set(0.18, 1.8, 0.46);
  group.add(gR);

  // Wizard hat
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.88, 0.1, 20), trimMat);
  brim.position.y = 2.12;
  group.add(brim);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.15, 16), robeMat);
  cone.position.set(0, 2.7, -0.06);
  cone.rotation.x = -0.15;
  cone.castShadow = true;
  group.add(cone);

  const starBand = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.045, 6, 16), goldMat);
  starBand.rotation.x = Math.PI / 2;
  starBand.position.y = 2.2;
  group.add(starBand);

  // Floating glowing quest crystal above hat
  const indicator = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.26, 0),
    makeMat('#fbbf24', 0.18, 0.65, { emissive: '#f59e0b', emissiveIntensity: 0.75 })
  );
  indicator.position.y = 3.75;
  group.add(indicator);

  return { group, waveArm, indicator, staffOrb };
}

/**
 * Charming wooden shop stall + Tüccar NPC.
 */
export function buildShopStall3D(accentHex: string): THREE.Group {
  const group = new THREE.Group();
  addShadowDisc(group, 3.0, 0.32);

  const woodMat = makeMat('#78350f', 0.78, 0.04);
  const creamMat = makeMat('#fef3c7', 0.82, 0.0);
  const roofMat = makeMat(accentHex, 0.56, 0.06);
  const goldMat = makeMat('#f59e0b', 0.22, 0.88);
  const windowMat = new THREE.MeshBasicMaterial({ color: '#fde047' });

  // Main grand shop house body
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.9, 3.4), creamMat);
  base.position.set(0, 1.45, -0.2);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Timber corner beams
  for (const cx of [-2.18, 2.18]) {
    for (const cz of [-1.88, 1.48]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.0, 0.28), woodMat);
      beam.position.set(cx, 1.5, cz);
      group.add(beam);
    }
  }

  // Big Pitched Roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.85, 2.15, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.06, 1, 0.88);
  roof.position.set(0, 3.92, -0.2);
  roof.castShadow = true;
  group.add(roof);

  // Chimney
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 0.55), makeMat('#57534e', 0.85, 0));
  chim.position.set(1.4, 4.15, -0.8);
  group.add(chim);

  // Arch Doorway + Entrance Carpet
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.95, 0.22), woodMat);
  doorFrame.position.set(0, 0.98, 1.52);
  group.add(doorFrame);
  const doorInner = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.75, 0.24), makeMat('#451a03', 0.8, 0));
  doorInner.position.set(0, 0.88, 1.54);
  group.add(doorInner);
  const mat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.95), makeMat('#dc2626', 0.75, 0));
  mat.position.set(0, 0.04, 2.05);
  group.add(mat);

  // Warm Glowing Display Windows on both sides of door
  for (const wx of [-1.42, 1.42]) {
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 0.16), woodMat);
    winFrame.position.set(wx, 1.65, 1.52);
    group.add(winFrame);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.84, 0.18), windowMat);
    glass.position.set(wx, 1.65, 1.53);
    group.add(glass);
  }

  // Hanging Golden Shop Emblem Sign above door
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.52, 0.14), goldMat);
  signBoard.position.set(0, 2.52, 1.68);
  group.add(signBoard);

  // Striped porch awning
  const awning = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.18, 0.95), roofMat);
  awning.position.set(0, 2.22, 1.88);
  awning.rotation.x = 0.26;
  group.add(awning);

  return group;
}

/**
 * Cozy storybook cottage for Bilge Dede.
 */
export function buildCottage3D(roofHex: string): THREE.Group {
  const group = new THREE.Group();
  addShadowDisc(group, 2.9, 0.28);

  const wallMat = makeMat('#fef3c7', 0.85, 0.02);
  const stoneMat = makeMat('#94a3b8', 0.9, 0.04);
  const roofMat = makeMat(roofHex, 0.58, 0.08);
  const woodMat = makeMat('#78350f', 0.75, 0.05);
  const winMat = makeMat('#7dd3fc', 0.2, 0.3, { emissive: '#38bdf8', emissiveIntensity: 0.25 });

  // Stone foundation
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.45, 3.6), stoneMat);
  base.position.y = 0.22;
  base.receiveShadow = true;
  group.add(base);

  // Walls
  const wall = new THREE.Mesh(new THREE.BoxGeometry(3.9, 2.4, 3.2), wallMat);
  wall.position.y = 1.62;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  // Pitched pyramid roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.25, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 3.88;
  roof.castShadow = true;
  group.add(roof);

  // Chimney
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.35, 0.65), stoneMat);
  chim.position.set(1.05, 4.1, -0.5);
  chim.castShadow = true;
  group.add(chim);

  // Door
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.38, 0.14), woodMat);
  door.position.set(0, 1.12, 1.62);
  group.add(door);

  // Glowing windows
  for (const wx of [-1.15, 1.15]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.14), winMat);
    win.position.set(wx, 1.68, 1.62);
    group.add(win);
  }

  return group;
}

/**
 * Glowing swirling 3D World Portal arch connecting all 15 worlds.
 */
export function buildPortal3D(portalHex: string): RiggedPortal {
  const group = new THREE.Group();
  addShadowDisc(group, 2.2, 0.36);

  const stoneMat = makeMat('#64748b', 0.85, 0.15);
  const energyMat = makeMat(portalHex, 0.2, 0.65, {
    emissive: portalHex,
    emissiveIntensity: 0.75,
  });

  // Pedestal base
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 0.36, 18), stoneMat);
  plinth.position.y = 0.18;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Outer carved arch ring
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.24, 12, 28), stoneMat);
  outerRing.position.y = 2.15;
  outerRing.castShadow = true;
  group.add(outerRing);

  // Rotating luminous rune ring
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.09, 10, 28), energyMat);
  innerRing.position.y = 2.15;
  group.add(innerRing);

  // Swirling inner vortex disc
  const vortex = new THREE.Mesh(
    new THREE.CircleGeometry(1.48, 28),
    new THREE.MeshBasicMaterial({
      color: portalHex,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
    })
  );
  vortex.position.y = 2.15;
  group.add(vortex);

  // Orbiting crystals around arch
  const gems: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), energyMat);
    gem.position.set(Math.cos(a) * 1.9, 2.15 + Math.sin(a) * 1.9, 0.22);
    group.add(gem);
    gems.push(gem);
  }

  return { group, outerRing, innerRing, vortex, gems };
}

/**
 * 6 distinct cute composite 3D enemies & dragon boss!
 */
export function buildEnemy3D(kind: EnemyKind, tintHex: string, isBoss: boolean): RiggedEnemy {
  const group = new THREE.Group();
  const s = isBoss ? 1.55 : 1.0;
  addShadowDisc(group, isBoss ? 1.35 : 0.72, 0.36);

  const body = new THREE.Group();
  body.scale.setScalar(s);
  group.add(body);

  const mainMat = makeMat(tintHex, kind === 'slime' ? 0.22 : 0.58, kind === 'bot' || kind === 'knight' ? 0.65 : 0.08);
  const darkMat = makeMat('#0f172a', 0.3, 0.1);
  const goldMat = makeMat('#fbbf24', 0.22, 0.85);
  const glowEye = makeMat('#fef08a', 0.2, 0.1, { emissive: '#fde047', emissiveIntensity: 0.65 });

  if (kind === 'slime') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.65),
      makeMat(tintHex, 0.15, 0.15, { transparent: true, opacity: 0.9 })
    );
    dome.position.y = 0.2;
    dome.scale.set(1.08, 0.95, 1.05);
    dome.castShadow = true;
    body.add(dome);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.26, 16), mainMat);
    base.position.y = 0.13;
    body.add(base);
    const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), darkMat);
    lEye.position.set(-0.22, 0.48, 0.6);
    body.add(lEye);
    const rEye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), darkMat);
    rEye.position.set(0.22, 0.48, 0.6);
    body.add(rEye);
    return { group, body };
  }

  if (kind === 'imp') {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 14), mainMat);
    orb.position.y = 1.0;
    orb.castShadow = true;
    body.add(orb);
    const lHorn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 6), goldMat);
    lHorn.position.set(-0.32, 1.52, 0);
    lHorn.rotation.z = 0.35;
    body.add(lHorn);
    const rHorn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 6), goldMat);
    rHorn.position.set(0.32, 1.52, 0);
    rHorn.rotation.z = -0.35;
    body.add(rHorn);
    const wingGeo = new THREE.BoxGeometry(0.65, 0.36, 0.06);
    const wingMat = makeMat('#4c1d95', 0.6, 0.1);
    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.position.set(-0.7, 1.1, -0.2);
    body.add(leftWing);
    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.set(0.7, 1.1, -0.2);
    body.add(rightWing);
    const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), glowEye);
    lEye.position.set(-0.18, 1.05, 0.5);
    body.add(lEye);
    const rEye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), glowEye);
    rEye.position.set(0.18, 1.05, 0.5);
    body.add(rEye);
    return { group, body, leftWing, rightWing };
  }

  if (kind === 'bot') {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 0.72), mainMat);
    torso.position.y = 0.85;
    torso.castShadow = true;
    body.add(torso);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.34, 0.1), darkMat);
    visor.position.set(0, 0.95, 0.36);
    body.add(visor);
    const ledMat = makeMat('#38bdf8', 0.2, 0.2, { emissive: '#38bdf8', emissiveIntensity: 0.9 });
    const lLed = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), ledMat);
    lLed.position.set(-0.17, 0.95, 0.42);
    body.add(lLed);
    const rLed = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), ledMat);
    rLed.position.set(0.17, 0.95, 0.42);
    body.add(rLed);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 6), darkMat);
    ant.position.y = 1.5;
    body.add(ant);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), makeMat('#ef4444', 0.2, 0.2, { emissive: '#ef4444', emissiveIntensity: 0.8 }));
    tip.position.y = 1.72;
    body.add(tip);
    for (const lx of [-0.24, 0.24]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.38, 0.32), darkMat);
      leg.position.set(lx, 0.19, 0);
      body.add(leg);
    }
    return { group, body };
  }

  if (kind === 'golem') {
    const stone = makeMat(tintHex, 0.92, 0.05);
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), stone);
    torso.position.y = 0.95;
    torso.scale.set(1.05, 1.15, 0.9);
    torso.castShadow = true;
    body.add(torso);
    for (const sx of [-0.72, 0.72]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.82, 0.38), stone);
      arm.position.set(sx, 0.8, 0);
      arm.castShadow = true;
      body.add(arm);
    }
    const runeMat = makeMat('#38bdf8', 0.2, 0.3, { emissive: '#0ea5e9', emissiveIntensity: 0.8 });
    const lEye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.1), runeMat);
    lEye.position.set(-0.2, 1.12, 0.56);
    body.add(lEye);
    const rEye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.1), runeMat);
    rEye.position.set(0.2, 1.12, 0.56);
    body.add(rEye);
    return { group, body };
  }

  if (kind === 'knight') {
    const armor = makeMat(tintHex, 0.32, 0.82);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.88, 0.56), armor);
    torso.position.y = 0.74;
    torso.castShadow = true;
    body.add(torso);
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.56, 12), armor);
    helm.position.y = 1.48;
    helm.castShadow = true;
    body.add(helm);
    const plume = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.55), makeMat('#dc2626', 0.65, 0.05));
    plume.position.y = 1.88;
    body.add(plume);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.1), darkMat);
    visor.position.set(0, 1.48, 0.36);
    body.add(visor);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.55), makeMat('#1d4ed8', 0.3, 0.7));
    shield.position.set(-0.52, 0.82, 0.12);
    body.add(shield);
    return { group, body };
  }

  // Boss Dragon!
  const belly = makeMat('#fecaca', 0.75, 0.02);
  const dragonBody = new THREE.Mesh(new THREE.SphereGeometry(0.88, 18, 16), mainMat);
  dragonBody.position.y = 1.05;
  dragonBody.scale.set(1.05, 1.02, 1.15);
  dragonBody.castShadow = true;
  body.add(dragonBody);

  const bellyPlate = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 12), belly);
  bellyPlate.position.set(0, 0.88, 0.52);
  bellyPlate.scale.set(0.95, 0.9, 0.45);
  body.add(bellyPlate);

  // Flapping Wings
  const wingGeo = new THREE.BoxGeometry(1.15, 0.7, 0.09);
  const wingMat = makeMat('#7f1d1d', 0.6, 0.15);
  const leftWing = new THREE.Mesh(wingGeo, wingMat);
  leftWing.position.set(-1.18, 1.32, -0.2);
  leftWing.castShadow = true;
  body.add(leftWing);
  const rightWing = new THREE.Mesh(wingGeo, wingMat);
  rightWing.position.set(1.18, 1.32, -0.2);
  rightWing.castShadow = true;
  body.add(rightWing);

  // Horns & Boss Crown
  const lHorn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.62, 7), goldMat);
  lHorn.position.set(-0.46, 1.88, 0.15);
  lHorn.rotation.z = 0.38;
  body.add(lHorn);
  const rHorn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.62, 7), goldMat);
  rHorn.position.set(0.46, 1.88, 0.15);
  rHorn.rotation.z = -0.38;
  body.add(rHorn);

  // Glowing Eyes
  const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), glowEye);
  lEye.position.set(-0.32, 1.28, 0.78);
  body.add(lEye);
  const rEye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), glowEye);
  rEye.position.set(0.32, 1.28, 0.78);
  body.add(rEye);

  // Tail
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.2, 8), mainMat);
  tail.position.set(0, 0.7, -1.25);
  tail.rotation.x = -Math.PI / 2.2;
  body.add(tail);

  return { group, body, leftWing, rightWing };
}

/**
 * Stylized biome tree / landmark prop for each of the 15 worlds.
 */
export function buildBiomeProp3D(world: RpgWorldDef, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mainMat = makeMat(world.treeColor, 0.72, world.treeType === 'crystal' || world.treeType === 'royal' ? 0.55 : 0.04);
  const accentMat = makeMat(world.treeAccent, 0.62, 0.12);
  const trunkMat = makeMat('#78350f', 0.85, 0.02);

  if (world.treeType === 'cactus') {
    const stem = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.8, 6, 10), mainMat);
    stem.position.y = 1.1;
    stem.castShadow = true;
    g.add(stem);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.6, 5, 8), mainMat);
    arm.position.set(0.4, 1.35, 0);
    arm.rotation.z = -0.8;
    g.add(arm);
    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), accentMat);
    flower.position.y = 2.28;
    g.add(flower);
  } else if (world.treeType === 'mushroom') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.3, 10), makeMat('#fef3c7', 0.82, 0));
    stem.position.y = 0.65;
    stem.castShadow = true;
    g.add(stem);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), mainMat);
    cap.position.y = 1.2;
    cap.castShadow = true;
    g.add(cap);
    for (const [dx, dz] of [[-0.4, 0.3], [0.42, -0.2], [0.1, 0.45]]) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), accentMat);
      dot.position.set(dx, 1.88, dz);
      g.add(dot);
    }
  } else if (world.treeType === 'crystal' || world.treeType === 'space') {
    const c1 = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.65, 0),
      makeMat(world.treeColor, 0.18, 0.72, { emissive: world.treeColor, emissiveIntensity: 0.35 })
    );
    c1.scale.set(0.8, 2.2, 0.8);
    c1.position.y = 1.2;
    c1.castShadow = true;
    g.add(c1);
    const c2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), accentMat);
    c2.scale.set(0.7, 1.6, 0.7);
    c2.position.set(0.55, 0.75, 0.25);
    c2.rotation.z = -0.35;
    g.add(c2);
  } else if (world.treeType === 'candy' || world.treeType === 'cloud' || world.treeType === 'rainbow') {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.6, 8), makeMat('#f8fafc', 0.65, 0.05));
    stick.position.y = 0.8;
    stick.castShadow = true;
    g.add(stick);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.88, 12, 12), mainMat);
    puff.position.y = 2.0;
    puff.castShadow = true;
    g.add(puff);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 10), accentMat);
    top.position.set(0.42, 2.45, 0.2);
    g.add(top);
  } else if (world.treeType === 'bamboo') {
    for (const [bx, bz, bh] of [[-0.25, 0, 2.8], [0.22, 0.2, 3.3], [0.05, -0.26, 2.2]]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, bh, 8), mainMat);
      stalk.position.set(bx, bh / 2, bz);
      stalk.castShadow = true;
      g.add(stalk);
    }
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 8), accentMat);
    tuft.position.set(0.22, 3.3, 0.2);
    g.add(tuft);
  } else if (world.treeType === 'tower' || world.treeType === 'sun' || world.treeType === 'royal') {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 2.5, 8), mainMat);
    pillar.position.y = 1.25;
    pillar.castShadow = true;
    g.add(pillar);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 12, 12),
      makeMat(world.treeAccent, 0.2, 0.65, { emissive: world.treeAccent, emissiveIntensity: 0.55 })
    );
    orb.position.y = 2.85;
    g.add(orb);
  } else {
    // pine / snow / coral / lava
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.0, 8), trunkMat);
    trunk.position.y = 0.5;
    trunk.castShadow = true;
    g.add(trunk);
    const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.5, 7), mainMat);
    cone1.position.y = 1.55;
    cone1.castShadow = true;
    g.add(cone1);
    const cone2 = new THREE.Mesh(new THREE.ConeGeometry(0.78, 1.3, 7), world.treeType === 'snow' ? accentMat : mainMat);
    cone2.position.y = 2.45;
    cone2.castShadow = true;
    g.add(cone2);
  }

  g.scale.setScalar(scale);
  return g;
}

export function buildCloud3D(): THREE.Group {
  const g = new THREE.Group();
  const mat = makeMat('#ffffff', 0.92, 0.0);
  const parts = [
    [0, 0, 0, 1.15],
    [-0.95, -0.18, 0.1, 0.85],
    [0.95, -0.12, -0.05, 0.92],
    [0.25, 0.42, 0.08, 0.72],
  ];
  for (const [x, y, z, r] of parts) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    m.position.set(x, y, z);
    g.add(m);
  }
  return g;
}

export interface RiggedPet {
  group: THREE.Group;
  body: THREE.Group;
  leftWing?: THREE.Mesh;
  rightWing?: THREE.Mesh;
}

/**
 * Cute 3D floating/walking pet companion following the hero.
 */
export function buildPet3D(kind: PetKind): RiggedPet {
  const group = new THREE.Group();
  addShadowDisc(group, 0.36, 0.28);

  const body = new THREE.Group();
  group.add(body);
  const darkMat = makeMat('#0f172a', 0.3, 0.1);

  if (kind === 'owl') {
    const main = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 12), makeMat('#6366f1', 0.72, 0.05));
    main.scale.set(1, 1.12, 0.92);
    main.position.y = 0.55;
    main.castShadow = true;
    body.add(main);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), makeMat('#e0e7ff', 0.8, 0));
    belly.position.set(0, 0.48, 0.22);
    body.add(belly);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 5), makeMat('#f59e0b', 0.5, 0.1));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.58, 0.36);
    body.add(beak);
    const eyeMat = makeMat('#fef08a', 0.2, 0.1, { emissive: '#fde047', emissiveIntensity: 0.4 });
    const lE = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), eyeMat);
    lE.position.set(-0.13, 0.66, 0.3);
    body.add(lE);
    const rE = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), eyeMat);
    rE.position.set(0.13, 0.66, 0.3);
    body.add(rE);
    const wGeo = new THREE.BoxGeometry(0.28, 0.18, 0.05);
    const wMat = makeMat('#4f46e5', 0.7, 0.05);
    const leftWing = new THREE.Mesh(wGeo, wMat);
    leftWing.position.set(-0.42, 0.6, 0);
    body.add(leftWing);
    const rightWing = new THREE.Mesh(wGeo, wMat);
    rightWing.position.set(0.42, 0.6, 0);
    body.add(rightWing);
    return { group, body, leftWing, rightWing };
  }

  if (kind === 'cat') {
    const fur = makeMat('#f59e0b', 0.72, 0.02);
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), fur);
    torso.position.y = 0.36;
    torso.scale.set(0.95, 0.9, 1.15);
    torso.castShadow = true;
    body.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), fur);
    head.position.set(0, 0.68, 0.18);
    body.add(head);
    for (const sx of [-0.16, 0.16]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 4), fur);
      ear.position.set(sx, 0.96, 0.18);
      body.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), darkMat);
      eye.position.set(sx * 0.65, 0.72, 0.42);
      body.add(eye);
    }
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.35, 5, 8), fur);
    tail.position.set(0, 0.56, -0.34);
    tail.rotation.x = -0.5;
    body.add(tail);
    return { group, body };
  }

  if (kind === 'dragon_pet') {
    const scaleMat = makeMat('#ef4444', 0.45, 0.15);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 12), scaleMat);
    orb.position.y = 0.7;
    orb.castShadow = true;
    body.add(orb);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), makeMat('#fecaca', 0.7, 0));
    belly.position.set(0, 0.64, 0.24);
    body.add(belly);
    const hornMat = makeMat('#fbbf24', 0.25, 0.8);
    for (const sx of [-0.18, 0.18]) {
      const h = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 5), hornMat);
      h.position.set(sx, 1.06, 0.04);
      body.add(h);
    }
    const wGeo = new THREE.BoxGeometry(0.36, 0.2, 0.05);
    const wMat = makeMat('#991b1b', 0.55, 0.1);
    const leftWing = new THREE.Mesh(wGeo, wMat);
    leftWing.position.set(-0.46, 0.78, -0.05);
    body.add(leftWing);
    const rightWing = new THREE.Mesh(wGeo, wMat);
    rightWing.position.set(0.46, 0.78, -0.05);
    body.add(rightWing);
    return { group, body, leftWing, rightWing };
  }

  // fairy
  const fairy = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 12),
    makeMat('#ec4899', 0.3, 0.25, { emissive: '#ec4899', emissiveIntensity: 0.45 })
  );
  fairy.position.y = 0.95;
  body.add(fairy);
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.035, 6, 14),
    makeMat('#fde047', 0.2, 0.8, { emissive: '#facc15', emissiveIntensity: 0.5 })
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 1.32;
  body.add(halo);
  const wGeo = new THREE.BoxGeometry(0.42, 0.22, 0.04);
  const wMat = makeMat('#bae6fd', 0.2, 0.2, { transparent: true, opacity: 0.78 });
  const leftWing = new THREE.Mesh(wGeo, wMat);
  leftWing.position.set(-0.38, 0.98, -0.08);
  body.add(leftWing);
  const rightWing = new THREE.Mesh(wGeo, wMat);
  rightWing.position.set(0.38, 0.98, -0.08);
  body.add(rightWing);
  return { group, body, leftWing, rightWing };
}

export type CritterKind = 'bunny' | 'cat' | 'dog';

export interface RiggedCritter {
  group: THREE.Group;
  body: THREE.Group;
  tail?: THREE.Object3D;
  kind: CritterKind;
}

/**
 * Cute low-poly roaming ground critters (tavşan, kedi, köpek) built with makeMat()
 * so they remain super fast on smartboards in FPS Boost mode.
 */
export function buildCritter3D(kind: CritterKind, coatHex?: string): RiggedCritter {
  const group = new THREE.Group();
  addShadowDisc(group, 0.42, 0.24);

  const body = new THREE.Group();
  group.add(body);

  const darkMat = makeMat('#0f172a', 0.35, 0.08);
  const pinkMat = makeMat('#fda4af', 0.78, 0);

  if (kind === 'bunny') {
    const fur = makeMat(coatHex ?? '#f8fafc', 0.85, 0);
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), fur);
    torso.scale.set(0.95, 0.9, 1.2);
    torso.position.y = 0.26;
    torso.castShadow = true;
    body.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 8), fur);
    head.position.set(0, 0.48, 0.24);
    body.add(head);

    // Long bunny ears
    for (const sx of [-0.09, 0.09]) {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.28, 4, 6), fur);
      ear.position.set(sx, 0.78, 0.2);
      ear.rotation.x = -0.18;
      ear.rotation.z = sx < 0 ? 0.14 : -0.14;
      body.add(ear);

      const innerEar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.02), pinkMat);
      innerEar.position.set(sx, 0.78, 0.24);
      innerEar.rotation.x = -0.18;
      body.add(innerEar);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), darkMat);
      eye.position.set(sx * 1.15, 0.52, 0.44);
      body.add(eye);
    }

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), pinkMat);
    nose.position.set(0, 0.45, 0.47);
    body.add(nose);

    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 7), makeMat('#ffffff', 0.9, 0));
    tail.position.set(0, 0.28, -0.34);
    body.add(tail);

    return { group, body, tail, kind };
  }

  if (kind === 'cat') {
    const fur = makeMat(coatHex ?? '#fb923c', 0.75, 0.02);
    const belly = makeMat('#fff7ed', 0.85, 0);
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), fur);
    torso.scale.set(0.92, 0.88, 1.25);
    torso.position.y = 0.3;
    torso.castShadow = true;
    body.add(torso);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), belly);
    chest.position.set(0, 0.28, 0.24);
    body.add(chest);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), fur);
    head.position.set(0, 0.56, 0.22);
    body.add(head);

    for (const sx of [-0.14, 0.14]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 4), fur);
      ear.position.set(sx, 0.8, 0.22);
      body.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 6, 6), darkMat);
      eye.position.set(sx * 0.7, 0.6, 0.43);
      body.add(eye);
    }

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), pinkMat);
    nose.position.set(0, 0.53, 0.45);
    body.add(nose);

    const tail = new THREE.Group();
    tail.position.set(0, 0.34, -0.3);
    const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.36, 4, 6), fur);
    tailMesh.position.set(0, 0.18, -0.14);
    tailMesh.rotation.x = -0.65;
    tail.add(tailMesh);
    body.add(tail);

    return { group, body, tail, kind };
  }

  // Cute puppy / dog
  const fur = makeMat(coatHex ?? '#d97706', 0.78, 0.02);
  const cream = makeMat('#fef3c7', 0.85, 0);
  const collar = makeMat('#ef4444', 0.55, 0.15);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.32, 5, 8), fur);
  torso.rotation.x = Math.PI / 2;
  torso.position.y = 0.34;
  torso.castShadow = true;
  body.add(torso);

  // Tiny paws
  for (const [lx, lz] of [[-0.14, 0.18], [0.14, 0.18], [-0.14, -0.18], [0.14, -0.18]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.24, 6), cream);
    leg.position.set(lx, 0.12, lz);
    body.add(leg);
  }

  const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 6, 12), collar);
  neckRing.rotation.x = Math.PI / 2;
  neckRing.position.set(0, 0.42, 0.24);
  body.add(neckRing);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), fur);
  head.position.set(0, 0.58, 0.3);
  body.add(head);

  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), cream);
  snout.scale.set(1.1, 0.82, 1.1);
  snout.position.set(0, 0.52, 0.5);
  body.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), darkMat);
  nose.position.set(0, 0.55, 0.61);
  body.add(nose);

  for (const sx of [-0.22, 0.22]) {
    // Floppy ears
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.18, 4, 6), makeMat('#92400e', 0.8, 0));
    ear.position.set(sx, 0.56, 0.26);
    ear.rotation.z = sx < 0 ? 0.35 : -0.35;
    body.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 6, 6), darkMat);
    eye.position.set(sx * 0.48, 0.63, 0.51);
    body.add(eye);
  }

  const tail = new THREE.Group();
  tail.position.set(0, 0.38, -0.28);
  const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.24, 4, 6), fur);
  tailMesh.position.set(0, 0.12, -0.1);
  tailMesh.rotation.x = -0.6;
  tail.add(tailMesh);
  body.add(tail);

  return { group, body, tail, kind };
}

export interface RiggedButterfly {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
}

export function buildButterfly3D(colorHex: string): RiggedButterfly {
  const group = new THREE.Group();
  const wMat = makeMat(colorHex, 0.5, 0.1, {
    emissive: colorHex,
    emissiveIntensity: 0.25,
    side: THREE.DoubleSide,
  });
  const wGeo = new THREE.CircleGeometry(0.14, 6);
  const leftWing = new THREE.Mesh(wGeo, wMat);
  leftWing.position.set(-0.1, 0, 0);
  leftWing.rotation.x = -Math.PI / 2;
  group.add(leftWing);
  const rightWing = new THREE.Mesh(wGeo, wMat);
  rightWing.position.set(0.1, 0, 0);
  rightWing.rotation.x = -Math.PI / 2;
  group.add(rightWing);
  return { group, leftWing, rightWing };
}

