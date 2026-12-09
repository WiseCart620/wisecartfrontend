param([Parameter(Mandatory=$true)][string]$Page)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path $Page)) { throw "File not found: $Page" }

function N($s) { $s -replace "`r`n", "`n" }
function Rep($t, $old, $new, $label) {
  $old = N $old; $new = N $new
  $i = $t.IndexOf($old, [StringComparison]::Ordinal)
  if ($i -lt 0) { throw "Patch failed, text not found: $label" }
  if ($t.IndexOf($old, $i + 1, [StringComparison]::Ordinal) -ge 0) { throw "Patch failed, text found more than once: $label" }
  $t.Substring(0, $i) + $new + $t.Substring($i + $old.Length)
}

$raw  = [IO.File]::ReadAllText($Page)
$crlf = $raw.Contains("`r`n")
$j    = $raw -replace "`r`n", "`n"
if ($j.Contains('SHIFT_HIST')) { throw 'DtrManagement.jsx already has the shift history patch.' }

$old = "const SHIFT = { fieldStart: '09:00', fieldEnd: '18:00', officeStart: '08:00', officeEnd: '17:00' }; const capOut = (v) => (v.source === 'BIO' && v.timeOut && v.timeOut.slice(11, 16) > SHIFT.officeEnd ? v.timeOut.slice(0, 11) + SHIFT.officeEnd + ':00' : v.timeOut);"
$new = @"
const SHIFT = { fieldStart: '09:00', fieldEnd: '18:00', officeStart: '08:00', officeEnd: '17:00' };
// shift settings by effective date: each date uses the setting that was active on that date
const SHIFT_HIST = {};
const loadShiftHist = () => api.get('/dtr/shift-history').then((r) => {
  if (r.success && r.data) { Object.keys(SHIFT_HIST).forEach((k) => delete SHIFT_HIST[k]); Object.assign(SHIFT_HIST, r.data); }
}).catch(() => { });
const cfgAt = (date) => {
  const day = String(date || '').slice(0, 10);
  const k = Object.keys(SHIFT_HIST).sort().filter((x) => x <= day).pop();
  const m = k ? SHIFT_HIST[k] : null;
  if (!m) return SHIFT;
  return {
    officeStart: m.DTR_OFFICE_SHIFT_START || SHIFT.officeStart, officeEnd: m.DTR_OFFICE_SHIFT_END || SHIFT.officeEnd,
    fieldStart: m.DTR_SHIFT_START || SHIFT.fieldStart, fieldEnd: m.DTR_SHIFT_END || SHIFT.fieldEnd,
    followShift: m.DTR_FIELD_FOLLOW ? m.DTR_FIELD_FOLLOW === 'Y' : SHIFT.followShift,
  };
};
const capOut = (v) => { const oe = cfgAt(v.timeIn).officeEnd; return v.source === 'BIO' && v.timeOut && v.timeOut.slice(11, 16) > oe ? v.timeOut.slice(0, 11) + oe + ':00' : v.timeOut; };
"@
$j = Rep $j $old $new.TrimEnd() 'SHIFT / capOut line'

$j = Rep $j "const [s0, e0] = v.source === 'BIO' ? [SHIFT.officeStart, SHIFT.officeEnd] : [SHIFT.fieldStart, SHIFT.fieldEnd];" "const cf = cfgAt(v.timeIn); const [s0, e0] = v.source === 'BIO' ? [cf.officeStart, cf.officeEnd] : [cf.fieldStart, cf.fieldEnd];" 'shiftOf'
$j = Rep $j 'SHIFT.followShift === false' 'cfgAt(v.timeIn).followShift === false' 'inShift followShift'

$old = "useEffect(() => { api.get('/dtr/shift-config').then(r => { if (r.success && r.data) { Object.assign(SHIFT, r.data); setShiftVer(v => v + 1); } }).catch(() => { }); }, []);"
$j = Rep $j $old ($old + "`n  useEffect(() => { loadShiftHist().then(() => setShiftVer(v => v + 1)); }, []);") 'page shift effect'

$j = Rep $j 'Object.assign(SHIFT, c); setShowShift(false); setShiftVer(v => v + 1); load();' 'Object.assign(SHIFT, c); setShowShift(false); loadShiftHist().then(() => { setShiftVer(v => v + 1); load(); });' 'ShiftModal onSaved'

$j = Rep $j "if (r.success) setF(r.data); }).catch(() => toast.error('Failed to load shift hours'));" "if (r.success) setF({ ...r.data, effectiveFrom: new Date().toLocaleDateString('en-CA') }); }).catch(() => toast.error('Failed to load shift hours'));" 'ShiftModal load'

$new = @"
<Field label="Apply starting from (earlier dates keep their old shift)">
            <input type="date" className={inputCls} value={f.effectiveFrom || ''} onChange={(e) => set('effectiveFrom', e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2 pt-4 border-t">
"@
$j = Rep $j '<div className="flex justify-end gap-2 pt-4 border-t">' $new.TrimEnd() 'ShiftModal date field'

if ($crlf) { $j = $j -replace "`n", "`r`n" }
Copy-Item $Page "$Page.bak" -Force
[IO.File]::WriteAllText($Page, $j, (New-Object Text.UTF8Encoding($false)))
Write-Host "Frontend patched. Backup: $Page.bak" -ForegroundColor Green
