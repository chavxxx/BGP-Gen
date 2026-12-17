import { validatePeer } from "./validator.js";
import { generatePeer } from "./generators.js";

const $ = id => document.getElementById(id);
const STORAGE_KEY = "bgp-rules-generator-project-v1";
const defaults = () => ({
  id: crypto.randomUUID(), platform:"mikrotik", family:"ipv4", sessionType:"ebgp",
  name:"TRANSIT-1", localAs:"65001", remoteAs:"65002", localAddress:"192.0.2.1",
  neighborAddress:"192.0.2.2", routerId:"192.0.2.1", description:"Upstream Transit",
  importPrefixes:["0.0.0.0/0"], importDefault:"reject", localPreference:"300", weight:"0",
  importMed:"", importCommunity:"", asPathPolicy:"none",
  exportPrefixes:["203.0.113.0/24"], exportDefault:"reject", prependCount:"0",
  exportMed:"", exportCommunity:"", communityMode:"add", removePrivateAs:"no",
  role:"primary", bandwidthMbps:"10000", keepalive:"30", holdTime:"90", connectRetry:"30",
  maxPrefixes:"", maxPrefixAction:"warning", bfd:"no", bfdInterval:"300", bfdMultiplier:"3",
  multihop:"no", nextHopSelf:"no", gracefulRestart:"no", sendCommunities:"yes",
  rpki:"none", notes:""
});
let project = {name:"ISP BGP Configuration", peers:[defaults()]};
let activeId = project.peers[0].id;
let generated = "";
let deferredInstall = null;

function activePeer(){return project.peers.find(p=>p.id===activeId) || project.peers[0];}
function readForm(){
  const p = activePeer();
  document.querySelectorAll("[data-field]").forEach(el=>{
    const key=el.dataset.field;
    if(el.tagName==="TEXTAREA" && ["importPrefixes","exportPrefixes"].includes(key)) p[key]=el.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    else p[key]=el.value;
  });
  p.name=p.name.trim().replace(/[^A-Za-z0-9_-]/g,"_").slice(0,40);
  project.name=$("project-name").value.trim() || "Untitled BGP Project";
  return p;
}
function writeForm(){
  const p=activePeer();
  document.querySelectorAll("[data-field]").forEach(el=>{
    const key=el.dataset.field;
    el.value=Array.isArray(p[key])?p[key].join("\n"):(p[key] ?? "");
  });
  $("peer-title").textContent=p.name;
  $("peer-kind").textContent=`${p.sessionType.toUpperCase()} · ${p.family.toUpperCase()}`;
  $("project-name").value=project.name;
  renderPeerList();
  renderValidation();
}
function renderPeerList(){
  $("peer-list").innerHTML="";
  project.peers.forEach(p=>{
    const b=document.createElement("button");
    b.className="peer-item"+(p.id===activeId?" active":"");
    b.innerHTML=`<strong></strong><small></small>`;
    b.querySelector("strong").textContent=p.name;
    b.querySelector("small").textContent=`${p.platform==="mikrotik"?"MikroTik":"Juniper"} · ${p.sessionType} · ${p.family}`;
    b.onclick=()=>{readForm();activeId=p.id;writeForm();};
    $("peer-list").append(b);
  });
}
function renderValidation(){
  const result=validatePeer(activePeer()),box=$("validation-summary");
  box.innerHTML="";
  if(!result.errors.length&&!result.warnings.length){box.innerHTML='<div class="ok">✓ No local validation issues detected.</div>';return result;}
  if(result.errors.length){const h=document.createElement("strong");h.className="error";h.textContent="Errors";box.append(h);const ul=document.createElement("ul");result.errors.forEach(x=>{const li=document.createElement("li");li.className="error";li.textContent=x;ul.append(li)});box.append(ul);}
  if(result.warnings.length){const h=document.createElement("strong");h.className="warning";h.textContent="Warnings";box.append(h);const ul=document.createElement("ul");result.warnings.forEach(x=>{const li=document.createElement("li");li.className="warning";li.textContent=x;ul.append(li)});box.append(ul);}
  return result;
}
function generateAll(){
  readForm();
  const blocks=[],report=[];
  for(const p of project.peers){
    const v=validatePeer(p);
    report.push({name:p.name,errors:v.errors,warnings:v.warnings});
    if(v.errors.length) continue;
    blocks.push(`# ==================== ${p.name} ====================\n${generatePeer(p)}`);
  }
  if(!blocks.length){generated="";$("cli-output").textContent="No configuration generated. Fix validation errors first."; $("output-status").textContent="Generation blocked: all peers have errors.";return false;}
  generated=blocks.join("\n\n");
  $("cli-output").textContent=generated;
  const bad=report.filter(x=>x.errors.length).length;
  const warns=report.reduce((n,x)=>n+x.warnings.length,0);
  $("output-status").textContent=`Generated ${blocks.length}/${project.peers.length} peers. ${bad} peer(s) blocked by errors; ${warns} warning(s). Review all platform-specific markers.`;
  return true;
}
function download(name,content,type="text/plain"){
  const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);
}
document.querySelectorAll("[data-field]").forEach(el=>{
  el.addEventListener("input",()=>{readForm();$("peer-title").textContent=activePeer().name;$("peer-kind").textContent=`${activePeer().sessionType.toUpperCase()} · ${activePeer().family.toUpperCase()}`;renderPeerList();renderValidation();});
  el.addEventListener("change",()=>{readForm();renderValidation();});
});
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>{
  document.querySelectorAll("[data-view]").forEach(x=>x.classList.toggle("active",x===b));
  document.querySelectorAll(".view").forEach(x=>x.classList.toggle("hidden",x.id!==`view-${b.dataset.view}`));
  if(b.dataset.view==="output" && !generated) generateAll();
}));
$("new-peer").onclick=()=>{readForm();const p=defaults();p.name=`PEER-${project.peers.length+1}`;p.localAddress="";p.neighborAddress="";p.exportPrefixes=[];p.importPrefixes=[];project.peers.push(p);activeId=p.id;writeForm();};
$("delete-peer").onclick=()=>{if(project.peers.length===1){alert("A project must contain at least one peer.");return;}project.peers=project.peers.filter(p=>p.id!==activeId);activeId=project.peers[0].id;writeForm();};
$("save-project").onclick=()=>{readForm();localStorage.setItem(STORAGE_KEY,JSON.stringify(project));alert("Project saved in this browser on this device.");};
$("export-json").onclick=()=>{readForm();download("bgp-project.json",JSON.stringify(project,null,2),"application/json");};
$("import-json").onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{const x=JSON.parse(await f.text());if(!x||!Array.isArray(x.peers)||!x.peers.length)throw new Error("Project must contain a non-empty peers array.");project=x;project.name=String(project.name||"Imported project");project.peers=project.peers.map(p=>({...defaults(),...p,id:p.id||crypto.randomUUID()}));activeId=project.peers[0].id;writeForm();alert("Project imported. Review and validate before generating.");}
  catch(err){alert("Import failed: "+err.message);}e.target.value="";
};
$("generate-peer").onclick=()=>{readForm();const v=renderValidation();if(v.errors.length){alert("Fix validation errors before generating this peer.");return;}generated=generatePeer(activePeer());$("cli-output").textContent=generated;$("output-status").textContent=`Generated ${activePeer().name}. Review warnings and platform-specific notes.`;document.querySelector('[data-view="output"]').click();};
$("validate-peer").onclick=()=>{readForm();renderValidation();};
$("regenerate-all").onclick=generateAll;
$("copy-output").onclick=async()=>{if(!generated){alert("Generate output first.");return;}try{await navigator.clipboard.writeText(generated);$("output-status").textContent="CLI copied to clipboard.";}catch{alert("Clipboard access unavailable. Select and copy the output manually.");}};
$("download-output").onclick=()=>{if(!generated&&!generateAll())return;const platforms=new Set(project.peers.map(p=>p.platform));const ext=platforms.size===1&&platforms.has("mikrotik")?"rsc":"set";download(`bgp-configuration.${ext}`,generated);};
$("download-report").onclick=()=>{readForm();const report=project.peers.map(p=>({peer:p.name,platform:p.platform,...validatePeer(p)}));download("bgp-validation-report.json",JSON.stringify({project:project.name,generatedAt:new Date().toISOString(),peers:report},null,2),"application/json");};
$("project-name").addEventListener("input",()=>{project.name=$("project-name").value;});
try{const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||"null");if(saved?.peers?.length){project=saved;activeId=project.peers[0].id;}}catch{}
writeForm();

window.addEventListener("online",()=>setStatus());
window.addEventListener("offline",()=>setStatus());
function setStatus(){$("offline-status").textContent=navigator.onLine?"Online · offline cache available":"Offline · app available";$("offline-status").style.color=navigator.onLine?"#76d6a2":"#f0ca7c";}
setStatus();
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(e=>console.warn("Service worker registration failed",e)));
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstall=e;$("install-btn").classList.remove("hidden");});
$("install-btn").onclick=async()=>{if(!deferredInstall)return;deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;$("install-btn").classList.add("hidden");};
