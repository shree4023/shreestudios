function renderStudioBilling(c){
 c.innerHTML=`${head('DAILY WORK / BILLING','Studio Bill-Book',`<button class="masterbtn" onclick="openStudioBillForm()"><b>＋</b> New Studio Bill</button>`)}<div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>#</th><th>Bill No</th><th>Date</th><th>Client</th><th>Net Amount</th><th>Advance</th><th>Balance</th><th>Actions</th></tr></thead><tbody>${(state.dailyBills||[]).map(b=>{const p=state.parties.find(x=>x.id===b.party_id);return `<tr><td>#</td><td><b>${esc(b.bill_no)}</b></td><td>${esc(formatInvoiceDate(b.bill_date))}</td><td>${esc(p?.party_name||b.client_name||'—')}</td><td>${money(b.net_amount)}</td><td>${money(b.advance_amount)}</td><td><b>${money(b.balance_amount)}</b></td><td>
 <button class="viewbtn" onclick="viewStudioBill('${b.id}')">  👁  </button> <button class="editbtn" onclick="editStudioBill('${b.id}')">&#9998;</button> <button class="delbtn" onclick="deleteStudioBill('${b.id}')">&#10006;</button></td></tr>`}).join('')||'<tr><td colspan="7">No daily working bills yet. Create your first bill.</td></tr>'}</tbody></table></div></div>`;
}
function studioBillItemRow(v={}){const selected=state.items.find(i=>i.id===v.item_id);return `<div class="studio-bill-row"><div class="sb-item-picker"><input class="sb-item-name" type="text" list="sbItemMasterList" autocomplete="off" placeholder="Type / search item name" value="${esc(v.item_name||selected?.item_name||'')}" required><input class="sb-item" type="hidden" value="${esc(v.item_id||'')}"><button type="button" class="plus-btn" title="Add Item to Item Master" onclick="openItemFromDailyBill(this)">＋</button></div><input class="sb-qty" type="number" min="1" step="1" aria-label="Qty" value="${esc(v.qty??1)}" required><input class="sb-rate" type="number" min="0" step="1" aria-label="Rate" value="${esc(v.rate??selected?.rate??selected?.default_rate??0)}"><input class="sb-total" aria-label="Amount" readonly value="${Number(v.qty||1)*Number(v.rate||0)}"><button type="button" class="delbtn sb-remove" title="Remove item">×</button></div>`}
function openStudioBillForm(existing=null, existingItems=[]){
 const bx=existing||{};
 showModal(`<div class="invoice-form-shell"><div class="invoice-form-hero"><div> 
  <h2> Studio Bill-Book </h2> </div><div class="invoice-status-pill">● ${existing?'EDIT BILL':'NEW BILL'}</div></div><form id="studioBillForm" data-id="${esc(bx.id||'')}"><div class="invoice-section"><div class="invoice-section-head"><span>01</span><div><b>Client & Bill Details</b><small>Client details are selected from Client Master</small></div></div>
  <div class="form-grid three"><div class="field"><label>Bill No</label><input name="bill_no" value="${esc(bx.bill_no||'')}" placeholder="Auto generated" readonly></div>
   <div class="field"></div>
  <div class="field"><label>Bill Date</label><input name="bill_date" type="date" value="${esc(bx.bill_date||today())}" required></div>
    
  <div class="field"><label>Client Name</label><div class="with-plus"><input type="text" id="sbPartyName" name="client_name" list="sbClientMasterList" autocomplete="off" placeholder="Type / search client name" value="${esc(state.parties.find(p=>p.id===bx.party_id)?.party_name||bx.client_name||'')}" required><input type="hidden" name="party_id" id="sbParty" value="${esc(bx.party_id||'')}"><datalist id="sbClientMasterList">${state.parties.slice().sort((a,b)=>String(a.party_name).localeCompare(String(b.party_name))).map(p=>`<option value="${esc(p.party_name)}"></option>`).join('')}</datalist><button type="button" class="plus-btn" title="Add Client" onclick="openPartyFromDailyBill()">＋</button></div></div><div class="field"><label>Contact Number</label><input name="contact" id="sbContact" readonly></div><div class="field"><label>Address</label><input name="address" id="sbAddress" readonly></div></div></div><div class="invoice-section"><div class="invoice-section-head"><span>02</span><div><b>Work Items</b><small>Add multiple items from Item Master</small></div></div><div class="studio-bill-item-head"><span>Item Name</span><span>Qty</span><span>Rate (₹)</span><span>Amount (₹)</span><span></span></div><div id="studioBillItems">${studioBillItemRow()}</div><datalist id="sbItemMasterList">${state.items.slice().sort((a,b)=>String(a.item_name).localeCompare(String(b.item_name))).map(i=>`<option value="${esc(i.item_name)}"></option>`).join('')}</datalist><button type="button" class="btn outline-gold" id="addStudioBillItem">＋ Add Row</button></div><div class="invoice-section"><div class="invoice-section-head"><span>03</span><div><b>Payment Summary</b><small>Amounts update automatically</small></div></div><div class="studio-bill-summary-row"><div class="field"><label>Total Amount (₹)</label><input id="sbSubtotal" readonly value="0"></div><div class="field"><label>Discount (₹)</label><input name="discount_amount" id="sbDiscount" type="number" min="0" step="1" value="${esc(bx.discount_amount??0)}"></div><div class="field"><label>Advance (₹)</label><input name="advance_amount" id="sbAdvance" type="number" min="0" step="1" value="${esc(bx.advance_amount??0)}"></div><div class="field"><label>Remaining Amount (₹)</label><input id="sbBalance" readonly value="0"></div><div class="field"><label>Payment Mode</label><input name="payment_mode" list="studioBillPaymentModes" value="${esc(bx.payment_mode||'Cash')}" autocomplete="off"><datalist id="studioBillPaymentModes"><option value="Cash"><option value="UPI"><option value="Bank Transfer"><option value="Card"><option value="Other"></datalist></div></div><div class="field notes-single-line"><label>Notes</label><input type="text" name="notes" value="${esc(bx.notes||'')}" placeholder="Work details / payment note"></div></div><div class="toolbar invoice-actions"><button type="submit" class="btn gold" id="studioBillSubmit">${existing?'Update Bill & Generate A5 PDF':'Save Bill & Generate A5 PDF'}</button><button type="button" class="btn" onclick="closeModal()">Cancel</button></div></form></div>`);
 const form=$('#studioBillForm'),wrap=$('#studioBillItems');
 if(existingItems?.length)wrap.innerHTML=existingItems.map(studioBillItemRow).join('');else if(window.dailyBillDraft){const d=window.dailyBillDraft;window.dailyBillDraft=null;Object.entries(d.form||{}).forEach(([k,v])=>{const el=form.elements[k];if(el)el.value=v??''});if(d.items?.length)wrap.innerHTML=d.items.map(studioBillItemRow).join('');}
 const partyInput=$('#sbPartyName'),partyIdInput=$('#sbParty');
 const validateParty=()=>{const typed=partyInput.value.trim();const matches=state.parties.filter(p=>String(p.party_name||'').trim().toLocaleLowerCase()===typed.toLocaleLowerCase());const p=matches.length===1?matches[0]:null;partyIdInput.value=p?.id||'';$('#sbContact').value=p?.contact_number||'';$('#sbAddress').value=p?.address||'';partyInput.setCustomValidity(!typed?'Please enter a client name.':matches.length===0?'Client name not found in Client Master. Select a master name.':matches.length>1?'Duplicate client names found in Client Master. Make the name unique.':'');return !!p};
 partyInput.addEventListener('input',validateParty);partyInput.addEventListener('change',validateParty);partyInput.addEventListener('blur',validateParty);
 $('#addStudioBillItem').onclick=()=>{wrap.insertAdjacentHTML('beforeend',studioBillItemRow());bindStudioBillRows();wrap.lastElementChild?.querySelector('.sb-item-name')?.focus()};
 $('#sbDiscount').oninput=calcStudioBill;$('#sbAdvance').oninput=calcStudioBill;
 bindStudioBillRows();if(partyInput.value)validateParty();if(existing)$('#studioBillSubmit').textContent='Update Bill';form.onsubmit=saveStudioBill;
}
function bindStudioBillRows(){ $$('.studio-bill-row').forEach(r=>{const nameInput=r.querySelector('.sb-item-name'),idInput=r.querySelector('.sb-item'),rateInput=r.querySelector('.sb-rate');const validateItem=()=>{const typed=nameInput.value.trim();const previousId=idInput.value;const matches=state.items.filter(x=>String(x.item_name||'').trim().toLocaleLowerCase()===typed.toLocaleLowerCase());const it=matches.length===1?matches[0]:null;const nextId=it?.id||'';idInput.value=nextId;/* Apply master rate only when a different master item is selected. Never overwrite a manually entered rate while validating the same item or restoring a saved draft. */if(it&&nextId!==previousId){const masterRate=it.rate??it.default_rate??0;rateInput.value=Number(masterRate)}nameInput.setCustomValidity(!typed?'Please enter an item name.':matches.length===0?'Item name not found in Item Master. Select a master name.':matches.length>1?'Duplicate item names found in Item Master. Make the name unique.':'');calcStudioBill();return !!it};nameInput.addEventListener('input',validateItem);nameInput.addEventListener('change',validateItem);nameInput.addEventListener('blur',validateItem);if(nameInput.value)validateItem();['.sb-qty','.sb-rate'].forEach(sel=>r.querySelector(sel).oninput=calcStudioBill);r.querySelector('.sb-remove').onclick=()=>{if($$('.studio-bill-row').length>1)r.remove();calcStudioBill()}});calcStudioBill() }
function calcStudioBill(){let subtotal=0;$$('.studio-bill-row').forEach(r=>{const v=Number(r.querySelector('.sb-qty').value||0)*Number(r.querySelector('.sb-rate').value||0);subtotal+=v;r.querySelector('.sb-total').value=String(Math.round(v))});const discount=Math.max(0,Number($('#sbDiscount')?.value||0)),net=Math.max(0,subtotal-discount),advance=Math.max(0,Number($('#sbAdvance')?.value||0));if($('#sbSubtotal'))$('#sbSubtotal').value=String(Math.round(subtotal));if($('#sbBalance'))$('#sbBalance').value=String(Math.max(0,Math.round(net-advance)))}
function captureDailyBillDraft(){const form=$('#studioBillForm');if(!form)return null;const values={};new FormData(form).forEach((v,k)=>values[k]=v);return {form:values,items:$$('.studio-bill-row').map(r=>({item_id:r.querySelector('.sb-item').value,item_name:r.querySelector('.sb-item-name').value,qty:r.querySelector('.sb-qty').value,rate:r.querySelector('.sb-rate').value}))}}
function openPartyFromDailyBill(){window.dailyBillDraft=captureDailyBillDraft();openPartyForm(null,false,true)}
function openItemFromDailyBill(button){const draft=captureDailyBillDraft();draft.targetItemIndex=$$('.studio-bill-row').indexOf(button?.closest('.studio-bill-row'));window.dailyBillDraft=draft;openItemForm(null,false,true)}
function resumeDailyBillDraft(selectedPartyId=null,selectedItem=null){const d=window.dailyBillDraft||{form:{},items:[]};if(selectedPartyId)d.form.party_id=selectedPartyId;if(selectedItem){const idx=Number.isInteger(d.targetItemIndex)?d.targetItemIndex:-1;if(idx>=0&&d.items?.[idx]&&!d.items[idx].item_id){d.items[idx]={...d.items[idx],item_id:selectedItem,item_name:state.items.find(i=>i.id===selectedItem)?.item_name||'',rate:Number(state.items.find(i=>i.id===selectedItem)?.rate||state.items.find(i=>i.id===selectedItem)?.default_rate||0)}}else if(!(d.items||[]).some(it=>it.item_id===selectedItem&&Number(it.qty||1)===1&&Number(it.rate||0)===0)){d.items=[...(d.items||[]),{item_id:selectedItem,item_name:state.items.find(i=>i.id===selectedItem)?.item_name||'',qty:1,rate:Number(state.items.find(i=>i.id===selectedItem)?.rate||state.items.find(i=>i.id===selectedItem)?.default_rate||0)}]}}delete d.targetItemIndex;window.dailyBillDraft=d;closeModal();requestAnimationFrame(()=>openStudioBillForm());}
async function saveStudioBill(e){e.preventDefault();const form=e.currentTarget,editingId=form.dataset.id||'';const btn=$('#studioBillSubmit');btn.disabled=true;try{const f=new FormData(e.target),rows=[];let subtotal=0;const clientName=$('#sbPartyName');const partyMatches=state.parties.filter(p=>String(p.party_name||'').trim().toLocaleLowerCase()===clientName.value.trim().toLocaleLowerCase());if(partyMatches.length!==1||partyMatches[0].id!==f.get('party_id'))throw new Error('Please select a valid Client Name from Client Master.');$$('.studio-bill-row').forEach(r=>{const id=r.querySelector('.sb-item').value;const typedItem=r.querySelector('.sb-item-name').value.trim();const itemMatches=state.items.filter(i=>String(i.item_name||'').trim().toLocaleLowerCase()===typedItem.toLocaleLowerCase());if(itemMatches.length!==1||itemMatches[0].id!==id)throw new Error('Please select a valid Item Name from Item Master for every row.');const item=state.items.find(i=>i.id===id),qty=Number(r.querySelector('.sb-qty').value||0),rate=Number(r.querySelector('.sb-rate').value||0);if(qty<=0)throw new Error('Quantity must be greater than zero.');const amount=Math.round(qty*rate);rows.push({item_id:id,item_name:item?.item_name||'',qty,rate:Math.round(rate),amount});subtotal+=amount});if(!rows.length)throw new Error('Please add at least one item.');const discount=Math.round(Number(f.get('discount_amount')||0)),advance=Math.round(Number(f.get('advance_amount')||0)),net=Math.max(0,Math.round(subtotal-discount));if(discount>subtotal)throw new Error('Discount cannot exceed subtotal.');if(advance>net)throw new Error('Advance cannot exceed net amount.');let billNo=String(f.get('bill_no')||'').trim();if(!billNo){const prefix='SS-'+today().slice(0,4)+'-';const {data,error}=await sb.from('studio_daily_bills').select('bill_no').like('bill_no',prefix+'%').order('bill_no',{ascending:false}).limit(100);if(error)throw error;let max=0;(data||[]).forEach(x=>{const m=x.bill_no.match(/-(\d+)$/);if(m)max=Math.max(max,+m[1])});billNo=prefix+String(max+1).padStart(3,'0')}
const party=state.parties.find(p=>p.id===f.get('party_id'));const row={bill_no:billNo,bill_date:f.get('bill_date'),party_id:f.get('party_id'),client_name:party?.party_name||'',contact_number:party?.contact_number||'',address:party?.address||'',subtotal_amount:Math.round(subtotal),discount_amount:discount,net_amount:net,advance_amount:advance,balance_amount:Math.max(0,Math.round(net-advance)),payment_mode:f.get('payment_mode'),notes:f.get('notes')||''};const saved=editingId?await sb.from('studio_daily_bills').update(row).eq('id',editingId).select().single():await sb.from('studio_daily_bills').insert(row).select().single();if(saved.error)throw saved.error;if(editingId){const del=await sb.from('studio_daily_bill_items').delete().eq('bill_id',editingId);if(del.error)throw del.error}const ins=await sb.from('studio_daily_bill_items').insert(rows.map(x=>({...x,bill_id:saved.data.id})));if(ins.error)throw ins.error;await window.logActivity?.(editingId?'Updated Studio Bill':'Created Studio Bill','Studio Bill',editingId||saved.data?.id,billNo);closeModal();await load('studio_billing');toast(editingId?'Daily bill updated':'Daily bill saved');await viewStudioBill(saved.data.id)}catch(err){console.error(err);toast('Daily bill save failed: '+err.message,true)}finally{btn.disabled=false}}
async function getDailyBillData(id){const {data:b,error}=await sb.from('studio_daily_bills').select('*').eq('id',id).single();if(error)throw error;const {data:items,error:ie}=await sb.from('studio_daily_bill_items').select('*').eq('bill_id',id);if(ie)throw ie;return {b,items,party:state.parties.find(p=>p.id===b.party_id)}}
function dailyBillMarkup(b,items,party){
  const studio=state.settings||{};
  const studioName=studio.studio_name||studio.display_name||'SHREE STUDIO';
  //const studioPhone=[studio.primary_phone,studio.secondary_phone].filter(Boolean).join(' / ');
  const studioPhone=studio.primary_phone||'';
    const studioPhone1=studio.secondary_phone||'';
  const studioEmail=studio.email||'';
  const studioAddress=studio.office_address||'';
  const logo=studio.logo_url||'';
  const signature=studio.signature_url||'';
  const activeQr=(state.qr||[]).find(q=>q.active!==false&&q.qr_image_url)||null;
  const upiId=activeQr?.upi_id||'9021894790@ybl';
  const qrUrl=activeQr?.qr_image_url||('https://api.qrserver.com/v1/create-qr-code/?size=180x180&data='+encodeURIComponent('upi://pay?pa='+upiId+'&pn='+studioName));
  const total=Number(b.subtotal_amount||0);
  const discount=Number(b.discount_amount||0);
  const advance=Number(b.advance_amount||0);
  const balance=Number(b.balance_amount||0);
  const itemRows=(items||[]).map((it,i)=>`<tr><td>${i+1}</td><td><b>${esc(it.item_name||'')}</b></td><td class="num">${esc(it.qty??'')}</td><td class="num">${money(it.rate)}</td><td class="num">${money(it.amount)}</td></tr>`).join('');
  const logoHtml=logo?`<img class="studio-logo" src="${esc(logo)}" alt="Studio Logo">`:'<div class="studio-logo-placeholder">SS</div>';
  const signatureHtml=signature?`<img class="signature-image" src="${esc(signature)}" alt="Authorized Signature">`:'';
  return `<div class="sheet">
    <div class="brand-header">
      <div class="brand-left">${logoHtml}<div class="brand-copy"><h1>${esc(studioName)}</h1><div class="tagline">Photography & Film’s </div></div></div>
      <div class="brand-contact"><div><b>Mob:</b> ${esc(studioPhone||'—')}</div>
      <div><b>Mob:</b> ${esc(studioPhone1||'—')}</div>
      <div><b>Email:</b> ${esc(studioEmail||'—')}</div></div>
    </div>
    <div class="address-bar"><b>STUDIO :</b> ${esc(studioAddress||'—')}</div>
    
    <div class="meta">
      <div class="box"><div class="box-title">CLIENT INFORMATION</div><b>${esc(party?.party_name||b.client_name||'')}</b><br><span>Mobile:</span> ${esc(b.contact_number||'—')}<br><span>Address:</span> ${esc(b.address||'—')}</div>
      <div class="box">
        <div class="box-title">STUDIO BILL-BOOK</div>
        <span>Bill No. :</span> <b>${esc(b.bill_no||'')}</b><br>
        <span>Bill Date :</span> <b>${esc(formatInvoiceDate(b.bill_date))}</b><br>
        <span>Payment Mode:</span> <b>${esc(b.payment_mode||'—')}</b><br></div>
    </div>
    <table class="bill-table"><thead><tr><th>#</th><th>ITEM / DESCRIPTION</th><th class="num">QTY</th><th class="num">RATE (₹)</th><th class="num">AMOUNT (₹)</th></tr></thead><tbody>${itemRows||'<tr><td colspan="5" style="text-align:center">No items</td></tr>'}</tbody></table>
  <div class="lower-grid">
  <div>
    <div class="panel terms-panel">
      <div class="panel-title">TERMS & CONDITIONS</div>
      <ol>
        <li>Booking advance is required to confirm work.</li>
        <li>Final photos/videos delivery as agreed with the client.</li>
        <li>Please keep this bill for your records.</li>
      </ol>
    </div>
    <div class="panel payment-panel">
      <div class="panel-title">SCAN TO PAY</div>
      <div class="payment-content"><img class="upi-qr" src="${esc(qrUrl)}" alt="UPI QR Code">
        <div><b>UPI ID</b><br>${esc(upiId)}<br><small>Scan using any UPI app</small></div>
      </div>
    </div>
  </div>
  <div>
  <div class="summary panel">
    <div class="panel-title">PAYMENT SUMMARY</div>
    <div><span>Subtotal :</span><b>${money(total)}</b></div>
    <div><span>Discount :</span><b>${money(discount)}</b></div>
    <div><span>Advance :</span><b>${money(advance)}</b></div>
    <div class="balance"><span>Balance Due</span><b>${money(balance)}</b></div>
  </div>
  <div class="signature-area">${signatureHtml} <br>
    <div class="signature-line"></div> <b>AUTHORISED SIGNATORY</b><span>${esc(studioName)}</span>
  </div>
  </div>
</div>
 
     
    <div class="footer-bar">Thank you for choosing <b>${esc(studioName)}</b> </div>
  </div>`;
}
async function viewStudioBill(id){try{const {b,items,party}=await getDailyBillData(id);const markup=dailyBillMarkup(b,items,party);showModal(`<div class="daily-bill-preview"><div class="toolbar" style="justify-content:flex-end;margin-bottom:12px"><button class="btn gold" title="Print Studio Bill" onclick="printStudioBill('${id}')">🖨️ Print</button><button class="btn" id="studioBillSharePdfBtn" disabled onclick="shareStudioBill('${id}')">Preparing PDF…</button><button class="btn" onclick="closeModal()">Close</button></div><div id="dailyBillPreviewStyles"><link rel="stylesheet" href="css/htmlpdf.css"></div><div id="dailyBillPreview">${markup}</div></div>`);window.studioBillPdfCache=window.studioBillPdfCache||{};prepareStudioBillPdf(id).then(file=>{window.studioBillPdfCache[id]=file;const btn=document.getElementById('studioBillSharePdfBtn');if(btn){btn.disabled=false;btn.textContent='Share PDF';}}).catch(err=>{console.error('Studio Bill PDF pre-build failed:',err);const btn=document.getElementById('studioBillSharePdfBtn');if(btn){btn.disabled=true;btn.textContent='PDF Failed';}toast('Studio Bill PDF तयार झाले नाही. Preview पुन्हा उघडा आणि प्रयत्न करा.',true);})}catch(err){toast('Bill preview failed: '+err.message,true)}}
async function printStudioBill(id){
  try{
    const {b,items,party}=await getDailyBillData(id);
    let frame=document.getElementById('dailyBillPrintFrame');
    if(frame)frame.remove();
    frame=document.createElement('iframe');
    frame.id='dailyBillPrintFrame';
    frame.style.cssText='position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    document.body.appendChild(frame);
    const w=frame.contentWindow;
    w.document.open();
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(b.bill_no)}</title>${printFontLinks()}<link rel="stylesheet" href="css/htmlpdf.css"></head><body>${dailyBillMarkup(b,items,party)}</body></html>`);
    w.document.close();
    await waitForHtmlPdfCss(w.document);await waitForPrintAssets(w);
    setTimeout(()=>{w.focus();w.print();setTimeout(()=>frame.remove(),2500)},250);
  }catch(err){console.error(err);toast('PDF generation failed: '+err.message,true)}
}
async function prepareStudioBillPdf(id){
  const {b,items,party}=await getDailyBillData(id);
  const loadLib=()=>new Promise((resolve,reject)=>{if(window.html2pdf)return resolve();const sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';sc.onload=resolve;sc.onerror=()=>reject(new Error('PDF library could not load. Check internet connection.'));document.head.appendChild(sc)});
  await loadLib();const holder=document.createElement('div');holder.innerHTML=`<link rel="stylesheet" href="css/htmlpdf.css">${dailyBillMarkup(b,items,party)}`;holder.style.cssText='position:fixed;left:-10000px;top:0;background:#fff;width:148mm;min-height:210mm';document.body.appendChild(holder);
  try{await waitForHtmlPdfCss(holder);const target=holder.querySelector('.sheet');if(!target)throw new Error('Studio Bill PDF layout not found.');const images=[...target.querySelectorAll('img')];await Promise.all(images.map(img=>new Promise(resolve=>{if(img.complete)return resolve();img.onload=resolve;img.onerror=resolve;setTimeout(resolve,5000)})));const blob=await window.html2pdf().set({margin:0,filename:`${b.bill_no}.pdf`,image:{type:'jpeg',quality:0.9},html2canvas:{scale:1.35,useCORS:true,backgroundColor:'#ffffff',logging:false},jsPDF:{unit:'mm',format:'a5',orientation:'portrait'}}).from(target).outputPdf('blob');if(blob.type!=='application/pdf'||blob.size<1000)throw new Error('Generated file is not a valid PDF.');return new File([blob],`${b.bill_no}.pdf`,{type:'application/pdf'});}finally{holder.remove()}
}
function shareStudioBill(id){
  const file=window.studioBillPdfCache?.[id];if(!file)return toast('Studio Bill PDF तयार होत आहे. कृपया काही सेकंदांनी पुन्हा Share PDF क्लिक करा.',true);
  if(file.type!=='application/pdf'||!file.name.toLowerCase().endsWith('.pdf'))return toast('PDF file तयार झाली नाही. पुन्हा Preview उघडा.',true);
  const b=state.dailyBills.find(v=>v.id===id),party=state.parties.find(v=>v.id===b?.party_id),phone=waPhone(party),message=`Namaskar ${party?.party_name||b?.client_name||'Customer'},\nSHREE STUDIO कडून Studio Bill ${b?.bill_no||''}.\nTotal: ${money(b?.net_amount)}\nBalance: ${money(b?.balance_amount)}\nकृपया जोडलेली Studio Bill PDF पहा.\n— SHREE STUDIO`;
  if(navigator.share&&navigator.canShare?.({files:[file]})){try{navigator.share({files:[file],title:`Studio Bill ${b?.bill_no||''}`,text:message}).then(()=>toast('Studio Bill PDF share झाली.')).catch(err=>{if(err?.name!=='AbortError'){console.warn(err);downloadStudioBillPdfFallback(file,phone,message)}});return}catch(err){console.warn('Native PDF share unavailable:',err)}}
  downloadStudioBillPdfFallback(file,phone,message);
}
function downloadStudioBillPdfFallback(file,phone,message){try{const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);if(phone)window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message+'\n\nPDF download झाली आहे. कृपया WhatsApp मध्ये PDF attach करा.')}`,'_blank','noopener,noreferrer');toast(phone?'Studio Bill PDF download झाली. WhatsApp chat उघडली; PDF attach करा.':'Studio Bill PDF download झाली.');}catch(err){console.error(err);toast('PDF share failed: '+err.message,true)}}
async function editStudioBill(id){try{const {b,items}=await getDailyBillData(id);openStudioBillForm(b,items.map(it=>({item_id:it.item_id,qty:it.qty,rate:it.rate})))}catch(err){toast('Could not open bill for editing: '+err.message,true)}}
async function deleteStudioBill(id){if(!await confirmDelete('Delete this daily working bill?'))return;const {error}=await sb.from('studio_daily_bills').delete().eq('id',id);if(error){toast(error.message,true);return}toast('Bill deleted');await load()}


window.renderStudioBilling=renderStudioBilling;
