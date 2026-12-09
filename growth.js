/* KOC Sales Hub V1.3 - growth analytics and multibrand commerce */
(function(){
'use strict';
names.growth='銷售成長分析';
names.recruit='KOC 招募管理';
const previousRender=render;
const existingSave=save;
let growthSeq=0;
function selectedStore(){let st=db.brandStores?.[db.activeBrand];if(!st)return null;st.recruitment??=[];return st}
function moneyV(n){return money(Number(n)||0)}
function number(n){return Number(n)||0}
function cards(items){return '<div class="v13-cards">'+items.map(([k,v,sub])=>'<article><div>'+esc(k)+'</div><strong>'+esc(v)+'</strong><small>'+esc(sub||'')+'</small></article>').join('')+'</div>'}
function nav(){document.getElementById('nav').innerHTML=Object.entries(names).map(([k,v])=>'<button class="'+(k===page?'active':'')+'" onclick="go(\''+k+'\')">'+esc(v)+'</button>').join('')}
function brandHeader(){let b=db.brands?.find(x=>x.id===db.activeBrand);document.querySelector('header small.muted').textContent='品牌管理 / '+(b?.name||'');let picker=document.getElementById('brand-picker');if(picker){picker.innerHTML=(db.brands||[]).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');picker.value=db.activeBrand}let badge=document.getElementById('selected-brand');if(badge)badge.textContent=b?.name||''}
function recruitment(){
 const st=selectedStore();if(!st)return '<section>請先建立品牌。</section>';
 let list=st.recruitment||[];
 return '<div class="v13-intro"><div><small>CREATOR PIPELINE</small><h2>KOC 招募漏斗</h2><p>集中記錄候選人、接洽進度與合作適配程度。此處不會自動私訊。</p></div><button class="primary" onclick="v13AddRecruit()">＋ 新增招募人選</button></div>'
 +cards([['候選名單',String(list.length)+' 位','此品牌候選人'],['待接洽',String(list.filter(x=>x.stage==='待接洽').length)+' 位','尚未聯繫'],['洽談中',String(list.filter(x=>x.stage==='洽談中').length)+' 位','追蹤回覆'],['已合作',String(list.filter(x=>x.stage==='已合作').length)+' 位','已確定合作']])
 +'<section><h2>招募進度</h2><div class="scroll"><table><thead><tr><th>名稱／帳號</th><th>粉絲</th><th>類型</th><th>聯絡方式</th><th>狀態</th><th>備註</th><th>操作</th></tr></thead><tbody>'
 +(list.map((x,i)=>'<tr><td>'+esc(x.name)+'<br><small>'+esc(x.handle)+'</small></td><td>'+esc(x.followers)+'</td><td>'+esc(x.niche)+'</td><td>'+esc(x.contact)+'</td><td>'+esc(x.stage)+'</td><td>'+esc(x.notes)+'</td><td><button onclick="v13EditRecruit('+i+')">編輯</button></td></tr>').join('')||'<tr><td colspan="7">尚無招募名單。可以先輸入你目前掌握的 5 位 KOC。</td></tr>')
 +'</tbody></table></div></section>';
}
window.v13AddRecruit=function(){v13EditRecruit(-1)};
window.v13EditRecruit=function(index){
 let st=selectedStore();if(!st)return;
 let r=st.recruitment[index]||{name:'',handle:'',followers:'',niche:'',contact:'',stage:'待接洽',notes:''};
 let dialog=document.getElementById('v13-dialog');
 const fields=[['name','名稱'],['handle','社群帳號'],['followers','粉絲數'],['niche','內容類型／受眾'],['contact','聯絡方式'],['notes','備註']];
 document.getElementById('v13-form').innerHTML='<h2>'+(index<0?'新增':'編輯')+' KOC 招募人選</h2><div class="fields">'
 +fields.map(([k,label])=>'<label>'+label+'<input name="'+k+'" value="'+esc(r[k]||'')+'" '+(k==='name'?'required maxlength="100"':'maxlength="300"')+'></label>').join('')
 +'<label>合作狀態<select name="stage">'+['待接洽','洽談中','寄樣中','已合作','不適合'].map(v=>'<option '+(r.stage===v?'selected':'')+'>'+v+'</option>').join('')+'</select></label></div>'
 +'<button type="button" onclick="document.getElementById(\'v13-dialog\').close()">取消</button> <button class="primary">儲存</button>';
 const form=document.getElementById('v13-form');
 form.onsubmit=e=>{e.preventDefault();let value=Object.fromEntries(new FormData(form));if(!value.name.trim())return;value.id=r.id||crypto.randomUUID();value.name=value.name.trim();if(index<0)st.recruitment.push(value);else st.recruitment[index]=value;save();dialog.close();render()};
 dialog.showModal();
};
function table(rows,heads,mapper){return '<div class="scroll"><table><thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.map(mapper).join(''):'<tr><td colspan="'+heads.length+'">目前沒有符合條件的資料</td></tr>')+'</tbody></table></div>'}
function growthShell(){
 return '<div class="v13-intro"><div><small>GROWTH INTELLIGENCE</small><h2>從內容曝光到有效營收</h2><p>品牌獨立歸因；平台曝光仍需由 KOC 提供數據，本站瀏覽與預訂由購買頁記錄。</p></div><button onclick="v13Refresh()">重新整理數據</button></div><div id="v13-growth-data"><section>正在讀取品牌漏斗資料…</section></div>';
}
function renderGrowthData(events,webOrders){
 const s=stats();
 const unique=(type)=>new Set(events.filter(x=>x.event_type===type).map(x=>x.visitor_id)).size;
 const visits=unique('visit'),checkouts=unique('checkout'),ordered=webOrders.length;
 const rate=visits?((ordered/visits)*100).toFixed(1)+'%':'—';
 const marketing=s.cost, contribution=s.rev-s.goods-marketing;
 const roas=marketing>0?(s.rev/marketing).toFixed(2)+'x':'—';
 const tracked=new Set([...events.map(x=>x.ref),...webOrders.map(x=>x.ref)].filter(Boolean));
 const byCreator=[...tracked].map(code=>{
  const ev=events.filter(x=>x.ref===code);
  const orders=webOrders.filter(x=>x.ref===code);
  const paid=s.o.filter(x=>x['KOC編號']===code);
  const expense=db.costs.filter(x=>x['KOC編號']===code).reduce((a,x)=>a+number(x['金額']),0);
  const profile=db.people.find(x=>x['KOC編號']===code);
  const latestMetrics=db.metrics.filter(x=>x['KOC編號']===code);const views=latestMetrics.reduce((a,x)=>a+number(x['瀏覽數']),0);const interactions=latestMetrics.reduce((a,x)=>a+number(x['互動數']),0);
  const rev=paid.reduce((a,x)=>a+number(x['商品實收']),0);
  const goods=paid.reduce((a,x)=>a+number(x['商品成本']),0);
  const gross=rev-goods-expense;
  const uniqueVisits=new Set(ev.filter(x=>x.event_type==='visit').map(x=>x.visitor_id)).size;
  const hasSample=uniqueVisits>=20||paid.length>=3;
  const score=hasSample?Math.max(0,Math.min(100,Math.round(
    (gross>0?Math.min(gross/Math.max(rev,1),0.6)/0.6:0)*40+
    (uniqueVisits?Math.min(orders.length/uniqueVisits,0.15)/0.15:0)*25+
    (views?Math.min((interactions/views)/0.1,1):0)*5+
    (profile?.['合作意願']==='已合作'?10:0)+
    (profile?.['續約']==='推薦'?20:0)
  ))):null;
  return {code,visits:uniqueVisits,checkout:new Set(ev.filter(x=>x.event_type==='checkout').map(x=>x.visitor_id)).size,
   reservations:orders.length,confirmed:paid.length,revenue:rev,expense,gross,score};
 }).sort((a,b)=>b.revenue-a.revenue||b.reservations-a.reservations);
 return '<section class="v13-block"><h2>品牌銷售漏斗</h2><p class="muted">瀏覽與開始結帳為本站記錄的瀏覽器識別數，可能受到重複裝置及封鎖追蹤影響；未包含社群平台內瀏覽。</p>'
 +'<div class="v13-funnel">'+[['購買頁訪客',visits],['開始結帳訪客',checkouts],['網站預訂單',ordered],['已付款且送達',s.o.length]].map(([name,value],i)=>'<div class="v13-step"><span>'+esc(name)+'</span><strong>'+value+'</strong></div>').join('')+'</div>'
 +cards([['訪客預訂率',rate,'網站預訂單 ÷ 網站訪客（可能含重訪）'],['已收款',moneyV(s.paid.reduce((a,x)=>a+number(x['商品實收']),0)),'不含退款或取消'],['可結算銷售',moneyV(s.rev),'已付款且送達'],['投入產出比',roas,'可結算營收 ÷ 已登記專案費用']])
 +'</section>'
 +'<section class="v13-block"><h2>利潤與效益</h2>'
 +cards([['商品成本',moneyV(s.goods),'有效訂單成本'],['合作及專案費',moneyV(marketing),'已登記費用'],['貢獻損益',moneyV(contribution),'未列固定成本與稅費'],['每筆有效訂單專案費',s.o.length?moneyV(marketing/s.o.length):'—','專案費 ÷ 有效訂單']])
 +'</section>'
 +'<section class="v13-block"><h2>KOC 歸因與績效</h2><p class="muted">依可結算營收排序；網站預訂不等於成交。績效評分為初步參考，包含貢獻毛利、預訂轉換與合作標記；頁面訪客少於 20 且有效訂單少於 3 筆時標記「樣本不足」，不直接淘汰。</p>'
 +table(byCreator,['KOC','頁面訪客','結帳訪客','預訂','有效訂單','可結算營收','貢獻利潤','績效分級'],r=>'<tr><td>'+esc(r.code)+'</td><td>'+r.visits+'</td><td>'+r.checkout+'</td><td>'+r.reservations+'</td><td>'+r.confirmed+'</td><td>'+moneyV(r.revenue)+'</td><td>'+moneyV(r.gross)+'</td><td>'+(r.score===null?'樣本不足':r.score+' / '+(r.score>=75?'A':r.score>=50?'B':'C'))+'</td></tr>')
 +'</section><section class="v13-block"><h2>資料判讀提醒</h2><p class="muted">目前網站訂單沒有付款金流回傳，仍需在訂單出貨頁人工標記付款及送達。業主成效應以已確認的訂單、退貨和完整成本為準。前端事件追蹤不防刻意造假，不能當作結算唯一依據。</p></section>';
}
window.v13Refresh=async function(){
 const request=++growthSeq, brand=db.activeBrand;
 const out=document.getElementById('v13-growth-data');
 if(!out)return;
 try {
  const [ev,ord]=await Promise.all([
   client.from('koc_v13_events').select('ref,event_type,visitor_id').eq('brand_id',brand).limit(1000),
   client.from('koc_v13_orders').select('id,ref,amount').eq('brand_id',brand).limit(1000)
  ]);
  if(ev.error)throw ev.error;if(ord.error)throw ord.error;
  if(request!==growthSeq||page!=='growth'||db.activeBrand!==brand)return;
  out.innerHTML=renderGrowthData(ev.data||[],ord.data||[])
   +((ev.data?.length===1000||ord.data?.length===1000)?'<section><p>資料已達每次讀取上限 1,000 筆；目前統計可能不完整，需要增加分頁彙總。</p></section>':'');
 }catch(err){if(request===growthSeq&&out)out.innerHTML='<section>資料讀取失敗：'+esc(err.message)+'</section>'}
};
render=function(){
 if(page==='growth'||page==='recruit'){
  document.getElementById('title').textContent=names[page];nav();brandHeader();
  document.getElementById('view').innerHTML=page==='growth'?growthShell():recruitment();
  if(page==='growth'&&typeof sessionReady!=='undefined'&&sessionReady)v13Refresh();
 }else previousRender();
};
const d=document.createElement('dialog');d.id='v13-dialog';d.innerHTML='<form id="v13-form"></form>';document.body.appendChild(d);
const css=document.createElement('style');css.textContent='.v13-intro{background:#e8f3eb;padding:22px;border-radius:14px;display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;gap:12px}.v13-intro small{font-size:11px;letter-spacing:1px;color:#56846d}.v13-intro h2{font-size:21px;margin:5px 0}.v13-intro p{font-size:13px;color:#648274;margin:0}.v13-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:15px 0}.v13-cards article{border:1px solid #e1eae3;background:#f7faf8;border-radius:12px;padding:15px;min-width:0}.v13-cards article div{font-size:12px;color:#557768}.v13-cards article strong{display:block;font-size:21px;margin:7px 0}.v13-cards article small{font-size:11px;color:#80968b}.v13-block{padding:20px!important}.v13-funnel{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:14px 0}.v13-step{padding:15px;background:#e8f2eb;border-radius:10px;display:flex;justify-content:space-between;align-items:center;gap:5px}.v13-step span{font-size:12px}.v13-step strong{font-size:23px}.v13-block h2{font-size:18px;margin:3px 0}.v13-block .scroll{max-height:400px}@media(max-width:1100px){.v13-cards,.v13-funnel{grid-template-columns:repeat(2,1fr)}}@media(max-width:700px){.v13-intro{display:block}.v13-intro button{margin-top:12px}.v13-cards,.v13-funnel{grid-template-columns:1fr 1fr}.v13-step{display:block}.v13-step strong{display:block}}';document.head.appendChild(css);
render();
})();