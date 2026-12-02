/* =====================================================================
   CONNECT YOUR BACKEND HERE
   Replace the body of getReply() with a call to YOUR server (never put an
   API key in this file). Example:

   const res = await fetch('/api/chat', {method:'POST',
     headers:{'Content-Type':'application/json'},
     body: JSON.stringify({messages: history, system: ctx.system, tone: ctx.tone,
                           about: ctx.about, plugins: ctx.plugins})});
   const data = await res.json(); return data.reply;   // reply = plain text / markdown
   ===================================================================== */
async function getReply(history, context) {
  try {
    const res = await fetch('http://127.0.0.1:8002/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: history[history.length - 1].content, conversation_id: S.cur })
    });
    if (!res.ok) return 'The question could not be processed (1 to 1000 characters allowed).';
    const data = await res.json();
    if (!data.answer.includes('[Source')) return data.answer;
    return data.answer + '\n\n📄 Sources:\n' +
      data.sources.map((s, i) => `[${i + 1}] ${s.source}, page ${s.page}`).join('\n');
  } catch (e) {
    return 'Cannot reach the workflow server on port 8002.';
  }
}
const $=id=>document.getElementById(id);
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const AS={general:['✨','General','Everyday help with any topic','You are a helpful, friendly assistant.'],
 writer:['✍️','Writer','Emails, essays, posts and edits','You are an expert writing assistant.'],
 coder:['💻','Coder','Write, explain and debug code','You are an expert software engineer.'],
 tutor:['🎓','Tutor','Learn any topic step by step','You are a patient tutor who explains step by step.'],
 analyst:['📊','Analyst','Data, numbers and insights','You are a careful data analyst.']};
const ACC={violet:['#8b7bff','#5b4df0'],teal:['#5ee6d6','#12a89d'],blue:['#6aa8ff','#2f6bff'],pink:['#ff8ad8','#d63fb0']};
const PL=[['web','🌐','Web search','Look up current information online'],['code','💻','Code interpreter','Run and explain code'],['files','📎','File analysis','Read documents and spreadsheets'],['img','🎨','Image generation','Create images from text'],['cal','🗓️','Calendar','Check and add events']];
const DEF={model:'Institute 360 Pro',chats:[],cur:null,project:null,assistant:'general',prefs:{name:'SU',about:'',tone:'Default',accent:'violet',theme:'dark'},plugins:{web:true,code:true,files:true,img:false,cal:false},projects:[],library:[]};
let S;try{S=Object.assign({},DEF,JSON.parse(localStorage.getItem('i360.v3')||'{}'))}catch(e){S=Object.assign({},DEF)}
let view='chat',busy=false,stop=false,filter='',pend={imgs:[],files:[]},modes={};
const save=()=>{try{localStorage.setItem('i360.v3',JSON.stringify(S))}catch(e){toast('Storage is full — some data may not be saved')}};
const uid=()=>Math.random().toString(36).slice(2,10);
const chat=()=>S.chats.find(c=>c.id===S.cur);
function toast(t){const x=$('toast');x.textContent=t;x.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>x.classList.remove('show'),1500)}
function accent(){document.documentElement.dataset.theme=S.prefs.theme||'dark';const a=ACC[S.prefs.accent]||ACC.violet,r=document.documentElement.style;r.setProperty('--p',a[0]);r.setProperty('--p2',a[1])}
function initials(){return (S.prefs.name||'SU').trim().slice(0,2).toUpperCase()||'SU'}
function fmt(s){
  s=s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  s=s.replace(/```(?:\w+)?\n?([\s\S]*?)```/g,(m,c)=>'<pre><code>'+c.replace(/\n/g,'&#10;')+'</code></pre>');
  s=s.replace(/`([^`\n]+)`/g,'<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>').replace(/^- (.*)$/gm,'• $1');
  return s.replace(/\n/g,'<br>').replace(/(<br>)+(<pre>)/g,'$2').replace(/(<\/pre>)(<br>)+/g,'$1');
}
function lightbox(src){const d=el('div');d.id='lb';const i=el('img');i.src=src;d.appendChild(i);d.onclick=()=>d.remove();document.body.appendChild(d)}
const tsEl=m=>el('span','ts',m.ts?new Date(m.ts).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'');
function ctx(){const a=AS[S.assistant]||AS.general;return{assistantName:a[1],system:a[3],tone:S.prefs.tone,about:S.prefs.about,plugins:S.plugins,project:S.project,model:S.model,modes:Object.keys(modes).filter(k=>modes[k])}}

/* ---------- messages ---------- */
function addMsg(m,i,last){
  const w=el('div','msg '+(m.role==='user'?'user':'bot')),col=el('div','col'),b=el('div','bub');
  if(m.role==='user'){
    if(m.imgs&&m.imgs.length){const g=el('div','imgs');m.imgs.forEach(s=>{const im=el('img');im.src=s;im.onclick=()=>lightbox(s);g.appendChild(im)});col.appendChild(g)}
    b.textContent=m.content;col.appendChild(b);
    const a=el('div','acts');const e=el('button',null,'✎');e.title='Edit';e.onclick=()=>edit(i);const c=el('button',null,'⧉');c.title='Copy';c.onclick=()=>copy(m.content);a.append(e,c,tsEl(m));col.appendChild(a);
    w.append(col,Object.assign(el('div','av u',initials())));
  }else{
    b.innerHTML=fmt(m.content);col.appendChild(b);
    if(m.content){const a=el('div','acts');
      const mk=(t,tt,f)=>{const x=el('button',null,t);x.title=tt;x.onclick=f;a.appendChild(x)};
      mk('⧉','Copy',()=>copy(m.content));mk('🔊','Read aloud',()=>speak(m.content));
      mk('🔖','Save to Library',()=>{S.library.unshift({id:uid(),text:m.content,ts:Date.now()});save();toast('Saved to Library')});
      mk('👍','Good response',()=>toast('Thanks for the feedback'));mk('👎','Bad response',()=>toast('Thanks, we’ll improve'));
      if(last)mk('↻','Regenerate',regen);a.appendChild(tsEl(m));col.appendChild(a)}
    w.append(el('div','av b','360'),col);
  }
  $('wrap').appendChild(w);scroll();return b;
}
const scroll=()=>{const f=$('feed');f.scrollTop=f.scrollHeight};
function copy(t){navigator.clipboard&&navigator.clipboard.writeText(t).then(()=>toast('Copied')).catch(()=>toast('Copy failed'))}
function speak(t){if(!('speechSynthesis' in window))return toast('Read aloud isn’t supported here');
  speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t.replace(/[`*#]/g,''));speechSynthesis.speak(u)}
function edit(i){const c=chat();if(!c||busy)return;const m=c.msgs[i];$('in').value=m.content;pend.imgs=(m.imgs||[]).slice();c.msgs=c.msgs.slice(0,i);save();grow();renderPend();renderChat();$('in').focus()}

/* ---------- sidebar ---------- */
function renderHist(){
  const h=$('hist');h.innerHTML='';
  const list=S.chats.filter(c=>(!S.project||c.project===S.project)&&(!filter||c.title.toLowerCase().includes(filter)));
  if(!list.length)h.appendChild(el('div','empty','No chats yet'));
  list.forEach(x=>{const r=el('div','hi'+(x.id===S.cur&&view==='chat'?' on':'')),t=el('button','t',x.title);
    t.onclick=()=>{S.cur=x.id;save();show('chat')};t.ondblclick=()=>rename(x);
    const e=el('button','x','✎');e.title='Rename';e.onclick=()=>rename(x);
    const d=el('button','x','✕');d.title='Delete';d.onclick=()=>{S.chats=S.chats.filter(c=>c.id!==x.id);if(S.cur===x.id)S.cur=null;save();show(view==='chat'?'chat':view)};
    r.append(t,e,d);h.appendChild(r)});
}
function rename(c){const n=prompt('Rename chat',c.title);if(n&&n.trim()){c.title=n.trim().slice(0,60);save();renderHist();header()}}
function header(){
  const c=chat();$('title').textContent=view==='chat'?(c?c.title:'New chat'):({images:'Images',library:'Library',customize:'Customize',projects:'Projects',assistants:'Assistants',plugins:'Plugins'})[view];
  const a=AS[S.assistant]||AS.general;$('atag').textContent=a[0]+' '+a[1];
  const p=S.projects.find(x=>x.id===S.project),pt=$('ptag');pt.hidden=!p;
  if(p){pt.textContent='📁 '+p.name;const x=el('button',null,'✕');x.onclick=()=>{S.project=null;save();show(view)};pt.appendChild(x)}
  $('me').textContent=initials();
  [...$('nav').children].forEach(b=>b.classList.toggle('on',b.dataset.v===view));$('exp').hidden=view!=='chat';
}
function show(v){
  view=v;$('chatv').hidden=v!=='chat';$('panel').hidden=v==='chat';$('side').classList.remove('open');
  if(v==='chat')renderChat();else buildPanel(v);
  renderHist();header();
}
function renderChat(){
  const c=chat(),has=c&&c.msgs.length;$('wrap').innerHTML='';const hr=new Date().getHours();$('greet').textContent=(hr<12?'Good morning':hr<18?'Good afternoon':'Good evening')+(S.prefs.name?', '+S.prefs.name:'');$('chatv').classList.toggle('home',!has);
  if(has)c.msgs.forEach((m,i)=>addMsg(m,i,m.role==='assistant'&&i===c.msgs.length-1));
  header();
}
function newChat(){S.cur=null;pend={imgs:[],files:[]};renderPend();save();show('chat');$('in').focus()}

/* ---------- sending ---------- */
async function reply(c){
  busy=true;stop=false;setBusy(true);
  const b=addMsg({role:'assistant',content:''},0,false);b.innerHTML='<span class="dots"><i></i><i></i><i></i></span>';
  let r;try{r=await getReply(c.msgs.map(m=>({role:m.role,content:m.content})),ctx())}catch(e){r='Something went wrong reaching the server. Check your connection and try again.'}
  let out=r;
  for(let i=0;i<r.length&&!stop;i+=3){b.innerHTML=fmt(r.slice(0,i+3));scroll();await new Promise(z=>setTimeout(z,10))}
  if(stop){out=b.textContent||'(stopped)';}
  c.msgs.push({role:'assistant',content:out,ts:Date.now()});save();busy=false;setBusy(false);renderChat();
}
function setBusy(b){const s=$('send');s.textContent=b?'■':'↑';s.disabled=b?false:!canSend()}
const canSend=()=>$('in').value.trim()||pend.imgs.length||pend.files.length;
async function submit(text){
  if(busy){stop=true;return}
  text=(text||$('in').value).trim();
  if(!text&&!pend.imgs.length&&!pend.files.length)return;
  if(pend.files.length)text=(text+'\n'+pend.files.map(f=>'📎 '+f).join('\n')).trim();
  let c=chat();
  if(!c){c={id:uid(),title:(text||'Image').slice(0,34),ts:Date.now(),project:S.project,msgs:[]};S.chats.unshift(c);S.cur=c.id}
  c.msgs.push({role:'user',content:text||'(image)',imgs:pend.imgs.slice(),ts:Date.now()});
  pend={imgs:[],files:[]};$('in').value='';grow();renderPend();save();renderChat();renderHist();reply(c);
}
function regen(){const c=chat();if(!c||busy)return;if(c.msgs[c.msgs.length-1].role==='assistant')c.msgs.pop();renderChat();reply(c)}
function grow(){const t=$('in');t.style.height='auto';t.style.height=Math.min(t.scrollHeight,170)+'px';const n=t.value.length;$('cnt').textContent=n>200?n+'/4000':'';if(!busy)$('send').disabled=!canSend()}
function renderPend(){
  const p=$('pend');p.innerHTML='';
  pend.imgs.forEach((s,i)=>{const c=el('div','c'),im=el('img');im.src=s;const x=el('b',null,'✕');x.onclick=()=>{pend.imgs.splice(i,1);renderPend()};c.append(im,x);p.appendChild(c)});
  pend.files.forEach((f,i)=>{const c=el('div','c','📎 '+f),x=el('b',null,'✕');x.onclick=()=>{pend.files.splice(i,1);renderPend()};c.appendChild(x);p.appendChild(c)});
  if(!busy)$('send').disabled=!canSend();
}
function thumb(file){return new Promise(res=>{const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const s=Math.min(1,520/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=im.width*s;c.height=im.height*s;c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.72))};im.onerror=()=>res(null);im.src=r.result};r.onerror=()=>res(null);r.readAsDataURL(file)})}

/* ---------- panels ---------- */
function buildPanel(v){
  const pb=$('pb'),pa=$('pa');pb.innerHTML='';pa.innerHTML='';
  const set=(t,s)=>{$('pt').textContent=t;$('ps').textContent=s};
  if(v==='images'){
    set('Images','Pictures you’ve added to your chats');
    const u=el('button','btn pri','＋ Upload image');u.onclick=()=>$('imgf').click();pa.appendChild(u);
    const all=S.chats.flatMap(c=>c.msgs.flatMap(m=>m.imgs||[]));
    if(!all.length)pb.appendChild(el('div','none','No images yet. Upload one to use it in a chat.'));
    const g=el('div','grid gi');all.forEach(s=>{const d=el('div'),im=el('img');im.src=s;im.onclick=()=>lightbox(s);d.appendChild(im);g.appendChild(d)});pb.appendChild(g);
  }
  if(v==='library'){
    set('Library','Responses you saved with 🔖');
    if(!S.library.length)pb.appendChild(el('div','none','Nothing saved yet. Tap 🔖 under any reply to save it here.'));
    S.library.forEach(it=>{const d=el('div','li'),p=el('p',null,it.text.length>400?it.text.slice(0,400)+'…':it.text),s=el('small',null,new Date(it.ts).toLocaleString()),r=el('div','card'),row=el('div','r');
      row.style.cssText='display:flex;gap:8px;margin-top:8px';
      const c=el('button','btn','Copy');c.onclick=()=>copy(it.text);const x=el('button','btn','Delete');x.onclick=()=>{S.library=S.library.filter(l=>l.id!==it.id);save();buildPanel('library')};
      row.append(c,x);d.append(p,s,row);pb.appendChild(d)});
  }
  if(v==='customize'){
    set('Customize','Make Institute 360 yours');
    const f=(l,node)=>{const d=el('div','field'),lb=el('label',null,l);d.append(lb,node);pb.appendChild(d);return node};
    const n=f('Display name (initials)',el('input'));n.value=S.prefs.name;n.maxLength=12;
    const a=f('What should Institute 360 know about you?',el('textarea'));a.rows=4;a.value=S.prefs.about;a.placeholder='Your role, interests, how you like answers…';
    const t=f('Response tone',el('select'));['Default','Friendly','Professional','Concise'].forEach(o=>{const op=el('option',null,o);t.appendChild(op)});t.value=S.prefs.tone;
    const th=f('Theme',el('select'));['dark','light'].forEach(o=>{const op=el('option',null,o[0].toUpperCase()+o.slice(1));op.value=o;th.appendChild(op)});th.value=S.prefs.theme||'dark';th.onchange=()=>{S.prefs.theme=th.value;accent();save()};
    const d=el('div','field'),lb=el('label',null,'Accent colour'),sw=el('div','sw');
    Object.keys(ACC).forEach(k=>{const b=el('button',S.prefs.accent===k?'on':'');b.style.background='linear-gradient(135deg,'+ACC[k][1]+','+ACC[k][0]+')';b.setAttribute('aria-label',k);b.onclick=()=>{S.prefs.accent=k;accent();[...sw.children].forEach(x=>x.classList.toggle('on',x===b))};sw.appendChild(b)});
    d.append(lb,sw);pb.appendChild(d);
    const s=el('button','btn pri','Save changes');s.onclick=()=>{S.prefs.name=n.value||'SU';S.prefs.about=a.value;S.prefs.tone=t.value;save();header();toast('Saved')};pb.appendChild(s);
  }
  if(v==='projects'){
    set('Projects','Group related chats together');
    const row=el('div');row.style.cssText='display:flex;gap:8px;margin-bottom:16px';
    const i=el('input');i.placeholder='New project name';i.style.cssText='flex:1;background:var(--glass);border:1px solid var(--line);border-radius:12px;color:inherit;font:inherit;padding:10px 12px;outline:0';
    const b=el('button','btn pri','Create');b.onclick=()=>{if(!i.value.trim())return;const p={id:uid(),name:i.value.trim().slice(0,40)};S.projects.push(p);S.project=p.id;save();buildPanel('projects');header()};
    row.append(i,b);pb.appendChild(row);
    if(!S.projects.length)pb.appendChild(el('div','none','No projects yet. Create one to keep your chats organised.'));
    const g=el('div','grid');S.projects.forEach(p=>{const n=S.chats.filter(c=>c.project===p.id).length,d=el('div','card'+(S.project===p.id?' sel':''));
      d.append(el('h3',null,'📁 '+p.name),el('p',null,n+' chat'+(n===1?'':'s')));
      const r=el('div','r'),o=el('button','btn',S.project===p.id?'Active':'Open');o.onclick=()=>{S.project=p.id;S.cur=null;save();show('chat')};
      const x=el('button','btn','Delete');x.onclick=()=>{S.projects=S.projects.filter(q=>q.id!==p.id);S.chats.forEach(c=>{if(c.project===p.id)c.project=null});if(S.project===p.id)S.project=null;save();buildPanel('projects');header();renderHist()};
      r.append(o,x);d.appendChild(r);g.appendChild(d)});pb.appendChild(g);
  }
  if(v==='assistants'){
    set('Assistants','Choose how Institute 360 behaves');
    const g=el('div','grid');Object.keys(AS).forEach(k=>{const a=AS[k],d=el('button','card'+(S.assistant===k?' sel':''));
      d.append(el('h3',null,a[0]+' '+a[1]),el('p',null,a[2]));d.onclick=()=>{S.assistant=k;save();buildPanel('assistants');header();toast(a[1]+' assistant selected')};g.appendChild(d)});pb.appendChild(g);
  }
  if(v==='plugins'){
    set('Plugins','Turn tools on or off for your assistant');
    PL.forEach(([k,ic,n,ds])=>{const r=el('div','tg'),l=el('div');l.append(el('h3',null,ic+' '+n),el('p',null,ds));
      const s=el('button','sw2'+(S.plugins[k]?' on':''));s.setAttribute('role','switch');s.setAttribute('aria-checked',!!S.plugins[k]);s.setAttribute('aria-label',n);
      s.onclick=()=>{S.plugins[k]=!S.plugins[k];s.classList.toggle('on',S.plugins[k]);s.setAttribute('aria-checked',S.plugins[k]);save()};r.append(l,s);pb.appendChild(r)});
  }
}

/* ---------- events ---------- */
$('in').addEventListener('input',grow);
$('in').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();submit()}});
$('send').onclick=()=>submit();
$('newc').onclick=newChat;$('menu').onclick=()=>$('side').classList.toggle('open');
$('me').onclick=()=>show('customize');
$('nav').onclick=e=>{const b=e.target.closest('button');if(b)show(b.dataset.v)};
$('sq').onclick=()=>{const s=$('srch');s.hidden=!s.hidden;if(!s.hidden)$('q').focus();else{filter='';$('q').value='';renderHist()}};
$('q').oninput=e=>{filter=e.target.value.toLowerCase();renderHist()};
$('att').onclick=()=>$('file').click();$('imgb').onclick=()=>$('imgf').click();
$('file').onchange=e=>{[...e.target.files].forEach(f=>pend.files.push(f.name));e.target.value='';renderPend()};
$('imgf').onchange=async e=>{for(const f of e.target.files){const t=await thumb(f);if(t)pend.imgs.push(t)}e.target.value='';renderPend();if(view!=='chat')show('chat')};
document.addEventListener('keydown',e=>{const k=e.key.toLowerCase();
  if((e.ctrlKey||e.metaKey)&&k==='k'){e.preventDefault();$('srch').hidden=false;$('q').focus()}
  if((e.ctrlKey||e.metaKey)&&e.shiftKey&&k==='o'){e.preventDefault();newChat()}});
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let rec=null;
$('mic').onclick=()=>{
  if(!SR)return toast('Voice input isn’t supported in this browser');
  if(rec){rec.stop();return}
  rec=new SR();rec.interimResults=true;const base=$('in').value;
  rec.onresult=e=>{$('in').value=(base+' '+[...e.results].map(r=>r[0].transcript).join('')).trim();grow()};
  rec.onend=()=>{rec=null;$('mic').classList.remove('rec')};rec.onerror=()=>toast('Microphone unavailable');
  try{rec.start();$('mic').classList.add('rec')}catch(e){rec=null}};
function exportChat(){const c=chat();if(!c||!c.msgs.length)return toast('Nothing to export yet');
  const md='# '+c.title+'\n\n'+c.msgs.map(m=>'**'+(m.role==='user'?'You':'Institute 360')+':**\n'+m.content).join('\n\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([md],{type:'text/markdown'}));a.download=(c.title.replace(/[^\w\- ]+/g,'').trim()||'chat')+'.md';document.body.appendChild(a);a.click();a.remove();toast('Chat exported')}
$('exp').onclick=exportChat;
$('modes').onclick=e=>{const b=e.target.closest('button');if(!b)return;modes[b.dataset.m]=!modes[b.dataset.m];b.classList.toggle('on',modes[b.dataset.m])};
$('sugg').onclick=e=>{const b=e.target.closest('button');if(b){$('in').value=b.dataset.p;grow();$('in').focus()}};
$('model').value=S.model||'Institute 360 Pro';$('model').onchange=e=>{S.model=e.target.value;save();toast(S.model+' selected')};
accent();show('chat');
