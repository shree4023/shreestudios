/* SHREE STUDIO PUBLIC WEBSITE — Supabase CMS connection
   Uses the same tables/columns as the Shree Studio admin dashboard.
   Services: photo_service_master + service photos from website_photos
   Portfolio: Event Master + portfolio photos from website_photos
   Home Banner: home_banners
   Website Settings: website_settings
   Packages: packages
   Booking Enquiries: website_enquiries
*/

const SUPABASE_URL = window.SHREE_SUPABASE_URL || window.SUPABASE_CONFIG?.url || '';
const SUPABASE_KEY = window.SHREE_SUPABASE_ANON_KEY || window.SUPABASE_CONFIG?.publishableKey || window.SUPABASE_CONFIG?.anonKey || '';
const ASSET_BUCKET = 'studio-assets';
let servicePhotoRecords = [];
const PLACEHOLDER_IMAGE = 'assets/shree-studio-logo.png'; // Local brand fallback; real portfolio imagery remains CMS-managed.

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const escapeHtml = (value = '') => String(value ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const imageUrl = value => value || PLACEHOLDER_IMAGE;

let allPackages = [];
let visiblePackages = [];
let packageIndex = 0;
let packageTimer = null;
let packagePaused = false;
let calendarDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let selectedDate = null;
let dynamicSettings = {};
let dynamicBanners = [];
let enquiryDates = new Set();
let allTeasers = [];
let teaserIndex = 0;
let teaserTimer = null;
let teaserPaused = false;
let allReviews = [];
const comparedPackages = new Set();

async function fetchSupabase(table, params = 'select=*') {
  if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error('Supabase configuration missing.');
  const url = `${SUPABASE_URL}/rest/v1/${table}?${params}`;
  const response = await fetch(url, {
    signal: (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(12000) : undefined,
    method: 'GET',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    cache: 'default'
  });
  if (!response.ok) {
    let detail = '';
    try { detail = await response.text(); } catch (_) {}
    throw new Error(`${table}: HTTP ${response.status}${detail ? ` — ${detail}` : ''}`);
  }
  return response.json();
}

function supabaseReady(){ return Boolean(SUPABASE_URL && SUPABASE_KEY); }
async function checkSupabaseConnection(){
  if(!supabaseReady()) return false;
  try{
    const response = await fetch(`${SUPABASE_URL}/rest/v1/website_settings?select=id&limit=1`, {
      method:'GET',
      headers:{ apikey:SUPABASE_KEY, Authorization:`Bearer ${SUPABASE_KEY}`, Accept:'application/json' },
      cache:'no-store'
    });
    if(!response.ok){
      console.warn('Shree Studio: Supabase connection/table check returned', response.status);
      return false;
    }
    return true;
  }catch(error){
    console.warn('Shree Studio: Supabase connection check failed:', error);
    return false;
  }
}
function dbErrorMessage(error){ return error?.message || String(error || 'Unknown database error'); }

async function insertSupabase(table, row) {
  if (!supabaseReady()) throw new Error('Supabase configuration missing.');
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
    method:'POST',
    signal: (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(15000) : undefined,
    headers:{
      apikey:SUPABASE_KEY,
      Authorization:`Bearer ${SUPABASE_KEY}`,
      'Content-Type':'application/json',
      Accept:'application/json',
      Prefer:'return=minimal'
    },
    body:JSON.stringify(row)
  });
  if (!response.ok) {
    let detail = '';
    try { detail = await response.text(); } catch (_) {}
    throw new Error(`${table}: HTTP ${response.status}${detail ? ` — ${detail}` : ''}`);
  }
  // Prefer return=minimal: Supabase may return an empty 204 body.
  // Never call response.json() blindly on an empty response.
  if (response.status === 204 || response.status === 205) return null;
  const contentType = response.headers.get('content-type') || '';
  const raw = await response.text();
  if (!raw.trim()) return null;
  if (contentType.includes('application/json')) {
    try { return JSON.parse(raw); }
    catch (_) { return null; }
  }
  return null;
}

function setupMenu(){
  const btn=$('.menu-btn'), nav=$('#mainNav');
  if(!btn||!nav)return;
  const close=()=>{nav.classList.remove('open');btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-label','Open navigation');btn.textContent='☰';};
  btn.addEventListener('click',()=>{
    const open=nav.classList.toggle('open');
    btn.setAttribute('aria-expanded',String(open));btn.setAttribute('aria-label',open?'Close navigation':'Open navigation');btn.textContent=open?'×':'☰';
    if(open) nav.querySelector('a')?.focus();
  });
  $$('a',nav).forEach(a=>a.addEventListener('click',close));
  document.addEventListener('click',e=>{if(!nav.contains(e.target)&&!btn.contains(e.target))close();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){close();btn.focus();}});
}

function setupHero(){
  const hero=$('#homeHero')||$('.hero'); if(!hero)return;
  const source=dynamicBanners.map(b=>({image:b.image_url,title:b.banner_title||'SHREE STUDIO',subtitle:b.sub_title||''}));
  if(!source.length)return;
  const slides=source.filter(x=>x.image);
  if(!slides.length)return;
  let i=0,timer,paused=false;
  const dotsWrap=$('.hero-dots',hero); const title=$('.hero-content h1',hero),copy=$('.hero-copy',hero);
  if(dotsWrap)dotsWrap.innerHTML=slides.map((_,n)=>`<button type="button" aria-label="Slide ${n+1}" class="${n===0?'on':''}"></button>`).join('');
  const dots=$$('.hero-dots button',hero);
  const show=n=>{
    i=(n+slides.length)%slides.length; const slide=slides[i];
    hero.classList.add('is-changing');
    const img=new Image(); img.onload=()=>{hero.style.backgroundImage=`linear-gradient(90deg,rgba(4,12,20,.86),rgba(4,12,20,.26)),url("${slide.image}")`;hero.classList.remove('is-changing')}; img.onerror=()=>hero.classList.remove('is-changing'); img.src=slide.image;
    if(title)title.innerHTML=escapeHtml(slide.title).replace(/\n/g,'<br>'); if(copy)copy.textContent=slide.subtitle||'';
    dots.forEach((d,x)=>d.classList.toggle('on',x===i));
  };
  const start=()=>{clearInterval(timer);if(!paused&&slides.length>1)timer=setInterval(()=>show(i+1),6000)};
  show(0);
  $('.hero-control.next')?.addEventListener('click',()=>{show(i+1);start()}); $('.hero-control.prev')?.addEventListener('click',()=>{show(i-1);start()});
  $('.hero-control.pause')?.addEventListener('click',e=>{paused=!paused;e.currentTarget.textContent=paused?'▶':'Ⅱ';start()});
  dots.forEach((d,x)=>d.addEventListener('click',()=>{show(x);start()})); start();
}

function setupReveal(){
  const els=$$('.reveal');
  if(!('IntersectionObserver'in window)){els.forEach(e=>e.classList.add('visible'));return;}
  const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');io.unobserve(e.target)}}),{threshold:.12});
  els.forEach(e=>io.observe(e));
}

function normaliseId(value){ return String(value ?? '').trim(); }
function localISODate(date){
  const y=date.getFullYear(),m=String(date.getMonth()+1).padStart(2,'0'),d=String(date.getDate()).padStart(2,'0');
  return `${y}-${m}-${d}`;
}
function normaliseCategory(value){
  const key=String(value||'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'');
  if(key.includes('prewedding')) return 'prewedding';
  if(key.includes('wedding')) return 'wedding';
  if(key.includes('portrait')) return 'portrait';
  return key || 'story';
}

function servicePhotoMap(photos){
  const map={};
  (photos||[]).forEach(p=>{
    const id=normaliseId(p.placement_id);
    if(!id || !p.image_url) return;
    // Keep the first active image for each service; the admin can upload
    // additional service images without breaking the service-to-photo link.
    if(!map[id]) map[id]=p.image_url;
  });
  return map;
}

function renderServices(items=[]){
  const grid=$('#servicesGrid');if(!grid)return;
  const list=items||[];
  grid.innerHTML=list.map((x,i)=>`<article class="service-card ${i===0?'service-feature':''} reveal" data-service-id="${escapeHtml(x.id||'')}" tabindex="0" role="button" aria-label="View ${escapeHtml(x.name||x.title||'service')} photos"><div class="service-image"><img src="${escapeHtml(imageUrl(x.image_url||x.image))}" alt="${escapeHtml(x.name||x.title||'Service')}" loading="lazy" decoding="async"><span class="service-view-hint">Explore gallery <b>↗</b></span></div><div class="service-body"><h3>${escapeHtml(x.name||x.title||'Service')}</h3><p>${escapeHtml(x.description||'')}</p><a href="#booking" data-service="${escapeHtml(x.name||x.title||'')}">Enquire →</a></div></article>`).join('');
  $$('.service-card').forEach(card=>{
    const open=()=>openServiceGallery(card.dataset.serviceId,card.querySelector('h3')?.textContent||'Service');
    card.addEventListener('click',e=>{if(e.target.closest('a'))return;open()});
    card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}});
  });
  $$('.service-body a[data-service]').forEach(a=>a.addEventListener('click',()=>{const type=$('input[name="event_type"]');if(type&&!type.value)type.value=a.dataset.service;}));
  setupReveal();
}

function openServiceGallery(serviceId,serviceName){
  const modal=$('#serviceGalleryModal'),grid=$('#serviceGalleryGrid');if(!modal||!grid)return;
  const photos=servicePhotoRecords.filter(p=>normaliseId(p.placement_id)===normaliseId(serviceId));
  $('#serviceGalleryTitle').textContent=serviceName;
  $('#serviceGalleryCount').textContent=`${photos.length} ${photos.length===1?'photograph':'photographs'} • Select a frame to preview`;
  grid.innerHTML=photos.length?photos.map((p,i)=>`<button class="service-gallery-tile gallery-tile lightbox-trigger" type="button" data-cat="service-${escapeHtml(normaliseId(serviceId))}" data-image="${escapeHtml(imageUrl(p.image_url))}" data-title="${escapeHtml(p.title||serviceName+' • '+(i+1))}" data-event="${escapeHtml(serviceName)}"><img src="${escapeHtml(imageUrl(p.image_url))}" alt="${escapeHtml(p.title||serviceName+' photograph')}" loading="lazy"><span>${escapeHtml(p.title||`${serviceName} • ${i+1}`)}</span></button>`).join(''):`<div class="service-gallery-empty"><span>✦</span><h3>New stories are coming soon</h3><p>There are no photos added to this service yet.</p></div>`;
  modal.classList.add('open');modal.setAttribute('aria-hidden','false');document.body.classList.add('service-gallery-open');
}
function closeServiceGallery(){const modal=$('#serviceGalleryModal');if(!modal)return;modal.classList.remove('open');modal.setAttribute('aria-hidden','true');document.body.classList.remove('service-gallery-open')}

function youtubeId(url=''){
  const value=String(url||'').trim();
  const m=value.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{6,})/i);
  return m?m[1]:'';
}
function teaserThumb(url=''){
  const id=youtubeId(url);
  return id?`https://img.youtube.com/vi/${id}/hqdefault.jpg`:PLACEHOLDER_IMAGE;
}
function renderTeasers(){
  const rail=$('#teaserRail'); if(!rail)return;
  const list=(allTeasers||[]).slice(0,6);
  const dots=$('#teaserDots');
  if(!list.length){
    rail.innerHTML='<div class="teaser-empty"><span class="eyebrow">WEDDING FILMS</span><h3>New films are coming soon.</h3><p>Featured wedding films will appear here.</p></div>';
    if(dots)dots.innerHTML=''; return;
  }
  rail.innerHTML=list.map((x,i)=>`<article class="film-card">
    <button type="button" class="film-thumb teaser-play-trigger" data-teaser-index="${i}" aria-label="Play ${escapeHtml(x.teaser_title||'Wedding film')}">
      <img src="${escapeHtml(teaserThumb(x.youtube_link))}" alt="${escapeHtml(x.teaser_title||'Wedding film')}" loading="lazy" decoding="async">
      <span class="film-shade"></span><span class="film-play">▶</span><span class="film-no">${String(i+1).padStart(2,'0')}</span>
    </button>
    <div class="film-copy"><span>WEDDING FILM • ${String(i+1).padStart(2,'0')}</span><h3>${escapeHtml(x.teaser_title||'Wedding Film')}</h3><button type="button" class="film-watch teaser-watch-btn" data-teaser-index="${i}">Watch Film ↗</button></div>
  </article>`).join('');
  $$('.teaser-play-trigger,.teaser-watch-btn',rail).forEach(b=>b.addEventListener('click',()=>openTeaserPlayer(list[Number(b.dataset.teaserIndex)])));
  if(dots)dots.innerHTML='';
}
function renderReviews(rows=[]){
  const grid=$('#reviewsGrid'); if(!grid)return;
  const list=(rows||[]).filter(x=>x && String(x.review||x.review_text||x.message||x.testimonial||x.content||x.feedback||x.description||'').trim()).slice(0,6);
  if(!list.length){grid.innerHTML='<div class="dynamic-empty"><strong>Client stories will appear here.</strong><br><span>Add reviews from Admin / Supabase.</span></div>';return;}
  grid.innerHTML=list.map((x,i)=>{
    const name=x.client_name||x.name||x.reviewer_name||x.customer_name||'Client';
    const text=x.review||x.review_text||x.message||x.testimonial||x.content||x.feedback||x.description||'';
    const event=x.event_type||x.event_name||x.event||'';
    const place=x.location||x.city||'';
    const rating=Math.max(1,Math.min(5,Number(x.rating||5)));
    const initials=name.split(/\s+/).filter(Boolean).slice(0,2).map(v=>v[0]).join('').toUpperCase()||'HC';
    const avatar=x.photo_url||x.image_url||x.avatar_url||x.client_photo||x.profile_image||'';
    return `<article class="client-story reveal"><div class="review-top"><div class="stars">${'★'.repeat(rating)}<span>${'★'.repeat(5-rating)}</span></div><small>${String(i+1).padStart(2,'0')}</small></div><blockquote>“${escapeHtml(text)}”</blockquote><div class="client"><span class="avatar">${avatar?`<img src="${escapeHtml(avatar)}" alt="${escapeHtml(name)}" loading="lazy">`:initials}</span><div><b>${escapeHtml(name)}</b><small>${escapeHtml([event,place].filter(Boolean).join(' • '))}</small></div></div></article>`;
  }).join('');
  setupReveal();
}

function openTeaserPlayer(teaser){
  const id=youtubeId(teaser?.youtube_link||'');
  if(!id){alert('This teaser does not have a valid YouTube link.');return;}
  const modal=$('#videoModal'),frame=$('#teaserPlayer'),title=$('#videoModalTitle');
  if(!modal||!frame)return;
  frame.src=`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`;
  if(title)title.textContent=teaser?.teaser_title||'Shree Studio Teaser';
  modal.classList.add('open');modal.setAttribute('aria-hidden','false');document.body.classList.add('video-open');
}
function closeTeaserPlayer(){
  const modal=$('#videoModal'),frame=$('#teaserPlayer');
  if(frame)frame.src='';
  if(modal){modal.classList.remove('open');modal.setAttribute('aria-hidden','true');}
  document.body.classList.remove('video-open');
}
function setupTeaserPlayer(){
  $('#videoModalClose')?.addEventListener('click',closeTeaserPlayer);
  $$('.video-modal [data-video-close]').forEach(x=>x.addEventListener('click',closeTeaserPlayer));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeTeaserPlayer()});
}

function updateTeaserView(total){
  if(!total)return;
  $$('.teaser-card').forEach((card,i)=>{card.classList.toggle('active',i===teaserIndex);card.style.display=i===teaserIndex?'grid':'none';});
}
function restartTeaserRotation(){
  clearInterval(teaserTimer);
  if(!teaserPaused&&allTeasers.length>1) teaserTimer=setInterval(()=>{teaserIndex=(teaserIndex+1)%allTeasers.length;renderTeasers()},5000);
}
function setupTeaserCarousel(){
  $('#teaserPrev')?.addEventListener('click',()=>{if(!allTeasers.length)return;teaserIndex=(teaserIndex-1+allTeasers.length)%allTeasers.length;renderTeasers();restartTeaserRotation()});
  $('#teaserNext')?.addEventListener('click',()=>{if(!allTeasers.length)return;teaserIndex=(teaserIndex+1)%allTeasers.length;renderTeasers();restartTeaserRotation()});
  $('#teaserPause')?.addEventListener('click',e=>{teaserPaused=!teaserPaused;e.currentTarget.textContent=teaserPaused?'▶ Play':'Ⅱ Pause';restartTeaserRotation()});
}

function normaliseEventType(value){
  return String(value||'').trim().toLowerCase().replace(/&/g,'and').replace(/[_\s]+/g,'-').replace(/[^a-z0-9-]/g,'').replace(/-+/g,'-').replace(/^-|-$/g,'');
}
function normalisePackage(x){
  const eventType=String(x.event_type||'').split(',').map(normaliseEventType).filter(Boolean);
  let rawTypes=x.event_types;
  if(typeof rawTypes==='string'){try{rawTypes=JSON.parse(rawTypes)}catch(_){rawTypes=rawTypes.split(',')}}
  const eventTypes=Array.isArray(rawTypes)?rawTypes.flatMap(v=>String(v||'').split(',').map(normaliseEventType)).filter(Boolean):[...eventType];
  eventType.forEach(v=>{if(v&&!eventTypes.includes(v))eventTypes.push(v)});
  let features=x.features;
  if(typeof features==='string'){try{features=JSON.parse(features)}catch(_){features=features.split('|').map(v=>v.trim()).filter(Boolean)}}
  if(!Array.isArray(features))features=[];
  return {...x,event_types:eventTypes,features};
}

function renderPackageCard(x,i){
  const popular=String(x.badge||'').toLowerCase().includes('popular');
  const title=x.package_name||x.title||'Package';
  return `<article class="price-card ${popular?'featured':''} reveal"><${popular?'label':'span'}>${popular?'MOST POPULAR':''}</${popular?'label':'span'}><div class="package-top"><span class="price-number">${String(i+1).padStart(2,'0')}</span><span class="package-type">${escapeHtml(x.badge||'COLLECTION')}</span></div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(x.subtitle||x.description||'Tailored coverage for your celebration')}</p><div class="package-best">${escapeHtml(x.event_type||'Tailored to your event')}</div><strong>${escapeHtml(x.price_text||x.price||'Custom')}</strong><ul>${x.features.map(f=>`<li>${escapeHtml(f)}</li>`).join('')}</ul><a class="btn ${popular?'btn-gold':'btn-outline navy-btn'}" href="#booking" data-package="${escapeHtml(title)}">${title.toLowerCase()==='custom'?'Build My Package':'Choose Package'} <span>→</span></a><button type="button" class="compare-package-btn" data-compare-package="${escapeHtml(title)}" aria-pressed="${comparedPackages.has(String(title))}">${comparedPackages.has(String(title))?'✓ Added to compare':'＋ Compare'}</button></article>`;
}
function getPackageWindow(){
  if(visiblePackages.length<=3)return visiblePackages;
  const out=[];for(let i=0;i<3;i++)out.push(visiblePackages[(packageIndex+i)%visiblePackages.length]);return out;
}
function syncPackageSelect(){
  const select=$('select[name="package"]');
  if(!select)return;
  const current=select.value;
  const regular=allPackages.filter(x=>!['custom','custom package'].includes(String(x.package_name||x.title||'').trim().toLowerCase()));
  const options=regular.map(x=>{const n=x.package_name||x.title;return `<option value="${escapeHtml(n)}">${escapeHtml(n)}${x.price_text?' — '+escapeHtml(x.price_text):''}</option>`}).join('');
  // Always keep the custom request as the final option, even when CMS packages change.
  select.innerHTML='<option value="">Select package</option>'+options+'<option value="Custom Package">Custom Package — Let’s discuss</option>';
  if(current)select.value=current;
}
function renderPackages(){
  const grid=$('#packagesGrid');if(!grid)return;
  const packageWindow=getPackageWindow();
  grid.innerHTML=packageWindow.length?packageWindow.map((x,i)=>renderPackageCard(x,i)).join(''):(visiblePackages.length===0?'<div class="dynamic-empty package-no-results" role="status"><strong>No packages found for this event.</strong><br><span>Please choose another event type or contact SHREE STUDIO for a custom package.</span></div>':'<div class="dynamic-empty"><strong>Packages are being updated.</strong><br><span>Please contact the studio for package details.</span></div>');
  $$('.price-card a[data-package]').forEach(a=>a.addEventListener('click',()=>{const select=$('select[name="package"]');if(select)select.value=a.dataset.package;}));
  syncPackageSelect();
  $$('.compare-package-btn').forEach(btn=>btn.addEventListener('click',()=>togglePackageCompare(btn.dataset.comparePackage)));
  renderPackageComparison();
  const total=visiblePackages.length;
  if($('#packageCounter'))$('#packageCounter').textContent=String(total?Math.min(packageIndex+1,total):0).padStart(2,'0');
  if($('#packageTotal'))$('#packageTotal').textContent=String(total).padStart(2,'0');
  if($('#packageProgress'))$('#packageProgress').style.width=total?`${Math.max(18,((Math.min(packageIndex+3,total))/total)*100)}%`:'0%';
  setupReveal();
}
function togglePackageCompare(name){
  if(comparedPackages.has(name)) comparedPackages.delete(name);
  else if(comparedPackages.size>=3){alert('Compare up to 3 packages at a time. Remove one package to add another.');return;}
  else comparedPackages.add(name);
  renderPackages();
}
function renderPackageComparison(){
  const wrap=$('#packageCompareWrap'),grid=$('#packageCompare');if(!wrap||!grid)return;
  const selected=allPackages.filter(x=>comparedPackages.has(String(x.package_name||x.title||'Package')));
  wrap.hidden=!selected.length;
  if(!selected.length){grid.innerHTML='';return;}
  const featureList=[...new Set(selected.flatMap(x=>Array.isArray(x.features)?x.features:[]))];
  const head=selected.map(x=>`<th>${escapeHtml(x.package_name||x.title||'Package')}<small>${escapeHtml(x.price_text||x.price||'Custom quote')}</small></th>`).join('');
  const rows=featureList.map(f=>`<tr><th>${escapeHtml(f)}</th>${selected.map(x=>`<td>${(x.features||[]).includes(f)?'<span class="compare-yes">✓</span>':'—'}</td>`).join('')}</tr>`).join('');
  grid.innerHTML=`<table><thead><tr><th>Included features</th>${head}</tr></thead><tbody>${rows||`<tr><td colspan="${selected.length+1}">Package features have not been added yet.</td></tr>`}</tbody></table>`;
}
function setupPackageComparison(){
  $('#clearPackageCompare')?.addEventListener('click',()=>{comparedPackages.clear();renderPackages();});
}

function setPackageFilter(filter){const selected=normaliseEventType(filter);visiblePackages=selected==='all'?[...allPackages]:allPackages.filter(x=>x.event_types.includes(selected));packageIndex=0;renderPackages();restartPackageRotation();}
function restartPackageRotation(){clearInterval(packageTimer);if(!packagePaused&&visiblePackages.length>3)packageTimer=setInterval(()=>{packageIndex=(packageIndex+1)%visiblePackages.length;renderPackages();},5000);}
function setupPackageCarousel(){
  $$('.package-filter').forEach(f=>f.addEventListener('click',()=>{$$('.package-filter').forEach(x=>{x.classList.remove('active');x.setAttribute('aria-pressed','false')});f.classList.add('active');f.setAttribute('aria-pressed','true');setPackageFilter(f.dataset.packageFilter);}));
  $('.package-prev')?.addEventListener('click',()=>{if(visiblePackages.length>3){packageIndex=(packageIndex-1+visiblePackages.length)%visiblePackages.length;renderPackages();restartPackageRotation();}});
  $('.package-next')?.addEventListener('click',()=>{if(visiblePackages.length>3){packageIndex=(packageIndex+1)%visiblePackages.length;renderPackages();restartPackageRotation();}});
  $('#packagePause')?.addEventListener('click',e=>{packagePaused=!packagePaused;e.currentTarget.textContent=packagePaused?'▶ Auto Rotate':'Ⅱ Auto Rotate';restartPackageRotation();});
  restartPackageRotation();
}

function portfolioTileSize(index){
  // Repeating mixed-size pattern inspired by the Photo Gallery layout.
  const pattern=['portfolio-tile--feature','portfolio-tile--small','portfolio-tile--tall','portfolio-tile--small','portfolio-tile--wide','portfolio-tile--small','portfolio-tile--tall','portfolio-tile--small'];
  return pattern[index%pattern.length];
}
function updatePortfolioFilters(items=[]){
  const wrap=$('.portfolio-heading .filters');if(!wrap)return;
  const existing=new Set($$('.filter',wrap).map(x=>normaliseCategory(x.dataset.filter)));
  const categories=[...new Set((items||[]).map(x=>normaliseCategory(x.category)).filter(Boolean))];
  categories.forEach(category=>{
    if(existing.has(category))return;
    const button=document.createElement('button');button.type='button';button.className='filter';button.dataset.filter=category;
    button.textContent=category.replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase());wrap.appendChild(button);
  });
}

function renderPortfolio(items=[]){
  const grid=$('#portfolioGrid');if(!grid)return;
  const list=items||[];
  grid.innerHTML=list.length?list.map((x,i)=>{const category=String(x.category||'story').toLowerCase().replace(/\s+/g,'-');return `<button class="gallery-tile portfolio-tile ${portfolioTileSize(i)} lightbox-trigger reveal" data-cat="${escapeHtml(category)}" data-image="${escapeHtml(imageUrl(x.image_url||x.image))}" data-title="${escapeHtml(x.title||x.photo_title||'')}" data-event="${escapeHtml(x.event_name||'')}"><img src="${escapeHtml(imageUrl(x.image_url||x.image))}" alt="${escapeHtml(x.title||x.photo_title||'Portfolio')}" loading="lazy" decoding="async"><span>${escapeHtml(String(x.category||'STORY').toUpperCase())} / ${escapeHtml(x.title||x.photo_title||x.event_name||'Untitled')}</span></button>`}).join(''):'<div class="dynamic-empty"><strong>Stories are being updated.</strong><br><span>New client photographs will appear here soon.</span></div>';
  bindLightbox();setupReveal();
}
function bindLightbox(){
  if(window.__shreeLightboxBound)return;window.__shreeLightboxBound=true;
  const lb=$('#lightbox'),img=$('#lightboxImage'),title=$('#lightboxTitle');if(!lb||!img)return;
  const items=()=>$$('.gallery-tile.lightbox-trigger').filter(x=>x.style.display!=='none' && (!x.closest('#serviceGalleryModal') || x.closest('#serviceGalleryModal').classList.contains('open')));
  let current=0,zoom=1,startX=0;
  const render=()=>{const list=items();if(!list.length)return;current=Math.max(0,Math.min(current,list.length-1));const btn=list[current];img.src=btn.dataset.image;img.alt=btn.dataset.title||'Portfolio';title.textContent=btn.dataset.title||btn.dataset.event||'';zoom=1;img.style.transform='scale(1)';$('#lightboxZoomLabel').textContent='100%';};
  const openAt=(index)=>{const list=items();if(!list.length)return;current=(index+list.length)%list.length;render();lb.classList.add('open');lb.setAttribute('aria-hidden','false');document.body.classList.add('lightbox-open')};
  const close=()=>{lb.classList.remove('open');lb.setAttribute('aria-hidden','true');document.body.classList.remove('lightbox-open');img.style.transform='scale(1)'};
  document.addEventListener('click',e=>{const btn=e.target.closest('.gallery-tile.lightbox-trigger');if(btn){const list=items();openAt(list.indexOf(btn));}});
  $('.lightbox-close')?.addEventListener('click',close);
  $('.service-gallery-close')?.addEventListener('click',closeServiceGallery);
  $('#serviceGalleryModal')?.addEventListener('click',e=>{if(e.target.id==='serviceGalleryModal')closeServiceGallery()});
  $('.lightbox-prev')?.addEventListener('click',()=>openAt(current-1));
  $('.lightbox-next')?.addEventListener('click',()=>openAt(current+1));
  $('#lightboxZoomIn')?.addEventListener('click',()=>{zoom=Math.min(2.5,zoom+.25);img.style.transform=`scale(${zoom})`;$('#lightboxZoomLabel').textContent=`${Math.round(zoom*100)}%`});
  $('#lightboxZoomOut')?.addEventListener('click',()=>{zoom=Math.max(1,zoom-.25);img.style.transform=`scale(${zoom})`;$('#lightboxZoomLabel').textContent=`${Math.round(zoom*100)}%`});
  lb.addEventListener('click',e=>{if(e.target===lb)close()});
  lb.addEventListener('keydown',e=>{if(e.key==='Escape')close();if(e.key==='ArrowLeft')openAt(current-1);if(e.key==='ArrowRight')openAt(current+1);if(e.key==='+')$('#lightboxZoomIn')?.click();if(e.key==='-')$('#lightboxZoomOut')?.click()});
  lb.addEventListener('touchstart',e=>{startX=e.changedTouches[0].screenX},{passive:true});
  lb.addEventListener('touchend',e=>{const dx=e.changedTouches[0].screenX-startX;if(Math.abs(dx)>45)openAt(current+(dx<0?1:-1))},{passive:true});
  lb.addEventListener('wheel',e=>{if(!lb.classList.contains('open'))return;e.preventDefault();if(e.deltaY<0)$('#lightboxZoomIn')?.click();else $('#lightboxZoomOut')?.click()},{passive:false});
}

function setupFilters(){
  const filters=$$('.filter');
  filters.forEach(f=>{
    if(f.dataset.filterBound==='1') return;
    f.dataset.filterBound='1';
    f.addEventListener('click',()=>{
      filters.forEach(x=>x.classList.remove('active'));
      f.classList.add('active');
      const cat=normaliseCategory(f.dataset.filter);
      $$('.gallery-tile').forEach(tile=>{
        const tileCat=normaliseCategory(tile.dataset.cat);
        tile.style.display=cat==='all'||tileCat===cat?'':'none';
      });
    });
  });
}

function safeGoogleMapsUrl(raw){
  const value=String(raw||'').trim();
  if(!value)return '';
  try{
    const url=new URL(value);
    const host=url.hostname.toLowerCase();
    if(url.protocol!=='https:' || !(host==='google.com' || host.endsWith('.google.com') || host==='maps.google.com' || host==='goo.gl' || host==='maps.app.goo.gl')) return '';
    return url.href;
  }catch(_){ return ''; }
}

function applyStudioMapSettings(settings){
  const d=settings||{};
  const map=$('#studioMap');
  const mapOpen=$('#mapOpen');
  const mapCard=map?.closest('.map-card');
  const address=String(d.office_address||d.address||'').trim();
  const customMapUrl=safeGoogleMapsUrl(d.office_map_url||d.google_maps_url||d.map_url||'');
  const customEmbedUrl=safeGoogleMapsUrl(d.office_map_embed_url||d.google_maps_embed_url||d.map_embed_url||'');
  const enabled=!(d.map_enabled===false || d.show_map===false || String(d.map_enabled??d.show_map??'').toLowerCase()==='false');
  const hasLocation=Boolean(customEmbedUrl||customMapUrl||address);
  if(mapCard)mapCard.hidden=!(enabled&&hasLocation);
  if(map){
    if(enabled&&hasLocation){
      const query=encodeURIComponent(address||customMapUrl);
      // Prefer a dedicated Google Maps embed URL; otherwise build a safe address-based embed.
      map.src=customEmbedUrl||`https://www.google.com/maps?q=${query}&output=embed`;
      map.hidden=false;
    }else{
      map.removeAttribute('src');
      map.hidden=true;
    }
  }
  if(mapOpen){
    if(enabled&&hasLocation){
      const query=encodeURIComponent(address||customMapUrl);
      mapOpen.href=customMapUrl||`https://www.google.com/maps/search/?api=1&query=${query}`;
      mapOpen.hidden=false;
      mapOpen.setAttribute('aria-label',`Get directions to ${address||'SHREE STUDIO'}`);
    }else{
      mapOpen.removeAttribute('href');
      mapOpen.hidden=true;
    }
  }
  const mapTitle=$('.map-overlay-label b');
  if(mapTitle)mapTitle.textContent=d.office_map_label||'Visit us in person.';
}


function applySettings(s){
  dynamicSettings={...(s||{})};
  const d=dynamicSettings;
  applyStudioMapSettings(d);
  const logo=d.logo_url||'assets/shree-studio-logo.png';
  $$('img[src*="shree-studio-logo"], .footer-logo').forEach(img=>{img.src=logo});
  const name=d.display_name||d.studio_name||'SHREE STUDIO';
  const role=d.role_title||'Photography & Films';
  const bio=d.about_us||'';
  const phone=d.primary_phone||'';
  const phone2=d.secondary_phone||'';
  const email=d.email||'';
  const address=d.office_address||d.address||'';
  const instagram=d.instagram_url||'#';
  const youtube=d.youtube_url||'#';
  const facebook=d.facebook_url||'#';
  const pinterest=d.pinterest_url||'#';
  const contactWhatsApp=$('.contact-copy > a.contact-whatsapp');
  if(contactWhatsApp){const waPhone=phone.replace(/\D/g,'');contactWhatsApp.href=waPhone?'https://wa.me/'+(waPhone.length===10?'91'+waPhone:waPhone)+'?text='+encodeURIComponent('Hello Shree Studio, I would like to enquire about my event.'):'#';}
  const floatingWhatsApp=$('#floatingWhatsApp');
  if(floatingWhatsApp){const waPhone=phone.replace(/\D/g,'');floatingWhatsApp.href=waPhone?'https://wa.me/'+(waPhone.length===10?'91'+waPhone:waPhone)+'?text='+encodeURIComponent('Hello Shree Studio, I would like to enquire about my event.'):'#contact';floatingWhatsApp.hidden=!waPhone;}

  const profilePhoto=$('#aboutProfilePhoto');
  if(profilePhoto){const fallback=$('.about-photo-fallback');if(d.profile_photo_url){profilePhoto.src=imageUrl(d.profile_photo_url);profilePhoto.style.display='';if(fallback)fallback.style.display='none';}else{profilePhoto.removeAttribute('src');profilePhoto.style.display='none';if(fallback)fallback.style.display='grid';}}
  if($('#aboutProfileName'))$('#aboutProfileName').textContent=name;
  if($('#teamFounderName'))$('#teamFounderName').textContent=name;
  if($('#teamFounderRole'))$('#teamFounderRole').textContent=role;
  const teamPhoto=$('#teamFounderPhoto');if(teamPhoto&&d.profile_photo_url)teamPhoto.src=imageUrl(d.profile_photo_url);
  if($('#aboutProfileRole'))$('#aboutProfileRole').textContent=role;
  if($('#aboutProfileBio'))$('#aboutProfileBio').textContent=bio;
  const details=$$('.profile-details strong');
  if(details[0])details[0].textContent=address;
  if(details[1])details[1].textContent=d.tagline||'Weddings & Films';
  if(details[2])details[2].textContent=d.experience||'';
  if(details[3])details[3].textContent=d.coverage||'';

  const contactLines=$$('.contact-line');
  if(contactLines[0]){const span=$('span',contactLines[0]);if(span)span.textContent=phone||'Contact studio';const a=$('a',contactLines[0]);if(a)a.href=phone?'tel:'+phone.replace(/\D/g,''): '#';}
  if(contactLines[1]){const span=$('span',contactLines[1]);if(span)span.textContent=phone2||'Second mobile';const a=$('a',contactLines[1]);if(a)a.href=phone2?'tel:'+phone2.replace(/\D/g,''): '#';}
  if(contactLines[2]){const link=$('a.contact-value',contactLines[2]);if(link){link.textContent=email||'Email studio';link.href=email?'mailto:'+email:'#';}else{const span=$('span',contactLines[2]);if(span)span.textContent=email||'Email studio';}}
  if(contactLines[3]){const span=$('.contact-value',contactLines[3])||$('span',contactLines[3]);if(span)span.textContent=address||'Studio address';}

  /* const topPhones=$$('.top-contact .primary-phone, .top-contact .secondary-phone');
  if(topPhones[0]){topPhones[0].textContent='📞 : ' + phone||'Contact studio';topPhones[0].href=  phone?'tel:'+phone.replace(/\D/g,''):'#';} */
 
/*   const topPhones = $$('.top-contact .primary-phone, .top-contact .secondary-phone');
  if(topPhones[0]){
    topPhones[0].textContent = '☎ : ' + (phone || 'Contact studio');
    topPhones[0].href = phone ? 'tel:' + phone.replace(/\D/g,'') : '#';
  } */

/*   if(topPhones[1]){topPhones[1].textContent=phone2||'Second mobile';topPhones[1].href=phone2?'tel:'+phone2.replace(/\D/g,''):'#';} */

const topPhones = $$('.top-contact .primary-phone, .top-contact .secondary-phone');
  
  // Primary Phone (topPhones[0])
  if(topPhones[0]){
    topPhones[0].textContent = '☎ : ' + (phone || 'Contact studio');
    topPhones[0].href = phone ? 'tel:' + phone.replace(/\D/g,'') : '#';
  }
  
  // Secondary Phone (topPhones[1])
  if(topPhones[1]){
    topPhones[1].textContent = '☎ : ' + (phone2 || 'Second mobile');
    topPhones[1].href = phone2 ? 'tel:' + phone2.replace(/\D/g,'') : '#';
  }

  const topEmail=$('.top-contact [data-contact="email"]');
  if(topEmail){let label=$('span',topEmail);if(!label){label=document.createElement('span');topEmail.appendChild(label);}label.textContent=email||'Email studio';topEmail.href=email?'mailto:'+email:'#';}
  /* const topAddress=$('.top-contact span');if(topAddress)topAddress.textContent='⌖ '+address; */

  const waNumber=(phone||phone2||'').replace(/\D/g,'');
  const waHref=waNumber?`https://wa.me/${waNumber.length===10?'91'+waNumber:waNumber}`:'';
  $$('.contact-copy a[href*="wa.me"]').forEach(a=>{if(waHref)a.href=waHref+'?text='+encodeURIComponent('Hello Shree Studio, I would like to enquire about my event.');else a.removeAttribute('href');});

  const socialMap={instagram:instagram,youtube:youtube,facebook:facebook,pinterest:pinterest};
  $$('.social-link, .contact-social a, .footer-social a, .top-social a').forEach(a=>{
    const key=(a.dataset.social||a.getAttribute('aria-label')||a.textContent||'').toLowerCase();
    Object.keys(socialMap).forEach(name=>{if(key.includes(name)){const href=socialMap[name]||'#';a.href=href;a.hidden=href==='#';}});
  });
  $$('.social-link, .top-social a, .footer-social a').forEach(a=>{a.target='_blank';a.rel='noopener noreferrer';});

  const seoTitle=d.meta_title||d.seo_title||`${name} | Photography & Cinematography`;
  const seoDescription=d.meta_description||d.seo_description||bio||'Premium wedding photography, cinematography, portraits and celebrations.';
  document.title=seoTitle;
  const setMeta=(selector,value)=>{const el=$(selector);if(el&&value)el.setAttribute('content',String(value));};
  setMeta('meta[name="description"]',seoDescription);setMeta('meta[property="og:title"]',seoTitle);setMeta('meta[property="og:description"]',seoDescription);setMeta('meta[name="twitter:title"]',seoTitle);setMeta('meta[name="twitter:description"]',seoDescription);
  let canonical=$('link[rel="canonical"]');if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.appendChild(canonical);}if(location.protocol==='http:'||location.protocol==='https:')canonical.href=location.origin+location.pathname;
  const ogImage=$('meta[property="og:image"]');if(ogImage)ogImage.content=new URL(logo,location.href).href;
  let schema=$('#studioBusinessSchema');if(!schema){schema=document.createElement('script');schema.id='studioBusinessSchema';schema.type='application/ld+json';document.head.appendChild(schema);}
  schema.textContent=JSON.stringify({'@context':'https://schema.org','@type':'PhotographyBusiness','name':name,'description':seoDescription,'telephone':phone||undefined,'email':email||undefined,'address':address?{'@type':'PostalAddress','streetAddress':address,'addressCountry':'IN'}:undefined,'url':location.href});

  const footerBottom=$$('.footer-bottom span');
  if(footerBottom[0])footerBottom[0].textContent=`© ${new Date().getFullYear()} ${name} • Photography & Films`;
  if(footerBottom[1])footerBottom[1].textContent=address;
  if(footerBottom[2])footerBottom[2].textContent=phone2?`${phone || ''} • ${phone2}`:'Made for stories worth keeping.';
  const heroMeta=$$('.hero-meta span');if(heroMeta[0])heroMeta[0].textContent=name;
}

async function fetchFirstAvailable(tableNames, params='select=*&order=service_code.asc') {
  let lastError = null;
  for (const table of tableNames) {
    try {
      const rows = await fetchSupabase(table, params);
      return { table, rows: Array.isArray(rows) ? rows : [] };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('No compatible Supabase table found.');
}

async function fetchClientReviews(){
  let lastError=null;
  // Some older admin installations contain both tables, with only one populated.
  for(const table of ['client_reviews','reviews']){
    try{
      const rows=await fetchSupabase(table,'select=*');
      if(Array.isArray(rows)&&rows.length)return rows;
    }catch(error){lastError=error;console.warn(`Client stories: ${table} could not be loaded`,error);}
  }
  if(lastError)console.warn('No client review table could be read. Check public SELECT policy / table name.',lastError);
  return [];
}

function rowField(row, names, fallback='') {
  for (const name of names) {
    const value = row?.[name];
    if (value !== undefined && value !== null && String(value).trim() !== '') return value;
  }
  return fallback;
}

function normalisePublicPhoto(row) {
  return {
    ...row,
    id: rowField(row,['id','photo_id']),
    title: rowField(row,['photo_title','title','name']),
    image_url: rowField(row,['image_url','photo_url','url','image']),
    placement_type: String(rowField(row,['placement_type','placement','type'],'')).toLowerCase(),
    placement_id: rowField(row,['placement_id','event_id','service_id']),
    active: row.active !== false
  };
}

async function fetchAvailabilityDates(){
  if(!supabaseReady())return [];
  const response=await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_public_enquiry_dates`,{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${SUPABASE_KEY}`,'Content-Type':'application/json',Accept:'application/json'},body:'{}',signal:(typeof AbortSignal!=='undefined'&&AbortSignal.timeout)?AbortSignal.timeout(12000):undefined});
  if(!response.ok){let detail='';try{detail=await response.text()}catch(_){};throw new Error(`Availability dates: HTTP ${response.status}${detail?' — '+detail:''}`);}
  return response.json();
}

async function loadDynamicData(){
  let loadFailed=false;
  if(!supabaseReady()){
    showWebsiteLoadError('Database connection is not configured. Please try again later.');
    return;
  }

  try {
  // Public website is deliberately tolerant of the admin's master-table names.
  // The current admin project has used both *_master and short aliases over time.
  // We try the canonical master table first and only fall back when that table
  // is unavailable. This prevents one missing legacy table from breaking the site.
  const jobs = await Promise.allSettled([
    fetchFirstAvailable(['service_master','photo_service_master'],'select=*&order=service_code.asc'),
    fetchSupabase('website_photos','select=*'),
    fetchFirstAvailable(['event_master','events'],'select=*'),
    fetchSupabase('packages','select=*'),
    fetchSupabase('website_settings','select=*&limit=1'),
    fetchSupabase('home_banners','select=*'),
    fetchSupabase('teasers','select=*'),
    fetchAvailabilityDates(),
    fetchClientReviews(),
  ]);
  const value = (i, fallback=[]) => jobs[i]?.status === 'fulfilled' ? (jobs[i].value ?? fallback) : fallback;
  const error = i => jobs[i]?.status === 'rejected' ? jobs[i].reason : null;

  // SERVICES + SERVICE PHOTOS
  const serviceResult=value(0,{rows:[]});
  const serviceRows=serviceResult.rows||[];
  const servicePhotos=(value(1)||[]).map(normalisePublicPhoto).filter(p=>p.active && p.placement_type.includes('service'));
  servicePhotoRecords=servicePhotos;
  const services=serviceRows.map(x=>({
    ...x,
    id:rowField(x,['id','service_id']),
    name:String(rowField(x,['name','service_name','title'],'')).trim(),
    description:String(rowField(x,['description','details','service_description'],'')).trim()
  })).filter(x=>x.id&&x.name);
/*   services.sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'})); */
  const photoMap=servicePhotoMap(servicePhotos);
  renderServices(services.map(s=>({...s,image_url:photoMap[normaliseId(s.id)]||PLACEHOLDER_IMAGE})));
  if(!services.length){
    const grid=$('#servicesGrid');
    if(grid) grid.innerHTML=error(0)
      ? `<div class="dynamic-empty service-db-error"><strong>Services database access failed.</strong><br><span>${escapeHtml(dbErrorMessage(error(0)))}</span><br><small>Check public SELECT permission for service_master / photo_service_master.</small></div>`
      : '<div class="dynamic-empty"><strong>No services available.</strong><br><span>Add services in Admin → Service Master.</span></div>';
  }

  // PORTFOLIO: Event Master + photos uploaded against that event.
  try {
    const events=value(2,{rows:[]}).rows||[];
    const eventMap=Object.fromEntries(events.map(e=>[normaliseId(rowField(e,['id','event_id'])),e]));
    const photos=(value(1)||[]).map(normalisePublicPhoto).filter(p=>p.active && p.placement_type.includes('portfolio'));
    const mapped=photos.map(p=>{
      const event=eventMap[normaliseId(p.placement_id)]||{};
      const eventName=rowField(event,['event_name','name','title'],'');
      return {
        id:p.id,
        title:p.title||eventName||'Portfolio Story',
        category:normaliseCategory(eventName),
        image_url:p.image_url,
        event_name:eventName
      };
    }).filter(x=>x.image_url);
    updatePortfolioFilters(mapped);renderPortfolio(mapped); setupFilters();
  } catch(e) {
    console.warn('Portfolio load failed:',e);
    renderPortfolio([]); setupFilters();
  }

  // PACKAGES
  const packageRows=value(3);
  allPackages=(packageRows||[]).map(normalisePackage);
  visiblePackages=[...allPackages]; packageIndex=0; renderPackages(); restartPackageRotation();

  // WEBSITE SETTINGS
  const settingsRows=value(4);
  applySettings(settingsRows?.[0]||{});

  // HOME BANNERS
  dynamicBanners=(value(5)||[]).filter(x=>x.active!==false).sort((a,b)=>(a.display_order??0)-(b.display_order??0));
  setupHero();

  // WEDDING FILMS / TEASERS
  allTeasers=(value(6)||[]).filter(x=>x.active!==false).sort((a,b)=>(a.display_order??a.id??0)-(b.display_order??b.id??0));
  teaserIndex=0; renderTeasers(); restartTeaserRotation();

  // CLIENT STORIES
  allReviews=(value(8)||[]).filter(x=>x.active!==false && x.is_active!==false && String(x.status||'active').toLowerCase()!=='inactive').slice(0,12);
  renderReviews(allReviews);

  // Map is applied directly from Website Settings inside applySettings().

  // ENQUIRY AVAILABILITY CALENDAR
  enquiryDates=new Set();
  (value(7)||[]).forEach(x=>{
    const startValue=rowField(x,['event_start_date','start_date','event_date'],'');
    if(!startValue)return;
    const endValue=rowField(x,['event_end_date','end_date'],startValue);
    const start=new Date(`${startValue}T00:00:00`);
    const end=new Date(`${endValue}T00:00:00`);
    if(Number.isNaN(start.getTime())||Number.isNaN(end.getTime()))return;
    for(let d=new Date(start);d<=end;d.setDate(d.getDate()+1)) enquiryDates.add(localISODate(d));
  });
  renderCalendar();

  jobs.forEach((job,i)=>{ if(job.status==='rejected') console.warn('Shree Studio public data request failed',i,job.reason); });
  } catch (e) {
    loadFailed=true;
    console.error('Website data load failed:',e);
    showWebsiteLoadError('We could not load the latest studio content. Please refresh and try again.');
  } finally {
    if(!loadFailed)finishWebsiteLoading();
  }
}

function formatLongDate(date){return date.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'});}
function renderCalendar(){
  const monthEl=$('#calendarMonth'),daysEl=$('#calendarDays');if(!monthEl||!daysEl)return;
  const y=calendarDate.getFullYear(),m=calendarDate.getMonth();
  monthEl.textContent=calendarDate.toLocaleDateString('en-IN',{month:'long',year:'numeric'});
  const first=new Date(y,m,1).getDay(),count=new Date(y,m+1,0).getDate(),today=new Date();
  let html='';
  for(let i=0;i<first;i++)html+='<button class="calendar-day empty" tabindex="-1" aria-hidden="true"></button>';
  for(let d=1;d<=count;d++){
    const dt=new Date(y,m,d),iso=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const past=dt<new Date(today.getFullYear(),today.getMonth(),today.getDate());
    const enquiry=enquiryDates.has(iso);
    const selected=selectedDate===iso;
    html+=`<button type="button" class="calendar-day ${past?'past':''} ${enquiry?'blocked':''} ${selected?'selected':''} ${dt.toDateString()===today.toDateString()?'today':''}" data-date="${iso}" ${past?'disabled':''} aria-label="${escapeHtml(formatLongDate(dt))}">${d}</button>`;
  }
  daysEl.innerHTML=html;
  $$('.calendar-day[data-date]',daysEl).forEach(btn=>btn.addEventListener('click',()=>selectCalendarDate(btn.dataset.date)));
}
function selectCalendarDate(iso){
  selectedDate=iso;
  const d=new Date(`${iso}T00:00:00`), enquiry=enquiryDates.has(iso);
  const hiddenDate=$('#selectedBookingDate');if(hiddenDate)hiddenDate.value=iso;
  const selectedLabel=$('#calendarSelectedLabel');if(selectedLabel)selectedLabel.textContent=formatLongDate(d);
  const result=$('#availabilityResult');
  if(result)result.innerHTML=enquiry?`<b>${formatLongDate(d)} — Existing enquiry</b><span>We have received an enquiry for this date. You may still send your request; the studio will confirm availability personally.</span>`:`<b>${formatLongDate(d)} — Enquiry welcome</b><span>No enquiry is currently listed for this date. Final availability is confirmed by Shree Studio.</span>`;
  const eventDays=Number($('#eventDays')?.value||1),eventDate=$('#eventDate'),start=$('#startDate');
  if(eventDays===1&&eventDate)eventDate.value=iso;
  if(eventDays>1&&start){start.value=iso;const end=$('#endDate');if(end){end.min=iso;const endDate=new Date(`${iso}T00:00:00`);endDate.setDate(endDate.getDate()+eventDays-1);end.value=localISODate(endDate);end.max=localISODate(endDate);}}
  renderCalendar();
}
function setupCalendar(){
  const now=new Date();calendarDate=new Date(now.getFullYear(),now.getMonth(),1);
  $('#calendarPrev')?.addEventListener('click',()=>{calendarDate.setMonth(calendarDate.getMonth()-1);renderCalendar()});
  $('#calendarNext')?.addEventListener('click',()=>{calendarDate.setMonth(calendarDate.getMonth()+1);renderCalendar()});
  renderCalendar();
}

function setupBooking(){
  const days=$('#eventDays'),single=$('#singleDateBox'),range=$('#dateRangeBox');
  const eventDate=$('#eventDate'),startDate=$('#startDate'),endDate=$('#endDate');
  const today=localISODate(new Date());
  if(eventDate)eventDate.min=today;
  if(startDate)startDate.min=today;
  const syncDateConstraints=()=>{
    if(startDate && endDate){
      const dayCount=Number(days?.value||1);
      endDate.min=startDate.value||today;
      if(startDate.value){
        const last=new Date(`${startDate.value}T00:00:00`);last.setDate(last.getDate()+Math.max(0,dayCount-1));
        endDate.max=localISODate(last);
        if(!endDate.value||endDate.value<startDate.value||endDate.value>endDate.max)endDate.value=endDate.max;
      }else endDate.removeAttribute('max');
    }
  };
  const update=()=>{
    const multi=Number(days?.value||1)>1;
    if(single)single.hidden=multi;
    if(range)range.hidden=!multi;
    if(eventDate)eventDate.required=!multi;
    if(startDate)startDate.required=multi;
    if(endDate)endDate.required=multi;
    if(selectedDate){if(multi&&startDate)startDate.value=selectedDate;else if(!multi&&eventDate)eventDate.value=selectedDate;}
    syncDateConstraints();
  };
  days?.addEventListener('change',update);
  startDate?.addEventListener('change',syncDateConstraints);
  update();
  const form=$('#enquiryForm');if(!form)return;
  const mobile=form.elements.mobile;
  mobile?.addEventListener('input',()=>{mobile.value=mobile.value.replace(/\D/g,'').slice(0,10)});
  const status=$('#formStatus');
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(form.dataset.busy==='1')return;
    form.dataset.busy='1';
    let whatsappWindow=null;
    const submit=form.querySelector('button[type="submit"]');
    const oldText=submit?.innerHTML||'Send Booking Enquiry →';
    if(submit){submit.disabled=true;submit.innerHTML='Sending…';}
    try{
      const fd=new FormData(form),m=String(fd.get('mobile')||'').trim();
      if(!/^\d{10}$/.test(m))throw new Error('Please enter exactly 10 digits for WhatsApp / Mobile.');
      const multi=Number(fd.get('event_days')||1)>1;
      const start=multi?String(fd.get('start_date')||''):String(fd.get('event_date')||'');
      const end=multi?String(fd.get('end_date')||''):start;
      if(!start)throw new Error('Please select your event date.');
      if(start<today)throw new Error('Event date cannot be in the past.');
      if(multi&&!end)throw new Error('Please select an end date.');
      if(multi&&end<start)throw new Error('End date must be on or after the start date.');
      if(multi){const span=Math.round((new Date(`${end}T00:00:00`)-new Date(`${start}T00:00:00`))/86400000)+1;if(span!==Number(fd.get('event_days')))throw new Error(`Please select an end date covering exactly ${fd.get('event_days')} event days.`);}
      const packageName=String(fd.get('package')||'').trim();
      const eventType=String(fd.get('event_type')||'').trim();
      const location=String(fd.get('location')||'').trim();
      const clientName=String(fd.get('client_name')||'').trim();
      if(!clientName||!eventType||!location||!packageName)throw new Error('Please fill all required booking fields.');
      const messageBase=String(fd.get('message')||'').trim();
      const dbMessage=[`Package: ${packageName}`,`Event Days: ${fd.get('event_days')||'1'}`,messageBase?`Message: ${messageBase}`:''].filter(Boolean).join('\n');
      const row={client_name:clientName,phone:m,email:String(fd.get('email')||'').trim()||null,event_name:eventType,event_start_date:start,event_end_date:end,event_days:Number(fd.get('event_days')||1),package_name:packageName,location,message:dbMessage};
      if(!supabaseReady()) throw new Error('Booking is temporarily unavailable. Please contact the studio directly.');
      const phone=String(dynamicSettings.primary_phone||'').replace(/\D/g,'');
      const wa=phone?(phone.length===10?'91'+phone:phone):'';
      if(wa){try{whatsappWindow=window.open('about:blank','_blank');}catch(_){whatsappWindow=null;}}
      if(status)status.textContent='Saving enquiry securely…';
      await insertSupabase('website_enquiries',row);

      const lines=['Hello Shree Studio, I would like to enquire about my event.','',`Client: ${clientName}`,`Mobile: ${m}`,`Email: ${row.email||'-'}`,`Event: ${eventType}`,`Location: ${location}`,`Package: ${packageName}`,`Event Days: ${fd.get('event_days')||'1'}`,`Start Date: ${start}`,multi?`End Date: ${end}`:'',`Message: ${messageBase||'-'}`].filter(Boolean);
      const waUrl=wa?`https://wa.me/${wa}?text=${encodeURIComponent(lines.join('\n'))}`:'';
      if(waUrl){
        if(status)status.textContent='Enquiry saved successfully. Opening WhatsApp…';
        if(whatsappWindow&&!whatsappWindow.closed){whatsappWindow.location.href=waUrl;if(status)status.textContent='Enquiry saved successfully. WhatsApp is opening.';}
        else if(status)status.innerHTML=`Your enquiry is saved. <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener">Open WhatsApp</a>`;
      }else if(status){
        status.textContent='Your enquiry has been saved successfully. The studio WhatsApp number is not configured yet; please use the contact details on this page.';
      }
      form.reset();update();
      const selected=$('#selectedBookingDate');if(selected)selected.value='';
      selectedDate=null;renderCalendar();
    }catch(error){
      if(whatsappWindow&&!whatsappWindow.closed)whatsappWindow.close();
      console.error('BOOKING ENQUIRY ERROR:',error);
      if(status)status.textContent=`Booking enquiry failed: ${dbErrorMessage(error)}`;
    }finally{
      form.dataset.busy='0';
      if(submit){submit.disabled=false;submit.innerHTML=oldText;}
    }
  });
}
function setupScrollSpy(){
  const links=$$('#mainNav a');
  const sections=links.map(a=>$(a.getAttribute('href'))).filter(Boolean);
  if(!('IntersectionObserver'in window))return;
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)links.forEach(a=>a.classList.toggle('active',a.getAttribute('href')==='#'+e.target.id));}),{rootMargin:'-40% 0px -50%'});
  sections.forEach(s=>io.observe(s));
}



function startWebsiteLoading(){
  if($('#websiteDataLoader')) return;
  const style=document.createElement('style');
  style.id='websiteDataLoaderStyles';
  style.textContent=`#websiteDataLoader{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:#101b31;color:#f8f4ea;text-align:center;padding:24px;font-family:inherit}#websiteDataLoader .loader-card{max-width:360px}#websiteDataLoader .loader-mark{width:58px;height:58px;border:1px solid rgba(211,177,112,.55);border-radius:50%;display:grid;place-items:center;margin:0 auto 22px;color:#d7b77a;font-family:Georgia,serif;font-size:24px;letter-spacing:1px}#websiteDataLoader .loader-ring{width:25px;height:25px;border:2px solid rgba(255,255,255,.18);border-top-color:#d7b77a;border-radius:50%;animation:ssLoadSpin .8s linear infinite;margin:20px auto 0}@keyframes ssLoadSpin{to{transform:rotate(360deg)}}#websiteDataLoader h2{font-family:Georgia,serif;font-weight:400;letter-spacing:2px;font-size:21px;margin:0 0 8px}#websiteDataLoader p{font-size:13px;line-height:1.7;color:rgba(255,255,255,.7);margin:0}#websiteDataLoader .loader-error{margin-top:18px;color:#f2d6a0;font-size:13px}#websiteDataLoader button{margin-top:18px;border:1px solid #d7b77a;background:transparent;color:#f8f4ea;padding:10px 20px;border-radius:2px;cursor:pointer}`;
  document.head.appendChild(style);
  const overlay=document.createElement('div');overlay.id='websiteDataLoader';
  overlay.innerHTML='<div class="loader-card"><div class="loader-mark">SS</div><h2>SHREE STUDIO</h2><p>Preparing your experience…</p><div class="loader-ring" aria-label="Loading"></div></div>';
  document.body.appendChild(overlay);
}
function showWebsiteLoadError(message){
  const overlay=$('#websiteDataLoader');if(!overlay)return;
  const card=$('.loader-card',overlay);if(!card)return;
  card.innerHTML=`<div class="loader-mark">SS</div><h2>SHREE STUDIO</h2><p>We are preparing the studio experience.</p><div class="loader-error">${escapeHtml(message)}</div><button type="button" id="websiteDataRetry">Try Again</button>`;
  $('#websiteDataRetry',overlay)?.addEventListener('click',()=>{card.innerHTML='<div class="loader-mark">SS</div><h2>SHREE STUDIO</h2><p>Preparing your experience…</p><div class="loader-ring"></div>';loadDynamicData();});
}
function finishWebsiteLoading(){
  const overlay=$('#websiteDataLoader');if(!overlay)return;
  overlay.style.transition='opacity .35s ease';overlay.style.opacity='0';
  setTimeout(()=>overlay.remove(),380);
}

function init(){
  if(!supabaseReady()) console.warn('Shree Studio: Supabase config missing. Expected SUPABASE_CONFIG.url and SUPABASE_CONFIG.publishableKey.');
  else { console.info('Shree Studio: Supabase configured for', SUPABASE_URL); checkSupabaseConnection(); }
  setupMenu();
  setupHero();
  setupFilters();
  setupBooking();
  setupCalendar();
  setupScrollSpy();
  setupPackageCarousel();
  setupPackageComparison();
  setupTeaserCarousel();
  setupTeaserPlayer();
  setupReveal();
  startWebsiteLoading();
  loadDynamicData();
}

document.addEventListener('DOMContentLoaded',init);
