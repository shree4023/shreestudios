
const {createClient}=window.supabase;
const sb=createClient(window.SUPABASE_CONFIG.url,window.SUPABASE_CONFIG.publishableKey);
window.shreeSB=sb;
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let invoiceDraft=null;
const state={page:'dashboard',parties:[],items:[],banks:[],qr:[],events:[],quotations:[],invoices:[],receipts:[],photos:[],photoServices:[],banners:[],teasers:[],packages:[],enquiries:[],reviews:[],availability:[],expenses:[],expenseLoadError:null,dailyBills:[],dailyCollections:[],settings:null};
window.shreeState=state;
try{document.documentElement.lang='en-GB'}catch(e){}
const today=()=>new Date().toISOString().slice(0,10);
function enableDatePicker(el){if(!el)return;el.addEventListener('click',()=>{try{el.showPicker?.()}catch(_){}})}
function toast(msg,error=false){
  let text=String(msg??'');
  if(error){
    const lower=text.toLowerCase();
    if(lower.includes('row-level security')||lower.includes('permission denied'))text='You do not have permission to perform this action.';
    else if(lower.includes('duplicate key')||lower.includes('unique constraint'))text='This record already exists. Please use a different value.';
    else if(lower.includes('foreign key'))text='This record is linked to another record and cannot be changed this way.';
    else if(lower.includes('schema cache')||lower.includes('does not exist'))text='Database schema is not up to date. Please run the latest SHREE STUDIO migration in Supabase.';
    else if(lower.includes('null value in column'))text='A required field is missing. Please check the form and try again.';
    else if(lower.includes('invalid input syntax'))text='One of the entered values has an invalid format.';
  }
  const d=document.createElement('div');d.className='toast'+(error?' error':'');d.textContent=text;document.body.appendChild(d);setTimeout(()=>d.remove(),3600)
}
function esc(v=''){return String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]))}
function money(v){return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0,minimumFractionDigits:0}).format(Math.round(Number(v||0)))}
function dbErrorMessage(err,fallback='Something went wrong. Please try again.') {
  if(!err) return fallback;
  const code=String(err.code||'');
  const msg=String(err.message||'').toLowerCase();
  if(code==='23505'||msg.includes('duplicate key')) return 'This record already exists. Please use a different number or name.';
  if(code==='23503'||msg.includes('foreign key')) return 'This record is linked to another record and cannot be changed this way.';
  if(code==='42501'||msg.includes('permission denied')||msg.includes('row-level security')) return 'You do not have permission to perform this action.';
  if(code==='23514') return 'Some entered values are not valid. Please check the form.';
  return String(err.message||fallback);
}
function validateDateRange(start,end){ if(start&&end&&end<start) throw new Error('End date cannot be before Start date.'); }
function validatePositiveAmount(v,label='Amount'){ const n=Number(v); if(!Number.isFinite(n)||n<0) throw new Error(`${label} must be zero or greater.`); return Math.round(n); }
function validateMobile(v,label='Mobile'){const n=String(v||'').replace(/\D/g,'');if(n&&n.length!==10)throw new Error(`${label} must contain exactly 10 digits.`);return n}
async function validateImageFile(file,{maxMB=8,minWidth=800,minHeight=600}={}){
  if(!file||!file.size)throw new Error('Please choose an image file.');
  const allowed=['image/jpeg','image/png','image/webp','image/avif'];
  if(!allowed.includes(file.type))throw new Error('Only JPG, PNG, WEBP or AVIF images are allowed.');
  if(file.size>maxMB*1024*1024)throw new Error(`Image size must be ${maxMB}MB or less.`);
  const url=URL.createObjectURL(file);
  try{const dim=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve({w:img.naturalWidth,h:img.naturalHeight});img.onerror=()=>reject(new Error('The selected image could not be read.'));img.src=url});if(dim.w<minWidth||dim.h<minHeight)throw new Error(`Image must be at least ${minWidth}×${minHeight}px.`);return true}finally{URL.revokeObjectURL(url)}
}
window.dbErrorMessage=dbErrorMessage;window.validatePositiveAmount=validatePositiveAmount;window.validateMobile=validateMobile;window.validateImageFile=validateImageFile;
// Open the native calendar whenever any date input is clicked, including dynamically-created forms.
document.addEventListener('click',e=>{const el=e.target.closest('input[type="date"]');if(el){try{el.showPicker?.()}catch(_){}}});
document.addEventListener('change',async e=>{const input=e.target.closest('input[type="file"]');const file=input?.files?.[0];if(!input||!file||!(input.accept||'').includes('image'))return;try{await validateImageFile(file,{maxMB:8,minWidth:200,minHeight:200})}catch(err){input.value='';toast(err.message,true)}});
function showModal(html){
  const modal=$('#modal'), body=$('#modalBody');
  if(!modal||!body){console.error('Invoice modal container is missing.');return false}
  body.innerHTML=html;
  modal.classList.remove('hidden');
  modal.setAttribute('aria-hidden','false');
  document.body.classList.add('modal-open');
  requestAnimationFrame(()=>body.querySelector('input,select,textarea,button')?.focus());
  return true;
}
function closeModal(){
  const modal=$('#modal'), body=$('#modalBody');
  if(modal){modal.classList.add('hidden');modal.setAttribute('aria-hidden','true')}
  if(body)body.innerHTML='';
  document.body.classList.remove('modal-open');
}

// Shared, accessible delete confirmation dialog. Returns true only after an explicit confirmation.
let activeDeleteConfirmation = null;
function confirmDelete(message='Are you sure you want to delete this item?', title='Delete this item?') {
  if (activeDeleteConfirmation) return Promise.resolve(false);
  return new Promise(resolve => {
    const overlay = document.createElement('div');
    overlay.className = 'delete-confirm-overlay';
    overlay.innerHTML = `
      <section class="delete-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="deleteConfirmTitle" aria-describedby="deleteConfirmMessage" tabindex="-1">
        <div class="delete-confirm-icon" aria-hidden="true"><span>!</span></div>
        <h2 id="deleteConfirmTitle"></h2>
        <p id="deleteConfirmMessage"></p>
        <div class="delete-confirm-actions">
          <button type="button" class="delete-confirm-cancel">Cancel</button>
          <button type="button" class="delete-confirm-yes">Yes, delete</button>
        </div>
      </section>`;
    const dialog = overlay.querySelector('.delete-confirm-dialog');
    overlay.querySelector('#deleteConfirmTitle').textContent = String(title || 'Delete this item?');
    overlay.querySelector('#deleteConfirmMessage').textContent = String(message || 'This action cannot be undone.');
    const cancelBtn = overlay.querySelector('.delete-confirm-cancel');
    const yesBtn = overlay.querySelector('.delete-confirm-yes');
    let settled = false;
    const previousFocus = document.activeElement;
    const finish = confirmed => {
      if (settled) return;
      settled = true;
      document.removeEventListener('keydown', onKeyDown, true);
      overlay.remove();
      document.body.classList.remove('delete-confirm-open');
      activeDeleteConfirmation = null;
      if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
      resolve(confirmed);
    };
    const onKeyDown = event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); finish(false); }
      else if (event.key === 'Tab') {
        event.preventDefault();
        (document.activeElement === yesBtn ? cancelBtn : yesBtn).focus();
      }
    };
    cancelBtn.addEventListener('click', () => finish(false));
    yesBtn.addEventListener('click', () => finish(true));
    overlay.addEventListener('click', event => { if (event.target === overlay) finish(false); });
    document.addEventListener('keydown', onKeyDown, true);
    document.body.appendChild(overlay);
    document.body.classList.add('delete-confirm-open');
    activeDeleteConfirmation = true;
    requestAnimationFrame(() => cancelBtn.focus());
  });
}
window.confirmDelete = confirmDelete;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#modal')?.classList.contains('hidden'))closeModal()});
$('#closeModal').onclick=closeModal;$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});

// Premium Supabase authentication: login, recovery, password update and session verification.
const authError = (el, message) => { if (el) el.textContent = message || ''; };
const authRedirectUrl = () => `${location.origin}${location.pathname}`;
function setAuthView(view) {
  ['login','forgot','reset'].forEach(name => {
    const form = document.getElementById(name === 'login' ? 'loginForm' : name === 'forgot' ? 'forgotForm' : 'resetForm');
    const heading = document.getElementById(name + 'Heading');
    form?.classList.toggle('hidden', name !== view);
    heading?.classList.toggle('hidden', name !== view);
  });
  authError($('#loginError'),'');
  if (view === 'forgot' && $('#resetEmail') && $('#loginEmail')) $('#resetEmail').value = $('#loginEmail').value.trim();
}
$('#togglePassword').onclick=()=>{const i=$('#loginPassword'),b=$('#togglePassword');const show=i.type==='password';i.type=show?'text':'password';b.classList.toggle('is-visible',show);b.setAttribute('aria-label',show?'Hide password':'Show password');};
document.querySelectorAll('[data-toggle]').forEach(btn=>btn.addEventListener('click',()=>{const input=document.getElementById(btn.dataset.toggle);if(input)input.type=input.type==='password'?'text':'password';}));
$('#loginPassword').addEventListener('keyup',e=>{$('#capsHint').textContent=e.getModifierState&&e.getModifierState('CapsLock')?'Caps Lock is on.':''});
const remembered=localStorage.getItem('shree_admin_email');if(remembered){$('#loginEmail').value=remembered;$('#rememberEmail').checked=true;}
$('#forgotPassword').onclick=()=>setAuthView('forgot');
$('#backToLogin').onclick=()=>setAuthView('login');
$('#forgotForm').addEventListener('submit',async e=>{
  e.preventDefault();const btn=e.submitter,email=$('#resetEmail').value.trim();btn.disabled=true;btn.querySelector('span').textContent='SENDING…';authError($('#forgotMessage'),'');
  try{const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:authRedirectUrl()});if(error)throw error;$('#forgotMessage').textContent='If this email is registered, a password reset link has been sent. Please check your inbox and spam folder.';$('#forgotMessage').className='auth-message success';}
  catch(err){$('#forgotMessage').textContent=err.message||'Unable to send reset email. Please try again.';$('#forgotMessage').className='auth-message error';}
  finally{btn.disabled=false;btn.querySelector('span').textContent='SEND RESET LINK';}
});
$('#loginForm').addEventListener('submit',async e=>{
  e.preventDefault();const email=$('#loginEmail').value.trim(),password=$('#loginPassword').value,btn=e.submitter;btn.disabled=true;btn.querySelector('span').textContent='VERIFYING…';authError($('#loginError'),'');
  try{const {data,error}=await sb.auth.signInWithPassword({email,password});if(error)throw error;const {data:verified,error:verifyError}=await sb.auth.getUser();if(verifyError||!verified?.user)throw verifyError||new Error('Your session could not be verified. Please sign in again.');if($('#rememberEmail').checked)localStorage.setItem('shree_admin_email',email);else localStorage.removeItem('shree_admin_email');await startApp(verified.user);}
  catch(err){authError($('#loginError'),err.message||'Unable to sign in. Please check your credentials.');}
  finally{btn.disabled=false;btn.querySelector('span').textContent='LOGIN TO DASHBOARD';}
});
$('#resetForm').addEventListener('submit',async e=>{
  e.preventDefault();const password=$('#newPassword').value,confirm=$('#confirmPassword').value,btn=e.submitter;authError($('#resetMessage'),'');
  if(password.length<8){authError($('#resetMessage'),'Password must contain at least 8 characters.');return;}
  if(password!==confirm){authError($('#resetMessage'),'New password and confirmation do not match.');return;}
  btn.disabled=true;btn.querySelector('span').textContent='UPDATING…';
  try{const {data:sessionData,error:sessionError}=await sb.auth.getSession();if(sessionError)throw sessionError;if(!sessionData.session)throw new Error('This reset link is invalid or has expired. Request a new reset link.');const {data,error}=await sb.auth.getUser();if(error||!data?.user)throw error||new Error('Reset session expired. Request a new link.');const {error:updateError}=await sb.auth.updateUser({password});if(updateError)throw updateError;$('#resetMessage').textContent='Password updated successfully. Opening your dashboard…';$('#resetMessage').className='auth-message success';await startApp(data.user);}
  catch(err){$('#resetMessage').textContent=/expired|invalid|token|session/i.test(err.message||'')?'This reset link is invalid or has expired. Please request a new reset link.':(err.message||'Unable to update password.');$('#resetMessage').className='auth-message error';}
  finally{btn.disabled=false;btn.querySelector('span').textContent='UPDATE PASSWORD';}
});
(async()=>{try{const {error}=await sb.from('website_settings').select('id').limit(1);const badge=$('#loginConnection');if(badge){badge.textContent=error?'SUPABASE CHECK REQUIRED':'SUPABASE CONNECTED';badge.classList.toggle('bad',!!error)}}catch(_){}})();
// Detect Supabase recovery callback and expired/invalid recovery URLs.
(async()=>{
  const params=new URLSearchParams(location.search),hash=new URLSearchParams(location.hash.replace(/^#/, ''));
  const hasRecovery=params.get('type')==='recovery'||hash.get('type')==='recovery'||location.hash.includes('error=');
  if(hasRecovery){
    try{const {data,error}=await sb.auth.getSession();if(error||!data.session){setAuthView('forgot');$('#forgotMessage').textContent='This password reset link is invalid or has expired. Request a new link below.';$('#forgotMessage').className='auth-message error';}
    else setAuthView('reset');}
    catch(_){setAuthView('forgot');$('#forgotMessage').textContent='This reset link is invalid or has expired. Request a new one.';$('#forgotMessage').className='auth-message error';}
  }
})();
sb.auth.onAuthStateChange((event,session)=>{
  if(event==='SIGNED_OUT' && !$('#app').classList.contains('hidden')) location.reload();
  if(event==='PASSWORD_RECOVERY') setAuthView('reset');
});
$('#logoutBtn').onclick=async()=>{await sb.auth.signOut();location.reload()};
function openPublicWebsite(){
  const url=new URL('index.html',window.location.href).href;
  window.open(url,'_blank','noopener,noreferrer');
}
function updateTopbar(){
  const name=$('#adminName')?.textContent||'Admin';
  const page=state.page||'dashboard';
  const isDash=page==='dashboard';
  const hour=new Date().getHours();
  const greet=hour<12?'Good Morning':hour<17?'Good Afternoon':'Good Evening';
  const g=$('#topbarGreeting'),s=$('#topbarSubtext'),p=$('#topbarPage'),d=$('#topbarDate');
  if(g)g.textContent=isDash?`Welcome, ${name}!`:`${greet}, ${name}`;
  if(s)s.textContent=isDash?'Have a great day ahead.':'Shree Studio admin workspace';
  if(p)p.textContent=isDash?'SHREE STUDIO / ADMIN':page.replaceAll('_',' ').toUpperCase();
  if(d){const dt=new Date();d.innerHTML=`📅 <span>${formatEnquiryDate(dt.toISOString().slice(0,10))}</span>`}
}
function setMobileSidebar(open){
  const isOpen=!!open;
  document.body.classList.toggle('sidebar-mobile-open',isOpen);
  const button=$('#mobileMenuBtn');
  if(button){
    button.setAttribute('aria-expanded',String(isOpen));
    button.setAttribute('aria-label',isOpen?'Close menu':'Open menu');
    button.textContent=isOpen?'✕':'☰';
  }
  const sidebar=$('#sidebar');
  if(sidebar) sidebar.setAttribute('aria-hidden',String(!isOpen && window.matchMedia('(max-width: 900px)').matches));
}
function closeMobileSidebar(){setMobileSidebar(false)}
// Start with the drawer closed and keep its accessibility state in sync.
setMobileSidebar(false);
// Reliable page navigation for main-menu buttons. This also works if a menu
// click listener is interrupted by another UI component.
function goToPage(page){
  if(!page) return;
  state.page=page;
  $$('[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===page));
  closeMobileSidebar();
  try{renderPage()}catch(err){
    console.error('Navigation error:',err);
    toast(`Could not open ${String(page).replaceAll('_',' ')}: ${err.message||err}`,true);
  }
}
function initProfessionalNavigation(){
  $$('.parent').forEach(b=>{
    b.onclick=()=>{
      const box=$('#'+b.dataset.toggle);
      const open=!box.classList.contains('open');
      box.classList.toggle('open',open);
      b.setAttribute('aria-expanded',String(open));
    };
  });
  $$('[data-page]').forEach(b=>b.addEventListener('click',e=>{
    e.preventDefault();
    e.stopPropagation();
    goToPage(b.dataset.page);
  }));
  const toggle=$('#sidebarToggle');
  if(toggle) toggle.onclick=()=>{
    if(window.matchMedia('(max-width: 900px)').matches) setMobileSidebar(!document.body.classList.contains('sidebar-mobile-open'));
    else document.body.classList.toggle('sidebar-collapsed');
  };
  const mobile=$('#mobileMenuBtn');
  if(mobile) {
    // Use a single click handler and the same breakpoint as the CSS drawer.
    mobile.type='button';
    mobile.onclick=(event)=>{
      event.preventDefault();
      event.stopPropagation();
      const isMobile=window.innerWidth <= 900;
      if(isMobile) setMobileSidebar(!document.body.classList.contains('sidebar-mobile-open'));
      else document.body.classList.toggle('sidebar-collapsed');
    };
  }
  const overlay=$('#sidebarOverlay');
  if(overlay) overlay.onclick=(event)=>{event.preventDefault();closeMobileSidebar();};
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMobileSidebar()});
  window.addEventListener('resize',()=>{if(window.innerWidth>900)closeMobileSidebar()},{passive:true});
}
initProfessionalNavigation();

// Dashboard cards behave like professional shortcuts on desktop and mobile.
document.addEventListener('click',e=>{
  const card=e.target.closest('[data-dash-page]');
  if(!card || !document.body.contains(card)) return;
  const page=card.dataset.dashPage;
  const map={events:'calendar',enquiries:'enquiries',bookings:'calendar',collection:'receipts',revenue:'reports',pending:'receipts',outstanding:'receipts',profit:'reports'};
  if(map[page]){state.page=map[page];$$('[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===state.page));renderPage();}
});
document.addEventListener('keydown',e=>{
  if((e.key==='Enter'||e.key===' ') && e.target.closest('[data-dash-page]')){e.preventDefault();e.target.closest('[data-dash-page]').click();}
});

async function get(table,order='created_at',limit=null){
  let q=sb.from(table).select('*').order(order,{ascending:true});
  if(limit) q=q.limit(limit);
  const {data,error}=await q;
  if(error) throw error;
  return data||[];
}
const stateLoaders={
  parties:()=>get('parties'),items:()=>get('items'),banks:()=>get('banks'),qr:()=>get('qr_codes'),events:()=>get('events'),
  quotations:()=>get('quotations'),invoices:()=>get('invoices'),receipts:()=>get('receipts'),photos:()=>get('website_photos'),
  photoServices:()=>get('photo_service_master'),banners:()=>get('home_banners'),teasers:()=>get('teasers'),packages:()=>get('packages'),
  enquiries:()=>get('website_enquiries'),reviews:()=>get('client_reviews'),availability:async()=>{const r=await sb.from('blocked_dates').select('*').order('blocked_date',{ascending:true});if(r.error)throw r.error;return r.data||[]},
  expenses:async()=>{const r=await sb.from('expenses').select('*').order('expid',{ascending:true});if(r.error)throw r.error;return r.data||[]},
  settings:async()=>{const r=await sb.from('website_settings').select('*').limit(1).maybeSingle();if(r.error)throw r.error;return r.data||null},
  dailyBills:async()=>{const r=await sb.from('studio_daily_bills').select('*').order('bill_date',{ascending:false});if(r.error)throw r.error;return r.data||[]},
  dailyCollections:async()=>{const r=await sb.from('daily_collections').select('*').order('collection_date',{ascending:false});if(r.error)throw r.error;return r.data||[]}
};
const stateLoaded=new Set(), stateLoading=new Map();
async function ensureStateData(keys=[]){
  const unique=[...new Set(keys)].filter(Boolean), pending=[];
  for(const key of unique){
    if(stateLoaded.has(key)) continue;
    if(stateLoading.has(key)){pending.push(stateLoading.get(key));continue;}
    const loader=stateLoaders[key]; if(!loader) continue;
    const promise=Promise.resolve().then(loader).then(data=>{state[key]=data;stateLoaded.add(key);stateLoading.delete(key);return data}).catch(err=>{stateLoading.delete(key);throw err});
    stateLoading.set(key,promise);pending.push(promise);
  }
  await Promise.all(pending);
}
const pageData={
  dashboard:['parties','events','invoices','receipts','dailyBills','expenses','dailyCollections','enquiries','settings'],
  reports:['parties','events','invoices','receipts','dailyBills','expenses'],calendar:['parties','events','invoices','enquiries'],
  studio_billing:['parties','items','dailyBills','receipts'],invoices:['parties','items','banks','qr','events','invoices','receipts','settings'],
  quotations:['parties','items','events','quotations','qr','settings'],receipts:['parties','invoices','dailyBills','receipts','settings'],
  parties:['parties'],items:['items'],banks:['banks'],qr:['qr'],events:['events'],photos:['photos','events','photoServices'],photo_services:['photoServices'],
  banners:['banners'],teasers:['teasers'],packages:['packages'],enquiries:['enquiries'],reviews:['reviews'],availability:['availability'],expenses:['expenses'],
  daily_collection:['dailyCollections'],settings:['settings']
};
let loadPromise=null;
async function load(page=state.page||'dashboard'){
  if(loadPromise)return loadPromise;
  loadPromise=(async()=>{try{for(const key of (pageData[page]||pageData.dashboard)) stateLoaded.delete(key); await ensureStateData(pageData[page]||pageData.dashboard);renderPage()}catch(e){console.error(e);toast(dbErrorMessage(e,'Unable to load this section.'),true)}finally{loadPromise=null}})();
  return loadPromise;
}
async function ensurePageData(page=state.page){try{await ensureStateData(pageData[page]||[]);return true}catch(e){console.error(e);toast(dbErrorMessage(e,'Unable to load this section.'),true);return false}}
async function startApp(user){const {data,error}=await sb.auth.getUser();if(error||!data?.user){await sb.auth.signOut();$('#authGate').classList.remove('hidden');$('#app').classList.add('hidden');return}user=data.user;$('#authGate').classList.add('hidden');$('#app').classList.remove('hidden');$('#adminEmail').textContent=user.email||'Administrator';$('#adminName').textContent=(user.user_metadata?.full_name||user.user_metadata?.name||'Admin');await load()}
function renderPage(){
  const title=state.page.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
  const c=$('#content');
  const map={dashboard:window.renderDashboard,shoot_management:window.renderShootManagement,reports:window.renderReports,calendar:window.renderCalendar,studio_billing:window.renderStudioBilling,parties:window.renderParties,items:window.renderItems,banks:window.renderBanks,qr:window.renderQR,events:window.renderEvents,quotations:window.renderQuotations,invoices:window.renderInvoices,receipts:window.renderReceipts,photos:window.renderPhotos,photo_services:window.renderPhotoServices,banners:window.renderBanners,teasers:window.renderTeasers,packages:window.renderPackages,enquiries:window.renderEnquiries,reviews:window.renderReviews,availability:window.renderAvailability,expenses:window.renderExpenses,daily_collection:window.renderDailyCollection,settings:window.renderSettings};
  const required=pageData[state.page]||[];
  if(required.some(k=>!stateLoaded.has(k))){
    c.innerHTML='<div class=\"card workspace-loading\"><div class=\"loading-spinner\"></div><h3>Loading workspace…</h3><p>Fetching only the data required for this section.</p></div>';
    ensurePageData(state.page).then(()=>renderPage()).catch(()=>{}); return;
  }
  const pageTitle=$('#pageTitle'); if(pageTitle) pageTitle.textContent=title;
  updateTopbar();
  const renderer=map[state.page]||window.renderDashboard;
  if(typeof renderer!=='function'){
    c.innerHTML='<div class="card workspace-error"><h3>Section could not be opened</h3><p>The required module for <b>'+esc(title)+'</b> is not loaded. Please refresh the page.</p></div>';
    console.error('[Shree Studio] Missing renderer:',state.page);
    return;
  }
  renderer(c);
}
