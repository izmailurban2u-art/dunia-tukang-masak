(function () {
  "use strict";
  window.DTM_BUILD_TEST_CAR = function ({ BABYLON, scene }) {
    const root = new BABYLON.TransformNode("premium-test-car-root", scene);
    const mat = (name, color, specular, power = 96, alpha = 1) => {
      const m = new BABYLON.StandardMaterial(name, scene);
      m.diffuseColor = color;
      m.specularColor = specular || new BABYLON.Color3(0.75, 0.78, 0.84);
      m.specularPower = power;
      m.alpha = alpha;
      return m;
    };
    const paint = mat("car-deep-metallic-blue", new BABYLON.Color3(0.025,0.105,0.24), new BABYLON.Color3(0.95,0.98,1), 160);
    const dark = mat("car-gloss-black", new BABYLON.Color3(0.018,0.023,0.03), new BABYLON.Color3(0.55,0.58,0.62), 110);
    const glass = mat("car-tinted-glass", new BABYLON.Color3(0.025,0.075,0.105), new BABYLON.Color3(0.8,0.9,1), 180, 0.78);
    const chrome = mat("car-chrome", new BABYLON.Color3(0.62,0.68,0.73), new BABYLON.Color3(1,1,1), 190);
    const rubber = mat("car-premium-rubber", new BABYLON.Color3(0.018,0.02,0.023), new BABYLON.Color3(0.12,0.12,0.12), 28);
    const rim = mat("car-machined-alloy", new BABYLON.Color3(0.48,0.54,0.60), new BABYLON.Color3(1,1,1), 190);
    const red = mat("car-tail-lamp-red", new BABYLON.Color3(0.72,0.018,0.025), new BABYLON.Color3(1,0.2,0.18), 140);
    red.emissiveColor = new BABYLON.Color3(0.42,0.008,0.012);
    const white = mat("car-led-headlights", new BABYLON.Color3(0.88,0.95,1), new BABYLON.Color3(1,1,1), 180);
    white.emissiveColor = new BABYLON.Color3(0.8,0.88,1);
    const brake = mat("car-red-brake-calipers", new BABYLON.Color3(0.72,0.025,0.025), new BABYLON.Color3(0.6,0.2,0.2), 80);
    const seat = mat("car-cabin-leather", new BABYLON.Color3(0.055,0.065,0.08), new BABYLON.Color3(0.22,0.22,0.24), 55);

    function box(name, w, h, d, x, y, z, material, options = {}) {
      const mesh = BABYLON.MeshBuilder.CreateBox(name, { width:w, height:h, depth:d }, scene);
      mesh.parent = root;
      mesh.position.set(x,y,z);
      mesh.material = material;
      mesh.isPickable = true;
      mesh.metadata = { isTestCar: true };
      if (options.rotationY) mesh.rotation.y = options.rotationY;
      if (options.scaling) mesh.scaling.copyFrom(options.scaling);
      return mesh;
    }
    function cylinder(name, diameter, height, x, y, z, material, rotationZ = 0) {
      const mesh = BABYLON.MeshBuilder.CreateCylinder(name, {
        diameter, height, tessellation: 32
      }, scene);
      mesh.parent = root;
      mesh.position.set(x,y,z);
      mesh.rotation.z = rotationZ;
      mesh.material = material;
      mesh.isPickable = true;
      mesh.metadata = { isTestCar: true };
      return mesh;
    }

    // Siluet sedan sport premium: casis, bonet panjang, kabin rendah dan boot berprofil.
    box("car-underbody",1.82,.34,4.35,0,.56,0,dark);
    box("car-main-body",1.98,.66,4.42,0,.86,0,paint);
    box("car-front-hood",1.91,.18,1.32,0,1.19,1.34,paint);
    box("car-rear-deck",1.88,.17,.92,0,1.18,-1.63,paint);
    box("car-front-bumper",2.02,.25,.22,0,.66,2.20,dark);
    box("car-rear-diffuser",1.98,.24,.22,0,.65,-2.20,dark);
    box("car-roof",1.55,.16,1.62,0,1.91,-.18,paint);
    box("car-cabin-core",1.63,.66,2.02,0,1.56,-.16,dark);
    box("car-windshield",1.48,.52,.075,0,1.59,.79,glass,{rotationY:0});
    box("car-rear-glass",1.45,.48,.075,0,1.58,-1.12,glass);
    box("car-front-dashboard",1.34,.12,.42,0,1.20,.38,seat);
    box("car-seat-front-left",.48,.58,.48,-.43,1.22,-.08,seat);
    box("car-seat-front-right",.48,.58,.48,.43,1.22,-.08,seat);
    box("car-seat-rear",1.05,.42,.42,0,1.15,-.78,seat);

    // Tingkap sisi, bingkai krom dan garis pintu yang halus.
    for (const side of [-1,1]) {
      box("car-side-window-"+side,.055,.43,1.46,side*.82,1.62,-.16,glass);
      box("car-window-trim-"+side,.07,.055,1.55,side*.85,1.91,-.16,chrome);
      box("car-door-seam-front-"+side,.025,.48,.018,side*1.002,.91,.40,dark);
      box("car-door-seam-rear-"+side,.025,.48,.018,side*1.002,.91,-.78,dark);
      box("car-door-handle-"+side,.035,.055,.25,side*1.015,1.04,-.12,chrome);
      box("car-side-skirt-"+side,.10,.18,2.55,side*.96,.57,-.02,dark);
      box("car-mirror-arm-"+side,.10,.10,.28,side*.93,1.45,.72,dark);
      box("car-side-mirror-"+side,.22,.16,.32,side*1.04,1.48,.82,paint);
      box("car-fender-front-"+side,.08,.12,.58,side*.99,.91,1.26,paint);
      box("car-fender-rear-"+side,.08,.12,.58,side*.99,.91,-1.30,paint);
    }

    // Gril hadapan berlapis, logo bulat, splitter dan salur udara.
    box("car-front-grille",1.05,.28,.055,0,.83,2.235,dark);
    for(let i=0;i<5;i++) box("car-grille-slat-"+i,.94,.025,.035,0,.72+i*.052,2.27,chrome);
    cylinder("car-front-emblem",.19,.035,0,1.04,2.245,chrome,Math.PI/2);
    box("car-front-lower-intake",1.30,.12,.08,0,.59,2.25,dark);
    for(const side of [-1,1]){
      box("car-led-headlight-"+side,.48,.17,.09,side*.69,1.13,2.22,white);
      box("car-fog-light-"+side,.22,.09,.08,side*.72,.70,2.22,white);
      box("car-tail-light-"+side,.50,.19,.08,side*.68,1.08,-2.22,red);
      box("car-tail-light-bar-"+side,.34,.035,.085,side*.68,1.08,-2.27,red);
      cylinder("car-exhaust-"+side,.15,.18,side*.66,.55,-2.23,chrome,Math.PI/2);
    }
    box("car-rear-number-plate",.74,.19,.035,0,.82,-2.25,chrome);
    box("car-rear-spoiler",1.48,.075,.24,0,1.35,-2.02,dark);

    // Empat tayar lebar, aloi mesin, cakera brek dan angkup merah.
    const wheels=[];
    for(const side of [-1,1]) for(const end of [-1,1]){
      const x=side*1.00, z=end*1.43;
      cylinder("car-tyre-"+side+"-"+end,.78,.30,x,.48,z,rubber,Math.PI/2);
      cylinder("car-alloy-rim-"+side+"-"+end,.49,.315,x,.48,z,rim,Math.PI/2);
      cylinder("car-wheel-hub-"+side+"-"+end,.17,.33,x,.48,z,chrome,Math.PI/2);
      cylinder("car-brake-disc-"+side+"-"+end,.57,.08,x,.48,z,chrome,Math.PI/2);
      box("car-brake-caliper-"+side+"-"+end,.15,.30,.22,x+side*.12,.50,z,brake);
      for(let spoke=0;spoke<10;spoke++){
        const a=spoke*Math.PI/5;
        const spokeMesh=box("car-rim-spoke-"+side+"-"+end+"-"+spoke,.045,.30,.045,
          x+Math.cos(a)*.16,.48+Math.sin(a)*.16,z,rim);
        spokeMesh.rotation.x=a;
      }
      wheels.push({side,end});
    }
    // Lampu siang, jalur reflektif dan aksen badan.
    for(const side of [-1,1]){
      box("car-hood-crease-"+side,.025,.018,1.10,side*.64,1.292,1.38,chrome);
      box("car-rocker-highlight-"+side,.025,.035,2.25,side*.99,.65,0,chrome);
    }
    root.position.set(0,0, 8); // Parkir di jalan utara, terpisah daripada avatar spawn.
    root.rotation.y=0;
    return {
      root,
      setPosition(x,z){root.position.x=x;root.position.z=z;},
      setRotation(angle){root.rotation.y=angle;},
      setVisible(value){root.setEnabled(!!value);}
    };
  };
})();