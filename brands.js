(function(){
const originalMigrate=migrate, originalRender=render;
const fields=Object.keys(schemas), legacy='xiexing';
function empty(){let x={sop:{},notes:{},importedInbox:[]};for(const k of fields)x[k]=[];return x}
function bind(d,id){d.activeBrand=id;let s=d.brandStores[id]||(d.brandStores[id]=empty());for(const k of fields){s[k]??=[];d[k]=s[k]}s.sop??={};s.notes??={};s.importedInbox??=[];d.sop=s.sop;d.notes=s.notes;d.importedInbox=s.importedInbox}
migrate=function(d){originalMigrate(d);if(!Array.isArray(d.brands)||!d.brands.length||!d.brandStores){let s=empty();for(const k of fields)s[k]=d[k]||[];s.sop=d.sop||{};s.notes=d.notes||{};s.importedInbox=d.importedInbox||[];d.brands=[{id:legacy,name:'協興蛋業'}];d.brandStores={};d.brandStores[legacy]=s;d.activeBrand=legacy}if(!d.brands.some(b=>b.id===d.activeBrand))d.activeBrand=d.brands[0].id;bind(d,d.activeBrand);return d};
window.isLegacySalesBrand=function(){return db.activeBrand===legacy};
window.addBrand=function(){if(typeof sessionReady!=='undefined'&&!sessionReady)return alert('請先登入');let name=prompt('新增業主／品牌名稱');if(name===null)return;name=name.trim();if(name.length<2||name.length>60)return alert('請輸入2至60字的品牌名稱');if(db.brands.some(b=>b.name===name))return alert('品牌已存在');let id='brand-'+crypto.randomUUID();db.brands.push({id,name});db.brandStores[id]=empty();bind(db,id);save();render()};
window.changeBrand=function(id){if(typeof sessionReady!=='undefined'&&(!sessionReady||busy||dirty||blocked))return alert('請等待雲端同步完成');if(!db.brands.some(b=>b.id===id)||db.activeBrand===id)return;bind(db,id);save();render()};
function kpi(name,value,caption,featured){return '<article class="new-kpi'+(featured?' highlighted':'')+'"><span>'+name+'</span><strong>'+value+'</strong><small>'+caption+'</small></article>'}
function home(){let s=stats(),ship=db.orders.filter(r=>r['付款']==='已付款'&&['待處理','待出貨'].includes(r['出貨'])).length,open=db.posts.filter(r=>['待寄樣','待審核','待發布'].includes(r['狀態'])),unpaid=db.costs.filter(r=>r['付款狀態']==='未付').length;let brand=db.brands.find(b=>b.id===db.activeBrand)?.name||'';
let task=(name,count,target)=>'<div class="new-task"><span>'+name+'</span><b>'+count+'</b><button onclick="go(\''+target+'\')">查看 →</button></div>';
let quick=(name,target)=>'<button class="new-quick" onclick="go(\''+target+'\')">'+name+' <b>↗</b></button>';
return '<div class="new-hero"><div><small>WORKSPACE / '+esc(brand)+'</small><h2>今天要處理的工作</h2><p>先處理重要待辦，再追蹤每個品牌的曝光與銷售。</p></div><button class="primary" onclick="go(\'sop\')">每日工作清單 →</button></div>'
+'<div class="new-kpis">'+kpi('已收款',money(sum(s.paid,'商品實收')),'已付款且未取消',true)+kpi('待出貨',ship+' 筆','已付款待處理')+kpi('KOC 人才',db.people.length+' 位','此品牌名單')+kpi('累計瀏覽',sum(s.m,'瀏覽數').toLocaleString(),'各篇最新累計')+'</div>'
+'<div class="new-grid"><section class="new-panel"><div class="new-heading"><h2>需要跟進</h2><button onclick="go(\'sop\')">全部待辦 →</button></div>'
+task('待出貨訂單',ship,'orders')+['待寄樣','待審核','待發布'].map(x=>task(x+'合作',open.filter(p=>p['狀態']===x).length,'posts')).join('')+task('待付費用',unpaid,'costs')+'</section>'
+'<section class="new-panel"><div class="new-heading"><h2>快速操作</h2></div><div class="new-quick-grid">'+quick('新增 KOC','people')+quick('安排合作','posts')+quick('新增商品','products')+quick('訂單管理','orders')+'</div><p class="new-help">先建立 KOC 與商品，再追蹤合作與成效。</p></section></div>'
+'<div class="new-grid"><section class="new-panel"><div class="new-heading"><h2>社群成效</h2><button onclick="go(\'report\')">查看報告 →</button></div>'+['Threads','Instagram'].map(p=>{let m=s.m.filter(r=>r['平台']===p);return '<div class="new-line"><b>'+p+'</b><span>'+sum(m,'瀏覽數').toLocaleString()+' 次瀏覽</span><span>'+sum(m,'導購點擊').toLocaleString()+' 點擊</span></div>'}).join('')+'<p class="new-help">瀏覽數採貼文最新累計值，不代表不重複觸及。</p></section>'
+'<section class="new-panel"><div class="new-heading"><h2>銷售與成本</h2><button onclick="go(\'report\')">詳細報表 →</button></div>'+[['有效訂單',s.o.length+' 筆'],['可結算銷售',money(s.rev)],['商品成本',money(s.goods)],['專案費用',money(s.cost)],['專案損益',money(s.profit)]].map((r,i)=>'<div class="new-line'+(i===4?' last':'')+'"><span>'+r[0]+'</span><b>'+r[1]+'</b></div>').join('')+'<p class="new-help">有效訂單為已付款且已送達。</p></section></div>'
}

function reportMetric(label,value,detail,accent){return '<div class="report-metric'+(accent?' report-accent':'')+'"><span>'+label+'</span><strong>'+value+'</strong><small>'+detail+'</small></div>'}
function reportGroup(label,title,subtitle,cards){
return '<section class="report-group"><div class="report-group-header"><div><span class="report-eyebrow">'+label+'</span><h2>'+title+'</h2><p>'+subtitle+'</p></div></div><div class="report-metric-grid">'+cards.join('')+'</div></section>'
}
dashboard=function(s){
 const pendingQty=sum(s.paid.filter(r=>['待處理','待出貨'].includes(r['出貨'])),'數量');
 const estimatedMargin=sum(s.paid,'商品實收')-sum(s.paid,'商品成本');
 const kocCount=new Set(s.p.map(r=>r['KOC編號'])).size;
 return '<div class="report-summary">'
 +reportGroup('01 / SALES','訂單與銷售','查看訂單進度、已收款及可結算的銷售成果',[
  reportMetric('累計訂單',s.all.length+' 筆','包含所有訂單狀態'),
  reportMetric('已收款金額',money(sum(s.paid,'商品實收')),'已付款且未取消'),
  reportMetric('有效訂單',s.o.length+' 筆','已付款且已送達'),
  reportMetric('可結算銷售額',money(s.rev),'符合結算條件',true),
  reportMetric('平均客單',money(s.o.length?s.rev/s.o.length:0),'可結算銷售額 ÷ 有效訂單'),
  reportMetric('待出貨商品',pendingQty+' 件','已付款待出貨')
 ])
 +reportGroup('02 / CONTENT','KOC 與社群曝光','追蹤已發布內容的數量、瀏覽與互動',[
  reportMetric('已發布 KOC',kocCount+' 位','依已發布合作去重'),
  reportMetric('已發布篇數',s.p.length+' 篇','合作內容'),
  reportMetric('累計瀏覽',sum(s.m,'瀏覽數').toLocaleString(),'各篇最新或期間增量',true),
  reportMetric('累計互動',sum(s.m,'互動數').toLocaleString(),'各篇最新或期間增量'),
  reportMetric('導購點擊',sum(s.m,'導購點擊').toLocaleString(),'各篇最新或期間增量')
 ])
 +reportGroup('03 / FINANCE','成本、效率與損益','將商品成本與行銷費用分開查看',[
  reportMetric('商品成本',money(s.goods),'有效訂單成本'),
  reportMetric('專案費用',money(s.cost),'已登記行銷與合作費用'),
  reportMetric('每單專案成本',s.o.length?money(s.cost/s.o.length):'—','專案費用 ÷ 有效訂單'),
  reportMetric('預估商品毛利',money(estimatedMargin),'已收款減對應商品成本'),
  reportMetric('專案損益',money(s.profit),'可結算銷售－成本－費用',true)
 ])
 +'</div>';
};
const reportStyles=document.createElement('style');
reportStyles.textContent='.report-summary{display:grid;gap:14px;margin-bottom:18px}.report-group{padding:22px!important;margin-bottom:0!important;border:1px solid #dfeae3!important;border-radius:14px;background:white}.report-group-header{margin-bottom:15px}.report-eyebrow{color:#568b74;font-size:11px;font-weight:800;letter-spacing:1.3px}.report-group-header h2{margin:3px 0 0;font-size:18px}.report-group-header p{color:#779083;font-size:12px;margin:4px 0 0}.report-metric-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.report-metric{background:#f7faf8;border:1px solid #e8eee9;border-radius:10px;padding:16px;min-width:0}.report-metric span{display:block;font-size:13px;color:#56776a}.report-metric strong{display:block;font-size:23px;letter-spacing:-.3px;margin:7px 0;color:#1d3d31}.report-metric small{display:block;color:#8ca098;font-size:11px}.report-metric.report-accent{background:#e7f4ec;border-color:#cae7d5}.report-metric.report-accent strong{color:#176044}@media(max-width:1100px){.report-metric-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:570px){.report-metric-grid{grid-template-columns:1fr}.report-group{padding:17px!important}}@media print{.report-group{break-inside:avoid}}';
document.head.appendChild(reportStyles);
render=function(){originalRender();let b=db.brands.find(x=>x.id===db.activeBrand)||db.brands[0],sm=document.querySelector('header small.muted');if(sm)sm.textContent='品牌管理 / '+b.name;let p=document.getElementById('brand-picker');if(p){p.innerHTML=db.brands.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');p.value=db.activeBrand}let sb=document.getElementById('selected-brand');if(sb)sb.textContent=b.name;if(page==='home')document.getElementById('view').innerHTML=home()};
const side=document.querySelector('aside'),box=document.createElement('div');box.className='new-sidebar-brand';box.innerHTML='<small>目前管理品牌</small><strong id="selected-brand"></strong>';side.insertBefore(box,side.querySelector('nav'));
const panel=document.createElement('section');panel.className='new-brand-panel';panel.innerHTML='<div class="new-brand-label">目前管理品牌</div><div class="new-brand-actions"><select id="brand-picker" onchange="changeBrand(this.value)"></select><button onclick="addBrand()">＋ 新增品牌</button></div><small>各品牌的 KOC 與訂單分開管理；發布商品後可使用品牌專屬購買連結。</small>';
document.querySelector('main header').insertAdjacentElement('afterend',panel);
const css=document.createElement('style');
css.textContent='body{background:#f5f7f5;line-height:1.55}aside{width:242px;background:#163e34;padding:26px 16px}aside h2{font-size:23px}nav{margin-top:16px}nav button{padding:13px 16px;border-radius:9px}main{margin-left:242px;padding:29px 35px;max-width:1750px}header{margin-bottom:18px}header h1{font-size:25px;margin:4px 0}.new-sidebar-brand{background:#255748;padding:12px 14px;border-radius:10px;margin:22px 0 4px}.new-sidebar-brand small{display:block;color:#badaca}.new-sidebar-brand strong{display:block;font-size:16px;margin-top:4px}.new-brand-panel{padding:15px 18px!important;margin-bottom:16px!important}.new-brand-label{font-size:12px;color:#4d7565;font-weight:700}.new-brand-actions{display:flex;gap:8px;margin:7px 0}.new-brand-actions select{max-width:390px;font-weight:650}.new-brand-actions button{white-space:nowrap}.new-brand-panel small{font-size:11px;color:#82978d}.new-hero{background:#e7f2ea;border-radius:16px;padding:25px;display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;gap:15px}.new-hero small{color:#41846d;font-size:11px;letter-spacing:1px}.new-hero h2{font-size:23px;margin:7px 0}.new-hero p{margin:0;color:#648072;font-size:13px}.new-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:18px}.new-kpi{background:white;border:1px solid #dfe8e1;border-radius:13px;padding:18px;min-width:0}.new-kpi span{display:block;color:#547267;font-size:13px}.new-kpi strong{display:block;font-size:26px;margin:8px 0}.new-kpi small{color:#82988d;font-size:11px}.new-kpi.highlighted{background:#1e5e49;border-color:#1e5e49;color:white}.new-kpi.highlighted span,.new-kpi.highlighted small{color:#cce5d9}.new-grid{display:grid;grid-template-columns:1fr 1fr;gap:17px}.new-panel{min-width:0;padding:22px!important;border-radius:14px}.new-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}.new-heading h2{font-size:17px;margin:0}.new-heading button{font-size:12px;padding:6px 9px}.new-task{display:grid;grid-template-columns:1fr 45px 60px;gap:8px;align-items:center;padding:9px 0;border-bottom:1px solid #e8efea;font-size:13px}.new-task b{text-align:center;font-size:16px}.new-task button{font-size:12px;padding:5px}.new-quick-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;padding-top:10px}.new-quick{background:#f2f8f4;text-align:left;padding:17px;border:1px solid #deebe1;font-weight:650;font-size:13px}.new-quick b{float:right}.new-help{font-size:11px;color:#82958b;margin:15px 0 0}.new-line{display:flex;gap:9px;justify-content:space-between;border-bottom:1px solid #e8efea;padding:10px 0;font-size:13px}.new-line span{color:#5c796d}.new-line.last{font-weight:800;font-size:15px;border:0}table{font-size:13px}th{position:sticky;top:0;z-index:1}.scroll{max-height:68vh}@media(max-width:1100px){.new-kpis{grid-template-columns:repeat(2,1fr)}.new-grid{grid-template-columns:1fr}}@media(max-width:700px){aside{position:static;width:100%;height:auto;padding:16px}main{margin:0;padding:14px}.new-hero{display:block;padding:17px}.new-hero button{margin-top:12px}.new-kpi{padding:14px}.new-kpi strong{font-size:21px}.new-brand-actions{flex-wrap:wrap}.new-brand-actions select{max-width:none}.new-quick-grid{grid-template-columns:1fr 1fr}}';
document.head.appendChild(css);migrate(db);render();
})();