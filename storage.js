(() => {
  const DB_NAME = 'newsletters-v2-connected';
  const DB_VERSION = 1;
  const STORES = ['folders','sources','issues','settings'];
  let dbPromise = null;
  let config = {};
  let mode = 'local';
  const listeners = new Set();

  function token(){ return sessionStorage.getItem('newsletters_google_access_token') || ''; }
  function cloudConfigured(){ return !!(config.supabaseUrl && config.supabasePublishableKey); }
  function cloudReady(){ return cloudConfigured() && !!token(); }
  function refreshMode(shouldEmit=true){
    const next=cloudReady()?'cloud':'local';
    const changed=next!==mode; mode=next;
    if(shouldEmit && changed) emit();
    return mode;
  }
  function emit(){ listeners.forEach(fn=>{ try{ fn({mode}); }catch{} }); }

  function openDb(){
    if(dbPromise) return dbPromise;
    dbPromise = new Promise((resolve,reject)=>{
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db=req.result;
        for(const store of STORES){ if(!db.objectStoreNames.contains(store)) db.createObjectStore(store,{keyPath:'id'}); }
      };
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
    return dbPromise;
  }

  async function localAll(store){
    const db=await openDb();
    return new Promise((resolve,reject)=>{
      const req=db.transaction(store,'readonly').objectStore(store).getAll();
      req.onsuccess=()=>resolve(req.result||[]); req.onerror=()=>reject(req.error);
    });
  }
  async function localGet(store,id){
    const db=await openDb();
    return new Promise((resolve,reject)=>{
      const req=db.transaction(store,'readonly').objectStore(store).get(id);
      req.onsuccess=()=>resolve(req.result||null); req.onerror=()=>reject(req.error);
    });
  }
  async function localPut(store,value){
    const db=await openDb();
    return new Promise((resolve,reject)=>{
      const req=db.transaction(store,'readwrite').objectStore(store).put(value);
      req.onsuccess=()=>resolve(value); req.onerror=()=>reject(req.error);
    });
  }
  async function localDelete(store,id){
    const db=await openDb();
    return new Promise((resolve,reject)=>{
      const req=db.transaction(store,'readwrite').objectStore(store).delete(id);
      req.onsuccess=()=>resolve(); req.onerror=()=>reject(req.error);
    });
  }
  async function localClear(store){
    const db=await openDb();
    return new Promise((resolve,reject)=>{
      const req=db.transaction(store,'readwrite').objectStore(store).clear();
      req.onsuccess=()=>resolve(); req.onerror=()=>reject(req.error);
    });
  }

  async function seedLocal(){
    const existing=await localAll('issues');
    if(existing.length || !config.demoMode || !window.NEWSLETTERS_SAMPLE) return;
    for(const f of window.NEWSLETTERS_SAMPLE.folders) await localPut('folders', structuredClone(f));
    for(const s of window.NEWSLETTERS_SAMPLE.sources) await localPut('sources', structuredClone(s));
    for(const i of window.NEWSLETTERS_SAMPLE.issues) await localPut('issues', structuredClone(i));
    await localPut('settings',{id:'app',theme:'light',view:'new',search:'',favorites_sort:'published',links_tab:'all',reader_size:20,reader_line:1.65,reader_width:780,reader_font:'Georgia',ignored_message_ids:[]});
  }

  function apiUrl(){ return `${config.supabaseUrl.replace(/\/$/,'')}/functions/v1/newsletters-api`; }
  async function cloudCall(action,resource,payload={}){
    if(!cloudReady()) throw new Error('Connect Gmail before using the cloud library.');
    const response=await fetch(apiUrl(),{
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'apikey':config.supabasePublishableKey,
        'Authorization':`Bearer ${token()}`
      },
      body:JSON.stringify({action,resource,...payload})
    });
    let data={}; try{data=await response.json();}catch{}
    if(response.status===401){
      sessionStorage.removeItem('newsletters_google_access_token');
      sessionStorage.removeItem('newsletters_google_scope_ok');
      refreshMode();
      throw new Error('Your Google authorization expired. Reconnect Gmail and try again.');
    }
    if(!response.ok) throw new Error(data?.error||`Cloud request failed (${response.status}).`);
    return data?.data ?? data;
  }

  async function init(cfg={}){
    config=cfg;
    await openDb();
    await seedLocal();
    refreshMode(false);
    emit();
    return {mode};
  }

  async function getFolders(){ return cloudReady()?cloudCall('list','folders'):localAll('folders'); }
  async function getSources(){ return cloudReady()?cloudCall('list','sources'):localAll('sources'); }
  async function getIssues(){ return cloudReady()?cloudCall('list','issues'):localAll('issues'); }
  async function getSettings(){
    if(cloudReady()){
      let s=await cloudCall('get','settings',{id:'app'});
      if(s) return s;
      s={id:'app',theme:'light',view:'new',search:'',favorites_sort:'published',links_tab:'all',reader_size:20,reader_line:1.65,reader_width:780,reader_font:'Georgia',ignored_message_ids:[]};
      return cloudCall('put','settings',{value:s});
    }
    let s=await localGet('settings','app');
    if(!s){ s={id:'app',theme:'light',view:'new',search:'',favorites_sort:'published',links_tab:'all',reader_size:20,reader_line:1.65,reader_width:780,reader_font:'Georgia',ignored_message_ids:[]}; await localPut('settings',s); }
    return s;
  }

  async function putFolder(v){ return cloudReady()?cloudCall('put','folders',{value:v}):localPut('folders',v); }
  async function putSource(v){ return cloudReady()?cloudCall('put','sources',{value:v}):localPut('sources',v); }
  async function putIssue(v){ return cloudReady()?cloudCall('put','issues',{value:v}):localPut('issues',v); }
  async function putSettings(v){ return cloudReady()?cloudCall('put','settings',{value:v}):localPut('settings',v); }
  async function deleteIssue(id){ return cloudReady()?cloudCall('delete','issues',{id}):localDelete('issues',id); }
  async function deleteSource(id){ return cloudReady()?cloudCall('delete','sources',{id}):localDelete('sources',id); }
  async function deleteFolder(id){ return cloudReady()?cloudCall('delete','folders',{id}):localDelete('folders',id); }

  async function resetLocalDemo(){
    for(const s of STORES) await localClear(s);
    await seedLocal();
  }

  function onChange(fn){ listeners.add(fn); return ()=>listeners.delete(fn); }
  function getMode(){ return refreshMode(false); }
  function getConfig(){ return config; }

  window.NewsletterStorage={init,getFolders,getSources,getIssues,getSettings,putFolder,putSource,putIssue,putSettings,deleteIssue,deleteSource,deleteFolder,resetLocalDemo,onChange,getMode,getConfig,refreshMode};
})();
