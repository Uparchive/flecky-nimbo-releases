'use strict';
const repo='https://github.com/Uparchive/flecky-nimbo-releases';
const api='https://api.github.com/repos/Uparchive/flecky-nimbo-releases/releases/latest';
const byId=id=>document.getElementById(id);
const formatDate=value=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(value));
const formatSize=bytes=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1,minimumFractionDigits:1}).format(bytes/1048576)+' MiB';
function renderNotes(text) {
 const box=byId('notes-content');box.replaceChildren();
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
let busy=false;
async function checkRelease() {
 if(busy)return;busy=true;const refresh=byId('refresh');refresh.disabled=true;
 byId('release-status').textContent='Consultando o canal oficial de versões…';
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8500);
 try {
  const response=await fetch(api,{headers:{Accept:'application/vnd.github+json'},signal:controller.signal,cache:'no-cache'});
  if(!response.ok)throw Error('GitHub '+response.status);
  const data=await response.json(),asset=validRelease(data);
  byId('version').textContent=data.tag_name;byId('notes-version').textContent=data.tag_name;
  byId('size').textContent=formatSize(asset.size);byId('download-link').href=asset.browser_download_url;
  byId('download-label').textContent='Baixar APK '+data.tag_name;
  byId('release-link').href=repo+'/releases/tag/'+data.tag_name;
  byId('release-date').textContent='Publicada em '+formatDate(data.published_at)+' · Horário de São Paulo';
  byId('release-status').textContent='Versão mais recente confirmada no GitHub.';
  byId('check-time').textContent='Conferido agora';
  renderNotes(data.body);
 } catch {
  byId('download-link').href=repo+'/releases/latest';byId('download-label').textContent='Abrir versão mais recente';
  byId('release-link').href=repo+'/releases/latest';
  byId('release-status').textContent='Não foi possível consultar agora. Abra a última publicação pelo GitHub.';
  byId('release-date').textContent='Informações exibidas da última versão conferida; confirme no GitHub.';
  byId('check-time').textContent='Consulta indisponível';
 } finally {clearTimeout(timer);busy=false;refresh.disabled=false}
}
byId('refresh').addEventListener('click',checkRelease);
checkRelease();
