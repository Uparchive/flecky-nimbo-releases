'use strict';
(() => {
 const el=id=>document.getElementById(id);
 const start=el('elite-start'), panel=el('elite-progress'), cancel=el('elite-cancel'), ready=el('elite-ready');
 const err=el('elite-error'), install=el('elite-install'), dialog=el('elite-dialog');
 const base='https://github.com/Uparchive/flecky-nimbo-releases';
 let meta=null, active=null, objectUrl=null;
 const fmt=n=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1,minimumFractionDigits:1}).format(n/1000000);
 const valid=m=>m && /^v\d+\.\d+\.\d+-elite$/.test(m.tag) &&
  /^Flecky_Nimbo_Elite_v\d+\.\d+\.\d+_[A-Za-z0-9]+\.apk$/.test(m.name) &&
  m.name.startsWith('Flecky_Nimbo_Elite_'+m.tag.replace('-elite','')+'_') &&
  Number.isSafeInteger(m.size) && m.size>0 && /^[0-9a-f]{64}$/.test(m.sha256) &&
  m.url===base+'/releases/download/'+m.tag+'/'+m.name &&
  m.release===base+'/releases/tag/'+m.tag;
 fetch('elite-release.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();return r.json()})
  .then(m=>{if(!valid(m))throw Error();meta=m;start.href=m.url})
  .catch(()=>{});
 function progress(n,total) {
  const p=n===total?100:Math.min(99,Math.floor(n*100/total));
  el('elite-percent').textContent=p+'%';el('elite-bar').style.width=p+'%';
  el('elite-track').setAttribute('aria-valuenow',String(p));
  el('elite-bytes').textContent=fmt(n)+' / '+fmt(total)+' MB';
 }
 function fail(message) {
  panel.hidden=true;start.hidden=false;ready.hidden=true;err.hidden=false;
  err.replaceChildren(document.createTextNode(message+' '));
  const link=document.createElement('a');link.href=meta?meta.url:start.href;
  link.className='text-button';link.textContent='Baixar pelo GitHub';err.append(link);
 }
 start.addEventListener('click',async e=>{
  if(!meta || !window.crypto?.subtle) return;
  e.preventDefault();if(active)return;
  const ctl=new AbortController();active=ctl;
  if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null}
  start.hidden=true;ready.hidden=true;err.hidden=true;panel.hidden=false;panel.dataset.state='loading';cancel.hidden=false;
  el('elite-title').textContent='Baixando '+meta.version;
  el('elite-status').textContent='Aguarde enquanto o APK é baixado…';
  progress(0,meta.size);
  let reader,n=0;
  try {
   const r=await fetch('apk/'+encodeURIComponent(meta.name),{signal:ctl.signal,cache:'no-cache'});
   if(!r.ok||!r.body||/text\/html/i.test(r.headers.get('content-type')||''))throw Error('Arquivo indisponível.');
   reader=r.body.getReader();const chunks=[];
   for(;;){const part=await reader.read();if(part.done)break;n+=part.value.byteLength;
    if(n>meta.size)throw Error('Tamanho inesperado.');chunks.push(part.value);progress(n,meta.size)}
   if(n!==meta.size)throw Error('Download incompleto.');
   el('elite-title').textContent='Verificando o APK';el('elite-status').textContent='Conferindo integridade…';
   const blob=new Blob(chunks,{type:'application/vnd.android.package-archive'});
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
   if(digest!==meta.sha256)throw Error('A verificação do arquivo falhou.');
   if(ctl.signal.aborted)throw new DOMException('Cancelado','AbortError');
   objectUrl=URL.createObjectURL(blob);install.href=objectUrl;install.download=meta.name;
   panel.dataset.state='ready';el('elite-title').textContent='Download concluído';el('elite-status').textContent='APK verificado e pronto para salvar.';
   cancel.hidden=true;ready.hidden=false;progress(n,meta.size);
  } catch(ex) {try{await reader?.cancel()}catch{};fail(ctl.signal.aborted?'Download cancelado.':(ex.message||'Não foi possível baixar.'))}
  finally{active=null}
 });
 cancel.addEventListener('click',()=>active?.abort());
 el('elite-info').addEventListener('click',()=>dialog.showModal());
 el('elite-close').addEventListener('click',()=>dialog.close());
 install.addEventListener('click',()=>{el('elite-status').textContent='Abra o arquivo salvo no Android para instalar.'});
})();
