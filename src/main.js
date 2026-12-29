(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const status = document.getElementById("status");
  window.addEventListener("error", event => {
    if (status) status.textContent = "Ralat game: " + (event.message || "fungsi 3D gagal");
  });
  window.addEventListener("unhandledrejection", () => {
    if (status) status.textContent = "Ralat semasa menjalankan dunia 3D.";
  });
  if (!window.BABYLON) {
    status.textContent = "Enjin 3D belum tersedia. Sambungkan internet sekali untuk memuat turunnya.";
    return;
  }

  let engine;
  try {
    engine = new BABYLON.Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
  } catch (error) {
    status.textContent = "Telefon tidak dapat memulakan grafik 3D. Cuba buka game melalui Chrome.";
    console.error("Babylon engine error:", error);
    return;
  }
  let statusNoticeUntil = 0;
  function showTemporaryStatus(message, duration = 5000) {
    status.textContent = message;
    statusNoticeUntil = Date.now() + duration;
  }

  const scene = new BABYLON.Scene(engine);
  scene.clearColor = new BABYLON.Color4(0.55, 0.76, 0.91, 1);

  const camera = new BABYLON.ArcRotateCamera(
    "camera", -Math.PI / 4, 1.02, 42,
    new BABYLON.Vector3(0, 1, 0), scene
  );
  // Julat zum luas supaya keseluruhan peta 550m boleh dilihat dengan cubitan.
  camera.lowerRadiusLimit = 18;
  camera.upperRadiusLimit = 700;
  camera.radius = 58;
  camera.lowerBetaLimit = 1.02;
  camera.upperBetaLimit = 1.02;
  camera.inputs.clear();
  const cameraPanOffset = new BABYLON.Vector3(0, 0, 0);

  const light = new BABYLON.HemisphericLight("sun", new BABYLON.Vector3(0, 1, 0), scene);
  light.intensity = 0.9;

  const ground = BABYLON.MeshBuilder.CreateGround("world-ground", { width: 550, height: 550 }, scene);
  ground.isVisible = true; // Tapak rumput utama 550m x 550m (30.25 hektar).
  const grass = new BABYLON.StandardMaterial("grass", scene);
  grass.diffuseColor = new BABYLON.Color3(0.28, 0.52, 0.25);
  ground.material = grass;
  const zones = {
    kota: { name: "KOTA", x: 0, z: 0, group: "utama" },
    kampung: { name: "KAMPUNG", x: 0, z: -225, group: "utama" },
    ladang: { name: "LADANG", x: 0, z: 225, group: "utama" },
    bazar: { name: "BAZAR MAKAN-MAKAN", x: 225, z: 0, group: "utama" },
    hutan: { name: "HUTAN", x: -225, z: 0, group: "utama" },
    airterjun: { name: "AIR TERJUN & REKREASI", x: 650, z: 0, group: "portal-airterjun" },
    pasarbesar: { name: "PASAR BESAR", x: 740, z: 0, group: "portal-pasarbesar" },
    pelabuhanikan: { name: "PELABUHAN IKAN", x: 830, z: 0, group: "portal-pelabuhanikan" },
    jetisungai: { name: "JETI SUNGAI", x: 920, z: 0, group: "portal-jetisungai" }
  };
  const zoneColors = [
    new BABYLON.Color3(0.34, 0.56, 0.29),
    new BABYLON.Color3(0.38, 0.59, 0.34),
    new BABYLON.Color3(0.48, 0.57, 0.29),
    new BABYLON.Color3(0.43, 0.56, 0.30),
    new BABYLON.Color3(0.22, 0.43, 0.22),
    new BABYLON.Color3(0.28, 0.55, 0.34),
    new BABYLON.Color3(0.56, 0.52, 0.34),
    new BABYLON.Color3(0.34, 0.53, 0.38),
    new BABYLON.Color3(0.30, 0.48, 0.42)
  ];
  Object.values(zones).forEach((zone, i) => {
    const land = BABYLON.MeshBuilder.CreateGround("zone-" + zone.name, { width: 50, height: 50 }, scene);
    land.position.set(zone.x, 0.025 + i * 0.001, zone.z);
    const mat = new BABYLON.StandardMaterial("zone-mat-" + i, scene);
    mat.diffuseColor = zoneColors[i] || zoneColors[0];
    land.material = mat;
  });
  // Rangka jalan terperinci dibina oleh modul berasingan sebelum NPC/kenderaan.
  if (!window.DTM_BUILD_ROADS) throw new Error("Modul jalan belum dimuatkan.");
  window.DTM_BUILD_ROADS({ BABYLON, scene, zones });
  const mainConnectorPaths = {
    kampung: [[0,-22],[-12,-55],[-22,-90],[-18,-130],[-8,-165],[0,-200],[0,-225]],
    ladang: [[0,22],[12,55],[22,90],[18,130],[8,165],[0,200],[0,225]],
    bazar: [[22,0],[55,-12],[90,-22],[130,-18],[165,-8],[200,0],[225,0]],
    hutan: [[-22,0],[-55,12],[-90,22],[-130,18],[-165,8],[-200,0],[-225,0]],
    elite: [[21,-5],[25,-10],[30,-14],[34,-20],[37,-27],[40,-34],[43,-40],[46,-45]]
  };

  // Avatar manusia bergaya 3D: torso, kepala berwajah, tangan, kaki dan kasut.
  const player = BABYLON.MeshBuilder.CreateBox("player", {
    width: 0.56, height: 0.78, depth: 0.34
  }, scene);
  player.position.y = 0.9;
  const makeAvatarMat = (name, color) => {
    const mat = new BABYLON.StandardMaterial(name, scene);
    mat.diffuseColor = color;
    return mat;
  };
  const shirtMat = makeAvatarMat("avatar-shirt", new BABYLON.Color3(0.78, 0.12, 0.09));
  const skinMat = makeAvatarMat("avatar-skin", new BABYLON.Color3(0.72, 0.48, 0.32));
  const pantsMat = makeAvatarMat("avatar-pants", new BABYLON.Color3(0.10, 0.16, 0.24));
  const shoeMat = makeAvatarMat("avatar-shoes", new BABYLON.Color3(0.08, 0.07, 0.06));
  const hairMat = makeAvatarMat("avatar-hair", new BABYLON.Color3(0.10, 0.065, 0.04));
  const eyeMat = makeAvatarMat("avatar-eyes", new BABYLON.Color3(0.035, 0.025, 0.02));
  const whiteMat = makeAvatarMat("avatar-eye-white", new BABYLON.Color3(0.94, 0.91, 0.82));
  player.material = shirtMat;
  player.metadata = { isPlayerAvatar: true };

  const head = BABYLON.MeshBuilder.CreateSphere("head", { diameter: 0.46, segments: 16 }, scene);
  head.parent = player;
  head.position.y = 0.78;
  head.material = skinMat;
  head.metadata = { isPlayerAvatar: true };

  const hair = BABYLON.MeshBuilder.CreateSphere("avatar-hair", { diameter: 0.48, segments: 12 }, scene);
  hair.parent = player;
  hair.position.set(0, 0.94, -0.015);
  hair.scaling.set(1, 0.48, 1);
  hair.material = hairMat;
  hair.metadata = { isPlayerAvatar: true };

  const neck = BABYLON.MeshBuilder.CreateCylinder("avatar-neck", {
    height: 0.16, diameter: 0.18, tessellation: 10
  }, scene);
  neck.parent = player;
  neck.position.y = 0.43;
  neck.material = skinMat;
  neck.metadata = { isPlayerAvatar: true };

  for (const side of [-1, 1]) {
    const eye = BABYLON.MeshBuilder.CreateSphere("avatar-eye-white-" + side, { diameter: 0.075, segments: 8 }, scene);
    eye.parent = player;
    eye.position.set(side * 0.095, 0.81, 0.205);
    eye.material = whiteMat;
    eye.metadata = { isPlayerAvatar: true };

    const pupil = BABYLON.MeshBuilder.CreateSphere("avatar-pupil-" + side, { diameter: 0.038, segments: 8 }, scene);
    pupil.parent = player;
    pupil.position.set(side * 0.095, 0.805, 0.239);
    pupil.material = eyeMat;
    pupil.metadata = { isPlayerAvatar: true };

    const ear = BABYLON.MeshBuilder.CreateSphere("avatar-ear-" + side, { diameter: 0.13, segments: 8 }, scene);
    ear.parent = player;
    ear.position.set(side * 0.235, 0.77, 0);
    ear.scaling.set(0.55, 0.85, 0.65);
    ear.material = skinMat;
    ear.metadata = { isPlayerAvatar: true };
  }

  const avatarLimbs = { arms: [], legs: [] };
  function makeAvatarLimb(name, side, pivotY, material, length, radius, collection, xOffset) {
    const pivot = new BABYLON.TransformNode(name + "-pivot", scene);
    pivot.parent = player;
    pivot.position.set(side * xOffset, pivotY, 0);
    const limb = BABYLON.MeshBuilder.CreateCapsule(name, { height: length, radius, tessellation: 8 }, scene);
    limb.parent = pivot;
    limb.position.y = -length * 0.43;
    limb.material = material;
    limb.metadata = { isPlayerAvatar: true };
    const joint = BABYLON.MeshBuilder.CreateSphere(name + "-joint", { diameter: radius * 2.05, segments: 8 }, scene);
    joint.parent = pivot;
    joint.position.y = -0.015;
    joint.material = material;
    joint.metadata = { isPlayerAvatar: true };
    collection.push(pivot);
    return pivot;
  }
  for (const side of [-1, 1]) {
    makeAvatarLimb("avatar-arm-" + side, side, 0.25, skinMat, 0.66, 0.105, avatarLimbs.arms, 0.36);
    const legPivot = makeAvatarLimb("avatar-leg-" + side, side, -0.30, pantsMat, 0.62, 0.13, avatarLimbs.legs, 0.17);
    const shoe = BABYLON.MeshBuilder.CreateBox("avatar-shoe-" + side, { width: 0.25, height: 0.13, depth: 0.39 }, scene);
    shoe.parent = legPivot;
    shoe.position.set(0, -0.54, 0.075);
    shoe.material = shoeMat;
    shoe.metadata = { isPlayerAvatar: true };
  }

  const buildingColliders = [];
  const buildingActions = [];
  // Lot grid 20m ialah rujukan lokasi sahaja. Footprint bangunan ikut dimensi yang diberi,
  // jadi satu bangunan boleh merentasi beberapa petak tanpa mengikut bentuk petak grid.
  function makeBuilding(name, x, z, color, label, width = 5, height = 4.5, depth = 5, actionType = "public", exitSide = "south") {
    width = Math.max(1, Number(width) || 5);
    height = Math.max(1, Number(height) || 4.5);
    depth = Math.max(1, Number(depth) || 5);
    const building = BABYLON.MeshBuilder.CreateBox(name, { width, height, depth }, scene);
    building.position.set(x, height / 2, z);
    buildingColliders.push({ x, z, halfWidth: width / 2 + 0.55, halfDepth: depth / 2 + 0.55 });
    const exitOffset = 3.8 + (exitSide === "east" || exitSide === "west" ? width / 2 : depth / 2);
    const action = {
      name: label, x, z, width, height, depth,
      exitX: exitSide === "east" ? x + exitOffset : exitSide === "west" ? x - exitOffset : x,
      exitZ: exitSide === "north" ? z + exitOffset : exitSide === "south" ? z - exitOffset : z,
      radius: Math.max(width, depth) / 2 + 4.2, type: actionType, mesh: building, visuals: [building]
    };
    const material = new BABYLON.StandardMaterial(name + "Mat", scene);
    material.diffuseColor = color;
    building.material = material;
    const signWidth = Math.max(4.2, Math.min(7.5, label.length * 0.34));
    const signHeight = 0.7;
    const signY = height * 0.78;
    const signZ = z - depth / 2 - 0.06;
    const sign = BABYLON.MeshBuilder.CreateBox(name + "Sign", { width: signWidth, height: signHeight, depth: 0.12 }, scene);
    sign.position.set(x, signY, signZ);
    const signMat = new BABYLON.StandardMaterial(name + "SignMat", scene);
    signMat.diffuseColor = new BABYLON.Color3(0.98, 0.82, 0.22);
    sign.material = signMat;
    const plane = BABYLON.MeshBuilder.CreatePlane(name + "Text", { width: signWidth - 0.35, height: 0.5 }, scene);
    plane.position.set(x, signY, signZ - 0.08);
    const texture = new BABYLON.DynamicTexture(name + "Texture", { width: 768, height: 128 }, scene);
    texture.drawText(label, null, 88, "bold 64px Arial", "#202020", "transparent", true);
    const textMat = new BABYLON.StandardMaterial(name + "TextMat", scene);
    textMat.diffuseTexture = texture;
    textMat.emissiveColor = new BABYLON.Color3(1, 1, 1);
    plane.material = textMat;
    action.visuals.push(sign, plane);
    buildingActions.push(action);
  }

  // Kota: bangunan rendah, lebar dan lot rumah kedai berderet.
  // Dewan dan pejabat dianjak sedikit ke tengah supaya lorong tepi ke portal utara tidak tersekat.
  // Pintu keluar menghadap jalan tengah, bukan ke luar sempadan kawasan Kota.
  makeBuilding("city-hall", -15.5, -20, new BABYLON.Color3(0.38, 0.40, 0.48), "DEWAN KOTA", 9, 5, 7, "public", "east");
  makeBuilding("city-office", 15.5, -20, new BABYLON.Color3(0.42, 0.45, 0.52), "PEJABAT", 9, 5, 7, "public", "west");
  makeBuilding("city-shop-nw-1", -18, -11, new BABYLON.Color3(0.65, 0.25, 0.16), "KEDAI 1", 6, 4.2, 5);
  makeBuilding("city-shop-nw-2", -9, -11, new BABYLON.Color3(0.68, 0.48, 0.20), "KEDAI 2", 6, 4.2, 5);
  makeBuilding("city-shop-ne-1", 9, -11, new BABYLON.Color3(0.25, 0.42, 0.62), "KEDAI 3", 6, 4.2, 5);
  makeBuilding("city-shop-ne-2", 18, -11, new BABYLON.Color3(0.58, 0.32, 0.20), "KEDAI 4", 6, 4.2, 5);
  makeBuilding("city-shop-sw-1", -18, 11, new BABYLON.Color3(0.55, 0.30, 0.22), "KEDAI 5", 6, 4.2, 5);
  makeBuilding("city-shop-sw-2", -9, 11, new BABYLON.Color3(0.68, 0.52, 0.24), "KEDAI 6", 6, 4.2, 5);
  makeBuilding("city-shop-se-1", 9, 11, new BABYLON.Color3(0.26, 0.46, 0.57), "KEDAI 7", 6, 4.2, 5);
  makeBuilding("city-shop-se-2", 18, 11, new BABYLON.Color3(0.63, 0.35, 0.18), "KEDAI 8", 6, 4.2, 5);

  // Setiap kawasan diberi mercu tanda dan warna suasana tersendiri.
  makeBuilding("market-hall", zones.bazar.x, -7, new BABYLON.Color3(0.25, 0.42, 0.72), "BAZAR MAKAN", 8, 4, 6);
  makeBuilding("market-stall", zones.bazar.x + 18, -8, new BABYLON.Color3(0.72, 0.42, 0.18), "GERAI", 5, 3, 5, "food");
  // Food bazaar: deretan gerai kecil tepi jalan.
  const bazaarStalls = [
    { x: zones.bazar.x - 7, z: 13, label: "BURGER" },
    { x: zones.bazar.x, z: 13, label: "SATAY" },
    { x: zones.bazar.x + 7, z: 13, label: "NASI LEMAK" },
    { x: zones.bazar.x + 14, z: 13, label: "MINUMAN" }
  ];
  bazaarStalls.forEach((stall, i) => {
    makeBuilding("bazaar-stall-" + i, stall.x, stall.z,
      [new BABYLON.Color3(0.65,0.22,0.16), new BABYLON.Color3(0.72,0.48,0.16),
       new BABYLON.Color3(0.30,0.48,0.28), new BABYLON.Color3(0.22,0.40,0.62)][i],
      stall.label, 4.2, 2.7, 3.6, "food");
  });
  makeBuilding("village-house", -5, zones.kampung.z, new BABYLON.Color3(0.62, 0.42, 0.22), "RUMAH", 5, 3, 5);
  makeBuilding("village-house-2", 8, zones.kampung.z - 7, new BABYLON.Color3(0.58, 0.36, 0.20), "KAMPUNG", 5, 3, 5);
  makeBuilding("farm-shed", 5, zones.ladang.z, new BABYLON.Color3(0.42, 0.55, 0.24), "LADANG", 7, 3, 6);
  // Props kawasan: fungsi kecil boleh diguna semula tanpa kod khas setiap objek.
  function makeTree(name, x, z, scale = 1) {
    const trunk = BABYLON.MeshBuilder.CreateCylinder(name + "-trunk", {
      height: 2.2 * scale, diameterTop: 0.28 * scale, diameterBottom: 0.42 * scale, tessellation: 7
    }, scene);
    trunk.position.set(x, 1.1 * scale, z);
    const trunkMat = new BABYLON.StandardMaterial(name + "-trunk-mat", scene);
    trunkMat.diffuseColor = new BABYLON.Color3(0.38, 0.23, 0.12);
    trunk.material = trunkMat;
    const crown = BABYLON.MeshBuilder.CreateSphere(name + "-crown", {
      diameter: 2.2 * scale, segments: 6
    }, scene);
    crown.position.set(x, 2.65 * scale, z);
    const crownMat = new BABYLON.StandardMaterial(name + "-crown-mat", scene);
    crownMat.diffuseColor = new BABYLON.Color3(0.16, 0.40, 0.19);
    crown.material = crownMat;
    buildingColliders.push({ x, z, halfWidth: 0.48 * scale, halfDepth: 0.48 * scale });
  }

  // Hutan dibina oleh modul berasingan supaya reka bentuknya boleh diubah tanpa mengusik portal.
  if (!window.DTM_BUILD_FOREST) throw new Error("Modul Hutan belum dimuatkan.");
  window.DTM_BUILD_FOREST({ BABYLON, scene, zones, buildingColliders });
  if (!window.DTM_BUILD_TEST_CAR) throw new Error("Modul kereta ujian belum dimuatkan.");
  const testCar = window.DTM_BUILD_TEST_CAR({ BABYLON, scene });

  function makeCropRow(name, x, z, count, spacing = 1.25) {
    const mat = new BABYLON.StandardMaterial(name + "-mat", scene);
    mat.diffuseColor = new BABYLON.Color3(0.32, 0.58, 0.20);
    for (let i = 0; i < count; i++) {
      const crop = BABYLON.MeshBuilder.CreateCylinder(name + "-" + i, {
        height: 0.72, diameterTop: 0.12, diameterBottom: 0.34, tessellation: 5
      }, scene);
      crop.position.set(x + i * spacing, 0.36, z);
      crop.material = mat;
    }
  }

  function makeBazaarCanopy(name, x, z, color) {
    const roof = BABYLON.MeshBuilder.CreateBox(name + "-roof", {
      width: 5.8, height: 0.2, depth: 5.2
    }, scene);
    roof.position.set(x, 3.75, z);
    const roofMat = new BABYLON.StandardMaterial(name + "-roof-mat", scene);
    roofMat.diffuseColor = color;
    roof.material = roofMat;
    [[-2.6,-2.3],[2.6,-2.3],[-2.6,2.3],[2.6,2.3]].forEach((offset, i) => {
      const post = BABYLON.MeshBuilder.CreateCylinder(name + "-post-" + i, {
        height: 3.5, diameter: 0.13, tessellation: 6
      }, scene);
      post.position.set(x + offset[0], 1.75, z + offset[1]);
      const postMat = new BABYLON.StandardMaterial(name + "-post-mat-" + i, scene);
      postMat.diffuseColor = new BABYLON.Color3(0.28, 0.20, 0.13);
      post.material = postMat;
    });
  }

  // PASAR: kanopi berwarna dan ruang gerai terbuka.
  bazaarStalls.forEach((stall, i) => makeBazaarCanopy(
    "bazaar-canopy-" + i, stall.x, stall.z,
    [new BABYLON.Color3(0.72,0.18,0.14), new BABYLON.Color3(0.88,0.62,0.18),
     new BABYLON.Color3(0.30,0.52,0.25), new BABYLON.Color3(0.20,0.43,0.72)][i]
  ));

  // KAMPUNG: pokok teduh di sekitar rumah, tidak menutup laluan utama.
  makeTree("kampung-tree-1", -16, zones.kampung.z - 11, 1.15);
  makeTree("kampung-tree-2", 16, zones.kampung.z + 5, 1.05);
  makeTree("kampung-tree-3", -15, zones.kampung.z + 13, 0.95);
  makeTree("kampung-tree-4", 18, zones.kampung.z - 12, 1.1);

  // LADANG: batas tanaman tersusun dalam barisan.
  [-13, -10, 12, 15].forEach((x, row) => {
    makeCropRow("farm-crop-row-" + row, x, zones.ladang.z - 13, 9, 1.15);
    makeCropRow("farm-crop-row-" + row + "-b", x, zones.ladang.z + 11, 9, 1.15);
  });
  const farmPath = BABYLON.MeshBuilder.CreateGround("farm-middle-path", {
    width: 5, height: 25
  }, scene);
  farmPath.position.set(0, 0.055, zones.ladang.z);
  const farmPathMat = new BABYLON.StandardMaterial("farm-middle-path-mat", scene);
  farmPathMat.diffuseColor = new BABYLON.Color3(0.55, 0.43, 0.27);
  farmPath.material = farmPathMat;

  // LADANG: rumpun pisang dan pokok kelapa.
  function makeBananaPlant(name, x, z, scale = 1) {
    const stem = BABYLON.MeshBuilder.CreateCylinder(name+"-stem",{height:2.5*scale,diameterTop:0.22*scale,diameterBottom:0.34*scale,tessellation:7},scene);
    stem.position.set(x,1.25*scale,z);
    buildingColliders.push({ x, z, halfWidth: 0.58 * scale, halfDepth: 0.58 * scale });
    const sm = new BABYLON.StandardMaterial(name+"-stem-mat",scene); sm.diffuseColor=new BABYLON.Color3(0.36,0.48,0.20); stem.material=sm;
    for(let i=0;i<6;i++){const leaf=BABYLON.MeshBuilder.CreateSphere(name+"-leaf-"+i,{diameter:2,segments:5},scene);leaf.scaling.set(1.35,0.12,0.38);const a=i*Math.PI/3;leaf.position.set(x+Math.cos(a)*0.8*scale,2.45*scale,z+Math.sin(a)*0.8*scale);leaf.rotation.y=-a;const m=new BABYLON.StandardMaterial(name+"-leaf-mat-"+i,scene);m.diffuseColor=new BABYLON.Color3(0.18,0.46,0.13);leaf.material=m;}
  }
  function makeCoconutPalm(name,x,z,scale=1){
    const trunk=BABYLON.MeshBuilder.CreateCylinder(name+"-trunk",{height:5.5*scale,diameterTop:0.25*scale,diameterBottom:0.45*scale,tessellation:7},scene);trunk.position.set(x,2.75*scale,z);buildingColliders.push({x,z,halfWidth:0.38*scale,halfDepth:0.38*scale});const tm=new BABYLON.StandardMaterial(name+"-trunk-mat",scene);tm.diffuseColor=new BABYLON.Color3(0.43,0.29,0.16);trunk.material=tm;
    for(let i=0;i<7;i++){const frond=BABYLON.MeshBuilder.CreateSphere(name+"-frond-"+i,{diameter:3.4*scale,segments:5},scene);frond.scaling.set(1.3,0.1,0.28);const a=i*Math.PI*2/7;frond.position.set(x+Math.cos(a)*1.2*scale,5.25*scale,z+Math.sin(a)*1.2*scale);frond.rotation.y=-a;const fm=new BABYLON.StandardMaterial(name+"-frond-mat-"+i,scene);fm.diffuseColor=new BABYLON.Color3(0.13,0.39,0.16);frond.material=fm;}
  }
  [[-20,zones.ladang.z-10],[-16,zones.ladang.z-10],[-12,zones.ladang.z-10],[12,zones.ladang.z-10],[16,zones.ladang.z-10],[20,zones.ladang.z-10],[-20,zones.ladang.z+14],[-16,zones.ladang.z+14],[-12,zones.ladang.z+14],[12,zones.ladang.z+14],[16,zones.ladang.z+14],[20,zones.ladang.z+14]].forEach((p,i)=>makeBananaPlant("pisang-"+i,p[0],p[1],0.8));
  [[-22,zones.ladang.z],[22,zones.ladang.z],[-22,zones.ladang.z+20],[22,zones.ladang.z+20]].forEach((p,i)=>makeCoconutPalm("kelapa-"+i,p[0],p[1],0.82));


  // NPC asas untuk dicapai melalui sistem interaksi umum.
  const npcs = [];
  function makeNpc(name, x, z, color, dialogue) {
    const body = BABYLON.MeshBuilder.CreateCapsule(name, { height: 1.65, radius: 0.34 }, scene);
    body.position.set(x, 0.83, z);
    const mat = new BABYLON.StandardMaterial(name + "-mat", scene);
    mat.diffuseColor = color;
    body.material = mat;
    // NPC juga menjadi halangan kecil supaya avatar tidak menembusi orang.
    buildingColliders.push({ x, z, halfWidth: 0.68, halfDepth: 0.68 });
    npcs.push({ name, x, z, mesh: body, dialogue });
  }
  makeNpc("Peniaga Burger", zones.bazar.x - 7, 8, new BABYLON.Color3(0.92,0.72,0.42),
    "Selamat datang! Burger panas baru siap. Singgah kalau lapar.");
  makeNpc("Pelanggan", zones.bazar.x + 2, 18, new BABYLON.Color3(0.28,0.62,0.82),
    "Aku tengah cari tempat makan. Gerai mana paling sedap dekat sini?");
  makeNpc("Peniaga Minuman", zones.bazar.x + 14, 8, new BABYLON.Color3(0.82,0.34,0.28),
    "Air sejuk ada! Lepas berjalan jauh, rehat dulu di gerai kami.");

  const interactButton = document.createElement("button");
  interactButton.id = "interact-button";
  interactButton.type = "button";
  interactButton.textContent = "INTERAKSI";
  Object.assign(interactButton.style, {
    position: "fixed", right: "16px", bottom: "24px", zIndex: "30",
    display: "none", padding: "13px 18px", border: "2px solid #fff",
    borderRadius: "14px", background: "#b91c1c", color: "#fff",
    fontWeight: "900", boxShadow: "0 3px 12px #0009"
  });
  document.getElementById("game-shell").appendChild(interactButton);
  let nearbyAction = null;
  let nearbyNpc = null;
  let currentInterior = null;
  let interiorMeshes = [];
  let savedExteriorCamera = null;
  const exitInteriorButton = document.createElement("button");
  exitInteriorButton.id = "exit-interior-button";
  exitInteriorButton.type = "button";
  exitInteriorButton.textContent = "KELUAR BANGUNAN";
  Object.assign(exitInteriorButton.style, {
    position: "fixed", left: "50%", bottom: "24px", transform: "translateX(-50%)",
    zIndex: "31", display: "none", padding: "13px 18px", border: "2px solid #fff",
    borderRadius: "14px", background: "#202020", color: "#fff", fontWeight: "900"
  });
  document.getElementById("game-shell").appendChild(exitInteriorButton);

  function clearInterior() {
    interiorMeshes.forEach(mesh => mesh.dispose());
    interiorMeshes = [];
  }

  function makeInteriorProp(name, x, y, z, width, height, depth, color) {
    const prop = BABYLON.MeshBuilder.CreateBox(name, { width, height, depth }, scene);
    prop.position.set(x, y, z);
    const mat = new BABYLON.StandardMaterial(name + "-mat", scene);
    mat.diffuseColor = color;
    prop.material = mat;
    interiorMeshes.push(prop);
    return prop;
  }

  function enterBuilding(action) {
    if (!action || action.type === "food") return;
    moveTarget = null;
    movePath = [];
    savedExteriorCamera = {
      alpha: camera.alpha, beta: camera.beta, radius: camera.radius,
      lowerRadiusLimit: camera.lowerRadiusLimit,
      upperRadiusLimit: camera.upperRadiusLimit,
      lowerBetaLimit: camera.lowerBetaLimit,
      upperBetaLimit: camera.upperBetaLimit,
      panX: cameraPanOffset.x, panZ: cameraPanOffset.z
    };
    currentInterior = action;
    // Tukar kamera ke paparan dekat di dalam bangunan, bukan kekalkan zoom peta luar.
    cameraPanOffset.set(0, 0, 0);
    camera.alpha = -Math.PI / 2;
    camera.beta = 1.08;
    camera.lowerBetaLimit = 0.9;
    camera.upperBetaLimit = 1.25;
    camera.lowerRadiusLimit = 9;
    camera.upperRadiusLimit = 18;
    camera.radius = 12;
    camera.target.set(action.x, 1.35, action.z - 0.8);
    // Asingkan ruang dalaman daripada dunia luar supaya bangunan tidak bertindih dengan map.
    scene.meshes.forEach(mesh => {
      if (mesh !== player && mesh !== head) mesh.isVisible = false;
    });
    action.visuals.forEach(mesh => { mesh.isVisible = false; });
    clearInterior();
    const x = action.x;
    const z = action.z;
    const wall = new BABYLON.Color3(0.78, 0.73, 0.62);
    makeInteriorProp("interior-floor", x, 0.13, z, 8, 0.18, 7, new BABYLON.Color3(0.48, 0.39, 0.29));
    makeInteriorProp("interior-back-wall", x, 1.8, z + 3.5, 8, 3.4, 0.2, wall);
    makeInteriorProp("interior-left-wall", x - 4, 1.8, z, 0.2, 3.4, 7, wall);
    makeInteriorProp("interior-right-wall", x + 4, 1.8, z, 0.2, 3.4, 7, wall);
    makeInteriorProp("interior-counter", x, 0.85, z + 1.3, 3.4, 1.2, 0.8, new BABYLON.Color3(0.34, 0.22, 0.13));
    makeInteriorProp("interior-table", x - 1.8, 0.65, z - 1.3, 1.5, 0.18, 1.1, new BABYLON.Color3(0.56, 0.37, 0.20));
    makeInteriorProp("interior-seat", x - 1.8, 0.35, z - 2.15, 0.8, 0.45, 0.45, new BABYLON.Color3(0.25, 0.30, 0.35));
    player.position.set(x, 0.9, z - 2.7);
    interactButton.style.display = "none";
    exitInteriorButton.style.display = "block";
    status.textContent = "Dalam " + action.name + " · Tekan KELUAR untuk kembali.";
  }

  function leaveBuilding() {
    if (!currentInterior) return;
    const action = currentInterior;
    const exitPosition = findSafeWalkPosition(action.exitX, action.exitZ, currentZoneKey);
    if (!exitPosition) {
      showTemporaryStatus("Laluan keluar belum selamat. Cuba sekali lagi.");
      return;
    }
    moveTarget = null;
    movePath = [];
    clearInterior();
    action.visuals.forEach(mesh => { mesh.isVisible = true; });
    player.position.copyFrom(exitPosition);
    currentInterior = null;
    if (savedExteriorCamera) {
      camera.alpha = savedExteriorCamera.alpha;
      camera.beta = savedExteriorCamera.beta;
      camera.lowerRadiusLimit = savedExteriorCamera.lowerRadiusLimit;
      camera.upperRadiusLimit = savedExteriorCamera.upperRadiusLimit;
      camera.lowerBetaLimit = savedExteriorCamera.lowerBetaLimit;
      camera.upperBetaLimit = savedExteriorCamera.upperBetaLimit;
      camera.radius = BABYLON.Scalar.Clamp(
        savedExteriorCamera.radius, camera.lowerRadiusLimit, camera.upperRadiusLimit
      );
      cameraPanOffset.set(savedExteriorCamera.panX, 0, savedExteriorCamera.panZ);
      savedExteriorCamera = null;
    }
    exitInteriorButton.style.display = "none";
    applyActiveMap();
    showTemporaryStatus("Kembali ke luar bangunan.", 3000);
  }
  exitInteriorButton.addEventListener("click", leaveBuilding);

  interactButton.addEventListener("click", () => {
    if (nearbyNpc) {
      showTemporaryStatus(nearbyNpc.name + ": " + (nearbyNpc.dialogue || "Hai! Selamat datang di bazar."));
      return;
    }
    if (!nearbyAction) return;
    const messages = {
      food: "Food bazaar: pilih gerai untuk membeli makanan atau berbual dengan peniaga.",
      public: nearbyAction.name + ": ruang dalaman sedang dibuka.",
      kitchen: "Dapur: syif memasak akan bermula di sini.",
      boss: "Bilik bos: sesi temu duga dan pilihan jawapan akan bermula di sini."
    };
    if (nearbyAction.type !== "food") { enterBuilding(nearbyAction); return; }
    showTemporaryStatus(messages[nearbyAction.type] || messages.public);
  });

  const enterButton = document.getElementById("enter-map");
  let currentZoneKey = "kota";
  let currentZoneName = "KOTA";
  let nearbyPortal = null;
  const zoneKeys = Object.keys(zones);
  function nearestZoneKeyAt(x,z){
    let best=zoneKeys[0],dist=Infinity;
    zoneKeys.forEach(key=>{const q=zones[key],d=Math.hypot(x-q.x,z-q.z);if(d<dist){dist=d;best=key;}});
    return best;
  }
  function currentAreaKey() {
    if (zones[currentZoneKey].group !== "utama") return currentZoneKey;
    const px = player.position.x, pz = player.position.z;
    if (px >= -275 && px <= -145 && pz >= -275 && pz <= -45) return "hutan";
    return nearestZoneKeyAt(px, pz);
  }
  let debugGridVisible = false;
  const mapGridMeshes = [];
  function refreshMapGrid() {
    const group = zones[currentZoneKey].group;
    // Semua lapisan grid (grid sementara dan grid tetap) dikawal oleh ikon mata.
    scene.meshes.forEach(mesh => {
      const metadata = mesh.metadata;
      if (!metadata || (!metadata.isMapGrid && !metadata.isPermanentMapGrid)) return;
      const visible = !!debugGridVisible && metadata.gridGroup === group;
      mesh.isVisible = visible;
      mesh.visibility = visible ? 1 : 0;
    });
  }
  function applyActiveMap() {
    const center=zones[currentZoneKey], group=center.group;
    scene.meshes.forEach(mesh=>{
      if(mesh===player||(mesh.metadata&&mesh.metadata.isPlayerAvatar)||mesh.name.startsWith("interior-")){mesh.isVisible=true;return;}
      if(mesh.name==="world-ground"){mesh.isVisible=true;return;}
      if (mesh.metadata && mesh.metadata.isMapLabel) {
        mesh.isVisible = false;
        return;
      }
      if (mesh.metadata && mesh.metadata.isPermanentMapGrid) {
        const visible = !!debugGridVisible && mesh.metadata.gridGroup === group;
        mesh.isVisible = visible;
        mesh.visibility = visible ? 1 : 0;
        return;
      }
      if (mesh.metadata && mesh.metadata.isMapGrid) {
        mesh.isVisible = false;
        return;
      }
      const sameGroup = zones[nearestZoneKeyAt(mesh.position.x,mesh.position.z)].group===group;
      mesh.isVisible = sameGroup;
    });
    cameraPanOffset.set(0, 0, 0);
    camera.target.set(center.x,1.4,center.z);
    refreshMapLabels();
    refreshMapGrid();
  }
  const portals = {
    KAMPUNG: [{ x: 0, z: -23, label: "AIR TERJUN & REKREASI", target: "airterjun", spawn: { x: -18, z: 0 } }],
    BAZAR: [{ x: 23, z: 0, label: "PASAR BESAR", target: "pasarbesar", spawn: { x: -18, z: 0 } }],
    HUTAN: [{ x: -40, z: -265, label: "JETI SUNGAI", target: "jetisungai", spawn: { x: 18, z: 0 } }],
    AIRTERJUN: [{ x: -24, z: 0, label: "KEMBALI KE KAMPUNG", target: "kampung", spawn: { x: 0, z: 18 } }],
    PASARBESAR: [{ x: -24, z: 0, label: "KEMBALI KE BAZAR", target: "bazar", spawn: { x: -18, z: 0 } }],
    PELABUHANIKAN: [{ x: 24, z: 0, label: "KEMBALI KE KOTA", target: "kota", spawn: { x: 0, z: 18 } }],
    JETISUNGAI: [{ x: 0, z: 24, label: "KEMBALI KE HUTAN", target: "hutan", spawn: { x: 18, z: 0 } }]
  };

  function makePortalMarker(zoneName, portal, index) {
    const center = zones[zoneName.toLowerCase()];
    const px = center.x + portal.x;
    const pz = center.z + portal.z;
    const beacon = BABYLON.MeshBuilder.CreateCylinder("portal-beacon-" + zoneName + index, {
      diameterTop: 0.35, diameterBottom: 1.15, height: 1.2, tessellation: 12
    }, scene);
    beacon.position.set(px, 0.65, pz);
    const beaconMat = new BABYLON.StandardMaterial("portal-beacon-mat-" + zoneName + index, scene);
    beaconMat.diffuseColor = new BABYLON.Color3(1, 0.78, 0.12);
    beaconMat.emissiveColor = new BABYLON.Color3(0.35, 0.22, 0.02);
    beacon.material = beaconMat;

    const marker = BABYLON.MeshBuilder.CreatePlane("portal-label-" + zoneName + index, {
      width: 5.5, height: 1.25
    }, scene);
    marker.position.set(px, 2.4, pz);
    marker.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    const texture = new BABYLON.DynamicTexture("portal-label-texture-" + zoneName + index, {
      width: 512, height: 128
    }, scene);
    texture.hasAlpha = true;
    texture.drawText("➜ " + portal.label.toUpperCase(), null, 88, "bold 42px Arial", "#ffffff", "#14213ddd", true);
    const markerMat = new BABYLON.StandardMaterial("portal-label-mat-" + zoneName + index, scene);
    markerMat.diffuseTexture = texture;
    markerMat.emissiveColor = new BABYLON.Color3(1, 1, 1);
    markerMat.backFaceCulling = false;
    marker.material = markerMat;

    // Papan tanda arah tambahan di sepanjang laluan menuju portal.
    const sideOffset = 2.2;
    const signX = center.x + portal.x * 0.55 + (portal.x === 0 ? -sideOffset : 0);
    const signZ = center.z + portal.z * 0.55 + (portal.z === 0 ? sideOffset : 0);
    const arrow = portal.x < 0 && portal.z < 0 ? "↖" : portal.x > 0 && portal.z < 0 ? "↗" : portal.x < 0 && portal.z > 0 ? "↙" : portal.x > 0 && portal.z > 0 ? "↘" : portal.x > 0 ? "→" : portal.x < 0 ? "←" : portal.z < 0 ? "↑" : "↓";
    const post = BABYLON.MeshBuilder.CreateCylinder("direction-post-" + zoneName + index, {
      diameter: 0.16, height: 1.8, tessellation: 8
    }, scene);
    post.position.set(signX, 0.9, signZ);
    const postMat = new BABYLON.StandardMaterial("direction-post-mat-" + zoneName + index, scene);
    postMat.diffuseColor = new BABYLON.Color3(0.28, 0.20, 0.12);
    post.material = postMat;

    const board = BABYLON.MeshBuilder.CreateBox("direction-board-" + zoneName + index, {
      width: 5.2, height: 0.82, depth: 0.14
    }, scene);
    board.position.set(signX, 1.85, signZ);
    const boardMat = new BABYLON.StandardMaterial("direction-board-mat-" + zoneName + index, scene);
    boardMat.diffuseColor = new BABYLON.Color3(0.98, 0.82, 0.22);
    board.material = boardMat;

    const boardText = BABYLON.MeshBuilder.CreatePlane("direction-board-text-" + zoneName + index, {
      width: 4.9, height: 0.68
    }, scene);
    boardText.position.set(signX, 1.85, signZ - 0.09);
    boardText.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    const boardTexture = new BABYLON.DynamicTexture("direction-board-texture-" + zoneName + index, {
      width: 512, height: 128
    }, scene);
    boardTexture.drawText(arrow + " " + portal.label.toUpperCase(), null, 88, "bold 40px Arial", "#202020", "transparent", true);
    const boardTextMat = new BABYLON.StandardMaterial("direction-board-text-mat-" + zoneName + index, scene);
    boardTextMat.diffuseTexture = boardTexture;
    boardTextMat.emissiveColor = new BABYLON.Color3(1, 1, 1);
    boardTextMat.backFaceCulling = false;
    boardText.material = boardTextMat;
  }

  Object.entries(portals).forEach(([zoneName, entries]) => {
    entries.forEach((portal, index) => makePortalMarker(zoneName, portal, index));
  });
  // Portal Air Terjun & Rekreasi: air terjun dan empat lot niaga kosong.
  const wf=zones.airterjun;
  const pool=BABYLON.MeshBuilder.CreateGround("airterjun-pool",{width:25,height:18},scene);pool.position.set(wf.x+2,0.045,wf.z-4);buildingColliders.push({x:wf.x+2,z:wf.z-4,halfWidth:12.55,halfDepth:9.05});
  const waterMat=new BABYLON.StandardMaterial("airterjun-water-mat",scene);waterMat.diffuseColor=new BABYLON.Color3(0.12,0.48,0.68);waterMat.alpha=0.9;pool.material=waterMat;
  const cliff=BABYLON.MeshBuilder.CreateBox("airterjun-cliff",{width:18,height:8,depth:5},scene);cliff.position.set(wf.x+3,4,wf.z-14);buildingColliders.push({x:wf.x+3,z:wf.z-14,halfWidth:9.55,halfDepth:3.05});const rockMat=new BABYLON.StandardMaterial("airterjun-rock-mat",scene);rockMat.diffuseColor=new BABYLON.Color3(0.36,0.39,0.34);cliff.material=rockMat;
  const fall=BABYLON.MeshBuilder.CreateBox("airterjun-fall",{width:7,height:7,depth:0.45},scene);fall.position.set(wf.x+3,4.4,wf.z-10.8);fall.material=waterMat;
  [-17,-8,1,10].forEach((x,i)=>{const pad=BABYLON.MeshBuilder.CreateGround("lot-niaga-"+i,{width:7,height:6},scene);pad.position.set(wf.x+x,0.08,wf.z+10);const pm=new BABYLON.StandardMaterial("lot-niaga-mat-"+i,scene);pm.diffuseColor=new BABYLON.Color3(0.72,0.62,0.40);pad.material=pm;});
  // Pasar Besar dan Pelabuhan Ikan ialah lokasi membeli bekalan sahaja.
  makeBuilding("pasar-besar-hall",zones.pasarbesar.x,zones.pasarbesar.z-5,new BABYLON.Color3(0.62,0.42,0.20),"PASAR BESAR",14,5,10);
  makeBuilding("pelabuhan-ikan-hall",zones.pelabuhanikan.x,zones.pelabuhanikan.z-5,new BABYLON.Color3(0.22,0.45,0.58),"BELI IKAN",13,4,9);
  // Jeti Sungai menyediakan lokasi memancing ikan sungai.
  const river=BABYLON.MeshBuilder.CreateGround("jeti-sungai-water",{width:15,height:42},scene);river.position.set(zones.jetisungai.x+8,0.045,zones.jetisungai.z);buildingColliders.push({x:zones.jetisungai.x+8,z:zones.jetisungai.z,halfWidth:7.2,halfDepth:20.5});const rm=new BABYLON.StandardMaterial("jeti-sungai-water-mat",scene);rm.diffuseColor=new BABYLON.Color3(0.12,0.43,0.58);rm.alpha=0.9;river.material=rm;
  const jetty=BABYLON.MeshBuilder.CreateBox("jeti-sungai-platform",{width:5,height:0.35,depth:18},scene);jetty.position.set(zones.jetisungai.x,0.28,zones.jetisungai.z);const jm=new BABYLON.StandardMaterial("jeti-sungai-platform-mat",scene);jm.diffuseColor=new BABYLON.Color3(0.43,0.29,0.16);jetty.material=jm;

  if (enterButton) {
    enterButton.addEventListener("click", () => {
      if (!nearbyPortal) return;
      const destination = zones[nearbyPortal.target];
      if (!destination) return;
      moveTarget = null;
      movePath = [];
      const safeSpawn = findSafeWalkPosition(
        destination.x + nearbyPortal.spawn.x,
        destination.z + nearbyPortal.spawn.z,
        nearbyPortal.target
      );
      if (!safeSpawn) {
        showTemporaryStatus("Pintu masuk belum ada ruang selamat. Cuba lagi.");
        return;
      }
      player.position.copyFrom(safeSpawn);
      currentZoneKey = nearbyPortal.target;
      currentZoneName = destination.name;
      applyActiveMap();
      nearbyPortal = null;
      enterButton.classList.remove("visible");
      enterButton.setAttribute("aria-hidden", "true");
    });
  }

  const keys = Object.create(null);
  window.addEventListener("keydown", e => { keys[e.key.toLowerCase()] = true; });
  window.addEventListener("keyup", e => { keys[e.key.toLowerCase()] = false; });

  // Nama kawasan/bangunan kekal sebagai panduan; ikon mata mengawal grid koordinat sementara.
  const mapLabelMeshes = [];
  function makeMapLabel(name, label, x, y, z, width, labelKind = "building") {
    const plane = BABYLON.MeshBuilder.CreatePlane("map-label-" + name, {
      width: width || Math.max(4.2, Math.min(10, label.length * 0.22)),
      height: 1.35
    }, scene);
    plane.position.set(x, y, z);
    plane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    plane.isPickable = false;
    plane.metadata = { isMapLabel: true, labelKind };
    const texture = new BABYLON.DynamicTexture("map-label-texture-" + name, {
      width: 1024, height: 180
    }, scene);
    texture.hasAlpha = true;
    texture.drawText(label, null, 122, "bold 82px Arial", "#ffffff", "#14213ddd", true);
    const material = new BABYLON.StandardMaterial("map-label-material-" + name, scene);
    material.diffuseTexture = texture;
    material.emissiveColor = new BABYLON.Color3(1, 1, 1);
    material.backFaceCulling = false;
    material.disableLighting = true;
    plane.material = material;
    plane.isVisible = false;
    mapLabelMeshes.push(plane);
  }

  Object.entries(zones).forEach(([key, zone]) => {
    makeMapLabel("zone-" + key, zone.name, zone.x, 8, zone.z, Math.max(7, zone.name.length * 0.24), "zone");
  });
  buildingActions.forEach((item, index) => {
    const top = item.mesh.position.y * 2;
    makeMapLabel("building-" + index, item.name, item.x, top + 2.1, item.z,
      Math.max(4.2, Math.min(8.5, item.name.length * 0.22)), "building");
  });
  [
    ["jalan-utama", "JALAN RAYA UTAMA", 0, 1.4, -1, 7.5],
    ["jalan-kampung", "JALAN KE KAMPUNG", -12, 1.4, -110, 7],
    ["jalan-ladang", "JALAN KE LADANG", 12, 1.4, 110, 7],
    ["jalan-bazar", "JALAN KE BAZAR", 110, 1.4, -12, 6.5],
    ["jalan-hutan", "JALAN KE HUTAN", -110, 1.4, 12, 6.5]
  ].forEach(args => makeMapLabel(...args.slice(0, 6), "road"));

  // Grid debug sementara: 10x10 petak bagi setiap kawasan, koordinat huruf + nombor.
  const gridZoneCodes = {
    kota: "K", kampung: "KG", ladang: "L", bazar: "B", hutan: "H",
    airterjun: "AT", pasarbesar: "PB", pelabuhanikan: "PI", jetisungai: "JS"
  };
  function makeDebugGrid(zoneKey, zone) {
    const lines = [];
    const lotSize = 20;
    const lotCount = Math.ceil(50 / lotSize);
    for (let i = 0; i <= lotCount; i++) {
      const offset = Math.min(-25 + i * lotSize, 25);
      lines.push([
        new BABYLON.Vector3(zone.x + offset, 0.18, zone.z - 25),
        new BABYLON.Vector3(zone.x + offset, 0.18, zone.z + 25)
      ]);
      lines.push([
        new BABYLON.Vector3(zone.x - 25, 0.18, zone.z + offset),
        new BABYLON.Vector3(zone.x + 25, 0.18, zone.z + offset)
      ]);
    }
    const gridLines = BABYLON.MeshBuilder.CreateLineSystem("debug-grid-lines-" + zoneKey, {
      lines, updatable: false
    }, scene);
    gridLines.color = new BABYLON.Color3(0.94, 0.98, 1);
    gridLines.alpha = 0.78;
    gridLines.isPickable = false;
    gridLines.metadata = { isMapGrid: true, gridGroup: zone.group };
    gridLines.isVisible = false;
    mapGridMeshes.push(gridLines);

    const texture = new BABYLON.DynamicTexture("debug-grid-coordinates-" + zoneKey, {
      width: 1024, height: 1024
    }, scene, true);
    texture.hasAlpha = true;
    const context = texture.getContext();
    context.clearRect(0, 0, 1024, 1024);
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.lineWidth = 3;
    context.strokeStyle = "rgba(12, 24, 38, 0.9)";
    context.fillStyle = "rgba(255, 255, 255, 0.96)";
    const letters = "ABC";
    for (let row = 0; row < lotCount; row++) {
      for (let col = 0; col < lotCount; col++) {
        const label = gridZoneCodes[zoneKey] + "-" + letters[col] + (row + 1);
        const lotWidth = Math.min(lotSize, 50 - col * lotSize);
        const lotDepth = Math.min(lotSize, 50 - row * lotSize);
        const px = ((col * lotSize) + lotWidth / 2) / 50 * 1024;
        const py = ((row * lotSize) + lotDepth / 2) / 50 * 1024;
        context.font = "bold 20px Arial";
        context.strokeText(label, px, py);
        context.fillText(label, px, py);
      }
    }
    texture.update();

    const coordinatePlane = BABYLON.MeshBuilder.CreateGround("debug-grid-coordinates-plane-" + zoneKey, {
      width: 50, height: 50, subdivisions: 1
    }, scene);
    coordinatePlane.position.set(zone.x, 0.155, zone.z);
    const coordinateMaterial = new BABYLON.StandardMaterial("debug-grid-coordinates-mat-" + zoneKey, scene);
    coordinateMaterial.diffuseTexture = texture;
    coordinateMaterial.opacityTexture = texture;
    coordinateMaterial.emissiveColor = new BABYLON.Color3(1, 1, 1);
    coordinateMaterial.disableLighting = true;
    coordinateMaterial.backFaceCulling = false;
    coordinateMaterial.alpha = 0.94;
    coordinatePlane.material = coordinateMaterial;
    coordinatePlane.isPickable = false;
    coordinatePlane.metadata = { isMapGrid: true, gridGroup: zone.group };
    coordinatePlane.isVisible = false;
    mapGridMeshes.push(coordinatePlane);
  }
  // Grid boleh tutup hanya untuk kawasan bandar dan bazar.
  ["kota", "bazar"].forEach(key => makeDebugGrid(key, zones[key]));

  // Grid tetap bagi seluruh kawasan kosong/pokok di peta utama.
  function columnCode(index) {
    let value = index + 1;
    let code = "";
    while (value > 0) {
      value--;
      code = String.fromCharCode(65 + (value % 26)) + code;
      value = Math.floor(value / 26);
    }
    return code;
  }
  function makePermanentMainTerrainGrid() {
    const size = 550;
    // Satu lot = 20m x 20m (gabungan empat petak 10m terdahulu).
    // Hujung peta mempunyai jalur separa 10m kerana keluasan peta 550m.
    const cell = 20;
    const count = Math.ceil(size / cell);
    const textureSize = 2048;
    const texture = new BABYLON.DynamicTexture("permanent-main-terrain-grid-texture", {
      width: textureSize, height: textureSize
    }, scene, true);
    texture.hasAlpha = true;
    const context = texture.getContext();
    context.clearRect(0, 0, textureSize, textureSize);
    const pixelsPerMeter = textureSize / size;
    context.strokeStyle = "rgba(235, 248, 255, 0.88)";
    context.lineWidth = 3;
    context.fillStyle = "rgba(255, 255, 255, 0.98)";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.lineJoin = "round";
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        const x1 = -275 + col * cell;
        const z1 = -275 + row * cell;
        const width = Math.min(cell, size - col * cell);
        const depth = Math.min(cell, size - row * cell);
        const x2 = x1 + width;
        const z2 = z1 + depth;
        const overlapsUrban = ["kota", "bazar"].some(key => {
          const zone = zones[key];
          return x1 < zone.x + 25 && x2 > zone.x - 25 &&
            z1 < zone.z + 25 && z2 > zone.z - 25;
        });
        if (overlapsUrban) continue;
        const px = col * cell * pixelsPerMeter;
        const py = row * cell * pixelsPerMeter;
        const cellWidthPixels = width * pixelsPerMeter;
        const cellHeightPixels = depth * pixelsPerMeter;
        context.strokeRect(px, py, cellWidthPixels, cellHeightPixels);
        // Kod lot kekal berpandukan koordinat grid asal 5m.
        const centerX = x1 + width / 2;
        const centerZ = z1 + depth / 2;
        const oldCol = Math.floor((centerX + 275) / 5);
        const oldRow = Math.floor((centerZ + 275) / 5);
        const gridColumn = oldCol < 36 ? "W" + String(36 - oldCol).padStart(2, "0") : columnCode(oldCol - 36);
        const gridRow = oldRow < 36 ? "N" + String(36 - oldRow).padStart(2, "0") : String(oldRow - 35).padStart(2, "0");
        const label = gridColumn + gridRow;
        const labelX = px + cellWidthPixels / 2;
        const labelY = py + cellHeightPixels / 2;
        context.font = "bold 14px Arial";
        context.lineWidth = 2;
        context.strokeStyle = "rgba(12, 24, 38, 0.92)";
        context.strokeText(label, labelX, labelY);
        context.lineWidth = 1;
        context.strokeStyle = "rgba(235, 248, 255, 0.92)";
        context.fillText(label, labelX, labelY);
      }
    }
    texture.update();
    const plane = BABYLON.MeshBuilder.CreateGround("permanent-main-terrain-grid", {
      width: size, height: size, subdivisions: 1
    }, scene);
    plane.position.set(0, 0.145, 0);
    const material = new BABYLON.StandardMaterial("permanent-main-terrain-grid-material", scene);
    material.diffuseTexture = texture;
    material.opacityTexture = texture;
    material.emissiveColor = new BABYLON.Color3(1, 1, 1);
    material.disableLighting = true;
    material.backFaceCulling = false;
    material.alpha = 0.94;
    plane.material = material;
    plane.isPickable = false;
    plane.metadata = { isPermanentMapGrid: true, gridGroup: "utama" };
    plane.isVisible = true;
  }
  makePermanentMainTerrainGrid();

  // Grid tetap untuk semua peta portal; kodnya kekal sama dan tidak boleh ditutup.
  function makePermanentZoneGrid(zoneKey, zone) {
    const lines = [];
    for (let i = 0; i <= 10; i++) {
      const offset = -25 + i * 5;
      lines.push([
        new BABYLON.Vector3(zone.x + offset, 0.18, zone.z - 25),
        new BABYLON.Vector3(zone.x + offset, 0.18, zone.z + 25)
      ]);
      lines.push([
        new BABYLON.Vector3(zone.x - 25, 0.18, zone.z + offset),
        new BABYLON.Vector3(zone.x + 25, 0.18, zone.z + offset)
      ]);
    }
    const gridLines = BABYLON.MeshBuilder.CreateLineSystem("permanent-grid-lines-" + zoneKey, {
      lines, updatable: false
    }, scene);
    gridLines.color = new BABYLON.Color3(0.94, 0.98, 1);
    gridLines.alpha = 0.78;
    gridLines.isPickable = false;
    gridLines.metadata = { isPermanentMapGrid: true, gridGroup: zone.group };
    gridLines.isVisible = false;

    const texture = new BABYLON.DynamicTexture("permanent-grid-coordinates-" + zoneKey, {
      width: 1024, height: 1024
    }, scene, true);
    texture.hasAlpha = true;
    const context = texture.getContext();
    context.clearRect(0, 0, 1024, 1024);
    context.font = "bold 27px Arial";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.lineWidth = 3;
    context.strokeStyle = "rgba(12, 24, 38, 0.9)";
    context.fillStyle = "rgba(255, 255, 255, 0.96)";
    const letters = "ABCDEFGHIJ";
    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 10; col++) {
        const label = gridZoneCodes[zoneKey] + "-" + letters[col] + (row + 1);
        const px = (col + 0.5) * 102.4;
        const py = (row + 0.5) * 102.4;
        context.strokeText(label, px, py);
        context.fillText(label, px, py);
      }
    }
    texture.update();
    const plane = BABYLON.MeshBuilder.CreateGround("permanent-grid-plane-" + zoneKey, {
      width: 50, height: 50, subdivisions: 1
    }, scene);
    plane.position.set(zone.x, 0.155, zone.z);
    const material = new BABYLON.StandardMaterial("permanent-grid-material-" + zoneKey, scene);
    material.diffuseTexture = texture;
    material.opacityTexture = texture;
    material.emissiveColor = new BABYLON.Color3(1, 1, 1);
    material.disableLighting = true;
    material.backFaceCulling = false;
    material.alpha = 0.94;
    plane.material = material;
    plane.isPickable = false;
    plane.metadata = { isPermanentMapGrid: true, gridGroup: zone.group };
    plane.isVisible = false;
  }
  ["airterjun", "pasarbesar", "pelabuhanikan", "jetisungai"].forEach(key =>
    makePermanentZoneGrid(key, zones[key])
  );

  function refreshMapLabels() {
    const group = zones[currentZoneKey].group;
    mapLabelMeshes.forEach(label => {
      const labelGroup = zones[nearestZoneKeyAt(label.position.x, label.position.z)].group;
      const visible = labelGroup === group;
      // Label kawasan, jalan dan bangunan sentiasa dipaparkan pada semua tahap zum.
      label.isVisible = visible;
      label.visibility = visible ? 1 : 0;
    });
  }

  const viewButton = document.createElement("button");
  viewButton.type = "button";
  viewButton.textContent = "👁️";
  viewButton.setAttribute("aria-label", "Papar grid koordinat");
  viewButton.title = "Papar grid koordinat";
  Object.assign(viewButton.style, {
    position: "fixed", top: "68px", right: "14px", zIndex: "40",
    border: "2px solid #fff", borderRadius: "50%", width: "48px", height: "48px",
    background: "#172554", color: "#fff", fontSize: "22px", fontWeight: "900"
  });
  document.getElementById("game-shell").appendChild(viewButton);
  viewButton.addEventListener("click", () => {
    debugGridVisible = !debugGridVisible;
    refreshMapGrid();
    viewButton.textContent = debugGridVisible ? "🙈" : "👁️";
    viewButton.setAttribute("aria-label", debugGridVisible ? "Sembunyikan grid koordinat" : "Papar grid koordinat");
    viewButton.title = debugGridVisible ? "Sembunyikan grid koordinat" : "Papar grid koordinat";
  });

  const activePointers = new Map();
  let pinchStartDistance = 0;
  let pinchStartRadius = camera.radius;
  let gesturePinching = false;
  let moveTarget = null;
  let movePath = [];
  let isDriving = false;
  let vehiclePath = [];
  let vehicleSavedCamera = null;
  const vehicleButton = document.createElement("button");
  vehicleButton.id = "vehicle-control-button";
  vehicleButton.type = "button";
  vehicleButton.textContent = "MASUK KERETA";
  Object.assign(vehicleButton.style, {
    position:"fixed",left:"14px",bottom:"calc(env(safe-area-inset-bottom) + 22px)",
    transform:"none",zIndex:"35",display:"none",padding:"13px 18px",
    border:"2px solid #dbeafe",borderRadius:"999px",background:"linear-gradient(135deg,#12345a,#071426)",
    color:"#fff",fontWeight:"900",fontSize:"14px",letterSpacing:".04em",
    boxShadow:"0 5px 22px #000b",touchAction:"manipulation"
  });
  document.getElementById("game-shell").appendChild(vehicleButton);
  function enterTestCar() {
    if (isDriving || Math.hypot(player.position.x-testCar.root.position.x,player.position.z-testCar.root.position.z)>5.2) return;
    vehicleSavedCamera={radius:camera.radius,lower:camera.lowerRadiusLimit,upper:camera.upperRadiusLimit};
    isDriving=true; vehiclePath=[]; moveTarget=null; movePath=[];
    player.position.set(testCar.root.position.x,0.9,testCar.root.position.z);
    player.setEnabled(false);
    camera.lowerRadiusLimit=14; camera.upperRadiusLimit=70; camera.radius=27;
    cameraPanOffset.set(0,0,0);
    showTemporaryStatus("Memandu kereta ujian · Tap jalan atau destinasi untuk bergerak.",4500);
  }
  function exitTestCar() {
    if (!isDriving) return;
    isDriving=false; vehiclePath=[];
    const sideX=testCar.root.position.x+Math.cos(testCar.root.rotation.y)*2.4;
    const sideZ=testCar.root.position.z-Math.sin(testCar.root.rotation.y)*2.4;
    const safe=findSafeWalkPosition(sideX,sideZ,currentZoneKey) ||
      findSafeWalkPosition(testCar.root.position.x+2.5,testCar.root.position.z,currentZoneKey);
    if(safe) player.position.copyFrom(safe);
    player.setEnabled(true);
    if(vehicleSavedCamera){
      camera.lowerRadiusLimit=vehicleSavedCamera.lower;
      camera.upperRadiusLimit=vehicleSavedCamera.upper;
      camera.radius=BABYLON.Scalar.Clamp(vehicleSavedCamera.radius,camera.lowerRadiusLimit,camera.upperRadiusLimit);
      vehicleSavedCamera=null;
    }
    showTemporaryStatus("Anda keluar dari kereta. Kereta kekal di tempat terakhir.",3500);
  }
  vehicleButton.addEventListener("click",()=>isDriving?exitTestCar():enterTestCar());
  let lastTapTime = 0;
  function pointerDistance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  canvas.addEventListener("pointerdown", event => {
    if (canvas.setPointerCapture) canvas.setPointerCapture(event.pointerId);
    activePointers.set(event.pointerId, {
      x: event.clientX, y: event.clientY,
      startX: event.clientX, startY: event.clientY, dragged: false
    });
    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      pinchStartDistance = pointerDistance(pts[0], pts[1]);
      pinchStartRadius = camera.radius;
      gesturePinching = true;
      pts.forEach(point => { point.dragged = true; });
    }
  });
  canvas.addEventListener("pointermove", event => {
    const point = activePointers.get(event.pointerId);
    if (!point) return;
    const dx = event.clientX - point.x;
    const dy = event.clientY - point.y;
    point.x = event.clientX;
    point.y = event.clientY;
    if (activePointers.size >= 2) {
      const pts = Array.from(activePointers.values()).slice(0, 2);
      const distance = pointerDistance(pts[0], pts[1]);
      if (pinchStartDistance > 0) {
        camera.radius = BABYLON.Scalar.Clamp(
          pinchStartRadius * pinchStartDistance / Math.max(1, distance),
          camera.lowerRadiusLimit, camera.upperRadiusLimit
        );
      }
      return;
    }
    // Selepas cubit, jangan anggap jari yang tinggal sebagai seretan satu jari.
    if (gesturePinching) return;
    if (Math.hypot(event.clientX - point.startX, event.clientY - point.startY) > 8) {
      point.dragged = true;
      // Peta bergerak sehala dengan jari. Kira paksi daripada kamera sebenar,
      // bukan alpha tetap, supaya seretan serong 45 darjah ikut arah sentuhan.
      const worldPerPixel = (2 * camera.radius * Math.tan(camera.fov / 2)) /
        Math.max(1, canvas.clientHeight);
      const screenRight = camera.getDirection(BABYLON.Axis.X);
      const screenUp = camera.getDirection(BABYLON.Axis.Y);
      const upLength = Math.max(0.001, Math.hypot(screenUp.x, screenUp.z));
      cameraPanOffset.x += -dx * worldPerPixel * screenRight.x -
        dy * worldPerPixel * screenUp.x / upLength;
      cameraPanOffset.z += -dx * worldPerPixel * screenRight.z -
        dy * worldPerPixel * screenUp.z / upLength;
    }
  });
  function finishCanvasPointer(event) {
    if (!activePointers.has(event.pointerId)) return;
    const start = activePointers.get(event.pointerId);
    activePointers.delete(event.pointerId);
    if (activePointers.size || !start) return;
    gesturePinching = false;
    const moved = start.dragged || Math.hypot(event.clientX - start.startX, event.clientY - start.startY) > 14;
    if (moved || currentInterior) return;
    const now = Date.now();
    if (now - lastTapTime < 250) return;
    lastTapTime = now;
    // Gunakan koordinat setempat canvas supaya tap tepat pada skrin telefon/PWA.
    const rect = canvas.getBoundingClientRect();
    const pickX = event.clientX - rect.left;
    const pickY = event.clientY - rect.top;
    let pick = scene.pick(pickX, pickY);
    // Jika tiada mesh visual dipilih, ambil titik sentuhan pada satah tanah.
    if (!pick || !pick.hit || !pick.pickedPoint) {
      const ray = scene.createPickingRay(pickX, pickY, BABYLON.Matrix.Identity(), camera, false);
      const distance = ray.intersectsPlane(new BABYLON.Plane(0, 1, 0, 0));
      if (distance === null || distance < 0) return;
      pick = {
        hit: true,
        pickedPoint: ray.origin.add(ray.direction.scale(distance)),
        pickedMesh: ground
      };
    }
    const pickedMesh = pick.pickedMesh;
    if (isDriving) {
      const point=pick.pickedPoint;
      const center=zones[currentZoneKey];
      const bounds=center.group==="utama"?{minX:-275,maxX:275,minZ:-275,maxZ:275}:
        {minX:center.x-23,maxX:center.x+23,minZ:center.z-23,maxZ:center.z+23};
      setVehicleDestination(new BABYLON.Vector3(
        BABYLON.Scalar.Clamp(point.x,bounds.minX,bounds.maxX),0.9,
        BABYLON.Scalar.Clamp(point.z,bounds.minZ,bounds.maxZ)
      ));
      return;
    }
    if (pickedMesh && pickedMesh.metadata && pickedMesh.metadata.isTestCar) {
      const nearX=testCar.root.position.x-player.position.x;
      const nearZ=testCar.root.position.z-player.position.z;
      const length=Math.max(0.1,Math.hypot(nearX,nearZ));
      if(length>4.5) setMoveTarget(new BABYLON.Vector3(
        testCar.root.position.x-nearX/length*3, .9,
        testCar.root.position.z-nearZ/length*3
      ));
      else vehicleButton.style.display="block";
      return;
    }
    const tappedBuilding = buildingActions.find(item => item.mesh === pickedMesh);
    const tappedNpc = npcs.find(item => item.mesh === pickedMesh);
    const center = zones[currentZoneKey];
    if (tappedBuilding) {
      setMoveTarget(new BABYLON.Vector3(tappedBuilding.exitX, 0.9, tappedBuilding.exitZ));
      return;
    }
    if (tappedNpc) {
      const dx = player.position.x - tappedNpc.x;
      const dz = player.position.z - tappedNpc.z;
      const length = Math.max(0.1, Math.hypot(dx, dz));
      setMoveTarget(new BABYLON.Vector3(tappedNpc.x + dx / length * 1.8, 0.9,
        tappedNpc.z + dz / length * 1.8));
      return;
    }
    const point = pick.pickedPoint;
    const tapBounds = center.group === "utama"
      ? { minX: -275, maxX: 275, minZ: -275, maxZ: 275 }
      : { minX: center.x - 23, maxX: center.x + 23, minZ: center.z - 23, maxZ: center.z + 23 };
    setMoveTarget(new BABYLON.Vector3(
      BABYLON.Scalar.Clamp(point.x, tapBounds.minX, tapBounds.maxX),
      0.9,
      BABYLON.Scalar.Clamp(point.z, tapBounds.minZ, tapBounds.maxZ)
    ));
  }
  canvas.addEventListener("pointerup", finishCanvasPointer);
  canvas.addEventListener("pointercancel", event => {
    activePointers.delete(event.pointerId);
    if (!activePointers.size) gesturePinching = false;
  });
  canvas.addEventListener("wheel", event => {
    camera.radius = BABYLON.Scalar.Clamp(
      camera.radius + event.deltaY * 0.035,
      camera.lowerRadiusLimit, camera.upperRadiusLimit
    );
  }, { passive: true });

  // Indeks spatial mengelakkan imbasan semua 2,000+ collider pada setiap langkah avatar.
  // Collider besar dimasukkan ke setiap petak yang disentuh; semakan setempat kekal tepat.
  const COLLISION_CELL_SIZE = 10;
  let collisionGrid = null;
  let collisionGridLength = -1;

  function buildCollisionGrid() {
    const grid = new Map();
    const cellKey = (gx, gz) => gx + "," + gz;
    for (const item of buildingColliders) {
      const minX = Math.floor((item.x - item.halfWidth) / COLLISION_CELL_SIZE);
      const maxX = Math.floor((item.x + item.halfWidth) / COLLISION_CELL_SIZE);
      const minZ = Math.floor((item.z - item.halfDepth) / COLLISION_CELL_SIZE);
      const maxZ = Math.floor((item.z + item.halfDepth) / COLLISION_CELL_SIZE);
      for (let gx = minX; gx <= maxX; gx++) {
        for (let gz = minZ; gz <= maxZ; gz++) {
          const key = cellKey(gx, gz);
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(item);
        }
      }
    }
    collisionGrid = grid;
    collisionGridLength = buildingColliders.length;
  }

  // Laluan Hutan diberi koridor bebas collider supaya batang pokok tidak boleh
  // mengunci pemain walaupun taburan pokok atau indeks collision berubah.
  const forestTrailWorldPoints = [
    [-225, 0], [-225, -45], [-232, -70], [-222, -95], [-240, -122],
    [-234, -148], [-252, -172], [-244, -198], [-260, -222], [-255, -245], [-265, -265]
  ];
  function buildVehicleRoute(target) {
    const portalTarget = Math.hypot(target.x + 265, target.z + 265) <= 18;
    if (!portalTarget) return findWalkPath(player.position,target);
    const route = mainConnectorPaths.hutan.concat(forestTrailWorldPoints.slice(1));
    let nearest=0,best=Infinity;
    route.forEach((p,i)=>{const d=Math.hypot(player.position.x-p[0],player.position.z-p[1]);if(d<best){best=d;nearest=i;}});
    const join=new BABYLON.Vector3(route[nearest][0],0.9,route[nearest][1]);
    let prefix=[];
    if(best>1.5) prefix=findWalkPath(player.position,join);
    if(!prefix.length && best>1.5) return [];
    return prefix.concat(route.slice(nearest+1).map(p=>new BABYLON.Vector3(p[0],0.9,p[1])));
  }
  function vehicleCanOccupy(x,z) {
    const samples=[[0,0],[1.05,2.0],[-1.05,2.0],[1.05,-2.0],[-1.05,-2.0]];
    if (!collisionGrid || collisionGridLength!==buildingColliders.length) buildCollisionGrid();
    for(const [ox,oz] of samples){
      const px=x+ox,pz=z+oz;
      if(!isWalkableArea(px,pz,zones[currentZoneKey].group)) return false;
      // Denai hutan sudah mempunyai koridor bebas halangan untuk kenderaan.
      // Jangan semak semula collider pokok dalam koridor yang memang dikhaskan.
      if(isForestPortalCorridor(px,pz)) continue;
      const gx=Math.floor(px/COLLISION_CELL_SIZE),gz=Math.floor(pz/COLLISION_CELL_SIZE);
      for(let ix=-1;ix<=1;ix++) for(let iz=-1;iz<=1;iz++){
        const nearby=collisionGrid.get((gx+ix)+","+(gz+iz))||[];
        if(nearby.some(item=>Math.abs(px-item.x)<item.halfWidth+.55&&Math.abs(pz-item.z)<item.halfDepth+.55)) return false;
      }
    }
    return true;
  }
  function setVehicleDestination(target) {
    vehiclePath=buildVehicleRoute(target);
    if(!vehiclePath.length){showTemporaryStatus("Kereta tak jumpa laluan selamat ke destinasi itu.",3500);return;}
    showTemporaryStatus("Navigasi kereta aktif · ikut laluan ke destinasi.",2500);
  }

  function distanceToForestTrail(x, z) {
    let nearest = Infinity;
    for (let i = 0; i < forestTrailWorldPoints.length - 1; i++) {
      const a = forestTrailWorldPoints[i], b = forestTrailWorldPoints[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const lengthSq = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / lengthSq));
      nearest = Math.min(nearest, Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz)));
    }
    return nearest;
  }
  function isForestPortalCorridor(x, z) {
    // Termasuk sambungan dari jalan utama (z=0) ke pintu masuk hutan.
    // Laluan ini sengaja boleh dilalui walaupun berada di luar petak hutan.
    return distanceToForestTrail(x, z) <= 6.5 ||
      Math.hypot(x + 265, z + 265) <= 10.5;
  }

  function collidesWithBuilding(x, z) {
    if (isForestPortalCorridor(x, z)) return false;
    if (!collisionGrid || collisionGridLength !== buildingColliders.length) buildCollisionGrid();
    const gx = Math.floor(x / COLLISION_CELL_SIZE);
    const gz = Math.floor(z / COLLISION_CELL_SIZE);
    const nearby = collisionGrid.get(gx + "," + gz);
    if (!nearby) return false;
    return nearby.some(item =>
      Math.abs(x - item.x) < item.halfWidth && Math.abs(z - item.z) < item.halfDepth
    );
  }

  // Kawasan utama dibuka sebagai petak boleh jalan; tanah simpanan di luarnya dikunci.
  // Lorong penghubung mengekalkan sambungan jalan antara Kota dan empat kawasan utama.
  const mainWalkZones = ["kota", "kampung", "ladang", "bazar", "hutan"];
  function isWalkableArea(x, z, group = zones[currentZoneKey].group, zoneKey = currentZoneKey) {
    if (group !== "utama") {
      const zone = zones[zoneKey];
      return x >= zone.x - 24 && x <= zone.x + 24 &&
        z >= zone.z - 24 && z <= zone.z + 24;
    }
    const insideZone = mainWalkZones.some(key => {
      const zone = zones[key];
      return Math.abs(x - zone.x) <= 25 && Math.abs(z - zone.z) <= 25;
    });
    // Hutan sebenar berada di A1–M23, bukan hanya sekitar titik sambungan jalan.
    const insideForestBounds = x >= -275 && x <= -145 && z >= -275 && z <= -45;
    if (insideZone || insideForestBounds || isForestPortalCorridor(x, z)) return true;
    const connectorHalfWidth = 3.5;
    const nearConnector = path => {
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i], b = path[i + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const lengthSq = dx * dx + dz * dz;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / lengthSq));
        const px = a[0] + t * dx, pz = a[1] + t * dz;
        if (Math.hypot(x - px, z - pz) <= connectorHalfWidth) return true;
      }
      return false;
    };
    return Object.values(mainConnectorPaths).some(nearConnector);
  }

  // Cari titik masuk/keluar yang benar-benar bebas daripada collider dan sempadan map.
  function findSafeWalkPosition(x, z, zoneKey) {
    const zone = zones[zoneKey];
    if (!zone) return null;
    const minX = zone.group === "utama" ? -275 : zone.x - 24;
    const maxX = zone.group === "utama" ? 275 : zone.x + 24;
    const minZ = zone.group === "utama" ? -275 : zone.z - 24;
    const maxZ = zone.group === "utama" ? 275 : zone.z + 24;
    const isFree = (px, pz) => isWalkableArea(px, pz, zone.group, zoneKey) && !collidesWithBuilding(px, pz);
    if (isFree(x, z)) return new BABYLON.Vector3(x, 0.9, z);
    const step = 0.75;
    for (let ring = 1; ring <= 16; ring++) {
      let best = null;
      let bestDistance = Infinity;
      for (let dz = -ring; dz <= ring; dz++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
          const px = x + dx * step;
          const pz = z + dz * step;
          if (!isFree(px, pz)) continue;
          const distance = Math.hypot(px - x, pz - z);
          if (distance < bestDistance) {
            best = new BABYLON.Vector3(px, 0.9, pz);
            bestDistance = distance;
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  // Grid halangan kekal bagi setiap map; cache elak bina semula grid pada setiap tap.
  const walkGridCache = new Map();
  // A* mencari laluan di sekeliling bangunan, bukan menolak avatar ke dinding.
  function findWalkPath(start, target) {
    const zone = zones[currentZoneKey];
    const minX = zone.group === "utama" ? -275 : zone.x - 24;
    const maxX = zone.group === "utama" ? 275 : zone.x + 24;
    const minZ = zone.group === "utama" ? -275 : zone.z - 24;
    const maxZ = zone.group === "utama" ? 275 : zone.z + 24;
    const cell = 1.5;
    const cols = Math.floor((maxX - minX) / cell) + 1;
    const rows = Math.floor((maxZ - minZ) / cell) + 1;
    const total = cols * rows;
    const toId = (x, z) => z * cols + x;
    const worldX = x => minX + x * cell;
    const worldZ = z => minZ + z * cell;
    const clampCell = (value, max) => Math.max(0, Math.min(max - 1, value));
    const toCell = (x, z) => ({
      x: clampCell(Math.round((x - minX) / cell), cols),
      z: clampCell(Math.round((z - minZ) / cell), rows)
    });
    const cacheKey = zone.group;
    let blocked = walkGridCache.get(cacheKey);
    if (!blocked) {
      blocked = new Uint8Array(total);
      for (let z = 0; z < rows; z++) {
        for (let x = 0; x < cols; x++) {
          if (!isWalkableArea(worldX(x), worldZ(z), zone.group) ||
              collidesWithBuilding(worldX(x), worldZ(z))) blocked[toId(x, z)] = 1;
        }
      }
      walkGridCache.set(cacheKey, blocked);
    }
    // Jika sasaran berada di tanah simpanan, pilih sempadan boleh jalan yang paling hampir.
    const nearestFree = point => {
      const c = toCell(point.x, point.z);
      if (!blocked[toId(c.x, c.z)]) return c;
      let best = null, bestDistance = Infinity;
      for (let z = 0; z < rows; z++) {
        for (let x = 0; x < cols; x++) {
          if (blocked[toId(x, z)]) continue;
          const distance = (worldX(x) - point.x) ** 2 + (worldZ(z) - point.z) ** 2;
          if (distance < bestDistance) {
            bestDistance = distance;
            best = { x, z };
          }
        }
      }
      return best;
    };
    // Sambungkan kedudukan sebenar avatar kepada grid melalui laluan lurus yang bebas.
    // Sel grid terdekat mungkin berada di seberang collider walaupun avatar sendiri tidak tersekat.
    const startCellOrigin = toCell(start.x, start.z);
    const startCellClear = cellPoint => {
      const end = { x: worldX(cellPoint.x), z: worldZ(cellPoint.z) };
      const distance = Math.hypot(end.x - start.x, end.z - start.z);
      const samples = Math.max(2, Math.ceil(distance / 0.35));
      for (let i = 1; i <= samples; i++) {
        const t = i / samples;
        const x = start.x + (end.x - start.x) * t;
        const z = start.z + (end.z - start.z) * t;
        if (!isWalkableArea(x, z, zone.group) || collidesWithBuilding(x, z)) return false;
      }
      return true;
    };
    let startCell = null, startCellDistance = Infinity;
    for (let ring = 0; ring <= 6; ring++) {
      for (let dz = -ring; dz <= ring; dz++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
          const x = startCellOrigin.x + dx, z = startCellOrigin.z + dz;
          if (x < 0 || x >= cols || z < 0 || z >= rows) continue;
          const id = toId(x, z);
          if (blocked[id]) continue;
          const candidate = { x, z };
          const distance = (worldX(x) - start.x) ** 2 + (worldZ(z) - start.z) ** 2;
          if (distance < startCellDistance && startCellClear(candidate)) {
            startCell = candidate;
            startCellDistance = distance;
          }
        }
      }
      if (startCell) break;
    }
    if (!startCell) return [];
    const startId = toId(startCell.x, startCell.z);
    // Cari sempadan paling hampir yang benar-benar boleh dicapai dari kedudukan avatar.
    // Ini elak avatar berhenti terus jika sasaran dipisahkan oleh halangan atau kawasan tertutup.
    const reachable = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0, tail = 0, goalId = startId, bestDistance = Infinity;
    queue[tail++] = startId;
    reachable[startId] = 1;
    while (head < tail) {
      const id = queue[head++];
      const x = id % cols, z = Math.floor(id / cols);
      const distance = (worldX(x) - target.x) ** 2 + (worldZ(z) - target.z) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        goalId = id;
      }
      for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) {
        const nx = x + dx, nz = z + dz;
        if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue;
        const nextId = toId(nx, nz);
        if (blocked[nextId] || reachable[nextId]) continue;
        if (dx && dz && (blocked[toId(x + dx, z)] || blocked[toId(x, z + dz)])) continue;
        reachable[nextId] = 1;
        queue[tail++] = nextId;
      }
    }
    const goalCell = { x: goalId % cols, z: Math.floor(goalId / cols) };
    if (startId === goalId) return [new BABYLON.Vector3(worldX(goalCell.x), 0.9, worldZ(goalCell.z))];
    const g = new Float32Array(total); g.fill(Infinity); g[startId] = 0;
    const parent = new Int32Array(total); parent.fill(-1);
    const closed = new Uint8Array(total);
    const heap = [];
    const heuristic = (x, z) => {
      const dx = Math.abs(x - goalCell.x), dz = Math.abs(z - goalCell.z);
      return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
    };
    const push = node => {
      heap.push(node);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p].f <= node.f) break;
        heap[i] = heap[p]; i = p;
      }
      heap[i] = node;
    };
    const pop = () => {
      const first = heap[0], last = heap.pop();
      if (heap.length) {
        let i = 0;
        while (true) {
          let child = i * 2 + 1;
          if (child >= heap.length) break;
          if (child + 1 < heap.length && heap[child + 1].f < heap[child].f) child++;
          if (heap[child].f >= last.f) break;
          heap[i] = heap[child]; i = child;
        }
        heap[i] = last;
      }
      return first;
    };
    push({ id: startId, x: startCell.x, z: startCell.z, f: heuristic(startCell.x, startCell.z) });
    const dirs = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]];
    let found = false, visits = 0;
    while (heap.length && visits < total) {
      const current = pop();
      if (closed[current.id]) continue;
      closed[current.id] = 1; visits++;
      if (current.id === goalId) { found = true; break; }
      for (const [dx, dz, cost] of dirs) {
        const nx = current.x + dx, nz = current.z + dz;
        if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue;
        const id = toId(nx, nz);
        if (blocked[id] || closed[id]) continue;
        if (dx && dz && (blocked[toId(current.x + dx, current.z)] || blocked[toId(current.x, current.z + dz)])) continue;
        const score = g[current.id] + cost;
        if (score >= g[id]) continue;
        g[id] = score; parent[id] = current.id;
        push({ id, x: nx, z: nz, f: score + heuristic(nx, nz) });
      }
    }
    if (!found) return [];
    const points = [];
    for (let id = goalId; id !== startId && id !== -1; id = parent[id]) {
      const x = id % cols, z = Math.floor(id / cols);
      points.push(new BABYLON.Vector3(worldX(x), 0.9, worldZ(z)));
    }
    points.reverse();
    // Sertakan sel mula A* supaya laluan avatar tidak memotong bucu collider
    // apabila kedudukan sebenar avatar tidak tepat di tengah sel grid.
    points.unshift(new BABYLON.Vector3(worldX(startCell.x), 0.9, worldZ(startCell.z)));
    // Tamatkan laluan pada petak bebas; jangan paksa avatar masuk ke titik sasaran yang terhalang.
    // Ringkaskan laluan dengan melangkau titik yang masih boleh dicapai terus.
    const clearLine = (a, b) => {
      const distance = Math.hypot(b.x - a.x, b.z - a.z);
      const samples = Math.max(2, Math.ceil(distance / 0.45));
      for (let i = 1; i < samples; i++) {
        const t = i / samples;
        const x = a.x + (b.x - a.x) * t;
        const z = a.z + (b.z - a.z) * t;
        if (!isWalkableArea(x, z, zone.group) || collidesWithBuilding(x, z)) return false;
      }
      return true;
    };
    const smooth = [];
    let anchor = start;
    let index = 0;
    while (index < points.length) {
      if (!clearLine(anchor, points[index])) {
        // Laluan A* asal lebih selamat daripada membatalkan navigasi sepenuhnya.
        return points;
      }
      let farthest = index;
      for (let j = index + 1; j < points.length; j++) {
        if (!clearLine(anchor, points[j])) break;
        farthest = j;
      }
      smooth.push(points[farthest]);
      anchor = points[farthest];
      index = farthest + 1;
    }
    return smooth;
  }

  function setMoveTarget(target) {
    moveTarget = target;
    // Perjalanan jauh ke portal Jeti guna jalan sambungan dan denai hutan sedia ada.
    // Elak carian grid seluruh peta untuk destinasi portal pada telefon.
    const isForestPortalTarget = Math.hypot(target.x + 265, target.z + 265) <= 18;
    movePath = currentInterior ? [] : isForestPortalTarget
      ? buildVehicleRoute(target)
      : findWalkPath(player.position, target);
    if (!movePath.length) {
      moveTarget = null;
      showTemporaryStatus("Laluan belum dapat dicapai dari lokasi sekarang.", 3500);
    } else {
      showTemporaryStatus("Avatar sedang menuju lokasi yang ditap.", 1800);
    }
  }

  applyActiveMap();
  const walkSpeed = 10.0; // kelajuan larian dinaikkan untuk perjalanan jauh.
  let avatarWalkTime = 0;
  const avatarBaseY = 0.9;
  engine.runRenderLoop(() => {
    const deltaSeconds = Math.min(engine.getDeltaTime() / 1000, 0.05);
    const step = walkSpeed * deltaSeconds;
    if (isDriving) {
      if(vehiclePath.length){
        const waypoint=vehiclePath[0];
        const dx=waypoint.x-player.position.x,dz=waypoint.z-player.position.z;
        const distance=Math.hypot(dx,dz);
        if(distance<0.65) vehiclePath.shift();
        else {
          const amount=Math.min(13.5*deltaSeconds,distance);
          const nx=player.position.x+dx/distance*amount;
          const nz=player.position.z+dz/distance*amount;
          if(vehicleCanOccupy(nx,nz)){
            player.position.x=nx;player.position.z=nz;
            testCar.setRotation(Math.atan2(dx,dz));
          } else {
            vehiclePath=[];
            showTemporaryStatus("Kereta berhenti: laluan sempit atau ada halangan.",3500);
          }
        }
      }
      testCar.setPosition(player.position.x,player.position.z);
    } else {
    let movementStep = step;
    let x = 0;
    let z = 0;
    if (keys.w || keys.arrowup) z -= 1;
    if (keys.s || keys.arrowdown) z += 1;
    if (keys.a || keys.arrowleft) x -= 1;
    if (keys.d || keys.arrowright) x += 1;
    const manualInput = x !== 0 || z !== 0;
    if (!manualInput && moveTarget && movePath.length) {
      const waypoint = movePath[0];
      const dx = waypoint.x - player.position.x;
      const dz = waypoint.z - player.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.06) {
        movePath.shift();
        if (!movePath.length) moveTarget = null;
      } else {
        x = dx / distance;
        z = dz / distance;
        // Sampai tepat ke waypoint; elak potong selekoh apabila waypoint ditinggalkan terlalu awal.
        movementStep = Math.min(step, distance);
      }
    }
    if (manualInput) {
      movePath = [];
      moveTarget = null;
    }
    const isMoving = !!(x || z);
    if (isMoving) {
      const length = Math.hypot(x, z);
      x /= Math.max(1, length);
      z /= Math.max(1, length);
      const nextX = player.position.x + x * movementStep;
      const nextZ = player.position.z + z * movementStep;
      if (currentInterior || (isWalkableArea(nextX, player.position.z, zones[currentZoneKey].group) &&
          !collidesWithBuilding(nextX, player.position.z))) player.position.x = nextX;
      if (currentInterior || (isWalkableArea(player.position.x, nextZ, zones[currentZoneKey].group) &&
          !collidesWithBuilding(player.position.x, nextZ))) player.position.z = nextZ;
      player.rotation.y = Math.atan2(x, z);
    }
    if (isMoving) {
      avatarWalkTime += deltaSeconds * 11.5;
      const swing = Math.sin(avatarWalkTime) * 0.62;
      avatarLimbs.legs[0].rotation.x = swing;
      avatarLimbs.legs[1].rotation.x = -swing;
      avatarLimbs.arms[0].rotation.x = -swing * 0.82;
      avatarLimbs.arms[1].rotation.x = swing * 0.82;
      player.position.y = avatarBaseY + Math.abs(Math.sin(avatarWalkTime * 2)) * 0.045;
    } else {
      avatarLimbs.legs.forEach(pivot => pivot.rotation.x *= 0.72);
      avatarLimbs.arms.forEach(pivot => pivot.rotation.x *= 0.72);
      player.position.y += (avatarBaseY - player.position.y) * Math.min(1, deltaSeconds * 12);
    }
    }
    const movementZone = zones[currentZoneKey];
    if (movementZone.group === "utama") {
      currentZoneName = zones[nearestZoneKeyAt(player.position.x, player.position.z)].name;
    } else {
      currentZoneName = movementZone.name;
    }
    if (currentInterior) {
      player.position.x = BABYLON.Scalar.Clamp(player.position.x, currentInterior.x - 3.35, currentInterior.x + 3.35);
      player.position.z = BABYLON.Scalar.Clamp(player.position.z, currentInterior.z - 3.0, currentInterior.z + 2.7);
    } else if (movementZone.group === "utama") {
      player.position.x = BABYLON.Scalar.Clamp(player.position.x, -275, 275);
      player.position.z = BABYLON.Scalar.Clamp(player.position.z, -275, 275);
    } else {
      player.position.x = BABYLON.Scalar.Clamp(player.position.x, movementZone.x - 24, movementZone.x + 24);
      player.position.z = BABYLON.Scalar.Clamp(player.position.z, movementZone.z - 24, movementZone.z + 24);
    }
    refreshMapLabels();
    camera.target.copyFrom(player.position);
    camera.target.addInPlace(cameraPanOffset);
    camera.target.y += isDriving ? 1.0 : 0.5;
    const nearCar=!isDriving&&Math.hypot(player.position.x-testCar.root.position.x,player.position.z-testCar.root.position.z)<5.2;
    vehicleButton.style.display=(isDriving||nearCar)?"block":"none";
    vehicleButton.textContent=isDriving?"KELUAR KERETA":"MASUK KERETA";
    nearbyNpc = currentInterior ? null : npcs.find(npc =>
      Math.hypot(player.position.x - npc.x, player.position.z - npc.z) < 3.2
    ) || null;
    nearbyAction = currentInterior ? null : buildingActions.find(item =>
      Math.hypot(player.position.x - item.x, player.position.z - item.z) < item.radius
    ) || null;
    interactButton.style.display = nearbyNpc || nearbyAction ? "block" : "none";
    interactButton.textContent = nearbyNpc ? "BORAK: " + nearbyNpc.name.toUpperCase() :
      nearbyAction && nearbyAction.type === "food" ? "PILIH GERAI" : "MASUK / INTERAKSI";
    const portalAreaKey = zones[currentZoneKey].group === "utama" ? currentAreaKey() : currentZoneKey;
    const availablePortals = currentInterior ? [] : (portals[portalAreaKey.toUpperCase()] || []);
    const activeZone = zones[portalAreaKey];
    nearbyPortal = availablePortals.find(portal =>
      Math.hypot(
        player.position.x - (activeZone.x + portal.x),
        player.position.z - (activeZone.z + portal.z)
      ) < 4.5
    ) || null;
    if (enterButton) {
      enterButton.textContent = nearbyPortal ? nearbyPortal.label : "ENTER";
      enterButton.classList.toggle("visible", !!nearbyPortal);
      enterButton.setAttribute("aria-hidden", nearbyPortal ? "false" : "true");
    }
    if (!currentInterior && Date.now() >= statusNoticeUntil) status.textContent = "MAP: " + currentZoneName + " · Kawasan berasingan";
    scene.render();
  });

  window.addEventListener("resize", () => engine.resize());
  status.textContent = "Dunia sedia. Sentuh lokasi untuk bergerak.";
})();