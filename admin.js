let revision=null, busy=false, dirty=false, blocked=false, sessionReady=false, syncing=false;
const statusText=t=>document.getElementById('cloudStatus').textContent=t;
const originalSave=save;
save=function(){dirty=true;statusText('有未同步變更');void flush()};
async function flush(){
  if(!sessionReady||busy||syncing||blocked||!dirty)return;
  syncing=true;
  const snapshot=JSON.stringify(db), baseRevision=revision;
  dirty=false;
  try{
    const {data,error}=await client.rpc('koc_save_workspace',{p_data:JSON.parse(snapshot),p_revision:baseRevision});
    if(error)throw error;
    revision=data;
    statusText('已同步 '+new Date().toLocaleTimeString());
  }catch(e){
    dirty=true;blocked=true;
    statusText('同步失敗：'+e.message+'；請先備份資料，再按「重試同步」');
  }finally{
    syncing=false;
    if(dirty&&!blocked)void flush();
  }
}
async function loadCloud(){
  if(dirty||syncing)throw Error('有未同步資料，請先備份或重試同步');
  const {data,error}=await client.from('koc_workspace').select('data,revision').eq('id',1).single();
  if(error)throw error;
  if(!data||!data.data||typeof data.data!=='object')throw Error('雲端資料格式不正確');
  db=migrate(data.data);revision=data.revision;sessionReady=true;blocked=false;dirty=false;
  if(document.getElementById('gate').open)document.getElementById('gate').close();
  render();statusText('雲端已連線');
  await pullOrders();
}
async function login(e){
  e.preventDefault();
  const form=document.getElementById('loginForm');
  const submit=form.querySelector('button[type=submit],button:not([type])');
  if(submit)submit.disabled=true;
  document.getElementById('loginError').textContent='';
  try{
    const {error}=await client.auth.signInWithPassword({email:document.getElementById('email').value,password:document.getElementById('pw').value});
    if(error)throw error;
    await loadCloud();
    document.getElementById('pw').value='';
  }catch(e){document.getElementById('loginError').textContent='登入或讀取資料失敗：'+e.message}
  finally{if(submit)submit.disabled=false}
}
async function resumeSession(){
  try{
    const {data,error}=await client.auth.getUser();
    if(error||!data?.user)return;
    await loadCloud();
  }catch(e){document.getElementById('loginError').textContent='登入狀態恢復失敗，請重新登入：'+e.message}
}
async function refreshCloud(){
  if(!sessionReady||busy||syncing||dirty||blocked||document.getElementById('modal').open)return;
  try{
    const {data,error}=await client.from('koc_workspace').select('revision').eq('id',1).single();
    if(error)throw error;
    if(data.revision!==revision){statusText('偵測到其他裝置更新，重新載入中');await loadCloud()}
  }catch(e){statusText('同步檢查失敗：'+e.message)}
}
async function retrySync(){
  if(!sessionReady)return alert('請先登入');
  if(syncing||busy)return alert('目前正在處理，請稍後再試');
  try{
    const {data,error}=await client.from('koc_workspace').select('revision').eq('id',1).single();
    if(error)throw error;
    if(data.revision!==revision){
      blocked=true;
      statusText('其他裝置已有新資料。請先備份本機變更，切勿直接覆蓋。');
      return alert('版本衝突：其他裝置已更新。請先按「備份資料」下載 JSON，再重新登入核對。');
    }
    blocked=false;dirty=true;await flush();
  }catch(e){blocked=true;statusText('重試失敗：'+e.message)}
}
async function pullOrders(){
  if(!sessionReady||busy||syncing||dirty||blocked||document.getElementById('modal').open)return;
  busy=true;
  let count=0;
  try{
    db.importedInbox??=[];
    const seen=new Set([...db.importedInbox,...db.orders.map(o=>o['訂單編號'])]);
    let offset=0;
    for(;;){
      const {data,error}=await client.from('koc_inbox').select('*').order('created_at',{ascending:true}).order('id',{ascending:true}).range(offset,offset+499);
      if(error)throw error;
      for(const r of data){
        const id='WEB-'+r.id;
        if(seen.has(id))continue;
        const p=db.products.find(x=>x['商品']===r.product);
        db.orders.push({'訂單編號':id,'KOC編號':r.ref||'','內容類型':'未知','平台':'其他','訂單日期':r.created_at.slice(0,10),'收件人':r.recipient,'聯絡方式':r.phone,'地址':r.address,'商品':r.product,'數量':r.quantity,'商品實收':r.amount,'商品成本':num(p?.['單位成本'])*r.quantity,'付款':'未付款','出貨':'待處理','佣金率':0,'備註':'網頁下單；請確認付款、庫存與成本'});
        db.importedInbox.push(id);seen.add(id);count++;
      }
      if(data.length<500)break;
      offset+=500;
      if(offset>=50000)throw Error('訂單筆數已達單次讀取上限，請分批處理');
    }
    if(count){dirty=true;render();statusText('已匯入 '+count+' 筆訂單，準備同步')}
  }catch(e){statusText('收單讀取失敗：'+e.message)}
  finally{busy=false;if(dirty)void flush()}
}
async function publishShop(){if(!sessionReady||busy||syncing||dirty||blocked)return alert('請先完成同步');if(!confirm('將有庫存且有售價的商品及 KOC 推薦碼公開至購買頁？'))return;const {error}=await client.rpc('koc_publish_catalog');alert(error?error.message:'商品已發布')}
async function copyRef(){let code=prompt('輸入 KOC 編號');if(!db.people.some(p=>p['KOC編號']===code))return alert('找不到 KOC');let u=new URL('shop.html',location.href);u.searchParams.set('ref',code);if(location.protocol==='file:')return alert('請先部署網站再複製推薦連結');try{await navigator.clipboard.writeText(u.href);alert('已複製')}catch{prompt('複製連結',u.href)}}
async function logout(){if(dirty||busy||syncing)return alert('尚未同步，請先備份或完成同步');await client.auth.signOut();location.reload()}
window.addEventListener('beforeunload',e=>{if(dirty||busy||syncing){e.preventDefault();e.returnValue=''}});
document.getElementById('gate').addEventListener('cancel',e=>e.preventDefault());document.getElementById('gate').showModal();document.getElementById('loginForm').onsubmit=login;setInterval(()=>void pullOrders(),30000);setInterval(()=>void refreshCloud(),15000);void resumeSession();
