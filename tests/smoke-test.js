const fs=require('fs');const path=require('path');const cp=require('child_process');
const root=path.resolve(__dirname,'..');const checks=[];const check=(name,ok,detail='')=>checks.push({name,ok,detail});
const jsFiles=[];function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())walk(p);else if(e.name.endsWith('.js'))jsFiles.push(p)}}walk(path.join(root,'js'));
for(const f of jsFiles){const r=cp.spawnSync(process.execPath,['--check',f],{encoding:'utf8'});check(`JS syntax: ${path.relative(root,f)}`,r.status===0,r.stderr.trim())}
const html=fs.readFileSync(path.join(root,'admin.html'),'utf8');const source=jsFiles.map(f=>fs.readFileSync(f,'utf8')).join('\n');
function names(src){return [...src.matchAll(/\b(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g)].map(m=>m[1]);}
function duplicates(arr){const c=new Map();for(const n of arr)c.set(n,(c.get(n)||0)+1);return [...c.entries()].filter(([,n])=>n>1).map(([k,n])=>`${k} (${n})`);}
// Duplicate functions are allowed only when a module intentionally uses an isolated IIFE; report globals.
const globalNames=names(fs.readFileSync(path.join(root,'js/core/app.js'),'utf8')).concat(names(fs.readFileSync(path.join(root,'js/dashboard/dashboard.js'),'utf8')),names(fs.readFileSync(path.join(root,'js/reports/reports.js'),'utf8')),names(fs.readFileSync(path.join(root,'js/billing/invoice.js'),'utf8')),names(fs.readFileSync(path.join(root,'js/billing/receipt.js'),'utf8')));
check('no duplicate global function names in core/billing modules',duplicates(globalNames).length===0,duplicates(globalNames).join(', '));
check('no legacy Explosing UI label',!/(Explosing|EXPLOSING)/.test(source+html));
check('daily collection canonical amount',/name="amount"/.test(fs.readFileSync(path.join(root,'js/billing/daily-collection.js'),'utf8'))&&/amount:income/.test(fs.readFileSync(path.join(root,'js/billing/daily-collection.js'),'utf8')));
check('transaction-safe invoice RPC wired',/save_invoice_with_items/.test(fs.readFileSync(path.join(root,'js/billing/invoice.js'),'utf8'))&&/save_invoice_with_items/.test(fs.readFileSync(path.join(root,'SQL/FINAL_PRODUCTION_MIGRATION_V12.sql'),'utf8')));
check('activity log wired',/activity_logs/.test(fs.readFileSync(path.join(root,'js/core/workspace-tools.js'),'utf8'))&&/activity_logs/.test(fs.readFileSync(path.join(root,'SQL/FINAL_PRODUCTION_MIGRATION_V12.sql'),'utf8')));
check('global search present',/openGlobalSearch/.test(source)&&/globalSearchBtn/.test(html));
check('client 360 present',/openClient360/.test(source));
check('notification center present',/toggleNotifications/.test(source)&&/notificationBtn/.test(html));
check('notification trigger enabled in topbar',/id="notificationBtn"/.test(html)&&!html.includes('<!--  <button id="notificationBtn"'));
check('shared payment summary used for invoices and studio bills',/window\.shreePaymentSummary=paymentSummary/.test(fs.readFileSync(path.join(root,'js/dashboard/dashboard.js'),'utf8'))&&/paymentSummary\(x\.grand_total,x\.advance_amount,receipts\)/.test(fs.readFileSync(path.join(root,'js/dashboard/dashboard.js'),'utf8'))&&/paymentSummary\(x\.net_amount,x\.advance_amount,receipts\)/.test(fs.readFileSync(path.join(root,'js/dashboard/dashboard.js'),'utf8')));
check('atomic receipt batch RPC wired in UI and SQL',/create_receipt_batch/.test(fs.readFileSync(path.join(root,'js/billing/receipt.js'),'utf8'))&&fs.existsSync(path.join(root,'SQL/RECEIPT_BATCH_ATOMIC_MIGRATION.sql')));
check('navy workspace focus and responsive notification polish',/--ss-navy-950/.test(fs.readFileSync(path.join(root,'css/admin-v12.css'),'utf8'))&&/notification-panel/.test(fs.readFileSync(path.join(root,'css/admin-v12.css'),'utf8')));
check('performance lazy loading present',/ensureStateData/.test(fs.readFileSync(path.join(root,'js/core/app.js'),'utf8'))&&/loadDashboardShootSchedule/.test(fs.readFileSync(path.join(root,'js/shoot-management.js'),'utf8')));
check('image validation present',/validateImageFile/.test(source));
check('WhatsApp PDF fallback message present',/WhatsApp मध्ये PDF attach करा/.test(source));
check('Invoice preview has one PDF share action and no duplicate WhatsApp invoice action',/id="invoiceSharePdfBtn"/.test(fs.readFileSync(path.join(root,'js/billing/invoice.js'),'utf8'))&&!/Send on WhatsApp/.test(fs.readFileSync(path.join(root,'js/billing/invoice.js'),'utf8')));
check('Invoice PDF sharing pre-builds a PDF File before the click',/buildInvoicePdfFile\(id\)\.then\(file=>/.test(fs.readFileSync(path.join(root,'js/billing/invoice.js'),'utf8'))&&/file\.type!=='application\/pdf'/.test(fs.readFileSync(path.join(root,'js/billing/invoice.js'),'utf8')));
check('Studio Bill shares a PDF file, not an image, and pre-builds it',/prepareStudioBillPdf\(id\)\.then\(file=>/.test(fs.readFileSync(path.join(root,'js/billing/studio-bill.js'),'utf8'))&&/type:'application\/pdf'/.test(fs.readFileSync(path.join(root,'js/billing/studio-bill.js'),'utf8'))&&/navigator\.share\(\{files:\[file\]/.test(fs.readFileSync(path.join(root,'js/billing/studio-bill.js'),'utf8')));
check('Studio Bill list has no duplicate text-only WhatsApp button',!/sendStudioBillWhatsApp\('\$\{b\.id\}'\)/.test(fs.readFileSync(path.join(root,'js/billing/studio-bill.js'),'utf8')));
check('Quotation and Receipt PDF share button waits for the generated PDF',/id="studioDocShareBtn" disabled/.test(fs.readFileSync(path.join(root,'js/billing/quotation.js'),'utf8'))&&/file\.type!=='application\/pdf'/.test(fs.readFileSync(path.join(root,'js/billing/quotation.js'),'utf8')));
check('multiple invoice events wired',/invoice_events/.test(fs.readFileSync(path.join(root,'js/billing/invoice.js'),'utf8'))&&/save_invoice_with_items_and_events/.test(fs.readFileSync(path.join(root,'SQL/INVOICE_MULTIPLE_EVENTS_MIGRATION.sql'),'utf8')));
check('multi-event PDF table present',/invoice-event-pdf-table/.test(fs.readFileSync(path.join(root,'js/billing/invoice.js'),'utf8'))&&/invoice-event-pdf-table/.test(fs.readFileSync(path.join(root,'css/htmlpdf.css'),'utf8')));
check('invoice event master validation',/Select a valid Event Name from Event Master/.test(fs.readFileSync(path.join(root,'js/billing/invoice.js'),'utf8')));
check('invoice notes rendered at PDF end',/invoice-notes-remarks/.test(fs.readFileSync(path.join(root,'js/billing/invoice.js'),'utf8'))&&/notes_remarks/.test(fs.readFileSync(path.join(root,'js/billing/invoice.js'),'utf8')));
check('grouped invoice event session migration',/event_dates date\[\]/.test(fs.readFileSync(path.join(root,'SQL/shoot_management_invoice_event_groups_migration.sql'),'utf8'))&&/sm_invoice_events_sync/.test(fs.readFileSync(path.join(root,'SQL/shoot_management_invoice_event_groups_migration.sql'),'utf8')));
check('grouped photographer assignment and shoot detail PDF',/manageEventSessionGroup/.test(fs.readFileSync(path.join(root,'js/shoot-management.js'),'utf8'))&&/printShootReport/.test(fs.readFileSync(path.join(root,'js/shoot-management.js'),'utf8')));
check('Freelance Shoot UI wording present',/Freelance Shoot/.test(fs.readFileSync(path.join(root,'js/shoot-management.js'),'utf8')));
check('V12 CSS loaded',/admin-v12\.css/.test(html)&&fs.existsSync(path.join(root,'css/admin-v12.css')));
const scripts=[...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]).filter(x=>!x.startsWith('http'));for(const s of scripts){const clean=s.split('?')[0];check(`script exists: ${clean}`,fs.existsSync(path.join(root,clean)));}
for(const css of ['css/admin.css','css/shoot-management.css','css/htmlpdf.css','css/admin-v12.css']){const raw=fs.readFileSync(path.join(root,css),'utf8').replace(/\/\*.*?\*\//gs,'');check(`CSS balanced: ${css}`,raw.split('{').length===raw.split('}').length);}
// V13 renderer contract: every page in app.js must have a corresponding renderer.
{
  const app=fs.readFileSync(path.join(root,'js/core/app.js'),'utf8');
  const rendererNames=[...app.matchAll(/:window\.(render[A-Za-z0-9_]+)/g)].map(m=>m[1]);
  const all=jsFiles.map(f=>fs.readFileSync(f,'utf8')).join('\n');
  const missing=rendererNames.filter(n=>!new RegExp('function\\s+'+n+'\\s*\\(').test(all)&&!new RegExp('window\\.'+n+'\\s*=').test(all));
  check('all page renderers are defined',missing.length===0,missing.length?('Missing: '+missing.join(', ')):'');
}
const failed=checks.filter(x=>!x.ok);for(const c of checks)console.log(`${c.ok?'PASS':'FAIL'} | ${c.name}${c.detail?' | '+c.detail:''}`);console.log(`\nResult: ${checks.length-failed.length}/${checks.length} checks passed.`);process.exitCode=failed.length?1:0;

