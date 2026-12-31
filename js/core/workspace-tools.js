/* SHREE STUDIO workspace tools: global search, notifications, activity log and Client 360. */
(function(){
  const sb=window.shreeSB, state=window.shreeState;
  if(!sb||!state)return;
  const $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const money=v=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(Math.round(Number(v||0)));
  const fmt=v=>v?new Date(v).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}):'—';
  window.logActivity=async function(action,entity,entityId,details=''){
    try{const {data:{user}}=await sb.auth.getUser();await sb.from('activity_logs').insert({action,entity,entity_id:entityId||null,details,user_email:user?.email||null});}catch(e){console.warn('Activity log:',e.message)}
  };
  function allSearchRows(q){
    const needle=q.trim().toLowerCase(), rows=[];
    if(!needle)return rows;
    (state.parties||[]).forEach(x=>rows.push({type:'Client',label:x.party_name,meta:x.contact_number||x.address||'',page:'parties',id:x.id,score:`${x.party_name} ${x.contact_number||''}`.toLowerCase()}));
    (state.invoices||[]).forEach(x=>rows.push({type:'Invoice',label:x.invoice_no,meta:money(x.grand_total),page:'invoices',id:x.id,score:`${x.invoice_no} ${x.event_name||''}`.toLowerCase()}));
    (state.dailyBills||[]).forEach(x=>rows.push({type:'Bill',label:x.bill_no,meta:money(x.net_amount),page:'studio_billing',id:x.id,score:`${x.bill_no} ${x.client_name||''}`.toLowerCase()}));
    (state.receipts||[]).forEach(x=>rows.push({type:'Receipt',label:x.receipt_no,meta:money(x.received_amount),page:'receipts',id:x.id,score:`${x.receipt_no} ${x.notes||''}`.toLowerCase()}));
    (state.events||[]).forEach(x=>rows.push({type:'Event',label:x.event_name,meta:x.description||'',page:'events',id:x.id,score:`${x.event_name} ${x.description||''}`.toLowerCase()}));
    (state.enquiries||[]).forEach(x=>rows.push({type:'Enquiry',label:x.client_name||x.event_name,meta:x.event_name||x.location||'',page:'enquiries',id:x.id,score:`${x.client_name||''} ${x.event_name||''} ${x.location||''}`.toLowerCase()}));
    (window.shreeShootCache||[]).forEach(x=>rows.push({type:'Shoot',label:x.client_name||x.shoot_title,meta:x.shoot_category||x.location||'',page:'shoot_management',id:x.id,score:`${x.client_name||''} ${x.shoot_title||''} ${x.shoot_category||''}`.toLowerCase()}));
    return rows.filter(x=>x.score.includes(needle)).slice(0,30);
  }
  window.openGlobalSearch=function(){
    showModal(`<div class="workspace-tool-head"><div><span class="eyebrow">GLOBAL SEARCH</span><h2>Search Workspace</h2><p>Clients, invoices, bills, receipts, events, shoots and enquiries.</p></div></div><div class="global-search-wrap"><input id="globalSearchInput" autocomplete="off" placeholder="Search client, invoice, event…"><div id="globalSearchResults" class="global-search-results"><div class="search-empty">Start typing to search.</div></div></div>`);
    const input=$('#globalSearchInput'), out=$('#globalSearchResults');
    const render=()=>{const rows=allSearchRows(input.value);out.innerHTML=rows.length?rows.map(r=>`<button class="global-search-row" data-search-page="${r.page}" data-search-id="${esc(r.id)}"><span class="search-type">${esc(r.type)}</span><span><b>${esc(r.label||'—')}</b><small>${esc(r.meta||'')}</small></span><i>→</i></button>`).join(''):`<div class="search-empty">${input.value?'No matching records found.':'Start typing to search.'}</div>`};
    input.oninput=render;out.onclick=e=>{const b=e.target.closest('[data-search-page]');if(!b)return;closeModal();state.page=b.dataset.searchPage;renderPage();setTimeout(()=>{const fn={invoices:'viewInvoice',studio_billing:'viewStudioBill',receipts:'previewReceipt',parties:'openClient360',events:'editEvent',shoot_management:'viewShoot'}[b.dataset.searchPage];if(fn&&typeof window[fn]==='function')window[fn](b.dataset.searchId)},250)};
    input.focus();
  };
  function notificationItems(){
    const now=new Date(),end=new Date(now);end.setDate(end.getDate()+7), today=now.toISOString().slice(0,10),endKey=end.toISOString().slice(0,10),items=[];
    (state.enquiries||[]).filter(x=>!['Converted','Closed'].includes(x.status)).slice(0,5).forEach(x=>items.push({kind:'New Enquiry',title:x.client_name||'Website enquiry',meta:x.event_name||x.location||'',page:'enquiries'}));
    (state.invoices||[]).map(x=>{const total=Number(x.grand_total||0),paid=Number(x.advance_amount||0)+(state.receipts||[]).filter(r=>r.invoice_id===x.id).reduce((a,r)=>a+Number(r.received_amount||0),0);return {...x,balance:Math.max(0,total-paid)}}).filter(x=>x.balance>0).slice(0,5).forEach(x=>items.push({kind:'Payment Due',title:`Invoice ${x.invoice_no||''}`,meta:money(x.balance),page:'receipts'}));
    (window.shreeShootCache||[]).filter(x=>x.shoot_date>=today&&x.shoot_date<=endKey&&x.status!=='Completed'&&x.status!=='Cancelled').slice(0,5).forEach(x=>items.push({kind:'Shoot Soon',title:x.client_name||x.shoot_title||'Shoot',meta:fmt(x.shoot_date),page:'shoot_management'}));
    return items.slice(0,10);
  }
  window.toggleNotifications=function(){
    const old=$('#notificationPanel');if(old){old.remove();return}
    const items=notificationItems();const panel=document.createElement('div');panel.id='notificationPanel';panel.className='notification-panel';panel.innerHTML=`<div class="notification-head"><div><b>Notifications</b><small>Action center</small></div><span>${items.length}</span></div>${items.map(x=>`<button data-notify-page="${x.page}"><span class="notify-dot"></span><span><b>${esc(x.kind)}</b><small>${esc(x.title)} · ${esc(x.meta)}</small></span></button>`).join('')||'<div class="notification-empty">You are all caught up.</div>'}`;document.body.appendChild(panel);
    panel.onclick=e=>{const b=e.target.closest('[data-notify-page]');if(b){state.page=b.dataset.notifyPage;panel.remove();renderPage()}};
    setTimeout(()=>document.addEventListener('click',function close(ev){if(!panel.contains(ev.target)&&!ev.target.closest('#notificationBtn')){panel.remove();document.removeEventListener('click',close)}},{once:true}),0);
  };
  window.openActivityLog=async function(){
    showModal('<div class="workspace-tool-head"><div><span class="eyebrow">AUDIT TRAIL</span><h2>Activity Log</h2><p>Recent admin actions.</p></div></div><div id="activityLogBody" class="activity-log-body">Loading…</div>');
    const r=await sb.from('activity_logs').select('*').order('created_at',{ascending:false}).limit(100);const body=$('#activityLogBody');if(r.error){body.innerHTML=`<div class="search-empty">${esc(r.error.message)}</div>`;return}body.innerHTML=(r.data||[]).map(x=>`<div class="activity-row"><span class="activity-icon">✓</span><div><b>${esc(x.action||'Activity')}</b><small>${esc(x.entity||'')} ${x.details?'· '+esc(x.details):''}</small></div><time>${fmt(x.created_at)}</time></div>`).join('')||'<div class="search-empty">No activity recorded yet.</div>';
  };
  window.openClient360=async function(id){
    const p=(state.parties||[]).find(x=>x.id===id);if(!p)return;
    await ensureStateData(['invoices','receipts','dailyBills','events','enquiries']);
    const invoices=(state.invoices||[]).filter(x=>x.party_id===id), bills=(state.dailyBills||[]).filter(x=>x.party_id===id), receipts=(state.receipts||[]).filter(x=>x.party_id===id), events=(state.events||[]).filter(e=>invoices.some(i=>i.event_id===e.id));
    const sales=[...invoices.map(x=>({date:x.invoice_date,kind:'Invoice',ref:x.invoice_no,amount:Number(x.grand_total||0)})),...bills.map(x=>({date:x.bill_date,kind:'Studio Bill',ref:x.bill_no,amount:Number(x.net_amount||0)}))].sort((a,b)=>String(b.date).localeCompare(String(a.date)));
    const timeline=[...invoices.map(x=>({date:x.invoice_date,label:`Invoice ${x.invoice_no||''}`,amount:Number(x.grand_total||0),type:'invoice'})),...receipts.map(x=>({date:x.receipt_date,label:`Receipt ${x.receipt_no||''}`,amount:Number(x.received_amount||0),type:'receipt'}))].sort((a,b)=>String(a.date).localeCompare(String(b.date)));
    const total=sales.reduce((a,x)=>a+x.amount,0),received=receipts.reduce((a,x)=>a+Number(x.received_amount||0),0)+invoices.reduce((a,x)=>a+Number(x.advance_amount||0),0),balance=Math.max(0,total-received);
    showModal(`<div class="client360"><div class="client360-head"><div><span class="eyebrow">CLIENT 360°</span><h2>${esc(p.party_name)}</h2><p>${esc(p.contact_number||'')} ${p.address?'· '+esc(p.address):''}</p></div><button class="btn gold" onclick="${p.contact_number?`window.open('https://wa.me/91${String(p.contact_number).replace(/\\D/g,'') }','_blank')`:''}">WhatsApp</button></div><div class="client360-kpis"><div><small>Total Business</small><b>${money(total)}</b></div><div><small>Received</small><b>${money(received)}</b></div><div><small>Outstanding</small><b>${money(balance)}</b></div><div><small>Events</small><b>${events.length}</b></div></div><div class="client360-grid"><section><h3>Payment Timeline</h3>${timeline.map(x=>`<div class="timeline-row"><span class="timeline-dot ${x.type}"></span><div><b>${esc(x.label)}</b><small>${fmt(x.date)}</small></div><strong>${money(x.amount)}</strong></div>`).join('')||'<div class="search-empty">No payment activity.</div>'}</section><section><h3>Business History</h3>${sales.map(x=>`<div class="history-row"><span>${esc(x.kind)}</span><b>${esc(x.ref||'—')}</b><strong>${money(x.amount)}</strong><small>${fmt(x.date)}</small></div>`).join('')||'<div class="search-empty">No billing history.</div>'}</section></div><div class="client360-footer"><span>Events: ${events.map(e=>esc(e.event_name)).join(', ')||'—'}</span><span>Enquiries: ${(state.enquiries||[]).filter(e=>e.client_name===p.party_name).length}</span></div></div>`);
  };
  document.addEventListener('click',e=>{if(e.target.closest('#globalSearchBtn'))window.openGlobalSearch();if(e.target.closest('#notificationBtn'))window.toggleNotifications();if(e.target.closest('#activityLogBtn'))window.openActivityLog()});
})();
