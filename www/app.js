const $=s=>document.querySelector(s);
const T=new TextEncoder(),D=new TextDecoder();
let key=null,idx=[];
const toast=m=>$('#msg').textContent=m;
const ico=t=>t.startsWith('video')?'🎬':t.startsWith('audio')?'🎵':t.includes('pdf')?'📄':t.startsWith('text')?'📝':'📁';

async function boot(){
  const m=await VS.read('meta.json');
  $('#lt').textContent=m?'Enter your PIN':'Create a PIN (min 4 characters)';
  $('#go').onclick=()=>unlock(!m);
  $('#pin').onkeydown=e=>{if(e.key==='Enter')unlock(!m)};
}
async function saveIdx(){await VS.write('index.enc',await VC.encrypt(key,T.encode(JSON.stringify(idx))))}

async function unlock(first){
  const pin=$('#pin').value;
  if(pin.length<4){$('#err').textContent='PIN too short';return}
  $('#err').textContent='Please wait…';
  try{
    if(first){
      const salt=crypto.getRandomValues(new Uint8Array(16));
      const k=await VC.key(pin,salt);
      const chk=await VC.encrypt(k,T.encode('VAULT_OK'));
      await VS.write('meta.json',T.encode(JSON.stringify({s:VC.b64(salt),c:VC.b64(chk)})));
      key=k;idx=[];await saveIdx();
    }else{
      const meta=JSON.parse(D.decode(await VS.read('meta.json')));
      const k=await VC.key(pin,VC.unb64(meta.s));
      await VC.decrypt(k,VC.unb64(meta.c));
      key=k;
      const raw=await VS.read('index.enc');
      idx=raw?JSON.parse(D.decode(await VC.decrypt(k,raw))):[];
    }
  }catch(e){$('#err').textContent='Wrong PIN';return}
  $('#pin').value='';$('#err').textContent='';
  $('#lock').hidden=true;$('#main').hidden=false;render();
}

function lock(){key=null;idx=[];$('#grid').innerHTML='';$('#view').hidden=true;$('#main').hidden=true;$('#lock').hidden=false;boot()}
$('#lk').onclick=lock;
let picking=false;
$('#add').onclick=()=>{picking=true};
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(key&&!picking)lock()}
  else setTimeout(()=>{picking=false},4000);
});

async function thumb(f){
  try{
    if(!f.type.startsWith('image'))return '';
    const b=await createImageBitmap(f),r=160/Math.max(b.width,b.height,160),c=document.createElement('canvas');
    c.width=b.width*r;c.height=b.height*r;c.getContext('2d').drawImage(b,0,0,c.width,c.height);
    return c.toDataURL('image/jpeg',.6);
  }catch(e){return ''}
}

$('#add').onchange=async e=>{
  if(!key){toast('Vault is locked. Unlock and try again.');return}
  for(const f of e.target.files){
    toast('Encrypting '+f.name+'…');
    try{
      const id=VC.b64(crypto.getRandomValues(new Uint8Array(12))).replace(/[+/=]/g,'x');
      const data=new Uint8Array(await f.arrayBuffer());
      await VS.write(id+'.enc',await VC.encrypt(key,data));
      idx.push({id,name:f.name,type:f.type||'application/octet-stream',size:f.size,th:await thumb(f)});
      await saveIdx();
    }catch(err){toast('Failed: '+f.name+' ('+err.message+')');return}
  }
  e.target.value='';
  toast('Done. Files are encrypted in the private vault. Delete the originals from your Gallery.');
  render();
};

function render(){
  const g=$('#grid');g.innerHTML='';
  if(!idx.length){g.textContent='Vault is empty. Tap “＋ Add files”.';return}
  idx.forEach(f=>{
    const c=document.createElement('div');c.className='card';
    const th=document.createElement('div');th.className='th';
    if(f.th){const i=document.createElement('img');i.src=f.th;th.appendChild(i)}else th.textContent=ico(f.type);
    th.onclick=()=>openFile(f);
    const n=document.createElement('div');n.className='fn';n.textContent=f.name;
    const d=document.createElement('button');d.textContent='🗑 Delete';
    d.onclick=async()=>{if(!confirm('Delete '+f.name+' permanently?'))return;await VS.remove(f.id+'.enc');idx=idx.filter(x=>x.id!==f.id);await saveIdx();render()};
    c.append(th,n,d);g.appendChild(c);
  });
}

async function openFile(f){
  toast('Decrypting…');
  const raw=await VS.read(f.id+'.enc');
  if(!raw){toast('File missing');return}
  const data=await VC.decrypt(key,raw);
  const blob=new Blob([data],{type:f.type}),u=URL.createObjectURL(blob);
  const v=$('#view');v.innerHTML='';let e;
  if(f.type.startsWith('image')){e=document.createElement('img');e.src=u}
  else if(f.type.startsWith('video')||f.type.startsWith('audio')){e=document.createElement(f.type.startsWith('video')?'video':'audio');e.src=u;e.controls=true}
  else if(f.type.startsWith('text')){e=document.createElement('pre');e.textContent=D.decode(data)}
  else{e=document.createElement('p');e.textContent='No preview for this file type: '+f.name}
  const b=document.createElement('button');b.textContent='✕ Close';
  b.onclick=()=>{v.hidden=true;v.innerHTML='';URL.revokeObjectURL(u)};
  v.append(e,b);v.hidden=false;toast('');
}
boot();
