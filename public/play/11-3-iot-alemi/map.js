
(() => {
"use strict";
const model=document.querySelector("#model"), markers=document.querySelector("#markers");
const art=model.querySelector("img"), labels=["Ақылды жылыжай","Интерфейс зертханасы","Сәлем станциясы","Құпия қақпа"];
const coords=[[30.6,35.7],[51.8,47.2],[68.3,59.2],[86.4,73.2]];
const pins=coords.map(([x,y],i)=>{
 const pin=document.createElement("button");
 pin.type="button";pin.className="pin";pin.dataset.zone=i;
 pin.style.setProperty("--x",x+"%");pin.style.setProperty("--y",y+"%");
 pin.setAttribute("aria-label",(33+i)+" · "+labels[i]);
 pin.innerHTML='<span class="pin-icon" aria-hidden="true"></span><span class="pin-number">'+(33+i)+'</span><span class="pin-name">'+labels[i]+'</span>';
 markers.append(pin);return pin;
});
let current=0;
function progress(value){
 current=value;
 pins.forEach((p,i)=>{
   p.disabled=i>value;p.dataset.locked=String(i>value);
   p.dataset.current=String(i===value);p.dataset.done=String(i<value);
 });
}
function travel(i,callback){
 if(matchMedia("(prefers-reduced-motion: reduce)").matches){callback();return;}
 model.dataset.travel=String(i);
 pins[i].classList.add("traveling");
 setTimeout(()=>{
  delete model.dataset.travel;pins[i].classList.remove("traveling");callback();
 },390);
}
window.worldMap={progress,travel};
progress(current);
if(art.complete&&art.naturalWidth)model.dataset.rendered="true";
else art.addEventListener("load",()=>{model.dataset.rendered="true";},{once:true});
})();
