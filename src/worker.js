import { LOCATION_DATA } from "./location-data.js";
const headers = {
  "content-type": "application/json; charset=utf-8",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "cache-control": "no-store"
};
const htmlHeaders = { "content-type": "text/html; charset=utf-8", "x-content-type-options":"nosniff", "x-frame-options":"DENY", "referrer-policy":"strict-origin-when-cross-origin", "content-security-policy":"default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com; style-src 'self' 'unsafe-inline' https://unpkg.com; img-src 'self' data: https:; font-src 'self' data: https://unpkg.com; frame-src https://www.google.com https://maps.google.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'", "cache-control":"no-store" };
const enc = new TextEncoder();

function validRequestOrigin(req) {
  const trustedOrigins=new Set([new URL(req.url).origin,"https://nirmaan-lead-hunter.pages.dev"]);
  const origin=req.headers.get("Origin");
  if(origin)return trustedOrigins.has(origin);
  const referer=req.headers.get("Referer");
  if(!referer)return (req.headers.get("Content-Type")||"").toLowerCase().startsWith("application/json");
  try{return trustedOrigins.has(new URL(referer).origin)}catch{return false}
}
function json(data, status=200) { return new Response(JSON.stringify(data), {status, headers}); }
function html(body, status=200) { return new Response(body, {status, headers:htmlHeaders}); }
function escapeHtml(s="") { return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function uuid() { return crypto.randomUUID(); }
function hex(bytes) { return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,"0")).join(""); }
async function sha(text) { return hex(await crypto.subtle.digest("SHA-256", enc.encode(text))); }
async function cookieSession(req, env) {
  const raw = req.headers.get("Cookie") || "";
  const token = raw.split(";").map(x=>x.trim()).find(x=>x.startsWith("nlh_session="))?.slice(12);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const tokenHash = await sha(token);
  const row = await env.DB.prepare("SELECT u.id,u.username FROM app_sessions s JOIN app_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at > datetime('now')").bind(tokenHash).first();
  return row || null;
}
async function requireAuth(req, env) { return cookieSession(req, env); }
async function body(req) { try { return await req.json(); } catch { return {}; } }
const loginPage = (error="") => html(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign in · Nirmaan Lead Hunter</title><style>body{background:#090d16;color:#edf2fb;font:15px system-ui;display:grid;place-items:center;min-height:100vh;margin:0}.card{background:#111827;border:1px solid #253047;border-radius:16px;padding:30px;width:min(92vw,420px)}h1{font-size:24px}.muted{color:#96a3b8}label{display:block;margin:14px 0 6px;color:#96a3b8}input{width:100%;box-sizing:border-box;padding:12px;border-radius:8px;border:1px solid #314059;background:#0b1220;color:white}button{margin-top:18px;width:100%;padding:12px;background:#d7b56d;border:0;border-radius:8px;font-weight:700}.err{color:#ff9292}</style></head><body><form class="card" method="post" action="/login"><div class="muted">NIRMAAN WEBTECH</div><h1>Lead Hunter</h1><p class="muted">Sign in to your private prospecting dashboard.</p><label>Username</label><input name="username" autocomplete="username" required><label>Password</label><input name="password" type="password" autocomplete="current-password" required><button>Sign in</button><p class="err">${escapeHtml(error)}</p></form></body></html>`);

const crmPage = () => html(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nirmaan AI Lead Hunter</title><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><style>
*{box-sizing:border-box}body{margin:0;background:#090d16;color:#eef2f8;font:14px system-ui}.top{padding:18px 24px;border-bottom:1px solid #29364b;display:flex;justify-content:space-between;align-items:center}.gold{color:#d7b56d;font-weight:800}.muted{color:#9aa8bc}.wrap{padding:22px;max-width:1700px;margin:auto}button,input,select{font:inherit;border-radius:7px;padding:10px}button{border:0;background:#d7b56d;color:#17130b;font-weight:750;cursor:pointer}button:disabled{opacity:.55;cursor:wait}.secondary{background:#202b3d;color:#eef2f8;border:1px solid #344258}.toolbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.panel{background:#111827;border:1px solid #29364b;border-radius:11px;padding:17px;margin:16px 0}.config{display:grid;grid-template-columns:repeat(4,minmax(150px,1fr)) 1.5fr auto;gap:12px;align-items:end}.location-grid .field{min-width:0}.field label{display:block;color:#9aa8bc;margin:0 0 6px}.field input,.field select{width:100%;background:#0b1220;color:white;border:1px solid #344258}.stats{display:grid;grid-template-columns:repeat(4,minmax(130px,1fr));gap:12px}.stat{background:#111827;border:1px solid #29364b;padding:14px;border-radius:9px}.stat b{display:block;font-size:24px;margin-top:4px}.notice{padding:12px;border:1px solid #594a2c;background:#211c12;color:#edcf8b;border-radius:8px;margin:12px 0}.table{overflow:auto;border:1px solid #29364b;border-radius:9px}.map-panel{overflow:hidden}.discovery-layout{display:grid;grid-template-columns:minmax(280px,380px) minmax(0,1fr);gap:12px}.business-map{height:560px;min-height:380px;border:1px solid #344258;border-radius:9px;z-index:1;background:#172235}.map-results{max-height:300px;overflow:auto;margin-top:10px}.map-result{padding:11px;border:1px solid #29364b;border-radius:8px;margin:7px 0;cursor:pointer;background:#0d1523}.map-result:hover,.map-result.active{border-color:#d7b56d;background:#182337}.place-details{margin-top:12px;padding:13px;border:1px solid #344258;border-radius:9px;background:#0d1523;max-height:245px;overflow:auto}.detail-line{padding:4px 0;color:#c4cede;overflow-wrap:anywhere}@media(max-width:900px){.discovery-layout{grid-template-columns:1fr}.business-map{height:430px;min-height:320px}.map-results{max-height:230px}}table{border-collapse:collapse;min-width:1800px;width:100%;background:#111827}th,td{padding:10px 12px;text-align:left;border-bottom:1px solid #29364b;white-space:nowrap}th{color:#d7b56d;background:#172235;position:sticky;top:0}a{color:#e5c47c}.pill{border-radius:20px;padding:4px 8px;background:#263247;font-size:12px}.status{margin-left:auto}.small{padding:6px 8px}.error{color:#ff9d9d}.good{color:#8fd6a7}@media(max-width:1050px){.config{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:760px){.wrap{padding:12px}.config{grid-template-columns:1fr}.stats{grid-template-columns:repeat(2,1fr)}.status{margin:0}}
</style></head><body><header class="top"><div><div class="gold">NIRMAAN WEBTECH</div><div class="muted">Automated Lead Hunter · OpenStreetMap Discovery</div></div><form method="post" action="/logout"><button class="secondary">Sign out</button></form></header><main class="wrap">
<section class="panel"><h2 style="margin:0 0 6px">Automated Lead Discovery</h2><p class="muted" style="margin:0">Automatic public business listing discovery. No manual lead entry required.</p><div class="config location-grid" style="margin-top:16px"><div class="field"><label>Country</label><select id="country"><option value="">Loading countries…</option></select></div><div class="field"><label>State / Province</label><select id="state" disabled><option value="">Select country first</option></select></div><div class="field"><label>District / County</label><select id="district" disabled><option value="">Select state first</option></select></div><div class="field"><label>City</label><select id="city" disabled><option value="">Select district first</option></select></div><div class="field"><label>Business Category</label><select id="category"><option>All Business Categories</option><option>Manufacturers</option><option>Furniture</option><option>Interior Designers</option><option>Wholesalers</option><option>Real Estate</option><option>Hotels</option><option>Clinics</option><option>Retailers</option></select></div><button class="secondary" id="save" onclick="saveConfig()">Save Target</button></div><div class="toolbar" style="margin-top:14px"><button id="fetch" onclick="fetchNow()">Fetch up to 50 Leads Now</button><span class="muted">Automatic schedule: every 2 hours</span><span class="status muted" id="runstatus">Loading status…</span></div><p id="message" class="muted"></p></section>
<section class="stats"><div class="stat"><span class="muted">Total discovered</span><b id="total">0</b></div><div class="stat"><span class="muted">New this run</span><b id="newrun">0</b></div><div class="stat"><span class="muted">Duplicates skipped</span><b id="dupes">0</b></div><div class="stat"><span class="muted">Phone verified</span><b id="verified">0</b></div></section>
<section class="panel map-panel"><div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px"><h2 style="margin:0">Free Business & Place Finder</h2><span class="muted">OpenStreetMap · No paid API</span></div><form id="map-search-form" class="toolbar" style="margin:0 0 12px"><input id="map-search-input" type="search" placeholder="Search city, area, address or place…" style="flex:1;min-width:220px;background:#0b1220;color:white;border:1px solid #344258" required><button type="submit" id="map-search-btn">Search location</button></form><div id="map-status" class="muted" style="margin:8px 0">Search a location to discover mapped businesses and places.</div><div class="discovery-layout"><div class="discovery-results"><div class="toolbar" style="justify-content:space-between"><b>Business / Place Results</b><span id="map-count" class="muted">0 results</span></div><div id="map-results" class="map-results"><p class="muted">No search performed yet.</p></div><div id="place-details" class="place-details"><p class="muted">Select a result to view details.</p></div></div><div id="business-map" class="business-map" aria-label="Interactive business map"></div></div><p class="muted">Data © OpenStreetMap contributors. Details appear only when present in OSM. <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">ODbL attribution</a>.</p></section>
<div class="notice">Important: OpenStreetMap listings are public-source candidates, not proof that a business is currently trading. Phone and email remain Pending until separately confirmed. The system never invents missing details and may return fewer than 50 new leads when source coverage is limited.</div>
<div class="toolbar" style="margin:18px 0"><input id="search" placeholder="Search business, phone, city"><select id="filter"><option value="">All lead statuses</option><option>Discovered</option><option>Verification Pending</option><option>Contact Verified</option><option>Decision Maker Verified</option><option>Requirement Confirmed</option><option>Qualified</option><option>Not Qualified</option><option>Follow-up</option><option>Converted</option></select><button class="secondary" onclick="location.href=&quot;/api/export.csv&quot;">Export CSV</button><button class="secondary" onclick="load()">Refresh</button></div>
<div class="table"><table><thead><tr><th>Lead ID</th><th>Business Name</th><th>Category</th><th>Contact Person</th><th>Phone</th><th>WhatsApp</th><th>Email</th><th>City</th><th>Address</th><th>Website</th><th>Website Status</th><th>Business Need</th><th>Required Service</th><th>Maps Search</th><th>Lead Source</th><th>Phone Verified</th><th>Email Verified</th><th>Data Completeness</th><th>Data Priority</th><th>Status</th><th>Action</th></tr></thead><tbody id="rows"><tr><td colspan="21" class="muted">Loading…</td></tr></tbody></table></div>
<section class="panel"><h3 style="margin-top:0">Recent Fetch Runs</h3><div id="runs" class="muted">Loading run history…</div><p class="muted">Map data © OpenStreetMap contributors · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">ODbL attribution and licence</a>.</p></section>
</main><script>
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let leads=[],cfg={};
async function api(url,opt={}){const r=await fetch(url,{headers:{"content-type":"application/json"},...opt});const type=r.headers.get("content-type")||"";let j;if(type.includes("application/json")){try{j=await r.json()}catch{throw Error("Server returned invalid JSON (HTTP "+r.status+").")}}else{const raw=await r.text();if(r.redirected||/text\/html/i.test(type))throw Error("Session expired or server returned a page instead of API data. Reload and sign in again.");throw Error("Unexpected server response (HTTP "+r.status+"). "+raw.slice(0,120))}if(!r.ok)throw Error(j.error||"Request failed (HTTP "+r.status+").");return j}
async function load(){try{const d=await api("/api/dashboard");leads=d.leads||[];cfg=d.config||{};await restoreLocation(cfg);document.getElementById("category").value=cfg.category||"All Business Categories";document.getElementById("total").textContent=d.total||0;document.getElementById("newrun").textContent=d.last_run?.inserted_count||0;document.getElementById("dupes").textContent=d.last_run?.duplicate_count||0;document.getElementById("verified").textContent=leads.filter(x=>x.phone_verified==="Yes").length;document.getElementById("runstatus").textContent=cfg.enabled?"Auto-fetch enabled · 2 hours":"Save a target city to enable scheduled fetching";document.getElementById("runs").innerHTML=(d.runs||[]).map(r=>'<div style="padding:8px 0;border-bottom:1px solid #29364b">'+esc(r.started_at)+' · '+esc(r.trigger_type)+' · '+esc(r.status)+' · '+esc(r.inserted_count)+' new / '+esc(r.duplicate_count)+' duplicates '+(r.provider?'<span class="muted"> · '+esc(r.provider)+'</span>':'')+(r.status==="no_results"?'<span class="muted"> · No matching source records</span>':'')+(r.error?'<span class="error"> · '+esc(r.error)+'</span>':'')+'</div>').join("")||"No fetch runs yet.";draw()}catch(e){document.getElementById("message").textContent=e.message}}
function draw(){const q=document.getElementById("search").value.toLowerCase(),f=document.getElementById("filter").value;const list=leads.filter(x=>(!f||x.lead_status===f)&&JSON.stringify(x).toLowerCase().includes(q));document.getElementById("rows").innerHTML=list.map(x=>'<tr><td>'+esc(x.id)+'</td><td><b>'+esc(x.business_name)+'</b></td><td>'+esc(x.business_category)+'</td><td>'+esc(x.owner_contact_person)+'</td><td>'+esc(x.contact_number)+'</td><td>'+esc(x.whatsapp_number)+'</td><td>'+esc(x.email_address)+'</td><td>'+esc(x.city)+'</td><td>'+esc(x.full_address)+'</td><td>'+(x.website_url?'<a target="_blank" rel="noopener" href="'+esc(x.website_url)+'">Open</a>':'—')+'</td><td>'+esc(x.website_status)+'</td><td>'+esc(x.website_problem_business_need)+'</td><td>'+esc(x.required_service)+'</td><td><a target="_blank" rel="noopener" href="'+esc(x.google_maps_url)+'">Open Maps</a></td><td>'+esc(x.lead_source)+'</td><td>'+esc(x.phone_verified)+'</td><td>'+esc(x.email_verified)+'</td><td>'+esc(x.lead_score)+'</td><td>'+esc(x.lead_priority)+'</td><td><span class="pill">'+esc(x.lead_status)+'</span></td><td><div class="toolbar" data-id="'+esc(x.id)+'" data-phone="'+esc(x.contact_number)+'" data-whatsapp="'+esc(x.whatsapp_number||x.contact_number)+'"><button class="small" onclick="callLead(this.parentElement.dataset.phone)">Call</button><button class="small secondary" onclick="waLead(this.parentElement.dataset.whatsapp)">WhatsApp</button><button class="small secondary" onclick="auditLead(this.parentElement.dataset.id)">Audit</button><button class="small secondary" onclick="outreachLead(this.parentElement.dataset.id)">Draft</button><button class="small secondary" onclick="editLead(this.parentElement.dataset.id)">Edit</button><button class="small secondary" onclick="deleteLead(this.parentElement.dataset.id)">Delete</button></div></td></tr>').join("")||'<tr><td colspan="21">No leads discovered yet.</td></tr>'}
async function outreachLead(id){try{const r=await api("/api/leads/"+encodeURIComponent(id)+"/outreach",{method:"POST",body:JSON.stringify({})});const text="EMAIL SUBJECT: "+r.email_subject+"\n\nEMAIL:\n"+r.email_body+"\n\nWHATSAPP:\n"+r.whatsapp_body;if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);alert("Outreach drafts generated and copied. Nothing was sent.")}else prompt("Outreach drafts generated (not sent). Copy below:",text)}catch(e){alert("Draft generation failed: "+e.message)}}async function auditLead(id){const x=leads.find(v=>v.id===id);if(!x)return;if(!x.website_url){alert("This lead has no website URL.");return}try{document.getElementById("message").textContent="Running safe homepage checks for "+x.business_name+"…";const r=await api("/api/leads/"+encodeURIComponent(id)+"/audit",{method:"POST",body:JSON.stringify({})});document.getElementById("message").textContent="Audit completed. Score: "+r.audit.score+"/100. "+(r.audit.findings.join(" ")||"No basic homepage issues detected.");await load()}catch(e){document.getElementById("message").textContent="Audit failed: "+e.message}}async function editLead(id){const x=leads.find(v=>v.id===id);if(!x)return;const ask=(label,value)=>{const v=prompt(label,value??"");return v===null?null:v.trim()};const fields={business_name:"Business name",owner_contact_person:"Decision maker / contact person",contact_number:"Phone number",whatsapp_number:"WhatsApp number",email_address:"Email address",city:"City",full_address:"Full address",website_url:"Website URL",website_status:"Website status (No Website, Working Properly, Basic Checks Passed, Needs Redesign, Broken Website, Not Mobile Responsive, Slow Website, Under Construction, Not Checked)",website_problem_business_need:"Observed website issue / business need (evidence only)",required_service:"Required service (WordPress Development, Custom Website Development, E-commerce Development, Website Redesign, Website Maintenance, Landing Page, Not Required, Not Confirmed)",phone_verified:"Phone verification (Pending, Yes, No)",email_verified:"Email verification (Pending, Yes, No)",lead_status:"Lead status (Discovered, Verification Pending, Contact Verified, Decision Maker Verified, Requirement Confirmed, Qualified, Not Qualified, Follow-up, Converted)"};const patch={};for(const [key,label] of Object.entries(fields)){const v=ask(label,x[key]);if(v===null)return;patch[key]=v}try{await api("/api/leads/"+encodeURIComponent(id),{method:"PUT",body:JSON.stringify({...x,...patch})});await load();document.getElementById("message").textContent="Lead updated. Only mark verification Yes after an actual check; qualification rules are enforced."}catch(e){alert("Update failed: "+e.message)}}
async function deleteLead(id){const x=leads.find(v=>v.id===id);if(!x||!confirm("Delete "+x.business_name+" permanently?"))return;try{await api("/api/leads/"+encodeURIComponent(id),{method:"DELETE"});await load();document.getElementById("message").textContent="Lead deleted."}catch(e){alert("Delete failed: "+e.message)}}
async function saveConfig(){const b=document.getElementById("save");b.disabled=true;try{const country=selectedText("country"),state=selectedText("state"),district=selectedText("district"),city=selectedText("city");if(!country||!state||!district||!city)throw Error("Select Country, State, District and City first.");await api("/api/discovery/config",{method:"POST",body:JSON.stringify({country:country,state:state,district:district,city:city,category:document.getElementById("category").value})});document.getElementById("message").textContent="Target saved. Automatic discovery is enabled.";await load()}catch(e){alert(e.message)}finally{b.disabled=false}}
async function fetchNow(){const b=document.getElementById("fetch");b.disabled=true;b.textContent="Fetching…";document.getElementById("message").textContent="Searching OpenStreetMap. This may take a short while.";try{const r=await api("/api/discovery/run",{method:"POST",body:JSON.stringify({})});document.getElementById("message").textContent=r.no_results?"No matching named businesses were returned by OpenStreetMap for this target. Try another category or nearby district.":("Run "+(r.status||"completed")+": "+r.inserted_count+" new leads, "+r.duplicate_count+" duplicates skipped, "+r.fetched_count+" source objects checked. Source: "+(r.provider||"OpenStreetMap"));await load()}catch(e){document.getElementById("message").textContent=e.message}finally{b.disabled=false;b.textContent="Fetch up to 50 Leads Now"}}
const locationSelects=["country","state","district","city"];function selectedText(id){const e=document.getElementById(id);return e&&e.selectedOptions[0]?e.selectedOptions[0].value:""}function setOptions(id,items,placeholder){const e=document.getElementById(id);e.innerHTML='<option value="">' + esc(items.length?placeholder:"No options available — change parent") + '</option>'+items.map(item=>{const v=typeof item==="string"?item:item.value;const label=typeof item==="string"?item:item.label;return '<option value="'+esc(v)+'">'+esc(label)+'</option>'}).join("");e.disabled=false}async function loadLocationLevel(level,parent){const d=await api("/api/locations?level="+encodeURIComponent(level)+"&parent="+encodeURIComponent(parent||""));return d.items||[]}async function restoreLocation(c){try{const countries=await loadLocationLevel("countries","");setOptions("country",countries,"Select country");if(!c.country)return;document.getElementById("country").value=c.country;const states=await loadLocationLevel("states",c.country);setOptions("state",states,"Select state");if(!c.state)return;document.getElementById("state").value=c.state;const districts=await loadLocationLevel("districts",c.state+"|"+c.country);setOptions("district",districts,"Select district");if(!c.district)return;document.getElementById("district").value=c.district;const cities=await loadLocationLevel("cities",c.district+"|"+c.state+"|"+c.country);setOptions("city",cities,"Select city");if(c.city)document.getElementById("city").value=c.city}catch(e){document.getElementById("message").textContent="Location list error: "+e.message}}async function changeLocation(level){const order=["country","state","district","city"],i=order.indexOf(level);for(let n=i+1;n<4;n++)setOptions(order[n],[],"Select "+order[n]);if(i===3)return;const value=selectedText(level);if(!value)return;const next=order[i+1];let parent=value;if(level==="state")parent=value+"|"+selectedText("country");if(level==="district")parent=value+"|"+selectedText("state")+"|"+selectedText("country");try{const levelName={state:"states",district:"districts",city:"cities"}[next];const items=await loadLocationLevel(levelName,parent);setOptions(next,items,"Select "+next)}catch(e){document.getElementById("message").textContent=e.message}}locationSelects.forEach(id=>document.getElementById(id).addEventListener("change",()=>changeLocation(id)));function callLead(n){if(n)location.href="tel:"+n;else alert("No public phone number in source listing.")}
function waLead(n){const p=String(n||"").replace(/\D/g,"");if(p)window.open("https://wa.me/"+p,"_blank");else alert("No public phone number in source listing.")}
let bmap=null,bmarkers=null,placesFound=[];function initBMap(){if(bmap)return;bmap=L.map("business-map").setView([31,75],6);L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(bmap);bmarkers=L.layerGroup().addTo(bmap)}function pName(p){return p.tags.name||p.tags.brand||p.tags.operator||"Unnamed place"}function pCat(t){return t.shop||t.amenity||t.office||t.craft||t.tourism||t.healthcare||t.leisure||"Place"}function pAddr(t){return [t["addr:housenumber"],t["addr:street"],t["addr:suburb"],t["addr:city"]||t["addr:town"]||t["addr:village"],t["addr:state"],t["addr:postcode"]].filter(Boolean).join(", ")}function showPlace(i){const p=placesFound[i];if(!p)return;document.querySelectorAll(".map-result").forEach((e,n)=>e.classList.toggle("active",n===i));const t=p.tags||{},name=pName(p),phone=t.phone||t["contact:phone"]||"",web=t.website||t["contact:website"]||"",email=t.email||t["contact:email"]||"",addr=pAddr(t)||"Not listed",hours=t.opening_hours||"Not listed",lat=p.lat??p.center.lat,lon=p.lon??p.center.lon;document.getElementById("place-details").innerHTML='<b style="font-size:16px">'+esc(name)+'</b><div class="detail-line">Category: '+esc(pCat(t))+'</div><div class="detail-line">Address: '+esc(addr)+'</div><div class="detail-line">Phone: '+(phone?'<a href="tel:'+esc(phone)+'">'+esc(phone)+'</a>':"Not listed")+'</div><div class="detail-line">Email: '+esc(email||"Not listed")+'</div><div class="detail-line">Website: '+(web?'<a href="'+esc(web.startsWith("http")?web:"https://"+web)+'" target="_blank" rel="noopener">Open website</a>':"Not listed")+'</div><div class="detail-line">Opening hours: '+esc(hours)+'</div><div class="detail-line">Ratings / reviews: Not available in OSM data</div><div class="toolbar"><a target="_blank" rel="noopener" href="https://www.openstreetmap.org/'+esc(p.type)+'/'+p.id+'">OSM record ↗</a><a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(lat+","+lon)+'">Google Maps ↗</a></div><button class="small" style="margin-top:9px" onclick="saveFoundPlace('+i+')">Save to Lead Hunter</button>';bmap.setView([lat,lon],17);bmarkers.eachLayer(m=>{if(m.options.pid===p.id)m.openPopup()})}function renderFoundPlaces(){document.getElementById("map-count").textContent=placesFound.length+" results";document.getElementById("map-results").innerHTML=placesFound.map((p,i)=>'<div class="map-result" onclick="showPlace('+i+')"><b>'+esc(pName(p))+'</b><span class="muted">'+esc(pCat(p.tags))+' · '+esc(pAddr(p)||"Address not listed")+'</span></div>').join("")||'<p class="muted">No mapped businesses or places found in this area.</p>'}async function searchPlaces(q){const btn=document.getElementById("map-search-btn");btn.disabled=true;document.getElementById("map-status").textContent="Searching location and nearby businesses…";document.getElementById("map-results").innerHTML="";document.getElementById("place-details").innerHTML='<p class="muted">Loading available place details…</p>';try{const data=await api("/api/map/search?q="+encodeURIComponent(q));const g=data.location,box=g.bounds;initBMap();bmap.fitBounds([[box[0],box[1]],[box[2],box[3]]]);bmarkers.clearLayers();placesFound=(data.elements||[]).filter(p=>p.tags&&(p.lat||p.center?.lat)&&(p.lon||p.center?.lon));renderFoundPlaces();placesFound.forEach((p,i)=>{const lat=p.lat??p.center.lat,lon=p.lon??p.center.lon;L.marker([lat,lon],{pid:p.id}).bindPopup(esc(pName(p))).on("click",()=>showPlace(i)).addTo(bmarkers)});document.getElementById("map-status").textContent="Found "+placesFound.length+" mapped businesses / places near "+g.display_name+". Coverage depends on OpenStreetMap.";if(placesFound.length)showPlace(0)}catch(e){document.getElementById("map-status").textContent=e.message;document.getElementById("map-results").innerHTML='<p class="error">'+esc(e.message)+'</p>';document.getElementById("place-details").innerHTML='<p class="muted">No details to display.</p>'}finally{btn.disabled=false}}async function saveFoundPlace(index){const p=placesFound[index];if(!p)return;const t=p.tags||{},lat=p.lat??p.center.lat,lon=p.lon??p.center.lon,phone=t.phone||t["contact:phone"]||"",rawWeb=t.website||t["contact:website"]||"",web=rawWeb?(String(rawWeb).startsWith("http")?String(rawWeb):"https://"+String(rawWeb)):"",rawEmail=t.email||t["contact:email"]||"",email=/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(String(rawEmail))?String(rawEmail):"";try{const saved=await api("/api/leads",{method:"POST",body:JSON.stringify({business_name:pName(p),business_category:pCat(t),owner_contact_person:"",contact_number:phone,whatsapp_number:phone,email_address:email,city:t["addr:city"]||t["addr:town"]||t["addr:village"]||"",full_address:pAddr(t),website_url:web,website_status:"Not Checked",website_problem_business_need:"",required_service:"Not Confirmed",google_maps_url:"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(lat+","+lon),lead_source:"OpenStreetMap",phone_verified:"Pending",email_verified:"Pending",lead_score:0,lead_priority:"Low",lead_status:"Discovered",source_key:"osm:"+p.type+":"+p.id})});document.getElementById("map-status").textContent=saved.duplicate?pName(p)+" is already in CRM.":pName(p)+" saved to CRM.";await load()}catch(e){document.getElementById("map-status").textContent="Save failed: "+e.message}}document.getElementById("map-search-form").addEventListener("submit",e=>{e.preventDefault();searchPlaces(document.getElementById("map-search-input").value.trim())});document.getElementById("search").addEventListener("input",draw);document.getElementById("filter").addEventListener("change",draw);load();setInterval(load,60000);
</script></body></html>`);

async function ensureLeads(env){await env.DB.prepare("CREATE TABLE IF NOT EXISTS leads(id TEXT PRIMARY KEY,business_name TEXT NOT NULL,business_category TEXT DEFAULT '',owner_contact_person TEXT DEFAULT '',contact_number TEXT DEFAULT '',whatsapp_number TEXT DEFAULT '',email_address TEXT DEFAULT '',city TEXT DEFAULT '',full_address TEXT DEFAULT '',website_url TEXT DEFAULT '',website_status TEXT DEFAULT 'Not Checked',website_problem_business_need TEXT DEFAULT '',required_service TEXT DEFAULT 'Not Confirmed',google_maps_url TEXT DEFAULT '',lead_source TEXT DEFAULT '',phone_verified TEXT DEFAULT 'Pending',email_verified TEXT DEFAULT 'Pending',lead_score INTEGER DEFAULT 0,lead_priority TEXT DEFAULT 'Low',lead_status TEXT DEFAULT 'Discovered',created_at TEXT DEFAULT CURRENT_TIMESTAMP,updated_at TEXT DEFAULT CURRENT_TIMESTAMP)").run()}
async function ensureOutreachDrafts(env){
 await ensureLeads(env);
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS lead_outreach_drafts(id TEXT PRIMARY KEY,lead_id TEXT NOT NULL,email_subject TEXT NOT NULL,email_body TEXT NOT NULL,whatsapp_body TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'draft',created_at TEXT DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY(lead_id) REFERENCES leads(id) ON DELETE CASCADE)").run();
 await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_lead_outreach_drafts ON lead_outreach_drafts(lead_id,created_at)").run();
}
async function ensureWebsiteAudit(env){
 await ensureLeads(env);
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS lead_website_audits(id TEXT PRIMARY KEY,lead_id TEXT NOT NULL,checked_at TEXT DEFAULT CURRENT_TIMESTAMP,requested_url TEXT,http_status INTEGER,title TEXT,meta_description TEXT,has_viewport INTEGER DEFAULT 0,h1_count INTEGER DEFAULT 0,forms_count INTEGER DEFAULT 0,media_query_count INTEGER DEFAULT 0,audit_score INTEGER DEFAULT 0,findings_json TEXT NOT NULL DEFAULT '[]',FOREIGN KEY(lead_id) REFERENCES leads(id) ON DELETE CASCADE)").run();
 await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_lead_website_audits ON lead_website_audits(lead_id,checked_at)").run();
}
function safeAuditUrl(value){
 let u;try{u=new URL(value)}catch{throw new Error("Website URL is invalid.")};
 if(!["http:","https:"].includes(u.protocol)||u.username||u.password)throw new Error("Only public HTTP/HTTPS websites can be audited.");
 const h=u.hostname.toLowerCase();
 if(!h.includes(".")||h==="localhost"||h.endsWith(".localhost")||h.endsWith(".local")||h.endsWith(".internal")||h.endsWith(".test")||/^\d{1,3}(\.\d{1,3}){3}$/.test(h)||h.includes(":"))throw new Error("Private, local and IP-literal destinations are blocked.");
 u.hash="";return u;
}
async function auditLeadWebsite(env,lead){
 const target=safeAuditUrl(lead.website_url);
 const response=await fetch(target.href,{redirect:"manual",headers:{"User-Agent":"NirmaanLeadHunter-Audit/1.0 (+https://nirmaan-lead-hunter.pages.dev)","Accept":"text/html,application/xhtml+xml"},signal:AbortSignal.timeout(12000)});
 const status=response.status;
 if(status>=300&&status<400)throw new Error("Website redirects; automatic redirect following is disabled for safety. Review the destination manually.");
 const type=response.headers.get("content-type")||"";
 if(!type.toLowerCase().includes("text/html"))throw new Error("Website did not return an HTML page (HTTP "+status+").");
 const reader=response.body?.getReader();let bytes=new Uint8Array(0);
 if(reader){while(bytes.length<250000){const part=await reader.read();if(part.done)break;const next=new Uint8Array(Math.min(250000,bytes.length+part.value.length));next.set(bytes);next.set(part.value.subarray(0,next.length-bytes.length),bytes.length);bytes=next;if(next.length>=250000){await reader.cancel();break}}}
 const htmlText=new TextDecoder().decode(bytes);
 const title=(htmlText.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,300);
 const description=(htmlText.match(/<meta\s+[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i)?.[1]||htmlText.match(/<meta\s+[^>]*content=["']([^"']*)["'][^>]*name=["']description["'][^>]*>/i)?.[1]||"").slice(0,500);
 const viewport=/<meta\s+[^>]*name=["']viewport["']/i.test(htmlText);
 const h1=(htmlText.match(/<h1\b/gi)||[]).length;
 const forms=(htmlText.match(/<form\b/gi)||[]).length;
 const media=(htmlText.match(/@media\b/gi)||[]).length;
 const findings=[];
 if(status>=400)findings.push("Homepage returned HTTP "+status+".");
 if(!title)findings.push("Page title is missing.");
 if(!description)findings.push("Meta description is missing.");
 if(!viewport)findings.push("Viewport meta tag is missing.");
 if(h1===0)findings.push("No H1 heading detected.");
 if(h1>1)findings.push("Multiple H1 headings detected ("+h1+").");
 if(media===0)findings.push("No CSS media query found in downloaded HTML; responsive layout not confirmed.");
 if(forms===0)findings.push("No HTML form detected in the homepage markup.");
 const score=Math.max(0,100-(status>=400?40:0)-(!title?10:0)-(!description?8:0)-(!viewport?15:0)-(h1===0?10:h1>1?4:0)-(media===0?10:0)-(forms===0?3:0));
 const audit={status,title,description,viewport,h1,forms,media,score,findings};
 await env.DB.prepare("INSERT INTO lead_website_audits(id,lead_id,requested_url,http_status,title,meta_description,has_viewport,h1_count,forms_count,media_query_count,audit_score,findings_json) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").bind(uuid(),lead.id,target.href,status,title,description,viewport?1:0,h1,forms,media,score,JSON.stringify(findings)).run();
 const websiteStatus=status>=400?"Broken Website":!viewport?"Not Mobile Responsive":!title||!description?"Needs Redesign":"Basic Checks Passed";
 await env.DB.prepare("UPDATE leads SET website_status=?,website_problem_business_need=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(websiteStatus,findings.join(" ")||"Basic homepage checks passed; real browser/mobile performance not tested.",lead.id).run();
 return audit;
}

function leadInput(v){const o={};for(const k of ["business_name","business_category","owner_contact_person","contact_number","whatsapp_number","email_address","city","full_address","website_url","website_status","website_problem_business_need","required_service","google_maps_url","lead_source","phone_verified","email_verified","lead_priority","lead_status"])o[k]=String(v[k]??"").trim().slice(0,3000);if(!o.business_name)throw Error("Business name is required.");o.lead_score=Math.max(0,Math.min(100,parseInt(v.lead_score,10)||0));const opts={website_status:["No Website","Working Properly","Basic Checks Passed","Needs Redesign","Broken Website","Not Mobile Responsive","Slow Website","Under Construction","Not Checked"],phone_verified:["Pending","Yes","No"],email_verified:["Pending","Yes","No"],lead_priority:["High","Medium","Low"],lead_status:["Discovered","Verification Pending","Contact Verified","Decision Maker Verified","Requirement Confirmed","Qualified","Not Qualified","Follow-up","Converted"],required_service:["WordPress Development","Custom Website Development","E-commerce Development","Website Redesign","Website Maintenance","Landing Page","Not Required","Not Confirmed"]};for(const k in opts)if(!opts[k].includes(o[k]))throw Error("Invalid "+k);if(o.email_address&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email_address))throw Error("Invalid email address");for(const k of ["website_url","google_maps_url"])if(o[k]&&!/^https?:\/\/\S+$/i.test(o[k]))throw Error("Invalid URL: "+k);if(o.lead_status==="Qualified"&&(!o.business_name||!o.contact_number||o.phone_verified!=="Yes"||!o.owner_contact_person||!o.city||!o.full_address||!o.website_status||o.website_status==="Not Checked"||!o.website_problem_business_need||["Not Confirmed","Not Required"].includes(o.required_service)))throw Error("Qualification blocked: confirm the phone/business, decision-maker, website status and genuine service requirement first.");return o}



async function ensureDiscovery(env){
 await ensureLeads(env);
 const additions=[
  "ALTER TABLE leads ADD COLUMN source_key TEXT",
  "ALTER TABLE leads ADD COLUMN source_osm_type TEXT",
  "ALTER TABLE leads ADD COLUMN source_osm_id TEXT",
  "ALTER TABLE leads ADD COLUMN source_attribution TEXT"
 ];
 for(const sql of additions){try{await env.DB.prepare(sql).run()}catch(e){if(!String(e).toLowerCase().includes("duplicate column"))throw e}}
 await env.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_source_key ON leads(source_key)").run();
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS lead_hunter_settings(id INTEGER PRIMARY KEY CHECK(id=1),city TEXT NOT NULL,category TEXT NOT NULL,enabled INTEGER DEFAULT 1,updated_at TEXT DEFAULT CURRENT_TIMESTAMP)").run();
 for(const sql of ["ALTER TABLE lead_hunter_settings ADD COLUMN country TEXT DEFAULT 'India'","ALTER TABLE lead_hunter_settings ADD COLUMN state TEXT DEFAULT ''","ALTER TABLE lead_hunter_settings ADD COLUMN district TEXT DEFAULT ''"]){try{await env.DB.prepare(sql).run()}catch(e){if(!String(e).toLowerCase().includes("duplicate column"))throw e}}
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS lead_hunter_runs(id TEXT PRIMARY KEY,trigger_type TEXT NOT NULL,city TEXT,category TEXT,status TEXT NOT NULL,fetched_count INTEGER DEFAULT 0,inserted_count INTEGER DEFAULT 0,duplicate_count INTEGER DEFAULT 0,error TEXT,started_at TEXT DEFAULT CURRENT_TIMESTAMP,finished_at TEXT)").run();
 try{await env.DB.prepare("ALTER TABLE lead_hunter_runs ADD COLUMN provider TEXT DEFAULT ''").run()}catch(e){if(!String(e).toLowerCase().includes("duplicate column"))throw e}
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS discovery_lock(id INTEGER PRIMARY KEY CHECK(id=1),run_id TEXT NOT NULL,expires_at TEXT NOT NULL)").run();
}
const categorySelectors={
 "Manufacturers":['nwr["name"]["craft"="manufacturer"]','nwr["name"]["industrial"]','nwr["name"]["man_made"="works"]','nwr["name"]["landuse"="industrial"]'],
 "Furniture":['nwr["name"]["shop"="furniture"]'],
 "Interior Designers":['nwr["name"]["craft"="interior_designer"]','nwr["name"]["office"="interior_design"]'],
 "Wholesalers":['nwr["name"]["shop"="wholesale"]','nwr["name"]["wholesale"]'],
 "Real Estate":['nwr["name"]["office"~"^(estate_agent|property_management)$"]'],
 "Hotels":['nwr["name"]["tourism"~"^(hotel|guest_house|motel)$"]'],
 "Clinics":['nwr["name"]["amenity"~"^(clinic|doctors|hospital|dentist|pharmacy)$"]','nwr["name"]["healthcare"~"^(clinic|doctor|hospital|dentist|pharmacy)$"]'],
 "Retailers":['nwr["name"]["shop"]']
};
function overpassQuery(bounds,category){
 const selectors=category==="All Business Categories"?[
  'nwr["name"]["shop"]','nwr["name"]["office"]','nwr["name"]["craft"]','nwr["name"]["industrial"]',
  'nwr["name"]["man_made"="works"]','nwr["name"]["tourism"~"^(hotel|guest_house|motel)$"]',
  'nwr["name"]["amenity"~"^(clinic|doctors|hospital|dentist|pharmacy|restaurant|cafe|fast_food|bank|fuel|car_repair|car_wash|school|marketplace)$"]',
  'nwr["name"]["healthcare"~"^(clinic|doctor|hospital|dentist|pharmacy)$"]',
  'nwr["name"]["leisure"~"^(fitness_centre|sports_centre)$"]'
 ]:(categorySelectors[category]||categorySelectors["Retailers"]);
 const bbox=bounds.join(",");
 return '[out:json][timeout:25][maxsize:536870912];('+selectors.map(x=>x+'('+bbox+');').join("")+');out center tags 200;';
}
async function geocodeTarget(cfg){
 const candidates=[cfg.city,cfg.district,cfg.state].filter(Boolean).map(x=>[x,cfg.state,cfg.country].filter(Boolean).join(", ")).concat([[cfg.district,cfg.state,cfg.country],[cfg.state,cfg.country],[cfg.country]].map(x=>x.filter(Boolean).join(", "))).filter((x,i,a)=>x&&a.indexOf(x)===i);
 const headers={"User-Agent":"NirmaanLeadHunter/1.0 (https://nirmaan-lead-hunter.pages.dev; contact: admin@nirmaanwebtech.com)","Accept":"application/json","Referer":"https://nirmaan-lead-hunter.pages.dev/"};
 let g=null,lastError="";
 for(const query of candidates){try{const r=await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&q="+encodeURIComponent(query),{headers,signal:AbortSignal.timeout(12000)});if(!r.ok){lastError="Nominatim HTTP "+r.status;continue}const rows=await r.json();if(rows.length&&rows[0].boundingbox){g=rows[0];break}}catch(e){lastError=String(e?.message||e)}}
 if(!g)throw new Error("Location lookup failed for "+candidates.join(" / ")+(lastError?": "+lastError:""));
 const bb=(g.boundingbox||[]).map(Number);
 if(bb.length!==4||bb.some(x=>!Number.isFinite(x)))throw new Error("Location result has no usable boundary.");
 let [south,north,west,east]=bb;
 if(north-south>1.2||east-west>1.2){
  const lat=Number(g.lat),lon=Number(g.lon);
  south=lat-.08;north=lat+.08;west=lon-.08;east=lon+.08;
 }
 const padLat=Math.max((north-south)*.05,.002),padLon=Math.max((east-west)*.05,.002);
 return [Math.max(-90,south-padLat),Math.max(-180,west-padLon),Math.min(90,north+padLat),Math.min(180,east+padLon)];
}
function tagValue(t,...keys){for(const k of keys)if(t[k])return String(t[k]).trim();return ""}
function classifyOSM(t,fallback){
 if(t.shop==="furniture")return "Furniture";
 if(t.craft==="interior_designer"||t.office==="interior_design")return "Interior Designers";
 if(t.shop==="wholesale"||t.wholesale)return "Wholesalers";
 if(t.office==="estate_agent")return "Real Estate";
 if(["hotel","guest_house","motel"].includes(t.tourism))return "Hotels";
 if(["clinic","doctors","hospital","dentist","pharmacy"].includes(t.amenity)||["clinic","doctor","hospital","dentist","pharmacy"].includes(t.healthcare))return "Clinics";
 if(t.craft==="manufacturer"||t.industrial||t.man_made==="works")return "Manufacturers";
 if(t.shop)return "Retailers";
 if(t.amenity||t.healthcare||t.leisure)return "Other Businesses";
 return fallback;
}
function osmAddress(t,city){
 const parts=[tagValue(t,"addr:housenumber"),tagValue(t,"addr:street"),tagValue(t,"addr:suburb","addr:neighbourhood"),tagValue(t,"addr:city")||city,tagValue(t,"addr:postcode")].filter(Boolean);
 return [...new Set(parts)].join(", ");
}
async function queryOverpass(query){
 const endpoints=[
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://ovp.dresel.systems/api-as/interpreter",
  "https://overpass-api.de/api/interpreter"
 ];
 let last="No Overpass endpoint responded";
 const headers={"content-type":"application/x-www-form-urlencoded;charset=UTF-8","accept":"application/json","user-agent":"NirmaanLeadHunter/1.0 (https://nirmaan-lead-hunter.pages.dev)","referer":"https://nirmaan-lead-hunter.pages.dev/"};
 for(const endpoint of endpoints){
  try{
   const r=await fetch(endpoint,{method:"POST",headers,body:"data="+encodeURIComponent(query),signal:AbortSignal.timeout(28000)});
   if(!r.ok){
    last=new URL(endpoint).host+" HTTP "+r.status;
    if(r.status===429){last+=" (rate limited; endpoint skipped without rapid retry)";}
    continue;
   }
   const d=await r.json();
   if(!Array.isArray(d.elements)){last=new URL(endpoint).host+" returned invalid JSON structure";continue}
   if(d.remark){last=new URL(endpoint).host+" query rejected: "+String(d.remark).slice(0,180);continue}
   return {elements:d.elements,endpoint:new URL(endpoint).host,osm_base:d.osm3s?.timestamp_osm_base||""};
  }catch(e){last=new URL(endpoint).host+": "+String(e?.message||e)}
 }
 throw new Error("Overpass discovery unavailable after "+endpoints.length+" endpoints: "+last);
}
async function runDiscovery(env,trigger){
 await ensureDiscovery(env);
 const cfg=await env.DB.prepare("SELECT city,category,enabled,country,state,district FROM lead_hunter_settings WHERE id=1").first();
 if(!cfg||!cfg.enabled)return {ok:false,skipped:true,error:"No active target city. Save a target in the dashboard first."};
 await env.DB.prepare("UPDATE lead_hunter_runs SET status='failed',error='Recovered stale run after 15-minute execution window',finished_at=CURRENT_TIMESTAMP WHERE status='running' AND started_at<datetime('now','-15 minutes')").run();
 const runId=uuid();
 const lock=await env.DB.prepare("INSERT INTO discovery_lock(id,run_id,expires_at) VALUES(1,?,datetime('now','+15 minutes')) ON CONFLICT(id) DO UPDATE SET run_id=excluded.run_id,expires_at=excluded.expires_at WHERE discovery_lock.expires_at<datetime('now')").bind(runId).run();
 if(!lock.meta?.changes)return {ok:false,busy:true,error:"A discovery run is already in progress."};
 await env.DB.prepare("INSERT INTO lead_hunter_runs(id,trigger_type,city,category,status) VALUES(?,?,?,?,'running')").bind(runId,trigger,cfg.city,cfg.category).run();
 let fetched=0,inserted=0,duplicates=0,provider="",osmBase="";
 try{
  const bounds=await geocodeTarget(cfg);
  const result=await queryOverpass(overpassQuery(bounds,cfg.category));
  const elements=result.elements;provider=result.endpoint;osmBase=result.osm_base;fetched=elements.length;
  const seen=new Set();
  for(const el of elements){
   const t=el.tags||{},name=tagValue(t,"name","brand");
   if(!name)continue;
   const sourceKey="osm:"+el.type+":"+el.id;
   if(seen.has(sourceKey))continue;seen.add(sourceKey);
   const phone=tagValue(t,"contact:phone","phone","mobile");
   const email=tagValue(t,"contact:email","email");
   const website=tagValue(t,"contact:website","website","url");
   const address=osmAddress(t,cfg.city);
   const city=tagValue(t,"addr:city")||cfg.city.split(",")[0].trim();
   const category=classifyOSM(t,cfg.category);
   const exists=await env.DB.prepare("SELECT id FROM leads WHERE source_key=? OR (lower(trim(business_name))=lower(?) AND lower(trim(city))=lower(?)) LIMIT 1").bind(sourceKey,name,city).first();
   if(exists){duplicates++;continue}
   const score=(phone?30:0)+(website?25:0)+(email?15:0)+(address?20:0)+(t.opening_hours?10:0);
   const priority=score>=70?"High":score>=40?"Medium":"Low";
   const mapUrl="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(name+" "+city);
   const id=uuid();
   try{
    await env.DB.prepare("INSERT INTO leads(id,business_name,business_category,owner_contact_person,contact_number,whatsapp_number,email_address,city,full_address,website_url,website_status,website_problem_business_need,required_service,google_maps_url,lead_source,phone_verified,email_verified,lead_score,lead_priority,lead_status,source_key,source_osm_type,source_osm_id,source_attribution) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id,name,category,"",phone,phone,email,city,address,website,"Not Checked","Not confirmed — public listing only","Not Confirmed",mapUrl,"OpenStreetMap","Pending","Pending",score,priority,"Discovered",sourceKey,el.type,String(el.id),"© OpenStreetMap contributors").run();
    inserted++;
   }catch(e){if(String(e).toLowerCase().includes("unique"))duplicates++;else throw e}
   if(inserted>=50)break;
  }
  const runStatus=inserted===0&&duplicates===0?"no_results":"completed";
  await env.DB.prepare("UPDATE lead_hunter_runs SET status=?,fetched_count=?,inserted_count=?,duplicate_count=?,provider=?,finished_at=CURRENT_TIMESTAMP WHERE id=?").bind(runStatus,fetched,inserted,duplicates,provider+(osmBase?" · OSM data: "+osmBase:""),runId).run();
  await env.DB.prepare("DELETE FROM discovery_lock WHERE id=1 AND run_id=?").bind(runId).run();
  return {ok:true,run_id:runId,status:runStatus,no_results:inserted===0&&duplicates===0,fetched_count:fetched,inserted_count:inserted,duplicate_count:duplicates,city:cfg.city,category:cfg.category,provider:provider,limit:50};
 }catch(e){
  const msg=String(e?.message||e).slice(0,500);
  await env.DB.prepare("UPDATE lead_hunter_runs SET status='failed',fetched_count=?,inserted_count=?,duplicate_count=?,error=?,finished_at=CURRENT_TIMESTAMP WHERE id=?").bind(fetched,inserted,duplicates,msg,runId).run();
  await env.DB.prepare("DELETE FROM discovery_lock WHERE id=1 AND run_id=?").bind(runId).run();
  return {ok:false,run_id:runId,fetched_count:fetched,inserted_count:inserted,duplicate_count:duplicates,error:msg};
 }
}


export default {
 async scheduled(controller,env,ctx){ctx.waitUntil(runDiscovery(env,"scheduled").catch(()=>{}));},
 async fetch(req,env){
  const url=new URL(req.url), path=url.pathname;
  try{
   if(path==="/health")return json({ok:true,service:"nirmaan-webtech",lead_management:"automated_osm_discovery",database:!!env.DB});
   if(path==="/setup" && req.method==="GET"){
    const count=await env.DB.prepare("SELECT COUNT(*) n FROM app_users").first();
    if(count.n>0)return html(loginPage("Initial setup has already been completed."));
    return html(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Initial setup</title><style>body{background:#090d16;color:#edf2fb;font:15px system-ui;display:grid;place-items:center;min-height:100vh;margin:0}.card{background:#111827;padding:30px;border:1px solid #253047;border-radius:15px;width:min(92vw,430px)}label{display:block;margin:14px 0 6px;color:#96a3b8}input{width:100%;box-sizing:border-box;padding:12px;background:#0b1220;color:white;border:1px solid #314059;border-radius:8px}button{margin-top:18px;padding:12px;width:100%;background:#d7b56d;border:0;border-radius:8px;font-weight:700}</style></head><body><form class="card" method="post" action="/setup"><h1>Set up admin account</h1><p>Create the initial administrator account to access the verification-first lead manager.</p><label>Username</label><input name="username" required minlength="3" maxlength="40"><label>Password (minimum 14 characters)</label><input name="password" type="password" required minlength="14"><button>Create admin account</button></form></body></html>`);
   }
   if(path==="/setup" && req.method==="POST"){
    const count=await env.DB.prepare("SELECT COUNT(*) n FROM app_users").first();
    if(count.n>0)return html("Setup already completed",409);
    const form=await req.formData(), username=String(form.get("username")||"").trim(), password=String(form.get("password")||"");
    if(!/^[a-zA-Z0-9_.-]{3,40}$/.test(username)||password.length<14)return html("Invalid username or password. Password must be at least 14 characters.",400);
    const salt=crypto.getRandomValues(new Uint8Array(16)), key=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);
    const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:100000,hash:"SHA-256"},key,256);
    const passHash="pbkdf2$100000$"+hex(salt)+"$"+hex(bits);
    await env.DB.prepare("INSERT INTO app_users(username,password_hash) VALUES(?,?)").bind(username,passHash).run();
    return Response.redirect(new URL("/login",req.url),303);
   }
   if(path==="/login" && req.method==="GET")return loginPage();
   if(path==="/login" && req.method==="POST"){
    const ipHash=await sha(req.headers.get("CF-Connecting-IP")||"unknown");
    const limit=await env.DB.prepare("SELECT attempts,locked_until,window_start FROM auth_rate_limits WHERE ip_hash=?").bind(ipHash).first();
    if(limit&&limit.locked_until&&Date.parse(limit.locked_until+"Z")>Date.now())return html(loginPage("Too many attempts. Try again in 15 minutes."),429);
    const form=await req.formData(), username=String(form.get("username")||""), password=String(form.get("password")||"");
    const user=await env.DB.prepare("SELECT * FROM app_users WHERE username=?").bind(username).first();
    if(!user){await env.DB.prepare("INSERT INTO auth_rate_limits(ip_hash,attempts,window_start,locked_until) VALUES(?,1,CURRENT_TIMESTAMP,NULL) ON CONFLICT(ip_hash) DO UPDATE SET attempts=CASE WHEN window_start<datetime('now','-15 minutes') THEN 1 ELSE attempts+1 END,window_start=CASE WHEN window_start<datetime('now','-15 minutes') THEN CURRENT_TIMESTAMP ELSE window_start END,locked_until=CASE WHEN (CASE WHEN window_start<datetime('now','-15 minutes') THEN 1 ELSE attempts+1 END)>=8 THEN datetime('now','+15 minutes') ELSE locked_until END").bind(ipHash).run();return html(loginPage("Invalid username or password."),401);}
    const parts=user.password_hash.split("$"), salt=Uint8Array.from(parts[2].match(/../g),x=>parseInt(x,16));
    const key=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);
    const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:Number(parts[1]),hash:"SHA-256"},key,256);
    if(hex(bits)!==parts[3]){await env.DB.prepare("INSERT INTO auth_rate_limits(ip_hash,attempts,window_start,locked_until) VALUES(?,1,CURRENT_TIMESTAMP,NULL) ON CONFLICT(ip_hash) DO UPDATE SET attempts=CASE WHEN window_start<datetime('now','-15 minutes') THEN 1 ELSE attempts+1 END,window_start=CASE WHEN window_start<datetime('now','-15 minutes') THEN CURRENT_TIMESTAMP ELSE window_start END,locked_until=CASE WHEN (CASE WHEN window_start<datetime('now','-15 minutes') THEN 1 ELSE attempts+1 END)>=8 THEN datetime('now','+15 minutes') ELSE locked_until END").bind(ipHash).run();return html(loginPage("Invalid username or password."),401);}
    await env.DB.prepare("DELETE FROM auth_rate_limits WHERE ip_hash=?").bind(ipHash).run();
    const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
    const tokenHash=await sha(token);
    await env.DB.prepare("INSERT INTO app_sessions(token_hash,user_id,expires_at) VALUES(?,?,datetime('now','+12 hours'))").bind(tokenHash,user.id).run();
    return new Response(null,{status:303,headers:{"location":"/","set-cookie":"nlh_session="+token+"; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200"}});
   }
   if(path==="/logout" && req.method==="POST"){
    if(!validRequestOrigin(req))return json({error:"Invalid request origin."},403);
    const raw=req.headers.get("Cookie")||"";
    const token=raw.split(";").map(x=>x.trim()).find(x=>x.startsWith("nlh_session="))?.slice(12);
    if(token && /^[a-f0-9]{64}$/.test(token))await env.DB.prepare("DELETE FROM app_sessions WHERE token_hash=?").bind(await sha(token)).run();
    return new Response(null,{status:303,headers:{"location":"/login","set-cookie":"nlh_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0"}});
   }
   const user=await cookieSession(req,env);
   if(!user){if(path.startsWith("/api/"))return json({error:"Authentication required. Please sign in again."},401);return Response.redirect(new URL("/login",req.url),302);}
   if(path==="/"&&req.method==="GET")return crmPage();
   if(path==="/api/map/search"&&req.method==="GET"){
    const q=(url.searchParams.get("q")||"").trim();
    if(q.length<2||q.length>160)return json({error:"Enter a location with 2–160 characters."},400);
    const geoUrl="https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q="+encodeURIComponent(q);
    const geoRes=await fetch(geoUrl,{headers:{"User-Agent":"NirmaanLeadHunter/1.0 (OpenStreetMap public data search)","Accept":"application/json","Referer":"https://nirmaan-lead-hunter.pages.dev/"}});
    if(!geoRes.ok)return json({error:"Location lookup failed (Nominatim HTTP "+geoRes.status+"). Please retry later."},502);
    const geoRows=await geoRes.json();
    if(!geoRows.length)return json({error:"Location not found. Try a more specific city, area or address."},404);
    const g=geoRows[0],bb=(g.boundingbox||[]).map(Number);
    if(bb.length!==4||bb.some(x=>!Number.isFinite(x)))return json({error:"Location result did not include a usable map boundary."},502);
    let [south,north,west,east]=bb;
    const maxSpan=1.2;
    if(north-south>maxSpan||east-west>maxSpan){
      const lat=Number(g.lat),lon=Number(g.lon),half=.08;
      south=lat-half;north=lat+half;west=lon-half;east=lon+half;
    }
    const padLat=Math.max((north-south)*.08,.003),padLon=Math.max((east-west)*.08,.003);
    const box=[Math.max(-90,south-padLat),Math.max(-180,west-padLon),Math.min(90,north+padLat),Math.min(180,east+padLon)];
    const sels=['nwr["name"]["shop"]','nwr["name"]["office"]','nwr["name"]["craft"]','nwr["name"]["amenity"]','nwr["name"]["tourism"]','nwr["name"]["healthcare"]','nwr["name"]["leisure"]'];
    const query='[out:json][timeout:20];('+sels.map(x=>x+'('+box.join(",")+');').join("")+');out center tags 250;';
    let data=null,lastStatus=0,lastError="";
    for(const endpoint of ["https://overpass.private.coffee/api/interpreter","https://maps.mail.ru/osm/tools/overpass/api/interpreter","https://ovp.dresel.systems/api-as/interpreter","https://overpass-api.de/api/interpreter"]){
      try{
        const rr=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"text/plain;charset=UTF-8","Accept":"application/json","User-Agent":"NirmaanLeadHunter/1.0 (https://nirmaan-lead-hunter.pages.dev)","Referer":"https://nirmaan-lead-hunter.pages.dev/"},body:query,signal:AbortSignal.timeout(25000)});
        if(!rr.ok){lastStatus=rr.status;lastError=new URL(endpoint).host+" HTTP "+rr.status;continue;}
        const candidate=await rr.json();
        if(!Array.isArray(candidate.elements)||candidate.remark){lastError=new URL(endpoint).host+" returned an Overpass query error";continue;}
        data=candidate;break;
      }catch(e){lastStatus=0;lastError=String(e?.message||e).slice(0,140);}
    }
    if(!data)return json({error:"Business data servers are temporarily unavailable"+(lastError?" ("+lastError+")":lastStatus?" (last HTTP "+lastStatus+")":"")+". Please retry in a minute."},502);
    const elements=(data.elements||[]).filter(p=>p.tags&&(p.lat||p.center?.lat)&&(p.lon||p.center?.lon));
    return json({location:{display_name:g.display_name,lat:Number(g.lat),lon:Number(g.lon),bounds:box},elements});
   }
   if(path==="/api/locations"&&req.method==="GET"){
    const level=url.searchParams.get("level")||"",parent=url.searchParams.get("parent")||"";
    const parts=parent.split("|").map(x=>x.trim()).filter(Boolean);
    const unique=items=>[...new Set(items.filter(Boolean))].sort((a,b)=>a.localeCompare(b));
    if(level==="countries")return json({items:unique(LOCATION_DATA.countries.map(x=>x.name)),source:"bundled"});
    if(level==="states"&&parts.length===1){
      const country=LOCATION_DATA.countries.find(x=>x.name.toLowerCase()===parts[0].toLowerCase());
      if(parts[0].toLowerCase()==="india")return json({items:unique(LOCATION_DATA.india.map(x=>x.name)),source:"bundled"});
      return json({items:unique((country?.states||[])),source:"bundled"});
    }
    if(level==="districts"&&parts.length===2){
      const [state,country]=parts;
      if(country.toLowerCase()!=="india")return json({items:[{value:state,label:"State-wide search (county data not bundled)"}],source:"bundled"});
      const row=LOCATION_DATA.india.find(x=>x.name.toLowerCase()===state.toLowerCase());
      return json({items:unique((row?.districts||[]).map(x=>x.name)),source:"bundled"});
    }
    if(level==="cities"&&parts.length===3){
      const [district,state,country]=parts;
      if(country.toLowerCase()!=="india")return json({items:[{value:state,label:"State-wide search (city data not bundled)"}],source:"bundled"});
      const stateCities=LOCATION_DATA.cities[state]||{};
      const cities=stateCities[district]||[];
      return json({items:cities.length?unique(cities):[{value:district,label:"District-wide search (city data not bundled)"}],source:"bundled"});
    }
    return json({error:"Invalid location hierarchy."},400);
   }
   if(path==="/api/dashboard"&&req.method==="GET"){
    await ensureDiscovery(env);
    const [lr,rr,cfg,total]=await Promise.all([
     env.DB.prepare("SELECT * FROM leads ORDER BY created_at DESC LIMIT 500").all(),
     env.DB.prepare("SELECT * FROM lead_hunter_runs ORDER BY started_at DESC LIMIT 10").all(),
     env.DB.prepare("SELECT city,category,enabled,country,state,district FROM lead_hunter_settings WHERE id=1").first(),
     env.DB.prepare("SELECT COUNT(*) AS n FROM leads").first()
    ]);
    return json({leads:lr.results||[],runs:rr.results||[],config:cfg||null,total:total?.n||0,last_run:(rr.results||[])[0]||null});
   }
   if(path==="/api/discovery/config"&&req.method==="POST"){
    if(!validRequestOrigin(req))return json({error:"Invalid request origin."},403);
    await ensureDiscovery(env);const v=await body(req),country=String(v.country||"").trim().slice(0,100),state=String(v.state||"").trim().slice(0,100),district=String(v.district||"").trim().slice(0,100),city=String(v.city||"").trim().slice(0,100),category=String(v.category||"").trim();
    const allowed=["All Business Categories","Manufacturers","Furniture","Interior Designers","Wholesalers","Real Estate","Hotels","Clinics","Retailers"];
    if(!country||!state||!district||!city||!allowed.includes(category))return json({error:"Select country, state, district, city and a valid category."},400);
    await env.DB.prepare("INSERT INTO lead_hunter_settings(id,city,category,enabled,updated_at,country,state,district) VALUES(1,?,?,1,CURRENT_TIMESTAMP,?,?,?) ON CONFLICT(id) DO UPDATE SET city=excluded.city,category=excluded.category,enabled=1,updated_at=CURRENT_TIMESTAMP,country=excluded.country,state=excluded.state,district=excluded.district").bind(city,category,country,state,district).run();
    return json({ok:true,country:country,state:state,district:district,city:city,category:category,auto_schedule:"0 */2 * * *"});
   }
   if(path==="/api/discovery/run"&&req.method==="POST"){
    if(!validRequestOrigin(req))return json({error:"Invalid request origin."},403);
    const result=await runDiscovery(env,"manual");
    if(!result.ok)return json(result,result.busy?409:result.skipped?400:502);
    return json(result);
   }
   if(path==="/api/export.csv"&&req.method==="GET"){
    await ensureLeads(env);
    const result=await env.DB.prepare("SELECT * FROM leads ORDER BY created_at DESC").all();
    const cols=["id","business_name","business_category","owner_contact_person","contact_number","whatsapp_number","email_address","city","full_address","website_url","website_status","website_problem_business_need","required_service","google_maps_url","lead_source","phone_verified","email_verified","lead_score","lead_priority","lead_status","created_at","updated_at"];
    const cell=v=>{let x=String(v??"").replace(/\r?\n/g," ");if(/^[=+\-@\t]/.test(x))x="\u0027"+x;return "\u0022"+x.replace(/\u0022/g,"\u0022\u0022")+"\u0022";};
    const csv=[cols.map(cell).join(","),...(result.results||[]).map(row=>cols.map(k=>cell(row[k])).join(","))].join("\r\n");
    return new Response("\uFEFF"+csv,{headers:{"content-type":"text/csv; charset=utf-8","content-disposition":"attachment; filename=nirmaan-leads.csv","cache-control":"no-store","x-content-type-options":"nosniff"}});
   }
   if(path==="/api/leads"){await ensureLeads(env);if(req.method==="GET"){const r=await env.DB.prepare("SELECT * FROM leads ORDER BY updated_at DESC").all();return json(r.results||[])}if(req.method==="POST"){
    if(!validRequestOrigin(req))return json({error:"Invalid request origin."},403);
    const raw=await body(req),x=leadInput(raw),sourceKey=String(raw.source_key||"");
    if(sourceKey&&!/^osm:(node|way|relation):[0-9]+$/.test(sourceKey))return json({error:"Invalid OSM source key."},400);
    const existing=sourceKey?await env.DB.prepare("SELECT id FROM leads WHERE source_key=? OR (lower(trim(business_name))=lower(?) AND lower(trim(city))=lower(?)) LIMIT 1").bind(sourceKey,x.business_name,x.city).first():await env.DB.prepare("SELECT id FROM leads WHERE lower(trim(business_name))=lower(?) AND lower(trim(city))=lower(?) LIMIT 1").bind(x.business_name,x.city).first();
    if(existing)return json({ok:true,id:existing.id,duplicate:true},200);
    const id=uuid(),cols=Object.keys(x),insertCols=[...cols,...(sourceKey?["source_key","source_osm_type","source_osm_id","source_attribution"]:[])],values=[...cols.map(k=>x[k]),...(sourceKey?[sourceKey,sourceKey.split(":")[1],sourceKey.split(":")[2],"© OpenStreetMap contributors"]:[])];
    await env.DB.prepare("INSERT INTO leads(id,"+insertCols.join(",")+") VALUES("+Array.from({length:insertCols.length+1},()=>" ?").join(",").replaceAll(" ","")+")").bind(id,...values).run();
    return json({ok:true,id,duplicate:false},201)
   }}
   if(path.match(/^\/api\/leads\/[^/]+\/outreach$/)&&req.method==="POST"){
    if(!validRequestOrigin(req))return json({error:"Invalid request origin."},403);
    await ensureOutreachDrafts(env);
    const id=decodeURIComponent(path.split("/")[3]);
    const lead=await env.DB.prepare("SELECT business_name,business_category,city,website_url,website_status,required_service,contact_number,email_address FROM leads WHERE id=?").bind(id).first();
    if(!lead)return json({error:"Lead not found."},404);
    const business=lead.business_name||"your business",service=lead.required_service&&lead.required_service!=="Not Confirmed"?lead.required_service:"website development";
    const subject="Website enquiry for "+business+" | Nirmaan WebTech";
    const emailBody="Hello "+business+" team,\n\nI’m reaching out from Nirmaan WebTech. We help businesses with professional websites, redesigns and online lead generation.\n\nIf improving your website or generating more enquiries is currently a priority, I’d be happy to understand your requirements and share a suitable approach for "+service.toLowerCase()+".\n\nWould you be available for a short discussion this week?\n\nRegards,\nNirmaan WebTech";
    const whatsappBody="Hello "+business+" team, this is Nirmaan WebTech. We help businesses with website development and online enquiry generation. If a website upgrade or "+service.toLowerCase()+" is relevant to your current plans, can we have a quick discussion? Thank you.";
    const draftId=uuid();
    await env.DB.prepare("INSERT INTO lead_outreach_drafts(id,lead_id,email_subject,email_body,whatsapp_body,status) VALUES(?,?,?,?,?,'draft')").bind(draftId,id,subject,emailBody,whatsappBody).run();
    return json({ok:true,id:draftId,email_subject:subject,email_body:emailBody,whatsapp_body:whatsappBody,delivery:"not_sent"});
   }
   if(path.match(/^\/api\/leads\/[^/]+\/audit$/)&&req.method==="POST"){
    if(!validRequestOrigin(req))return json({error:"Invalid request origin."},403);
    await ensureWebsiteAudit(env);
    const id=decodeURIComponent(path.split("/")[3]);
    const lead=await env.DB.prepare("SELECT id,business_name,website_url FROM leads WHERE id=?").bind(id).first();
    if(!lead)return json({error:"Lead not found."},404);
    if(!lead.website_url)return json({error:"This lead has no public website URL to audit."},400);
    try{return json({ok:true,audit:await auditLeadWebsite(env,lead)})}
    catch(e){return json({error:String(e?.message||e).slice(0,240)},422)}
   }
   if(path.startsWith("/api/leads/")){await ensureLeads(env);const id=decodeURIComponent(path.slice(11));if(req.method==="PUT"){if(!validRequestOrigin(req))return json({error:"Invalid request origin."},403);const x=leadInput(await body(req)),cols=Object.keys(x);const r=await env.DB.prepare("UPDATE leads SET "+cols.map(k=>k+"=?").join(",")+",updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(...cols.map(k=>x[k]),id).run();if(!r.meta?.changes)return json({error:"Lead not found"},404);return json({ok:true})}if(req.method==="DELETE"){if(!validRequestOrigin(req))return json({error:"Invalid request origin."},403);await env.DB.prepare("DELETE FROM leads WHERE id=?").bind(id).run();return json({ok:true})}}
   if(path.startsWith("/api/"))return json({error:"Not found"},404);
   return json({error:"Not found"},404);
  }catch(e){return json({error:String(e?.message||"Internal server error").slice(0,240)},500);}
 }
};
