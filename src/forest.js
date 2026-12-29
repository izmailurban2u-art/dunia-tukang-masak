(function () {
  "use strict";

  window.DTM_BUILD_FOREST = function ({ BABYLON, scene, zones, buildingColliders }) {
    const hutanZone = zones.hutan;
    if (!hutanZone) throw new Error("Zon Hutan tidak ditemui.");
    // Grid utama 550m: A1 ialah penjuru kiri atas. Hutan A1–M23.
    const center = { x: hutanZone.x + 15, z: hutanZone.z - 160 };

    const color = (r, g, b) => new BABYLON.Color3(r, g, b);
    const material = (name, rgb, roughness = 1) => {
      const m = new BABYLON.StandardMaterial(name, scene);
      m.diffuseColor = color(rgb[0], rgb[1], rgb[2]);
      m.specularColor = color(0.08, 0.08, 0.08);
      m.roughness = roughness;
      return m;
    };

    const bark = material("forest-bark", [0.30, 0.19, 0.11]);
    const barkLight = material("forest-bark-light", [0.43, 0.28, 0.16]);
    const leafDark = material("forest-leaf-dark", [0.075, 0.25, 0.105]);
    const leafMid = material("forest-leaf-mid", [0.12, 0.36, 0.15]);
    const leafLight = material("forest-leaf-light", [0.22, 0.43, 0.17]);
    const fernMat = material("forest-fern", [0.18, 0.39, 0.13]);
    const bushMat = material("forest-bush", [0.12, 0.31, 0.12]);
    const stoneMat = material("forest-stone", [0.34, 0.37, 0.32]);
    const riverStoneMats = [
      material("forest-river-stone-dark", [0.25, 0.29, 0.28]),
      material("forest-river-stone-grey", [0.42, 0.45, 0.43]),
      material("forest-river-stone-light", [0.53, 0.54, 0.49])
    ];
    const pathMat = material("forest-earth-path", [0.48, 0.36, 0.23]);
    const pathEdgeMat = material("forest-path-edge", [0.30, 0.27, 0.19]);
    const woodMat = material("forest-fallen-wood", [0.34, 0.22, 0.12]);
    const flowerMats = [
      material("forest-flower-yellow", [0.95, 0.72, 0.18]),
      material("forest-flower-white", [0.88, 0.86, 0.70]),
      material("forest-flower-pink", [0.78, 0.34, 0.43])
    ];

    const at = (x, z) => ({ x: center.x + x, z: center.z + z });
    const groundPatch = (name, x, z, width, depth, mat, y = 0.055) => {
      const p = BABYLON.MeshBuilder.CreateGround(name, { width, height: depth }, scene);
      p.position.set(center.x + x, y, center.z + z);
      p.material = mat;
      p.isPickable = false;
      return p;
    };

    // Laluan tanah menghubungkan jalan utama dengan portal tanpa menutup ruang portal.
    groundPatch("forest-portal-clearing", -55, -105, 18, 18, pathMat, 0.061);
    const pathPoints = [
      [-15, 160], [-15, 115], [-22, 90], [-12, 65], [-30, 38],
      [-24, 12], [-42, -12], [-34, -38], [-50, -62], [-45, -85], [-55, -105]
    ]
      .map(([x, z]) => at(x, z));
    const left = [], right = [];
    for (let i = 0; i < pathPoints.length; i++) {
      const p = pathPoints[i];
      const a = pathPoints[Math.max(0, i - 1)];
      const b = pathPoints[Math.min(pathPoints.length - 1, i + 1)];
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.max(0.001, Math.hypot(dx, dz));
      const nx = -dz / len, nz = dx / len;
      left.push(new BABYLON.Vector3(p.x + nx * 2.3, 0.075, p.z + nz * 2.3));
      right.push(new BABYLON.Vector3(p.x - nx * 2.3, 0.075, p.z - nz * 2.3));
    }
    const trail = BABYLON.MeshBuilder.CreateRibbon("forest-winding-dirt-trail", {
      pathArray: [left, right],
      sideOrientation: BABYLON.Mesh.DOUBLESIDE
    }, scene);
    trail.material = pathMat;
    trail.isPickable = false;

    // Geometri pokok dikongsi melalui Babylon instances: 2,000 pokok tanpa bina geometri baharu bagi setiap batang.
    const treeTemplates = [];
    function makeTreeTemplate(name, geometry, mat) {
      const mesh = geometry();
      mesh.name = name;
      mesh.material = mat;
      mesh.isPickable = false;
      mesh.position.y = -10000;
      // Mesh sumber tidak dipaparkan; setiap instance ditetapkan visible secara jelas.
      mesh.isVisible = false;
      treeTemplates.push(mesh);
      return mesh;
    }
    const trunkTemplates = [
      makeTreeTemplate("forest-trunk-template-dark", () => BABYLON.MeshBuilder.CreateCylinder("forest-trunk-geo-dark", {
        height: 1, diameterTop: 0.30, diameterBottom: 0.62, tessellation: 7
      }, scene), bark),
      makeTreeTemplate("forest-trunk-template-light", () => BABYLON.MeshBuilder.CreateCylinder("forest-trunk-geo-light", {
        height: 1, diameterTop: 0.30, diameterBottom: 0.62, tessellation: 7
      }, scene), barkLight)
    ];
    const crownTemplates = [
      makeTreeTemplate("forest-crown-template-dark", () => BABYLON.MeshBuilder.CreateSphere("forest-crown-geo-dark", { diameter: 2.25, segments: 6 }, scene), leafDark),
      makeTreeTemplate("forest-crown-template-mid", () => BABYLON.MeshBuilder.CreateSphere("forest-crown-geo-mid", { diameter: 1.62, segments: 6 }, scene), leafMid),
      makeTreeTemplate("forest-crown-template-light", () => BABYLON.MeshBuilder.CreateSphere("forest-crown-geo-light", { diameter: 1.755, segments: 6 }, scene), leafLight),
      makeTreeTemplate("forest-crown-template-upper", () => BABYLON.MeshBuilder.CreateSphere("forest-crown-geo-upper", { diameter: 1.62, segments: 6 }, scene), leafMid)
    ];
    function broadleaf(name, x, z, scale = 1, variant = 0) {
      const p = at(x, z);
      const height = (4.8 + (variant % 3) * 0.65) * scale;
      const trunk = trunkTemplates[variant % 2].createInstance(name + "-trunk");
      trunk.isVisible = true;
      trunk.isPickable = false;
      trunk.position.set(p.x, height / 2, p.z);
      trunk.scaling.set(scale, height, scale);
      buildingColliders.push({ x: p.x, z: p.z, halfWidth: 0.48 * scale, halfDepth: 0.48 * scale });

      const crownY = height * 0.79;
      const offsets = [
        [0, 0, 0, 1], [-0.85, -0.18, 0.12, 0.72],
        [0.78, -0.12, -0.18, 0.78], [0.12, 0.48, 0.28, 0.72]
      ];
      offsets.forEach((c, i) => {
        const crown = crownTemplates[i].createInstance(name + "-crown-" + i);
        crown.isVisible = true;
        crown.isPickable = false;
        crown.position.set(p.x + c[0] * scale, crownY + c[1] * scale, p.z + c[2] * scale);
        crown.scaling.set(scale, scale * 0.72, scale);
      });
    }

    function palm(name, x, z, scale = 1) {
      const p = at(x, z);
      const height = 5.6 * scale;
      const trunk = BABYLON.MeshBuilder.CreateCylinder(name + "-trunk", {
        height, diameterTop: 0.22 * scale, diameterBottom: 0.42 * scale, tessellation: 7
      }, scene);
      trunk.position.set(p.x, height / 2, p.z);
      trunk.rotation.z = -0.06;
      trunk.material = barkLight;
      trunk.isPickable = false;
      buildingColliders.push({ x: p.x, z: p.z, halfWidth: 0.38 * scale, halfDepth: 0.38 * scale });

      for (let i = 0; i < 7; i++) {
        const angle = i * Math.PI * 2 / 7;
        const frond = BABYLON.MeshBuilder.CreateSphere(name + "-frond-" + i, {
          diameter: 3.25 * scale, segments: 5
        }, scene);
        frond.scaling.set(1.25, 0.10, 0.30);
        frond.position.set(
          p.x + Math.cos(angle) * 1.15 * scale,
          height - 0.12 * scale,
          p.z + Math.sin(angle) * 1.15 * scale
        );
        frond.rotation.y = -angle;
        frond.material = i % 2 ? leafMid : leafDark;
        frond.isPickable = false;
      }
    }

    function bush(name, x, z, scale = 1) {
      const p = at(x, z);
      for (let i = 0; i < 3; i++) {
        const clump = BABYLON.MeshBuilder.CreateSphere(name + "-" + i, {
          diameter: 1.35 * scale, segments: 5
        }, scene);
        clump.position.set(p.x + (i - 1) * 0.48 * scale, 0.28 * scale, p.z + (i % 2) * 0.22 * scale);
        clump.scaling.set(1.25, 0.34, 1.05);
        clump.material = i === 1 ? leafMid : bushMat;
        clump.isPickable = false;
      }
    }

    function fern(name, x, z, scale = 1) {
      const p = at(x, z);
      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3;
        const leaf = BABYLON.MeshBuilder.CreateSphere(name + "-leaf-" + i, {
          diameter: 1.5 * scale, segments: 5
        }, scene);
        leaf.scaling.set(1.05, 0.10, 0.25);
        leaf.position.set(p.x + Math.cos(angle) * 0.52 * scale, 0.30 * scale, p.z + Math.sin(angle) * 0.52 * scale);
        leaf.rotation.y = -angle;
        leaf.material = fernMat;
        leaf.isPickable = false;
      }
    }

    function rock(name, x, z, scale = 1) {
      const p = at(x, z);
      const stone = BABYLON.MeshBuilder.CreateSphere(name, { diameter: 1.35 * scale, segments: 5 }, scene);
      stone.position.set(p.x, 0.38 * scale, p.z);
      stone.scaling.set(1.25, 0.62, 0.9);
      stone.rotation.y = (x + z) * 0.17;
      stone.material = stoneMat;
      stone.isPickable = false;
    }

    // Longgokan batu sungai besar di pinggir kawasan portal; ruang tengah dan laluan masuk dikekalkan lapang.
    function riverBoulderPile(name, x, z, count, spread, size, variant) {
      const p = at(x, z);
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + variant * 0.37;
        const ring = i % 2 === 0 ? spread * 0.58 : spread;
        const scale = size * (0.78 + forestNoise(x + i * 13, z - i * 17) * 0.48);
        const boulder = BABYLON.MeshBuilder.CreateSphere(name + "-" + i, {
          diameter: 2.15 * scale, segments: 7
        }, scene);
        boulder.position.set(
          p.x + Math.cos(angle) * ring,
          0.48 * scale,
          p.z + Math.sin(angle) * ring
        );
        boulder.scaling.set(
          1.18 + (i % 3) * 0.12,
          0.76 + (i % 2) * 0.10,
          0.94 + (i % 4) * 0.035
        );
        boulder.rotation.set(
          0.08 * Math.sin(angle * 2),
          angle * 0.7,
          0.06 * Math.cos(angle * 3)
        );
        boulder.material = riverStoneMats[(i + variant) % riverStoneMats.length];
        boulder.isPickable = false;
      }
    }

    function fallenLog(name, x, z, length = 3.2, angle = 0) {
      const p = at(x, z);
      const log = BABYLON.MeshBuilder.CreateCylinder(name, {
        height: length, diameter: 0.48, tessellation: 7
      }, scene);
      log.position.set(p.x, 0.34, p.z);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = angle;
      log.material = woodMat;
      log.isPickable = false;
      buildingColliders.push({
        x: p.x, z: p.z,
        halfWidth: Math.abs(Math.cos(angle) * length / 2) + 0.35,
        halfDepth: Math.abs(Math.sin(angle) * length / 2) + 0.35
      });
    }

    function flowers(name, x, z, count = 5, matIndex = 0) {
      const p = at(x, z);
      for (let i = 0; i < count; i++) {
        const ox = ((i * 7) % 5 - 2) * 0.34;
        const oz = ((i * 3) % 5 - 2) * 0.28;
        const stem = BABYLON.MeshBuilder.CreateCylinder(name + "-stem-" + i, {
          height: 0.42, diameter: 0.045, tessellation: 4
        }, scene);
        stem.position.set(p.x + ox, 0.21, p.z + oz);
        stem.material = fernMat;
        const bloom = BABYLON.MeshBuilder.CreateSphere(name + "-bloom-" + i, {
          diameter: 0.22, segments: 5
        }, scene);
        bloom.position.set(p.x + ox, 0.43, p.z + oz);
        bloom.material = flowerMats[matIndex % flowerMats.length];
        stem.isPickable = bloom.isPickable = false;
      }
    }

    // Taburan pokok matang: tepat 2,000 batang, termasuk pokok statik di atas.
    function forestNoise(x, z) {
      const n = Math.sin(x * 127.1 + z * 311.7 + 41.7) * 43758.5453;
      return n - Math.floor(n);
    }
    function distanceToSegment(px, pz, ax, az, bx, bz) {
      const dx = bx - ax, dz = bz - az;
      const len2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
      return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
    }
    function nearForestTrail(x, z, clearance) {
      for (let i = 0; i < pathPoints.length - 1; i++) {
        const a = pathPoints[i], b = pathPoints[i + 1];
        if (distanceToSegment(center.x + x, center.z + z, a.x, a.z, b.x, b.z) < clearance) return true;
      }
      return false;
    }

    let treeCount = 0;
    [
      [-59, -96, 1.05], [-38, -112, 1.02], [-12, -108, 1.12], [18, -110, 0.98], [55, -104, 1.08],
      [-61, -72, 0.96], [-20, -78, 1.08], [12, -82, 0.94], [54, -72, 1.06],
      [-57, -42, 1.08], [-15, -50, 0.98], [18, -48, 1.12], [57, -38, 1.02],
      [-60, -5, 0.96], [-17, 2, 1.04], [15, 8, 0.96], [55, 4, 1.08],
      [-56, 34, 1.08], [-12, 42, 1.02], [22, 38, 1.10], [57, 48, 0.98],
      [-57, 76, 1.02], [-28, 100, 1.08], [18, 91, 0.96], [54, 91, 1.10],
      [-48, 113, 0.98], [42, 115, 1.04]
    ].forEach((v, i) => {
      if (!nearForestTrail(v[0], v[1], 9.5) && Math.hypot(v[0] + 55, v[1] + 105) > 17) {
        broadleaf("forest-tree-" + i, v[0], v[1], v[2], i);
        treeCount++;
      }
    });

    // Calon tersebar di seluruh kawasan dahulu, kemudian disusun secara rawak tetap
    // supaya 2,000 pokok memenuhi seluruh hutan, bukan tertumpu di satu hujung.
    const treeCandidates = [];
    for (let z = -112; z <= 112; z += 2.4) {
      for (let x = -62; x <= 62; x += 2.4) {
        const tx = x + (forestNoise(x, z) - 0.5) * 1.4;
        const tz = z + (forestNoise(x + 19, z - 13) - 0.5) * 1.4;
        if (Math.hypot(tx + 55, tz + 105) < 17 || nearForestTrail(tx, tz, 9.5)) continue;
        treeCandidates.push({ x: tx, z: tz, order: forestNoise(x + 83, z - 47) });
      }
    }
    treeCandidates.sort((a, b) => a.order - b.order);
    for (const candidate of treeCandidates) {
      if (treeCount >= 2000) break;
      const scale = 0.72 + forestNoise(candidate.x - 31, candidate.z + 57) * 0.58;
      broadleaf("forest-dense-tree-" + treeCount, candidate.x, candidate.z, scale, treeCount + 3);
      treeCount++;
    }
    if (treeCount !== 2000) throw new Error("Hutan gagal membina 2,000 pokok: " + treeCount);

    // Dua pokok kanopi gergasi sebagai mercu tanda hutan matang berusia sekitar 100 tahun.
    // Kedudukan dipilih jauh daripada laluan tanah dan ruang portal.
    function ancientCanopyTree(name, x, z, height, crownSpread, variant) {
      const p = at(x, z);
      const trunkHeight = height * 0.72;
      const trunk = BABYLON.MeshBuilder.CreateCylinder(name + "-massive-trunk", {
        height: trunkHeight, diameterTop: 1.05, diameterBottom: 2.25, tessellation: 12
      }, scene);
      trunk.position.set(p.x, trunkHeight / 2, p.z);
      trunk.material = barkLight;
      trunk.isPickable = false;

      // Akar banir besar yang melebar di pangkal batang.
      for (let i = 0; i < 7; i++) {
        const angle = i * Math.PI * 2 / 7 + variant * 0.31;
        const root = BABYLON.MeshBuilder.CreateCylinder(name + "-buttress-root-" + i, {
          height: 4.2, diameterTop: 0.20, diameterBottom: 0.82, tessellation: 7
        }, scene);
        root.position.set(p.x + Math.cos(angle) * 1.65, 0.62, p.z + Math.sin(angle) * 1.65);
        root.scaling.set(1.0, 0.72, 1.65);
        root.rotation.z = Math.cos(angle) * 0.72;
        root.rotation.x = Math.sin(angle) * 0.72;
        root.rotation.y = -angle;
        root.material = bark;
        root.isPickable = false;
      }

      // Cabang utama menyebarkan kanopi jauh melepasi batang.
      for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * 2 / 5 + variant * 0.2;
        const branch = BABYLON.MeshBuilder.CreateCylinder(name + "-branch-" + i, {
          height: crownSpread * 0.48, diameterTop: 0.24, diameterBottom: 0.62, tessellation: 7
        }, scene);
        branch.position.set(p.x + Math.cos(angle) * crownSpread * 0.19, trunkHeight * 0.91,
          p.z + Math.sin(angle) * crownSpread * 0.19);
        branch.rotation.z = Math.cos(angle) * 1.05;
        branch.rotation.x = -Math.sin(angle) * 1.05;
        branch.rotation.y = angle;
        branch.material = bark;
        branch.isPickable = false;
      }

      const crownY = trunkHeight + height * 0.13;
      const crownParts = [
        [0, 0, 0, 1.00], [-0.30, 0.10, 0.12, 0.78],
        [0.31, 0.05, -0.18, 0.82], [0.05, 0.18, 0.32, 0.76],
        [-0.12, -0.12, -0.32, 0.74], [0.18, -0.08, 0.02, 0.72]
      ];
      crownParts.forEach((part, i) => {
        const crown = BABYLON.MeshBuilder.CreateSphere(name + "-giant-crown-" + i, {
          diameter: crownSpread * part[3], segments: 9
        }, scene);
        crown.position.set(p.x + part[0] * crownSpread * 0.52,
          crownY + part[1] * crownSpread * 0.20, p.z + part[2] * crownSpread * 0.52);
        crown.scaling.set(1.0, 0.54, 0.92);
        crown.material = i % 3 === 0 ? leafDark : i % 3 === 1 ? leafMid : leafLight;
        crown.isPickable = false;
      });

      // Hanya batang utama menjadi collider; laluan portal diberi keutamaan.
      buildingColliders.push({ x: p.x, z: p.z, halfWidth: 1.25, halfDepth: 1.25 });
    }
    ancientCanopyTree("forest-ancient-canopy-west", -51, 22, 15.5, 13.5, 1);
    ancientCanopyTree("forest-ancient-canopy-east", 48, 62, 17.0, 15.5, 2);

    // Tiada pokok kelapa: fokus pada pokok hutan tropika berkanopi lebar.

    [
      [-43, -88, 0.9], [-26, -58, 0.85], [35, -88, 0.9], [42, -48, 0.8],
      [-48, -22, 0.95], [36, -5, 0.82], [45, 32, 0.82], [-40, 83, 0.78]
    ].forEach((v, i) => bush("forest-bush-" + i, v[0], v[1], v[2]));
    let undergrowthCount = 0;
    for (let z = -108; z <= 108; z += 10) {
      for (let x = -58; x <= 58; x += 10) {
        const jx = (forestNoise(x + 7, z + 11) - 0.5) * 5;
        const jz = (forestNoise(x - 17, z + 23) - 0.5) * 5;
        if (forestNoise(x + 101, z - 37) < 0.62) continue;
        if (Math.hypot(x + jx + 55, z + jz + 105) < 17) continue;
        if (nearForestTrail(x + jx, z + jz, 9.5)) continue;
        bush("forest-understory-bush-" + undergrowthCount, x + jx, z + jz, 0.72 + forestNoise(x, z) * 0.5);
        undergrowthCount++;
      }
    }

    [
      [-44, -100], [-35, -30], [3, -96], [46, -58], [42, 18], [-45, 55], [28, 100]
    ].forEach((p, i) => fern("forest-fern-" + i, p[0], p[1], 0.8 + (i % 2) * 0.18));
    let fernCount = 0;
    for (let z = -104; z <= 104; z += 17) {
      for (let x = -56; x <= 56; x += 17) {
        if (forestNoise(x + 211, z + 91) < 0.5) continue;
        if (Math.hypot(x + 55, z + 105) < 17 || nearForestTrail(x, z, 8.5)) continue;
        fern("forest-floor-fern-" + fernCount, x, z, 0.72 + forestNoise(x - 9, z + 5) * 0.42);
        fernCount++;
      }
    }

    [[-18, -14], [-15, 14], [17, 13], [19, -2], [2, 18], [-5, -19]].forEach((p, i) =>
      rock("forest-rock-" + i, p[0], p[1], 0.75 + (i % 3) * 0.18)
    );

    // Batu-batu besar membingkai portal dari sisi kiri, kanan dan belakang.
    // Tiada collider diletakkan pada batu supaya ruang interaksi portal kekal bebas.
    // at() menggunakan pusat geometri Hutan (-210, -160), bukan pusat zon (-225, 0).
    // Lot W34-71 berpusat pada dunia (-265, 255), jadi koordinat relatif yang betul ialah (-55, 415).
    // Ketiga-tiga longgokan kini berada di dalam lot W34-71, bukan di luar tapak 550m.
    riverBoulderPile("portal-river-boulders-west", -58, 415, 5, 1.9, 1.20, 1);
    riverBoulderPile("portal-river-boulders-east", -52, 415, 5, 1.8, 1.15, 2);
    riverBoulderPile("portal-river-boulders-back", -55, 410, 4, 1.65, 1.08, 3);

    fallenLog("forest-fallen-log-1", 35, -30, 3.4, 0.25);
    fallenLog("forest-fallen-log-2", -42, 56, 2.6, -0.45);

    flowers("forest-flowers-yellow", 12, 22, 6, 0);
    flowers("forest-flowers-white", 44, 38, 5, 1);
    flowers("forest-flowers-pink", -45, 92, 5, 2);

    // Papan kecil di pintu masuk; portal Jeti Sungai kekal diuruskan oleh main.js.
    const signPost = BABYLON.MeshBuilder.CreateCylinder("forest-trail-sign-post", {
      height: 1.8, diameter: 0.13, tessellation: 6
    }, scene);
    const signAt = at(-12, 151);
    signPost.position.set(signAt.x, 0.9, signAt.z);
    signPost.material = bark;
    const signBoard = BABYLON.MeshBuilder.CreateBox("forest-trail-sign-board", {
      width: 3.4, height: 0.72, depth: 0.13
    }, scene);
    signBoard.position.set(signAt.x, 1.72, signAt.z);
    signBoard.material = pathEdgeMat;
    const signFace = BABYLON.MeshBuilder.CreatePlane("forest-trail-sign-face", {
      width: 3.15, height: 0.52
    }, scene);
    signFace.position.set(signAt.x, 1.72, signAt.z - 0.08);
    const signTexture = new BABYLON.DynamicTexture("forest-trail-sign-texture", {
      width: 512, height: 128
    }, scene);
    signTexture.drawText("LALUAN HUTAN", null, 82, "bold 48px Arial", "#f4e8c8", "transparent", true);
    const signMat = new BABYLON.StandardMaterial("forest-trail-sign-face-mat", scene);
    signMat.diffuseTexture = signTexture;
    signMat.emissiveColor = color(0.35, 0.32, 0.24);
    signMat.backFaceCulling = false;
    signFace.material = signMat;
    signPost.isPickable = signBoard.isPickable = signFace.isPickable = false;

    return { trees: treeCount, targetLargeTrees: 2000, undergrowth: undergrowthCount, ferns: fernCount, clearTrailWidth: 19, portalManagedExternally: true, treeRendering: "shared instances" };
  };
})();
