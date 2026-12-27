'use strict';
const repo='https://github.com/Uparchive/flecky-nimbo-releases';
const api='https://api.github.com/repos/Uparchive/flecky-nimbo-releases/releases/latest';
const byId=id=>document.getElementById(id);
const formatDate=value=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(value));
const formatSize=bytes=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1,minimumFractionDigits:1}).format(bytes/1048576)+' MiB';
function renderNotes(text,box=byId('notes-content')) {
 box.replaceChildren();
 let list=null;
 for(const raw of String(text||'').slice(0,18000).split(/\r?\n/)) {
  const line=raw.trim();
  if(!line){list=null;continue}
  if(/^[-*]\s+/.test(line)){if(!list){list=document.createElement('ul');box.append(list)}const li=document.createElement('li');li.textContent=line.replace(/^[-*]\s+/,'');list.append(li);continue}
  list=null;const node=document.createElement(/^#{1,6}\s/.test(line)?'h3':'p');
  node.textContent=line.replace(/^#{1,6}\s+/,'').replace(/\*\*/g,'');box.append(node)
 }
 if(!box.childElementCount){const p=document.createElement('p');p.textContent='Consulte os detalhes da publicação no GitHub.';box.append(p)}
}
function validRelease(data) {
 if(!data||data.draft||data.prerelease||!/^v\d+\.\d+\.\d+(?:\.\d+)?$/.test(data.tag_name)||!Array.isArray(data.assets))throw Error('Release inválida');
 const asset=data.assets.find(a=>a.name==='Flecky_Nimbo_O_Multiverso_'+data.tag_name+'.apk'&&Number.isFinite(a.size)&&a.size>0&&a.state==='uploaded'&&a.browser_download_url===repo+'/releases/download/'+data.tag_name+'/'+a.name);
 if(!asset||!Number.isFinite(Date.parse(data.published_at)))throw Error('APK indisponível');
 return asset;
}
let busy=false, current=null, transfer=null, readyFile=null, readyUrl=null;
const mb=bytes=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1,minimumFractionDigits:1}).format(bytes/1000000);
function samePackage(a,b){return a.name===b.name&&a.size===b.size&&a.digest===b.digest&&/^sha256:[0-9a-f]{64}$/.test(a.digest||'')}
async function readMirror(signal){const response=await fetch('release.json',{cache:'no-cache',signal});if(!response.ok)throw Error('Espelho indisponível');const data=await response.json();return {data,asset:validRelease(data)}}
function present(data,asset,mirrored){const changed=current&&current.data.tag_name!==data.tag_name; if(changed)resetTransfer();current={data,asset,mirrored};byId('version').textContent=data.tag_name;byId('notes-version').textContent=data.tag_name;byId('size').textContent=formatSize(asset.size);byId('download-link').href=asset.browser_download_url;byId('download-label').textContent='Baixar APK '+data.tag_name;byId('release-link').href=repo+'/releases/tag/'+data.tag_name;byId('release-date').textContent='Publicada em '+formatDate(data.published_at)+' · Horário de São Paulo';renderNotes(data.body);}

async function checkRelease() {
 if(busy||transfer)return;busy=true;const refresh=byId('refresh');refresh.disabled=true;
 byId('release-status').textContent='Consultando o canal oficial de versões…';
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8500);
 try {
  const response=await fetch(api,{headers:{Accept:'application/vnd.github+json'},signal:controller.signal,cache:'no-cache'});
  if(!response.ok)throw Error('GitHub '+response.status);
  const data=await response.json(),asset=validRelease(data);
  let mirrored=false;try{const m=await readMirror(controller.signal);mirrored=m.data.tag_name===data.tag_name&&samePackage(m.asset,asset)}catch{}
  present(data,asset,mirrored);
  byId('release-status').textContent=mirrored?'Versão mais recente confirmada no GitHub.':'Versão mais recente publicada. Download integrado sendo sincronizado; o APK também está disponível no GitHub.';
  byId('check-time').textContent='Conferido agora';
 } catch {
  try{const m=await readMirror(AbortSignal.timeout(5000));present(m.data,m.asset,true);byId('release-status').textContent='Versão sincronizada pelo GitHub. Consulta ao canal oficial temporariamente indisponível.';byId('check-time').textContent='Versão do site'}catch{
   current=null; byId('download-link').href=repo+'/releases/latest';byId('download-label').textContent='Abrir versão mais recente';byId('release-link').href=repo+'/releases/latest';byId('release-status').textContent='Não foi possível consultar agora. Abra a última publicação pelo GitHub.';byId('release-date').textContent='Informações exibidas da última versão conferida.';byId('check-time').textContent='Consulta indisponível';}
 } finally {clearTimeout(timer);busy=false;refresh.disabled=false}
}
byId('refresh').addEventListener('click',checkRelease);
const panel=byId('transfer-panel'),dl=byId('download-link'),refresh=byId('refresh');
const title=byId('transfer-title'),sub=byId('transfer-sub'),pct=byId('transfer-percent'),bar=byId('transfer-bar'),track=byId('transfer-progress');
const details=byId('transfer-detail'),cancel=byId('cancel-download'),ready=byId('ready-actions'),hint=byId('install-hint');
function showSub(message,dots=false){sub.replaceChildren(document.createTextNode(message));if(dots){const d=document.createElement('span');d.className='jump-dots';d.setAttribute('aria-hidden','true');for(let i=0;i<3;i++)d.append(document.createElement('i'));sub.append(d)}}
function progress(n,total,complete=false){const percent=complete?100:Math.min(99,Math.floor(100*n/total));pct.textContent=percent+'%';bar.style.width=percent+'%';track.setAttribute('aria-valuenow',String(percent));byId('transfer-bytes').textContent=mb(n)+' / '+mb(total)+' MB';}
function resetTransfer(){if(readyUrl)URL.revokeObjectURL(readyUrl);readyFile=null;readyUrl=null;panel.hidden=true;ready.hidden=true;hint.hidden=true;dl.hidden=false;}
async function downloadAPK(e){
 if(!current?.mirrored||busy)return; e.preventDefault();if(transfer||readyFile)return;
 const snap=current, a=snap.asset, ctl=new AbortController();transfer=ctl;refresh.disabled=true;
 panel.hidden=false;panel.dataset.state='loading';dl.hidden=true;ready.hidden=true;hint.hidden=true;cancel.hidden=false;
 title.textContent='Baixando '+snap.data.tag_name;showSub('Aguarde enquanto baixamos o jogo',true);details.textContent='Transferência real do APK oficial.';progress(0,a.size);byId('transfer-rate').textContent='';
 const start=performance.now();let n=0,last=0,reader;
 try {
  const response=await fetch('apk/'+encodeURIComponent(a.name),{signal:ctl.signal,cache:'no-cache'});
  if(!response.ok||!response.body)throw Error('O arquivo não está disponível');
  const contentType=response.headers.get('content-type')||'';
  if(contentType.includes('text/html'))throw Error('Arquivo inválido');
  reader=response.body.getReader();const chunks=[];
  for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>a.size)throw Error('Tamanho inesperado');chunks.push(value);const now=performance.now();if(now-last>75||n===a.size){progress(n,a.size);const speed=n/Math.max((now-start)/1000,.1);byId('transfer-rate').textContent=mb(speed)+' MB/s';last=now}}
  if(n!==a.size)throw Error('Download incompleto');
  if(ctl.signal.aborted)throw new DOMException('Cancelado','AbortError');
  title.textContent='Verificando o pacote';showSub('Conferindo integridade do arquivo',true);
  const file=new Blob(chunks,{type:'application/vnd.android.package-archive'}),buffer=await file.arrayBuffer();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),v=>v.toString(16).padStart(2,'0')).join('');
  if('sha256:'+hash!==a.digest)throw Error('A verificação do arquivo falhou');
  if(ctl.signal.aborted)throw new DOMException('Cancelado','AbortError');
  readyFile={file,asset:a,data:snap.data};readyUrl=URL.createObjectURL(file);
  progress(n,a.size,true);panel.dataset.state='ready';title.textContent='Download concluído!';showSub('APK verificado e pronto para instalar.');details.textContent='Arquivo íntegro · '+snap.data.tag_name;byId('transfer-rate').textContent='Concluído';cancel.hidden=true;ready.hidden=false;hint.hidden=false;
 } catch(err) {
  try{await reader?.cancel()}catch{}
  panel.dataset.state='error';title.textContent=ctl.signal.aborted?'Download cancelado':'Não foi possível concluir';showSub(ctl.signal.aborted?'Você pode baixar novamente.':err.message+'. Tente novamente ou use o link do GitHub.');details.textContent='Nenhum pacote incompleto foi disponibilizado.';cancel.hidden=true;dl.hidden=false;byId('transfer-rate').textContent='';
 } finally{transfer=null;refresh.disabled=false}
}
dl.addEventListener('click',downloadAPK);
cancel.addEventListener('click',()=>transfer?.abort());
byId('install-download').addEventListener('click',()=>{if(!readyFile||!readyUrl)return;const a=document.createElement('a');a.href=readyUrl;a.download=readyFile.asset.name;document.body.append(a);a.click();a.remove();hint.textContent='Pacote enviado ao gerenciador de downloads. No Android, abra o APK baixado e confirme a instalação. Não desinstale a versão anterior.';});
byId('info-download').addEventListener('click',()=>{if(!readyFile)return;const box=byId('download-details');box.replaceChildren();const p=document.createElement('p');p.textContent=readyFile.data.tag_name+' · '+mb(readyFile.asset.size)+' MB · APK verificado';box.append(p);const notes=document.createElement('div');renderNotes(readyFile.data.body,notes);box.append(notes);byId('version-dialog').showModal()});
byId('version-dialog').querySelector('.dialog-close').addEventListener('click',()=>byId('version-dialog').close());

checkRelease();
