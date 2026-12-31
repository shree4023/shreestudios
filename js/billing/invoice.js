
function renderInvoices(c){
  const rows=(state.invoices||[]).slice().sort((a,b)=>String(b.invoice_date||b.created_at||'').localeCompare(String(a.invoice_date||a.created_at||'')));
  const partyMap=new Map((state.parties||[]).map(x=>[x.id,x.party_name]));
  c.innerHTML=`${head('BILLING','Invoices','<button class="masterbtn" onclick="openInvoiceForm()">+ New Invoice</button>')}
  <div class="card">
    <div class="toolbar" style="  align-items:center">
      <div class="hint">${rows.length} invoice${rows.length===1?'':'s'} found</div>
      <input id="invoiceListSearch" class="search-input" placeholder="Search invoice / client" style="max-width:280px">
    </div>
    <div class="table-wrap"><table class="table"><thead><tr><th>Invoice No</th><th>Date</th><th>Client</th><th>Grand Total</th><th>Received</th><th>Outstanding</th><th>Status</th><th>Actions</th></tr></thead><tbody id="invoiceTableBody">${rows.map(invoiceListRow).join('')||'<tr><td colspan="8" class="empty-state">No invoices found.</td></tr>'}</tbody></table></div>
  </div>`;
  const search=$('#invoiceListSearch');
  if(search) search.oninput=()=>{
    const q=search.value.trim().toLowerCase();
    const filtered=rows.filter(x=>String(x.invoice_no||'').toLowerCase().includes(q)||String(partyMap.get(x.party_id)||'').toLowerCase().includes(q));
    const body=$('#invoiceTableBody');
    if(body) body.innerHTML=filtered.map(invoiceListRow).join('')||'<tr><td colspan="8" class="empty-state">No matching invoices.</td></tr>';
  };
  function invoiceListRow(x){
    const party=partyMap.get(x.party_id)||'—';
    const received=(state.receipts||[]).filter(r=>r.invoice_id===x.id).reduce((n,r)=>n+Number(r.received_amount||0),0);
    const total=Number(x.grand_total||0), outstanding=Math.max(0,total-received);
    const status=outstanding<=0?'Paid':received>0?'Partially Paid':'Pending';
    const cls=status==='Paid'?'status-paid':status==='Partially Paid'?'status-partial':'status-pending';
    return `<tr><td><b>${esc(x.invoice_no||'—')}</b></td><td>${esc(formatInvoiceDate(x.invoice_date))}</td><td>${esc(party)}</td><td>${money(total)}</td><td>${money(received)}</td><td>${money(outstanding)}</td><td><span class="status-badge ${cls}">${status}</span></td><td class="table-actions"><button class="viewbtn" onclick="viewInvoice('${x.id}')">View</button><button class="editbtn" onclick="editInvoice('${x.id}')">Edit</button><button class="delbtn" onclick="deleteInvoice('${x.id}')">Delete</button></td></tr>`;
  }
}

window.renderInvoices=renderInvoices;
function captureInvoiceDraft(){const form=$('#invoiceForm');if(!form)return null;return {form:Object.fromEntries(new FormData(form).entries()),items:$$('.item-row').map(r=>({item_id:r.querySelector('.ii-item').value,item_name:r.querySelector('.ii-item-name').value,description:r.querySelector('.ii-desc').value,qty:r.querySelector('.ii-qty').value,rate:r.querySelector('.ii-rate').value})),events:$$('.invoice-event-row').map(r=>({event_date:r.querySelector('.ie-date').value,event_name:r.querySelector('.ie-name').value,reporting_time:r.querySelector('.ie-time').value,location:r.querySelector('.ie-location').value}))}}
function resumeInvoiceWithDraft(draft,focusField){
  invoiceDraft=draft;
  closeModal();
  requestAnimationFrame(()=>{
    openInvoiceForm(null,null,null,draft);
    setTimeout(()=>{
      const el=focusField?$('#invoiceForm [name="'+focusField+'"]'):null;
      if(el) el.focus();
    },40);
  });
}

function openPartyForm(existing=null,returnToInvoice=false,returnToDaily=false){
 const x=existing||{},draft=returnToInvoice?captureInvoiceDraft():(returnToDaily?captureDailyBillDraft():null);
 showModal(`<div class="quick-create-modal quick-master-modal"><div class="quick-create-head"><div><span class="eyebrow">CLIENT MASTER</span><h2>${existing?'Edit':'Add'} Client</h2><p>${returnToInvoice?'Your invoice draft will stay exactly as you entered it.':(returnToDaily?'Your Studio Daily Bill draft will stay exactly as entered.':'Create a client record for billing.')}</p></div><button type="button" class="modal-x" aria-label="Close" title="Close and return" onclick="${returnToInvoice?'resumeInvoiceDraft()':(returnToDaily?'resumeDailyBillDraft()':'closeModal()')}">×</button></div><form id="partyForm"><div class="form-grid"><div class="field"><label>Client ID</label><input value="${esc(x.party_code||'Next ID will be generated automatically')}" disabled></div><div class="field"><label>Client</label><input name="name" required value="${esc(x.party_name||'')}" autofocus placeholder="Client name"></div><div class="field"><label>Contact Number</label><input name="phone" value="${esc(x.contact_number||'')}" placeholder="WhatsApp / Phone"></div><div class="field full-span"><label>Address</label><textarea name="address" placeholder="Full address">${esc(x.address||'')}</textarea></div></div><div class="quick-create-actions">${returnToInvoice?'<button type="button" class="btn cancel-return" onclick="resumeInvoiceDraft()"> Cancel </button>':(returnToDaily?'<button type="button" class="btn cancel-return" onclick="resumeDailyBillDraft()">Cancel</button>':'<button type="button" class="btn" onclick="closeModal()">Cancel</button>')}<button class="btn gold quick-save-btn" id="partySubmit" type="submit"><span>${existing?'Update':'Save'} Client</span></button></div></form></div>`);
 $('#partyForm').onsubmit=async e=>{e.preventDefault();if(e.currentTarget.dataset.busy==='1')return;e.currentTarget.dataset.busy='1';const btn=$('#partySubmit');btn.disabled=true;btn.classList.add('is-loading');try{const f=new FormData(e.target);let row={party_name:String(f.get('name')||'').trim(),contact_number:String(f.get('phone')||'').trim(),address:String(f.get('address')||'').trim()};if(!row.party_name)throw new Error('Client name is required.');if(!existing){const {data:last,error:lastErr}=await sb.from('parties').select('party_code').like('party_code','CN%').order('party_code',{ascending:false}).limit(1);if(lastErr)throw lastErr;let n=0;const m=String(last?.[0]?.party_code||'').match(/CN(\d+)$/);if(m)n=Number(m[1]);row.party_code='CN'+String(n+1).padStart(3,'0')}const r=existing?await sb.from('parties').update(row).eq('id',existing.id).select().single():await sb.from('parties').insert(row).select().single();if(r.error)throw r.error;if(existing){state.parties=state.parties.map(p=>p.id===existing.id?{...p,...row}:p)}else{state.parties=[r.data,...state.parties]}toast(existing?'Client updated':'Client saved');if(returnToInvoice){const next=draft||{form:{},items:[]};next.form=next.form||{};next.form.party_id=existing?.id||r.data.id;resumeInvoiceWithDraft(next)}else if(returnToDaily){window.dailyBillDraft=draft||{form:{},items:[]};resumeDailyBillDraft(existing?.id||r.data.id)}else{closeModal();renderPage()}}catch(err){toast(err.message,true)}finally{e.currentTarget.dataset.busy='0';btn.disabled=false;btn.classList.remove('is-loading')}}
}
function editParty(id){openPartyForm(state.parties.find(x=>x.id===id))}
function resumeInvoiceDraft(){if(invoiceDraft){const d=invoiceDraft;invoiceDraft=null;closeModal();requestAnimationFrame(()=>openInvoiceForm(null,null,null,d))}else closeModal()}
function openBankForm(existing=null){const x=existing||{};showModal(`<div class="bank-form-shell"><h2>${existing?'Edit':'Add'} Bank</h2><form id="bankForm" autocomplete="on"><div class="form-grid three"><div class="field"><label>Account Holder Name</label><input name="holder" type="text" required autocomplete="name" value="${esc(x.account_holder_name||'')}" placeholder="Enter account holder name"></div><div class="field"><label>Bank Name</label><input name="name" type="text" required autocomplete="organization" value="${esc(x.bank_name||'')}" placeholder="Enter bank name"></div><div class="field"><label>A/c No</label><input name="ac" type="text" inputmode="numeric" autocomplete="off" value="${esc(x.account_no||'')}" placeholder="Account number"></div><div class="field"><label>IFSC Code</label><input name="ifsc" type="text" autocomplete="off" value="${esc(x.ifsc_code||'')}" placeholder="IFSC code"></div><div class="field"><label>Branch Name</label><input name="branch" type="text" value="${esc(x.branch_name||'')}" placeholder="Branch name"></div></div><div class="toolbar" style="margin-top:16px"><button type="submit" class="btn gold">${existing?'Update':'Save'} Bank</button><button type="button" class="btn" onclick="closeModal()">Cancel</button></div></form></div>`);const holder=$('#bankForm [name="holder"]');if(holder)setTimeout(()=>holder.focus(),50);$('#bankForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget),row={bank_name:String(f.get('name')||'').trim(),account_holder_name:String(f.get('holder')||'').trim(),account_no:String(f.get('ac')||'').trim(),ifsc_code:String(f.get('ifsc')||'').trim().toUpperCase(),branch_name:String(f.get('branch')||'').trim()};if(!row.account_holder_name||!row.bank_name)return toast('Account Holder Name आणि Bank Name भरणे आवश्यक आहे.',true);const r=existing?await sb.from('banks').update(row).eq('id',existing.id):await sb.from('banks').insert(row);if(r.error)return toast(r.error.message,true);toast(existing?'Bank updated':'Bank saved');closeModal();load()}}
function editBank(id){openBankForm(state.banks.find(x=>x.id===id))}
function openQRForm(existing=null){const x=existing||{};showModal(`<h2>${existing?'Edit':'Add'} QR Code</h2><form id="qrForm"><div class="form-grid"><div class="field"><label>UPI ID</label><input name="upi" required value="${esc(x.upi_id||'')}"></div><div class="field"><label>QR Image</label><input name="file" type="file" accept="image/*"></div></div><button class="btn gold">${existing?'Update':'Save'} QR</button></form>`);$('#qrForm').onsubmit=async e=>{e.preventDefault();try{const f=new FormData(e.target),file=f.get('file'),row={upi_id:f.get('upi'),active:true};if(file?.size){const path=`qr/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;const u=await sb.storage.from('studio-assets').upload(path,file,{contentType:file.type});if(u.error)throw u.error;row.qr_image_url=sb.storage.from('studio-assets').getPublicUrl(path).data.publicUrl}const r=existing?await sb.from('qr_codes').update(row).eq('id',existing.id):await sb.from('qr_codes').insert(row);if(r.error)throw r.error;toast('QR code saved');closeModal();load()}catch(err){toast(err.message,true)}}}
function editQR(id){openQRForm(state.qr.find(x=>x.id===id))}
function openEventForm(existing=null,returnToInvoice=false,returnToDaily=false){
 const x=existing||{},draft=returnToInvoice?captureInvoiceDraft():null;
 showModal(`<div class="quick-create-modal quick-master-modal"><div class="quick-create-head"><div><span class="eyebrow">EVENT MASTER</span><h2>${existing?'Edit':'Add'} Event</h2><p>${returnToInvoice?'Your invoice draft will stay exactly as you entered it.':'Create an event that can also be used for photo portfolio placement.'}</p></div><button type="button" class="modal-x" aria-label="Close" title="Close and return" onclick="${returnToInvoice?'resumeInvoiceDraft()':(returnToDaily?'resumeDailyBillDraft()':'closeModal()')}">×</button></div><form id="eventForm"><div class="form-grid"><div class="field"><label>Event ID</label><input value="${esc(x.event_code||'Auto-generated on save')}" disabled></div><div class="field"><label>Event Name</label><input name="name" required value="${esc(x.event_name||'')}" autofocus placeholder="Wedding / Engagement / Sangeet"></div><div class="field"><label>Event Description</label><textarea name="description" placeholder="Event description">${esc(x.description||'')}</textarea></div></div><div class="quick-create-actions">${returnToInvoice?'<button type="button" class="btn cancel-return" onclick="resumeInvoiceDraft()">← Cancel & Return to Invoice</button>':(returnToDaily?'<button type="button" class="btn cancel-return" onclick="resumeDailyBillDraft()">Cancel & Return to Bill</button>':'<button type="button" class="btn" onclick="closeModal()">Cancel</button>')}<button class="btn gold quick-save-btn" id="eventSubmit" type="submit"><span>${existing?'Update':'Save'} Event</span><b>✓</b></button></div></form></div>`);
 $('#eventForm').onsubmit=async e=>{e.preventDefault();if(e.currentTarget.dataset.busy==='1')return;e.currentTarget.dataset.busy='1';const btn=$('#eventSubmit');btn.disabled=true;btn.classList.add('is-loading');try{const f=new FormData(e.target),row={event_name:String(f.get('name')||'').trim(),description:String(f.get('description')||'').trim()};if(!row.event_name)throw new Error('Event name is required.');if(state.events.some(v=>v.id!==existing?.id&&String(v.event_name||'').trim().toLowerCase()===row.event_name.toLowerCase()))throw new Error('This Event Name already exists. Duplicate event names are not allowed.');if(!existing){const codes=state.events.map(v=>Number(String(v.event_code||'').replace(/^EVT-?/i,''))).filter(Number.isFinite);row.event_code='EVT-'+String(Math.max(0,...codes)+1).padStart(3,'0')}const r=existing?await sb.from('events').update(row).eq('id',existing.id).select().single():await sb.from('events').insert(row).select().single();if(r.error)throw r.error;if(existing){state.events=state.events.map(v=>v.id===existing.id?{...v,...row}:v)}else{state.events=[r.data,...state.events]}toast(existing?'Event updated':'Event saved');if(returnToInvoice){const next=draft||{form:{},items:[]};next.form=next.form||{};next.form.event_id=existing?.id||r.data.id;resumeInvoiceWithDraft(next)}else{closeModal();renderPage()}}catch(err){toast(err.message,true)}finally{e.currentTarget.dataset.busy='0';btn.disabled=false;btn.classList.remove('is-loading')}}
}
function editEvent(id){openEventForm(state.events.find(x=>x.id===id))}

function itemOptions(selected=''){return state.items.map(i=>`<option value="${i.id}" ${i.id===selected?'selected':''}>${esc(i.item_name)}</option>`).join('')}
function invoiceEventRow(e={}){return `<div class="invoice-event-row"><input class="ie-date" type="date" aria-label="Event Date" value="${esc(e.event_date||'')}" required><input class="ie-name" type="text" list="invoiceEventMasterList" aria-label="Event Name" placeholder="Select Event from Event Master" value="${esc(e.event_name||'')}" required autocomplete="off"><input class="ie-time" type="time" aria-label="Reporting Time" value="${esc(e.reporting_time||'')}"><input class="ie-location" type="text" aria-label="Location" placeholder="Location" value="${esc(e.location||'')}"><button type="button" class="mini remove-event-row" title="Remove event">×</button></div>`}
function invoiceItemRow(i={}){const selected=state.items.find(x=>x.id===i.item_id);return `<div class="item-row"><div class="item-select-wrap"><input class="ii-item-name" type="text" list="invoiceItemMasterList" autocomplete="off" placeholder="Type / search item" value="${esc(i.item_name||selected?.item_name||'')}" required><input class="ii-item" type="hidden" value="${esc(i.item_id||'')}"><button type="button" class="plus-btn item-plus" onclick="openItemFromInvoice(this)">＋</button></div><input class="ii-desc" placeholder="Description" value="${esc(i.description||'')}"><input class="ii-qty"   min="0" step="1" value="${esc(i.qty??1)}"><input class="ii-rate"   min="0" step="1" value="${esc(i.rate??selected?.rate??selected?.default_rate??0)}"><div class="line-total">${money(Number(i.qty||0)*Number(i.rate||0))}</div><button type="button" class="mini remove-row">×</button></div>`}
function openInvoiceForm(existing=null,preParty=null,preEvent=null,draft=null,eventRows=null){const x=existing||{};if(!$('#modal')||!$('#modalBody')){toast('Invoice form could not open: modal container is missing.',true);return}showModal(`<div class="invoice-form-shell"><div class="invoice-form-hero"><div><span class="eyebrow">BILLING / TRANSACTION</span><h2>${existing?'Edit Invoice':'New Invoice'}</h2><p>Create a clean, client-ready invoice with live item calculations.</p></div><div class="invoice-status-pill">● ${existing?'EDIT MODE':'DRAFT'}</div></div><form id="invoiceForm" data-id="${esc(x.id||'')}" autocomplete="off"><div class="invoice-section"><div class="invoice-section-head"><span>01</span><div><b>Invoice Details</b><small>Invoice number and date</small></div></div><div class="form-grid three"><div class="field"><label>Invoice No</label><input name="invoice_no" value="${esc(x.invoice_no||'')}" placeholder="Generated automatically" readonly></div><div class="field"><label>Invoice Date</label><input name="invoice_date" type="date" required value="${esc(x.invoice_date||today())}"></div><div class="field"><label>Client</label><div class="with-plus"><input type="text" class="invoice-party-name" list="invoiceClientMasterList" autocomplete="off" placeholder="Type / search client" value="${esc(state.parties.find(p=>p.id===(preParty||x.party_id))?.party_name||'')}" required><input type="hidden" name="party_id" value="${esc(preParty||x.party_id||'')}"><datalist id="invoiceClientMasterList">${state.parties.map(p=>`<option value="${esc(p.party_name)}"></option>`).join('')}</datalist><button type="button" class="plus-btn" onclick="openPartyFromInvoice()">＋</button></div></div></div></div><div class="invoice-section invoice-event-section"><div class="invoice-section-head"><span>02</span><div><b>Event Details</b><small>Event, dates and location</small></div></div><datalist id="invoiceEventMasterList">${state.events.map(p=>`<option value="${esc(p.event_name)}"></option>`).join('')}</datalist><div class="invoice-event-table-wrap"><div class="invoice-event-table-head"><span>Date</span><span>Event Name</span><span>Reporting Time</span><span>Location</span><span></span></div><div id="invoiceEventRows">${(eventRows?.length?eventRows:(draft?.events?.length?draft.events:((x.event_name||x.event_id||x.start_date)?[{event_date:x.start_date||'',event_name:state.events.find(v=>v.id===x.event_id)?.event_name||x.event_name||'',reporting_time:'',location:x.location||''}]:[]))).map(invoiceEventRow).join('')}</div><div class="invoice-event-actions"><button type="button" class="btn outline-gold" id="addInvoiceEvent">＋ Add Row</button><button type="button" class="btn" onclick="openEventFromInvoice()">＋ Add Event Master</button></div></div><input type="hidden" name="event_id" value="${esc(preEvent||x.event_id||'')}"><input type="hidden" name="start_date" value="${esc(x.start_date||'')}"><input type="hidden" name="end_date" value="${esc(x.end_date||'')}"><input type="hidden" name="location" value="${esc(x.location||'')}"></div><div class="invoice-section"><div class="invoice-section-head"><span>03</span><div><b>Invoice Items</b><small>Select items from Item Master and enter quantity & rate</small></div></div><div class="item-head"><span>Item Name</span><span>Description</span><span>Qty</span><span>Rate</span><span>Total Amount</span><span></span></div><datalist id="invoiceItemMasterList">${state.items.map(i=>`<option value="${esc(i.item_name)}"></option>`).join('')}</datalist><div id="invoiceItems">${invoiceItemRow()}</div><button type="button" class="btn outline-gold" id="addInvoiceItem">＋ Add Row</button><div class="invoice-payment-row"><div class="field"><label>Subtotal (₹)</label><input id="invoiceSubtotal" type="number" min="0" step="1" value="${Math.round(Number(x.subtotal||0))}" ${((x.subtotal??0)>0 || (x.grand_total??0)>0)?'readonly':''}></div><div class="field"><label>Discount (₹)</label><input name="discount_amount" id="invoiceDiscount"   value="${esc(x.discount_amount??0)}"></div><div class="field"><label>Advance (₹)</label><input name="advance_amount" id="invoiceAdvance"  value="${esc(x.advance_amount??0)}"></div><div class="field"><label>Remaining Amount (₹)</label><input id="invoiceRemaining" readonly value="${Math.max(0,Math.round(Number(x.grand_total||0)-Number(x.advance_amount||0)))}"></div><div class="field"><label>Payment Mode</label><input name="payment_mode" list="invoicePaymentModes" value="${esc(x.payment_mode||'Cash')}" autocomplete="off"><datalist id="invoicePaymentModes"><option value="Cash"><option value="UPI"><option value="Bank Transfer"><option value="Card"><option value="Other"></datalist></div></div></div><div class="invoice-section"><div class="invoice-section-head"><span>04</span><div><b>Notes / Remarks</b><small>Payment terms or special instructions</small></div></div><div class="field notes-single-line"><textarea name="notes" rows="3" placeholder="Add notes, payment terms or special remarks">${esc(x.notes||'')}</textarea></div></div><div class="toolbar invoice-actions"><button type="submit" class="btn gold" id="invoiceSubmit">${existing?'Update Invoice':'Save Invoice'}</button><button type="button" class="btn" onclick="closeModal()">Cancel</button></div></form></div>`);const form=$('#invoiceForm'),wrap=$('#invoiceItems'),eventWrap=$('#invoiceEventRows');const bindMaster=(input,hidden,rows,key)=>{if(!input||!hidden)return;const sync=()=>{const v=input.value.trim(),m=rows.filter(x=>String(x[key]||'').trim().toLowerCase()===v.toLowerCase());hidden.value=m.length===1?m[0].id:'';input.setCustomValidity(v&&m.length!==1?'Select a valid value from the master list.':'')};input.addEventListener('input',sync);input.addEventListener('change',sync);sync()};bindMaster(form.querySelector('.invoice-party-name'),form.querySelector('[name="party_id"]'),state.parties,'party_name');if(draft?.form?.__id)form.dataset.id=draft.form.__id;if(draft){Object.entries(draft.form||{}).forEach(([k,v])=>{const el=form.elements[k];if(el)el.value=v||''});if(draft.items?.length){wrap.innerHTML=draft.items.map(invoiceItemRow).join('')}if(draft.events?.length){eventWrap.innerHTML=draft.events.map(invoiceEventRow).join('')}const cp=form.querySelector('.invoice-party-name');if(cp){const p=state.parties.find(v=>v.id===form.querySelector('[name=party_id]').value);cp.value=p?.party_name||'';cp.dispatchEvent(new Event('input',{bubbles:true}))}}const bindEventRows=()=>{$$('.invoice-event-row').forEach(r=>{const date=r.querySelector('.ie-date');enableDatePicker(date);const name=r.querySelector('.ie-name');const validateEventName=()=>{const value=name.value.trim(),matches=state.events.filter(v=>String(v.event_name||'').trim().toLowerCase()===value.toLowerCase());name.setCustomValidity(!value?'Event Name is required.':matches.length!==1?'Select a valid Event Name from Event Master, or add it using Add Event Master.':'')};const validateDateOrder=()=>{const rows=$$('.invoice-event-row'),idx=rows.indexOf(r),prev=rows.slice(0,idx).map(z=>z.querySelector('.ie-date').value).filter(Boolean).pop()||'',next=rows.slice(idx+1).map(z=>z.querySelector('.ie-date').value).find(Boolean)||'';date.min=prev||'';date.max=next||'';date.setCustomValidity(date.value&&prev&&date.value<prev?'Event dates must be entered in chronological order.':date.value&&next&&date.value>next?'This date cannot be later than the following event date.':'')};name.addEventListener('input',validateEventName);name.addEventListener('change',validateEventName);date.addEventListener('change',()=>{$$('.invoice-event-row').forEach(z=>z.querySelector('.ie-date').dispatchEvent(new Event('input')));validateDateOrder()});date.addEventListener('input',validateDateOrder);validateEventName();validateDateOrder();r.querySelector('.remove-event-row').onclick=()=>{r.remove();bindEventRows()}})};$('#addInvoiceEvent').onclick=()=>{eventWrap.insertAdjacentHTML('beforeend',invoiceEventRow());bindEventRows();eventWrap.lastElementChild?.querySelector('.ie-date')?.focus()};bindEventRows();if(!eventWrap.children.length){eventWrap.innerHTML=invoiceEventRow();bindEventRows()}$('#addInvoiceItem').onclick=()=>{wrap.insertAdjacentHTML('beforeend',invoiceItemRow());bindRows();wrap.lastElementChild?.querySelector('.ii-item')?.focus()};bindRows();const subtotalInput=$('#invoiceSubtotal');if(subtotalInput){subtotalInput.addEventListener('input',()=>{subtotalInput.dataset.manualTouched='1';calcGrand()})}['#invoiceDiscount','#invoiceAdvance'].forEach(sel=>$(sel).oninput=calcGrand);calcGrand();form.onsubmit=saveInvoice}
function openPartyFromInvoice(){invoiceDraft=captureInvoiceDraft();openPartyForm(null,true)}
function openEventFromInvoice(){invoiceDraft=captureInvoiceDraft();openEventForm(null,true)}
function openItemFromInvoice(btn){const form=$('#invoiceForm');if(!form)return;const draft=captureInvoiceDraft();draft.form.__id=form.dataset.id||'';invoiceDraft=draft;openItemForm(null,true)}
function bindRows(){$$('.item-row').forEach(r=>{const name=r.querySelector('.ii-item-name'),id=r.querySelector('.ii-item'),rate=r.querySelector('.ii-rate');const validate=()=>{const typed=name.value.trim(),matches=state.items.filter(x=>String(x.item_name||'').trim().toLowerCase()===typed.toLowerCase()),it=matches.length===1?matches[0]:null,old=id.value;id.value=it?.id||'';name.setCustomValidity(!typed?'Enter an item name.':!it?'Select a valid item from Item Master.':'');if(it&&old!==it.id){r.querySelector('.ii-desc').value=it.description||'';rate.value=Number(it.rate??it.default_rate??0)}calcGrand()};name.addEventListener('input',validate);name.addEventListener('change',validate);['.ii-qty','.ii-rate'].forEach(q=>r.querySelector(q).oninput=calcGrand);r.querySelector('.remove-row').onclick=()=>{r.remove();calcGrand()};validate()});calcGrand()}
function calcGrand(){let itemTotal=0,hasPricedItem=false;$$('.item-row').forEach(r=>{const qty=Number(r.querySelector('.ii-qty').value||0),rate=Number(r.querySelector('.ii-rate').value||0),amount=Math.round(qty*rate);if(rate>0&&qty>0)hasPricedItem=true;itemTotal+=amount;r.querySelector('.line-total').textContent=money(amount)});const subtotalEl=$('#invoiceSubtotal');if(subtotalEl){subtotalEl.readOnly=hasPricedItem;if(hasPricedItem)subtotalEl.value=String(Math.round(itemTotal));}const subtotal=Math.max(0,Math.round(Number(subtotalEl?.value||0))),discount=Math.max(0,Math.round(Number($('#invoiceDiscount')?.value||0))),advance=Math.max(0,Math.round(Number($('#invoiceAdvance')?.value||0))),total=Math.max(0,subtotal-discount);if($('#invoiceGrand'))$('#invoiceGrand').value=String(Math.round(total));if($('#invoiceRemaining'))$('#invoiceRemaining').value=String(Math.max(0,Math.round(total-advance)));}
async function nextInvoiceNo(){const year=today().slice(0,4);const prefix='INV-'+year+'-';const {data,error}=await sb.from('invoices').select('invoice_no').like('invoice_no',prefix+'%').order('invoice_no',{ascending:false}).limit(1000);if(error)throw error;let max=0;(data||[]).forEach(r=>{const m=String(r.invoice_no||'').match(new RegExp('^INV-'+year+'-(\\d+)$','i'));if(m)max=Math.max(max,Number(m[1]))});return prefix+String(max+1).padStart(3,'0')}
async function saveInvoice(e){
 e.preventDefault();const form=e.currentTarget;if(!form||form.dataset.busy==='1')return;
 form.dataset.busy='1';const submitBtn=$('#invoiceSubmit');submitBtn.disabled=true;submitBtn.classList.add('is-loading');const originalText=submitBtn.textContent;submitBtn.textContent='Saving…';
 try{
  const f=new FormData(form),invoiceId=form.dataset.id||null,partyId=f.get('party_id');
  if(!partyId)throw new Error('Please select a client.');
  const events=$$('.invoice-event-row').map(r=>({event_date:r.querySelector('.ie-date').value,event_name:r.querySelector('.ie-name').value.trim(),reporting_time:r.querySelector('.ie-time').value||null,location:r.querySelector('.ie-location').value.trim()})).filter(v=>v.event_date||v.event_name||v.location||v.reporting_time);
  if(!events.length)throw new Error('Please add at least one event.');
  events.forEach((v,i)=>{if(!v.event_date||!v.event_name)throw new Error(`Event ${i+1}: Date and Event Name are required.`);if(i>0&&v.event_date<events[i-1].event_date)throw new Error(`Event ${i+1}: Date must be same as or later than the previous event date. Arrange event dates in ascending order.`);const matches=state.events.filter(m=>String(m.event_name||'').trim().toLowerCase()===v.event_name.toLowerCase());if(matches.length!==1)throw new Error(`Event ${i+1}: Select a valid Event Name from Event Master. Use Add Event Master if it is missing.`)});
  const start=events.map(v=>v.event_date).sort()[0]||'',end=events.map(v=>v.event_date).sort().slice(-1)[0]||'',eventId=(state.events.find(v=>v.event_name.toLowerCase()===events[0].event_name.toLowerCase())||{}).id||null;
  const items=[];let total=0;
  $$('.item-row').forEach(r=>{const itemId=r.querySelector('.ii-item').value;if(!itemId)return;const item=state.items.find(i=>i.id===itemId),qty=Number(r.querySelector('.ii-qty').value||0),rate=Number(r.querySelector('.ii-rate').value||0),desc=r.querySelector('.ii-desc').value.trim();if(!Number.isFinite(qty)||qty<=0)throw new Error('Quantity must be greater than zero.');if(rate<0||!Number.isFinite(rate))throw new Error('Rate cannot be negative.');total+=Math.round(qty*rate);items.push({item_id:itemId,item_name:item?.item_name||'',description:desc,qty,rate:Math.round(rate)})});
  if(!items.length)throw new Error('Please add at least one invoice item from Item Master.');
  const hasPricedItem=items.some(i=>Number(i.rate)>0),manualSubtotal=Math.round(Number($('#invoiceSubtotal')?.value||0));if(!Number.isFinite(manualSubtotal)||manualSubtotal<0)throw new Error('Enter a valid subtotal amount.');if(hasPricedItem&&manualSubtotal!==Math.round(total))throw new Error('Subtotal is calculated from item rates and cannot be changed.');if(!hasPricedItem&&manualSubtotal<=0)throw new Error('Enter the custom package subtotal amount.');total=manualSubtotal;
  let invoiceNo=(f.get('invoice_no')||'').trim();if(!invoiceNo)invoiceNo=await nextInvoiceNo();
  if(state.invoices.some(x=>x.id!==invoiceId&&String(x.invoice_no||'').trim().toLowerCase()===invoiceNo.toLowerCase())){invoiceNo=await nextInvoiceNo()}
  const discount=validatePositiveAmount(f.get('discount_amount')||0,'Discount'),advance=validatePositiveAmount(f.get('advance_amount')||0,'Advance'),grandTotal=Math.max(0,Math.round(total-discount));
  if(discount>total)throw new Error('Discount cannot exceed subtotal.');if(advance>grandTotal)throw new Error('Advance cannot exceed total amount.');
  const row={invoice_no:invoiceNo,invoice_date:f.get('invoice_date'),party_id:partyId,event_id:eventId,start_date:start||null,end_date:end||null,location:events[0].location||null,subtotal:Math.round(total),discount_amount:discount,advance_amount:advance,remaining_amount:Math.max(0,grandTotal-advance),payment_mode:f.get('payment_mode')||'Cash',grand_total:grandTotal,bank_id:(state.banks.find(b=>b.active!==false)?.id||null),qr_id:(state.qr.find(q=>q.active!==false)?.id||null),notes:f.get('notes')||'',status:grandTotal===0||Math.max(0,grandTotal-advance)===0?'Paid':advance>0?'Partially Paid':'Pending'};
  const rpc=await sb.rpc('save_invoice_with_items_and_events',{p_invoice_id:invoiceId||null,p_invoice:row,p_items:items,p_events:events});
  if(rpc.error){
    // Compatibility fallback for installations that have not yet run the V12 migration.
    if(!/save_invoice_with_items_and_events|function .* does not exist|cannot insert a non-DEFAULT value into column ["']total_amount["']|column ["']total_amount["'] is generated/i.test(String(rpc.error.message||'')))throw rpc.error;
    let savedId=invoiceId;
    if(invoiceId){const r=await sb.from('invoices').update(row).eq('id',invoiceId).select().single();if(r.error)throw r.error;const d=await sb.from('invoice_items').delete().eq('invoice_id',invoiceId);if(d.error)throw d.error}
    else{let attempt=0;while(true){const r=await sb.from('invoices').insert(row).select().single();if(!r.error){savedId=r.data.id;break}if(r.error.code==='23505'&&attempt<8){attempt++;row.invoice_no=await nextInvoiceNo();continue}throw r.error}}
    const q=await sb.from('invoice_items').insert(items.map(i=>({invoice_id:savedId,item_id:i.item_id,item_name:i.item_name,description:i.description,qty:i.qty,rate:i.rate})));if(q.error)throw q.error;const de=await sb.from('invoice_events').delete().eq('invoice_id',savedId);if(de.error)throw de.error;const qe=await sb.from('invoice_events').insert(events.map((v,index)=>({invoice_id:savedId,event_date:v.event_date,event_name:v.event_name,reporting_time:v.reporting_time,location:v.location,sort_order:index+1})));if(qe.error)throw qe.error;
  }
  await window.logActivity?.(invoiceId?'Updated Invoice':'Created Invoice','Invoice',invoiceId||rpc.data?.id||null,invoiceNo);
  closeModal();toast(invoiceId?'Invoice updated successfully':'Invoice saved successfully');await load('invoices');
 }catch(err){console.error(err);toast('Invoice save failed: '+dbErrorMessage(err),true)}finally{form.dataset.busy='0';submitBtn.disabled=false;submitBtn.classList.remove('is-loading');submitBtn.textContent=originalText}
}
async function loadInvoiceTemplate(){
  // IMPORTANT:
  // Always use the bundled invoice template. The external
  // shree-studio-invoice-template.html can contain an older layout,
  // which caused Preview/Form and PDF to look different.
  // The bundled template below is the current form design.
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>SHREE STUDIO - Invoice</title>
<link rel="stylesheet" href="css/htmlpdf.css">
</head>
<body>
<div class="invoice-page">
<header class="header">
<div class="header-blue"></div>
<div class="brandp">
<img class="brandp-image" src="{{studio_logo}}" alt="Studio Logo" style="display:block!important" onerror="this.style.display='none'" />
<div class="brandp-logo1"></div>
<div>
<div class="brandp-name">{{studio_name}}</div>
<div class="brandp-tagline">{{studio_tagline}}</div>
 
<div class="studio-contact">Mob No : {{studio_mobile}}</div>
<div class="studio-contact"> Email ID : {{studio_email}}</div></div>
</div>
<div class="invoice-title">
  <h1>INVOICE</h1>
  <p>Invoice No : <strong>{{invoice_no}}</strong></p>
   <p>Invoice Date : <strong>{{invoice_date}}</strong></p>
</div>
 
</header>
   <div class="addres">ADDRESS : {{studio_address}}</div>
            
<main class="content">
<section class="top-info">
<div><div class="section-label">Bill To</div><div class="client-box"><strong>{{customer_name}}</strong><br>{{customer_address}}<br>{{customer_city}}<br>Mobile: {{customer_mobile}}</div></div>
<div><div class="section-label">Event Details</div><div class="event-box">
<table class="invoice-event-pdf-table"><thead><tr><th>#</th><th>Date</th><th>Event Name</th><th>Start Time</th><th>Location</th></tr></thead><tbody>{{event_rows}}</tbody></table>


</div></div>
</section>

</section>  

<table class="item-table">
<thead><tr><th class="invoice-serial-col"> #</th><th class="description-col">Item Name / Description</th><th class="qty-col">Qty</th>
<th class="price-col">Rate</th><th class="total-col">Total</th></tr></thead><tbody>{{items}}</tbody></table>

     <section class="summary-area">
                <div class="termbox">
                <div class="terms">
                    <h3>Terms &amp; Conditions</h3>
                    <p>1. An 80% advance payment will be required when booking an order.</p>
                    <p>2. Take your photos and videos within one month.</p>
                    <p>3. No responsibility will be taken if photos or videos are deleted due to computer problems.
                    </p>
                </div>
                </div>
                <div class="summary">
                    <div class="summary-line"><span>Sub Total</span>
                        <strong>{{subtotal}}</strong>
                    </div>
                    <div class="summary-line"><span>Discount</span><strong>{{discount}}</strong></div>

                    <div class="summary-line">

                        <span>Received</span><strong>{{received_amount}}</strong>
                    </div>
                    <div class="summary-line balance"><span>Balance</span><strong>{{balance_amount}}</strong></div>
                    <div class="grand-total"><span>TOTAL</span><span>{{grand_total}}</span></div>
                </div>
            </section>


<section class="bottom">
<div>


<div class="payment">
<h3>Scan to Pay</h3>
<div class="payment-layout"><div class="qr">QR</div>
<div class="qr-text"><strong>UPI Payment : </strong><br> <b>UPI ID :</b>  {{upi_id}}</br>
<strong>Bank Details : </strong><br> 
<div><b> A/c Name : </b> {{account_name}}</div>
<div><b> Bank : </b> {{bank_name}}</div>
<div><b> A/c No : </b> {{account_number}}</div>
<div><b> IFSC :</b> {{ifsc_code}}</div>
</div>

</div>
</div>
</div>

<div>
 <div class="signature"><img src="{{signature_url}}" alt="Authorized Signature" style="display:block!important" onerror="this.style.display='none'" />
 <div class="signature-line"></div><span>Authorized Signature</span></div>
</div>

</section>
<section class="invoice-notes-remarks" style="{{notes_display}}"><div class="invoice-notes-heading">NOTES / REMARKS</div><div class="invoice-notes-content">{{notes_remarks}}</div></section>
<div class="footer">Thank You For Choosing {{studio_name}}</div>
</main>
</div>
</body>
</html>
`;
}

function invoiceTemplateRows(items=[]){
  return (items||[]).map((i,index)=>`<tr>
    <td class="invoice-serial">${index+1}</td>
    <td class="invoice-item-description-cell"><strong>${esc(i.item_name||'')}</strong>${i.description?`<small class="invoice-item-description">${esc(i.description)}</small>`:''}</td>
    <td>${esc(i.qty??'')}</td>
    <td>${money(i.rate)}</td>
    <td>${money(i.total_amount ?? (Number(i.qty||0)*Number(i.rate||0)))}</td>
  </tr>`).join('');
}

function formatInvoiceDate(v){
  if(!v)return '—';
  const d=new Date(`${v}T00:00:00`);
  if(Number.isNaN(d.getTime()))return v;
  return d.toLocaleDateString('en-IN',{day:'2-digit',month:'2-digit',year:'numeric'});
}

function invoiceEventTemplateRows(events=[]){return (events||[]).map((v,i)=>`<tr><td>${i+1}</td><td>${esc(formatInvoiceDate(v.event_date))}</td><td>${esc(v.event_name||'—')}</td><td>${esc(v.reporting_time||'—')}</td><td>${esc(v.location||'—')}</td></tr>`).join('')||'<tr><td colspan="5">No event details</td></tr>'}
function buildInvoiceTemplateHtml(template,x,items,p,e,b,q,receivedAmount,invoiceEvents=[]){
  const total=Number(x.grand_total||0);
  const subtotal=Number(x.subtotal??total);
  const received=Number(receivedAmount||0);
  const balance=Math.max(total-received,0);
  const status=balance<=0&&total>0?'Paid':received>0?'Partially Paid':'Pending';
  const studio=state.settings||{};
  const studioName=studio.studio_name||studio.display_name||'SHREE STUDIO';
  const studioPhone=studio.primary_phone||'';
const studio2Phone=studio.secondary_phone||'';  
  const studioEmail=studio.email||'';
  const studioAddress=studio.office_address||studio.home_address||'shop no. 02';
  const studioTagline=studio.tagline||studio.role_title||'PHOTOGRAPHY • VIDEOGRAPHY';
  const eventName=e?.event_name||'—';
  const startDate=x.start_date||e?.start_date||'';
  const endDate=x.end_date||e?.end_date||'';
  const location=x.location||e?.location||'';
  const terms='Thank you for choosing SHREE STUDIO.';
  const bName=b?.bank_name||'--';
  const accountNo=b?.account_no||'—';
  const ifsc=b?.ifsc_code||'—';
  const branch=b?.branch_name||'—';
  const rawItems=invoiceTemplateRows(items);
  const pdfEvents=invoiceEvents?.length?invoiceEvents:((startDate||eventName!=='—')?[{event_date:startDate,event_name:eventName,reporting_time:'',location}]:[]);
  const replacements={
    '{{invoice_no}}':esc(x.invoice_no||''),
    '{{invoice_date}}':esc(formatInvoiceDate(x.invoice_date)),
    '{{customer_name}}':esc(p?.party_name||''),
    '{{customer_address}}':esc(p?.address||''),
    '{{customer_city}}':'',
    '{{customer_mobile}}':esc(p?.contact_number||''),
    '{{event_name}}':esc(eventName),
    '{{event_rows}}':invoiceEventTemplateRows(pdfEvents),
    '{{start_date}}':esc(formatInvoiceDate(startDate)),
    '{{end_date}}':esc(formatInvoiceDate(endDate)),
    '{{location}}':esc(location||'—'),
    '{{payment_status}}':esc(status),
    '{{items}}':rawItems,
    '{{subtotal}}':money(subtotal),
    '{{discount}}':money(x.discount_amount||0),
    '{{tax}}':money(0),
    '{{received_amount}}':money(received),
    '{{balance_amount}}':money(balance),
    '{{grand_total}}':money(total),
    '{{terms_and_conditions}}':esc(terms),
    '{{notes_remarks}}':esc(x.notes||'—'),
    '{{notes_display}}':'display:block;',
    '{{upi_id}}':esc('9021894790@ybl'),
    '{{account_name}}':esc('Yogesh M Gavande'),
    '{{account_number}}':esc(accountNo),
    '{{bank_name}}':esc(bName),
    '{{ifsc_code}}':esc(ifsc),
    '{{branch_name}}':esc(branch),
    '{{studio_name}}':esc(studioName),
    '{{studio_tagline}}':esc(studioTagline),
    '{{studio_contact}}':esc([studioPhone,studioEmail].filter(Boolean).join(' • ')),
      '{{studio_mobile}}':esc([studioPhone,studio2Phone].filter(Boolean).join(', ')),
    '{{studio_email}}':esc(studioEmail),
    '{{studio_address}}':esc(studioAddress),
    '{{studio_logo}}':esc(studio.logo_url||studio.logo||''),
    '{{signature_url}}':esc(studio.signature_url||studio.authorized_signature_url||'')
  };
  let html=template;
  Object.entries(replacements).forEach(([key,value])=>{html=html.split(key).join(value)});
  // Logo visibility is controlled by the explicit inline display rule in the template.
  // Keep the fallback mark only when no uploaded logo URL is configured.
  if(studio.logo_url||studio.logo){html=html.replace('<div class="brandp-logo1"></div>','');}
  const upiQr=q?.qr_image_url||'https://api.qrserver.com/v1/create-qr-code/?size=220x220&data='+encodeURIComponent('upi://pay?pa=9021894790@ybl&pn=SHREE%20STUDIO');
  html=html.replace('<div class="qr">QR</div>',`<div class="qr"><img src="${esc(upiQr)}" alt="UPI QR"></div>`);
  // Signature image uses an explicit display rule so the stylesheet cannot hide it.
  return html;
}

async function viewInvoice(id){
  const x=state.invoices.find(i=>i.id===id);
  if(!x)return;
  try{
    const [{data:items,error:itemsError},{data:invoiceEvents,error:eventError},template]=await Promise.all([
      sb.from('invoice_items').select('*').eq('invoice_id',id),
      sb.from('invoice_events').select('*').eq('invoice_id',id).order('sort_order',{ascending:true}),
      loadInvoiceTemplate()
    ]);
    if(itemsError)throw itemsError;if(eventError)throw eventError;
    const p=state.parties.find(p=>p.id===x.party_id);
    const e=state.events.find(e=>e.id===x.event_id);
    const b=state.banks.find(b=>b.id===x.bank_id);
    const q=state.qr.find(q=>q.id===x.qr_id);
    const receivedAmount=(state.receipts||[]).filter(r=>r.invoice_id===id).reduce((sum,r)=>sum+Number(r.received_amount||0),0);
    const rendered=buildInvoiceTemplateHtml(template,x,items,p,e,b,q,receivedAmount,invoiceEvents||[]);
    const doc=new DOMParser().parseFromString(rendered,'text/html');
    const styles=[...doc.querySelectorAll('style')].map(s=>s.outerHTML).join('');
    const page=doc.querySelector('.invoice-page');
    if(!page)throw new Error('Invalid invoice template: .invoice-page not found.');
    window.currentInvoiceId=id;
    showModal(`<link rel="stylesheet" href="css/htmlpdf.css"><div id="printInvoice">${styles}<div class="invoice-preview-wrap">${page.outerHTML}</div></div>
      <div class="toolbar no-print" style="margin-top:15px;justify-content:flex-end">
      <button class="btn gold" title="Print Invoice" onclick="printInvoice()">🖨️ Print</button><button class="btn" id="invoiceSharePdfBtn" disabled onclick="shareInvoicePdf('${id}')">Preparing PDF…</button><button class="btn" onclick="sendPaymentReminderWhatsApp('${id}')">Payment Reminder</button><button class="btn" onclick="sendEventConfirmationWhatsApp('${id}')">Event Confirmation</button><button class="btn" onclick="closeModal()">Close</button>
      </div>`);
    window.invoicePdfShareCache=window.invoicePdfShareCache||{};
    buildInvoicePdfFile(id).then(file=>{window.invoicePdfShareCache[id]={file,client:p,phone:invoiceWhatsAppPhone(p),message:buildInvoiceShareMessage(x,p,invoiceEvents||[],reportInvoices().find(v=>v.id===id),state.settings||{})};const btn=document.getElementById('invoiceSharePdfBtn');if(btn){btn.disabled=false;btn.textContent='Share PDF';}}).catch(err=>{console.error('Invoice PDF pre-build failed:',err);const btn=document.getElementById('invoiceSharePdfBtn');if(btn){btn.disabled=true;btn.textContent='PDF Failed';}toast('Invoice PDF तयार झाले नाही. Preview पुन्हा उघडा आणि प्रयत्न करा.',true);});
  }catch(err){console.error(err);toast('Invoice preview failed: '+err.message,true)}
}

async function buildInvoicePdfFile(id){
 const x=state.invoices.find(i=>i.id===id);if(!x)throw new Error('Invoice not found.');
 const [{data:items,error:ie},{data:invoiceEvents,error:eventError},template]=await Promise.all([sb.from('invoice_items').select('*').eq('invoice_id',id),sb.from('invoice_events').select('*').eq('invoice_id',id).order('sort_order',{ascending:true}),loadInvoiceTemplate()]);if(ie)throw ie;if(eventError)throw eventError;
 const p=state.parties.find(v=>v.id===x.party_id),e=state.events.find(v=>v.id===x.event_id),b=state.banks.find(v=>v.id===x.bank_id),q=state.qr.find(v=>v.id===x.qr_id);
 const received=(state.receipts||[]).filter(r=>r.invoice_id===id).reduce((sum,r)=>sum+Number(r.received_amount||0),0);
 const html=buildInvoiceTemplateHtml(template,x,items,p,e,b,q,received,invoiceEvents||[]);const doc=new DOMParser().parseFromString(html,'text/html');
 await ensureHtml2Pdf();
 const holder=document.createElement('div');holder.innerHTML=`<link rel="stylesheet" href="css/htmlpdf.css">${doc.body.innerHTML}`;const pageFormat='a4',pageWidth='210mm';holder.style.cssText=`position:fixed;left:-10000px;top:0;width:${pageWidth};background:#fff`;document.body.appendChild(holder);await waitForHtmlPdfCss(holder);
 const target=holder.querySelector('.invoice-page')||holder;
 const images=[...target.querySelectorAll('img')];await Promise.all(images.map(img=>new Promise(resolve=>{if(img.complete)return resolve();img.onload=resolve;img.onerror=resolve})));
 try{const blob=await window.html2pdf().set({margin:0,filename:`${x.invoice_no||'Invoice'}.pdf`,image:{type:'jpeg',quality:.9},html2canvas:{scale:1.35,useCORS:true,backgroundColor:'#fff',logging:false},jsPDF:{unit:'mm',format:pageFormat,orientation:'portrait'}}).from(target).outputPdf('blob');return new File([blob],`${x.invoice_no||'Invoice'}.pdf`,{type:'application/pdf'})}finally{holder.remove()}
}
function invoiceWhatsAppPhone(party){let phone=String(party?.contact_number||'').replace(/\D/g,'');if(phone.length===10)phone='91'+phone;else if(phone.length===11&&phone.startsWith('0'))phone='91'+phone.slice(1);return phone.length>=11&&phone.length<=15?phone:''}
function buildInvoiceShareMessage(x,client,eventRows,report,st){
 const eventLines=(eventRows||[]).map((v,i)=>`${i+1}. ${v.event_name||'Event'} | ${formatInvoiceDate(v.event_date)} | Reporting: ${v.reporting_time||'—'} | ${v.location||'—'}`);
 return [`Namaskar ${client?.party_name||'Customer'},`,`SHREE STUDIO कडून Invoice ${x.invoice_no||''}.`,...(eventLines.length?['Event Details:',...eventLines]:[]),`Invoice Date: ${formatInvoiceDate(x.invoice_date)}`,`Total Amount: ${money(x.grand_total)}`,`Received Amount: ${money(report?.paid||0)}`,`Balance Amount: ${money(report?.outstanding||0)}`,`कृपया जोडलेली Invoice PDF पहा.`,`${st.studio_name||st.display_name||'SHREE STUDIO'}`,`${[st.primary_phone,st.secondary_phone].filter(Boolean).join(' | ')}`].filter(Boolean).join('\n');
}
function downloadPdfFile(file){if(!file||file.type!=='application/pdf'||!file.name.toLowerCase().endsWith('.pdf'))throw new Error('Only PDF files can be shared.');const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000)}
function shareInvoicePdf(id){
 const x=state.invoices.find(v=>v.id===id);if(!x)return toast('Invoice not found.',true);
 const cached=window.invoicePdfShareCache?.[id];if(!cached?.file)return toast('Invoice PDF तयार होत आहे. कृपया काही सेकंदांनी पुन्हा Share PDF क्लिक करा.',true);
 const {file,phone,message}=cached;
 if(file.type!=='application/pdf'||!file.name.toLowerCase().endsWith('.pdf'))return toast('PDF file तयार झाली नाही. पुन्हा Preview उघडा.',true);
 if(navigator.share&&navigator.canShare?.({files:[file]})){
  try{const pending=navigator.share({files:[file],title:`Invoice ${x.invoice_no||''}`,text:message});pending.then(()=>toast('Invoice PDF share झाली.')).catch(err=>{if(err?.name!=='AbortError'){console.warn('Native PDF share failed:',err);try{downloadPdfFile(file);toast('PDF download केली आहे. WhatsApp मध्ये PDF attach करा.')}catch(e){toast('PDF share failed: '+e.message,true)}}});return}catch(err){console.warn('Native PDF share unavailable:',err)}
 }
 try{downloadPdfFile(file);if(phone)window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message+'\n\nPDF download झाली आहे. कृपया WhatsApp मध्ये PDF attach करा.')}`,'_blank','noopener,noreferrer');toast(phone?'Invoice PDF download झाली. WhatsApp chat उघडली; PDF attach करा.':'Invoice PDF download झाली.');}catch(err){console.error(err);toast('Invoice PDF share failed: '+err.message,true)}
}
window.shareInvoicePdf=shareInvoicePdf;


async function printInvoice(){
  const id=window.currentInvoiceId;
  const x=id?state.invoices.find(i=>i.id===id):null;

  try{
    // Print the exact invoice preview DOM so the PDF/print output matches
    // the HTML template shown in the modal.
    const preview=$('#printInvoice .invoice-page');
    if(preview){
      const styles=[...document.querySelectorAll('#printInvoice style')]
        .map(s=>s.outerHTML).join('');
      let frame=document.getElementById('invoicePrintFrame');if(frame)frame.remove();frame=document.createElement('iframe');frame.id='invoicePrintFrame';frame.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';document.body.appendChild(frame);const w=frame.contentWindow;
      w.document.open();
      w.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Invoice ${esc(x?.invoice_no||'')}</title>
${styles}
${printFontLinks()}<link rel="stylesheet" href="css/htmlpdf.css">
</head>
<body>${preview.outerHTML}</body>
</html>`);
      w.document.close();
      w.focus();

      await waitForHtmlPdfCss(w.document);await waitForPrintAssets(w);
      setTimeout(()=>{w.focus();w.print();setTimeout(()=>frame.remove(),2500)},250);
      return;
    }

    // Fallback when preview is not currently open.
    if(!x){
      toast('Invoice preview is not available.',true);
      return;
    }

    const [{data:items,error:itemsError},{data:invoiceEvents,error:eventError},template]=await Promise.all([
      sb.from('invoice_items').select('*').eq('invoice_id',id),
      sb.from('invoice_events').select('*').eq('invoice_id',id).order('sort_order',{ascending:true}),
      loadInvoiceTemplate()
    ]);
    if(itemsError)throw itemsError;if(eventError)throw eventError;

    const p=state.parties.find(p=>p.id===x.party_id);
    const e=state.events.find(e=>e.id===x.event_id);
    const b=state.banks.find(b=>b.id===x.bank_id);
    const q=state.qr.find(q=>q.id===x.qr_id);
    const receivedAmount=(state.receipts||[])
      .filter(r=>r.invoice_id===id)
      .reduce((sum,r)=>sum+Number(r.received_amount||0),0);

    const rendered=buildInvoiceTemplateHtml(template,x,items,p,e,b,q,receivedAmount,invoiceEvents||[]);
    const doc=new DOMParser().parseFromString(rendered,'text/html');
    const styles=[...doc.querySelectorAll('style')].map(s=>s.outerHTML).join('');
    const page=doc.querySelector('.invoice-page');
    if(!page)throw new Error('Invalid invoice template: .invoice-page not found.');

    let frame=document.getElementById('invoicePrintFrame');if(frame)frame.remove();frame=document.createElement('iframe');frame.id='invoicePrintFrame';frame.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';document.body.appendChild(frame);const w=frame.contentWindow;
    w.document.open();
    w.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Invoice ${esc(x.invoice_no||'')}</title>
${styles}
${printFontLinks()}<link rel="stylesheet" href="css/htmlpdf.css">
</head>
<body>${page.outerHTML}</body>
</html>`);
    w.document.close();
    w.focus();

    await waitForHtmlPdfCss(w.document);await waitForPrintAssets(w);
    setTimeout(()=>{w.focus();w.print();setTimeout(()=>frame.remove(),2500)},250);
  }catch(err){
    console.error(err);
    toast('PDF generation failed: '+err.message,true);
  }
}
async function editInvoice(id){const x=state.invoices.find(i=>i.id===id);if(!x)return;const [{data:items,error},{data:events,eventError}]=await Promise.all([sb.from('invoice_items').select('*').eq('invoice_id',id),sb.from('invoice_events').select('*').eq('invoice_id',id).order('sort_order',{ascending:true})]);if(error||eventError)return toast((error||eventError).message,true);openInvoiceForm(x,null,null,null,events||[]);$('#invoiceItems').innerHTML=(items||[]).map(invoiceItemRow).join('')||invoiceItemRow();bindRows()}
async function deleteInvoice(id){if(!await confirmDelete('Delete this invoice?'))return;const {error}=await sb.from('invoices').delete().eq('id',id);if(error)return toast(error.message,true);toast('Invoice deleted');load()}
