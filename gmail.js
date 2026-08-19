(() => {
  const GMAIL_SCOPE='https://www.googleapis.com/auth/gmail.readonly';
  const TOKEN_KEY='newsletters_google_access_token';
  const SCOPE_KEY='newsletters_google_scope_ok';
  let tokenClient=null;

  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const decodeBase64Url = data => {
    if(!data) return '';
    const normalized=data.replace(/-/g,'+').replace(/_/g,'/');
    const binary=atob(normalized.padEnd(Math.ceil(normalized.length/4)*4,'='));
    const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
    try{return new TextDecoder('utf-8').decode(bytes);}catch{return binary;}
  };
  const bytesFromBase64Url = data => {
    const normalized=data.replace(/-/g,'+').replace(/_/g,'/');
    const binary=atob(normalized.padEnd(Math.ceil(normalized.length/4)*4,'='));
    return Uint8Array.from(binary,c=>c.charCodeAt(0));
  };

  function currentToken(){
    const token=sessionStorage.getItem(TOKEN_KEY) || '';
    if(token && sessionStorage.getItem(SCOPE_KEY)!==GMAIL_SCOPE){
      sessionStorage.removeItem(TOKEN_KEY);
      return '';
    }
    return token;
  }

  async function connect(){
    const cfg=NewsletterStorage.getConfig();
    if(!cfg.googleClientId) throw new Error('Google OAuth is not configured yet. Add googleClientId to config.js.');
    if(!window.google?.accounts?.oauth2) throw new Error('Google Identity Services did not load.');
    return new Promise((resolve,reject)=>{
      tokenClient ||= google.accounts.oauth2.initTokenClient({
        client_id:cfg.googleClientId,
        scope:GMAIL_SCOPE,
        callback:response=>{
          if(response?.error){ reject(new Error(response.error_description||response.error)); return; }
          if(response?.access_token){
            const granted=google.accounts.oauth2.hasGrantedAllScopes(response,GMAIL_SCOPE);
            if(!granted){
              google.accounts.oauth2.revoke(response.access_token,()=>{});
              sessionStorage.removeItem(TOKEN_KEY);
              sessionStorage.removeItem(SCOPE_KEY);
              NewsletterStorage.refreshMode();
              reject(new Error('Gmail read permission was not granted. Reconnect and allow Newsletters to view your Gmail messages.'));
              return;
            }
            sessionStorage.setItem(TOKEN_KEY,response.access_token);
            sessionStorage.setItem(SCOPE_KEY,GMAIL_SCOPE);
            NewsletterStorage.refreshMode();
            resolve(response);
          } else reject(new Error('Google did not return an access token.'));
        }
      });
      tokenClient.requestAccessToken({prompt:'consent',scope:GMAIL_SCOPE,include_granted_scopes:false});
    });
  }

  async function disconnect(){
    const token=currentToken();
    if(token && window.google?.accounts?.oauth2) await new Promise(resolve=>google.accounts.oauth2.revoke(token,()=>resolve()));
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(SCOPE_KEY);
    NewsletterStorage.refreshMode();
  }

  async function api(path,options={}){
    const token=currentToken();
    if(!token) throw new Error('Gmail is not connected.');
    const response=await fetch(`https://gmail.googleapis.com/gmail/v1/users/me${path}`,{
      ...options,
      headers:{...(options.headers||{}),Authorization:`Bearer ${token}`}
    });
    if(response.status===401){ sessionStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(SCOPE_KEY); throw new Error('Gmail authorization expired. Reconnect Gmail and try again.'); }
    if(!response.ok){
      let detail=''; try{detail=(await response.json())?.error?.message||'';}catch{}
      if(response.status===403 && /insufficient authentication scopes/i.test(detail)){
        sessionStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(SCOPE_KEY); NewsletterStorage.refreshMode();
        throw new Error('Gmail read permission is missing. Reconnect Gmail and approve the read-only Gmail permission.');
      }
      throw new Error(detail||`Gmail request failed (${response.status}).`);
    }
    return response.json();
  }

  async function listMessages(q,maxResults=100){
    const params=new URLSearchParams({maxResults:String(maxResults)});
    if(q) params.set('q',q);
    const data=await api(`/messages?${params}`);
    return data.messages||[];
  }

  async function getMessage(id,format='full',metadataHeaders=[]){
    const params=new URLSearchParams({format});
    metadataHeaders.forEach(h=>params.append('metadataHeaders',h));
    return api(`/messages/${encodeURIComponent(id)}?${params}`);
  }

  function headerMap(payload){
    const out={};
    for(const h of payload?.headers||[]) out[h.name.toLowerCase()]=h.value;
    return out;
  }

  function parseFrom(value=''){
    const match=value.match(/^(.*?)(?:\s*<([^>]+)>)?$/);
    let name=(match?.[1]||'').trim().replace(/^"|"$/g,'');
    let email=(match?.[2]||'').trim();
    if(!email && value.includes('@')){ email=value.trim().replace(/[<>]/g,''); name=email.split('@')[0]; }
    return {name:name||email||'Newsletter',email:email.toLowerCase()};
  }

  async function inBatches(items,size,fn){
    const output=[];
    for(let i=0;i<items.length;i+=size){
      const batch=items.slice(i,i+size);
      output.push(...await Promise.all(batch.map(fn)));
      if(i+size<items.length) await sleep(35);
    }
    return output;
  }

  async function discoverCandidates(days=120){
    const refs=await listMessages(`newer_than:${Math.max(1,days)}d`,150);
    const meta=await inBatches(refs,10,async ref=>{
      try{
        const msg=await getMessage(ref.id,'metadata',['From','Subject','Date','List-Unsubscribe','List-Id','Precedence','X-Campaign','X-Mailer']);
        const h=headerMap(msg.payload);
        const from=parseFrom(h.from||'');
        return {id:ref.id,from,subject:h.subject||'',headers:h};
      }catch{return null;}
    });
    const groups=new Map();
    for(const m of meta.filter(Boolean)){
      if(!m.from.email) continue;
      const key=m.from.email;
      if(!groups.has(key)) groups.set(key,{email:key,name:m.from.name,count:0,score:0,last_subject:'',signals:new Set()});
      const g=groups.get(key); g.count++; g.last_subject=m.subject;
      if(m.headers['list-unsubscribe']){g.score+=3;g.signals.add('unsubscribe header');}
      if(m.headers['list-id']){g.score+=3;g.signals.add('mailing-list header');}
      if(/bulk|list/i.test(m.headers.precedence||'')){g.score+=2;g.signals.add('bulk/list mail');}
      if(m.headers['x-campaign']){g.score+=2;g.signals.add('campaign header');}
    }
    for(const g of groups.values()){
      if(g.count>=2){g.score+=1;g.signals.add('recurring sender');}
      if(g.count>=5) g.score+=1;
    }
    return [...groups.values()].filter(g=>g.score>=2).sort((a,b)=>b.score-a.score||b.count-a.count).map(g=>({...g,signals:[...g.signals]}));
  }

  function walkParts(part,fn){
    if(!part) return;
    fn(part);
    for(const child of part.parts||[]) walkParts(child,fn);
  }

  function findBody(payload,mime){
    let direct='';
    walkParts(payload,part=>{
      if(!direct && part.mimeType===mime && part.body?.data) direct=decodeBase64Url(part.body.data);
    });
    if(!direct && payload?.mimeType===mime && payload.body?.data) direct=decodeBase64Url(payload.body.data);
    return direct;
  }

  function contentId(part){
    const h=headerMap(part);
    return (h['content-id']||'').replace(/[<>]/g,'').trim();
  }

  async function resolveCidImages(messageId,payload,html){
    const refs=[];
    walkParts(payload,part=>{
      const cid=contentId(part);
      if(cid && part.mimeType?.startsWith('image/') && part.body?.attachmentId && html.includes(`cid:${cid}`)) refs.push({cid,attachmentId:part.body.attachmentId,mime:part.mimeType});
    });
    for(const ref of refs.slice(0,24)){
      try{
        const attachment=await api(`/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(ref.attachmentId)}`);
        const bytes=bytesFromBase64Url(attachment.data||'');
        const blob=new Blob([bytes],{type:ref.mime});
        const dataUrl=await new Promise((resolve,reject)=>{const fr=new FileReader();fr.onload=()=>resolve(fr.result);fr.onerror=reject;fr.readAsDataURL(blob);});
        html=html.split(`cid:${ref.cid}`).join(dataUrl);
      }catch{}
    }
    return html;
  }

  function injectBase(html){
    if(/<base\b/i.test(html)) return html;
    if(/<head[^>]*>/i.test(html)) return html.replace(/<head([^>]*)>/i,'<head$1><base target="_blank">');
    return `<head><base target="_blank"></head>${html}`;
  }

  function fallbackReader(doc){
    const clone=doc.cloneNode(true);
    clone.querySelectorAll('script,style,noscript,form,button,input,nav').forEach(el=>el.remove());
    const body=clone.body;
    const blocks=[...body.querySelectorAll('h1,h2,h3,p,blockquote,li,img')].filter(el=>el.tagName==='IMG'||(el.textContent||'').trim().length>35);
    if(blocks.length){
      return blocks.map(el=>el.outerHTML).join('\n');
    }
    const text=(body.innerText||'').split(/\n{2,}/).map(s=>s.trim()).filter(s=>s.length>30);
    return text.map(p=>`<p>${escapeHtml(p)}</p>`).join('');
  }

  function escapeHtml(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

  function readerize(originalHtml,title){
    const doc=new DOMParser().parseFromString(originalHtml,'text/html');
    doc.title=title||doc.title||'Newsletter';
    let parsed=null;
    try{ if(window.Readability) parsed=new Readability(doc.cloneNode(true)).parse(); }catch{}
    const content=parsed?.content || fallbackReader(doc);
    const text=(parsed?.textContent || doc.body?.innerText || '').replace(/\s+/g,' ').trim();
    return {content,title:parsed?.title||title||'',excerpt:(parsed?.excerpt||text.slice(0,220)).trim(),text};
  }

  const BAD_LINK_TEXT=/unsubscribe|manage preferences|email preferences|view in browser|view online|privacy|terms|facebook|instagram|linkedin|twitter|x\.com|forward to a friend|advertis|sponsor/i;
  const BAD_LINK_URL=/unsubscribe|optout|opt-out|preferences|privacy|terms|facebook\.com|instagram\.com|linkedin\.com|twitter\.com|x\.com\/intent|mailto:|tel:|javascript:/i;

  function cleanUrl(raw){
    try{
      const u=new URL(raw,location.href);
      [...u.searchParams.keys()].forEach(k=>{if(/^utm_/i.test(k)||['mc_cid','mc_eid','mkt_tok','vero_id','oly_anon_id'].includes(k))u.searchParams.delete(k);});
      return u.toString();
    }catch{return raw;}
  }

  function extractLinks(html){
    const doc=new DOMParser().parseFromString(html,'text/html');
    const seen=new Set(); const links=[];
    for(const a of doc.querySelectorAll('a[href]')){
      const raw=a.getAttribute('href')||'';
      const text=(a.textContent||'').replace(/\s+/g,' ').trim();
      if(!/^https?:/i.test(raw) && !raw.startsWith('//')) continue;
      if(text.length<2 || BAD_LINK_TEXT.test(text) || BAD_LINK_URL.test(raw)) continue;
      const url=cleanUrl(raw.startsWith('//')?`https:${raw}`:raw);
      if(seen.has(url)) continue;
      seen.add(url);
      const parent=(a.closest('p,li,td,div')?.textContent||text).replace(/\s+/g,' ').trim();
      let blurb=parent;
      if(blurb===text) blurb='';
      if(blurb.length>280) blurb=blurb.slice(0,277)+'…';
      links.push({id:crypto.randomUUID(),title:text.slice(0,180),blurb,url,saved_at:null});
    }
    return links.slice(0,80);
  }

  function looksUnusual(headers,subject=''){
    const listSignal=!!(headers['list-unsubscribe']||headers['list-id']||/bulk|list/i.test(headers.precedence||''));
    const adminSubject=/verify|verification|password|receipt|invoice|order|account|security alert|sign[- ]?in|survey|confirm your|subscription payment/i.test(subject);
    return !listSignal && adminSubject;
  }

  async function importMessage(messageId,source){
    const msg=await getMessage(messageId,'full');
    const headers=headerMap(msg.payload);
    const from=parseFrom(headers.from||source?.email||'');
    const title=headers.subject||'(Untitled newsletter)';
    let html=findBody(msg.payload,'text/html');
    const plain=findBody(msg.payload,'text/plain');
    if(!html) html=`<!doctype html><html><body>${plain.split(/\n{2,}/).map(p=>`<p>${escapeHtml(p)}</p>`).join('')}</body></html>`;
    html=await resolveCidImages(messageId,msg.payload,html);
    html=injectBase(html);
    const reader=readerize(html,title);
    const links=extractLinks(html);
    const when=Date.parse(headers.date||'');
    return {
      id:crypto.randomUUID(),
      gmail_message_id:messageId,
      source_id:source?.id||null,
      source_name:source?.name||from.name||from.email,
      source_email:source?.email||from.email,
      folder_id:null,
      published_at:Number.isFinite(when)?new Date(when).toISOString():new Date(Number(msg.internalDate)||Date.now()).toISOString(),
      imported_at:new Date().toISOString(),
      unread:true,
      queued_at:null,
      favorited_at:null,
      trashed_at:null,
      title,
      excerpt:reader.excerpt||'',
      review_suggested:looksUnusual(headers,title),
      reader_content:reader.content||'',
      original_html:html,
      links,
      raw_headers:{from:headers.from||'',subject:title,date:headers.date||'',list_id:headers['list-id']||'',list_unsubscribe:headers['list-unsubscribe']||''}
    };
  }

  async function syncSources(sources,existingIssues,settings,onProgress=()=>{}){
    const ignored=new Set(settings?.ignored_message_ids||[]);
    const existing=new Set(existingIssues.map(i=>i.gmail_message_id));
    const cfg=NewsletterStorage.getConfig();
    let imported=[]; let done=0;
    const enabled=sources.filter(s=>s.auto_import!==false && s.email);
    for(const source of enabled){
      const after=source.last_sync_at?new Date(source.last_sync_at):null;
      const q=after
        ? `from:${source.email} after:${after.getFullYear()}/${String(after.getMonth()+1).padStart(2,'0')}/${String(after.getDate()).padStart(2,'0')}`
        : `from:${source.email} newer_than:${Math.max(1,cfg.initialSyncDays||365)}d`;
      const refs=await listMessages(q,50);
      for(const ref of refs.reverse()){
        if(existing.has(ref.id)||ignored.has(ref.id)) continue;
        try{
          const issue=await importMessage(ref.id,source);
          imported.push(issue); existing.add(ref.id);
          onProgress({source,issue,done,total:enabled.length});
        }catch(err){ console.warn('Could not import Gmail message',ref.id,err); }
      }
      source.last_sync_at=new Date().toISOString();
      await NewsletterStorage.putSource(source);
      done++; onProgress({source,done,total:enabled.length});
    }
    return imported;
  }

  window.NewsletterGmail={GMAIL_SCOPE,currentToken,connect,disconnect,discoverCandidates,importMessage,syncSources};
})();
