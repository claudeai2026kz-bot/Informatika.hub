"use strict";
let lastMission;
function publishMission(){
  if(parent!==window&&lastMission)parent.postMessage(lastMission,location.origin);
}
window.missionHud=(done,total,active)=>{
  lastMission={type:"iot-alemi-mission",lesson:Number(document.body.dataset.lesson),done,total,active};
  publishMission();
};
addEventListener("load",publishMission);

window.createGreenhouseAnnotations=host=>{
  const layer=document.createElement("div");
  layer.className="callouts";
  layer.setAttribute("aria-hidden","true");
  const pins=[
    {name:"Датчик",position:[-1.37,.97,1.01],dx:-.15,dy:-.10},
    {name:"Байланыс",position:[.8,2.75,.18],dx:.22,dy:-.025},
    {name:"Суару",position:[.82,.56,1.24],dx:.15,dy:-.08},
    {name:"Топырақ құрғақ",position:[0,.78,.45],dx:.16,dy:-.43,soil:true}
  ];
  const projected=new THREE.Vector3();
  for(const pin of pins){
    pin.line=document.createElement("i");
    pin.dot=document.createElement("i");
    pin.label=document.createElement("span");
    pin.line.className="callout-line";
    pin.dot.className="callout-dot";
    pin.label.className="callout-tag";
    pin.label.textContent=pin.name;
    layer.append(pin.line,pin.dot,pin.label);
  }
  host.append(layer);
  return (camera,view,moisture,width,height)=>{
    layer.hidden=view!=="home"||!width||!height;
    if(layer.hidden)return;
    for(const {position,dx,dy,soil,line,dot,label} of pins){
      projected.set(...position).project(camera);
      const x=(projected.x+1)*width/2;
      const y=(1-projected.y)*height/2;
      const offscreen=x<0||x>width||y<0||y>height||Math.abs(projected.z)>1;
      line.hidden=dot.hidden=label.hidden=offscreen;
      if(offscreen)continue;
      if(soil){
        const moistureLabel=moisture<55?"Топырақ құрғақ":moisture>65?"Ылғал шамадан асты":"Ылғал жеткілікті";
        if(label.textContent!==moistureLabel)label.textContent=moistureLabel;
        label.dataset.tone=moisture<55||moisture>65?"alert":"normal";
      }
      const margin=label.offsetWidth/2+5;
      const endX=Math.max(margin,Math.min(width-margin,x+width*dx));
      const endY=Math.max(18,Math.min(height-18,y+height*dy));
      const deltaX=endX-x,deltaY=endY-y;
      line.style.left=dot.style.left=x+"px";
      line.style.top=dot.style.top=y+"px";
      line.style.width=Math.hypot(deltaX,deltaY)+"px";
      line.style.transform="rotate("+Math.atan2(deltaY,deltaX)+"rad)";
      label.style.left=endX+"px";
      label.style.top=endY+"px";
    }
  };
};