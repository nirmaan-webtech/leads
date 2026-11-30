const headers = {
  "content-type": "application/json; charset=utf-8",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "cache-control": "no-store"
};
const htmlHeaders = { "content-type": "text/html; charset=utf-8", "x-content-type-options":"nosniff", "x-frame-options":"DENY", "referrer-policy":"strict-origin-when-cross-origin", "content-security-policy":"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'", "cache-control":"no-store" };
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

const disabledPage = () => html(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nirmaan WebTech</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#090d16;color:#edf2fb;font:15px system-ui}.panel{width:min(92vw,620px);padding:32px;border:1px solid #253047;border-radius:16px;background:#111827;box-sizing:border-box}.muted{color:#96a3b8;line-height:1.7}h1{font-size:24px}a{color:#d7b56d}</style></head><body><main class="panel"><div style="color:#d7b56d;font-weight:800">NIRMAAN WEBTECH</div><h1>Lead Hunter has been decommissioned</h1><p class="muted">The lead discovery, data fetching, qualification, website audit and outreach features have been removed. Authentication and account security remain active.</p><form method="post" action="/logout"><button style="padding:10px 16px;border:0;border-radius:8px;background:#d7b56d;font-weight:700">Sign out</button></form></main></body></html>`);

export default {
 async fetch(req,env){
  const url=new URL(req.url), path=url.pathname;
  try{
   if(path==="/health")return json({ok:true,service:"nirmaan-webtech",lead_generation:"decommissioned",database:!!env.DB});
   if(path==="/setup" && req.method==="GET"){
    const count=await env.DB.prepare("SELECT COUNT(*) n FROM app_users").first();
    if(count.n>0)return html(loginPage("Initial setup has already been completed."));
    return html(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Initial setup</title><style>body{background:#090d16;color:#edf2fb;font:15px system-ui;display:grid;place-items:center;min-height:100vh;margin:0}.card{background:#111827;padding:30px;border:1px solid #253047;border-radius:15px;width:min(92vw,430px)}label{display:block;margin:14px 0 6px;color:#96a3b8}input{width:100%;box-sizing:border-box;padding:12px;background:#0b1220;color:white;border:1px solid #314059;border-radius:8px}button{margin-top:18px;padding:12px;width:100%;background:#d7b56d;border:0;border-radius:8px;font-weight:700}</style></head><body><form class="card" method="post" action="/setup"><h1>Set up admin account</h1><p>Lead generation has been removed. Create the initial admin account only if one does not already exist.</p><label>Username</label><input name="username" required minlength="3" maxlength="40"><label>Password (minimum 14 characters)</label><input name="password" type="password" required minlength="14"><button>Create admin account</button></form></body></html>`);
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
   if(!user)return Response.redirect(new URL("/login",req.url),302);
   if(path==="/")return disabledPage();
   if(path.startsWith("/api/")||["/businesses","/audits","/outreach","/runs"].includes(path))return json({error:"Lead generation system has been removed."},410);
   return json({error:"Not found"},404);
  }catch(e){return json({error:"Internal server error"},500);}
 }
};
