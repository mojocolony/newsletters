(() => {
  const $=s=>document.querySelector(s);
  const $$=s=>[...document.querySelectorAll(s)];
  const nowIso=()=>new Date().toISOString();
  const escapeHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const slug=s=>String(s||'newsletter').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

  const app={
    folders:[],sources:[],issues:[],settings:null,
    currentIssueId:null,currentMode:'reader',currentLayout:'paged',currentPage:0,pages:[],
    linksFolder:'all',linksSource:'all',busy:false
  };

  function refreshIcons(){ if(window.lucide) lucide.createIcons(); }
  function sourceFor(issue){ return app.sources.find(s=>s.id===issue.source_id) || app.sources.find(s=>s.email===issue.source_email) || null; }
  function folderIdFor(issue){ return issue.folder_id || sourceFor(issue)?.folder_id || null; }
  function folderFor(issue){ return app.folders.find(f=>f.id===folderIdFor(issue)) || null; }
  function initials(name=''){ return name.split(/\s+/).filter(Boolean).map(x=>x[0]).join('').slice(0,2).toUpperCase()||'N'; }
  function displayDate(value){
    const d=new Date(value); if(Number.isNaN(+d)) return '';
    const today=new Date(); const same=today.toDateString()===d.toDateString();
    const yesterday=new Date(today); yesterday.setDate(today.getDate()-1);
    const time=d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
    if(same) return `Today · ${time}`;
    if(yesterday.toDateString()===d.toDateString()) return `Yesterday · ${time}`;
    return d.toLocaleDateString([], {month:'short',day:'numeric',year:d.getFullYear()===today.getFullYear()?undefined:'numeric'});
  }
  function dateValue(v){const n=Date.parse(v||'');return Number.isFinite(n)?n:0;}
  function isNew(issue){ return dateValue(issue.imported_at) >= Date.now()-14*86400000; }

  async function saveSettings(patch={}){
    app.settings={...app.settings,...patch,id:'app'};
    await NewsletterStorage.putSettings(app.settings);
  }

  async function ensureCloudDefaults(){
    if(NewsletterStorage.getMode()!=='cloud' || app.folders.length) return;
    const defaults=['Technology','News','Watches','Photography'];
    for(let i=0;i<defaults.length;i++) await NewsletterStorage.putFolder({id:crypto.randomUUID(),name:defaults[i],sort_order:i});
  }

  async function loadData(){
    const [folders,sources,issues,settings]=await Promise.all([
      NewsletterStorage.getFolders(),NewsletterStorage.getSources(),NewsletterStorage.getIssues(),NewsletterStorage.getSettings()
    ]);
    app.folders=folders.sort((a,b)=>(a.sort_order||0)-(b.sort_order||0)||a.name.localeCompare(b.name));
    app.sources=sources;
    app.issues=issues;
    app.settings=settings;
    await ensureCloudDefaults();
    if(NewsletterStorage.getMode()==='cloud' && !folders.length){ app.folders=await NewsletterStorage.getFolders(); }
    applySettings();
    render();
  }

  function applySettings(){
    const s=app.settings||{};
    document.documentElement.classList.toggle('dark',s.theme==='dark');
    document.documentElement.style.setProperty('--reader-size',`${s.reader_size||20}px`);
    document.documentElement.style.setProperty('--reader-line',s.reader_line||1.65);
    document.documentElement.style.setProperty('--reader-width',`${s.reader_width||780}px`);
    document.documentElement.style.setProperty('--reader-font',fontStack(s.reader_font||'Georgia'));
    if($('#searchInput')) $('#searchInput').value=s.search||'';
  }
  function fontStack(name){
    if(name==='System Serif') return 'ui-serif,Georgia,serif';
    if(name==='Literata') return 'Literata,Georgia,serif';
    if(name==='Lora') return 'Lora,Georgia,serif';
    return 'Georgia,"Times New Roman",serif';
  }

  function nonTrashed(){ return app.issues.filter(i=>!i.trashed_at); }
  function issueMatchesSearch(i,q){
    if(!q) return true;
    const f=folderFor(i)?.name||'';
    return `${i.title} ${i.excerpt} ${i.source_name} ${f}`.toLowerCase().includes(q);
  }
  function filteredIssues(){
    const view=app.settings.view||'new';
    const q=(app.settings.search||'').toLowerCase().trim();
    let items=view==='trash'?app.issues.filter(i=>i.trashed_at):nonTrashed();
    if(view==='new') items=items.filter(isNew);
    else if(view==='unread') items=items.filter(i=>i.unread);
    else if(view==='queue') items=items.filter(i=>!!i.queued_at);
    else if(view==='favorites') items=items.filter(i=>!!i.favorited_at);
    else if(view.startsWith('folder:')) items=items.filter(i=>folderIdFor(i)===view.slice(7));
    items=items.filter(i=>issueMatchesSearch(i,q));
    if(view==='favorites' && app.settings.favorites_sort==='starred') items.sort((a,b)=>dateValue(b.favorited_at)-dateValue(a.favorited_at));
    else items.sort((a,b)=>dateValue(b.published_at)-dateValue(a.published_at));
    return items;
  }

  const viewCopy={
    new:['New','Fresh issues from the newsletters you follow.'],
    unread:['Unread','Everything you have not finished yet.'],
    queue:['Queue','Issues you deliberately set aside for later.'],
    favorites:['Favorites','Issues you want to keep especially close.'],
    all:['Library','Every imported newsletter issue.'],
    links:['Links','Everything your newsletters are pointing you toward.'],
    trash:['Trash','Deleted issues stay recoverable here.']
  };

  function currentViewCopy(){
    const view=app.settings.view||'new';
    if(view.startsWith('folder:')){
      const f=app.folders.find(x=>x.id===view.slice(7));
      return [f?.name||'Folder',`All newsletters filed under ${f?.name||'this folder'}.`];
    }
    return viewCopy[view]||viewCopy.new;
  }

  function render(){
    if(!app.settings) return;
    applySettings();
    renderSidebar();
    renderTopbar();
    const view=app.settings.view||'new';
    $('#issueGrid').classList.toggle('hidden',view==='links');
    $('#linksMain').classList.toggle('hidden',view!=='links');
    $('#emptyState').classList.add('hidden');
    if(view==='links') renderLinksMain(); else renderIssueGrid();
    refreshIcons();
  }

  function renderSidebar(){
    const all=nonTrashed();
    const counts={
      new:all.filter(isNew).length,
      unread:all.filter(i=>i.unread).length,
      queue:all.filter(i=>i.queued_at).length,
      favorites:all.filter(i=>i.favorited_at).length,
      savedLinks:all.flatMap(i=>i.links||[]).filter(l=>l.saved_at).length,
      trash:app.issues.filter(i=>i.trashed_at).length
    };
    $('#newCount').textContent=counts.new;
    $('#unreadCount').textContent=counts.unread;
    $('#queueCount').textContent=counts.queue;
    $('#favoriteCount').textContent=counts.favorites;
    $('#linksCountNav').textContent=counts.savedLinks||'';
    $('#trashCount').textContent=counts.trash||'';
    $$('.nav-item[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===app.settings.view));
    const folderCounts=Object.fromEntries(app.folders.map(f=>[f.id,all.filter(i=>folderIdFor(i)===f.id).length]));
    $('#foldersNav').innerHTML=app.folders.map(f=>`<button class="nav-item folder-button ${app.settings.view===`folder:${f.id}`?'active':''}" data-folder="${f.id}"><span data-lucide="folder"></span><span>${escapeHtml(f.name)}</span><span class="count">${folderCounts[f.id]||0}</span></button>`).join('');
    $$('.folder-button').forEach(b=>b.onclick=()=>setView(`folder:${b.dataset.folder}`));
    const mode=NewsletterStorage.getMode();
    const token=NewsletterGmail.currentToken();
    $('#connectionLabel').textContent=token?'Gmail connected':mode==='cloud'?'Cloud connected':'Gmail connection';
    $('#connectionDot').className=`status-dot ${token?'ok':mode==='cloud'?'cloud':'demo'}`;
  }

  function renderTopbar(){
    const [title,subtitle]=currentViewCopy();
    $('#viewTitle').textContent=title; $('#viewSubtitle').textContent=subtitle;
    const sort=$('#sortWrap');
    const isFav=app.settings.view==='favorites';
    sort.classList.toggle('hidden',!isFav);
    if(isFav) $('#favoritesSort').value=app.settings.favorites_sort||'published';
  }

  function cardHtml(issue){
    const folder=folderFor(issue);
    const inTrash=!!issue.trashed_at;
    return `<article class="issue-card ${issue.unread&&!inTrash?'unread':''} ${inTrash?'trashed':''}" data-id="${issue.id}" tabindex="0">
      <div class="card-top">
        <div class="source-avatar">${escapeHtml(initials(issue.source_name))}</div>
        <div class="source-line"><strong>${escapeHtml(issue.source_name||'Newsletter')}</strong><span>${escapeHtml(displayDate(issue.published_at))}</span></div>
        <div class="card-spacer"></div>
        ${issue.review_suggested?'<span class="review-badge" title="This may not be a normal newsletter issue">Review</span>':''}
        ${issue.queued_at?'<span class="card-state" title="Queued" data-lucide="list-clock"></span>':''}
        ${issue.favorited_at?'<span class="card-state" title="Favorite" data-lucide="star"></span>':''}
      </div>
      <h2>${escapeHtml(issue.title)}</h2>
      <p>${escapeHtml(issue.excerpt||'')}</p>
      ${inTrash?`<div class="trash-card-actions"><button class="secondary-button" data-restore="${issue.id}"><span data-lucide="rotate-ccw"></span> Restore</button><button class="danger-button" data-permanent="${issue.id}"><span data-lucide="trash-2"></span> Delete permanently</button></div>`:`<div class="card-footer"><button class="folder-pill" data-folder-issue="${issue.id}"><span data-lucide="folder"></span>${escapeHtml(folder?.name||'Unfiled')}</button>${(issue.links||[]).length?`<span class="link-pill"><span data-lucide="link"></span>${issue.links.length} link${issue.links.length===1?'':'s'}</span>`:''}</div>`}
    </article>`;
  }

  function renderIssueGrid(){
    const items=filteredIssues();
    $('#issueGrid').innerHTML=items.map(cardHtml).join('');
    $('#emptyState').classList.toggle('hidden',items.length>0);
    if(!items.length){
      $('#emptyState').querySelector('h2').textContent=app.settings.view==='trash'?'Trash is empty':'Nothing here right now';
      $('#emptyState').querySelector('p').textContent=app.settings.view==='trash'?'Deleted newsletters will appear here until you remove them permanently.':'This view will fill automatically as newsletters arrive.';
    }
    $$('.issue-card').forEach(card=>{
      if(!card.classList.contains('trashed')){
        card.onclick=e=>{ if(e.target.closest('[data-folder-issue]')) return; openIssue(card.dataset.id); };
        card.onkeydown=e=>{if(e.key==='Enter')openIssue(card.dataset.id);};
      }
    });
    $$('[data-folder-issue]').forEach(b=>b.onclick=e=>{e.stopPropagation();showFolderDialog(b.dataset.folderIssue);});
    $$('[data-restore]').forEach(b=>b.onclick=e=>{e.stopPropagation();restoreIssue(b.dataset.restore);});
    $$('[data-permanent]').forEach(b=>b.onclick=e=>{e.stopPropagation();confirmPermanentDelete(b.dataset.permanent);});
  }

  function allLinks(){
    const q=(app.settings.search||'').toLowerCase().trim();
    const out=[];
    for(const issue of nonTrashed()){
      const folder=folderFor(issue);
      for(const link of issue.links||[]){
        if(app.settings.links_tab==='saved'&&!link.saved_at) continue;
        if(app.linksFolder!=='all'&&folder?.id!==app.linksFolder) continue;
        if(app.linksSource!=='all'&&issue.source_id!==app.linksSource) continue;
        if(q&&!`${link.title} ${link.blurb} ${issue.source_name} ${folder?.name||''}`.toLowerCase().includes(q)) continue;
        out.push({link,issue,folder});
      }
    }
    out.sort((a,b)=> app.settings.links_tab==='saved' ? dateValue(b.link.saved_at)-dateValue(a.link.saved_at) : dateValue(b.issue.published_at)-dateValue(a.issue.published_at));
    return out;
  }

  function renderLinksMain(){
    const rows=allLinks();
    $('#linksMain').innerHTML=`
      <div class="links-main-toolbar">
        <div class="segmented links-tabs"><button data-link-tab="all" class="${app.settings.links_tab!=='saved'?'active':''}">All</button><button data-link-tab="saved" class="${app.settings.links_tab==='saved'?'active':''}">Saved</button></div>
        <div class="link-filters">
          <select class="select" id="linksFolderFilter"><option value="all">All folders</option>${app.folders.map(f=>`<option value="${f.id}" ${app.linksFolder===f.id?'selected':''}>${escapeHtml(f.name)}</option>`).join('')}</select>
          <select class="select" id="linksSourceFilter"><option value="all">All newsletters</option>${app.sources.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(s=>`<option value="${s.id}" ${app.linksSource===s.id?'selected':''}>${escapeHtml(s.name)}</option>`).join('')}</select>
        </div>
      </div>
      <div class="global-links-list">${rows.map(({link,issue,folder})=>`<article class="global-link-row">
        <button class="save-link-button ${link.saved_at?'saved':''}" data-save-link="${issue.id}:${link.id}" title="${link.saved_at?'Remove from saved links':'Save link'}"><span data-lucide="bookmark"></span></button>
        <div class="global-link-copy">
          <a class="global-link-title" href="${escapeHtml(link.url)}" target="_blank" rel="noopener">${escapeHtml(link.title||link.url)}</a>
          ${link.blurb?`<p>${escapeHtml(link.blurb)}</p>`:''}
          <button class="provenance" data-open-issue="${issue.id}">${escapeHtml(issue.source_name)} · ${escapeHtml(folder?.name||'Unfiled')} · ${escapeHtml(displayDate(issue.published_at))}</button>
        </div>
        <a class="open-link-button" href="${escapeHtml(link.url)}" target="_blank" rel="noopener">Open <span data-lucide="arrow-up-right"></span></a>
      </article>`).join('')}</div>
      ${rows.length?'':'<div class="empty-state inline"><span data-lucide="link"></span><h2>No links here</h2><p>Links extracted from newsletters will appear here automatically.</p></div>'}`;
    $$('[data-link-tab]').forEach(b=>b.onclick=async()=>{await saveSettings({links_tab:b.dataset.linkTab});render();});
    $('#linksFolderFilter').onchange=e=>{app.linksFolder=e.target.value;renderLinksMain();refreshIcons();};
    $('#linksSourceFilter').onchange=e=>{app.linksSource=e.target.value;renderLinksMain();refreshIcons();};
    $$('[data-save-link]').forEach(b=>b.onclick=()=>toggleSavedLinkKey(b.dataset.saveLink));
    $$('[data-open-issue]').forEach(b=>b.onclick=()=>openIssue(b.dataset.openIssue));
    refreshIcons();
  }

  async function setView(view){
    await saveSettings({view});
    $('#sidebar').classList.remove('open');
    render();
  }

  function currentIssue(){ return app.issues.find(i=>i.id===app.currentIssueId)||null; }

  function buildReaderHeader(issue){
    return `<div class="issue-kicker">${escapeHtml(folderFor(issue)?.name||'Unfiled')} · ${escapeHtml(displayDate(issue.published_at))}</div><h1>${escapeHtml(issue.title)}</h1>${issue.excerpt?`<div class="dek">${escapeHtml(issue.excerpt)}</div>`:''}`;
  }

  function chunkReader(issue){
    const doc=new DOMParser().parseFromString(`<body>${issue.reader_content||''}</body>`,'text/html');
    let blocks=[...doc.body.children].map(el=>({html:el.outerHTML,words:(el.textContent||'').trim().split(/\s+/).filter(Boolean).length + (el.tagName==='IMG'?100:0)}));
    if(!blocks.length){ const text=doc.body.textContent||''; blocks=text.split(/\n{2,}/).filter(Boolean).map(t=>({html:`<p>${escapeHtml(t)}</p>`,words:t.split(/\s+/).length})); }
    const pages=[]; let page=[]; let words=105;
    for(const block of blocks){
      if(page.length && words+block.words>245){pages.push(page);page=[];words=0;}
      page.push(block); words+=block.words;
    }
    if(page.length||!pages.length) pages.push(page);
    return pages;
  }

  function renderReader(){
    const issue=currentIssue(); if(!issue) return;
    $('#readerSource').textContent=issue.source_name||'Newsletter';
    $('#readerDate').textContent=displayDate(issue.published_at);
    $('#readerAvatar').textContent=initials(issue.source_name);
    $('#linksCount').textContent=(issue.links||[]).length;
    $('#queueBtn').classList.toggle('active-state',!!issue.queued_at);
    $('#favoriteBtn').classList.toggle('active-state',!!issue.favorited_at);
    $$('#modeTabs button').forEach(b=>b.classList.toggle('active',b.dataset.mode===app.currentMode));
    $$('#layoutTabs button').forEach(b=>b.classList.toggle('active',b.dataset.layout===app.currentLayout));
    const original=app.currentMode==='original';
    $('#readerWindow').classList.toggle('original-mode',original);
    $('#readerContentWrap').classList.toggle('original-mode',original);
    $('#layoutTabs').classList.toggle('hidden',app.currentMode!=='reader');
    $('#readingSettingsBtn').classList.toggle('hidden',app.currentMode!=='reader');
    $('#readerContent').classList.toggle('hidden',app.currentMode!=='reader');
    $('#originalFrame').classList.toggle('hidden',!original);
    $('#linksView').classList.toggle('hidden',app.currentMode!=='links');
    if(app.currentMode==='reader') renderReaderBody(issue);
    else if(original){
      $('#originalFrame').srcdoc=issue.original_html||`<p>No original HTML was stored for this issue.</p>`;
      hidePageZones();
    } else renderIssueLinks(issue);
    $('#markReadBtn').innerHTML=issue.unread?'<span data-lucide="check"></span> Mark as read':'<span data-lucide="check-check"></span> Read';
    refreshIcons();
  }

  function renderReaderBody(issue){
    if(app.currentLayout==='paged'){
      app.pages=chunkReader(issue);
      app.currentPage=Math.max(0,Math.min(app.currentPage,app.pages.length-1));
      const body=app.pages[app.currentPage].map(x=>x.html).join('');
      $('#readerContent').innerHTML=`<div class="page-inner">${app.currentPage===0?buildReaderHeader(issue):''}${body}</div>`;
      $('#pageStatus').textContent=`Page ${app.currentPage+1} of ${app.pages.length}`;
      $('#progressBar').style.width=`${((app.currentPage+1)/app.pages.length)*100}%`;
      $('#prevPageBtn').classList.toggle('hidden',app.currentPage===0);
      $('#nextPageBtn').classList.toggle('hidden',app.currentPage===app.pages.length-1);
    }else{
      $('#readerContent').innerHTML=`${buildReaderHeader(issue)}${issue.reader_content||''}`;
      $('#pageStatus').textContent='Scroll view';
      $('#progressBar').style.width='0%'; hidePageZones();
      $('#readerContent').onscroll=()=>{
        const el=$('#readerContent'); const pct=el.scrollHeight<=el.clientHeight?100:(el.scrollTop/(el.scrollHeight-el.clientHeight))*100;
        $('#progressBar').style.width=`${pct}%`;
        if(pct>96 && issue.unread) markRead(false);
      };
    }
  }
  function hidePageZones(){ $('#prevPageBtn').classList.add('hidden');$('#nextPageBtn').classList.add('hidden'); }

  function renderIssueLinks(issue){
    hidePageZones();
    $('#pageStatus').textContent=`${(issue.links||[]).length} extracted link${(issue.links||[]).length===1?'':'s'}`;
    $('#progressBar').style.width='0%';
    $('#linksView').innerHTML=`<div class="links-view-head"><div><h1>Links from “${escapeHtml(issue.title)}”</h1><p>A scan-focused view of the editorial links and the text associated with them.</p></div></div>${(issue.links||[]).map((l,i)=>`<article class="link-card">
      <div class="link-number">${i+1}</div><div><h3>${escapeHtml(l.title||l.url)}</h3>${l.blurb?`<p>${escapeHtml(l.blurb)}</p>`:''}</div>
      <div class="link-card-actions"><button class="save-link-button ${l.saved_at?'saved':''}" data-save-link="${issue.id}:${l.id}" title="${l.saved_at?'Remove from saved links':'Save link'}"><span data-lucide="bookmark"></span></button><a href="${escapeHtml(l.url)}" target="_blank" rel="noopener">Open <span data-lucide="arrow-up-right"></span></a></div>
    </article>`).join('')}`;
    $$('[data-save-link]').forEach(b=>b.onclick=()=>toggleSavedLinkKey(b.dataset.saveLink,true));
  }

  async function openIssue(id){
    const issue=app.issues.find(i=>i.id===id); if(!issue||issue.trashed_at) return;
    app.currentIssueId=id; app.currentMode='reader'; app.currentLayout='paged'; app.currentPage=0;
    $('#readerOverlay').classList.remove('hidden'); document.body.style.overflow='hidden';
    renderReader();
  }
  function closeReader(){ $('#readerOverlay').classList.add('hidden');document.body.style.overflow='';app.currentIssueId=null;render(); }

  async function updateIssue(id,patch,rerenderReader=true){
    const idx=app.issues.findIndex(i=>i.id===id); if(idx<0)return;
    const updated={...app.issues[idx],...patch}; app.issues[idx]=updated; await NewsletterStorage.putIssue(updated);
    if(rerenderReader&&app.currentIssueId===id)renderReader(); else render();
  }

  async function nextPage(){
    if(app.currentPage<app.pages.length-1){ app.currentPage++; renderReader(); if(app.currentPage===app.pages.length-1 && currentIssue()?.unread) await markRead(false); }
  }
  function prevPage(){ if(app.currentPage>0){app.currentPage--;renderReader();} }
  async function markRead(renderAfter=true){ const issue=currentIssue(); if(issue?.unread) await updateIssue(issue.id,{unread:false},renderAfter); }

  async function toggleQueue(){ const i=currentIssue(); if(i) await updateIssue(i.id,{queued_at:i.queued_at?null:nowIso()}); }
  async function toggleFavorite(){ const i=currentIssue(); if(i) await updateIssue(i.id,{favorited_at:i.favorited_at?null:nowIso()}); }

  async function toggleSavedLinkKey(key,reader=false){
    const [issueId,linkId]=key.split(':');
    const issue=app.issues.find(i=>i.id===issueId); if(!issue)return;
    const links=(issue.links||[]).map(l=>l.id===linkId?{...l,saved_at:l.saved_at?null:nowIso()}:l);
    await updateIssue(issueId,{links},false);
    if(reader&&app.currentIssueId===issueId) renderReader(); else render();
  }

  function downloadBlob(name,text,type){const a=document.createElement('a');const url=URL.createObjectURL(new Blob([text],{type}));a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function htmlToText(html){return new DOMParser().parseFromString(html||'','text/html').body.textContent.replace(/\s+/g,' ').trim();}
  function exportMarkdown(issue){
    const body=new DOMParser().parseFromString(issue.reader_content||'','text/html').body.innerText||htmlToText(issue.reader_content);
    const md=`# ${issue.title}\n\n_${issue.source_name} · ${displayDate(issue.published_at)}_\n\n${issue.excerpt||''}\n\n${body}\n\n## Links\n\n${(issue.links||[]).map(l=>`- [${l.title||l.url}](${l.url})${l.blurb?` — ${l.blurb}`:''}`).join('\n')}\n`;
    downloadBlob(`${slug(issue.source_name)}-${slug(issue.title)}.md`,md,'text/markdown;charset=utf-8');
  }

  function showModal(html){ $('#modalContent').innerHTML=html;$('#modalBackdrop').classList.remove('hidden');refreshIcons();$$('[data-close-modal]').forEach(b=>b.onclick=closeModal); }
  function closeModal(){ $('#modalBackdrop').classList.add('hidden'); }
  function toast(msg,type='normal'){const t=document.createElement('div');t.className=`toast ${type}`;t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.classList.add('show'),20);setTimeout(()=>{t.classList.remove('show');setTimeout(()=>t.remove(),180)},2600);}

  function folderOptions(selected){return app.folders.map(f=>`<option value="${f.id}" ${f.id===selected?'selected':''}>${escapeHtml(f.name)}</option>`).join('');}

  function showFolderDialog(issueId){
    const issue=app.issues.find(i=>i.id===issueId); if(!issue)return;
    const current=folderIdFor(issue);
    showModal(`<div class="modal-header"><div><h2>Change folder</h2><p>${escapeHtml(issue.source_name)} · ${escapeHtml(issue.title)}</p></div><button class="icon-button" data-close-modal><span data-lucide="x"></span></button></div>
      <div class="folder-choice-grid">${app.folders.map(f=>`<button class="folder-choice ${f.id===current?'selected':''}" data-folder-choice="${f.id}"><span data-lucide="folder"></span>${escapeHtml(f.name)}</button>`).join('')}</div>
      <div class="folder-scope"><p>Apply this change to:</p><div class="scope-actions"><button class="secondary-button" id="moveIssueOnly">Just this issue</button><button class="primary-button" id="moveWholeSource">${escapeHtml(issue.source_name)} and its issues</button></div></div>`);
    let chosen=current;
    $$('[data-folder-choice]').forEach(b=>b.onclick=()=>{chosen=b.dataset.folderChoice;$$('[data-folder-choice]').forEach(x=>x.classList.toggle('selected',x===b));});
    $('#moveIssueOnly').onclick=async()=>{if(!chosen)return;await updateIssue(issue.id,{folder_id:chosen},false);closeModal();render();if(app.currentIssueId===issue.id)renderReader();};
    $('#moveWholeSource').onclick=async()=>{if(!chosen)return;let source=sourceFor(issue);if(!source){source={id:crypto.randomUUID(),name:issue.source_name,email:issue.source_email,folder_id:chosen,auto_import:true,last_sync_at:null};app.sources.push(source);}else source={...source,folder_id:chosen};await NewsletterStorage.putSource(source);app.sources=app.sources.map(s=>s.id===source.id?source:s);closeModal();render();if(app.currentIssueId===issue.id)renderReader();};
  }

  function showAddFolder(){
    showModal(`<div class="modal-header"><div><h2>Add folder</h2><p>Each newsletter can have one default folder.</p></div><button class="icon-button" data-close-modal><span data-lucide="x"></span></button></div><label class="field-label">Folder name<input id="folderInput" class="text-input" placeholder="e.g. Arts & Culture" autofocus></label><div class="modal-actions"><button class="secondary-button" data-close-modal>Cancel</button><button class="primary-button" id="saveFolderBtn">Add folder</button></div>`);
    $('#saveFolderBtn').onclick=async()=>{const name=$('#folderInput').value.trim();if(!name)return;const folder={id:crypto.randomUUID(),name,sort_order:app.folders.length};await NewsletterStorage.putFolder(folder);app.folders.push(folder);closeModal();render();};
  }

  async function restoreIssue(id){ await updateIssue(id,{trashed_at:null,not_newsletter:false},false);render();toast('Newsletter restored.'); }
  function showDeleteDialog(){
    const issue=currentIssue(); if(!issue)return;
    showModal(`<div class="modal-header"><div><h2>Remove this issue?</h2><p>${escapeHtml(issue.title)}</p></div><button class="icon-button" data-close-modal><span data-lucide="x"></span></button></div><div class="notice"><strong>Gmail is untouched.</strong> Removing an issue only affects the copy stored in Newsletters.</div><div class="delete-options"><button class="secondary-button wide" id="moveTrashBtn"><span data-lucide="trash-2"></span><span><strong>Move to Trash</strong><small>Recover it later.</small></span></button><button class="secondary-button wide" id="notNewsletterBtn"><span data-lucide="circle-slash-2"></span><span><strong>Not a newsletter</strong><small>Move it to Trash and mark it as an unwanted import.</small></span></button></div>`);
    $('#moveTrashBtn').onclick=async()=>{closeModal();const id=issue.id;closeReader();await updateIssue(id,{trashed_at:nowIso()},false);render();toast('Moved to Trash.');};
    $('#notNewsletterBtn').onclick=async()=>{closeModal();const id=issue.id;closeReader();await updateIssue(id,{trashed_at:nowIso(),not_newsletter:true},false);render();toast('Marked as not a newsletter.');};
  }
  function confirmPermanentDelete(id){
    const issue=app.issues.find(i=>i.id===id);if(!issue)return;
    showModal(`<div class="modal-header"><div><h2>Delete permanently?</h2><p>${escapeHtml(issue.title)}</p></div><button class="icon-button" data-close-modal><span data-lucide="x"></span></button></div><p>This removes the stored copy. The Gmail message itself will not be deleted.</p><div class="modal-actions"><button class="secondary-button" data-close-modal>Cancel</button><button class="danger-button" id="confirmPermanentBtn">Delete permanently</button></div>`);
    $('#confirmPermanentBtn').onclick=async()=>{
      const ignored=new Set(app.settings.ignored_message_ids||[]); if(issue.gmail_message_id)ignored.add(issue.gmail_message_id);
      await saveSettings({ignored_message_ids:[...ignored]}); await NewsletterStorage.deleteIssue(id); app.issues=app.issues.filter(i=>i.id!==id); closeModal();render();toast('Deleted permanently.');
    };
  }

  async function showSources(){
    showModal(`<div class="modal-header"><div><h2>Newsletter sources</h2><p>Folder and import settings apply automatically to future issues.</p></div><button class="icon-button" data-close-modal><span data-lucide="x"></span></button></div><div class="source-list">${app.sources.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(s=>`<div class="source-row" data-source-row="${s.id}"><div class="source-avatar">${initials(s.name)}</div><div><strong>${escapeHtml(s.name)}</strong><span>${escapeHtml(s.email||'')}</span></div><select class="select source-folder-select" data-source-folder="${s.id}">${folderOptions(s.folder_id)}</select><label class="toggle-label"><input type="checkbox" data-source-auto="${s.id}" ${s.auto_import!==false?'checked':''}><span>Auto</span></label></div>`).join('')}</div><div class="modal-actions"><button class="secondary-button" id="manualSourceBtn"><span data-lucide="plus"></span> Add sender</button><button class="primary-button" data-close-modal>Done</button></div>`);
    $$('[data-source-folder]').forEach(sel=>sel.onchange=async()=>{const s=app.sources.find(x=>x.id===sel.dataset.sourceFolder);s.folder_id=sel.value;await NewsletterStorage.putSource(s);render();});
    $$('[data-source-auto]').forEach(ch=>ch.onchange=async()=>{const s=app.sources.find(x=>x.id===ch.dataset.sourceAuto);s.auto_import=ch.checked;await NewsletterStorage.putSource(s);});
    $('#manualSourceBtn').onclick=showManualSource;
  }

  function showManualSource(){
    showModal(`<div class="modal-header"><div><h2>Add newsletter sender</h2><p>Useful when automatic Gmail discovery misses a newsletter.</p></div><button class="icon-button" data-close-modal><span data-lucide="x"></span></button></div><label class="field-label">Name<input id="manualName" class="text-input" placeholder="Newsletter name"></label><label class="field-label">Email address<input id="manualEmail" class="text-input" type="email" placeholder="newsletter@example.com"></label><label class="field-label">Folder<select id="manualFolder" class="select">${folderOptions(app.folders[0]?.id)}</select></label><div class="modal-actions"><button class="secondary-button" data-close-modal>Cancel</button><button class="primary-button" id="saveManualSource">Add sender</button></div>`);
    $('#saveManualSource').onclick=async()=>{const email=$('#manualEmail').value.trim().toLowerCase();const name=$('#manualName').value.trim()||email;if(!email)return;const existing=app.sources.find(s=>s.email===email);if(existing){toast('That sender is already in Newsletter sources.');return;}const s={id:crypto.randomUUID(),name,email,folder_id:$('#manualFolder').value,auto_import:true,last_sync_at:null};await NewsletterStorage.putSource(s);app.sources.push(s);closeModal();render();toast('Newsletter sender added.');};
  }

  async function showDiscover(){
    if(!NewsletterGmail.currentToken()){
      showModal(`<div class="modal-header"><div><h2>Discover newsletters</h2><p>Scan Gmail for likely newsletter senders.</p></div><button class="icon-button" data-close-modal><span data-lucide="x"></span></button></div><div class="notice"><strong>Gmail is not connected.</strong> Newsletters requests read-only Gmail access; it cannot send, delete, archive, or change your messages.</div><div class="modal-actions"><button class="secondary-button" data-close-modal>Cancel</button><button class="primary-button" id="connectFromDiscover"><span data-lucide="mail"></span> Connect Gmail</button></div>`);
      $('#connectFromDiscover').onclick=connectGmail; return;
    }
    showModal(`<div class="modal-header"><div><h2>Discover newsletters</h2><p>Looking for recurring senders and mailing-list signals in Gmail…</p></div><button class="icon-button" data-close-modal><span data-lucide="x"></span></button></div><div class="loading-row"><span class="spinner"></span>Scanning recent mail</div>`);
    try{
      const candidates=await NewsletterGmail.discoverCandidates(NewsletterStorage.getConfig().gmailDiscoveryDays||120);
      const known=new Set(app.sources.map(s=>s.email));
      showModal(`<div class="modal-header"><div><h2>Discover newsletters</h2><p>Choose the senders you want Newsletters to follow.</p></div><button class="icon-button" data-close-modal><span data-lucide="x"></span></button></div><div class="candidate-list">${candidates.slice(0,40).map(c=>`<label class="candidate ${known.has(c.email)?'known':''}"><input type="checkbox" data-candidate="${escapeHtml(c.email)}" ${known.has(c.email)?'disabled':'checked'}><div><strong>${escapeHtml(c.name||c.email)}</strong><span>${escapeHtml(c.email)} · ${c.count} recent message${c.count===1?'':'s'} · ${escapeHtml(c.signals.join(', '))}</span></div><select class="select" data-candidate-folder="${escapeHtml(c.email)}" ${known.has(c.email)?'disabled':''}>${folderOptions(app.folders[0]?.id)}</select>${known.has(c.email)?'<em>Added</em>':''}</label>`).join('')}</div><div class="modal-actions split"><button class="secondary-button" id="discoverManual"><span data-lucide="plus"></span> Add sender manually</button><div><button class="secondary-button" data-close-modal>Cancel</button><button class="primary-button" id="addCandidatesBtn">Add selected</button></div></div>`);
      $('#discoverManual').onclick=showManualSource;
      $('#addCandidatesBtn').onclick=async()=>{
        const selected=[...$$('[data-candidate]:checked')];
        if(!selected.length){toast('Choose at least one newsletter.');return;}
        const button=$('#addCandidatesBtn');
        button.disabled=true;
        button.textContent='Adding…';
        const added=[];
        try{
          for(const ch of selected){
            const c=candidates.find(x=>x.email===ch.dataset.candidate);
            if(!c) continue;
            const folder=$(`[data-candidate-folder="${CSS.escape(ch.dataset.candidate)}"]`)?.value||app.folders[0]?.id;
            const s={id:crypto.randomUUID(),name:c.name||c.email,email:c.email,folder_id:folder,auto_import:true,last_sync_at:null};
            await NewsletterStorage.putSource(s);
            app.sources.push(s);
            added.push(s);
          }

          showModal(`<div class="modal-header"><div><h2>Importing newsletters</h2><p>Fetching recent issues from the newsletters you just added.</p></div></div><div class="loading-row"><span class="spinner"></span><span id="firstImportStatus">Starting import…</span></div>`);
          const imported=await NewsletterGmail.syncSources(added,app.issues,app.settings,progress=>{
            const status=$('#firstImportStatus');
            if(!status)return;
            if(progress?.issue) status.textContent=`Importing ${progress.source?.name||'newsletter'}…`;
            else if(progress?.source) status.textContent=`Checking ${progress.source.name}…`;
          });
          for(const issue of imported){await NewsletterStorage.putIssue(issue);app.issues.push(issue);}
          await loadData();
          closeModal();
          render();
          toast(imported.length
            ? `${added.length} source${added.length===1?'':'s'} added · ${imported.length} issue${imported.length===1?'':'s'} imported.`
            : `${added.length} source${added.length===1?'':'s'} added. No recent issues found.`);
        }catch(err){
          console.error('Could not add newsletter sources',err);
          await loadData().catch(()=>{});
          showErrorModal('Could not add newsletters',err instanceof Error?err.message:String(err));
        }
      };
    }catch(err){ showErrorModal('Could not scan Gmail',err.message); }
  }

  function showErrorModal(title,message){showModal(`<div class="modal-header"><div><h2>${escapeHtml(title)}</h2><p>${escapeHtml(message)}</p></div><button class="icon-button" data-close-modal><span data-lucide="x"></span></button></div><div class="modal-actions"><button class="primary-button" data-close-modal>Close</button></div>`);}

  async function connectGmail(){
    try{closeModal();toast('Opening Google authorization…');await NewsletterGmail.connect();if(NewsletterGmail.currentToken()){toast('Gmail connected.');render();}}catch(err){showErrorModal('Could not connect Gmail',err.message);}
  }

  async function showGmail(){
    const cfg=NewsletterStorage.getConfig(); const connected=!!NewsletterGmail.currentToken(); const cloud=NewsletterStorage.getMode()==='cloud';
    showModal(`<div class="modal-header"><div><h2>Gmail connection</h2><p>${connected?'Connected with read-only access.':'Not currently connected.'}</p></div><button class="icon-button" data-close-modal><span data-lucide="x"></span></button></div>
      <div class="connection-card"><span class="connection-icon" data-lucide="mail"></span><div><strong>${connected?'Gmail is ready to sync':'Connect Gmail to import newsletters'}</strong><p>The app only requests permission to read message content. Deleting or filing inside Newsletters does not modify Gmail.</p></div></div>
      ${!cfg.supabaseUrl&&!cfg.googleClientId?'<div class="notice"><strong>Setup needed:</strong> add your Supabase/Google configuration to <code>config.js</code>. The build is currently running in local demo mode.</div>':''}
      <div class="notice"><strong>Storage:</strong> ${cloud?'Supabase cloud library is active.':'Local browser storage is active.'}</div>
      <div class="modal-actions"><button class="secondary-button" id="gmailDisconnect" ${connected?'':'disabled'}>Disconnect</button><button class="secondary-button" id="gmailSyncModal" ${connected?'':'disabled'}><span data-lucide="refresh-cw"></span> Sync now</button><button class="primary-button" id="gmailConnect">${connected?'Reconnect':'Connect Gmail'}</button></div>`);
    $('#gmailConnect').onclick=connectGmail;
    $('#gmailSyncModal').onclick=()=>{closeModal();syncNow();};
    $('#gmailDisconnect').onclick=async()=>{await NewsletterGmail.disconnect();closeModal();render();toast('Gmail disconnected.');};
  }

  async function syncNow(){
    if(app.busy)return;
    if(!NewsletterGmail.currentToken()){showGmail();return;}
    if(!app.sources.length){showDiscover();return;}
    app.busy=true;$('#syncBtn').classList.add('spinning');$('#syncBtn').disabled=true;toast('Syncing newsletters…');
    try{
      const imported=await NewsletterGmail.syncSources(app.sources,app.issues,app.settings);
      for(const issue of imported){await NewsletterStorage.putIssue(issue);app.issues.push(issue);}
      await loadData();
      toast(imported.length?`${imported.length} new issue${imported.length===1?'':'s'} imported.`:'No new issues.');
    }catch(err){showErrorModal('Gmail sync failed',err.message);}
    finally{app.busy=false;$('#syncBtn').classList.remove('spinning');$('#syncBtn').disabled=false;}
  }

  function bindStaticEvents(){
    $$('.nav-item[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
    $('#addFolderBtn').onclick=showAddFolder; $('#discoverBtn').onclick=showDiscover; $('#sourcesBtn').onclick=showSources; $('#gmailBtn').onclick=showGmail;
    $('#syncBtn').onclick=syncNow;
    $('#searchInput').oninput=async e=>{await saveSettings({search:e.target.value});render();};
    $('#themeBtn').onclick=async()=>{await saveSettings({theme:app.settings.theme==='dark'?'light':'dark'});render();};
    $('#menuBtn').onclick=()=>$('#sidebar').classList.toggle('open');
    $('#favoritesSort').onchange=async e=>{await saveSettings({favorites_sort:e.target.value});render();};
    $('#closeReaderBtn').onclick=closeReader; $('#readerOverlay').onclick=e=>{if(e.target===$('#readerOverlay'))closeReader();};
    $('#folderBtn').onclick=()=>showFolderDialog(app.currentIssueId); $('#queueBtn').onclick=toggleQueue; $('#favoriteBtn').onclick=toggleFavorite; $('#deleteBtn').onclick=showDeleteDialog;
    $('#markReadBtn').onclick=()=>markRead(true); $('#nextPageBtn').onclick=nextPage; $('#prevPageBtn').onclick=prevPage;
    $$('#modeTabs button').forEach(b=>b.onclick=()=>{app.currentMode=b.dataset.mode;app.currentPage=0;renderReader();});
    $$('#layoutTabs button').forEach(b=>b.onclick=()=>{app.currentLayout=b.dataset.layout;app.currentPage=0;renderReader();});
    $('#readingSettingsBtn').onclick=()=>$('#readingSettings').classList.toggle('hidden');
    $('#fontSize').oninput=async e=>{document.documentElement.style.setProperty('--reader-size',`${e.target.value}px`);await saveSettings({reader_size:+e.target.value});};
    $('#lineHeight').oninput=async e=>{document.documentElement.style.setProperty('--reader-line',e.target.value);await saveSettings({reader_line:+e.target.value});};
    $('#readerWidth').oninput=async e=>{document.documentElement.style.setProperty('--reader-width',`${e.target.value}px`);await saveSettings({reader_width:+e.target.value});};
    $('#readerFont').onchange=async e=>{await saveSettings({reader_font:e.target.value});applySettings();};
    $('#exportBtn').onclick=e=>{e.stopPropagation();$('#exportMenu').classList.toggle('hidden');};
    $('#exportMenu').onclick=e=>{const b=e.target.closest('[data-export]');if(!b)return;const i=currentIssue();if(!i)return;if(b.dataset.export==='markdown')exportMarkdown(i);if(b.dataset.export==='html')downloadBlob(`${slug(i.source_name)}-${slug(i.title)}.html`,i.original_html||'','text/html;charset=utf-8');if(b.dataset.export==='pdf')window.print();$('#exportMenu').classList.add('hidden');};
    document.addEventListener('click',e=>{if(!e.target.closest('.dropdown-wrap'))$('#exportMenu').classList.add('hidden');});
    $('#modalBackdrop').onclick=e=>{if(e.target===$('#modalBackdrop'))closeModal();};
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'){if(!$('#modalBackdrop').classList.contains('hidden'))closeModal();else if(!$('#readerOverlay').classList.contains('hidden'))closeReader();}
      if(app.currentLayout==='paged'&&app.currentMode==='reader'&&!$('#readerOverlay').classList.contains('hidden')){if(e.key==='ArrowRight')nextPage();if(e.key==='ArrowLeft')prevPage();}
    });
    $('#readerContent').addEventListener('click',e=>{
      if(app.currentLayout!=='paged'||app.currentMode!=='reader'||e.target.closest('a,button,input,select')||window.getSelection()?.toString())return;
      const r=e.currentTarget.getBoundingClientRect(); const x=e.clientX-r.left;
      if(x<r.width*.13)prevPage(); else if(x>r.width*.87)nextPage();
    });
  }

  async function init(){
    await NewsletterStorage.init(window.NEWSLETTERS_CONFIG||{});
    bindStaticEvents();
    NewsletterStorage.onChange(async()=>{await loadData();});
    await loadData();
    const s=app.settings;
    $('#fontSize').value=s.reader_size||20;$('#lineHeight').value=s.reader_line||1.65;$('#readerWidth').value=s.reader_width||780;$('#readerFont').value=s.reader_font||'Georgia';
    if('serviceWorker'in navigator&&location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(()=>{});
  }

  init().catch(err=>{console.error(err);document.body.innerHTML=`<main style="padding:40px;font-family:system-ui"><h1>Newsletters could not start</h1><p>${escapeHtml(err.message)}</p></main>`;});
})();
