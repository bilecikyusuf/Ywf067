import * as THREE from 'three';
import type { EscapeTexturePack } from './escapeTextures';

function mkStd(
  color: number | string,
  roughness: number,
  metalness = 0,
  extra?: THREE.MeshStandardMaterialParameters
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extra,
  });
}

function mkBrass(roughness = 0.26): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0xc99c4c,
    metalness: 0.94,
    roughness,
    clearcoat: 0.4,
    clearcoatRoughness: 0.2,
  });
}

function mkSteel(roughness = 0.32): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0x6f7987,
    metalness: 0.9,
    roughness,
  });
}

function enableShadows(g: THREE.Group, cast = true, receive = true): THREE.Group {
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
  return g;
}

export function buildOakDesk(tex: EscapeTexturePack): THREE.Group {
  const g = new THREE.Group();
  const wood = mkStd(0xffffff, 0.58, 0.05, { map: tex.mahogany });
  const darkWood = mkStd(0x28130d, 0.72, 0.04);
  const brass = mkBrass(0.28);

  // Tabletop with beveled rim
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.25), wood);
  top.position.y = 0.92;
  g.add(top);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.06, 1.33), darkWood);
  rim.position.y = 0.86;
  g.add(rim);

  // Side pedestals (drawers)
  for (const sx of [-0.95, 0.95]) {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.82, 1.05), darkWood);
    ped.position.set(sx, 0.43, 0);
    g.add(ped);

    for (let d = 0; d < 2; d += 1) {
      const face = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.05), wood);
      face.position.set(sx, 0.3 + d * 0.34, 0.54);
      g.add(face);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.05), brass);
      handle.position.set(sx, 0.3 + d * 0.34, 0.58);
      g.add(handle);
    }
  }

  // Leather blotter pad on desktop
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.015, 0.58), mkStd(0x1f2d27, 0.88, 0));
  pad.position.set(0, 0.99, 0.06);
  g.add(pad);

  // Open cipher journal
  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.32), mkStd(0x522118, 0.85, 0));
  cover.position.set(-0.62, 0.995, 0.16);
  cover.rotation.y = 0.24;
  g.add(cover);
  const page = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.28), mkStd(0xe8d9b8, 0.95, 0));
  page.position.set(-0.62, 1.01, 0.16);
  page.rotation.y = 0.24;
  g.add(page);

  return enableShadows(g);
}

export function buildBankerLamp(): THREE.Group {
  const g = new THREE.Group();
  const brass = mkBrass(0.22);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.05, 16), brass);
  base.position.y = 0.025;
  g.add(base);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.36, 12), brass);
  stem.position.y = 0.22;
  g.add(stem);
  const shade = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.11, 0.16),
    new THREE.MeshPhysicalMaterial({
      color: 0x16a34a,
      emissive: 0x22c55e,
      emissiveIntensity: 0.75,
      roughness: 0.18,
      clearcoat: 1,
    })
  );
  shade.position.set(0, 0.42, 0.02);
  g.add(shade);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4 })
  );
  bulb.position.set(0, 0.37, 0.02);
  g.add(bulb);
  return enableShadows(g, true, false);
}

export function buildBrassKey(color = 0xe8b948): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.96,
    roughness: 0.18,
    emissive: color,
    emissiveIntensity: 0.18,
    clearcoat: 0.6,
  });
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.024, 10, 18), mat);
  bow.position.x = -0.14;
  g.add(bow);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 10), mat);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.08;
  g.add(shaft);
  const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.08, 0.025), mat);
  tooth1.position.set(0.16, -0.04, 0);
  g.add(tooth1);
  const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.055, 0.025), mat);
  tooth2.position.set(0.21, -0.028, 0);
  g.add(tooth2);
  return g;
}

export function buildLockedExitDoor(tex: EscapeTexturePack, labelColor = 0xd97706): {
  group: THREE.Group;
  doorLeaf: THREE.Group;
} {
  const group = new THREE.Group();
  const frameMat = mkStd(0x231710, 0.78, 0.06);
  const brass = mkBrass(0.24);

  // Outer carved stone/wood frame
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.0, 0.34), frameMat);
  left.position.set(-0.88, 1.5, 0);
  group.add(left);
  const right = left.clone();
  right.position.x = 0.88;
  group.add(right);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.28, 0.38), frameMat);
  lintel.position.set(0, 3.02, 0);
  group.add(lintel);

  // Hinged door leaf pivoted on left edge
  const doorLeaf = new THREE.Group();
  doorLeaf.position.set(-0.76, 0, 0);
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(1.52, 2.86, 0.14),
    mkStd(0xffffff, 0.62, 0.06, { map: tex.oakDoor })
  );
  slab.position.set(0.76, 1.43, 0);
  doorLeaf.add(slab);

  // Ornate lock escutcheon + brass handle
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.04), brass);
  plate.position.set(1.32, 1.24, 0.085);
  doorLeaf.add(plate);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 14), brass);
  knob.position.set(1.32, 1.29, 0.14);
  doorLeaf.add(knob);
  const keyhole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.03, 10),
    mkStd(0x0b0b0c, 0.9, 0)
  );
  keyhole.rotation.x = Math.PI / 2;
  keyhole.position.set(1.32, 1.16, 0.1);
  doorLeaf.add(keyhole);

  // Subtle indicator lamp over lintel
  const beacon = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.1, 0.1),
    new THREE.MeshStandardMaterial({
      color: labelColor,
      emissive: labelColor,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  beacon.position.set(0, 3.24, 0.12);
  group.add(beacon);

  group.add(doorLeaf);
  return { group: enableShadows(group), doorLeaf };
}

export function buildWallSafe(): { group: THREE.Group; doorPivot: THREE.Group } {
  const group = new THREE.Group();
  const steel = mkSteel(0.35);
  const darkInner = mkStd(0x11151b, 0.92, 0.2);
  const brass = mkBrass(0.2);

  // Outer recessed steel casing
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.24), darkInner);
  back.position.z = -0.1;
  group.add(back);
  for (const [x, y, w, h] of [
    [0, 0.43, 0.96, 0.1],
    [0, -0.43, 0.96, 0.1],
    [-0.43, 0, 0.1, 0.96],
    [0.43, 0, 0.1, 0.96],
  ]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.36), steel);
    wall.position.set(x, y, 0.04);
    group.add(wall);
  }

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.38, 0, 0.22);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.08), steel);
  door.position.set(0.38, 0, 0);
  doorPivot.add(door);

  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.06, 20), brass);
  dial.rotation.x = Math.PI / 2;
  dial.position.set(0.46, 0, 0.06);
  doorPivot.add(dial);

  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 8, 18), brass);
  wheel.position.set(0.24, 0, 0.07);
  doorPivot.add(wheel);

  group.add(doorPivot);
  return { group: enableShadows(group), doorPivot };
}

export function buildGrandfatherClock(tex: EscapeTexturePack): {
  group: THREE.Group;
  pendulum: THREE.Group;
} {
  const group = new THREE.Group();
  const wood = mkStd(0x3a1f14, 0.56, 0.05);
  const trim = mkStd(0x23110a, 0.72, 0.06);
  const brass = mkBrass(0.22);

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.42, 0.48), trim);
  base.position.y = 0.21;
  group.add(base);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.56, 0.4), wood);
  body.position.y = 1.2;
  group.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.74, 0.48), wood);
  head.position.y = 2.34;
  group.add(head);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 0.56), trim);
  crown.position.y = 2.78;
  group.add(crown);

  const dial = new THREE.Mesh(
    new THREE.CircleGeometry(0.29, 28),
    mkStd(0xffffff, 0.42, 0.04, { map: tex.clockFace })
  );
  dial.position.set(0, 2.34, 0.246);
  group.add(dial);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 10, 28), brass);
  ring.position.set(0, 2.34, 0.246);
  group.add(ring);

  // Clock hands showing clue hour
  const hHand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.015), mkStd(0x111111, 0.4, 0.5));
  hHand.position.set(0.05, 2.38, 0.26);
  hHand.rotation.z = -0.8;
  group.add(hHand);
  const mHand = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.015), mkStd(0x111111, 0.4, 0.5));
  mHand.position.set(0, 2.43, 0.265);
  group.add(mHand);

  const pendulum = new THREE.Group();
  pendulum.position.set(0, 1.85, 0.21);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.85, 8), brass);
  rod.position.y = -0.42;
  pendulum.add(rod);
  const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 18), brass);
  bob.rotation.x = Math.PI / 2;
  bob.position.y = -0.86;
  pendulum.add(bob);
  group.add(pendulum);

  return { group: enableShadows(group), pendulum };
}

export function buildBookshelf(): THREE.Group {
  const g = new THREE.Group();
  const frame = mkStd(0x311d13, 0.68, 0.04);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.8, 0.08), mkStd(0x1e120b, 0.86, 0));
  back.position.set(0, 1.4, -0.22);
  g.add(back);
  for (const sx of [-1.1, 1.1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.8, 0.46), frame);
    side.position.set(sx, 1.4, 0);
    g.add(side);
  }
  const bookColors = [0x6b2121, 0x1e3a5f, 0x264e36, 0x5c3a1a, 0x4b2e5e, 0x80551d];
  for (let s = 0; s < 5; s += 1) {
    const y = 0.28 + s * 0.56;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.07, 0.44), frame);
    shelf.position.set(0, y, 0);
    g.add(shelf);
    if (s < 4) {
      let x = -0.94;
      let idx = s * 7;
      while (x < 0.88) {
        const bw = 0.07 + ((idx * 13) % 6) * 0.012;
        const bh = 0.28 + ((idx * 17) % 5) * 0.032;
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, 0.28),
          mkStd(bookColors[idx % bookColors.length], 0.82, 0.02)
        );
        book.position.set(x + bw / 2, y + 0.035 + bh / 2, 0.02);
        book.rotation.z = idx % 11 === 0 ? 0.14 : 0;
        g.add(book);
        x += bw + 0.022;
        idx += 1;
      }
    }
  }
  return enableShadows(g);
}

export function buildOilPainting(tex: EscapeTexturePack): THREE.Group {
  const g = new THREE.Group();
  const gold = mkBrass(0.32);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.24, 0.08), gold);
  g.add(frame);
  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(1.48, 1.0),
    mkStd(0xffffff, 0.65, 0.02, { map: tex.paintingClue })
  );
  art.position.z = 0.045;
  g.add(art);
  return enableShadows(g, true, false);
}

export function buildArchedWindow(tex: EscapeTexturePack): THREE.Group {
  const g = new THREE.Group();
  const frame = mkStd(0x1f252f, 0.65, 0.3);
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 2.3),
    new THREE.MeshBasicMaterial({ map: tex.windowMoon })
  );
  glass.position.z = 0.02;
  g.add(glass);
  for (const [x, y, w, h] of [
    [-0.82, 0, 0.14, 2.48],
    [0.82, 0, 0.14, 2.48],
    [0, 1.2, 1.78, 0.16],
    [0, -1.2, 1.88, 0.2],
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), frame);
    m.position.set(x, y, 0.06);
    g.add(m);
  }
  return g;
}

export function buildKeypadPanel(tex: EscapeTexturePack): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.1), mkSteel(0.32));
  g.add(body);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.4, 0.5),
    new THREE.MeshStandardMaterial({
      map: tex.keypadFace,
      emissive: 0x064e3b,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    })
  );
  face.position.z = 0.055;
  g.add(face);
  return g;
}

export function buildFloorRug(tex: EscapeTexturePack): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    map: tex.rugPattern,
    roughness: 0.94,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.9), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.015;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildArmchair(): THREE.Group {
  const g = new THREE.Group();
  const leather = mkStd(0x4b241d, 0.72, 0.06);
  const wood = mkStd(0x28140d, 0.65, 0.04);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.9), leather);
  seat.position.y = 0.48;
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.22), leather);
  back.position.set(0, 0.92, -0.34);
  g.add(back);
  for (const sx of [-0.46, 0.46]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.88), leather);
    arm.position.set(sx, 0.66, 0);
    g.add(arm);
    for (const sz of [-0.34, 0.34]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.38, 10), wood);
      leg.position.set(sx * 0.8, 0.19, sz);
      g.add(leg);
    }
  }
  return enableShadows(g);
}

export function buildHangingLantern(glowColor = 0xffcf77): THREE.Group {
  const g = new THREE.Group();
  const iron = mkStd(0x1f242c, 0.45, 0.82);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 8), iron);
  chain.position.y = 0.45;
  g.add(chain);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 6), iron);
  cap.position.y = 0.02;
  g.add(cap);
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.12, 0.28, 6),
    new THREE.MeshBasicMaterial({ color: glowColor })
  );
  glass.position.y = -0.17;
  g.add(glass);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.06, 6), iron);
  base.position.y = -0.33;
  g.add(base);
  return g;
}

export function buildPotionBench(): THREE.Group {
  const g = new THREE.Group();
  const wood = mkStd(0x3f2a1d, 0.78, 0.04);
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 1.1), wood);
  top.position.y = 0.92;
  g.add(top);
  for (const [lx, lz] of [
    [-1.2, -0.4],
    [1.2, -0.4],
    [-1.2, 0.4],
    [1.2, 0.4],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), wood);
    leg.position.set(lx, 0.45, lz);
    g.add(leg);
  }
  const flasks: [number, number, number, number][] = [
    [-0.75, 0.16, 0x38bdf8, 0.28],
    [-0.35, 0.12, 0xf59e0b, 0.22],
    [0.05, 0.18, 0x10b981, 0.34],
    [0.52, 0.14, 0xef4444, 0.26],
  ];
  for (const [fx, rad, col, h] of flasks) {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(rad, 16, 14),
      new THREE.MeshPhysicalMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.55,
        roughness: 0.12,
        clearcoat: 1,
      })
    );
    bulb.position.set(fx, 0.98 + rad * 0.8, 0.05);
    g.add(bulb);
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 0.32, rad * 0.38, h * 0.65, 10),
      mkStd(0xdbeafe, 0.2, 0.1, { transparent: true, opacity: 0.5 })
    );
    neck.position.set(fx, 0.98 + rad * 1.65, 0.05);
    g.add(neck);
  }
  return enableShadows(g);
}

export function buildIronChest(): { group: THREE.Group; lidPivot: THREE.Group } {
  const group = new THREE.Group();
  const wood = mkStd(0x361e12, 0.72, 0.05);
  const iron = mkStd(0x353c47, 0.42, 0.85);
  const brass = mkBrass(0.24);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.52, 0.64), wood);
  base.position.y = 0.26;
  group.add(base);
  for (const sx of [-0.46, 0.46]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.54, 0.68), iron);
    band.position.set(sx, 0.26, 0);
    group.add(band);
  }
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.52, -0.32);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.22, 0.66), wood);
  lid.position.set(0, 0.11, 0.32);
  lidPivot.add(lid);
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.06), brass);
  lock.position.set(0, 0.02, 0.66);
  lidPivot.add(lock);
  group.add(lidPivot);
  return { group: enableShadows(group), lidPivot };
}

export function buildVaultDoor(): { group: THREE.Group; wheel: THREE.Group } {
  const group = new THREE.Group();
  const steel = mkSteel(0.28);
  const dark = mkStd(0x202630, 0.55, 0.78);
  const brass = mkBrass(0.2);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.6, 0.38), dark);
  frame.position.y = 1.8;
  group.add(frame);

  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.3, 36), steel);
  disc.rotation.x = Math.PI / 2;
  disc.position.set(0, 1.8, 0.2);
  group.add(disc);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.09, 12, 36), brass);
  rim.position.set(0, 1.8, 0.34);
  group.add(rim);

  const wheel = new THREE.Group();
  wheel.position.set(0, 1.8, 0.45);
  const outer = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.055, 12, 24), brass);
  wheel.add(outer);
  for (let i = 0; i < 6; i += 1) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.1, 8), brass);
    spoke.rotation.z = (i * Math.PI) / 3;
    wheel.add(spoke);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 18), brass);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);
  group.add(wheel);

  return { group: enableShadows(group), wheel };
}

export function buildVelvetPedestal(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 0.95), mkStd(0x1f242e, 0.52, 0.3));
  base.position.y = 0.08;
  g.add(base);
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.88, 0.56), mkStd(0x281e1a, 0.55, 0.2));
  pillar.position.y = 0.56;
  g.add(pillar);
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.76), mkBrass(0.24));
  collar.position.y = 1.02;
  g.add(collar);
  const cushion = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.14, 0.68),
    mkStd(0x7f1d1d, 0.92, 0)
  );
  cushion.position.y = 1.13;
  g.add(cushion);
  return enableShadows(g);
}

/**
 * Creepy shadowy figure for the 3-wrong-attempts jumpscare.
 * Gaunt pale mask, hollow glowing crimson eyes, tattered dark cloak, long clawed arms.
 */
export function buildScaryFigure(): THREE.Group {
  const g = new THREE.Group();
  const cloakMat = mkStd(0x0b0b10, 0.92, 0.08);
  const paleMat = mkStd(0xd8d0c5, 0.72, 0.02);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const voidMat = mkStd(0x050507, 1, 0);

  // Tall tattered torso / cloak
  const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.62, 2.05, 14), cloakMat);
  cloak.position.y = 1.02;
  g.add(cloak);

  // Hunched shoulders
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.34, 0.44), cloakMat);
  shoulders.position.set(0, 1.88, 0);
  g.add(shoulders);

  // Pale gaunt face mask
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), paleMat);
  head.scale.set(0.86, 1.18, 0.85);
  head.position.set(0, 2.28, 0.08);
  g.add(head);

  // Dark hood
  const hood = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.65),
    cloakMat
  );
  hood.rotation.x = -0.3;
  hood.position.set(0, 2.34, -0.02);
  g.add(hood);

  // Hollow black eye sockets + tiny piercing red pupils
  for (const sx of [-0.11, 0.11]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), voidMat);
    socket.scale.set(1, 1.35, 0.55);
    socket.position.set(sx, 2.32, 0.32);
    g.add(socket);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeMat);
    pupil.position.set(sx, 2.32, 0.355);
    g.add(pupil);
  }

  // Wide eerie gaping mouth
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.08), voidMat);
  mouth.position.set(0, 2.08, 0.31);
  g.add(mouth);

  // Long clawed arms reaching forward
  for (const sx of [-0.52, 0.52]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 1.05, 6, 10), cloakMat);
    arm.position.set(sx, 1.55, 0.34);
    arm.rotation.x = Math.PI / 2.4;
    arm.rotation.z = sx < 0 ? -0.18 : 0.18;
    g.add(arm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), paleMat);
    hand.position.set(sx * 0.88, 1.4, 0.88);
    g.add(hand);

    for (let c = -1; c <= 1; c += 1) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.24, 5), voidMat);
      claw.position.set(sx * 0.88 + c * 0.045, 1.38, 1.04);
      claw.rotation.x = Math.PI / 2;
      g.add(claw);
    }
  }

  return g;
}

export function buildWallMirror(): THREE.Group {
  const g = new THREE.Group();
  const frame = mkBrass(0.38);
  const outer = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.65, 0.08), frame);
  g.add(outer);
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 1.42),
    new THREE.MeshPhysicalMaterial({
      color: 0x6b7c8e,
      metalness: 0.92,
      roughness: 0.08,
      clearcoat: 1,
    })
  );
  glass.position.z = 0.045;
  g.add(glass);
  return enableShadows(g, true, false);
}

export function buildOperatingTable(): THREE.Group {
  const g = new THREE.Group();
  const steel = mkSteel(0.28);
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 0.92), steel);
  top.position.y = 0.88;
  g.add(top);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.82, 14), steel);
  ped.position.y = 0.42;
  g.add(ped);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.72), steel);
  base.position.y = 0.04;
  g.add(base);
  return enableShadows(g);
}

export function buildCandelabra(): THREE.Group {
  const g = new THREE.Group();
  const brass = mkBrass(0.26);
  const wax = mkStd(0xede2cb, 0.85, 0);
  const flame = new THREE.MeshBasicMaterial({ color: 0xffc857 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.1, 0.55, 10), brass);
  stem.position.y = 0.28;
  g.add(stem);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.04), brass);
  arm.position.y = 0.54;
  g.add(arm);
  for (const cx of [-0.24, 0, 0.24]) {
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.22, 8), wax);
    candle.position.set(cx, 0.66, 0);
    g.add(candle);
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 6), flame);
    f.position.set(cx, 0.82, 0);
    g.add(f);
  }
  return g;
}

export function buildBatteryPickup(): { group: THREE.Group; glow: THREE.Mesh } {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.24, 14),
    mkStd(0x1f2937, 0.35, 0.4)
  );
  body.position.y = 0.12;
  group.add(body);

  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.088, 0.12, 14),
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 0.75,
      roughness: 0.35,
    })
  );
  label.position.y = 0.12;
  group.add(label);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 10), mkBrass(0.22));
  cap.position.y = 0.26;
  group.add(cap);

  const glow = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.014, 8, 20),
    new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.75 })
  );
  glow.rotation.x = Math.PI / 2;
  glow.position.y = 0.02;
  group.add(glow);

  return { group: enableShadows(group, true, false), glow };
}

export function buildCorridorArch(width: number, height: number, wallThickness = 0.42): THREE.Group {
  const g = new THREE.Group();
  const stone = mkStd(0x2a2623, 0.85, 0.06);
  const trim = mkStd(0x3f3730, 0.72, 0.12);
  const colW = 0.46;
  for (const sx of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(colW, height, wallThickness + 0.18), stone);
    col.position.set(sx * (width / 2 - colW / 2), height / 2, 0);
    g.add(col);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(colW + 0.16, 0.22, wallThickness + 0.28), trim);
    cap.position.set(sx * (width / 2 - colW / 2), height - 0.65, 0);
    g.add(cap);
    const base = new THREE.Mesh(new THREE.BoxGeometry(colW + 0.14, 0.28, wallThickness + 0.28), trim);
    base.position.set(sx * (width / 2 - colW / 2), 0.14, 0);
    g.add(base);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.56, wallThickness + 0.22), trim);
  beam.position.set(0, height - 0.28, 0);
  g.add(beam);
  return enableShadows(g);
}

export function buildWallSconce(): {
  group: THREE.Group;
  flame: THREE.Mesh;
  light: THREE.PointLight;
} {
  const group = new THREE.Group();
  const iron = mkStd(0x1e2024, 0.55, 0.75);
  const brass = mkBrass(0.32);

  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.05), iron);
  group.add(plate);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.26), iron);
  arm.position.set(0, -0.05, 0.14);
  group.add(arm);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.04, 0.08, 10), brass);
  cup.position.set(0, 0.02, 0.24);
  group.add(cup);
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.24, 10), mkStd(0xede2cb, 0.88, 0));
  candle.position.set(0, 0.16, 0.24);
  group.add(candle);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.046, 0.15, 7),
    new THREE.MeshBasicMaterial({ color: 0xffb347 })
  );
  flame.position.set(0, 0.35, 0.24);
  flame.visible = false;
  group.add(flame);

  const light = new THREE.PointLight(0xff9b40, 0, 9.5, 1.8);
  light.position.set(0, 0.44, 0.42);
  group.add(light);

  return { group, flame, light };
}

export function buildHandheldFlashlight(): {
  group: THREE.Group;
  lens: THREE.Mesh;
} {
  const group = new THREE.Group();
  const bodyMat = mkStd(0x181c22, 0.4, 0.72);
  const gripMat = mkStd(0x0c0e12, 0.88, 0.1);
  const brass = mkBrass(0.24);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.28, 14), bodyMat);
  barrel.rotation.x = Math.PI / 2;
  group.add(barrel);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.14, 14), gripMat);
  grip.rotation.x = Math.PI / 2;
  grip.position.z = 0.04;
  group.add(grip);

  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.038, 0.09, 16), bodyMat);
  head.rotation.x = Math.PI / 2;
  head.position.z = -0.17;
  group.add(head);

  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.008, 8, 18), brass);
  bezel.position.z = -0.21;
  group.add(bezel);

  const lensMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xfff3c4,
    emissiveIntensity: 0,
    roughness: 0.12,
    metalness: 0.2,
  });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), lensMat);
  lens.rotation.y = Math.PI;
  lens.position.z = -0.214;
  group.add(lens);

  const btn = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.014, 0.034), mkStd(0xdc2626, 0.5, 0.2));
  btn.position.set(0, 0.04, -0.02);
  group.add(btn);

  return { group, lens };
}

export function buildHandheldLighter(): {
  group: THREE.Group;
  capPivot: THREE.Group;
  flame: THREE.Mesh;
} {
  const group = new THREE.Group();
  const brass = mkBrass(0.22);
  const darkMetal = mkStd(0x2a2f38, 0.35, 0.85);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.098, 0.028), brass);
  group.add(body);

  // Windproof chimney guard
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.034, 0.022), darkMetal);
  chimney.position.set(-0.008, 0.064, 0);
  group.add(chimney);

  // Flint wheel
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.018, 12), mkSteel(0.25));
  wheel.rotation.x = Math.PI / 2;
  wheel.position.set(0.02, 0.062, 0);
  group.add(wheel);

  // Hinged flip cap
  const capPivot = new THREE.Group();
  capPivot.position.set(-0.034, 0.049, 0);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.038, 0.028), brass);
  cap.position.set(0.034, 0.019, 0);
  capPivot.add(cap);
  group.add(capPivot);

  // Flame cone + inner blue core
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.018, 0.068, 8),
    new THREE.MeshBasicMaterial({ color: 0xffa62b, transparent: true, opacity: 0.94 })
  );
  flame.position.set(-0.008, 0.112, 0);
  flame.visible = false;
  const inner = new THREE.Mesh(
    new THREE.ConeGeometry(0.009, 0.032, 6),
    new THREE.MeshBasicMaterial({ color: 0x60a5fa })
  );
  inner.position.set(0, -0.014, 0);
  flame.add(inner);
  group.add(flame);

  return { group, capPivot, flame };
}

/** Glowing wall/floor battery charging dock that refills flashlight to 100%. */
export function buildChargerStation(): { group: THREE.Group; glow: THREE.Mesh } {
  const group = new THREE.Group();
  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 1.38, 0.36),
    mkSteel(0.32)
  );
  housing.position.y = 0.69;
  housing.castShadow = true;
  group.add(housing);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.4, 0.56),
    new THREE.MeshStandardMaterial({
      color: 0x064e3b,
      emissive: 0x10b981,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );
  screen.position.set(0, 0.9, 0.185);
  group.add(screen);

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.12, 0.54),
    mkStd(0x1f2937, 0.48, 0.65)
  );
  base.position.y = 0.06;
  group.add(base);

  const glow = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.56, 24),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.025;
  group.add(glow);

  const light = new THREE.PointLight(0x34d399, 1.6, 5.5, 2);
  light.position.set(0, 0.95, 0.45);
  group.add(light);

  return { group, glow };
}
