(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const status = document.getElementById("status");
  const joystick = document.getElementById("joystick");
  const stick = document.getElementById("joystick-stick");
  window.addEventListener("error", event => {
    if (status) status.textContent = "Ralat game: " + (event.message || "fungsi 3D gagal");
  });
  window.addEventListener("unhandledrejection", () => {
    if (status) status.textContent = "Ralat semasa menjalankan dunia 3D.";
  });
  if (!window.BABYLON) {
    status.textContent = "Enjin 3D gagal dimuatkan. Semak sambungan internet.";
    return;
  }

  let engine;
  try {
    engine = new BABYLON.Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
  } catch (error) {
    joystick.style.display = "grid";
    status.textContent = "Telefon tidak dapat memulakan grafik 3D. Cuba buka game melalui Chrome.";
    console.error("Babylon engine error:", error);
    return;
  }
  const scene = new BABYLON.Scene(engine);
  scene.clearColor = new BABYLON.Color4(0.55, 0.76, 0.91, 1);

  const camera = new BABYLON.ArcRotateCamera(
    "camera", -Math.PI / 4, 1.02, 42,
    new BABYLON.Vector3(0, 1, 0), scene
  );
  camera.lowerRadiusLimit = 22;
  camera.upperRadiusLimit = 105;
  camera.radius = 58;
  camera.lowerBetaLimit = 1.02;
  camera.upperBetaLimit = 1.02;
  camera.inputs.clear();

  const light = new BABYLON.HemisphericLight("sun", new BABYLON.Vector3(0, 1, 0), scene);
  light.intensity = 0.9;

  const ground = BABYLON.MeshBuilder.CreateGround("world-ground", { width: 190, height: 190 }, scene);
  ground.isVisible = false; // Tapak asas dunia; daerah utama dipaparkan bersama.
  const grass = new BABYLON.StandardMaterial("grass", scene);
  grass.diffuseColor = new BABYLON.Color3(0.28, 0.52, 0.25);
  ground.material = grass;
  const zones = {
    kota: { name: "KOTA", x: 0, z: 0, group: "utama" },
    kampung: { name: "KAMPUNG", x: 0, z: -58, group: "utama" },
    ladang: { name: "LADANG", x: 0, z: 58, group: "utama" },
    bazar: { name: "BAZAR MAKAN-MAKAN", x: 58, z: 0, group: "utama" },
    hutan: { name: "HUTAN", x: -58, z: 0, group: "utama" },
    airterjun: { name: "AIR TERJUN & REKREASI", x: 250, z: 0, group: "portal" },
    pasarbesar: { name: "PASAR BESAR", x: 320, z: 0, group: "portal" },
    pelabuhanikan: { name: "PELABUHAN IKAN", x: 390, z: 0, group: "portal" },
    jetisungai: { name: "JETI SUNGAI", x: 460, z: 0, group: "portal" }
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
  function makeRoad(name, x, z, width, depth, color, y = 0.06) {
    const road = BABYLON.MeshBuilder.CreateGround(name, { width, height: depth }, scene);
    road.position.set(x, y, z);
    const mat = new BABYLON.StandardMaterial(name + "-mat", scene);
    mat.diffuseColor = color;
    road.material = mat;
  }
  const asphalt = new BABYLON.Color3(0.20, 0.21, 0.22);
  const pavement = new BABYLON.Color3(0.66, 0.65, 0.59);
  const alleyRoad = new BABYLON.Color3(0.28, 0.29, 0.29);
  // Jalan utama bersilang, cukup lebar untuk kenderaan NPC.
  makeRoad("kota-main-road-east-west", 0, 0, 50, 10, asphalt, 0.065);
  makeRoad("kota-main-road-north-south", 0, 0, 10, 50, asphalt, 0.067);
  // Kaki lima di kedua-dua sisi jalan utama.
  makeRoad("kaki-lima-utara", 0, -6.5, 50, 3, pavement, 0.075);
  makeRoad("kaki-lima-selatan", 0, 6.5, 50, 3, pavement, 0.076);
  makeRoad("kaki-lima-timur", 6.5, 0, 3, 50, pavement, 0.077);
  makeRoad("kaki-lima-barat", -6.5, 0, 3, 50, pavement, 0.078);
  // Lorong sisi dan lorong servis antara blok kedai.
  [-15, 15].forEach((z, i) => makeRoad("lorong-kedai-" + i, 0, z, 50, 4, alleyRoad, 0.068));
  [-15, 15].forEach((x, i) => makeRoad("lorong-sisi-" + i, x, 0, 4, 50, alleyRoad, 0.069));

  // Jalan penghubung antara daerah dalam satu map utama.
  const zonePath = new BABYLON.Color3(0.42, 0.39, 0.31);
  makeRoad("jalan-kota-kampung", 0, -32, 5, 26, zonePath, 0.071);
  makeRoad("jalan-kota-ladang", 0, 32, 5, 26, zonePath, 0.071);
  makeRoad("jalan-kota-bazar", 32, 0, 26, 5, zonePath, 0.071);
  makeRoad("jalan-kota-hutan", -32, 0, 26, 5, zonePath, 0.071);

  const player = BABYLON.MeshBuilder.CreateBox("player", { width: 0.8, height: 1.8, depth: 0.6 }, scene);
  player.position.y = 0.9;
  const playerMat = new BABYLON.StandardMaterial("playerMat", scene);
  playerMat.diffuseColor = new BABYLON.Color3(0.85, 0.16, 0.12);
  player.material = playerMat;

  const head = BABYLON.MeshBuilder.CreateSphere("head", { diameter: 0.55 }, scene);
  head.parent = player;
  head.position.y = 0.95;
  const headMat = new BABYLON.StandardMaterial("headMat", scene);
  headMat.diffuseColor = new BABYLON.Color3(0.88, 0.68, 0.5);
  head.material = headMat;

  const buildingColliders = [];
  const buildingActions = [];
  function makeBuilding(name, x, z, color, label, width = 4, height = 3, depth = 4, actionType = "public") {
    const building = BABYLON.MeshBuilder.CreateBox(name, { width, height, depth }, scene);
    building.position.set(x, height / 2, z);
    buildingColliders.push({ x, z, halfWidth: width / 2 + 0.55, halfDepth: depth / 2 + 0.55 });
    const action = { name: label, x, z, exitX: x, exitZ: z - depth / 2 - 3.8, radius: Math.max(width, depth) / 2 + 2.8, type: actionType, mesh: building, visuals: [building] };
    const material = new BABYLON.StandardMaterial(name + "Mat", scene);
    material.diffuseColor = color;
    building.material = material;
    const sign = BABYLON.MeshBuilder.CreateBox(name + "Sign", { width: 2.8, height: 0.55, depth: 0.12 }, scene);
    sign.position.set(x, height * 0.78, z - depth / 2 - 0.06);
    const signMat = new BABYLON.StandardMaterial(name + "SignMat", scene);
    signMat.diffuseColor = new BABYLON.Color3(0.98, 0.82, 0.22);
    sign.material = signMat;
    const plane = BABYLON.MeshBuilder.CreatePlane(name + "Text", { width: 2.5, height: 0.4 }, scene);
    plane.position.set(x, height * 0.78, z - depth / 2 - 0.14);
    const texture = new BABYLON.DynamicTexture(name + "Texture", { width: 512, height: 128 }, scene);
    texture.drawText(label, null, 88, "bold 64px Arial", "#202020", "transparent", true);
    const textMat = new BABYLON.StandardMaterial(name + "TextMat", scene);
    textMat.diffuseTexture = texture;
    textMat.emissiveColor = new BABYLON.Color3(1, 1, 1);
    plane.material = textMat;
    action.visuals.push(sign, plane);
    buildingActions.push(action);
  }

  // Kota: bangunan rendah, lebar dan lot rumah kedai berderet.
  makeBuilding("city-hall", -18, -20, new BABYLON.Color3(0.38, 0.40, 0.48), "DEWAN KOTA", 9, 5, 7);
  makeBuilding("city-office", 18, -20, new BABYLON.Color3(0.42, 0.45, 0.52), "PEJABAT", 9, 5, 7);
  makeBuilding("city-shop-nw-1", -18, -11, new BABYLON.Color3(0.65, 0.25, 0.16), "KEDAI 1", 6, 4.2, 5);
  makeBuilding("city-shop-nw-2", -9, -11, new BABYLON.Color3(0.68, 0.48, 0.20), "KEDAI 2", 6, 4.2, 5);
  makeBuilding("city-shop-ne-1", 9, -11, new BABYLON.Color3(0.25, 0.42, 0.62), "KEDAI 3", 6, 4.2, 5);
  makeBuilding("city-shop-ne-2", 18, -11, new BABYLON.Color3(0.58, 0.32, 0.20), "KEDAI 4", 6, 4.2, 5);
  makeBuilding("city-shop-sw-1", -18, 11, new BABYLON.Color3(0.55, 0.30, 0.22), "KEDAI 5", 6, 4.2, 5);
  makeBuilding("city-shop-sw-2", -9, 11, new BABYLON.Color3(0.68, 0.52, 0.24), "KEDAI 6", 6, 4.2, 5);
  makeBuilding("city-shop-se-1", 9, 11, new BABYLON.Color3(0.26, 0.46, 0.57), "KEDAI 7", 6, 4.2, 5);
  makeBuilding("city-shop-se-2", 18, 11, new BABYLON.Color3(0.63, 0.35, 0.18), "KEDAI 8", 6, 4.2, 5);

  // Setiap kawasan diberi mercu tanda dan warna suasana tersendiri.
  makeBuilding("market-hall", 58, -7, new BABYLON.Color3(0.25, 0.42, 0.72), "BAZAR MAKAN", 8, 4, 6);
  makeBuilding("market-stall", 65, 8, new BABYLON.Color3(0.72, 0.42, 0.18), "GERAI", 5, 3, 5, "food");
  // Food bazaar: deretan gerai kecil tepi jalan.
  const bazaarStalls = [
    { x: 51, z: 13, label: "BURGER" },
    { x: 58, z: 13, label: "SATAY" },
    { x: 65, z: 13, label: "NASI LEMAK" },
    { x: 72, z: 13, label: "MINUMAN" }
  ];
  bazaarStalls.forEach((stall, i) => {
    makeBuilding("bazaar-stall-" + i, stall.x, stall.z,
      [new BABYLON.Color3(0.65,0.22,0.16), new BABYLON.Color3(0.72,0.48,0.16),
       new BABYLON.Color3(0.30,0.48,0.28), new BABYLON.Color3(0.22,0.40,0.62)][i],
      stall.label, 4.2, 2.7, 3.6, "food");
  });
  makeBuilding("village-house", -5, -58, new BABYLON.Color3(0.62, 0.42, 0.22), "RUMAH", 5, 3, 5);
  makeBuilding("village-house-2", 8, -65, new BABYLON.Color3(0.58, 0.36, 0.20), "KAMPUNG", 5, 3, 5);
  makeBuilding("farm-shed", 5, 58, new BABYLON.Color3(0.42, 0.55, 0.24), "LADANG", 7, 3, 6);
  makeBuilding("forest-shelter", -58, 5, new BABYLON.Color3(0.40, 0.34, 0.24), "PONDOK HUTAN", 7, 3.2, 6);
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
  }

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
      width: 4.9, height: 0.18, depth: 4.2
    }, scene);
    roof.position.set(x, 3.05, z);
    const roofMat = new BABYLON.StandardMaterial(name + "-roof-mat", scene);
    roofMat.diffuseColor = color;
    roof.material = roofMat;
    [[-2.2,-1.8],[2.2,-1.8],[-2.2,1.8],[2.2,1.8]].forEach((offset, i) => {
      const post = BABYLON.MeshBuilder.CreateCylinder(name + "-post-" + i, {
        height: 2.9, diameter: 0.13, tessellation: 6
      }, scene);
      post.position.set(x + offset[0], 1.45, z + offset[1]);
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
  makeTree("kampung-tree-1", -16, -69, 1.15);
  makeTree("kampung-tree-2", 16, -53, 1.05);
  makeTree("kampung-tree-3", -15, -45, 0.95);
  makeTree("kampung-tree-4", 18, -70, 1.1);

  // LADANG: batas tanaman tersusun dalam barisan.
  [-13, -10, 12, 15].forEach((x, row) => {
    makeCropRow("farm-crop-row-" + row, x, 45, 9, 1.15);
    makeCropRow("farm-crop-row-" + row + "-b", x, 69, 9, 1.15);
  });
  const farmPath = BABYLON.MeshBuilder.CreateGround("farm-middle-path", {
    width: 5, height: 25
  }, scene);
  farmPath.position.set(0, 0.055, 57);
  const farmPathMat = new BABYLON.StandardMaterial("farm-middle-path-mat", scene);
  farmPathMat.diffuseColor = new BABYLON.Color3(0.55, 0.43, 0.27);
  farmPath.material = farmPathMat;

  // LADANG: rumpun pisang dan pokok kelapa.
  function makeBananaPlant(name, x, z, scale = 1) {
    const stem = BABYLON.MeshBuilder.CreateCylinder(name+"-stem",{height:2.5*scale,diameterTop:0.22*scale,diameterBottom:0.34*scale,tessellation:7},scene);
    stem.position.set(x,1.25*scale,z);
    const sm = new BABYLON.StandardMaterial(name+"-stem-mat",scene); sm.diffuseColor=new BABYLON.Color3(0.36,0.48,0.20); stem.material=sm;
    for(let i=0;i<6;i++){const leaf=BABYLON.MeshBuilder.CreateSphere(name+"-leaf-"+i,{diameter:2,segments:5},scene);leaf.scaling.set(1.35,0.12,0.38);const a=i*Math.PI/3;leaf.position.set(x+Math.cos(a)*0.8*scale,2.45*scale,z+Math.sin(a)*0.8*scale);leaf.rotation.y=-a;const m=new BABYLON.StandardMaterial(name+"-leaf-mat-"+i,scene);m.diffuseColor=new BABYLON.Color3(0.18,0.46,0.13);leaf.material=m;}
  }
  function makeCoconutPalm(name,x,z,scale=1){
    const trunk=BABYLON.MeshBuilder.CreateCylinder(name+"-trunk",{height:5.5*scale,diameterTop:0.25*scale,diameterBottom:0.45*scale,tessellation:7},scene);trunk.position.set(x,2.75*scale,z);const tm=new BABYLON.StandardMaterial(name+"-trunk-mat",scene);tm.diffuseColor=new BABYLON.Color3(0.43,0.29,0.16);trunk.material=tm;
    for(let i=0;i<7;i++){const frond=BABYLON.MeshBuilder.CreateSphere(name+"-frond-"+i,{diameter:3.4*scale,segments:5},scene);frond.scaling.set(1.3,0.1,0.28);const a=i*Math.PI*2/7;frond.position.set(x+Math.cos(a)*1.2*scale,5.25*scale,z+Math.sin(a)*1.2*scale);frond.rotation.y=-a;const fm=new BABYLON.StandardMaterial(name+"-frond-mat-"+i,scene);fm.diffuseColor=new BABYLON.Color3(0.13,0.39,0.16);frond.material=fm;}
  }
  [[-38,48],[-32,48],[-26,48],[28,48],[34,48],[40,48],[-38,72],[-32,72],[-26,72],[28,72],[34,72],[40,72]].forEach((p,i)=>makeBananaPlant("pisang-"+i,p[0],p[1],0.8));
  [[-44,58],[45,58],[-44,78],[45,78]].forEach((p,i)=>makeCoconutPalm("kelapa-"+i,p[0],p[1],0.82));

  // HUTAN SIMPANAN: sengaja belum diteroka untuk pengembangan masa depan.
  [[-82,-76],[-68,-78],[-52,-80],[-35,-76],[-82,-58],[-68,-58],[-48,-58],[-82,-38],[-68,-35],[-48,-39],[-35,-54],[-80,-18],[-66,-16],[-48,-20],[-82,4],[-68,10],[-48,18],[-82,30],[-68,35],[-48,42],[-80,62],[-62,70]].forEach((p,i)=>makeTree("hutan-simpan-"+i,p[0],p[1],1.05+(i%3)*0.12));
  // Bahagian tengah hutan dibiarkan lapang sebagai tanah simpanan.

  // NPC asas untuk dicapai melalui sistem interaksi umum.
  const npcs = [];
  function makeNpc(name, x, z, color) {
    const body = BABYLON.MeshBuilder.CreateCapsule(name, { height: 1.65, radius: 0.34 }, scene);
    body.position.set(x, 0.83, z);
    const mat = new BABYLON.StandardMaterial(name + "-mat", scene);
    mat.diffuseColor = color;
    body.material = mat;
    npcs.push({ name, x, z, mesh: body });
  }
  makeNpc("npc-peniaga-burger", 51, 9, new BABYLON.Color3(0.92,0.72,0.42));
  makeNpc("npc-pelanggan", 60, 18, new BABYLON.Color3(0.28,0.62,0.82));
  makeNpc("npc-peniaga-minuman", 72, 9, new BABYLON.Color3(0.82,0.34,0.28));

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
    currentInterior = action;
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
    clearInterior();
    action.visuals.forEach(mesh => { mesh.isVisible = true; });
    player.position.set(action.exitX, 0.9, action.exitZ);
    currentInterior = null;
    exitInteriorButton.style.display = "none";
    status.textContent = "Kembali ke luar bangunan.";
  }
  exitInteriorButton.addEventListener("click", leaveBuilding);

  interactButton.addEventListener("click", () => {
    if (nearbyNpc) {
      status.textContent = nearbyNpc.name + ": Hai! Selamat datang di food bazaar. Nak makan atau borak?";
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
    status.textContent = messages[nearbyAction.type] || messages.public;
  });

  const enterButton = document.getElementById("enter-map");
  let currentZoneName = "KOTA";
  let nearbyPortal = null;
  const zoneKeys = Object.keys(zones);
  function nearestZoneKeyAt(x,z){
    let best=zoneKeys[0],dist=Infinity;
    zoneKeys.forEach(key=>{const q=zones[key],d=Math.hypot(x-q.x,z-q.z);if(d<dist){dist=d;best=key;}});
    return best;
  }
  function applyActiveMap() {
    const activeKey=currentZoneName.toLowerCase(), center=zones[activeKey], group=center.group;
    scene.meshes.forEach(mesh=>{
      if(mesh===player||mesh===head||mesh.name==="world-ground"||mesh.name.startsWith("interior-")){mesh.isVisible=mesh.name!=="world-ground";return;}
      mesh.isVisible=zones[nearestZoneKeyAt(mesh.position.x,mesh.position.z)].group===group;
    });
    camera.target.set(center.x,1.4,center.z);
  }
  const portals = {
    KOTA: [
      { x: 22, z: 20, label: "AIR TERJUN & REKREASI", target: "airterjun", spawn: { x: -18, z: 0 } },
      { x: 22, z: -20, label: "PASAR BESAR", target: "pasarbesar", spawn: { x: -18, z: 0 } },
      { x: -22, z: -20, label: "PELABUHAN IKAN", target: "pelabuhanikan", spawn: { x: 18, z: 0 } },
      { x: -22, z: 20, label: "JETI SUNGAI", target: "jetisungai", spawn: { x: 0, z: 18 } }
    ],
    AIRTERJUN: [{ x: -24, z: 0, label: "KEMBALI KE KOTA", target: "kota", spawn: { x: 18, z: 18 } }],
    PASARBESAR: [{ x: -24, z: 0, label: "KEMBALI KE KOTA", target: "kota", spawn: { x: 18, z: -18 } }],
    PELABUHANIKAN: [{ x: 24, z: 0, label: "KEMBALI KE KOTA", target: "kota", spawn: { x: -18, z: -18 } }],
    JETISUNGAI: [{ x: 0, z: 24, label: "KEMBALI KE KOTA", target: "kota", spawn: { x: -18, z: 18 } }]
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
    texture.drawText("➜ " + portal.target.toUpperCase(), null, 88, "bold 58px Arial", "#ffffff", "#14213ddd", true);
    const markerMat = new BABYLON.StandardMaterial("portal-label-mat-" + zoneName + index, scene);
    markerMat.diffuseTexture = texture;
    markerMat.emissiveColor = new BABYLON.Color3(1, 1, 1);
    markerMat.backFaceCulling = false;
    marker.material = markerMat;

    // Papan tanda arah tambahan di sepanjang laluan menuju portal.
    const sideOffset = portal.x !== 0 ? 2.2 : 2.2;
    const signX = center.x + portal.x * 0.55 + (portal.x === 0 ? sideOffset : 0);
    const signZ = center.z + portal.z * 0.55 + (portal.z === 0 ? sideOffset : 0);
    const arrow = portal.x > 0 ? "→" : portal.x < 0 ? "←" : portal.z < 0 ? "↑" : "↓";
    const post = BABYLON.MeshBuilder.CreateCylinder("direction-post-" + zoneName + index, {
      diameter: 0.16, height: 1.8, tessellation: 8
    }, scene);
    post.position.set(signX, 0.9, signZ);
    const postMat = new BABYLON.StandardMaterial("direction-post-mat-" + zoneName + index, scene);
    postMat.diffuseColor = new BABYLON.Color3(0.28, 0.20, 0.12);
    post.material = postMat;

    const board = BABYLON.MeshBuilder.CreateBox("direction-board-" + zoneName + index, {
      width: 3.4, height: 0.82, depth: 0.14
    }, scene);
    board.position.set(signX, 1.85, signZ);
    const boardMat = new BABYLON.StandardMaterial("direction-board-mat-" + zoneName + index, scene);
    boardMat.diffuseColor = new BABYLON.Color3(0.98, 0.82, 0.22);
    board.material = boardMat;

    const boardText = BABYLON.MeshBuilder.CreatePlane("direction-board-text-" + zoneName + index, {
      width: 3.15, height: 0.68
    }, scene);
    boardText.position.set(signX, 1.85, signZ - 0.09);
    boardText.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    const boardTexture = new BABYLON.DynamicTexture("direction-board-texture-" + zoneName + index, {
      width: 512, height: 128
    }, scene);
    boardTexture.drawText(arrow + " " + portal.target.toUpperCase(), null, 88, "bold 58px Arial", "#202020", "transparent", true);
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
  const pool=BABYLON.MeshBuilder.CreateGround("airterjun-pool",{width:25,height:34},scene);pool.position.set(wf.x+2,0.045,wf.z+2);
  const waterMat=new BABYLON.StandardMaterial("airterjun-water-mat",scene);waterMat.diffuseColor=new BABYLON.Color3(0.12,0.48,0.68);waterMat.alpha=0.9;pool.material=waterMat;
  const cliff=BABYLON.MeshBuilder.CreateBox("airterjun-cliff",{width:18,height:8,depth:5},scene);cliff.position.set(wf.x+3,4,wf.z-14);const rockMat=new BABYLON.StandardMaterial("airterjun-rock-mat",scene);rockMat.diffuseColor=new BABYLON.Color3(0.36,0.39,0.34);cliff.material=rockMat;
  const fall=BABYLON.MeshBuilder.CreateBox("airterjun-fall",{width:7,height:7,depth:0.45},scene);fall.position.set(wf.x+3,4.4,wf.z-10.8);fall.material=waterMat;
  [-17,-8,1,10].forEach((x,i)=>{const pad=BABYLON.MeshBuilder.CreateGround("lot-niaga-"+i,{width:7,height:6},scene);pad.position.set(wf.x+x,0.08,wf.z+10);const pm=new BABYLON.StandardMaterial("lot-niaga-mat-"+i,scene);pm.diffuseColor=new BABYLON.Color3(0.72,0.62,0.40);pad.material=pm;});
  // Pasar Besar dan Pelabuhan Ikan ialah lokasi membeli bekalan sahaja.
  makeBuilding("pasar-besar-hall",zones.pasarbesar.x,zones.pasarbesar.z-5,new BABYLON.Color3(0.62,0.42,0.20),"PASAR BESAR",14,5,10);
  makeBuilding("pelabuhan-ikan-hall",zones.pelabuhanikan.x,zones.pelabuhanikan.z-5,new BABYLON.Color3(0.22,0.45,0.58),"BELI IKAN",13,4,9);
  // Jeti Sungai menyediakan lokasi memancing ikan sungai.
  const river=BABYLON.MeshBuilder.CreateGround("jeti-sungai-water",{width:15,height:42},scene);river.position.set(zones.jetisungai.x+8,0.045,zones.jetisungai.z);const rm=new BABYLON.StandardMaterial("jeti-sungai-water-mat",scene);rm.diffuseColor=new BABYLON.Color3(0.12,0.43,0.58);rm.alpha=0.9;river.material=rm;
  const jetty=BABYLON.MeshBuilder.CreateBox("jeti-sungai-platform",{width:5,height:0.35,depth:18},scene);jetty.position.set(zones.jetisungai.x,0.28,zones.jetisungai.z);const jm=new BABYLON.StandardMaterial("jeti-sungai-platform-mat",scene);jm.diffuseColor=new BABYLON.Color3(0.43,0.29,0.16);jetty.material=jm;

  if (enterButton) {
    enterButton.addEventListener("click", () => {
      if (!nearbyPortal) return;
      const destination = zones[nearbyPortal.target];
      if (!destination) return;
      player.position.x = destination.x + nearbyPortal.spawn.x;
      player.position.z = destination.z + nearbyPortal.spawn.z;
      currentZoneName = destination.name;
      applyActiveMap();
      nearbyPortal = null;
      enterButton.classList.remove("visible");
      enterButton.setAttribute("aria-hidden", "true");
    });
  }

  const keys = Object.create(null);
  const joystickAxis = { x: 0, y: 0 };
  let joystickPointer = null;
  const maxTravel = 36;

  function moveJoystick(event) {
    const rect = joystick.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let dx = event.clientX - centerX;
    let dy = event.clientY - centerY;
    const distance = Math.hypot(dx, dy);
    if (distance > maxTravel) {
      dx = dx / distance * maxTravel;
      dy = dy / distance * maxTravel;
    }
    joystickAxis.x = dx / maxTravel;
    joystickAxis.y = dy / maxTravel;
    stick.style.transform = "translate(" + dx + "px, " + dy + "px)";
  }

  joystick.addEventListener("pointerdown", event => {
    event.preventDefault();
    joystickPointer = event.pointerId;
    joystick.setPointerCapture(event.pointerId);
    moveJoystick(event);
  });
  joystick.addEventListener("pointermove", event => {
    if (event.pointerId === joystickPointer) moveJoystick(event);
  });
  function releaseJoystick(event) {
    if (event.pointerId !== joystickPointer) return;
    joystickPointer = null;
    joystickAxis.x = 0;
    joystickAxis.y = 0;
    stick.style.transform = "translate(0, 0)";
  }
  joystick.addEventListener("pointerup", releaseJoystick);
  joystick.addEventListener("pointercancel", releaseJoystick);

  window.addEventListener("keydown", e => { keys[e.key.toLowerCase()] = true; });
  window.addEventListener("keyup", e => { keys[e.key.toLowerCase()] = false; });

  // Paparan mata: peta penuh atau senarai aktiviti, tanpa mini map.
  const viewButton = document.createElement("button");
  viewButton.type = "button";
  viewButton.textContent = "👁️";
  Object.assign(viewButton.style, {
    position: "fixed", top: "58px", right: "14px", zIndex: "40",
    border: "2px solid #fff", borderRadius: "50%", width: "48px", height: "48px",
    background: "#172554", color: "#fff", fontSize: "22px", fontWeight: "900"
  });
  document.getElementById("game-shell").appendChild(viewButton);
  const viewPanel = document.createElement("section");
  Object.assign(viewPanel.style, {
    position: "fixed", top: "116px", right: "12px", zIndex: "39",
    width: "min(310px, calc(100vw - 24px))", maxHeight: "min(62vh, 430px)",
    overflowY: "auto", padding: "14px", border: "2px solid #fff",
    borderRadius: "16px", background: "rgba(15,23,42,.94)", color: "#fff",
    boxShadow: "0 5px 20px #0009", fontFamily: "system-ui,sans-serif"
  });
  document.getElementById("game-shell").appendChild(viewPanel);
  let mapViewOpen = false;
  function renderViewPanel() {
    if (mapViewOpen) {
      const mainPlaces=Object.values(zones).filter(zone=>zone.group==="utama").map(zone=>'<div style="padding:8px;margin:4px 0;border-radius:8px;background:'+(zone.name===currentZoneName?'#854d0e':'#263449')+'"><b>'+zone.name+'</b>'+(zone.name===currentZoneName?' · LOKASI ANDA':'')+'</div>').join("");
      const portalPlaces=Object.values(zones).filter(zone=>zone.group==="portal").map(zone=>'<div style="padding:8px;margin:4px 0;border-radius:8px;background:#263449">🌀 '+zone.name+'</div>').join("");
      const places='<b>DUNIA UTAMA</b>'+mainPlaces+'<hr style="border-color:#64748b"><b>MAP PORTAL</b>'+portalPlaces;
      const localPlaces = buildingActions
        .filter(item => Math.hypot(item.x - zones[currentZoneName.toLowerCase()].x,
          item.z - zones[currentZoneName.toLowerCase()].z) < 30)
        .map(item => '<div style="padding:6px 8px;color:#e5e7eb">📍 ' + item.name + '</div>')
        .join("");
      viewPanel.innerHTML = '<b style="font-size:16px">PETA DUNIA</b>' +
        '<div style="font-size:11px;color:#cbd5e1;margin:4px 0 10px">Daerah utama bersambung dalam satu dunia. Portal membuka map khas yang berasingan.</div>' +
        places + '<hr style="border-color:#64748b"><b>TEMPAT DI ' + currentZoneName + '</b>' +
        (localPlaces || '<div style="padding:8px">Tiada tempat ditanda di sini.</div>');
    } else {
      viewPanel.innerHTML = '<b style="font-size:16px">AKTIVITI</b>' +
        '<div style="font-size:11px;color:#cbd5e1;margin:4px 0 10px">Aktiviti asas untuk diteroka dalam prototaip.</div>' +
        '<div style="padding:10px;margin:6px 0;border-radius:9px;background:#263449">🧭 <b>Teroka ' + currentZoneName + '</b><div style="font-size:12px;color:#cbd5e1">Kenali kawasan dan cari lokasi menarik.</div></div>' +
        '<div style="padding:10px;margin:6px 0;border-radius:9px;background:#263449">🗣️ <b>Berkenalan dengan NPC</b><div style="font-size:12px;color:#cbd5e1">Dekati watak untuk mula berbual.</div></div>' +
        '<div style="padding:10px;margin:6px 0;border-radius:9px;background:#263449">🏠 <b>Masuk bangunan</b><div style="font-size:12px;color:#cbd5e1">Cari pintu dan cuba interaksi.</div></div>' +
        '<div style="padding:10px;margin:6px 0;border-radius:9px;background:#263449">🗺️ <b>Dunia utama</b><div style="font-size:12px;color:#cbd5e1">Kota, Kampung, Ladang Pisang & Kelapa, Bazar dan Hutan.</div></div>' +
        '<div style="padding:10px;margin:6px 0;border-radius:9px;background:#263449">🌀 <b>Map portal</b><div style="font-size:12px;color:#cbd5e1">Air Terjun, Pasar Besar, Pelabuhan Ikan dan Jeti Sungai.</div></div>';
    }
  }
  viewButton.addEventListener("click", () => {
    mapViewOpen = !mapViewOpen;
    viewButton.textContent = mapViewOpen ? "✕" : "👁️";
    renderViewPanel();
    viewPanel.style.display = "block";
  });
  renderViewPanel();

  const activePointers = new Map();
  let pinchStartDistance = 0;
  let pinchStartRadius = camera.radius;
  let moveTarget = null;
  let lastTapTime = 0;
  function pointerDistance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  canvas.addEventListener("pointerdown", event => {
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      pinchStartDistance = pointerDistance(pts[0], pts[1]);
      pinchStartRadius = camera.radius;
      moveTarget = null;
    }
  });
  canvas.addEventListener("pointermove", event => {
    if (!activePointers.has(event.pointerId)) return;
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activePointers.size >= 2) {
      const pts = Array.from(activePointers.values()).slice(0, 2);
      const distance = pointerDistance(pts[0], pts[1]);
      if (pinchStartDistance > 0) {
        camera.radius = BABYLON.Scalar.Clamp(
          pinchStartRadius * pinchStartDistance / Math.max(1, distance), 22, 105
        );
      }
    }
  });
  function finishCanvasPointer(event) {
    if (!activePointers.has(event.pointerId)) return;
    const start = activePointers.get(event.pointerId);
    activePointers.delete(event.pointerId);
    if (activePointers.size || !start) return;
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    if (moved > 14 || currentInterior) return;
    const now = Date.now();
    if (now - lastTapTime < 250) return;
    lastTapTime = now;
    const pick = scene.pick(event.clientX, event.clientY);
    if (!pick || !pick.hit || !pick.pickedPoint) return;
    const pickedMesh = pick.pickedMesh;
    const tappedBuilding = buildingActions.find(item => item.mesh === pickedMesh);
    const tappedNpc = npcs.find(item => item.mesh === pickedMesh);
    const center = zones[currentZoneName.toLowerCase()];
    if (tappedBuilding) {
      moveTarget = new BABYLON.Vector3(tappedBuilding.exitX, 0.9, tappedBuilding.exitZ);
      return;
    }
    if (tappedNpc) {
      const dx = player.position.x - tappedNpc.x;
      const dz = player.position.z - tappedNpc.z;
      const length = Math.max(0.1, Math.hypot(dx, dz));
      moveTarget = new BABYLON.Vector3(tappedNpc.x + dx / length * 1.8, 0.9,
        tappedNpc.z + dz / length * 1.8);
      return;
    }
    const point = pick.pickedPoint;
    moveTarget = new BABYLON.Vector3(
      BABYLON.Scalar.Clamp(point.x, center.x - 23, center.x + 23),
      0.9,
      BABYLON.Scalar.Clamp(point.z, center.z - 23, center.z + 23)
    );
  }
  canvas.addEventListener("pointerup", finishCanvasPointer);
  canvas.addEventListener("pointercancel", event => activePointers.delete(event.pointerId));
  canvas.addEventListener("wheel", event => {
    camera.radius = BABYLON.Scalar.Clamp(camera.radius + event.deltaY * 0.035, 22, 105);
  }, { passive: true });

  function collidesWithBuilding(x, z) {
    return buildingColliders.some(item =>
      Math.abs(x - item.x) < item.halfWidth && Math.abs(z - item.z) < item.halfDepth
    );
  }

  applyActiveMap();
  const speed = 0.12;
  engine.runRenderLoop(() => {
    let x = 0;
    let z = 0;
    if (keys.w || keys.arrowup) z -= 1;
    if (keys.s || keys.arrowdown) z += 1;
    if (keys.a || keys.arrowleft) x -= 1;
    if (keys.d || keys.arrowright) x += 1;
    if (moveTarget) {
      const dx = moveTarget.x - player.position.x;
      const dz = moveTarget.z - player.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.45) moveTarget = null;
      else { x = dx / distance; z = dz / distance; }
    }
    if (x || z) {
      const length = Math.hypot(x, z);
      x /= Math.max(1, length);
      z /= Math.max(1, length);
      const nextX = player.position.x + x * speed;
      const nextZ = player.position.z + z * speed;
      if (currentInterior || !collidesWithBuilding(nextX, player.position.z)) player.position.x = nextX;
      if (currentInterior || !collidesWithBuilding(player.position.x, nextZ)) player.position.z = nextZ;
      player.rotation.y = Math.atan2(x, z);
    }
    const movementZone = zones[currentZoneName.toLowerCase()];
    if (currentInterior) {
      player.position.x = BABYLON.Scalar.Clamp(player.position.x, currentInterior.x - 3.35, currentInterior.x + 3.35);
      player.position.z = BABYLON.Scalar.Clamp(player.position.z, currentInterior.z - 3.0, currentInterior.z + 2.7);
    } else if (movementZone.group === "utama") {
      player.position.x = BABYLON.Scalar.Clamp(player.position.x, -84, 84);
      player.position.z = BABYLON.Scalar.Clamp(player.position.z, -84, 84);
    } else {
      player.position.x = BABYLON.Scalar.Clamp(player.position.x, movementZone.x - 24, movementZone.x + 24);
      player.position.z = BABYLON.Scalar.Clamp(player.position.z, movementZone.z - 24, movementZone.z + 24);
    }
    camera.target.copyFrom(player.position);
    camera.target.y += 0.5;
    nearbyNpc = currentInterior ? null : npcs.find(npc =>
      Math.hypot(player.position.x - npc.x, player.position.z - npc.z) < 3.2
    ) || null;
    nearbyAction = currentInterior ? null : buildingActions.find(item =>
      Math.hypot(player.position.x - item.x, player.position.z - item.z) < item.radius
    ) || null;
    interactButton.style.display = nearbyNpc || nearbyAction ? "block" : "none";
    interactButton.textContent = nearbyNpc ? "BORAK DENGAN NPC" :
      nearbyAction && nearbyAction.type === "food" ? "PILIH GERAI" : "MASUK / INTERAKSI";
    const availablePortals = currentInterior ? [] : (portals[currentZoneName] || []);
    const activeZone = zones[currentZoneName.toLowerCase()];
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
    if (!currentInterior) status.textContent = "MAP: " + currentZoneName + " · Kawasan berasingan";
    if (mapViewOpen) renderViewPanel();
    scene.render();
  });

  window.addEventListener("resize", () => engine.resize());
  status.textContent = "Dunia sedia. Sentuh lokasi untuk bergerak · Cubit skrin untuk zum.";
})();