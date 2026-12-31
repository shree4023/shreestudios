function renderDailyCollection(c){
  const rows=(state.dailyCollections||[]).slice().sort((a,b)=>String(b.collection_date).localeCompare(String(a.collection_date)));
  const total=rows.reduce((s,r)=>s+Number(r.amount ?? 0),0);
  if(window.dailyCollectionFilterMonth===undefined) window.dailyCollectionFilterMonth=today().slice(0,7);
  const selectedMonth=window.dailyCollectionFilterMonth==='*'?'':window.dailyCollectionFilterMonth;
  const visible=selectedMonth?rows.filter(r=>String(r.collection_date).startsWith(selectedMonth)):rows;
  const selectedTotal=selectedMonth?visible.reduce((s,r)=>s+Number(r.amount ?? 0),0):0;
  const todayKey=today();
  const todayTotal=rows.filter(r=>String(r.collection_date)===todayKey).reduce((s,r)=>s+Number(r.amount ?? 0),0);
  const fmtDate=d=>d?new Date(`${d}T00:00:00`).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}):'—';
  c.innerHTML=`${head('FINANCE','Daily Collection','<button class="btn gold daily-collection-add" onclick="openDailyCollectionForm()">＋ Add Collection</button>')}
  <div class="daily-collection-shell">
    <div class="daily-collection-hero">
      <div class="daily-collection-hero-copy"><span class="eyebrow">DAILY INCOME TRACKER</span><h2>Collection Overview</h2><p>Record one consolidated income entry for each day and keep your studio collection history organised.</p></div>
      <div class="daily-collection-hero-icon">₹</div>
    </div>
    <div class="daily-collection-stats">
      <div class="daily-stat"><span>Today’s Collection</span><strong>${money(todayTotal)}</strong><small>${fmtDate(todayKey)}</small></div>
      <div class="daily-stat active"><span>Selected Month</span><strong>${selectedMonth?money(selectedTotal):'—'}</strong><small>${selectedMonth?new Date(`${selectedMonth}-01T00:00:00`).toLocaleDateString('en-IN',{month:'long',year:'numeric'}):'Choose a month below'}</small></div>
      <div class="daily-stat"><span>Total Collection</span><strong>${money(total)}</strong><small>All saved daily entries</small></div>
      <div class="daily-stat"><span>Collection Days</span><strong>${rows.length}</strong><small>Recorded days</small></div>
    </div>
    <div class="card daily-collection-list-card">
      <div class="daily-collection-toolbar">
        <div><span class="eyebrow">COLLECTION REGISTER</span><h3>Date-wise Collection List</h3><p>${selectedMonth?`Showing ${new Date(`${selectedMonth}-01T00:00:00`).toLocaleDateString('en-IN',{month:'long',year:'numeric'})}`:'Showing all collection entries'}</p></div>
        <div class="daily-filter daily-month-filter">
          <label>Month Navigation</label>
          <div class="daily-month-controls">
            <button type="button" class="btn daily-month-btn daily-month-prev" onclick="navigateDailyCollectionMonth(-1)" title="Previous month">‹ Prev</button>
            <button type="button" class="btn daily-month-btn daily-month-current" onclick="navigateDailyCollectionMonth(0)" title="Current month">Current</button>
            <button type="button" class="btn daily-month-btn daily-month-next" onclick="navigateDailyCollectionMonth(1)" title="Next month">Next ›</button>
            <input id="dailyCollectionFilter" type="month" value="${esc(selectedMonth)}" aria-label="Choose any month">
            <button type="button" class="btn daily-month-btn daily-month-all" title="Show all months" onclick="clearDailyCollectionFilter()">All</button>
          </div>
        </div>
      </div>
      <div class="daily-collection-table-wrap"><table class="table daily-collection-table"><thead><tr><th>Date</th><th>Income Amount</th><th>Notes</th><th>Updated</th><th class="text-right">Actions</th></tr></thead><tbody>
      ${visible.map(r=>`<tr><td><div class="dc-date"><span class="dc-calendar">▣</span><div><b>${fmtDate(r.collection_date)}</b><small>${String(r.collection_date)===todayKey?'Today':'Daily Entry'}</small></div></div></td><td><strong class="dc-amount">${money(r.amount ?? 0)}</strong></td><td><span class="dc-note">${esc(r.notes||'No note added')}</span></td><td>${r.updated_at?new Date(r.updated_at).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}):'—'}</td><td class="text-right">
      <div class="compact-actions"><button class="editbtn" onclick="editDailyCollection('${r.id}')">&#9998;</button>
      <button class="delbtn" onclick="deleteDailyCollection('${r.id}')">&#10006</button></div></td></tr>`).join('')||`<tr><td colspan="5"><div class="daily-empty"><div>₹</div><h4>No collection recorded</h4><p>${selectedMonth?'No collection entries exist for the selected month.':'Start by adding today’s collection.'}</p><button class="btn gold" onclick="openDailyCollectionForm()">＋ Add Collection</button></div></td></tr>`}
      </tbody></table></div>
    </div>
  </div>`;
  const filter=$('#dailyCollectionFilter');
  if(filter){filter.onchange=()=>{window.dailyCollectionFilterMonth=filter.value;renderDailyCollection(c)}}
}
window.renderDailyCollection=renderDailyCollection;

function openDailyCollectionForm(existing=null,presetDate=''){
  const x=existing||{};
  const date=x.collection_date||presetDate||today();
  showModal(`<div class="daily-collection-form-shell">
    <div class="daily-form-hero"><div><span class="eyebrow">DAILY COLLECTION</span><h2>${existing?'Edit Collection':'New Collection'}</h2><p>${existing?'Update the saved income entry for this date.':'Add the total income collected for one studio day.'}</p></div><div class="daily-form-badge">₹</div></div>
    <form id="dailyCollectionForm">
      <div class="daily-form-grid">
        <div class="field"><label>Collection Date</label><input name="collection_date" type="date" value="${esc(date)}" required></div>
        <div class="field"><label>Collection Amount (₹)</label><div class="money-input"><span>₹</span><input name="amount" type="number" min="0" step="1" inputmode="decimal" value="${esc((x.amount ?? ''))}" placeholder="0" required></div></div>
        <div class="field full-span"><label>Notes <small>Optional</small></label><textarea name="notes" rows="4" maxlength="500" placeholder="Add a short note about today’s income...">${esc(x.notes||'')}</textarea><div class="field-counter"><span id="dcNoteCount">${String(x.notes||'').length}</span>/500</div></div>
      </div>
      <div class="daily-form-summary"><span>Collection to save</span><strong id="dcLiveAmount">${money(x.amount ?? 0)}</strong></div>
      <div class="quick-create-actions"><button type="button" class="btn" onclick="closeModal()">Cancel</button><button class="btn gold" id="dailyCollectionSubmit">${existing?'Update Collection':'Save Collection'}</button></div>
    </form>
  </div>`);
  const form=$('#dailyCollectionForm'), amount=form.elements.amount, note=form.elements.notes;
  enableDatePicker(form.elements.collection_date);
  amount.oninput=()=>$('#dcLiveAmount').textContent=money(amount.value);
  note.oninput=()=>$('#dcNoteCount').textContent=String(note.value||'').length;
  form.onsubmit=async e=>{
    e.preventDefault(); if(form.dataset.busy==='1')return; form.dataset.busy='1';
    const btn=$('#dailyCollectionSubmit');btn.disabled=true;btn.classList.add('is-loading');btn.textContent=existing?'Updating…':'Saving…';
    try{
      const fd=new FormData(form), collectionDate=String(fd.get('collection_date')||''), income=Math.round(Number(fd.get('amount')||0)), notes=String(fd.get('notes')||'').trim();
      if(!collectionDate)throw new Error('Collection date is required.');
      if(!Number.isFinite(income)||income<0)throw new Error('Enter a valid income amount.');
      const duplicate=(state.dailyCollections||[]).find(r=>String(r.collection_date)===collectionDate&&r.id!==existing?.id);
      if(duplicate)throw new Error('A collection entry already exists for this date. Please edit the existing entry.');
      const payload={collection_date:collectionDate,amount:income,notes:notes||null,updated_at:new Date().toISOString()};
      const r=existing?await sb.from('daily_collections').update(payload).eq('id',existing.id).select().single():await sb.from('daily_collections').insert(payload).select().single();
      if(r.error)throw r.error;
      if(existing)state.dailyCollections=state.dailyCollections.map(v=>v.id===existing.id?r.data:v);
      else state.dailyCollections=[r.data,...state.dailyCollections];
      await window.logActivity?.(existing?'Updated Daily Collection':'Created Daily Collection','Daily Collection',existing?.id||r.data?.id,`${collectionDate} · ₹${income}`);closeModal();toast(existing?'Daily collection updated successfully':'Daily collection saved successfully');renderPage();
    }catch(err){toast(err.message||'Could not save daily collection.',true)}
    finally{form.dataset.busy='0';btn.disabled=false;btn.classList.remove('is-loading');btn.textContent=existing?'Update Collection':'Save Collection'}
  };
}
function editDailyCollection(id){const row=(state.dailyCollections||[]).find(x=>x.id===id);if(row)openDailyCollectionForm(row)}
async function deleteDailyCollection(id){
  const row=(state.dailyCollections||[]).find(x=>x.id===id);if(!row)return;
  if(!await confirmDelete(`Delete collection for ${String(row.collection_date)}? This action cannot be undone.`))return;
  try{
    const r=await sb.from('daily_collections').delete().eq('id',id);if(r.error)throw r.error;
    state.dailyCollections=state.dailyCollections.filter(x=>x.id!==id);
    await window.logActivity?.('Deleted Daily Collection','Daily Collection',id,String(row.collection_date));
    toast('Daily collection deleted');renderPage();
  }catch(err){toast(err.message||'Could not delete collection.',true)}
}
function navigateDailyCollectionMonth(offset){
  const base=window.dailyCollectionFilterMonth||today().slice(0,7);
  const [year,month]=base.split('-').map(Number);
  const date=new Date(year,month-1+(Number(offset)||0),1);
  window.dailyCollectionFilterMonth=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;
  renderPage();
}
function clearDailyCollectionFilter(){window.dailyCollectionFilterMonth='*';renderPage()}

