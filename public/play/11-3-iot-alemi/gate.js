
(() => {
"use strict";
const T=THREE, area=document.querySelector("#scene"), info=document.querySelector("#light");
const blue=0x80d7fa, amber=0xffcf77, red=0xff876d, green=0x98ffc0;
let gl;
try{gl=new T.WebGLRenderer({alpha:true,antialias:true});}catch{}
let mode="idle",start=0;
window.gateSignal=(kind,text)=>{
  mode=kind;start=performance.now();
  area.dataset.mode=kind;info.dataset.kind=kind;info.textContent=text;
};
if(!gl){area.dataset.fallback="true";return;}
gl.setPixelRatio(Math.min(devicePixelRatio,1.55));gl.outputColorSpace=T.SRGBColorSpace;
gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.10;
gl.setClearColor(0x000000,0);gl.domElement.setAttribute("aria-hidden","true");area.prepend(gl.domElement);
const scene=new T.Scene(),cam=new T.OrthographicCamera(-5,5,3,-3,.1,120);
cam.position.set(6.9,5.2,11.4);cam.lookAt(0,.84,0);
scene.add(new T.HemisphereLight(0xe7f6f2,0x5a6153,2.4));
for(const [c,p,x,y,z] of [[0xffd9a5,2.6,-3,7,6],[0xb5e6eb,2.1,6,5,-4]]){
 const l=new T.DirectionalLight(c,p);l.position.set(x,y,z);scene.add(l);
}
const mat=(c,m=.17,r=.42)=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:r});
const unlit=c=>new T.MeshBasicMaterial({color:c});
const graphite=mat(0x313c3d,.28,.40), frame=mat(0x546569,.33,.36), ivory=mat(0xc3c1a4,.30,.31);
const oxide=mat(0xc28b49,.32,.38), floor=mat(0x556c65,.32,.42), light=unlit(blue);
function add(parent,geo,material,x=0,y=0,z=0){const o=new T.Mesh(geo,material);o.position.set(x,y,z);parent.add(o);return o;}
function box(g,w,h,d,m,x=0,y=0,z=0,r=.03){
 return add(g,new T.RoundedBoxGeometry(w,h,d,2,Math.min(w/2,h/2,d/2,r)),m,x,y,z);
}
box(scene,7.4,.33,6.24,graphite,0,-.208,.35,.16);
for(let x=-3;x<=3;x++)for(let z=-2;z<=3;z++){
  box(scene,.976,.083,.974,(x+z)%2?floor:mat(0x4e625d,.29,.43),x,-.013,z,.028);
  if(Math.abs(x)===1)box(scene,.023,.016,.58,oxide,x,.039,z,.008);
}
const grid=new T.GridHelper(100,100,0x7b9690,0x5a736c);grid.position.y=-.76;grid.material.transparent=true;grid.material.opacity=.30;scene.add(grid);
for(const x of [-2,2]){
  box(scene,1.05,.22,1.19,frame,x,.126,-.95,.08);
  box(scene,.73,2.49,.83,ivory,x,1.39,-.95,.087);
  box(scene,.50,1.48,.09,graphite,x,1.43,-.505,.048);
  box(scene,.10,1.08,.032,light,x,1.41,-.449,.021);
  box(scene,1.05,2.11,.61,frame,x*1.44,1.08,-.94,.061);
  for(let j=0;j<7;j++)box(scene,.73,.058,.05,graphite,x*1.44,.67+j*.135,-.619,.016);
}
box(scene,4.82,.55,.86,ivory,0,2.75,-.94,.073);
box(scene,2.23,.26,.045,graphite,0,2.75,-.486,.047);
for(let j=0;j<3;j++)box(scene,.31,.038,.023,light,-.39+j*.39,2.75,-.456,.013);
const doors=[];
for(const side of [-1,1]){
 const g=new T.Group();scene.add(g);g.position.set(side*.81,0,-.95);doors.push(g);
 box(g,1.61,2.30,.25,graphite,0,1.23,0,.058);
 box(g,1.48,1.88,.052,frame,0,1.29,.144,.056);
 box(g,1.16,.64,.048,mat(0x354e59),0,1.54,.177,.054);
 box(g,.09,.70,.042,light,-side*.52,1.30,.196,.020);
 for(let i=0;i<3;i++){const brace=box(g,.06,.53,.03,oxide,-.35+i*.35,.57,.178,.011);brace.rotation.z=-.44;}
}
const consoleBox=new T.Group();scene.add(consoleBox);consoleBox.position.set(2.65,.05,.84);
box(consoleBox,.53,.09,.70,graphite,0,.038,0,.052);
box(consoleBox,.28,.83,.40,frame,0,.458,0,.039);
box(consoleBox,.55,.33,.56,ivory,0,.92,0,.059);
box(consoleBox,.40,.20,.040,light,0,.925,.288,.028);
const robot=new T.Group();scene.add(robot);
box(robot,.73,.32,.78,graphite,0,.28,0,.084);
box(robot,.67,.46,.63,ivory,0,.52,0,.088);
box(robot,.52,.20,.055,graphite,0,.54,.346,.037);
box(robot,.32,.045,.031,light,0,.56,.378,.014);
box(robot,.39,.15,.40,oxide,0,.82,.01,.048);
for(const x of [-.37,.37])for(const z of [-.25,.25]){
 const o=add(robot,new T.CylinderGeometry(.146,.146,.122,20),frame,x,.159,z);o.rotation.z=Math.PI/2;
}
let w=0,h=0,last=0;
function resize(){
 w=area.clientWidth;h=area.clientHeight;if(!w||!h)return;
 gl.setSize(w,h,false);
 const fr=Math.max(5.9,9.55*h/w);cam.left=-fr*w/h/2;cam.right=-cam.left;cam.top=fr/2;cam.bottom=-cam.top;cam.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(area);
const limited=matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease=n=>{const a=Math.min(1,Math.max(0,n));return a*a*(3-2*a);};
let doorPosition=0,robotZ=2.5;
function draw(now){
 requestAnimationFrame(draw);if(!w||!h||window.iotWorldPaused||document.hidden||now-last<26)return;
 last=now;const t=(now-start)/1000;
 const active=mode==="open", target=active?1:0;
 const opening=active?ease(t/.83):0;
 doorPosition+=(target-doorPosition)*(limited?1:.12);
 doors.forEach((g,i)=>g.position.x=(i?1:-1)*(.81+doorPosition*1.45));
 const shake=mode==="denied"&&t<.46&&!limited?.13*Math.sin(t*31)*(1-t/.46):0;
 const drive=active?ease((t-.47)/1.75):0;
 const travel=active?2.50-4.74*drive:2.50;
 robotZ+=(travel-robotZ)*(limited?1:.16);
 robot.position.set(shake,.07,robotZ);
 robot.rotation.y=active&&opening>.6?Math.PI:0;
 light.color.set(mode==="open"?green:mode==="denied"?red:mode==="empty"?amber:blue);
 gl.render(scene,cam);area.dataset.rendered="true";
}
requestAnimationFrame(draw);
})();
