import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const sql = input=>execFileSync('docker',['exec','-i','supabase_db_moviq-dev','psql',
  '-XqAt','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],{input,encoding:'utf8'}).trim()

const scripts=`schema seed auth-schema host-backoffice-schema host-vehicles-schema
host-vehicles-notes car-catalog-schema car-catalog-seed host-bookings-schema
host-bookings-complete host-stats-schema messages-notifications-schema
host-vehicles-images moderation-schema security-pii-isolation security-rate-limit-audit
image-cleanup-schema auth-roles-schema host-subscriptions-schema host-kyc-schema
host-is-demo-flag host-whatsapp-field admin-coupons-schema email-log-schema
admin-logs
hotfix-20260620 fix-generate-car-id
fix-deposit-per-car security-hardening host-leads-schema ai-config-schema blog-schema blog-i18n-schema fix-get-user-role-null fix-submit-kyc-no-documents
booking-times security-fix-20261230 no-subscription-gate`.split(/\s+/)

if(sql("select to_regclass('public.cars')") === ''){
  const batch=scripts.map(name=>{
    let source=readFileSync('../supabase/'+name+'.sql','utf8')
    // Local fixtures use private base tables and public views. Neither legacy KPI view exists.
    if(name==='host-is-demo-flag') source=source.split('-- ── Update RLS')[0]
    if(name==='security-fix-20261230') source=source.replace(/revoke all on public.admin_kpi_extended,[^;]+;/,'')
    if(/net\.http|cron\.schedule|\.supabase\.co/i.test(source)) throw Error(name)
    if(name==='schema') return source+'\nalter table hosts add column if not exists created_at timestamptz default now();'
    return '\\echo '+name+'\n'+source.replace(/^(begin|commit);\s*$/gim,'')
  })
  sql(["begin; set local client_min_messages=warning;",...batch,
    readFileSync('extra.sql','utf8'),"notify pgrst, 'reload schema'; commit;"].join('\n'))
}

// Keep the hardened ping_session implementation. Only its UTM columns were missing.
// Qualify KPI columns that collide with PL/pgSQL output variables.
const utm=readFileSync('../supabase/utm-tracking.sql','utf8').split('-- 2)')[0]
const kpi=readFileSync('../supabase/fix-admin-kpi-extended.sql','utf8')
  .replaceAll('where active)', 'where admin_coupons.active)')
  .replace('select active + past_due','select sub_buckets.active + sub_buckets.past_due')
sql(["begin; set local client_min_messages=warning;",utm,kpi,"notify pgrst, 'reload schema'; commit;"].join('\n'))
