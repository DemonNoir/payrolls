/* ═════════════════════════════════════════════════════════════=
   calc.js — สูตรคำนวณเงินเดือน OT สวัสดิการ และรายการหัก
   ⚠️ คำเตือนสำหรับนักพัฒนา / AI Agent:
   ไฟล์นี้คือหัวใจของแอป — แก้ผิดแม้บรรทัดเดียวจะทำให้ยอดเงินผิดทั้งหมด
   ก่อนแก้ไข ต้องอ่าน ARCHITECTURE.md และรัน tests/calc-tests.html ทุกครั้ง
══════════════════════════════════════════════════════════════ */

/* ── Settings ── */
function settings(periodRef){
  if (typeof getEffectiveSettings === 'function') {
    return getEffectiveSettings(periodRef || (typeof currentPeriod !== 'undefined' ? currentPeriod : null));
  }
  return {
    salaryBase:getNum('ot_salary','salary',12000),   /* เงินเดือนหลัก (OT และรายรับสุทธิ) */
    cutoff:getValidDay(getLS('ot_cutoff')||getLS('cutoff_day'))||15,
    payday:getValidDay(getLS('payday'))||25,
    bankAdj:getNum('ot_bank_adj',null,0),
    housing:getNum('housing',null,1000),
    diligence:getNum('diligence',null,1000),
    kpiType:'percent',
    kpiValue:getNum('kpi_percent',null,10),
    kpiBonusType:'percent',
    kpiBonusValue:0,
    kpiPercent:getNum('kpi_percent',null,10),
    transport:getNum('transport_rate',null,50),
    food:getNum('food_rate',null,40),
    otFood:getNum('ot_food_rate',null,50),
    nightRate:getNum('night_shift_rate',null,50),
    nightEnabled:getBool('night_shift_enabled',false),
    sick:getNum('sick_leave',null,0),
    personal:getNum('personal_leave',null,0),
    absent:getNum('absent_days',null,0),
    tax:getNum('tax','ot_tax',0),
    other:getNum('other_deduction','ot_other',0),
    serviceAward:getNum('service_award',null,0),
    annualLeaveAdj:getNum('annual_leave_adj',null,0),
    startDate:getLS('start_date')||null,
    calcMode:getLS('calc_mode')||'realtime'
  };
}

function getValidDay(v){v=parseInt(v,10);return (v>=1&&v<=31)?v:0}

/* ── คำนวณค่าแรง/ชม. จากเงินเดือน + KPI ── */
/* สูตร: (เงินเดือน + KPI เงิน) ÷ 30 ÷ 8 แล้ว round ทศนิยม 2 ตำแหน่ง
   ⚠️ Math.round ปัดปกติ ตามสลิปบริษัท (ยืนยันจากสลิปจริง 2 เดือน)
   ⚠️ หาร 30 เสมอ (ไม่ใช่จำนวนวันในเดือน) — ตามสูตรบริษัท
   ⚠️ หาร 8 คือ 8 ชม./วัน — ค่าคงที่ตามกฎหมายแรงงาน */
function getHourlyRate(kpiBonusOverride, periodRef){
  var st=settings(periodRef);
  var salaryBase=st.salaryBase;
  if(isNaN(salaryBase)||salaryBase<=0)return 0;
  var kpiDailyType = st.kpiType || 'percent';
  var kpiDailyVal = num(st.kpiValue !== undefined ? st.kpiValue : st.kpiPercent);
  var kpiDailyMoney = (kpiDailyType === 'amount') ? kpiDailyVal : (salaryBase * (kpiDailyVal / 100));
  var kpiBonusType = st.kpiBonusType || 'percent';
  var kpiBonusVal = (kpiBonusOverride !== undefined) ? num(kpiBonusOverride) : num(st.kpiBonusValue);
  var kpiBonusMoney = (kpiBonusType === 'amount') ? kpiBonusVal : (salaryBase * (kpiBonusVal / 100));
  var totalKpiMoney = kpiDailyMoney + kpiBonusMoney;
  var base = salaryBase + totalKpiMoney;
  return Math.round(base / 30 / 8 * 100) / 100; /* ← ใช้ round ตามสลิปบริษัท */
}

function periodFor(ref, settingsPeriod){
  var s=settings(settingsPeriod), cutoff=s.cutoff;
  if(!cutoff){return {start:new Date(ref.getFullYear(),ref.getMonth(),1),end:new Date(ref.getFullYear(),ref.getMonth()+1,0)}}
  var y=ref.getFullYear(),m=ref.getMonth(),d=ref.getDate(),ey=y,em=m;
  if(d>Math.min(cutoff,daysInMonth(y,m))){em++;if(em>11){em=0;ey++}}
  var ed=Math.min(cutoff,daysInMonth(ey,em)), end=new Date(ey,em,ed);
  var pm=em-1,py=ey;if(pm<0){pm=11;py--}
  var pd=Math.min(cutoff,daysInMonth(py,pm));
  return {start:new Date(py,pm,pd+1),end:end};
}

function periodLabel(p){
  var isCalMonth = p.start.getDate() === 1 && p.end.getDate() === daysInMonth(p.start.getFullYear(), p.start.getMonth());
  return isCalMonth ? MN[p.start.getMonth()]+' '+(p.start.getFullYear()+543) : p.start.getDate()+' '+MS[p.start.getMonth()]+' - '+p.end.getDate()+' '+MS[p.end.getMonth()]+' '+(p.end.getFullYear()+543);
}

function weekStart(d){var x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-x.getDay());return x}

function inRangeDate(dt,start,end){return dt>=start&&dt<=end}

/* Removed entryContribution */

/* คำนวณจำนวนเดือนทำงาน (สำหรับ auto-accrual ลาพักร้อน) */
function monthsWorked(){
  var st=settings();
  if(!st.startDate)return 0;
  var start=parseDateKey(st.startDate), now=new Date();
  var months=(now.getFullYear()-start.getFullYear())*12+(now.getMonth()-start.getMonth());
  if(now.getDate()<start.getDate()) months--;
  return Math.max(0,months);
}

function getBanks(excludeKey){
  var data=getCal(), st=settings();
  var types = typeof getLeaveTypes === 'function' ? getLeaveTypes() : [];
  var banks = {};
  types.forEach(function(t) {
    if (t.has_quota) banks[t.id] = num(t.quota_total);
  });
  banks.swap = (banks.swap || 0) + num(st.bankAdj);
  if ('annual' in banks) banks.annual = num(st.annualLeaveAdj) + (monthsWorked()*4);
  var dStartBank = st.startDate ? parseDateKey(st.startDate) : null;
  Object.keys(data).forEach(function(k){
    if(dStartBank && parseDateKey(k) < dStartBank) return;
    if(k!==excludeKey){
      var en=data[k];
      if(en.kind==='ot') {
        var ne = normalizeEntry(en);
        ne.rates.forEach(function(r) {
          if(r.payType==='leave') banks.swap = (banks.swap||0) + num(r.credit || r.hours);
        });
      }
      var lv = getEntryLeave(en);
      if(lv){
        if(lv.isLegacyDays){
          if(lv.leaveType==='annual') banks.annual = (banks.annual||0) - lv.hours*8;
        } else {
          var lt = lv.leaveType;
          var tConf = types.find(function(x){ return x.id===lt; });
          if(tConf && tConf.has_quota) {
            banks[lt] -= lv.hours;
          } else if (lt === 'annual') {
            banks.annual = (banks.annual||0) - lv.hours;
          } else if (lt === 'swap') {
            banks.swap = (banks.swap||0) - lv.hours;
          }
        }
      }
    }
  });
  var res = { _unclamped: Object.assign({}, banks) };
  Object.keys(banks).forEach(function(k) { res[k] = Math.max(0, banks[k]); });
  res.ot = res.swap || 0; // backward compat
  return res;
}

function periodStats(p,kpiBonusPctOverride,calcMode){
  var data=getCal(), st=settings(p), th=0,tp=0,otDays=0,otFoodDays=0,leaveUse=0,nightShiftDays=0,byDay={}, start=p.start,end=p.end;
  if (calcMode) st.calcMode = calcMode;
  var label=periodLabel(p);
  var kpiBonusVal=(kpiBonusPctOverride!==undefined)?num(kpiBonusPctOverride):num(st.kpiBonusValue);
  var hourlyRate=getHourlyRate(kpiBonusVal, p);

  /* per-period: การลา + รายการหัก */
  var ppSick=getPerPeriod('pp_sick',label);
  var ppPersonal=getPerPeriod('pp_personal',label);
  var ppAbsent=getPerPeriod('pp_absent',label);
  var ppServiceAward=getPerPeriod('pp_service_award',label);
  var ppTax=getPerPeriod('pp_tax',label);
  var ppOther=getPerPeriod('pp_other',label);

  var todayDt = new Date(); todayDt.setHours(0,0,0,0);
  var shifts = getShiftSchedule(), holidays = getHolidays();
  var leaveOnScheduledDaysOff = 0;

  /* นับการลาจากปฏิทินแบบ Dynamic */
  var leaveTypesConfig = typeof getLeaveTypes === 'function' ? getLeaveTypes() : [];
  var calLeave={};
  var legacyTypes = ['annual','swap','personal_paid','personal_unpaid','sick','maternity','ordination','funeral','absent'];
  legacyTypes.forEach(function(lt) { calLeave[lt] = 0; });
  leaveTypesConfig.forEach(function(t) { if(!(t.id in calLeave)) calLeave[t.id] = 0; });

  Object.keys(data).forEach(function(k){
    var dt=parseDateKey(k), en=data[k]; if(!inRangeDate(dt,start,end))return;
    if(st.calcMode === 'realtime' && dt > todayDt) return;
    /* ❌ ไม่นับ OT/ลา/กะดึกก่อนวันเริ่มงาน */
    var dStartLoop = st.startDate ? parseDateKey(st.startDate) : null;
    if(dStartLoop && dt < dStartLoop) return;
    byDay[k]=en;
    if(en.kind==='ot'){
      var ne = normalizeEntry(en);
      var dayHours = 0;
      ne.rates.forEach(function(r) {
        dayHours += num(r.hours);
        if(r.payType==='money') tp += Math.round(num(r.hours) * num(r.multiplier) * hourlyRate * 100) / 100;
      });
      th += dayHours;
      if(dayHours > 0) otDays++;
      var isDayHoliday = isHolidayKey(k, shifts, holidays);
      var foodThreshold = isDayHoliday ? 10 : 2;
      if(dayHours >= foodThreshold) otFoodDays++;
    }
    var lv = getEntryLeave(en);
    if(lv){
      if(lv.isLegacyDays){
        var ld=lv.hours;
        var olt=lv.leaveType;
        if(shifts[k] === 'off' && olt in calLeave) leaveOnScheduledDaysOff += ld;
        if(olt in calLeave) calLeave[olt]+=ld;
        leaveUse+=ld;
      } else {
        var lt=lv.leaveType;
        var hrs=lv.hours;
        var tConf = leaveTypesConfig.find(function(x){ return x.id===lt; });
        var isDays = tConf && tConf.unit === 'days';
        var daysValue = isDays ? hrs : (hrs/8);
        leaveUse += daysValue;
        if(shifts[k] === 'off' && lt in calLeave) leaveOnScheduledDaysOff += daysValue;
        if(lt in calLeave) calLeave[lt] += daysValue;
      }
    }
  });

  /* Hybrid: บวกกับยอดลาจากตั้งค่า (per-period) */
  ppSick+=calLeave.sick; ppPersonal+=calLeave.personal_paid+calLeave.personal_unpaid; ppAbsent+=calLeave.absent;
  var ppAnnual=calLeave.annual;
  var ppSwap=calLeave.swap;
  var ppMaternity=calLeave.maternity;
  var ppOrdination=calLeave.ordination;
  var ppFuneral=calLeave.funeral;
  var ppPersonalUnpaid=calLeave.personal_unpaid+getPerPeriod('pp_personal',label);

  /* ── นับวันทำงาน (autoDays) สำหรับคำนวณสวัสดิการ ── */
  var dStart = st.startDate ? parseDateKey(st.startDate) : null;
  var totalDaysInPeriod = 0;
  var employedDaysInPeriod = 0;
  var autoDays=0, cur=new Date(start);
  while(cur<=end){
    totalDaysInPeriod++;
    var countForRealtime = (st.calcMode === 'overall') || (cur <= todayDt);
    var isEmployed = !dStart || cur >= dStart;
    if (isEmployed && countForRealtime) employedDaysInPeriod++;
    var k=dateKey(cur), hasOt=byDay[k]&&byDay[k].kind==='ot';
    var isWorkingDay = isScheduledWorkday(k, shifts, holidays, st.weekendMode);
    if((isWorkingDay || hasOt) && isEmployed && countForRealtime) autoDays++;
    if(isEmployed && countForRealtime && isNightAttendance(byDay[k], shifts[k])) nightShiftDays++;
    cur=addDays(cur,1);
  }

  /* สวัสดิการ (Welfare) */
  var legacyLeaveDays=ppSick+ppPersonal+ppAbsent+ppAnnual+ppSwap+ppMaternity+ppOrdination+ppFuneral;
  var leaveDays = legacyLeaveDays;
  leaveTypesConfig.forEach(function(t) {
    if (legacyTypes.indexOf(t.id) === -1 && calLeave[t.id]) {
      leaveDays += calLeave[t.id];
    }
  });
  /* A scheduled rest day was already excluded from autoDays. */
  var actual=Math.max(0,autoDays-(leaveDays-leaveOnScheduledDaysOff));
  /* ── Half Welfare Rule ──
     ลาพักร้อน (annual) + สลับหยุด (swap) ได้รับสวัสดิการ 50%
     ⚠️ เพิ่ม 0.5 * halfWelfareDays กลับคืนใน actual เพื่อให้คูณกับ transport/food ถูกต้อง */
  var halfWelfareDays = 0;
  if (st.halfWelfareOnLeave) {
    var eligibleHalfDays = ppAnnual + ppSwap; // วันลาพักร้อน + สลับหยุด (หน่วย: วัน)
    halfWelfareDays = Math.min(eligibleHalfDays, leaveDays - leaveOnScheduledDaysOff);
  }
  var welfareActual = actual + halfWelfareDays * 0.5;
  var welfare={transport:st.transport*welfareActual,food:st.food*welfareActual,otFood:st.otFood*otFoodDays,night:st.nightRate*nightShiftDays};
  welfare.total=welfare.transport+welfare.food+welfare.otFood+welfare.night;

  /* ── Prorate ── */
  var isFullPeriod=(employedDaysInPeriod>=totalDaysInPeriod);
  var proratedSalary=isFullPeriod?st.salaryBase:Math.min(st.salaryBase,(st.salaryBase/30)*employedDaysInPeriod);
  var proratedHousing=isFullPeriod?st.housing:Math.min(st.housing,(st.housing/30)*employedDaysInPeriod);

  /* ── หักลาไม่ได้ค่าจ้าง ── */
  var unpaidLeaveDays = ppPersonalUnpaid + ppAbsent;
  leaveTypesConfig.forEach(function(t) {
    if (legacyTypes.indexOf(t.id) === -1 && calLeave[t.id] > 0) {
      if (t.is_paid === false) unpaidLeaveDays += calLeave[t.id];
      else if (t.wage_deduction) unpaidLeaveDays += calLeave[t.id] * t.wage_deduction;
    }
  });
  if(unpaidLeaveDays>0) proratedSalary=Math.max(0,proratedSalary-(st.salaryBase/30)*unpaidLeaveDays);

  /* ── KPI Calculation (Dual Mode) ── */
  var isBeforeEmployment = !!(dStart && end < dStart);
  var notEmployedYet = (employedDaysInPeriod === 0) || isBeforeEmployment;
  /* ⚠️ realtime mode: ถ้ารอบบิลยังไม่มาถึง (start > today) → ยังไม่ได้รับ KPI */
  var isFuturePeriod = (st.calcMode !== 'overall') && (start > todayDt);
  var skipKpi = notEmployedYet || isFuturePeriod;
  var kpiDailyType = st.kpiType || 'percent';
  var kpiDailyVal = num(st.kpiValue !== undefined ? st.kpiValue : st.kpiPercent);
  var kpiDailyMoney = skipKpi ? 0 : ((kpiDailyType === 'amount') ? kpiDailyVal : (proratedSalary * (kpiDailyVal / 100)));
  var kpiBonusType = st.kpiBonusType || 'percent';
  var kpiBonusMoney = skipKpi ? 0 : ((kpiBonusType === 'amount') ? kpiBonusVal : (proratedSalary * (kpiBonusVal / 100)));
  var kpiTotalMoney = kpiDailyMoney + kpiBonusMoney;
  var kpi = kpiTotalMoney;
  var kpiDailyPct = proratedSalary > 0 ? (kpiDailyMoney / proratedSalary * 100) : 0;
  var kpiBonusPct = proratedSalary > 0 ? (kpiBonusMoney / proratedSalary * 100) : 0;
  var kpiTotalPct = proratedSalary > 0 ? (kpiTotalMoney / proratedSalary * 100) : 0;

  var hasLeavePenalty=(ppSick>0||ppPersonal>0||ppAbsent>0||ppMaternity>0||ppOrdination>0||ppFuneral>0);
  leaveTypesConfig.forEach(function(t) {
    if (legacyTypes.indexOf(t.id) === -1 && calLeave[t.id] > 0 && t.docks_diligence) {
      hasLeavePenalty = true;
    }
  });
  var diligence=(hasLeavePenalty||notEmployedYet)?0:st.diligence;
  if(notEmployedYet){
    proratedSalary=0;
    proratedHousing=0;
    welfare={transport:0,food:0,otFood:0,night:0,total:0};
    ppTax=0;
    ppOther=0;
    ppSick=0; ppPersonal=0; ppAbsent=0; ppAnnual=0; ppSwap=0;
    ppMaternity=0; ppOrdination=0; ppFuneral=0; ppPersonalUnpaid=0;
    th=0; tp=0; otDays=0; autoDays=0; leaveDays=0; actual=0;
  }
  /* ⚠️ รางวัลอายุงาน: ไม่นับถ้ายังไม่เริ่มงาน หรือรอบบิลยังไม่มาถึง */
  if(skipKpi) ppServiceAward = 0;
  var base=proratedSalary+proratedHousing+ppServiceAward+diligence+kpi;

  /* ── ประกันสังคม ── */
  var socialSecurity=notEmployedYet?0:Math.min(750,Math.floor(proratedSalary*0.05));
  var deductions={social:socialSecurity,tax:ppTax,other:ppOther,total:socialSecurity+ppTax+ppOther};
  var gross=base+tp+welfare.total;

  return {
    otHours:th,otPay:tp,otDays:otDays,autoDays:autoDays,leaveDays:leaveDays,actualDays:actual,
    welfare:welfare,kpi:kpi,diligence:diligence,serviceAward:ppServiceAward,base:base,gross:gross,deductions:deductions,net:gross-deductions.total,
    hourlyRate:hourlyRate,kpiBonusPct:kpiBonusPct,kpiDailyPct:kpiDailyPct,kpiTotalPct:kpiTotalPct,kpiTotalMoney:kpiTotalMoney,
    kpiDailyMoney:kpiDailyMoney,kpiBonusMoney:kpiBonusMoney,kpiDailyType:kpiDailyType,kpiBonusType:kpiBonusType,
    ppSick:ppSick,ppPersonal:ppPersonal,ppAbsent:ppAbsent,ppAnnual:ppAnnual,ppSwap:ppSwap,
    ppMaternity:ppMaternity,ppOrdination:ppOrdination,ppFuneral:ppFuneral,ppPersonalUnpaid:ppPersonalUnpaid,
    ppTax:ppTax,ppOther:ppOther,ppServiceAward:ppServiceAward,
    proratedSalary:proratedSalary,proratedHousing:proratedHousing,isProrated:!isFullPeriod,employedDays:employedDaysInPeriod,totalDays:totalDaysInPeriod
  };
}

function paydayCountdown(){
  var st = settings(typeof currentPeriod !== 'undefined' ? currentPeriod : null);
  var day = st.payday || 25;
  var now = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  var target = getActualPaydayDate(now.getFullYear(), now.getMonth(), day);
  if (target < now) {
    var nm = now.getMonth() + 1, ny = now.getFullYear();
    if (nm > 11) { nm = 0; ny++; }
    target = getActualPaydayDate(ny, nm, day);
  }
  return Math.ceil((target - now) / 86400000);
}

/* ── monthStats: ใช้ periodFor เพื่อตัดตามวันตัดยอดบิล ──
   refDate = วันอ้างอิง (cutoff+1 ของเดือนนั้น) เพื่อให้ periodFor คืน billing period ที่ถูกต้อง
   ⚠️ เดิมใช้ calendar month (1-สิ้นเดือน) ซึ่งผิดเมื่อตั้งวันตัดรอบ */
function monthStats(y,m){
  var cutoff=settings().cutoff;
  if(!cutoff) return periodStats({start:new Date(y,m,1),end:new Date(y,m+1,0)});
  /* สร้าง refDate = วันที่ cutoff+1 ของเดือน m เพื่อให้ periodFor คืนรอบที่ end ตรงเดือน m */
  var refDay=Math.min(cutoff+1,daysInMonth(y,m));
  var ref=new Date(y,m,refDay);
  return periodStats(periodFor(ref));
}
