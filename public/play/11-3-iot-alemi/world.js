
"use strict";
const chapters=[
 {n:33, title:"Заттар интернеті", name:"Ақылды жылыжай", note:"Датчиктер, байланыс және суару"},
 {n:34, title:"Мобильді қосымша интерфейсін құру", name:"Интерфейс зертханасы", note:"MIT App Inventor · Designer"},
 {n:35, title:"Мобильді қосымша: блоктармен бағдарламалау", name:"Сәлем станциясы", note:"MIT App Inventor · Blocks"},
 {n:36, title:"Қосымшадағы тармақталу алгоритмі", name:"Құпия қақпа", note:"if · else if · else"}
];
const $=id=>document.getElementById(id), hub=$("world"), chapter=$("chapter"), room=$("rooms"), route=$("route");
const savedKey="iot-alemi-33-35-completed-v1";
let current=-1, completed=0, busy=false, storageWorks=true, previewMode=false;
const views=new Map(), missionState=new Map();
const missionCounts=[6,6,5,4];
try{
  const n=Number(localStorage.getItem(savedKey));
  if(Number.isInteger(n)&&n>=0&&n<=chapters.length)completed=n;
}catch{storageWorks=false;}
function renderMap(){
 const full=completed===chapters.length;
 $("progress").setAttribute("aria-label",completed+" / "+chapters.length+" аяқталды");
 $("progress").innerHTML='<span class="track-dots" aria-hidden="true">'+chapters.map((_,i)=>'<i class="'+(i<completed?"done":i===completed?"now":"")+'"></i>').join("")+'</span><span>'+completed+"/"+chapters.length+'</span>';
 $("continue").innerHTML=(full?"Маршрутты қайта қарау":completed?"Келесі аймаққа өту":"Маршрутты бастау")+' <span aria-hidden="true">↗</span>';
 $("mission-info").textContent=full?"Төрт аймақ та аяқталды. Қалаған сабағыңды қайта аша аласың.":
  "Жылыжайды іске қос, қосымшаны құрастыр, блоктарды жина және құпия қақпаны аш.";
 route.innerHTML=chapters.map((entry,i)=>{
   const lock=i>completed;
   const text=i<completed?"✓ Аяқталды":lock?"Құлыптаулы":entry.note;
   return '<li><button type="button" data-zone="'+i+'" data-current="'+(i===completed)+'"'+(lock?" disabled":"")+
     '><span class="route-no">'+entry.n+'</span><span class="route-name">'+entry.name+
     '</span><span class="route-note">'+text+'</span><span class="route-lock" aria-hidden="true"></span></button></li>';
 }).join("");
 $("notice").textContent=storageWorks?"Аяқталған сабақтар осы браузерде сақталады.":"Бұл браузерде сақтау шектеулі. Прогресс осы сессияда қолжетімді.";
 window.worldMap?.progress(completed);
}
function goto(i){
 if(busy||i<0||i>=chapters.length||i>completed)return;
 busy=true;
 const ready=()=>{
   busy=false;
   open(i);
 };
 window.worldMap?window.worldMap.travel(i,ready):ready();
}
function open(i, preview=false){
 if(i<0||i>=chapters.length||(!preview&&i>completed))return;
 previewMode=preview;
 current=i;
 const info=chapters[i];
 if(!views.has(i)){
   const iframe=document.createElement("iframe");
   iframe.title=info.n+" · "+info.title;
   iframe.src="./lesson-"+info.n+".html";
   iframe.referrerPolicy="no-referrer";
   room.append(iframe);
   views.set(i,iframe);
 }
 for(const [key,node] of views){node.hidden=key!==i;node.contentWindow?.postMessage({type:"iot-alemi-visible",active:key===i},location.origin);}
 $("chapter-id").textContent=info.n+"-сабақ"+(previewMode?" · Алдын ала көру":"");
 $("chapter-name").textContent=info.title;
 renderMissionHud();
 updateContinue();
 hub.hidden=true;
 chapter.hidden=false;
 $("back").focus();
}
function renderMissionHud(){
 const total=missionCounts[current];
 const {done=0,active=0}=missionState.get(current)||{};
 const hud=$("mission-hud");
 const track=document.createElement("span");
 track.className="track-dots";
 track.setAttribute("aria-hidden","true");
 for(let i=0;i<total;i++){
   const mark=document.createElement("i");
   mark.className=i<done?"done":i===active?"now":"";
   track.append(mark);
 }
 hud.replaceChildren(track,document.createTextNode(done+"/"+total));
 hud.setAttribute("aria-label",done+" / "+total+" миссия орындалды");
}
function updateContinue(){
 const shown=!previewMode&&current>=0&&current<completed;
 const control=$("next-zone");
 control.hidden=!shown;
 control.textContent=current===chapters.length-1?"Маршрутты аяқтау ✓":"Келесі аймақ →";
}
function close(focus=true){
 const old=current;
 if(views.has(old)){const view=views.get(old);if(previewMode||old<completed){view.remove();views.delete(old);missionState.delete(old);}else view.contentWindow?.postMessage({type:"iot-alemi-visible",active:false},location.origin);}
 if(previewMode){
   const page=new URL(location.href); page.searchParams.delete("preview");
   history.replaceState(null,"",page);
 }
 previewMode=false;
 current=-1;
 chapter.hidden=true;hub.hidden=false;
 renderMap();
 if(focus)(route.querySelector('[data-zone="'+(completed<chapters.length?completed:old)+'"]')||$("continue")).focus({preventScroll:true});
}
function unlock(index){
 if(index!==completed)return;
 completed++;
 try{localStorage.setItem(savedKey,String(completed));}catch{storageWorks=false;}
 renderMap();updateContinue();
}
addEventListener("message",event=>{
 if(current<0||event.origin!==location.origin)return;
 if(event.source!==views.get(current)?.contentWindow)return;
 const value=event.data;
 if(value?.lesson!==chapters[current].n)return;
 if(value.type==="iot-alemi-complete"&&!previewMode)unlock(current);
 const total=missionCounts[current];
 if(value.type==="iot-alemi-mission"&&value.total===total&&
    Number.isInteger(value.done)&&value.done>=0&&value.done<=total&&
    Number.isInteger(value.active)&&value.active>=0&&value.active<total){
   const previous=missionState.get(current);
   if(previous?.done===value.done&&previous.active===value.active)return;
   missionState.set(current,{done:value.done,active:value.active});
   renderMissionHud();
 }
});
$("continue").addEventListener("click",()=>goto(completed<chapters.length?completed:0));
$("back").addEventListener("click",()=>close());
$("next-zone").addEventListener("click",()=>{
 if(current<0||current>=completed)return;
 const target=current+1;
 close(target===chapters.length);
 if(target<chapters.length)goto(target);
});
document.addEventListener("click",event=>{
 const button=event.target.closest?.("button[data-zone]");
 if(button&&!button.disabled)goto(Number(button.dataset.zone));
});
renderMap();

const requestedLesson=new URLSearchParams(location.search).get("preview");
const previewIndex=chapters.findIndex(item=>String(item.n)===requestedLesson);
if(previewIndex>=0)open(previewIndex,true);
