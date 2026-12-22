
"use strict";
if (window.parent===window) location.replace("./index.html");
addEventListener("message",e=>{
 if(e.source===parent&&e.origin===location.origin&&e.data?.type==="iot-alemi-visible")window.iotWorldPaused=!e.data.active;
});
const $=id=>document.getElementById(id), program=$("program"), trace=$("trace");
const choices={empty:"Ескерту · Кодты енгізіңіз",open:"Рұқсат · Қош келдіңіз",denied:"Бас тарту · Қате"};
const human={empty:"Кодты енгізіңіз",open:"Қош келдіңіз",denied:"Қате"};
const check={
 empty:{label:'TextBox1.Text = ""',test:c=>c.text===""},
 code:{label:'TextBox1.Text = "IOT36"',test:c=>c.text==="IOT36"},
 notCode:{label:'TextBox1.Text ≠ "IOT36"',test:c=>c.text!=="IOT36"},
 filled:{label:'TextBox1.Text ≠ ""',test:c=>c.text!==""},
 card:{label:"Карта белсенді",test:c=>c.card},
 codeCard:{label:"Код дұрыс AND карта белсенді",test:c=>c.text==="IOT36"&&c.card},
 codeOrCard:{label:"Код дұрыс OR карта белсенді",test:c=>c.text==="IOT36"||c.card},
 safe:{label:"Код дұрыс AND (карта OR қонақ) AND NOT жөндеу",test:c=>c.text==="IOT36"&&(c.card||c.guest)&&!c.down},
 excludesGuest:{label:"Код дұрыс AND карта AND NOT жөндеу",test:c=>c.text==="IOT36"&&c.card&&!c.down},
 ignoresDown:{label:"Код дұрыс AND (карта OR қонақ)",test:c=>c.text==="IOT36"&&(c.card||c.guest)},
 ignoresCode:{label:"(Код дұрыс AND карта) OR қонақ",test:c=>c.text==="IOT36"&&c.card||c.guest}
};
const sample=(label,text,expected,flags={})=>({label,text,expected,card:false,guest:false,down:false,...flags});
const empty=sample("Бос өріс","","empty");
const good=sample("Дұрыс код","IOT36","open");
const wrong=sample("Қате код","IOT35","denied");
const levels=[
 {title:"Қақпаны іске қос",tag:"if / else",hint:"Дұрыс код қақпаны ашсын. Қате кодқа рұқсат берме.", options:["code","notCode","filled"],
  conditions:["code"], outcomes:["open","denied"], flags:[], cases:[good,wrong]},
 {title:"Бос өрісті өңде",tag:"if / else if / else",hint:"Бос енгізуді бірінші тексер. Содан кейін кодты салыстыр. Үшінші тармақ қалған жағдайларды қамтиды.",
  options:["empty","code","filled","notCode"],conditions:["empty","code"],outcomes:["empty","open","denied"],flags:[],cases:[empty,good,wrong]},
 {title:"Кіру картасын қос",tag:"AND",hint:"Дұрыс код пен белсенді карта бірге керек. Бос кодқа бөлек ескерту бер.",
  options:["empty","code","card","codeCard","codeOrCard"],conditions:["empty","codeCard"],outcomes:["empty","open","denied"],flags:["card"],cases:[empty,
   sample("Дұрыс код + карта","IOT36","open",{card:true}),sample("Қате код + карта","IOT35","denied",{card:true}),sample("Картасыз","IOT36","denied")]},
 {title:"Түнгі ақауды жөнде",tag:"AND · OR · NOT",hint:"Кодпен бірге карта немесе қонақ рұқсаты қажет. Жөндеу жүріп жатса, ешкімге рұқсат берме. Қате орнатылған екінші шартты түзет.",
  options:["empty","safe","excludesGuest","ignoresDown","ignoresCode"], conditions:["empty","safe"],outcomes:["empty","open","denied"],
  flags:["card","guest","down"],preset:true,cases:[empty,sample("Картамен","IOT36","open",{card:true}),sample("Қонақ","IOT36","open",{guest:true}),
   sample("Жөндеу кезінде","IOT36","denied",{card:true,down:true}),sample("Қате код + қонақ","IOT35","denied",{guest:true}),
   sample("Рұқсатсыз","IOT36","denied")]}
];
const names={card:"Карта белсенді",guest:"Қонақ рұқсаты бар",down:"Жөндеу жүріп жатыр"};
const esc=v=>String(v).replace(/[&<>"']/g,k=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[k]);
let phase=0, rules=[], logged={}, done=false;
const mission=()=>levels[phase];
const ready=()=>rules.every((r,i)=>r.out&&(i===rules.length-1||r.check));
function correct(){
 return rules.every((r,i)=>r.out===mission().outcomes[i]&&(i>=mission().conditions.length||r.check===mission().conditions[i]));
}
function select(index,key,items,label){
 return '<select data-row="'+index+'" data-prop="'+key+'" aria-label="'+label+'"><option value="">'+label+'</option>'+
 Object.entries(items).map(([code,text])=>'<option value="'+code+'"'+(rules[index][key]===code?" selected":"")+'>'+esc(text)+'</option>').join("")+'</select>';
}
function flags(){
 return Object.keys(names).reduce((acc,k)=>{acc[k]=Boolean($("flag-"+k)?.checked);return acc;},{});
}
const passed=()=>mission().cases.filter((_,i)=>logged[i]?.pass).length;
function metrics(){
 window.missionHud(done ? levels.length : phase, levels.length, phase);
 const n=passed(), target=mission().cases.length;
 $("progress").textContent=(phase+1)+" / "+levels.length+" миссия · "+n+" / "+target+" сынақ";
 const fin=$("finish");
 fin.disabled=done||n!==target||!correct();
 fin.textContent=done?"Миссиялар орындалды ✓":phase===levels.length-1?"Маршрутты аяқтау ✓":"Келесі миссия →";
 trace.innerHTML=mission().cases.map((item,id)=>{
  const data=logged[id];return '<li><b>'+item.label+'</b> · '+(data?esc(data.actual)+' <span class="'+(data.pass?"pass":"miss")+
    '">'+(data.pass?"✓":"✕")+'</span>':"Сыналмады")+'</li>';
 }).join("");
}
function go(index){
 phase=index;logged={};done=false;$("code").value="";
 const item=mission();
 rules=Array.from({length:item.outcomes.length},()=>({check:"",out:""}));
 if(item.preset)rules=[{check:"empty",out:"empty"},{check:"ignoresDown",out:"open"},{check:"",out:"denied"}];
 $("mission-title").textContent=(phase+1)+". "+item.title;
 $("mission-hint").textContent=item.hint;
 $("rule-mode").textContent=item.tag;
 $("scene").dataset.level=String(phase);
 $("flags").innerHTML=item.flags.map(key=>'<label><input type="checkbox" id="flag-'+key+'"> '+names[key]+'</label>').join("");
 const conditions=Object.fromEntries(item.options.map(k=>[k,check[k].label]));
 program.innerHTML=rules.map((r,i)=>{
  const last=i===rules.length-1;
  return '<div class="rule" id="branch-'+i+'"><p class="tag">'+(last?"else":i?"else if":"if")+'</p>'+
   (last?'<p class="hint">Қалған жағдайлар</p>':select(i,"check",conditions,"Шартты таңда"))+
   '<div class="out">'+select(i,"out",choices,"Әрекетті таңда")+'</div></div>';
 }).join("");
 $("tests").innerHTML=item.cases.map((c,i)=>'<button class="test" type="button" data-case="'+i+'">'+c.label+'</button>').join("");
 $("status").classList.remove("complete");
 $("status").textContent=item.preset?"«Жөндеу кезінде» сынағын іске қосып, қатені байқа.":"Блоктарды жинап, әр жағдайды тексер.";
 window.gateSignal("idle","Сынақты күтіп тұр");
 metrics();
}
function evaluate(input){
 if(done)return;
 if(!ready()){$("status").textContent="Алдымен барлық шарттар мен әрекеттерді таңда.";return;}
 let branch=rules.findIndex((row,i)=>i===rules.length-1||check[row.check].test(input));
 const mode=rules[branch].out, actual=human[mode];
 for(let i=0;i<rules.length;i++)$("branch-"+i).dataset.active=String(i===branch);
 window.gateSignal(mode,actual+(mode==="open"?" · Қақпа ашылды":""));
 const index=mission().cases.findIndex(item=>["text","card","guest","down"].every(k=>item[k]===input[k]));
 if(index>=0)logged[index]={actual,pass:mode===mission().cases[index].expected};
 const path=branch===rules.length-1?"else":branch===0?"if":"else if";
 $("status").textContent=passed()===mission().cases.length?
  (correct()?"Барлық сынақ сәтті. Келесі қадамға өт.":"Сынақтар өтті. Блоктардың ретін және шартын тағы тексер."):
  path+" → «"+actual+"». "+(index<0?"Бұл еркін сынақ.":logged[index].pass?"Бұл жауап дұрыс.":"Тармақтың шарты мен әрекетін тексер.");
 metrics();
}
program.addEventListener("change",e=>{
 const node=e.target;if(node.tagName!=="SELECT"||done)return;
 rules[Number(node.dataset.row)][node.dataset.prop]=node.value;logged={};
 for(let i=0;i<rules.length;i++)$("branch-"+i).dataset.active="false";
 $("status").textContent="Блок өзгерді. Осы миссияның жағдайларын қайта сына.";
 window.gateSignal("idle","Сынақты күтіп тұр");metrics();
});
$("tests").addEventListener("click",e=>{
 const button=e.target.closest("[data-case]");if(!button)return;
 const input=mission().cases[Number(button.dataset.case)];$("code").value=input.text;
 for(const key of Object.keys(names)){const field=$("flag-"+key);if(field)field.checked=input[key];}
 evaluate(input);
});
$("test-form").addEventListener("submit",e=>{e.preventDefault();evaluate({text:$("code").value,...flags()});});
$("finish").addEventListener("click",()=>{
 if(done||passed()!==mission().cases.length||!correct())return;
 if(phase+1<levels.length){go(phase+1);$("mission-title").focus({preventScroll:true});return;}
 done=true;
 $("status").textContent="Төрт миссия аяқталды. Бос енгізу, код, карта және жөндеу режимі тексерілді.";
 $("status").classList.add("complete");
 window.gateSignal("open","Маршрут аяқталды · Қақпа ашық");
 program.querySelectorAll("select").forEach(node=>node.disabled=true);metrics();
 if(parent!==window)parent.postMessage({type:"iot-alemi-complete",lesson:36},location.origin);
});
go(0);
