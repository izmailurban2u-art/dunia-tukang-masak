(function () {
  "use strict";
  window.DTM_BUILD_ROADS = function ({ BABYLON, scene, zones }) {
    const mat = (name, color, roughness = 1) => {
      const m = new BABYLON.StandardMaterial(name, scene);
      m.diffuseColor = color;
      m.specularColor = new BABYLON.Color3(0.12, 0.12, 0.12);
      m.roughness = roughness;
      return m;
    };
    const asphalt = mat("road-asphalt", new BABYLON.Color3(0.105, 0.115, 0.125));
    const shoulder = mat("road-shoulder", new BABYLON.Color3(0.38, 0.36, 0.30));
    const curb = mat("road-curb", new BABYLON.Color3(0.68, 0.68, 0.62));
    const white = mat("road-marking-white", new BABYLON.Color3(0.92, 0.91, 0.82));
    const yellow = mat("road-marking-yellow", new BABYLON.Color3(0.96, 0.76, 0.12));
    const concrete = mat("road-drain-concrete", new BABYLON.Color3(0.42, 0.44, 0.43));
    const dark = mat("road-drain-dark", new BABYLON.Color3(0.12, 0.15, 0.15));
    const lampMetal = mat("road-lamp-metal", new BABYLON.Color3(0.16, 0.19, 0.20));
    const signGreen = mat("road-sign-green", new BABYLON.Color3(0.035, 0.28, 0.16));
    const signWhite = mat("road-sign-white", new BABYLON.Color3(0.94, 0.94, 0.88));

    function ribbon(name, points, width, material, lift = 0.02) {
      const left = [], right = [];
      for (let i = 0; i < points.length; i++) {
        const p = points[i], before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 1)];
        const dx = after.x - before.x, dz = after.z - before.z;
        const len = Math.max(0.001, Math.hypot(dx, dz));
        const nx = -dz / len, nz = dx / len;
        left.push(new BABYLON.Vector3(p.x + nx * width / 2, p.y + lift, p.z + nz * width / 2));
        right.push(new BABYLON.Vector3(p.x - nx * width / 2, p.y + lift, p.z - nz * width / 2));
      }
      const mesh = BABYLON.MeshBuilder.CreateRibbon(name, { pathArray: [left, right], sideOrientation: BABYLON.Mesh.DOUBLESIDE, closeArray: false, closePath: false }, scene);
      mesh.material = material; mesh.isPickable = false;
      return mesh;
    }
    function samplePath(raw, step = 3) {
      const pts = raw.map(p => ({ x: p[0], z: p[1], y: p[2] || 0.10 }));
      const out = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const p = pts[i], q = pts[i + 1], d = Math.hypot(q.x-p.x, q.z-p.z), n = Math.max(1, Math.ceil(d/step));
        for (let j = 0; j < n; j++) {
          const t=j/n; out.push({x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t,y:p.y+(q.y-p.y)*t});
        }
      }
      out.push(pts[pts.length-1]);
      return out;
    }
    function line(name, points, color = white) {
      const mesh = BABYLON.MeshBuilder.CreateLines(name, { points: points.map(p => new BABYLON.Vector3(p.x,p.y,p.z)) }, scene);
      mesh.color = color.diffuseColor; mesh.isPickable = false; return mesh;
    }
    function boxAlong(name, x, y, z, width, height, depth, angle, material) {
      const mesh = BABYLON.MeshBuilder.CreateBox(name, {width,height,depth}, scene);
      mesh.position.set(x,y,z); mesh.rotation.y=angle; mesh.material=material; mesh.isPickable=false; return mesh;
    }
    function makeRoad(name, raw, width, options = {}) {
      const pts=samplePath(raw, options.sample || 3);
      ribbon(name+"-gravel-shoulder",pts,width+2.2,shoulder,0.005);
      ribbon(name+"-asphalt",pts,width,asphalt,0.035);
      const left=[],right=[];
      for(let i=0;i<pts.length;i++){
        const p=pts[i],a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];
        const dx=b.x-a.x,dz=b.z-a.z,len=Math.max(.001,Math.hypot(dx,dz)),nx=-dz/len,nz=dx/len;
        left.push({x:p.x+nx*(width/2-.22),y:p.y+.09,z:p.z+nz*(width/2-.22)});
        right.push({x:p.x-nx*(width/2-.22),y:p.y+.09,z:p.z-nz*(width/2-.22)});
      }
      line(name+"-edge-left",left); line(name+"-edge-right",right);
      let travelled=0, nextDash=3.5, dashIndex=0;
      for(let i=1;i<pts.length;i++){
        const p=pts[i-1],q=pts[i],dx=q.x-p.x,dz=q.z-p.z,seg=Math.hypot(dx,dz),angle=Math.atan2(dx,dz);
        if(options.centerLine!=="none"){
          while(nextDash<=travelled+seg){
            const t=(nextDash-travelled)/Math.max(.001,seg);
            const x=p.x+dx*t,z=p.z+dz*t,y=p.y+(q.y-p.y)*t+.105;
            const marking=options.centerLine==="yellow"?yellow:white;
            boxAlong(name+"-center-dash-"+dashIndex++,x,y,z,.13,.018,2.8,angle,marking);
            nextDash+=7;
          }
        }
        travelled+=seg;
      }
      // Longkang cetek dan pembetung di laluan kawasan yang sesuai.
      if(options.drain){
        for(let side of [-1,1]){
          for(let i=2;i<pts.length-1;i+=Math.max(3,Math.floor(18/(options.sample||3)))){
            const p=pts[i],a=pts[i-1],b=pts[i+1],dx=b.x-a.x,dz=b.z-a.z,len=Math.max(.001,Math.hypot(dx,dz));
            const nx=-dz/len,nz=dx/len,x=p.x+nx*side*(width/2+1.0),z=p.z+nz*side*(width/2+1.0);
            const drain=BABYLON.MeshBuilder.CreateBox(name+"-drain-"+side+"-"+i,{width:.42,height:.12,depth:3.2},scene);
            drain.position.set(x,p.y+.01,z);drain.rotation.y=Math.atan2(dx,dz);drain.material=concrete;drain.isPickable=false;
            const slot=BABYLON.MeshBuilder.CreateBox(name+"-drain-slot-"+side+"-"+i,{width:.12,height:.125,depth:2.3},scene);
            slot.position.set(x,p.y+.075,z);slot.rotation.y=drain.rotation.y;slot.material=dark;slot.isPickable=false;
          }
        }
      }
      // Lampu jalan hanya pada jalan bandar dan laluan bukit.
      if(options.lamps){
        for(let i=4;i<pts.length-2;i+=Math.max(4,Math.floor(26/(options.sample||3)))){
          const p=pts[i],a=pts[i-1],b=pts[i+1],dx=b.x-a.x,dz=b.z-a.z,len=Math.max(.001,Math.hypot(dx,dz)),side=i%2?1:-1,nx=-dz/len,nz=dx/len;
          const x=p.x+nx*side*(width/2+1.6),z=p.z+nz*side*(width/2+1.6);
          const pole=BABYLON.MeshBuilder.CreateCylinder(name+"-lamp-pole-"+i,{height:5.2,diameter:.13,tessellation:8},scene);
          pole.position.set(x,p.y+2.6,z);pole.material=lampMetal;pole.isPickable=false;
          const arm=BABYLON.MeshBuilder.CreateBox(name+"-lamp-arm-"+i,{width:1.1,height:.10,depth:.10},scene);
          arm.position.set(x+nx*side*.42,p.y+5.05,z+nz*side*.42);arm.rotation.y=Math.atan2(dx,dz);arm.material=lampMetal;arm.isPickable=false;
          const bulb=BABYLON.MeshBuilder.CreateSphere(name+"-lamp-head-"+i,{diameter:.36,segments:8},scene);
          bulb.position.set(x+nx*side*.78,p.y+4.95,z+nz*side*.78);
          const glow=mat(name+"-lamp-glow-"+i,new BABYLON.Color3(1,.82,.46));
          bulb.material=glow;bulb.isPickable=false;
        }
      }
      return pts;
    }
    function roadSign(name,label,x,z,angle=0,baseY=0.1){
      const post=BABYLON.MeshBuilder.CreateCylinder(name+"-post",{height:2.3,diameter:.13,tessellation:8},scene);
      post.position.set(x,baseY+1.15,z);post.material=lampMetal;
      const board=boxAlong(name+"-board",x,baseY+2.25,z,3.8,.95,.13,angle,signGreen);
      const face=BABYLON.MeshBuilder.CreatePlane(name+"-face",{width:3.55,height:.72},scene);
      face.position.set(x,baseY+2.25,z-.075);face.rotation.y=angle;
      const tex=new BABYLON.DynamicTexture(name+"-texture",{width:512,height:128},scene);
      tex.drawText(label,null,86,"bold 38px Arial","#ffffff","transparent",true);
      const fm=new BABYLON.StandardMaterial(name+"-face-mat",scene);fm.diffuseTexture=tex;fm.emissiveColor=new BABYLON.Color3(1,1,1);fm.backFaceCulling=false;face.material=fm;
      return board;
    }
    function makeTownCrossing(){
      for(let i=0;i<6;i++){
        const stripe=BABYLON.MeshBuilder.CreateBox("kota-zebra-"+i,{width:1.15,height:.025,depth:5.8},scene);
        stripe.position.set(-3.6+i*1.45,.145,-7.7);stripe.material=white;
      }
      for(let i=0;i<6;i++){
        const stripe=BABYLON.MeshBuilder.CreateBox("kota-zebra-east-"+i,{width:5.8,height:.025,depth:1.15},scene);
        stripe.position.set(7.7,.148,-3.6+i*1.45);stripe.material=white;
      }
      // Garisan berhenti sebelum lintasan.
      boxAlong("kota-stop-line-north",0,.15,-5.25,8,.025,.16,0,white);
      boxAlong("kota-stop-line-east",5.25,.15,0,.16,.025,8,Math.PI/2,white);
    }

    // Jalan Kota: empat lorong dua hala dengan kaki lima, kerb dan lintasan zebra.
    makeRoad("jalan-kota-timur-barat",[[-25,0],[-14,0],[0,0],[14,0],[25,0]],9,{centerLine:"yellow",drain:true,lamps:true});
    makeRoad("jalan-kota-utara-selatan",[[0,-25],[0,-14],[0,0],[0,14],[0,25]],9,{centerLine:"yellow",drain:true,lamps:true});
    // Kerb dan kaki lima sisi pusat bandar.
    [[0,-6.2,50,2.2],[0,6.2,50,2.2],[-6.2,0,2.2,50],[6.2,0,2.2,50]].forEach((v,i)=>{
      const walk=BABYLON.MeshBuilder.CreateGround("kota-kaki-lima-"+i,{width:v[2],height:v[3]},scene);
      walk.position.set(v[0],.095+i*.001,v[1]);walk.material=curb;walk.isPickable=false;
    });
    makeTownCrossing();

    // Laluan sambungan sebenar ke Kampung, Ladang, Bazar dan Hutan.
    const connectors={
      kampung:[[0,-22],[-12,-55],[-22,-90],[-18,-130],[-8,-165],[0,-200],[0,-225]],
      ladang:[[0,22],[12,55],[22,90],[18,130],[8,165],[0,200],[0,225]],
      bazar:[[22,0],[55,-12],[90,-22],[130,-18],[165,-8],[200,0],[225,0]],
      hutan:[[-22,0],[-55,12],[-90,22],[-130,18],[-165,8],[-200,0],[-225,0]]
    };
    Object.entries(connectors).forEach(([key,path])=>{
      makeRoad("jalan-kota-ke-"+key,path,6,{centerLine:"yellow",drain:true,sample:4});
      const end=path[path.length-1];
      roadSign("papan-arah-"+key,key.toUpperCase(),end[0]*.91,end[1]*.91,0);
    });

    // Lorong sekunder bandar, bersambung ke rangka utama.
    makeRoad("lorong-komersial-utara",[[-21,-15],[-14,-15],[0,-15],[14,-15],[21,-15]],4.2,{centerLine:"none"});
    makeRoad("lorong-komersial-selatan",[[-21,15],[-14,15],[0,15],[14,15],[21,15]],4.2,{centerLine:"none"});
    makeRoad("lorong-servis-timur",[[15,-21],[15,-14],[15,0],[15,14],[15,21]],4.2,{centerLine:"none"});
    makeRoad("lorong-servis-barat",[[-15,-21],[-15,-14],[-15,0],[-15,14],[-15,21]],4.2,{centerLine:"none"});

    // Bukit kejiranan elite: bukit landskap dan jalan mendaki berselekoh di pinggir Kota.
    const hill=BABYLON.MeshBuilder.CreateSphere("bukit-kediaman-elite",{diameter:2,segments:18},scene);
    hill.scaling.set(17,2.5,15);hill.position.set(38,1.2,-38);
    const hillMat=mat("bukit-elite-grass",new BABYLON.Color3(.25,.43,.22));hill.material=hillMat;hill.isPickable=false;
    const hillRoad=[
      [21,-5,.16],[25,-10,.45],[30,-14,1.0],[34,-20,1.75],
      [37,-27,2.55],[40,-34,3.35],[43,-40,4.05],[46,-45,4.35]
    ];
    // Laraskan aras jalan mengikut permukaan bukit supaya asfalt tidak tertanam
    // di dalam mesh bukit pada selekoh bahagian tengah.
    hillRoad.forEach(point => {
      const dx=(point[0]-38)/17, dz=(point[1]+38)/15;
      const inside=1-dx*dx-dz*dz;
      if(inside>0){
        const hillSurface=1.2+2.5*Math.sqrt(inside);
        point[2]=Math.max(point[2]||0.16,hillSurface+0.24);
      }
    });
    makeRoad("jalan-bukit-elite",hillRoad,6.2,{centerLine:"yellow",drain:true,lamps:true,sample:2});
    // Pengadang rendah di tepi selekoh dan bahu keselamatan di bahagian tinggi.
    [[31,-17,1.9],[36,-25,3.3],[41,-33,4.35],[45,-41,4.35]].forEach((p,i)=>{
      const rail=BABYLON.MeshBuilder.CreateBox("pengadang-bukit-"+i,{width:3.8,height:.16,depth:.18},scene);
      rail.position.set(p[0],p[2]+.65,p[1]);rail.rotation.y=-.48;rail.material=signWhite;
    });
    roadSign("papan-kawasan-elite","KAWASAN ELITE",43,-43,.7,3.82);

    // Penanda visual laluan masuk dan permukaan bahu jalan yang jelas.
    roadSign("papan-kota","KOTA",18,3,Math.PI/2);
    // Semua permukaan jalan dibina sebagai mesh 3D berasingan dan tidak mengikut bentuk petak grid.
    return { connectorCount:Object.keys(connectors).length, hillRoad:true };
  };
})();