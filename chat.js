const $=id=>document.getElementById(id),log=$("log"),inp=$("in"),send=$("send"),stop=$("stop"),chat=$("chat");
function readSetting(key,fallback){try{return localStorage.getItem(key)||fallback}catch{return fallback}}
function writeSetting(key,value){try{localStorage.setItem(key,value);return true}catch{return false}}
const modelSelect=$("model"),modeSelect=$("mode");
modelSelect.value=readSetting("sutton_model","auto");modeSelect.value=readSetting("sutton_mode","general");
function updateModelSummary(){ const model=modelSelect.selectedOptions[0]?.textContent?.replace(" · Not configured","")||"Auto · Groq only"; const mode=modeSelect.selectedOptions[0]?.textContent||"General"; const summary=$("modelsummary"); if(summary)summary.textContent=model+" · "+mode; }
modelSelect.onchange=()=>{if(!writeSetting("sutton_model",modelSelect.value))toast("Browser storage is unavailable. This setting will not persist.");updateModelSummary();};
modeSelect.onchange=()=>{if(!writeSetting("sutton_mode",modeSelect.value))toast("Browser storage is unavailable. This setting will not persist.");toast(modeSelect.selectedOptions[0]?.textContent+" mode selected · applies to your next message");updateModelSummary();};
const modelLabels={"groq-fast":"Groq · Fast","groq-smart":"Groq · Reasoning","openai":"OpenAI · GPT-4.1","nvidia":"NVIDIA · NIM","cloudflare":"Cloudflare · Workers AI","openrouter":"OpenRouter · GPT-4.1","gemini":"Google · Gemini 3.8 Flash","claude":"Anthropic · Claude Sonnet"};
const modelProviders={"groq-fast":"groq","groq-smart":"groq","openai":"openai","nvidia":"nvidia","cloudflare":"cloudflare","openrouter":"openrouter","gemini":"gemini","claude":"anthropic"};
let researchReady=false;
async function refreshProviderStatus(){
 const hint=document.querySelector(".modelbar .hint");
 try{
  const response=await fetch("/api/status",{cache:"no-store",headers:{accept:"application/json"}});
  if(!response.ok)throw new Error("Provider status unavailable");
  const data=await response.json(),providers=data.providers||{};
  researchReady=data.services?.research===true;
  const researchOption=modeSelect.querySelector("option[value='research']");
  if(researchOption){researchOption.disabled=!researchReady;researchOption.title=researchReady?"":"Research is unavailable until TAVILY_API_KEY is configured";}
  if(modeSelect.value==="research"&&!researchReady){modeSelect.value="general";writeSetting("sutton_mode","general");toast("Research is unavailable until TAVILY_API_KEY is configured");}
  for(const [value,label] of Object.entries(modelLabels)){
   const option=modelSelect.querySelector('option[value="'+value+'"]');if(!option)continue;
   const ready=providers[modelProviders[value]]===true;option.disabled=!ready;option.textContent=label+(ready?"":" · Not configured");
  }
  if(modelSelect.selectedOptions[0]?.disabled){modelSelect.value="auto";writeSetting("sutton_model","auto");if(hint)hint.textContent="Your saved model is unavailable. Auto selected.";}
  else{const ready=Object.values(providers).filter(Boolean).length;if(hint)hint.textContent=ready?ready+" of 7 providers available":"No AI providers configured. Add a provider key in Vercel.";}
  updateModelSummary();
 }catch(error){researchReady=false;const researchOption=modeSelect.querySelector("option[value=research]");if(researchOption)researchOption.disabled=true;if(hint)hint.textContent="Model availability could not be checked.";}
}
refreshProviderStatus();
const CARDS=[["Explain something","Break down a tricky topic simply","Explain how compound interest works in simple terms"],["Write for me","Draft an email, essay, or post","Help me write a professional email asking for a meeting"],["Plan it out","Build a schedule or step-by-step plan","Help me plan a productive weekly schedule"],["Fix my code","Debug or write a script","Write a Python script that renames all files in a folder"],["Make an image","Describe it and I will draw it","Create an image of a glowing futuristic city at sunset"],["Brainstorm ideas","Get creative project or business ideas","Give me 10 creative side project ideas"]];
let incog=false;
function load(k,d){try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}}
let chats=load("sutton_chats",[]).filter(c=>c.msgs&&c.msgs.length),mem=load("sutton_mem",[]),cur=null,busy=false,activeController=null,activeAssistantMessage=null;
function save(){try{localStorage.setItem("sutton_chats",JSON.stringify(chats.map(c=>({...c,msgs:c.msgs.map(m=>{const {full,fullImg,...r}=m;return r})}))));localStorage.setItem("sutton_mem",JSON.stringify(mem))}catch(e){}}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")save()});
window.addEventListener("pagehide",()=>{if(activeAssistantMessage)activeAssistantMessage.providerLabel="Sutton AI · Interrupted";save();if(activeController)activeController.abort()});
const esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
function md(t){return esc(t).split("```").map((p,i)=>i%2?"<pre><code>"+p.replace(/^\w*\n/,"")+"</code></pre>":p.replace(/^#{1,6} (.+)$/gm,"<b>$1</b>").replace(/^[ \t]*[-*] /gm,"\u2022 ").replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>")).join("")}
function toast(t){const e=$("toast");e.textContent=t;e.className="show";setTimeout(()=>e.className="",2200)}
function closeSide(){$("side").classList.remove("open");$("ov").style.display="none"}
function renderList(){
  const l=$("list");l.innerHTML="";
  if(incog){const b=document.createElement("div");b.className="lab";b.textContent="Incognito: chats are not saved";l.appendChild(b);return}
  if(chats.length){const b=document.createElement("div");b.className="lab";b.textContent="Chats";l.appendChild(b)}
  chats.forEach(c=>{
    const d=document.createElement("div");d.className="ci"+(cur===c?" on":"");
    const s=document.createElement("span");s.textContent=c.title;
    const x=document.createElement("button");x.className="x";x.textContent="\u00d7";x.title="Delete";
    x.onclick=e=>{e.stopPropagation();chats=chats.filter(k=>k!==c);if(cur===c)cur=null;save();render()};
    d.onclick=()=>{cur=c;render();closeSide()};
    d.append(s,x);l.appendChild(d);
  });
}
function hero(){
  log.innerHTML='<div id="hero"><div class="mark">S</div><h2>What can I help with?</h2><p>'+(incog?"Nothing in this chat is saved, and memory is off.":"Ask me anything, or pick one to start.")+'</p><div class="cards">'+CARDS.map((c,i)=>'<button class="card" data-i="'+i+'"><b>'+c[0]+'</b><span>'+c[1]+'</span></button>').join("")+'</div></div>';
  log.querySelectorAll(".card").forEach(b=>b.onclick=()=>{inp.value=CARDS[b.dataset.i][2];go()});
}
function add(role,html){
  const d=document.createElement("div");d.className="msg "+role;
  if(role==="assistant"){const a=document.createElement("div");a.className="av";a.textContent="S";d.appendChild(a)}
  const c=document.createElement("div");c.className="col";
  const b=document.createElement("div");b.className="bub";b.innerHTML=html;
  c.appendChild(b);d.appendChild(c);log.appendChild(d);chat.scrollTop=chat.scrollHeight;
  return {b,c};
}
function addCopy(c,text){
  const bar=document.createElement("div");bar.className="msg-actions";
  const copy=document.createElement("button");copy.textContent="Copy";
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(text);copy.textContent="Copied";setTimeout(()=>copy.textContent="Copy",1400)}catch(e){toast("Clipboard unavailable")}};
  const edit=document.createElement("button");edit.textContent="Edit prompt";
  edit.onclick=()=>{if(!cur)return;const idx=cur.msgs.findIndex(m=>m.role==="assistant"&&m.content===text);if(idx<0)return;let userIdx=idx-1;while(userIdx>=0&&cur.msgs[userIdx].role!=="user")userIdx--;if(userIdx<0)return;const prompt=cur.msgs[userIdx].content;cur.msgs=cur.msgs.slice(0,userIdx);inp.value=prompt;inp.dispatchEvent(new Event("input"));save();render();inp.focus()};
  const share=document.createElement("button");share.textContent="Share";
  share.onclick=async()=>{try{if(navigator.share)await navigator.share({title:"Sutton AI response",text});else{await navigator.clipboard.writeText(text);share.textContent="Copied";setTimeout(()=>share.textContent="Share",1400)}}catch(e){}};
  const good=document.createElement("button");good.textContent="👍 Helpful";
  const bad=document.createElement("button");bad.textContent="👎 Not helpful";
  good.onclick=()=>{good.textContent="✓ Thanks";bad.disabled=true;toast("Feedback noted")};
  bad.onclick=()=>{bad.textContent="✓ Thanks";good.disabled=true;toast("Feedback noted")};
  bar.append(copy,edit,share,good,bad);c.appendChild(bar);
}
function render(){
  log.innerHTML="";
  if(!cur||!cur.msgs.length)hero();
  else cur.msgs.forEach(m=>{const r=add(m.role,m.role==="user"?esc(m.content):md(m.content));if(m.thumbs)r.c.insertBefore(imgStrip(m.thumbs),r.b);if(m.role==="assistant"){if(m.genImg){const bx=document.createElement("div");bx.className="gen";showImg(bx,m);r.c.appendChild(bx)}addCopy(r.c,m.content);if(m.providerLabel){const tag=document.createElement("div");tag.className="provider-tag";tag.textContent=m.providerLabel;r.c.appendChild(tag)}if(m.sources&&m.sources.length){const refs=document.createElement("div");refs.className="source-list";m.sources.forEach((source,i)=>{const a=document.createElement("a");a.href=source.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=(i+1)+". "+source.title;refs.appendChild(a)});r.c.appendChild(refs)}}});
  renderList();$("title").textContent=cur?cur.title:(incog?"Incognito":"Sutton AI");
}
function learn(t){
  if(incog)return t.replace(/\[\[(remember|forget):[^\]]*\]\]/gi,"").trim();
  let n=0;
  t=t.replace(/\[\[remember:\s*([^\]]+?)\s*\]\]/gi,(m,f)=>{f=f.slice(0,200);if(!mem.some(x=>x.toLowerCase()===f.toLowerCase())&&mem.length<40){mem.push(f);n++}return""});
  t=t.replace(/\[\[forget:\s*([^\]]+?)\s*\]\]/gi,(m,k)=>{k=k.toLowerCase();const b=mem.length;mem=mem.filter(x=>!x.toLowerCase().includes(k));if(mem.length<b)toast("Memory updated");return""});
  if(n)toast("Memory saved");
  return t.trim();
}
function splitImg(t){let p=null;t=t.replace(/\[\[image:\s*([^\]]+?)\s*\]\]/gi,(m,x)=>{p=p||x.slice(0,900);return""});return [t.trim(),p]}
function shrinkURL(u,max,q){return new Promise(res=>{const im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);res(c.toDataURL("image/jpeg",q))};im.onerror=()=>res(u);im.src=u})}
function showImg(box,m){
  box.innerHTML="";
  const i=document.createElement("img");i.src=m.fullImg||m.genImg;i.alt="Generated image";
  const a=document.createElement("a");a.className="cp";a.textContent="Download";a.href=m.fullImg||m.genImg;a.download="sutton-ai-image.jpg";
  box.append(i,a);
}
async function fillImg(box,prompt,am){
  try{
    const res=await fetch("/api/image",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({prompt})});
    const d=await res.json();if(!res.ok)throw new Error(d.error||"Image failed");
    am.fullImg=d.image;am.genImg=await shrinkURL(d.image,512,.7);showImg(box,am);
  }catch(e){box.textContent="Sorry, I couldn't create that image ("+e.message+")."}
  chat.scrollTop=chat.scrollHeight;
}
async function readSuttonStream(response,onDelta){
 const reader=response.body?.getReader();
 if(!reader)throw new Error("The streaming response was empty.");
 const decoder=new TextDecoder();let buffer="",reply="",meta={};
 const parseFrame=frame=>{
  const data=frame.split(/\r?\n/).filter(line=>line.startsWith("data:")).map(line=>line.slice(5).trim()).join("\n");
  if(!data)return;
  let event;try{event=JSON.parse(data)}catch{return}
  if(event.error){const error=new Error(event.error);error.partialReply=reply;void reader.cancel().catch(()=>{});throw error}
  if(typeof event.delta==="string"){reply+=event.delta;onDelta(reply)}
  if(event.done)meta=event;
 };
 while(true){
  const {value,done}=await reader.read();
  buffer+=decoder.decode(value||new Uint8Array(),{stream:!done});
  const frames=buffer.split(/\r?\n\r?\n/);buffer=frames.pop()||"";
  for(const frame of frames)parseFrame(frame);
  if(done)break;
 }
 if(buffer.trim())parseFrame(buffer);
 if(!meta.done){const error=new Error("The response stream ended unexpectedly.");error.partialReply=reply;throw error}
 return {...meta,reply};
}
let pending=[];
function imgStrip(th){const d=document.createElement("div");d.className="uimgs";th.forEach(u=>{const i=document.createElement("img");i.src=u;d.appendChild(i)});return d}
function shrink(file,max,q){return new Promise((res,rej)=>{const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL("image/jpeg",q))};im.onerror=()=>{URL.revokeObjectURL(u);rej(new Error("bad image"))};im.src=u})}
async function addFiles(files){
  const allowedTypes=new Set(["image/png","image/jpeg","image/webp","image/gif"]);
  for(const f of files){
    if(!allowedTypes.has(f.type)){toast("Use a PNG, JPEG, WebP, or GIF image.");continue}
    if(f.size>10*1024*1024){toast("Each image must be 10 MB or smaller.");continue}
    if(pending.length>=2){toast("Up to 2 photos per message");break}
    try{let full=await shrink(f,1024,.7);if(full.length>1600000)full=await shrink(f,800,.55);if(full.length>1650000){toast("That image is too large after compression.");continue}pending.push({full,thumb:await shrink(f,160,.6)})}catch(e){toast("Could not read that image")}
  }
  renderPrev();
}
function renderPrev(){
  const p=$("prev");p.innerHTML="";
  pending.forEach((m,i)=>{const d=document.createElement("div");d.className="th";const im=document.createElement("img");im.src=m.thumb;const x=document.createElement("button");x.textContent="\u00d7";x.onclick=()=>{pending.splice(i,1);renderPrev()};d.append(im,x);p.appendChild(d)});
  send.disabled=busy||(!inp.value.trim()&&!pending.length);
}
async function go(){
 const text=inp.value.trim();if((!text&&!pending.length)||busy)return;
 const selectedMode=modeSelect.value;
 if(selectedMode==="research"&&!researchReady){toast("Research is unavailable until TAVILY_API_KEY is configured");return;}
 const modeLabel=modeSelect.selectedOptions[0]?.textContent||"General";
 if(listening){rec.onresult=null;try{rec.abort()}catch(e){}}
 const imgs=pending;pending=[];renderPrev();
 if(!cur){cur={id:String(Date.now()),title:(text||"Photo chat").slice(0,40),msgs:[]};if(!incog)chats.unshift(cur)}
 if(!cur.msgs.length)log.innerHTML="";
 busy=true;send.disabled=true;stop.hidden=false;stop.disabled=false;stop.title="Stop response";
 activeController=new AbortController();activeAssistantMessage=null;
 inp.value="";inp.style.height="auto";
 const m={role:"user",content:text||"Take a look at this image."};
 if(imgs.length){m.thumbs=imgs.map(i=>i.thumb);m.full=imgs.map(i=>i.full)}
 cur.msgs.push(m);
 const ur=add("user",esc(m.content));if(m.thumbs)ur.c.insertBefore(imgStrip(m.thumbs),ur.b);
 renderList();
 const r=add("assistant",'<span class="dots"><i></i><i></i><i></i></span>');
 const keep=new Set(cur.msgs.map((x,i)=>x.full?i:-1).filter(i=>i>=0).slice(-2));
 const payload=cur.msgs.map((x,i)=>keep.has(i)?{role:x.role,content:x.content,images:x.full}:{role:x.role,content:x.content+(x.thumbs?" [a photo was attached here]":"")+(x.genImg?" [an image was generated here]":"")});
 let assistantMessage=null;
 try{
  let researchSources=[],researchContext="";
  if(selectedMode==="research"){
   const search=await fetch("/api/research",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({query:text}),signal:activeController.signal});
   const found=await search.json();if(!search.ok)throw new Error(found.error||"Research search failed.");
   researchSources=found.sources||[];
   researchContext=researchSources.map((source,i)=>"["+String(i+1)+"] "+source.title+"\nURL: "+source.url+"\nDate: "+(source.publishedDate||"Not provided")+"\nExtract: "+source.content).join("\n\n");
  }
  assistantMessage={role:"assistant",content:"",providerLabel:"Sutton AI · "+modeLabel,sources:researchSources};
  cur.msgs.push(assistantMessage);activeAssistantMessage=assistantMessage;
  const streamRequested=modelSelect.value==="auto"||modelSelect.value.startsWith("groq-");
  const res=await fetch("/api/chat",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({messages:payload,memory:incog?[]:mem,model:modelSelect.value,mode:selectedMode,researchContext,stream:streamRequested}),signal:activeController.signal});
  if(!res.ok){const error=await res.json().catch(()=>({}));throw new Error(error.error||"Something went wrong")}
  let d;
  if((res.headers.get("content-type")||"").toLowerCase().includes("text/event-stream")){
   let lastSaved=0;
   d=await readSuttonStream(res,partial=>{
    const follow=chat.scrollHeight-chat.scrollTop-chat.clientHeight<120;assistantMessage.content=partial;r.b.textContent=partial;if(follow)chat.scrollTop=chat.scrollHeight;
    const now=Date.now();if(!incog&&now-lastSaved>400){save();lastSaved=now}
   });
  }else d=await res.json();
  let [reply,ip]=splitImg(learn(d.reply||""));
  if(!reply)reply=ip?"Sure, creating that now!":"Sorry, I could not answer that. Try rephrasing.";
  assistantMessage.content=reply;
  assistantMessage.providerLabel=(d.label||"Sutton AI")+" · "+modeLabel;
  assistantMessage.sources=researchSources;
  const follow=chat.scrollHeight-chat.scrollTop-chat.clientHeight<120;r.b.innerHTML=md(reply);if(follow)chat.scrollTop=chat.scrollHeight;
  activeAssistantMessage=null;activeController=null;stop.hidden=true;
  let box=null;
  if(ip){box=document.createElement("div");box.className="gen";box.innerHTML='<div class="ph">Creating your image...</div>';r.c.appendChild(box)}
  addCopy(r.c,reply);
  const providerTag=document.createElement("div");providerTag.className="provider-tag";providerTag.textContent=d.label||"Sutton AI";r.c.appendChild(providerTag);
  if(ip)await fillImg(box,ip,assistantMessage);
 }catch(e){
  const aborted=e.name==="AbortError"||activeController?.signal.aborted;
  const partial=assistantMessage?.content||e.partialReply||"";
  if(aborted||e.partialReply){
   if(partial){
    if(assistantMessage){assistantMessage.content=partial;assistantMessage.providerLabel="Sutton AI · "+(aborted?"Stopped":"Interrupted")}
    r.b.textContent=partial;addCopy(r.c,partial);
    const tag=document.createElement("div");tag.className="provider-tag";tag.textContent=aborted?"Stopped":"Interrupted";r.c.appendChild(tag);
   }else{
    if(assistantMessage){const ai=cur.msgs.indexOf(assistantMessage);if(ai>=0)cur.msgs.splice(ai,1)}
    const ui=cur.msgs.lastIndexOf(m);if(ui>=0)cur.msgs.splice(ui,1);
    r.b.textContent="Response stopped before a reply arrived.";inp.value=text;pending=imgs;renderPrev();
   }
  }else{
   if(assistantMessage){const ai=cur.msgs.indexOf(assistantMessage);if(ai>=0)cur.msgs.splice(ai,1)}
   const ui=cur.msgs.lastIndexOf(m);if(ui>=0)cur.msgs.splice(ui,1);
   r.b.textContent="Error: "+e.message;inp.value=text;pending=imgs;renderPrev();
  }
 }finally{
  save();busy=false;activeController=null;activeAssistantMessage=null;stop.hidden=true;stop.disabled=false;stop.title="Stop response";
  renderPrev();renderList();
 }
}
inp.addEventListener("input",()=>{inp.style.height="auto";inp.style.height=inp.scrollHeight+"px";renderPrev()});
inp.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();go()}});
send.onclick=go;
stop.onclick=()=>{if(activeController&&!activeController.signal.aborted){stop.disabled=true;stop.title="Stopping response…";activeController.abort()}};
$("attach").onclick=()=>$("file").click();
$("file").onchange=e=>{addFiles(e.target.files);e.target.value=""};
inp.addEventListener("paste",e=>{const f=[...(e.clipboardData&&e.clipboardData.files||[])];if(f.length){e.preventDefault();addFiles(f)}});
document.addEventListener("dragover",e=>e.preventDefault());
document.addEventListener("drop",e=>{e.preventDefault();addFiles(e.dataTransfer.files)});
$("newb").onclick=()=>{cur=null;render();closeSide()};
$("menu").onclick=()=>{$("side").classList.add("open");$("ov").style.display="block"};
$("ov").onclick=closeSide;
$("memb").onclick=()=>{if(incog){toast("Memory is off in incognito");return}renderMem();$("modal").style.display="flex";closeSide()};
$("mclose").onclick=()=>{$("modal").style.display="none"};
$("modal").onclick=e=>{if(e.target.id==="modal")$("modal").style.display="none"};
$("maddb").onclick=()=>{const v=$("madd").value.trim().slice(0,200);if(v&&mem.length<40){mem.push(v);$("madd").value="";save();renderMem()}};
$("mclear").onclick=()=>{mem=[];save();renderMem()};
function openSettings(){
 $("settingsmodal").setAttribute("aria-hidden","false");
 $("settingsmodal").style.display="flex";
 syncThemeControls();
 closeSide();
 $("theme-select").focus();
}
function closeSettings(){
 $("settingsmodal").style.display="none";
 $("settingsmodal").setAttribute("aria-hidden","true");
 $("settingsb").focus();
}
$("settingsb").onclick=openSettings;
$("settings-close").onclick=closeSettings;
$("settings-done").onclick=closeSettings;
$("settingsmodal").addEventListener("click",event=>{if(event.target.id==="settingsmodal")closeSettings()});
if(location.hash==="#settings")openSettings();
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let rec=null,listening=false,base="";
if(!SR)$("mic").style.display="none";
$("mic").onclick=()=>{
  if(!SR)return;
  if(listening){try{rec.stop()}catch(e){}return}
  rec=new SR();rec.lang=navigator.language||"en-US";rec.interimResults=true;rec.continuous=true;
  base=inp.value&&!/\s$/.test(inp.value)?inp.value+" ":inp.value;
  rec.onstart=()=>{listening=true;$("mic").classList.add("on")};
  rec.onresult=e=>{let t="";for(let i=0;i<e.results.length;i++)t+=e.results[i][0].transcript;inp.value=base+t;inp.dispatchEvent(new Event("input"))};
  rec.onerror=e=>{if(e.error==="not-allowed"||e.error==="service-not-allowed")toast("Microphone is blocked. Allow it in your browser settings.");else if(e.error!=="no-speech"&&e.error!=="aborted")toast("Voice input error: "+e.error)};
  rec.onend=()=>{listening=false;$("mic").classList.remove("on");inp.focus()};
  try{rec.start()}catch(e){}
};
function setIncog(on){
  if(busy){toast("Wait for the reply to finish");return}
  incog=on;document.body.classList.toggle("incog",on);
  $("incl").textContent=on?"Leave incognito":"Incognito";
  cur=null;render();closeSide();
  toast(on?"Incognito on: chats and memory are not saved":"Incognito off");
}
$("incb").onclick=()=>setIncog(!incog);

/* Interactive workspace controls */
const filterInput=$("chatfilter");
function filterChatList(){
 const q=filterInput.value.trim().toLowerCase();
 document.querySelectorAll("#list .ci").forEach(el=>{el.style.display=el.textContent.toLowerCase().includes(q)?"flex":"none"});
}
filterInput.addEventListener("input",filterChatList);
const originalRenderList=renderList;
renderList=function(){originalRenderList();filterChatList()};
function exportConversation(){
 if(!cur||!cur.msgs.length){toast("There is no conversation to export yet");return}
 const text=cur.msgs.map(m=>(m.role==="user"?"You":"Sutton AI")+":\n"+m.content).join("\n\n---\n\n");
 const blob=new Blob([text],{type:"text/markdown;charset=utf-8"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=(cur.title||"sutton-ai-chat").replace(/[^a-z0-9-_]+/gi,"-").slice(0,48)+".md";
 document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);toast("Conversation exported");
}
$("exportchat").onclick=exportConversation;
$("clearchat").onclick=()=>{
 if(!cur||!cur.msgs.length){toast("This chat is already empty");return}
 if(!confirm("Clear all messages in this conversation? This cannot be undone."))return;
 cur.msgs=[];save();render();toast("Conversation cleared");
};
const themeSelect=$("theme-select");
function syncThemeControls(theme=window.SuttonTheme?.get()||"normal"){
 if(themeSelect)themeSelect.value=theme;
 $("themetoggle").textContent=theme==="dark"?"Light theme":"Dark theme";
}
function applyTheme(theme){
 const saved=window.SuttonTheme?.set(theme)??false;
 syncThemeControls(window.SuttonTheme?.get()||"normal");
 if(!saved)toast("Browser storage is unavailable. Your theme may not persist.");
}
syncThemeControls();
themeSelect.addEventListener("change",()=>applyTheme(themeSelect.value));
$("themetoggle").onclick=()=>applyTheme(window.SuttonTheme?.get()==="dark"?"normal":"dark");
window.addEventListener("sutton-theme-change",event=>syncThemeControls(event.detail?.theme));
function openShortcuts(){$("shortcutmodal").style.display="flex"}
function closeShortcuts(){$("shortcutmodal").style.display="none"}
$("shortcuts").onclick=openShortcuts;
$("closeshortcuts").onclick=closeShortcuts;
$("shortcutmodal").addEventListener("click",e=>{if(e.target.id==="shortcutmodal")closeShortcuts()});
filterInput.addEventListener("keydown",e=>{if(e.key==="Escape"){filterInput.value="";filterChatList();filterInput.blur()}});
document.addEventListener("keydown",e=>{
 const mod=e.ctrlKey||e.metaKey;
 if(e.key==="Escape"){closeShortcuts();if($("modal").style.display==="flex")$("modal").style.display="none";if($("settingsmodal").style.display==="flex")closeSettings();return}
 if(mod&&e.key.toLowerCase()==="k"){e.preventDefault();filterInput.focus();filterInput.select()}
 if(mod&&e.shiftKey&&e.key.toLowerCase()==="o"){e.preventDefault();$("newb").click();inp.focus()}
 if(mod&&e.key==="/"){e.preventDefault();inp.focus()}
});

render();
