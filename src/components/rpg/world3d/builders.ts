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
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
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
 * Generates a mathematically seamless organic ground albedo canvas texture (zero seams / zero external files).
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

  const scale = size / 512;
  const drawWrap = (x: number, y: number, fn: (wx: number, wy: number) => void) => {
    for (let ox = -1; ox <= 1; ox += 1) {
      for (let oy = -1; oy <= 1; oy += 1) {
        fn(x + ox * size, y + oy * size);
      }
    }
  };
  const hRand = (i: number, salt: number) => {
    let n = Math.imul(i + 1, 374761393) + Math.imul(salt, 668265263);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };

  // Seamless soft organic soil/turf patches
  const patchCount = _useFastMaterials ? 40 : 110;
  for (let i = 0; i < patchCount; i++) {
    const x = hRand(i, 1) * size;
    const y = hRand(i, 2) * size;
    const r = (18 + hRand(i, 3) * 44) * scale;
    ctx.fillStyle = i % 3 === 0 ? accentHex : i % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)';
    ctx.globalAlpha = 0.14 + hRand(i, 4) * 0.12;
    drawWrap(x, y, (wx, wy) => {
      if (wx + r < 0 || wx - r > size || wy + r < 0 || wy - r > size) return;
      ctx.beginPath();
      ctx.arc(wx, wy, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  // Seamless directional blade/grain strokes
  const strokeCount = _useFastMaterials ? 160 : 520;
  ctx.lineCap = 'round';
  for (let i = 0; i < strokeCount; i++) {
    const x = hRand(i, 11) * size;
    const y = hRand(i, 12) * size;
    const len = (5 + hRand(i, 13) * 9) * scale;
    const lean = (hRand(i, 14) - 0.5) * 4 * scale;
    ctx.globalAlpha = 0.16 + hRand(i, 15) * 0.12;
    ctx.strokeStyle = i % 2 === 0 ? accentHex : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = Math.max(1, 1.3 * scale);
    drawWrap(x, y, (wx, wy) => {
      if (wx < -12 || wx > size + 12 || wy < -12 || wy > size + 12) return;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + lean, wy - len);
      ctx.stroke();
    });
  }
  // Subtle seamless pebbles
  const pebbleCount = _useFastMaterials ? 32 : 90;
  for (let i = 0; i < pebbleCount; i++) {
    const x = hRand(i, 21) * size;
    const y = hRand(i, 22) * size;
    const pr = (1.4 + hRand(i, 23) * 2.0) * scale;
    ctx.globalAlpha = i % 7 === 0 ? 0.24 : 0.12;
    ctx.fillStyle = i % 7 === 0 ? '#fef3c7' : '#1f2937';
    drawWrap(x, y, (wx, wy) => {
      if (wx + pr < 0 || wx - pr > size || wy + pr < 0 || wy - pr > size) return;
      ctx.beginPath();
      ctx.arc(wx, wy, pr, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = _useFastMaterials ? 1 : Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Brand-new articulated stylized 3D Hero (modern RPG proportions ~1:5.5 head-to-body).
 * Proper sculpted jaw/face, expressive iris+pupil eyes, layered sweeping hair,
 * articulated shoulders/elbows/hands, hip-pivoted legs/greaves/boots, layered armor/tunic,
 * flowing tapered cape, and sculpted sword/staff/shield. Bottom-center pivot at y = 0.
 */
export function buildHero3D(hero: RpgHeroSave): RiggedHero {
  const group = new THREE.Group();
  addShadowDisc(group, 0.62, 0.36);

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const outfitColor = hero.equippedOutfit
    ? SHOP_ITEMS.find((i) => i.id === hero.equippedOutfit)?.color ?? hero.outfitColor
    : hero.outfitColor;
  const isArmored = hero.equippedOutfit === 'outfit_knight' || hero.equippedOutfit === 'outfit_royal';
  const isGirl = hero.gender === 'girl';

  const skinMat = makeMat(isGirl ? '#f8cfb4' : '#edc1a0', 0.66, 0.0);
  const outfitMat = makeMat(outfitColor, isArmored ? 0.34 : 0.68, isArmored ? 0.72 : 0.06);
  const secondaryHex = isArmored ? '#334155' : '#1e293b';
  const trimMat = makeMat(secondaryHex, 0.58, isArmored ? 0.48 : 0.14);
  const trouserMat = makeMat(isGirl ? '#334155' : '#1f2937', 0.78, 0.05);
  const leatherMat = makeMat('#422006', 0.62, 0.1);
  const bootMat = makeMat('#271205', 0.48, 0.14);
  const steelMat = makeMat('#cbd5e1', 0.24, 0.88);
  const goldMat = makeMat('#f59e0b', 0.22, 0.92);
  const hairMat = makeMat(hero.hairColor, 0.62, 0.06);
  const eyeWhiteMat = makeMat('#f8fafc', 0.28, 0.02);
  const irisMat = makeMat(isGirl ? '#0ea5e9' : '#2563eb', 0.22, 0.12);
  const pupilMat = makeMat('#0f172a', 0.18, 0.05);
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // Articulated hip-pivoted Legs (thigh -> knee pad -> greave -> boot -> sole)
  const makeLeg = (sx: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.16, 0.96, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.44, 10), trouserMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);

    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.16), isArmored ? steelMat : leatherMat);
    knee.position.set(0, -0.44, 0.03);
    leg.add(knee);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.082, 0.4, 10), bootMat);
    shin.position.y = -0.66;
    shin.castShadow = true;
    leg.add(shin);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.1, 0.1, 10), goldMat);
    cuff.position.y = -0.48;
    leg.add(cuff);

    // Sculpted angled boot & toe box resting flush at y = -0.96 (world y = 0)
    const heel = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.12, 0.26), bootMat);
    heel.position.set(0, -0.9, 0.06);
    heel.castShadow = true;
    leg.add(heel);

    const toe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.085, 0.13), isArmored ? steelMat : bootMat);
    toe.position.set(0, -0.918, 0.21);
    leg.add(toe);

    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // Pelvis / hip armor belt + layered tassets or pleated combat skirt
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.22, 12), trimMat);
  pelvis.position.y = 1.02;
  pelvis.scale.set(1.08, 1, 0.78);
  pelvis.castShadow = true;
  bodyGroup.add(pelvis);

  if (isGirl) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.48, 0.44, 16), outfitMat);
    skirt.position.y = 0.88;
    skirt.scale.set(1.06, 1, 0.84);
    skirt.castShadow = true;
    bodyGroup.add(skirt);
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 6, 20), goldMat);
    hem.rotation.x = Math.PI / 2;
    hem.position.y = 0.67;
    hem.scale.set(1.08, 0.84, 1);
    bodyGroup.add(hem);
  } else {
    for (const sx of [-0.22, 0.22]) {
      const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.07), outfitMat);
      tasset.position.set(sx, 0.84, 0.16);
      tasset.rotation.z = sx * -0.45;
      tasset.rotation.x = -0.18;
      tasset.castShadow = true;
      bodyGroup.add(tasset);
    }
    const backTail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.06), outfitMat);
    backTail.position.set(0, 0.78, -0.18);
    backTail.rotation.x = 0.16;
    backTail.castShadow = true;
    bodyGroup.add(backTail);
  }

  // Leather utility belt + angled buckle + side satchel pouch
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.036, 8, 20), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 1.07;
  belt.scale.set(1.06, 0.78, 1);
  bodyGroup.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.05), goldMat);
  buckle.position.set(0, 1.07, 0.225);
  bodyGroup.add(buckle);
  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.1), leatherMat);
  pouch.position.set(0.28, 1.0, 0.02);
  pouch.rotation.z = -0.15;
  bodyGroup.add(pouch);

  // Athletic tapered torso (waist -> sculpted chestplate / bodice)
  const chestW = isGirl ? 0.28 : 0.34;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(chestW, 0.22, 0.62, 12), outfitMat);
  torso.position.y = 1.38;
  torso.scale.set(1.08, 1, 0.72);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Diagonal chest baldric strap + crest emblem
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.045), leatherMat);
  strap.position.set(0, 1.39, 0.2);
  strap.rotation.z = 0.56;
  bodyGroup.add(strap);
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), goldMat);
  crest.scale.set(0.85, 1.15, 0.45);
  crest.position.set(0, 1.44, 0.23);
  bodyGroup.add(crest);

  // High collar / adventurer scarf
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.048, 8, 16), trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.7;
  bodyGroup.add(collar);

  // Flowing multi-panel heroic cape
  const capeColor =
    hero.equippedOutfit === 'outfit_star'
      ? '#4c1d95'
      : hero.equippedOutfit === 'outfit_royal'
      ? '#7f1d1d'
      : isGirl
      ? '#be123c'
      : '#1e3a8a';
  const capeMat = makeMat(capeColor, 0.76, 0.04, { side: THREE.DoubleSide });
  const capeTop = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.58, 0.045), capeMat);
  capeTop.position.set(0, 1.4, -0.22);
  capeTop.rotation.x = 0.14;
  capeTop.castShadow = true;
  bodyGroup.add(capeTop);
  const capeBottom = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.038), capeMat);
  capeBottom.position.set(0, 0.9, -0.32);
  capeBottom.rotation.x = 0.24;
  capeBottom.castShadow = true;
  bodyGroup.add(capeBottom);

  // Articulated Shoulder-pivoted Arms (pauldron -> upper arm -> bracer -> gloved hand)
  const makeArm = (sx: number): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(sx * (isGirl ? 0.34 : 0.41), 1.62, 0);

    const pauldron = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      isArmored ? steelMat : trimMat
    );
    pauldron.position.set(sx * 0.03, 0.02, 0);
    pauldron.rotation.z = sx * -0.45;
    pauldron.castShadow = true;
    arm.add(pauldron);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.34, 8), outfitMat);
    upper.position.y = -0.18;
    upper.castShadow = true;
    arm.add(upper);

    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.068, 0.28, 8), isArmored ? steelMat : leatherMat);
    bracer.position.y = -0.46;
    bracer.castShadow = true;
    arm.add(bracer);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.095), bootMat);
    hand.position.y = -0.64;
    arm.add(hand);

    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyGroup.add(leftArm, rightArm);

  // Kite Buckler Shield on left forearm for armored/sword loadouts
  if (isArmored || hero.equippedWeapon === 'weapon_sun' || hero.equippedWeapon === 'weapon_rainbow') {
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.44), trimMat);
    shield.position.set(-0.13, -0.45, 0.14);
    shield.castShadow = true;
    leftArm.add(shield);
    const sRim = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.48, 0.34), goldMat);
    sRim.position.set(-0.14, -0.45, 0.14);
    leftArm.add(sRim);
  }

  // Right Hand Weapon (Detailed Broadsword OR Runic Arcane Staff)
  if (hero.equippedWeapon === 'weapon_sun' || hero.equippedWeapon === 'weapon_rainbow') {
    const bladeHex = hero.equippedWeapon === 'weapon_rainbow' ? '#ec4899' : '#fb923c';
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.28, 8), leatherMat);
    grip.position.set(0.02, -0.64, 0.14);
    grip.rotation.x = Math.PI / 2.4;
    rightArm.add(grip);
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), goldMat);
    pommel.position.set(0.02, -0.7, 0.02);
    rightArm.add(pommel);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.07), goldMat);
    guard.position.set(0.02, -0.57, 0.26);
    rightArm.add(guard);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.92, 0.03),
      makeMat(bladeHex, 0.16, 0.85, { emissive: bladeHex, emissiveIntensity: 0.35 })
    );
    blade.position.set(0.02, -0.35, 0.66);
    blade.rotation.x = Math.PI / 2.4;
    blade.castShadow = true;
    rightArm.add(blade);
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.22, 4),
      makeMat(bladeHex, 0.14, 0.9, { emissive: bladeHex, emissiveIntensity: 0.45 })
    );
    tip.position.set(0.02, -0.2, 1.12);
    tip.rotation.x = Math.PI / 2.4;
    rightArm.add(tip);
  } else {
    const shaftMat = makeMat(hero.equippedWeapon ? '#0f172a' : '#5c2d16', 0.52, hero.equippedWeapon ? 0.65 : 0.05);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 1.65, 8), shaftMat);
    staff.position.set(0.03, -0.18, 0.22);
    staff.rotation.x = 0.18;
    staff.castShadow = true;
    rightArm.add(staff);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 6, 12), goldMat);
    ring.position.set(0.03, 0.66, 0.38);
    rightArm.add(ring);
    const crystalHex = hero.equippedWeapon ? '#38bdf8' : '#fbbf24';
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.1, 0),
      makeMat(crystalHex, 0.12, 0.55, { emissive: crystalHex, emissiveIntensity: 0.72 })
    );
    crystal.scale.set(0.8, 1.4, 0.8);
    crystal.position.set(0.03, 0.66, 0.38);
    rightArm.add(crystal);
  }

  // Neck + Sculpted Realistic-Stylized Head (proportional ~0.24 radius, sculpted jaw)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.18, 10), skinMat);
  neck.position.y = 1.78;
  bodyGroup.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 2.02, 0.01);
  bodyGroup.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 16), skinMat);
  cranium.scale.set(0.95, 1.08, 0.98);
  cranium.castShadow = true;
  head.add(cranium);

  // Subtle sculpted jaw & chin
  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.09, 0.17, 10), skinMat);
  jaw.position.set(0, -0.14, 0.045);
  jaw.scale.set(0.96, 1, 0.86);
  head.add(jaw);

  // Subtle ears
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skinMat);
    ear.scale.set(0.45, 1.1, 0.75);
    ear.position.set(sx * 0.225, -0.02, -0.02);
    head.add(ear);
  }

  // Subtle sculpted nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.085, 5), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.035, 0.235);
  head.add(nose);

  // Expressive Eyes (sclera + colored iris + pupil + glint + angled brows)
  for (const sx of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.052, 0.02), eyeWhiteMat);
    sclera.position.set(sx * 0.085, 0.02, 0.215);
    head.add(sclera);
    const iris = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.048, 0.025), irisMat);
    iris.position.set(sx * 0.085, 0.02, 0.22);
    head.add(iris);
    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.03, 0.028), pupilMat);
    pupil.position.set(sx * 0.085, 0.02, 0.224);
    head.add(pupil);
    const glint = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.03), glintMat);
    glint.position.set(sx * 0.072, 0.034, 0.226);
    head.add(glint);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.026), hairMat);
    brow.position.set(sx * 0.085, 0.074, 0.218);
    brow.rotation.z = sx * -0.14;
    head.add(brow);
  }

  // Confident subtle mouth line
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.014, 0.018), makeMat('#9a5b4a', 0.7, 0));
  mouth.position.set(0, -0.115, 0.2);
  head.add(mouth);

  // Layered sculpted hair cap + sweeping fringe locks
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.262, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCap.position.set(0, 0.035, -0.01);
  hairCap.rotation.x = -0.18;
  hairCap.castShadow = true;
  head.add(hairCap);
  const backVolume = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.22), hairMat);
  backVolume.position.set(0, 0.02, -0.16);
  head.add(backVolume);
  // Swept front bangs
  for (let i = -2; i <= 2; i++) {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.22, 5), hairMat);
    bang.position.set(i * 0.075, 0.14, 0.19 - Math.abs(i) * 0.03);
    bang.rotation.x = Math.PI - 0.35;
    bang.rotation.z = i * 0.18;
    head.add(bang);
  }

  if (hero.hairStyle === 'long') {
    const longBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.62, 0.16), hairMat);
    longBack.position.set(0, -0.22, -0.22);
    longBack.rotation.x = 0.14;
    longBack.castShadow = true;
    head.add(longBack);
  } else if (hero.hairStyle === 'spiky') {
    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.24, 5), hairMat);
      spike.position.set(i * 0.088, 0.29, -0.04 + Math.abs(i) * 0.02);
      spike.rotation.z = -i * 0.32;
      spike.rotation.x = -0.25;
      head.add(spike);
    }
  } else if (hero.hairStyle === 'ponytail') {
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.46, 8), hairMat);
    tail.position.set(0, -0.06, -0.34);
    tail.rotation.x = 2.4;
    head.add(tail);
  } else if (hero.hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), hairMat);
    bun.position.set(0, 0.26, -0.14);
    head.add(bun);
  } else if (hero.hairStyle === 'buns') {
    for (const sx of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), hairMat);
      b.position.set(sx * 0.24, 0.2, -0.08);
      head.add(b);
    }
  } else if (hero.hairStyle === 'curly') {
    for (const [ox, oy, oz] of [
      [-0.18, 0.19, 0.04],
      [0.18, 0.19, 0.04],
      [-0.08, 0.27, -0.02],
      [0.08, 0.27, -0.02],
      [0, 0.23, -0.14],
    ]) {
      const wave = new THREE.Mesh(new THREE.DodecahedronGeometry(0.095, 0), hairMat);
      wave.position.set(ox, oy, oz);
      head.add(wave);
    }
  }

  // Headgear
  if (hero.equippedHat === 'hat_wizard') {
    const hatMat = makeMat('#1e3a8a', 0.62, 0.1);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.045, 20), hatMat);
    brim.position.y = 0.21;
    head.add(brim);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.06, 16), goldMat);
    band.position.y = 0.25;
    head.add(band);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.56, 16), hatMat);
    cone.position.set(0, 0.5, -0.04);
    cone.rotation.x = -0.18;
    cone.castShadow = true;
    head.add(cone);
  } else if (hero.equippedHat === 'hat_crown' || hero.equippedHat === 'hat_celestial') {
    const cMat =
      hero.equippedHat === 'hat_celestial'
        ? makeMat('#38bdf8', 0.14, 0.92, { emissive: '#0284c7', emissiveIntensity: 0.4 })
        : goldMat;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.11, 14), cMat);
    band.position.y = 0.26;
    head.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const pt = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 4), cMat);
      pt.position.set(Math.cos(a) * 0.21, 0.37, Math.sin(a) * 0.21);
      head.add(pt);
    }
  }

  return { group, bodyGroup, leftArm, rightArm, leftLeg, rightLeg };
}

/**
 * Brand-new Archmage Sage (Bilge Dede) — tall regal wizard with embroidered mantle,
 * sculpted face & beard, arcane staff cage with floating crystal, and quest diamond.
 */
export function buildElder3D(): RiggedElder {
  const group = new THREE.Group();
  addShadowDisc(group, 0.72, 0.38);

  const robeMat = makeMat('#1e3a8a', 0.68, 0.1);
  const mantleMat = makeMat('#172554', 0.56, 0.22);
  const goldMat = makeMat('#f59e0b', 0.2, 0.92);
  const skinMat = makeMat('#e9bfa1', 0.72, 0);
  const whiteMat = makeMat('#e2e8f0', 0.85, 0);

  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.54, 1.56, 16), robeMat);
  robe.position.y = 0.78;
  robe.castShadow = true;
  group.add(robe);

  const stole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.48, 0.58), goldMat);
  stole.position.set(0, 0.78, 0.05);
  group.add(stole);

  // Layered shoulder mantle
  const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.48, 0.42, 16), mantleMat);
  mantle.position.y = 1.48;
  mantle.castShadow = true;
  group.add(mantle);

  const waveArm = new THREE.Group();
  waveArm.position.set(-0.42, 1.52, 0);
  const wSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.14, 0.52, 10), robeMat);
  wSleeve.position.y = -0.24;
  waveArm.add(wSleeve);
  const wHand = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.08), skinMat);
  wHand.position.y = -0.52;
  waveArm.add(wHand);
  group.add(waveArm);

  // Arcane staff with rotating diamond cage
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 2.25, 8), makeMat('#422006', 0.62, 0.08));
  staff.position.set(0.56, 1.12, 0.18);
  staff.castShadow = true;
  group.add(staff);
  const cage = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 12), goldMat);
  cage.position.set(0.56, 2.34, 0.18);
  group.add(cage);
  const staffOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.13, 0),
    makeMat('#38bdf8', 0.12, 0.5, { emissive: '#38bdf8', emissiveIntensity: 0.9 })
  );
  staffOrb.position.set(0.56, 2.34, 0.18);
  group.add(staffOrb);

  // Sculpted head & flowing braided beard
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 14), skinMat);
  head.scale.set(0.94, 1.08, 0.96);
  head.position.y = 1.94;
  head.castShadow = true;
  group.add(head);

  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.72, 10), whiteMat);
  beard.position.set(0, 1.54, 0.17);
  beard.rotation.x = Math.PI + 0.1;
  group.add(beard);
  const stache = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.08), whiteMat);
  stache.position.set(0, 1.84, 0.22);
  group.add(stache);

  // Sharp spectacles & brows
  const gMat = makeMat('#d97706', 0.25, 0.85);
  for (const sx of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.014, 6, 12), gMat);
    lens.position.set(sx * 0.085, 1.96, 0.23);
    group.add(lens);
  }

  // Tall curved archmage hat
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.55, 0.055, 22), mantleMat);
  brim.position.y = 2.15;
  group.add(brim);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.03, 6, 16), goldMat);
  band.rotation.x = Math.PI / 2;
  band.position.y = 2.2;
  group.add(band);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.88, 16), robeMat);
  cone.position.set(0, 2.58, -0.05);
  cone.rotation.x = -0.18;
  cone.castShadow = true;
  group.add(cone);

  const indicator = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    makeMat('#fbbf24', 0.16, 0.72, { emissive: '#f59e0b', emissiveIntensity: 0.85 })
  );
  indicator.position.y = 3.55;
  group.add(indicator);

  return { group, waveArm, indicator, staffOrb };
}

/**
 * Detailed medieval-storybook PBR shop house with shingled roof, stone plinth,
 * hanging lanterns, display barrels, striped awning, and warm illuminated windows.
 */
export function buildShopStall3D(accentHex: string): THREE.Group {
  const group = new THREE.Group();
  addShadowDisc(group, 3.3, 0.36);

  const woodMat = makeMat('#5c2d16', 0.72, 0.06);
  const darkWoodMat = makeMat('#3a1c0d', 0.78, 0.06);
  const stoneMat = makeMat('#64748b', 0.88, 0.08);
  const creamMat = makeMat('#f8eed6', 0.82, 0.02);
  const roofMat = makeMat(accentHex, 0.48, 0.12);
  const goldMat = makeMat('#f59e0b', 0.18, 0.92, { emissive: '#b45309', emissiveIntensity: 0.16 });
  const ironMat = makeMat('#1f2937', 0.38, 0.82);
  const windowMat = makeMat('#fde68a', 0.18, 0.1, { emissive: '#f59e0b', emissiveIntensity: 0.72 });

  // Carved stone foundation plinth & front porch step
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.42, 3.85), stoneMat);
  plinth.position.set(0, 0.21, -0.15);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 0.8), stoneMat);
  step.position.set(0, 0.11, 2.02);
  step.receiveShadow = true;
  group.add(step);

  // Main plaster shop house body
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.85, 3.45), creamMat);
  base.position.set(0, 1.82, -0.2);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Half-timbered corner pillars & cross beams
  for (const cx of [-2.22, 2.22]) {
    for (const cz of [-1.9, 1.5]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.05, 0.28), darkWoodMat);
      beam.position.set(cx, 1.84, cz);
      beam.castShadow = true;
      group.add(beam);
    }
  }
  const midBeam = new THREE.Mesh(new THREE.BoxGeometry(4.72, 0.2, 3.68), darkWoodMat);
  midBeam.position.set(0, 3.24, -0.2);
  group.add(midBeam);

  // Layered pitched roof with eave overhang and dormer accent
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.15, 2.35, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.08, 1, 0.9);
  roof.position.set(0, 4.35, -0.2);
  roof.castShadow = true;
  group.add(roof);
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.5), goldMat);
  ridgeCap.position.set(0, 5.48, -0.2);
  group.add(ridgeCap);

  // Stone chimney with cap
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.65, 0.62), stoneMat);
  chim.position.set(1.45, 4.45, -0.82);
  chim.castShadow = true;
  group.add(chim);
  const chimCap = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.8), darkWoodMat);
  chimCap.position.set(1.45, 5.32, -0.82);
  group.add(chimCap);

  // Arch doorway with handle & carpet
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.02, 0.24), darkWoodMat);
  doorFrame.position.set(0, 1.38, 1.54);
  group.add(doorFrame);
  const doorInner = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.82, 0.26), woodMat);
  doorInner.position.set(0, 1.28, 1.56);
  group.add(doorInner);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), goldMat);
  knob.position.set(0.38, 1.25, 1.72);
  group.add(knob);
  const carpet = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.06, 0.9), makeMat('#b91c1c', 0.85, 0));
  carpet.position.set(0, 0.05, 2.5);
  carpet.receiveShadow = true;
  group.add(carpet);

  // Mullioned warm display windows with planter boxes
  for (const wx of [-1.45, 1.45]) {
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.12, 0.18), darkWoodMat);
    winFrame.position.set(wx, 1.98, 1.54);
    group.add(winFrame);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.88, 0.2), windowMat);
    glass.position.set(wx, 1.98, 1.55);
    group.add(glass);
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.22), darkWoodMat);
    mullionV.position.set(wx, 1.98, 1.56);
    group.add(mullionV);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.3), stoneMat);
    sill.position.set(wx, 1.38, 1.62);
    group.add(sill);
  }

  // Hanging golden emblem sign + glowing side lanterns
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.52, 0.16), goldMat);
  signBoard.position.set(0, 2.9, 1.74);
  group.add(signBoard);
  for (const lx of [-0.92, 0.92]) {
    const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 6), ironMat);
    lampCap.position.set(lx, 2.24, 1.88);
    group.add(lampCap);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), windowMat);
    bulb.position.set(lx, 2.1, 1.88);
    group.add(bulb);
  }

  // Striped porch awning
  for (let s = 0; s < 5; s++) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.18, 1.0),
      s % 2 === 0 ? roofMat : creamMat
    );
    stripe.position.set(-1.84 + s * 0.92, 2.55, 1.92);
    stripe.rotation.x = 0.28;
    stripe.castShadow = true;
    group.add(stripe);
  }

  // Wooden trade barrels by the side wall
  for (const [bx, bz] of [[-2.0, 2.02], [2.05, 1.96]]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.72, 12), woodMat);
    barrel.position.set(bx, 0.36, bz);
    barrel.castShadow = true;
    group.add(barrel);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.025, 6, 12), ironMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(bx, 0.56, bz);
    group.add(hoop);
  }

  return group;
}

/**
 * Detailed storybook cottage for Bilge Dede with timber frame, stone plinth,
 * glowing arched windows, wooden porch, and lantern.
 */
export function buildCottage3D(roofHex: string): THREE.Group {
  const group = new THREE.Group();
  addShadowDisc(group, 3.1, 0.32);

  const wallMat = makeMat('#f8eed6', 0.85, 0.02);
  const stoneMat = makeMat('#64748b', 0.9, 0.06);
  const roofMat = makeMat(roofHex, 0.48, 0.12);
  const woodMat = makeMat('#5c2d16', 0.74, 0.05);
  const ironMat = makeMat('#1f2937', 0.4, 0.8);
  const winMat = makeMat('#7dd3fc', 0.18, 0.2, { emissive: '#38bdf8', emissiveIntensity: 0.6 });

  // Stone foundation
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.5, 3.8), stoneMat);
  base.position.y = 0.25;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Walls & half-timbered corner beams
  const wall = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.45, 3.3), wallMat);
  wall.position.y = 1.7;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);
  for (const cx of [-1.98, 1.98]) {
    for (const cz of [-1.62, 1.62]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.58, 0.24), woodMat);
      post.position.set(cx, 1.72, cz);
      group.add(post);
    }
  }

  // Overhanging pitched roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.65, 2.4, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 4.02;
  roof.castShadow = true;
  group.add(roof);

  // Chimney with rim
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.5, 0.68), stoneMat);
  chim.position.set(1.12, 4.25, -0.5);
  chim.castShadow = true;
  group.add(chim);
  const chimTop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.84), woodMat);
  chimTop.position.set(1.12, 5.04, -0.5);
  group.add(chimTop);

  // Door + frame + small porch roof
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.55, 0.18), woodMat);
  doorFrame.position.set(0, 1.24, 1.66);
  group.add(doorFrame);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.38, 0.2), makeMat('#3a1c0d', 0.78, 0.06));
  door.position.set(0, 1.16, 1.68);
  group.add(door);
  const porchAwning = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 0.72), roofMat);
  porchAwning.position.set(0, 2.1, 1.98);
  porchAwning.rotation.x = 0.25;
  group.add(porchAwning);

  // Glowing mullioned windows + iron lantern
  for (const wx of [-1.2, 1.2]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.88, 0.16), woodMat);
    frame.position.set(wx, 1.82, 1.66);
    group.add(frame);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.18), winMat);
    win.position.set(wx, 1.82, 1.67);
    group.add(win);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.2), woodMat);
    bar.position.set(wx, 1.82, 1.69);
    group.add(bar);
  }
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 6), ironMat);
  lantern.position.set(0.65, 1.9, 1.95);
  group.add(lantern);

  return group;
}

/**
 * Upgraded swirling 3D World Portal arch with double carved stone + glowing rune rings
 * and orbiting crystals.
 */
export function buildPortal3D(portalHex: string): RiggedPortal {
  const group = new THREE.Group();
  addShadowDisc(group, 2.5, 0.4);

  const stoneMat = makeMat('#475569', 0.78, 0.18);
  const goldMat = makeMat('#f59e0b', 0.22, 0.88);
  const energyMat = makeMat(portalHex, 0.12, 0.72, {
    emissive: portalHex,
    emissiveIntensity: 0.9,
  });

  // Two-tier carved dais pedestal
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.55, 0.28, 24), stoneMat);
  base1.position.y = 0.14;
  base1.receiveShadow = true;
  group.add(base1);
  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.05, 0.18, 24), goldMat);
  base2.position.y = 0.36;
  group.add(base2);

  // Side carved guardian pillars
  for (const sx of [-1.95, 1.95]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.6, 0.56), stoneMat);
    pillar.position.set(sx, 1.95, 0);
    pillar.castShadow = true;
    group.add(pillar);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.24, 0.72), goldMat);
    cap.position.set(sx, 3.78, 0);
    group.add(cap);
  }

  // Outer carved arch ring
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.26, 14, 36), stoneMat);
  outerRing.position.y = 2.28;
  outerRing.castShadow = true;
  group.add(outerRing);

  // Rotating luminous rune ring
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.1, 12, 36), energyMat);
  innerRing.position.y = 2.28;
  group.add(innerRing);

  // Swirling inner vortex disc
  const vortex = new THREE.Mesh(
    new THREE.CircleGeometry(1.52, 32),
    new THREE.MeshBasicMaterial({
      color: portalHex,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
    })
  );
  vortex.position.y = 2.28;
  group.add(vortex);

  // Orbiting crystals around arch
  const gems: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), energyMat);
    gem.position.set(Math.cos(a) * 1.98, 2.28 + Math.sin(a) * 1.98, 0.26);
    group.add(gem);
    gems.push(gem);
  }

  return { group, outerRing, innerRing, vortex, gems };
}

/**
 * Brand-new articulated 3D enemies & majestic Boss Dragon (no more toy ball monsters!).
 */
export function buildEnemy3D(kind: EnemyKind, tintHex: string, isBoss: boolean): RiggedEnemy {
  const group = new THREE.Group();
  const s = isBoss ? 1.55 : 1.0;
  addShadowDisc(group, isBoss ? 1.4 : 0.72, 0.38);

  const body = new THREE.Group();
  body.scale.setScalar(s);
  group.add(body);

  const mainMat = makeMat(tintHex, kind === 'slime' ? 0.14 : 0.44, kind === 'bot' || kind === 'knight' ? 0.78 : 0.14);
  const darkMat = makeMat('#0f172a', 0.34, 0.45);
  const steelMat = makeMat('#94a3b8', 0.24, 0.88);
  const goldMat = makeMat('#f59e0b', 0.22, 0.9);
  const glowEye = makeMat('#fef08a', 0.12, 0.1, { emissive: '#fde047', emissiveIntensity: 0.95 });

  if (kind === 'slime') {
    const coreMat = makeMat('#fef08a', 0.1, 0.2, { emissive: tintHex, emissiveIntensity: 1.1 });
    const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coreMat);
    inner.position.y = 0.56;
    body.add(inner);
    const shell = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.68, 1),
      makeMat(tintHex, 0.12, 0.2, { transparent: true, opacity: 0.78 })
    );
    shell.scale.set(1.06, 0.9, 1.06);
    shell.position.y = 0.58;
    shell.castShadow = true;
    body.add(shell);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 5), mainMat);
      spike.position.set(Math.cos(a) * 0.45, 0.92, Math.sin(a) * 0.45);
      spike.rotation.z = -Math.cos(a) * 0.45;
      spike.rotation.x = Math.sin(a) * 0.45;
      body.add(spike);
    }
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.06), glowEye);
      eye.position.set(sx * 0.22, 0.64, 0.62);
      eye.rotation.z = sx * -0.22;
      body.add(eye);
    }
    return { group, body };
  }

  if (kind === 'imp') {
    // Athletic horned shadow-fiend with digitigrade legs & swept bat wings
    for (const sx of [-0.18, 0.18]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.56, 8), darkMat);
      leg.position.set(sx, 0.36, -0.04);
      leg.rotation.x = 0.18;
      body.add(leg);
    }
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.2, 0.68, 10), mainMat);
    chest.position.y = 0.98;
    chest.castShadow = true;
    body.add(chest);
    const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mainMat);
    skull.position.set(0, 1.5, 0.06);
    body.add(skull);
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.46, 6), goldMat);
      horn.position.set(sx * 0.22, 1.78, -0.04);
      horn.rotation.z = sx * -0.45;
      horn.rotation.x = -0.35;
      body.add(horn);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.58, 7), mainMat);
      arm.position.set(sx * 0.38, 0.95, 0.12);
      arm.rotation.z = sx * -0.28;
      arm.rotation.x = -0.35;
      body.add(arm);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.05), glowEye);
      eye.position.set(sx * 0.11, 1.52, 0.3);
      eye.rotation.z = sx * -0.25;
      body.add(eye);
    }
    const wingMat = makeMat('#3b0764', 0.6, 0.16, { side: THREE.DoubleSide });
    const leftWing = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.92, 3), wingMat);
    leftWing.position.set(-0.62, 1.24, -0.24);
    leftWing.rotation.z = 1.15;
    leftWing.scale.set(0.24, 1, 1);
    body.add(leftWing);
    const rightWing = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.92, 3), wingMat);
    rightWing.position.set(0.62, 1.24, -0.24);
    rightWing.rotation.z = -1.15;
    rightWing.scale.set(0.24, 1, 1);
    body.add(rightWing);
    return { group, body, leftWing, rightWing };
  }

  if (kind === 'bot') {
    // Sleek combat mech
    for (const sx of [-0.28, 0.28]) {
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.26), steelMat);
      thigh.position.set(sx, 0.46, 0);
      body.add(thigh);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.42), darkMat);
      foot.position.set(sx, 0.09, 0.06);
      body.add(foot);
    }
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.78, 0.64), mainMat);
    chassis.position.y = 1.06;
    chassis.castShadow = true;
    body.add(chassis);
    const reactor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.1, 14),
      makeMat('#38bdf8', 0.12, 0.3, { emissive: '#0ea5e9', emissiveIntensity: 1.2 })
    );
    reactor.rotation.x = Math.PI / 2;
    reactor.position.set(0, 1.08, 0.32);
    body.add(reactor);
    for (const sx of [-0.62, 0.62]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.42), darkMat);
      pod.position.set(sx, 1.48, -0.02);
      body.add(pod);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.66, 8), steelMat);
      arm.position.set(sx, 0.92, 0.14);
      arm.rotation.x = -0.35;
      body.add(arm);
    }
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.32, 0.46), mainMat);
    head.position.set(0, 1.62, 0.04);
    body.add(head);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.1, 0.08),
      makeMat('#ef4444', 0.15, 0.2, { emissive: '#ef4444', emissiveIntensity: 1.1 })
    );
    visor.position.set(0, 1.62, 0.26);
    body.add(visor);
    return { group, body };
  }

  if (kind === 'golem') {
    const stone = makeMat(tintHex, 0.88, 0.08);
    const runeMat = makeMat('#38bdf8', 0.16, 0.4, { emissive: '#0ea5e9', emissiveIntensity: 1.0 });
    for (const sx of [-0.34, 0.34]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.68, 0.34), stone);
      pillar.position.set(sx, 0.34, 0);
      pillar.castShadow = true;
      body.add(pillar);
    }
    const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), stone);
    chest.position.y = 1.24;
    chest.scale.set(1.22, 1.04, 0.88);
    chest.castShadow = true;
    body.add(chest);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), runeMat);
    core.position.set(0, 1.24, 0.52);
    body.add(core);
    for (const sx of [-0.88, 0.88]) {
      const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), stone);
      shoulder.position.set(sx, 1.56, 0);
      shoulder.castShadow = true;
      body.add(shoulder);
      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.72, 0.38), stone);
      fist.position.set(sx * 1.06, 0.94, 0.16);
      fist.castShadow = true;
      body.add(fist);
    }
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.42), stone);
    head.position.set(0, 1.98, 0.08);
    body.add(head);
    const eyeBar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.06), runeMat);
    eyeBar.position.set(0, 2.0, 0.3);
    body.add(eyeBar);
    return { group, body };
  }

  if (kind === 'knight') {
    const armor = makeMat(tintHex, 0.28, 0.88);
    for (const sx of [-0.19, 0.19]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.86, 10), armor);
      leg.position.set(sx, 0.43, 0);
      leg.castShadow = true;
      body.add(leg);
    }
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.26, 0.8, 12), armor);
    chest.position.y = 1.2;
    chest.castShadow = true;
    body.add(chest);
    const cape = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 1.22, 0.05),
      makeMat('#7f1d1d', 0.82, 0.05, { side: THREE.DoubleSide })
    );
    cape.position.set(0, 1.04, -0.34);
    cape.rotation.x = 0.2;
    body.add(cape);
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.42, 12), armor);
    helm.position.y = 1.82;
    helm.castShadow = true;
    body.add(helm);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.07, 0.08),
      makeMat('#ef4444', 0.15, 0.3, { emissive: '#ef4444', emissiveIntensity: 1.0 })
    );
    visor.position.set(0, 1.84, 0.23);
    body.add(visor);
    for (const sx of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), armor);
      pauldron.position.set(sx * 0.48, 1.5, 0);
      body.add(pauldron);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 5), goldMat);
      horn.position.set(sx * 0.24, 2.08, 0);
      horn.rotation.z = sx * -0.45;
      body.add(horn);
    }
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.92, 0.56), darkMat);
    shield.position.set(-0.58, 1.1, 0.16);
    body.add(shield);
    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.35, 0.04), steelMat);
    sword.position.set(0.58, 1.28, 0.42);
    sword.rotation.x = 0.65;
    body.add(sword);
    return { group, body };
  }

  // Majestic Boss Dragon (long arched neck, horned reptilian snout, muscular legs, spiked tail, swept wings)
  const scaleMat = makeMat(tintHex, 0.42, 0.22);
  const bellyMat = makeMat('#fde68a', 0.72, 0.08);
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.66, 1.25, 12), scaleMat);
  chest.rotation.x = Math.PI / 2.2;
  chest.position.set(0, 1.1, 0.05);
  chest.castShadow = true;
  body.add(chest);
  const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.05, 10), bellyMat);
  belly.rotation.x = Math.PI / 2.2;
  belly.position.set(0, 0.92, 0.18);
  body.add(belly);

  for (const [lx, lz] of [[-0.48, 0.32], [0.48, 0.32], [-0.46, -0.42], [0.46, -0.42]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.88, 8), scaleMat);
    leg.position.set(lx, 0.44, lz);
    leg.castShadow = true;
    body.add(leg);
  }

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 1.05, 10), scaleMat);
  neck.position.set(0, 1.72, 0.68);
  neck.rotation.x = 0.45;
  neck.castShadow = true;
  body.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.36, 0.78), scaleMat);
  head.position.set(0, 2.22, 1.12);
  head.castShadow = true;
  body.add(head);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.66), bellyMat);
  jaw.position.set(0, 2.02, 1.18);
  body.add(jaw);

  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.62, 6), goldMat);
    horn.position.set(sx * 0.24, 2.52, 0.82);
    horn.rotation.x = -0.78;
    horn.rotation.z = sx * -0.25;
    body.add(horn);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.06), glowEye);
    eye.position.set(sx * 0.22, 2.28, 1.32);
    body.add(eye);
  }

  const wingMat = makeMat('#450a0a', 0.58, 0.15, { side: THREE.DoubleSide });
  const leftWing = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.9, 3), wingMat);
  leftWing.position.set(-1.35, 1.88, -0.15);
  leftWing.rotation.z = 1.25;
  leftWing.scale.set(0.18, 1, 1);
  leftWing.castShadow = true;
  body.add(leftWing);
  const rightWing = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.9, 3), wingMat);
  rightWing.position.set(1.35, 1.88, -0.15);
  rightWing.rotation.z = -1.25;
  rightWing.scale.set(0.18, 1, 1);
  rightWing.castShadow = true;
  body.add(rightWing);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.65, 8), scaleMat);
  tail.position.set(0, 0.72, -1.35);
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
 * Sleek articulated 3D companion pets (owl, sleek cat, mini-drake, wisp fairy).
 */
export function buildPet3D(kind: PetKind): RiggedPet {
  const group = new THREE.Group();
  addShadowDisc(group, 0.34, 0.28);

  const body = new THREE.Group();
  group.add(body);
  const eyeGlow = makeMat('#fef08a', 0.15, 0.1, { emissive: '#fde047', emissiveIntensity: 0.7 });

  if (kind === 'owl') {
    const feather = makeMat('#4338ca', 0.76, 0.04);
    const chest = makeMat('#e0e7ff', 0.85, 0);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.56, 10), feather);
    torso.position.y = 0.62;
    torso.castShadow = true;
    body.add(torso);
    const breast = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.12), chest);
    breast.position.set(0, 0.58, 0.16);
    body.add(breast);
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), feather);
    head.position.set(0, 0.94, 0.04);
    body.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.15, 4), makeMat('#f59e0b', 0.45, 0.15));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.92, 0.24);
    body.add(beak);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.04), eyeGlow);
      eye.position.set(sx * 0.09, 0.98, 0.19);
      body.add(eye);
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 4), feather);
      tuft.position.set(sx * 0.14, 1.14, 0);
      tuft.rotation.z = sx * -0.4;
      body.add(tuft);
    }
    const wingMat = makeMat('#312e81', 0.72, 0.05);
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.045), wingMat);
    leftWing.position.set(-0.34, 0.68, 0);
    body.add(leftWing);
    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.045), wingMat);
    rightWing.position.set(0.34, 0.68, 0);
    body.add(rightWing);
    return { group, body, leftWing, rightWing };
  }

  if (kind === 'cat') {
    const fur = makeMat('#d97706', 0.76, 0.02);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.56), fur);
    torso.position.y = 0.34;
    torso.castShadow = true;
    body.add(torso);
    for (const [lx, lz] of [[-0.09, 0.2], [0.09, 0.2], [-0.09, -0.2], [0.09, -0.2]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.26, 6), fur);
      leg.position.set(lx, 0.13, lz);
      body.add(leg);
    }
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), fur);
    head.position.set(0, 0.54, 0.28);
    body.add(head);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 4), fur);
      ear.position.set(sx * 0.11, 0.74, 0.26);
      body.add(ear);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.03), eyeGlow);
      eye.position.set(sx * 0.07, 0.57, 0.44);
      body.add(eye);
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.44, 6), fur);
    tail.position.set(0, 0.52, -0.34);
    tail.rotation.x = -0.58;
    body.add(tail);
    return { group, body };
  }

  if (kind === 'dragon_pet') {
    const scaleMat = makeMat('#b91c1c', 0.38, 0.22);
    const goldMat = makeMat('#f59e0b', 0.22, 0.85);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.48, 8), scaleMat);
    torso.rotation.x = Math.PI / 2.2;
    torso.position.y = 0.74;
    body.add(torso);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.32), scaleMat);
    head.position.set(0, 0.94, 0.3);
    body.add(head);
    for (const sx of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 4), goldMat);
      h.position.set(sx * 0.09, 1.08, 0.18);
      h.rotation.x = -0.5;
      body.add(h);
    }
    const wMat = makeMat('#450a0a', 0.55, 0.12, { side: THREE.DoubleSide });
    const leftWing = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.58, 3), wMat);
    leftWing.position.set(-0.4, 0.84, 0);
    leftWing.rotation.z = 1.25;
    leftWing.scale.set(0.18, 1, 1);
    body.add(leftWing);
    const rightWing = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.58, 3), wMat);
    rightWing.position.set(0.4, 0.84, 0);
    rightWing.rotation.z = -1.25;
    rightWing.scale.set(0.18, 1, 1);
    body.add(rightWing);
    return { group, body, leftWing, rightWing };
  }

  // Arcane crystal spirit fairy
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.2, 0),
    makeMat('#38bdf8', 0.12, 0.45, { emissive: '#0ea5e9', emissiveIntensity: 0.9 })
  );
  core.position.y = 0.96;
  body.add(core);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.26, 0.025, 6, 16),
    makeMat('#fde047', 0.18, 0.85, { emissive: '#facc15', emissiveIntensity: 0.5 })
  );
  ring.rotation.x = Math.PI / 2.3;
  ring.position.y = 0.96;
  body.add(ring);
  const wMat = makeMat('#bae6fd', 0.18, 0.25, { transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  const leftWing = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.48, 3), wMat);
  leftWing.position.set(-0.34, 1.0, -0.06);
  leftWing.rotation.z = 1.15;
  leftWing.scale.set(0.14, 1, 1);
  body.add(leftWing);
  const rightWing = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.48, 3), wMat);
  rightWing.position.set(0.34, 1.0, -0.06);
  rightWing.rotation.z = -1.15;
  rightWing.scale.set(0.14, 1, 1);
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
 * Brand-new articulated wild animals (rabbit, sleek cat, shepherd dog) with proper 4 legs,
 * sculpted muzzle, ears, and tail.
 */
export function buildCritter3D(kind: CritterKind, coatHex?: string): RiggedCritter {
  const group = new THREE.Group();
  addShadowDisc(group, 0.36, 0.24);

  const body = new THREE.Group();
  group.add(body);
  const eyeMat = makeMat('#0f172a', 0.22, 0.1);
  const noseMat = makeMat(kind === 'dog' ? '#1f2937' : '#f472b6', 0.45, 0.08);

  if (kind === 'bunny') {
    const fur = makeMat(coatHex ?? '#f1f5f9', 0.88, 0);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.42), fur);
    torso.position.y = 0.22;
    torso.castShadow = true;
    body.add(torso);
    for (const [lx, lz] of [[-0.1, -0.12], [0.1, -0.12], [-0.08, 0.14], [0.08, 0.14]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, lz < 0 ? 0.18 : 0.1), fur);
      leg.position.set(lx, 0.07, lz);
      body.add(leg);
    }
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.24), fur);
    head.position.set(0, 0.38, 0.22);
    body.add(head);
    for (const sx of [-0.06, 0.06]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.3, 0.07), fur);
      ear.position.set(sx, 0.62, 0.18);
      ear.rotation.x = -0.22;
      body.add(ear);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.03), eyeMat);
      eye.position.set(sx * 1.4, 0.4, 0.34);
      body.add(eye);
    }
    const tail = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075, 0), makeMat('#ffffff', 0.9, 0));
    tail.position.set(0, 0.22, -0.24);
    body.add(tail);
    return { group, body, tail, kind };
  }

  if (kind === 'cat') {
    const fur = makeMat(coatHex ?? '#ea580c', 0.78, 0.02);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.56), fur);
    torso.position.y = 0.32;
    torso.castShadow = true;
    body.add(torso);
    for (const [lx, lz] of [[-0.09, 0.2], [0.09, 0.2], [-0.09, -0.2], [0.09, -0.2]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.24, 6), fur);
      leg.position.set(lx, 0.12, lz);
      body.add(leg);
    }
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.21, 0.24), fur);
    head.position.set(0, 0.48, 0.3);
    body.add(head);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.08), makeMat('#fff7ed', 0.85, 0));
    muzzle.position.set(0, 0.44, 0.43);
    body.add(muzzle);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.03), noseMat);
    nose.position.set(0, 0.47, 0.47);
    body.add(nose);
    for (const sx of [-0.08, 0.08]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 4), fur);
      ear.position.set(sx, 0.64, 0.28);
      body.add(ear);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.032, 0.03), eyeMat);
      eye.position.set(sx, 0.51, 0.42);
      body.add(eye);
    }
    const tail = new THREE.Group();
    tail.position.set(0, 0.36, -0.28);
    const tm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.42, 6), fur);
    tm.position.set(0, 0.18, -0.14);
    tm.rotation.x = -0.68;
    tail.add(tm);
    body.add(tail);
    return { group, body, tail, kind };
  }

  // Sleek shepherd/retriever dog
  const fur = makeMat(coatHex ?? '#92400e', 0.8, 0.02);
  const cream = makeMat('#fde68a', 0.86, 0);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.68), fur);
  torso.position.y = 0.42;
  torso.castShadow = true;
  body.add(torso);
  for (const [lx, lz] of [[-0.11, 0.24], [0.11, 0.24], [-0.11, -0.24], [0.11, -0.24]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.32, 6), cream);
    leg.position.set(lx, 0.16, lz);
    body.add(leg);
  }
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.25, 0.28), fur);
  head.position.set(0, 0.62, 0.34);
  body.add(head);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.18), cream);
  snout.position.set(0, 0.56, 0.54);
  body.add(snout);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.04), noseMat);
  nose.position.set(0, 0.6, 0.63);
  body.add(nose);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 6, 12), makeMat('#dc2626', 0.5, 0.2));
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.48, 0.28);
  body.add(collar);
  for (const sx of [-0.12, 0.12]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 4), makeMat('#451a03', 0.82, 0));
    ear.position.set(sx, 0.79, 0.3);
    body.add(ear);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.036, 0.03), eyeMat);
    eye.position.set(sx * 0.7, 0.66, 0.48);
    body.add(eye);
  }
  const tail = new THREE.Group();
  tail.position.set(0, 0.46, -0.34);
  const tm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.34, 6), fur);
  tm.position.set(0, 0.14, -0.1);
  tm.rotation.x = -0.62;
  tail.add(tm);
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

