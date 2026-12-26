import * as THREE from "three";

const W=540,H=960,TOP=700,CODE=716,CW=4.5,CH=6,COLS=Math.floor(W/CW),ROWS=Math.floor(TOP/CH);
const canvas=document.querySelector("#art");canvas.width=W;canvas.height=H;
const ctx=canvas.getContext("2d",{alpha:false});
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true});
renderer.setSize(360,468,false);renderer.setPixelRatio(1);renderer.setClearColor(0x000000,1);
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x000000);
const camera=new THREE.PerspectiveCamera(34,360/468,.1,100);camera.position.set(0,.2,10.5);camera.lookAt(0,0,0);
scene.add(new THREE.HemisphereLight(0xffedf3,0x192019,2));
const key=new THREE.DirectionalLight(0xffe6ec,3);key.position.set(-4,6,6);scene.add(key);
const glow=new THREE.PointLight(0xf27da8,65,13);glow.position.set(4,2,4);scene.add(glow);
const blueGlow=new THREE.PointLight(0x9acfff,50,11);blueGlow.position.set(-4,2,-3);scene.add(blueGlow);

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const seed=n=>{let x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};
const bouquet=new THREE.Group();scene.add(bouquet);
const paper=new THREE.Group(),stems=new THREE.Group(),leaves=new THREE.Group(),lilies=new THREE.Group(),roses=new THREE.Group(),bow=new THREE.Group();
bouquet.add(paper,stems,leaves,lilies,roses,bow);

function tube(parent,points,r,mat){
  const curve=new THREE.CatmullRomCurve3(points);
  const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,24,r,7,false),mat);
  parent.add(mesh);return mesh;
}
function petalGeometry(length,width){
  const rows=20,cols=10,pos=[],colors=[],indices=[];
  const white=new THREE.Color(0xfff1f6),pink=new THREE.Color(0xf15b9a),deep=new THREE.Color(0xc40d58),throat=new THREE.Color(0xc2d65e);
  for(let i=0;i<=rows;i++){
    const u=i/rows,shape=Math.pow(Math.max(0,Math.sin(Math.PI*(.07+.93*u))),.8);
    for(let j=0;j<=cols;j++){
      const v=j/cols*2-1,w=width*shape;
      pos.push(length*u,v*w,(.17*v*v-.05*Math.exp(-Math.pow(v/.16,2)))*shape+.04*Math.sin(17*u+v)*Math.pow(Math.abs(v),2.5)*shape);
      const edge=smooth(.5,1,u)*smooth(.25,.95,Math.abs(v));
      const heart=Math.exp(-Math.pow(v/(.46-.22*u),2))*(1-smooth(.08,.58,u));
      const c=white.clone().lerp(pink,clamp(edge*1.15)).lerp(deep,heart*.9).lerp(throat,(1-smooth(.08,.32,u))*Math.exp(-Math.pow(v/.3,2))*.75);
      colors.push(c.r,c.g,c.b);
    }
  }
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    const a=i*(cols+1)+j,b=a+cols+1;indices.push(a,b,a+1,b,b+1,a+1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}
const widePetal=petalGeometry(1.2,.33),thinPetal=petalGeometry(1.16,.22),rosePetal=petalGeometry(.43,.19);
const petalMat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.56});
const creamMat=new THREE.MeshStandardMaterial({color:0xf3d8b4,side:THREE.DoubleSide,roughness:.65});
const goldMat=new THREE.MeshStandardMaterial({color:0xd7a34c,roughness:.4});
const stemMat=new THREE.MeshStandardMaterial({color:0x456c4b,roughness:.8});
const leafMat=new THREE.MeshStandardMaterial({color:0x426d45,side:THREE.DoubleSide,roughness:.72});

function makeLily(axis,position,size,phase){
  const g=new THREE.Group();g.position.copy(position);
  g.quaternion.setFromUnitVectors(V(0,0,1),axis.clone().normalize());g.scale.setScalar(size);lilies.add(g);
  for(let i=0;i<6;i++){
    const m=new THREE.Mesh(i%2?thinPetal:widePetal,petalMat);
    m.rotation.z=i*Math.PI/3+phase;m.rotation.x=i%2?.06:-.04;g.add(m);
  }
  const center=new THREE.Mesh(new THREE.SphereGeometry(.13,14,10),new THREE.MeshStandardMaterial({color:0xc2d65e}));
  center.position.z=.08;center.scale.set(1,.85,.55);g.add(center);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3+.18,end=V(Math.cos(a)*.42,Math.sin(a)*.42,.24);
    tube(g,[V(0,0,.08),V(Math.cos(a)*.18,Math.sin(a)*.18,.28),end],.012,new THREE.MeshStandardMaterial({color:0xe6dba2}));
    const tip=new THREE.Mesh(new THREE.CapsuleGeometry(.024,.12,3,7),goldMat);
    tip.position.copy(end);tip.rotation.z=-a;g.add(tip);
  }
}
function makeRose(axis,position,size,cream,phase){
  const g=new THREE.Group();g.position.copy(position);
  g.quaternion.setFromUnitVectors(V(0,0,1),axis.clone().normalize());g.scale.setScalar(size);roses.add(g);
  for(let ring=0;ring<3;ring++){
    const layer=new THREE.Group();layer.position.z=ring*.035;layer.scale.setScalar(.58+ring*.22);g.add(layer);
    for(let i=0;i<5+ring*2;i++){
      const m=new THREE.Mesh(rosePetal,cream?creamMat:petalMat);
      m.rotation.z=i*Math.PI*2/(5+ring*2)+phase+ring*.36;m.rotation.x=-.12-ring*.12;layer.add(m);
    }
  }
  const bud=new THREE.Mesh(new THREE.SphereGeometry(.1,10,8),new THREE.MeshStandardMaterial({color:cream?0xe7c99e:0xc54b70}));
  bud.position.z=.08;g.add(bud);
}
function makeLeaf(position,angle,size){
  const g=new THREE.Group();g.position.copy(position);g.rotation.set(.15,angle,.3);g.scale.setScalar(size);
  const m=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),leafMat);
  m.scale.set(.72,.13,.035);m.rotation.z=.22;g.add(m);
  tube(g,[V(-.62,0,.025),V(0,0,.07),V(.62,0,.025)],.009,new THREE.MeshStandardMaterial({color:0x9db47c}));
  leaves.add(g);
}

// Nine lilies in two outward-facing rings, with roses filling the gaps.
const axes=[];
for(const [count,polar,turn] of [[3,27,30],[6,70,0]]){
  for(let k=0;k<count;k++){
    const p=THREE.MathUtils.degToRad(polar+(seed(k+count)-.5)*6);
    const a=2*Math.PI*k/count+THREE.MathUtils.degToRad(turn+(seed(k+30)-.5)*8);
    const axis=V(Math.sin(p)*Math.sin(a),Math.cos(p),Math.sin(p)*Math.cos(a)).normalize();
    axes.push(axis);
    const pos=V(0,-.42,0).addScaledVector(axis,1.78);
    tube(stems,[V(axis.x*.2,-2.45,axis.z*.2),pos.clone().add(V(0,-.2,0))],.03,stemMat);
    makeLily(axis,pos,.93+seed(k+70)*.12,seed(k+90)*6.28);
  }
}
let roseCount=0;
for(let i=0;i<120&&roseCount<25;i++){
  const y=1-2*(i+.5)/120,r=Math.sqrt(1-y*y),a=i*Math.PI*(3-Math.sqrt(5));
  const axis=V(r*Math.cos(a),y,r*Math.sin(a)).normalize();
  if(y<-.3||axes.some(q=>q.dot(axis)>Math.cos(.42)))continue;
  const pos=V(0,-.42,0).addScaledVector(axis,1.52);
  makeRose(axis,pos,.34+seed(i+170)*.12,seed(i+120)<.4,seed(i+200)*6.28);roseCount++;
}
for(let i=0;i<26;i++){
  const a=2*Math.PI*i/26+(seed(i+250)-.5)*.3;
  makeLeaf(V(Math.sin(a)*.82,-.65+seed(i+270)*.7,Math.cos(a)*.45),a,.65+seed(i+300)*.55);
}

// Flared paper wrap and its folded inner layer.
for(let layer=0;layer<2;layer++){
  const material=new THREE.MeshStandardMaterial({color:layer?0xf5cbd5:0xe7a2b8,roughness:.76,side:THREE.DoubleSide});
  const wrap=new THREE.Mesh(new THREE.CylinderGeometry(layer?1.43:1.5,layer?.19:.23,2.85,72,24,true),material);
  wrap.position.set(0,-1.35,-.18-layer*.07);paper.add(wrap);
}

// Pale satin band, two loops, knot and ribbon tails.
const satin=new THREE.MeshStandardMaterial({color:0xffe6df,roughness:.32,metalness:.05});
const pinkSatin=new THREE.MeshStandardMaterial({color:0xd98da3,roughness:.38});
const band=new THREE.Mesh(new THREE.TorusGeometry(.46,.06,10,72),satin);
band.rotation.x=Math.PI/2;band.position.set(0,-2.35,.08);bow.add(band);
for(const s of [-1,1]){
  tube(bow,[V(0,-2.3,.55),V(s*.45,-1.98,.72),V(s*.9,-2.14,.68),V(s*.63,-2.42,.72),V(s*.16,-2.3,.58)],.07,satin);
  tube(bow,[V(s*.12,-2.32,.58),V(s*.24,-2.63,.68),V(s*.42,-2.95,.65),V(s*.58,-3.08,.6)],.06,pinkSatin);
}
const knot=new THREE.Mesh(new THREE.SphereGeometry(.14,14,10),satin);
knot.position.set(0,-2.3,.69);knot.scale.set(1.15,.8,.7);bow.add(knot);

// Blue morpho butterfly.
const butterfly=new THREE.Group();butterfly.position.set(1.5,2.5,.8);butterfly.scale.setScalar(.58);scene.add(butterfly);
const shape=new THREE.Shape();shape.moveTo(0,0);shape.bezierCurveTo(.06,.36,.48,.58,.66,.28);shape.bezierCurveTo(.82,.02,.38,-.18,0,0);
const wingGeo=new THREE.ShapeGeometry(shape,18);
const blueWing=new THREE.MeshStandardMaterial({color:0x258cf4,emissive:0x092c5a,emissiveIntensity:.3,side:THREE.DoubleSide});
const paleWing=new THREE.MeshStandardMaterial({color:0x8bd5ff,side:THREE.DoubleSide});
const left=new THREE.Group(),right=new THREE.Group(),lm=new THREE.Mesh(wingGeo,blueWing);
lm.rotation.y=Math.PI;left.add(lm);right.add(new THREE.Mesh(wingGeo,paleWing));
left.position.x=-.03;right.position.x=.03;butterfly.add(left,right);
const body=new THREE.Mesh(new THREE.CapsuleGeometry(.035,.3,4,8),new THREE.MeshStandardMaterial({color:0x26374e}));
body.rotation.z=Math.PI/2;butterfly.add(body);
for(const s of [-1,1])tube(butterfly,[V(0,.12,.04),V(s*.1,.28,.04),V(s*.22,.3,.04)],.01,blueWing);

const src=document.createElement("canvas");src.width=360;src.height=468;
const sctx=src.getContext("2d",{willReadFrequently:true});
const lines=[
"import math, numpy as np","from pathlib import Path","","LILY_RINGS = ((3, 27.0, 30.0), (6, 70.0, 0.0))",
"LILY_LENGTH = 1.22","PETAL_WIDTH = 0.33","DEW_PER_PETAL = 4","ROSE_SIZE = 0.43","LEAF_COUNT = 26","",
"def arrange():","    lilies = []","    for count, polar, turn in LILY_RINGS:","        for k in range(count):",
"            lilies.append(direction(...))","    return lilies, roses","","def build_lily(points, axis):",
"    for k in range(6):","        petal = make_petal(...)","        points.add(petal, LILY_M)",
"    build_stamens(points, axis)","","def build_bouquet():","    build_leaves(points, spacing)",
"    build_paper(points, spacing)","    build_ribbon(points, spacing)","    render_ascii(points)","",
"# a little flower, made for you <3"
];
function drawCode(t,p){
  ctx.fillStyle="#000";ctx.fillRect(0,CODE,W,H-CODE);ctx.font="6.5px monospace";ctx.textBaseline="top";
  ctx.fillStyle="rgba(185,185,185,.52)";ctx.fillText("lily_bouquet.py",14,CODE+4);
  ctx.fillStyle="rgba(120,120,120,.4)";ctx.fillText("3D ASCII FLOWER STUDY",W-154,CODE+4);
  const n=27,start=Math.min(Math.max(0,lines.length-n),Math.floor(t*1.25));
  for(let i=0;i<n;i++){
    const line=lines[(start+i)%lines.length],y=CODE+20+i*8.1;
    ctx.fillStyle="rgba(100,100,100,.34)";ctx.fillText(String(start+i+1).padStart(2,"0"),14,y);
    ctx.fillStyle=line.trim().startsWith("#")?"rgba(130,151,132,.56)":/^\s*(def|for)/.test(line)?"rgba(211,177,197,.68)":"rgba(190,190,190,.56)";
    ctx.fillText(line,35,y);
  }
  ctx.fillStyle="rgba(180,180,180,.52)";ctx.fillText("bloom "+String(Math.round(p*100)).padStart(3," ")+"%",14,H-18);
  ctx.textAlign="right";ctx.fillStyle="rgba(200,165,181,.7)";ctx.fillText("for you  ♡",W-14,H-18);ctx.textAlign="left";
}
function drawAscii(t,p){
  renderer.render(scene,camera);sctx.drawImage(renderer.domElement,0,0,360,468);
  const pixels=sctx.getImageData(0,0,360,468).data;
  ctx.fillStyle="#000";ctx.fillRect(0,0,W,TOP);ctx.font="bold 6px monospace";ctx.textBaseline="top";
  for(let y=0;y<ROWS;y++){
    const sy=Math.min(467,Math.floor((y+.5)*468/ROWS));
    for(let x=0;x<COLS;x++){
      const sx=Math.min(359,Math.floor((x+.5)*360/COLS)),i=(sy*360+sx)*4;
      const r=pixels[i],g=pixels[i+1],b=pixels[i+2],lum=.2126*r+.7152*g+.0722*b;
      if(lum<8)continue;
      const h=seed(y*971+x*37+1),h2=seed(y*613+x*127+8),d=1-p;
      const dx=x*CW+(h-.5)*150*d+Math.sin(t*1.6+h2*9)*8*d;
      const dy=y*CH+(h2-.5)*180*d+Math.cos(t*1.3+h*8)*9*d;
      let chars="~;lily{}";
      if(g>r*1.08&&g>b*1.08)chars=";,leaf()";
      else if(b>r*1.12&&b>g*.92)chars="\\/morpho{}";
      else if(r>150&&b>90&&g<r*.82)chars="~;lily()";
      else if(lum>205)chars="i;:.|";
      const ch=chars[Math.floor(h*chars.length)%chars.length],boost=.72+Math.min(.28,lum/800);
      ctx.fillStyle="rgba("+Math.round(r*boost)+","+Math.round(g*boost)+","+Math.round(b*boost)+",.85)";
      ctx.fillText(ch,dx,dy);
    }
  }
  const extra=Math.floor(1100*(1-p)+90);
  for(let i=0;i<extra;i++){
    const a=seed(i+401)*Math.PI*2,rad=55+seed(i+702)*230;
    const x=270+Math.cos(a)*rad*.9+Math.cos(a+t*.4)*90*(1-p);
    const y=335+Math.sin(a)*rad*.9+Math.sin(a+t*.4)*100*(1-p);
    ctx.fillStyle="rgba(135,145,170,"+(.16*(1-p)+.025)+")";ctx.fillText(i%3?".":":",x,y);
  }
}
let start=performance.now();
function animate(now){
  requestAnimationFrame(animate);
  const t=Math.min((now-start)/1000,10),p=smooth(.2,8.2,t);
  paper.scale.set(1,smooth(.25,2.6,t),1);
  stems.scale.setScalar(smooth(.55,3.4,t));
  leaves.scale.setScalar(smooth(1,4,t));
  lilies.scale.setScalar(smooth(2.1,6,t));
  roses.scale.setScalar(smooth(3,6.6,t));
  bow.scale.setScalar(smooth(1.5,3.5,t));
  bouquet.rotation.order='YXZ';bouquet.rotation.x=THREE.MathUtils.degToRad(30);bouquet.rotation.y=THREE.MathUtils.degToRad(81.933)+Math.sin(t*.22)*.06;bouquet.position.y=Math.sin(t*.55)*.035;
  butterfly.position.set(1.5+Math.sin(t*.85)*.32,2.5+Math.sin(t*1.2)*.18,.8+Math.cos(t*.8)*.12);
  butterfly.rotation.z=Math.sin(t*.7)*.12;
  const flap=Math.sin(t*13)*.62;left.rotation.y=flap;right.rotation.y=-flap;
  drawAscii(t,p);drawCode(t,p);
}
canvas.addEventListener("click",()=>{start=performance.now()});
window.addEventListener("keydown",e=>{if(["r","R"," "].includes(e.key))start=performance.now()});
requestAnimationFrame(animate);