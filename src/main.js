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
    "camera", -Math.PI / 2, 1.12, 11,
    new BABYLON.Vector3(0, 1, 0), scene
  );
  camera.lowerRadiusLimit = 7;
  camera.upperRadiusLimit = 15;
  camera.lowerBetaLimit = 0.65;
  camera.upperBetaLimit = 1.35;
  camera.attachControl(canvas, true);
  camera.inputs.removeByType("ArcRotateCameraKeyboardMoveInput");

  const light = new BABYLON.HemisphericLight("sun", new BABYLON.Vector3(0, 1, 0), scene);
  light.intensity = 0.9;

  const ground = BABYLON.MeshBuilder.CreateGround("ground", { width: 50, height: 50 }, scene);
  const grass = new BABYLON.StandardMaterial("grass", scene);
  grass.diffuseColor = new BABYLON.Color3(0.28, 0.52, 0.25);
  ground.material = grass;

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

  function makeBuilding(name, x, z, color, label) {
    const building = BABYLON.MeshBuilder.CreateBox(name, { width: 4, height: 3, depth: 4 }, scene);
    building.position.set(x, 1.5, z);
    const material = new BABYLON.StandardMaterial(name + "Mat", scene);
    material.diffuseColor = color;
    building.material = material;
    const sign = BABYLON.MeshBuilder.CreateBox(name + "Sign", { width: 2.8, height: 0.55, depth: 0.12 }, scene);
    sign.position.set(x, 2.25, z - 2.06);
    const signMat = new BABYLON.StandardMaterial(name + "SignMat", scene);
    signMat.diffuseColor = new BABYLON.Color3(0.98, 0.82, 0.22);
    sign.material = signMat;
    const plane = BABYLON.MeshBuilder.CreatePlane(name + "Text", { width: 2.5, height: 0.4 }, scene);
    plane.position.set(x, 2.25, z - 2.14);
    const texture = new BABYLON.DynamicTexture(name + "Texture", { width: 512, height: 128 }, scene);
    texture.drawText(label, null, 88, "bold 64px Arial", "#202020", "transparent", true);
    const textMat = new BABYLON.StandardMaterial(name + "TextMat", scene);
    textMat.diffuseTexture = texture;
    textMat.emissiveColor = new BABYLON.Color3(1, 1, 1);
    plane.material = textMat;
  }

  makeBuilding("market", -7, -7, new BABYLON.Color3(0.25, 0.42, 0.72), "PASAR");
  makeBuilding("warung", 7, -7, new BABYLON.Color3(0.65, 0.25, 0.16), "WARUNG");
  makeBuilding("work", 0, 9, new BABYLON.Color3(0.42, 0.38, 0.3), "TEMPAT KERJA");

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

  const speed = 0.12;
  engine.runRenderLoop(() => {
    let x = -joystickAxis.x;
    let z = -joystickAxis.y;
    if (keys.w || keys.arrowup) z -= 1;
    if (keys.s || keys.arrowdown) z += 1;
    if (keys.a || keys.arrowleft) x -= 1;
    if (keys.d || keys.arrowright) x += 1;
    if (x || z) {
      const length = Math.hypot(x, z);
      x /= Math.max(1, length);
      z /= Math.max(1, length);
      player.position.x += x * speed;
      player.position.z += z * speed;
      player.rotation.y = Math.atan2(x, z);
    }
    player.position.x = BABYLON.Scalar.Clamp(player.position.x, -22, 22);
    player.position.z = BABYLON.Scalar.Clamp(player.position.z, -22, 22);
    camera.target.copyFrom(player.position);
    camera.target.y += 0.5;
    status.textContent = "Watak: " + player.position.x.toFixed(1) + ", " + player.position.z.toFixed(1);
    scene.render();
  });

  window.addEventListener("resize", () => engine.resize());
  status.textContent = "Dunia sedia. Cuba joystick!";
})();