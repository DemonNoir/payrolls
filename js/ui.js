/* annualYear is declared in app.js after 'today' */

function showPage(name){
  ['calendar','dashboard','summary','annual'].forEach(function(p){
    $(p+'Page').classList.toggle('on',p===name);
    $('tab'+p.charAt(0).toUpperCase()+p.slice(1)).classList.toggle('on',p===name);
  });
  renderAll();
}

function renderInfo(){
  var st=settings();
  var curLabel=periodLabel(currentPeriod);
  var kpiBonusPct=getKpiBonusPct(curLabel);
  if(isNaN(kpiBonusPct))kpiBonusPct=0;
  var hourlyRate=getHourlyRate(kpiBonusPct);
  var rateStr=st.salaryBase>0?('ค่าจ้างฐาน '+hourlyRate.toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})+' บาท/ชม.'):'ยังไม่ตั้งเงินเดือน';
  var cutoff=st.cutoff?('ตัดรอบวันที่ '+st.cutoff):'ตามเดือนปฏิทิน';
  if($('topRateInfo')) $('topRateInfo').innerHTML='<span class="rate-info-main">'+rateStr+'</span><span class="rate-info-detail">'+cutoff+' · แตะเพื่อตั้งค่า</span>';
}

/* ── Dark Mode ── */
function applyTheme(t){
  document.documentElement.setAttribute('data-theme',t);
  var btn=$('themeBtn');
  if(btn) btn.innerText=(t==='dark')?'☀️':(t==='light')?'🌙':(t==='glass')?'💎':'🌓';
}
function toggleTheme(){
  var cur=document.documentElement.getAttribute('data-theme')||'auto';
  var next=cur==='auto'?'dark':cur==='dark'?'glass':cur==='glass'?'light':'auto';
  setLS('theme',next);applyTheme(next);
}
function initTheme(){
  var saved=getLS('theme')||'auto';
  applyTheme(saved);
}

/* ── Migration check ── */
function checkMigration(){
  var oldRate=getLS('ot_rate');
  var newSalary=getLS('ot_salary');
  var notice=$('migrationNotice');
  if(oldRate&&num(oldRate)>0&&(!newSalary||num(newSalary)<=0)){
    notice.classList.remove('hide');
  }else{
    notice.classList.add('hide');
  }
}

function renderCalendar(){
  var set=settings();
  $('monthLabel').innerText=periodLabel(currentPeriod);
  var curLabel=periodLabel(currentPeriod);
  var kpiBonusPct=getKpiBonusPct(curLabel);
  if(isNaN(kpiBonusPct))kpiBonusPct=0;
  var hourlyRate=getHourlyRate(kpiBonusPct);

  var data=getCal(), shifts=getShiftSchedule(), holidays=getHolidays(), grid=$('calendarGrid'); grid.innerHTML='';
  for(var i=0;i<currentPeriod.start.getDay();i++){var blank=document.createElement('div');blank.className='cell empty';grid.appendChild(blank)}

  var cur=new Date(currentPeriod.start), st=periodStats(currentPeriod), set=settings();
  
  var probationEnd = null;
  var isProbation = false;
  var probationDaysLeft = 0;
  if(set.startDate){
    var sd = parseDateKey(set.startDate);
    probationEnd = addDays(sd, 118); // 119 days total (start date + 118)
    var todayDt = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if(todayDt <= probationEnd){
      isProbation = true;
      probationDaysLeft = Math.floor((probationEnd - todayDt) / (1000 * 60 * 60 * 24));
    }
  }

  while(cur<=currentPeriod.end){
    var k=dateKey(cur), en=data[k], cls='', badge='', hname=holidayName(k, shifts, holidays);
    if(hname)cls+=' holiday';
    var ltCls={annual:'leave-annual',swap:'leave-swap',personal_paid:'leave-personal',personal_unpaid:'leave-personal',sick:'leave-sick',maternity:'leave-maternity',ordination:'leave-ordination',funeral:'leave-funeral'};
    var ltLabel={annual:'🏖️พักร้อน',swap:'🔄สลับ',personal_paid:'📋กิจ',personal_unpaid:'📋กิจ(ไม่รับ)',sick:'🤒ป่วย',maternity:'🤰คลอด',ordination:'🙏บวช',funeral:'🕯️ฌาปนกิจ'};
    var ltShort={annual:'พักร้อน',swap:'สลับ',personal_paid:'กิจ',personal_unpaid:'กิจ',sick:'ป่วย',maternity:'คลอด',ordination:'บวช',funeral:'ศพ'};
    var comboTitle='';
    if(en&&en.kind==='ot'){
      var ne = normalizeEntry(en);
      var hasLeave = false;
      var hasMoney = false;
      var totalH = 0;
      var badgeParts = [];
      var primaryMult = 1.5;
      var dayLeave = getEntryLeave(en);
      
      if(dayLeave){
        var dlShort = ltShort[dayLeave.leaveType] || 'ลา';
        var dlBadgeCls = ltCls[dayLeave.leaveType] || 'leave-sick';
        badgeParts.push('<span class="badge combined-badge '+dlBadgeCls+'" style="display:block">'+dlShort+' '+hours(dayLeave.hours)+'h</span>');
        comboTitle = (ltLabel[dayLeave.leaveType] || 'ใช้สิทธิ') + ' ' + hours(dayLeave.hours) + ' ชม.';
      }
      if(ne && ne.rates) {
        ne.rates.forEach(function(r) {
           var h = num(r.hours);
           if (h > 0) {
              totalH += h;
              if (r.payType === 'leave') hasLeave = true;
              else hasMoney = true;
              
              var m = num(r.multiplier);
              primaryMult = m;
              var bCls = (r.payType === 'leave' ? 'leave ' : '') + ((m === 1) ? 'm1' : (m === 3 ? 'm3' : '')) + (dayLeave ? ' combined-badge' : '');
              badgeParts.push('<span class="badge '+bCls+'" style="display:block; margin-top:'+(dayLeave?'1px':'2px')+'; font-size:'+(dayLeave?'8px':'9px')+'">'+hours(h) + ' ชม.</span>');
           }
        });
      }
      
      cls+=' '+(hasLeave && !hasMoney ? 'leave' : 'money')+(dayLeave?' combined':'');
      if (dayLeave && totalH > 0) comboTitle += ' · OT ' + hours(totalH) + ' ชม.';
      if (dayLeave || totalH > 0) {
        badge=badgeParts.join('');
      }
    }else if(en&&en.kind==='use'){
      var lt=en.leaveType||'_legacy';
      cls+=' use'; badge='<span class="badge '+(ltCls[lt]||'leave-sick')+'">'+(ltLabel[lt]||'ใช้สิทธิ')+' '+hours(en.hours)+'h</span>';
    }else if(en&&en.kind==='leave'){
      /* backward compat: old kind='leave' */
      var ltCls2={annual:'leave-annual',sick:'leave-sick',personal:'leave-personal',absent:'leave-absent'};
      var ltLabel2={annual:'🏖️พักร้อน',sick:'🤒ป่วย',personal:'📋กิจ',absent:'🚫ขาด'};
      var ltype2=en.leaveType||'sick';
      cls+=' use'; badge='<span class="badge '+(ltCls2[ltype2]||'leave-sick')+'">'+(ltLabel2[ltype2]||'ลา')+' '+hours(en.days)+'d</span>';
    }
    var cell=document.createElement('div');
    cell.className='cell'+cls+(cur.getDay()===6?' sat':'')+(k===dateKey(today)?' today':'');
    var shift=shifts[k];
    var shiftLabel=shift==='day'?'กะเช้า':shift==='night'?'กะดึก':shift==='off'?'หยุดตามกะ':'';
    cell.title=[shiftLabel, comboTitle, hname && hname!=='วันหยุดตามกะ'?hname:''].filter(Boolean).join(' · ');
    var isStart=(set.startDate&&k===set.startDate);
    var isProbationEndDay=(probationEnd && k===dateKey(probationEnd));
    var shiftIcon=shift==='night'?'🌙':shift==='day'?'☀️':en&&en.isNight?'🌙':'';
    var marker=[hname?'หยุด':'', shiftIcon].filter(Boolean).join(' ');
    cell.innerHTML=(marker?'<span class="holidayMark">'+marker+'</span>':'')+(isStart?'<span class="startMark">💼 เริ่มงาน</span>':'')+(isProbationEndDay&&!isStart?'<span class="probationMark">🏅 สิ้นสุดทดลองงาน</span>':'')+'<span class="num">'+cur.getDate()+'</span>'+badge;
    cell.setAttribute('data-date', k);
    cell.onclick=(function(key){return function(){
      if(window.multiSelectMode) {
        toggleMultiSelect(key, this);
      } else {
        openEntry(key);
      }
    }})(k);
    grid.appendChild(cell);
    cur=addDays(cur,1);
  }

  $('totalHours').innerText=hours(st.otHours);
  $('totalPay').innerText=money(st.otPay);
  var banks = getBanks();
  if($('valBank')) $('valBank').innerText=hours(banks.ot);
  if($('valAnnual')) $('valAnnual').innerText=hours(banks.annual);
  $('deductionBox').innerText='รายการหัก: '+money(st.deductions.total)+' · สุทธิ: '+money(st.net);
  $('paydayBox').innerText='เงินออกอีก '+paydayCountdown()+' วัน';

  checkMigration();
}

/* ── Goal Calculator ── */
function countRemainingDaysBreakdown(fromDate, endDate) {
  var workDays = 0, holidayDays = 0;
  var shifts = getShiftSchedule(), holidays = getHolidays(), wm = settings().weekendMode;
  var cur = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate() + 1);
  var end = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  while (cur <= end) {
    var k = dateKey(cur);
    if (isScheduledWorkday(k, shifts, holidays, wm)) workDays++;
    else holidayDays++;
    cur = addDays(cur, 1);
  }
  return { workDays: workDays, holidayDays: holidayDays };
}

function renderGoalCalc() {
  var gc = $('goalCard');
  if (!gc) return;

  /* ⚠️ คำนวณฐานรายได้เต็มรอบบิล (overall) เสมอ โดยไม่ผูกกับ calc_mode ของแดชบอร์ด
     เพราะเป้าหมายคือเงินสุทธิสิ้นรอบบิล หากใช้ realtime เงินเดือนจะถูก prorate ตามวันที่ผ่านไป
     ทำให้ยอด OT ที่ต้องทำเพิ่มเพี้ยนสูงเกินจริง */
  var st = periodStats(currentPeriod, undefined, 'overall');

  var s = settings(currentPeriod);
  if (!s.salaryBase || s.salaryBase <= 0) { gc.style.display = 'none'; return; }
  gc.style.display = '';

  /* วันที่ปัจจุบัน และ วันตัดรอบ */
  var todayDt = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  var cutoffEnd = currentPeriod.end;

  /* ถ้าพ้นตัดรอบแล้ว ซ่อน card */
  if (todayDt > cutoffEnd) { gc.style.display = 'none'; return; }

  var firstEligible = currentPeriod.start;
  if (s.startDate && parseDateKey(s.startDate) > firstEligible) firstEligible = parseDateKey(s.startDate);
  var breakdown = countRemainingDaysBreakdown(new Date(Math.max(todayDt, addDays(firstEligible, -1))), cutoffEnd);
  var remainWorkDays = breakdown.workDays;
  var remainHolidays = breakdown.holidayDays;
  var cutoffDateStr = cutoffEnd.getDate() + ' ' + MS[cutoffEnd.getMonth()];
  var projectedNet = st.net;
  var rate = st.hourlyRate;
  var ot15Rate = Math.round(rate * 1.5 * 100) / 100;
  var otFood = num(s.otFood);

  /* Update header: แสดงยอดคาดการณ์สิ้นรอบหากทำงานปกติ */
  if ($('goalCurrentNet')) $('goalCurrentNet').innerText = 'ฐานสิ้นรอบ ' + money(projectedNet);
  if ($('goalRemainingDays')) {
    var remainTxt = 'เหลือวันทำงานปกติ ' + remainWorkDays + ' วัน';
    if (remainHolidays > 0) remainTxt += ' · วันหยุด ' + remainHolidays + ' วัน';
    remainTxt += ' (ถึงตัดรอบ ' + cutoffDateStr + ')';
    $('goalRemainingDays').innerText = remainTxt;
  }

  /* คำนวณผล */
  var goalEl = $('goalIncome');
  var resultEl = $('goalResult');
  if (!goalEl || !resultEl) return;

  var goal = num(goalEl.value);
  if (!goal || goal <= 0) { resultEl.innerHTML = ''; return; }

  var needed = goal - projectedNet;

  if (needed <= 0) {
    resultEl.innerHTML = '<div class="goal-achieved">🎉 ทำงานตามปกติจนสิ้นรอบก็ถึงเป้าหมายแล้ว! (คาดว่าจะได้ ' + money(projectedNet) + ')</div>';
    return;
  }

  /* 1) แผนกะมาตรฐาน วันละ 2 ชม. (ได้รับค่าอาหาร OT วันละ otFood) */
  var earnPerDay2h = (ot15Rate * 2) + otFood;
  var daysPlan2h = Math.ceil(needed / earnPerDay2h);
  var canFit2h = (remainWorkDays > 0) && (daysPlan2h <= remainWorkDays);

  /* 2) แผนเฉลี่ยทุกวันทำงานปกติที่เหลือ */
  var avgHrs = 0;
  if (remainWorkDays > 0) {
    var pureAvg = needed / (ot15Rate * remainWorkDays);
    if (pureAvg < 2.0) {
      avgHrs = pureAvg;
    } else {
      var neededAfterFood = Math.max(0, needed - (remainWorkDays * otFood));
      avgHrs = Math.max(2.0, neededAfterFood / (ot15Rate * remainWorkDays));
    }
  }
  var avgHrsStr = avgHrs.toFixed(1);

  /* ข้อความประเมินสถานการณ์ (Feasibility) */
  var noteHtml = '';
  if (canFit2h) {
    noteHtml = '<div class="goal-note ok">✨ <b>เป้าหมายเป็นไปได้:</b> ทำ OT วันละ 2 ชม. เพียง ' + daysPlan2h + ' วัน (จาก ' + remainWorkDays + ' วันทำงานที่เหลือ) ก็จะบรรลุเป้าหมาย</div>';
  } else if (remainWorkDays > 0 && avgHrs <= 4.0) {
    noteHtml = '<div class="goal-note warn">⚡ <b>ต้องเพิ่มชั่วโมง:</b> ทำวันละ 2 ชม. อาจไม่ทันรอบนี้ ต้องเฉลี่ยทำวันละประมาณ ' + avgHrsStr + ' ชม. ในทุกวันทำงานปกติที่เหลือ</div>';
  } else {
    noteHtml = '<div class="goal-note danger">📌 <b>วันทำงานปกติไม่เพียงพอ:</b> วันทำงานปกติที่เหลือ (' + remainWorkDays + ' วัน) มีชั่วโมงไม่พอกับเป้าหมายนี้ — ต้องรอให้บริษัทมีประกาศเปิดกะ OT วันหยุดพิเศษ (3 เท่า) เพิ่มเติม</div>';
  }

  var html = '<div class="goal-stats-grid">' +
    '<div class="goal-stat-item">' +
      '<div class="goal-stat-label">ต้องหาเพิ่มอีก</div>' +
      '<div class="goal-stat-val text-orange">' + money(needed) + '</div>' +
    '</div>' +
    '<div class="goal-stat-item">' +
      '<div class="goal-stat-label">เรต OT วันปกติ (1.5×)</div>' +
      '<div class="goal-stat-val text-blue">' + money(ot15Rate) + '/ชม.</div>' +
    '</div>' +
  '</div>';

  html += '<div class="goal-plans">';

  /* แผน 1: กะมาตรฐาน 2 ชม. */
  var plan1Class = canFit2h ? 'ok' : 'warn';
  var plan1BadgeClass = canFit2h ? 'badge-ok' : 'badge-warn';
  var plan1Badge = canFit2h ? 'แนะนำ · ทำได้' : 'วันไม่พอ';
  var plan1Sub = canFit2h
    ? 'ทำเพียง ' + daysPlan2h + ' วัน (จาก ' + remainWorkDays + ' วันที่เหลือ) · ได้ค่าอาหาร OT วันละ ' + money(otFood)
    : 'ต้องการ ' + daysPlan2h + ' วัน (แต่วันทำงานปกติเหลือเพียง ' + remainWorkDays + ' วัน)';

  html += '<div class="goal-plan-card ' + plan1Class + '">' +
    '<div class="goal-plan-head">' +
      '<span class="goal-plan-name">⏱ กะปกติ (วันละ 2 ชม.)</span>' +
      '<span class="goal-badge ' + plan1BadgeClass + '">' + plan1Badge + '</span>' +
    '</div>' +
    '<div class="goal-plan-main">' +
      '<span class="goal-plan-value">' + daysPlan2h + '</span> ' +
      '<span class="goal-plan-unit">วัน</span> ' +
      '<span class="goal-plan-hrs">(' + (daysPlan2h * 2) + ' ชม.)</span>' +
    '</div>' +
    '<div class="goal-plan-desc">' + plan1Sub + '</div>' +
  '</div>';

  /* แผน 2: เฉลี่ยทุกวันทำงานที่เหลือ */
  if (remainWorkDays > 0) {
    var plan2Class = avgHrs <= 3.0 ? 'ok' : (avgHrs <= 4.5 ? 'warn' : 'danger');
    var plan2BadgeClass = avgHrs <= 3.0 ? 'badge-ok' : (avgHrs <= 4.5 ? 'badge-warn' : 'badge-danger');
    var plan2Badge = avgHrs <= 3.0 ? 'กำลังพอดี' : (avgHrs <= 4.5 ? 'ค่อนข้างหนัก' : 'หนักเกินไป');
    var plan2Sub = avgHrs <= 4.5
      ? 'ทำต่อเนื่องทุกวันทำงานปกติที่เหลือ ' + remainWorkDays + ' วัน'
      : 'เกินเวลาทำงานปกติที่ทำได้ต่อวันในวันทำงานปกติที่เหลือ (' + remainWorkDays + ' วัน)';

    html += '<div class="goal-plan-card ' + plan2Class + '">' +
      '<div class="goal-plan-head">' +
        '<span class="goal-plan-name">📅 เฉลี่ยทุกวันที่เหลือ</span>' +
        '<span class="goal-badge ' + plan2BadgeClass + '">' + plan2Badge + '</span>' +
      '</div>' +
      '<div class="goal-plan-main">' +
        '<span class="goal-plan-value">' + avgHrsStr + '</span> ' +
        '<span class="goal-plan-unit">ชม./วัน</span>' +
      '</div>' +
      '<div class="goal-plan-desc">' + plan2Sub + '</div>' +
    '</div>';
  }

  html += '</div>';
  html += noteHtml;

  resultEl.innerHTML = html;
}

function renderDashboard(){
  var curLabel=periodLabel(currentPeriod);
  var st=periodStats(currentPeriod), s=settings(currentPeriod);

  /* ── Probation Status Card ── */
  var pBox = $('probationBox');
  if(pBox){
    var probationEnd = null;
    var isProbation = false;
    var probationDaysLeft = 0;
    if(s.startDate){
      var sd = parseDateKey(s.startDate);
      probationEnd = addDays(sd, 118); // 119 days total (start date + 118)
      var todayDt = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      if(todayDt <= probationEnd){
        isProbation = true;
        probationDaysLeft = Math.floor((probationEnd - todayDt) / (1000 * 60 * 60 * 24));
      }
    }

    if(isProbation){
      var totalDays = 119;
      var daysPassed = totalDays - probationDaysLeft;
      var pct = Math.max(2, Math.min(100, (daysPassed / totalDays) * 100));
      var daysLabel = probationDaysLeft === 0 ? 'วันสุดท้าย! 🎉' : ('เหลืออีก <b>' + probationDaysLeft + '</b> วัน');
      pBox.innerHTML =
        '<div class="probation-card__header">' +
          '<span class="probation-card__label">🏅 ทดลองงาน</span>' +
          '<span class="probation-card__days">' + daysLabel + '</span>' +
        '</div>' +
        '<div class="probation-bar-track">' +
          '<div class="probation-bar-fill" style="width:' + pct + '%"></div>' +
        '</div>';
      pBox.classList.remove('hide');
    } else {
      /* ผ่านทดลองงานแล้ว — ซ่อนถาวร */
      pBox.classList.add('hide');
    }
  }

  $('dashOt').innerText=hours(st.otHours)+' ชม.';
  $('dashOtPay').innerText=money(st.otPay);
  var banks = getBanks();
  $('dashBank').innerText=hours(banks.ot)+' / '+hours(banks.annual)+' ชม.';
  
  var kpiDailyStr = (st.kpiDailyType === 'amount') ? money(st.kpiDailyMoney) : (hours(st.kpiDailyPct) + '%');
  var kpiBonusStr = (st.kpiBonusType === 'amount') ? money(st.kpiBonusMoney) : (hours(st.kpiBonusPct) + '%');
  $('dashKpi').innerText = kpiDailyStr + ' + ' + kpiBonusStr;
  $('dashKpiAmt').innerText=money(st.kpiTotalMoney)+' (KPI รวม)';
  
  var now = new Date();
  var actualPayday = getActualPaydayDate(now.getFullYear(), now.getMonth(), s.payday || 25);
  var isShifted = (actualPayday.getDate() !== (s.payday || 25));
  var paydayDays = paydayCountdown();
  $('dashPayday').innerText = paydayDays + ' วัน' + (isShifted ? ' (เลื่อนเป็นศุกร์ ' + actualPayday.getDate() + ' ' + MS[actualPayday.getMonth()] + ')' : '');
  
  $('dashNet').innerText=money(st.net);
  $('dashNetSub').innerText='รายได้ประจำ '+money(st.base)+' + OT '+money(st.otPay)+' + สวัสดิการ '+money(st.welfare.total)+' - รายการหัก '+money(st.deductions.total);
  $('dashHourlyRate').innerText=s.salaryBase>0?(st.hourlyRate.toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})+' บาท/ชม.'):'— (ยังไม่ตั้งเงินเดือน)';
  $('dashRateDetail').innerText='เงินเดือน '+money(s.salaryBase)+' · KPI Daily '+kpiDailyStr+' · KPI Bonus '+kpiBonusStr;

  /* Goal Calculator */
  renderGoalCalc();
  var gi = $('goalIncome');
  if (gi && !gi._goalWired) {
    gi._goalWired = true;
    gi.addEventListener('input', function() { renderGoalCalc(); });
  }

  drawCharts();
}

/* ── KPI Info Box ใน Settings ── */
function renderKpiInfo(){
  var curLabel=periodLabel(currentPeriod);
  var s=settings(currentPeriod);
  var salaryBase = num($('setSalaryBase') ? $('setSalaryBase').value : s.salaryBase);
  
  var kpiDailyType = radVal('kpiType') || s.kpiType || 'percent';
  var kpiDailyVal = num($('setKpi') ? $('setKpi').value : s.kpiValue);
  var kpiDailyMoney = (kpiDailyType === 'amount') ? kpiDailyVal : (salaryBase * (kpiDailyVal / 100));

  var kpiBonusType = radVal('kpiBonusType') || s.kpiBonusType || 'percent';
  var kpiBonusVal = num($('setKpiBonus') ? $('setKpiBonus').value : s.kpiBonusValue);
  var kpiBonusMoney = (kpiBonusType === 'amount') ? kpiBonusVal : (salaryBase * (kpiBonusVal / 100));

  var kpiTotalMoney = kpiDailyMoney + kpiBonusMoney;
  var baseCalc = salaryBase + kpiTotalMoney;
  var hourlyRate = Math.round(baseCalc / 30 / 8 * 100) / 100;
  
  var kpiDailyPct = salaryBase > 0 ? (kpiDailyMoney / salaryBase * 100) : 0;
  var kpiBonusPct = salaryBase > 0 ? (kpiBonusMoney / salaryBase * 100) : 0;
  var kpiTotalPct = salaryBase > 0 ? (kpiTotalMoney / salaryBase * 100) : 0;

  $('infoKpiDaily').innerText = (kpiDailyType === 'amount') ? money(kpiDailyVal) : (hours(kpiDailyVal) + '% (' + money(kpiDailyMoney) + ')');
  $('infoKpiBonus').innerText = (kpiBonusType === 'amount') ? money(kpiBonusVal) : (hours(kpiBonusVal) + '% (' + money(kpiBonusMoney) + ')');
  $('infoKpiTotal').innerText = money(kpiTotalMoney) + ' (' + hours(kpiTotalPct) + '%)';
  $('infoBase').innerText = money(baseCalc);
  $('infoHourlyRate').innerText = salaryBase > 0 ? (hourlyRate.toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})+' บาท/ชม.') : '— (ยังไม่ตั้งเงินเดือน)';

  var lbl = $('kpiBonusLabel');
  if (lbl) lbl.innerText = 'KPI Bonus รอบนี้';
}

function renderSummary(){
  var st=periodStats(currentPeriod), s=settings();
  var html = '';
  
  html += '<div class="row section-divider">📊 สถิติการทำงาน</div>';
  html += '<div class="row"><span>วันทำงานจริง</span><b>'+hours(st.actualDays)+' วัน</b></div>';
  html += '<div class="row"><span>วันที่ทำ OT</span><b>'+st.otDays+' วัน</b></div>';
  if(st.leaveDays>0){
    html += '<div class="row"><span>วันลา/หยุดทั้งหมด</span><b>'+hours(st.leaveDays)+' วัน</b></div>';
    if(st.ppAnnual>0) html += '<div class="row"><span>&nbsp;&nbsp;🏖️ ลาพักร้อน</span><b>'+hours(st.ppAnnual)+' วัน</b></div>';
    if(st.ppSwap>0) html += '<div class="row"><span>&nbsp;&nbsp;🔄 สลับหยุด</span><b>'+hours(st.ppSwap)+' วัน</b></div>';
    if(st.ppSick>0)   html += '<div class="row"><span>&nbsp;&nbsp;🤒 ลาป่วย</span><b>'+hours(st.ppSick)+' วัน</b></div>';
    if(st.ppPersonal>0) html += '<div class="row"><span>&nbsp;&nbsp;📋 ลากิจ</span><b>'+hours(st.ppPersonal)+' วัน</b></div>';
    if(st.ppAbsent>0) html += '<div class="row"><span>&nbsp;&nbsp;🚫 ขาดงาน</span><b>'+hours(st.ppAbsent)+' วัน</b></div>';
    if(st.ppMaternity>0) html += '<div class="row"><span>&nbsp;&nbsp;🤰 ลาคลอด</span><b>'+hours(st.ppMaternity)+' วัน</b></div>';
    if(st.ppOrdination>0) html += '<div class="row"><span>&nbsp;&nbsp;🙏 ลาบวช</span><b>'+hours(st.ppOrdination)+' วัน</b></div>';
    if(st.ppFuneral>0) html += '<div class="row"><span>&nbsp;&nbsp;🕯️ ลาฌาปนกิจ</span><b>'+hours(st.ppFuneral)+' วัน</b></div>';
  }

  html += '<div class="row section-divider">💰 รายได้พื้นฐาน</div>';
  if(st.isProrated){
    html += '<div class="row"><span>⚠ ทำงานในรอบนี้</span><b>'+st.employedDays+'/'+st.totalDays+' วัน (หาร 30)</b></div>';
    html += '<div class="row"><span>เงินเดือน (Prorate)</span><b>'+money(st.proratedSalary)+' จาก '+money(s.salaryBase)+'</b></div>';
    html += '<div class="row"><span>🏠 ค่าบ้าน (Prorate)</span><b>'+money(st.proratedHousing)+' จาก '+money(s.housing)+'</b></div>';
  }else{
    html += '<div class="row"><span>เงินเดือน</span><b>'+money(st.proratedSalary)+'</b></div>';
    html += '<div class="row"><span>🏠 ค่าบ้าน</span><b>'+money(st.proratedHousing)+'</b></div>';
  }

  html += '<div class="row section-divider">⚡ รายได้เพิ่มเติม</div>';
  html += '<div class="row"><span>⏱ ชั่วโมง OT</span><b>'+hours(st.otHours)+' ชม.</b></div>';
  html += '<div class="row"><span>รายได้ OT</span><b>'+money(st.otPay)+'</b></div>';
  html += '<div class="row"><span>🚗 ค่าเดินทาง</span><b>'+money(st.welfare.transport)+'</b></div>';
  html += '<div class="row"><span>🍱 ค่าอาหาร</span><b>'+money(st.welfare.food)+'</b></div>';
  html += '<div class="row"><span>🍜 ค่าอาหาร OT</span><b>'+money(st.welfare.otFood)+'</b></div>';
  html += '<div class="row"><span>🌙 ค่ากะดึก</span><b>'+money(st.welfare.night)+'</b></div>';
  html += '<div class="row"><span>📊 KPI</span><b>'+money(st.kpi)+'</b></div>';
  html += '<div class="row"><span>⭐ เบี้ยขยัน</span><b>'+money(st.diligence)+'</b></div>';
  html += '<div class="row"><span>🎁 รางวัลอายุงาน</span><b>'+money(st.serviceAward)+'</b></div>';

  html += '<div class="row section-divider">📉 รายการหัก</div>';
  html += '<div class="row"><span>🏥 ประกันสังคม</span><b>-'+money(st.deductions.social)+'</b></div>';
  html += '<div class="row"><span>🏛 ภาษี</span><b>-'+money(st.deductions.tax)+'</b></div>';
  html += '<div class="row"><span>🏷 หักอื่นๆ</span><b>-'+money(st.deductions.other)+'</b></div>';

  html += '<div class="row total-row"><span>💵 รายได้สุทธิ</span><b class="headline-number">'+money(st.net)+'</b></div>';

  $('monthlySummary').innerHTML = html;
  renderPayslip();
}

/* ── Annual Summary — Premium Redesign ── */
function renderAnnual(){
  var lbl=$('annualYearLabel');
  var sub=$('annualYearSub');
  if(lbl) lbl.innerText='พ.ศ. '+(annualYear+543);
  if(sub) sub.innerText='ค.ศ. '+annualYear;

  var totOtHours=0,totOtPay=0,totBase=0,totWelfare=0,totSocial=0,totTax=0,totOther=0,totNet=0,totDeduct=0;
  var monthData=[];

  for(var m=0;m<12;m++){
    var st=monthStats(annualYear,m);
    totOtHours+=st.otHours;totOtPay+=st.otPay;totBase+=st.base;totWelfare+=st.welfare.total;
    totSocial+=st.deductions.social;totTax+=st.deductions.tax;totOther+=st.deductions.other;totNet+=st.net;
    totDeduct+=st.deductions.total;
    monthData.push({name:MN[m],nameShort:MS[m],st:st});
  }

  // Average only across months after employment began and up to the current month.
  var annualStartDate=settings().startDate?parseDateKey(settings().startDate):null;
  var firstEligibleMonth=annualStartDate&&annualStartDate.getFullYear()===annualYear?annualStartDate.getMonth():
    (annualStartDate&&annualStartDate.getFullYear()>annualYear?12:0);
  var currentYear=today.getFullYear();
  var lastEligibleMonth=annualYear<currentYear?11:(annualYear===currentYear?today.getMonth():-1);
  var eligibleMonths=Math.max(0,lastEligibleMonth-firstEligibleMonth+1);

  /* ── Hero ── */
  var heroAmt=$('annualHeroAmount');
  if(heroAmt) heroAmt.innerText=num(totNet).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})+' บาท';

  /* ── Stats Cards ── */
  var otH=$('annualOtHours'),otP=$('annualOtPay');
  if(otH) otH.innerText=hours(totOtHours)+' ชม.';
  if(otP) otP.innerText=money(totOtPay);

  var baseEl=$('annualBaseTotal');
  if(baseEl) baseEl.innerText=money(totBase);

  var welEl=$('annualWelfareTotal');
  if(welEl) welEl.innerText=money(totWelfare);

  var dedEl=$('annualDeductTotal');
  if(dedEl) dedEl.innerText=money(totDeduct);

  /* ── Bar Chart ── */
  var canvas=$('annualBarChart');
  if(canvas){
    var chartLabels=[], chartValues=[];
    for(var i=0;i<12;i++){
      chartLabels.push(monthData[i].nameShort);
      chartValues.push(monthData[i].st.net);
    }
    drawAnnualBarChart(canvas,chartLabels,chartValues);
    var chartSub=$('annualChartSub');
    if(chartSub) chartSub.innerText=eligibleMonths
      ? 'เฉลี่ย '+money(totNet/eligibleMonths)+'/เดือน · '+eligibleMonths+' เดือน'
      : 'ยังไม่มีเดือนที่เริ่มงานในช่วงนี้';
  }

  /* ── Tax Card (ภ.ง.ด.91) ── */
  var taxBox=$('annualTaxBox');
  if(taxBox){
    taxBox.innerHTML=
      '<div class="tax-title">📋 ข้อมูลสำหรับยื่น ภ.ง.ด.91 ปี '+(annualYear+543)+'</div>'+
      '<div class="tax-row"><span>รายได้รวมทั้งปี (เงินเดือน+KPI+สวัสดิการ)</span><b>'+money(totBase+totWelfare)+'</b></div>'+
      '<div class="tax-row"><span>รายได้ OT ทั้งปี</span><b>'+money(totOtPay)+'</b></div>'+
      '<div class="tax-row"><span>ประกันสังคมที่หักทั้งปี</span><b>'+money(totSocial)+'</b></div>'+
      '<div class="tax-row"><span>ภาษีที่หักทั้งปี</span><b>'+money(totTax)+'</b></div>'+
      '<div class="tax-row-total"><span>รายได้สุทธิรวมทั้งปี</span><b>'+money(totNet)+'</b></div>';
  }

  /* ── Monthly Breakdown ── */
  var maxNet=0;
  for(var i=0;i<12;i++){if(monthData[i].st.net>maxNet)maxNet=monthData[i].st.net;}
  if(maxNet<=0) maxNet=1;

  var mEl=$('annualMonths');
  if(mEl){
    var html='';
    for(var i=0;i<12;i++){
      var md=monthData[i], s=md.st;
      var barW=Math.round((s.net/maxNet)*100);
      html+='<div class="annual-month-row" data-month="'+i+'">'+
        '<div class="annual-month-row-main">'+
          '<span class="annual-month-name">'+md.name+' <span class="annual-month-expand-icon">▼</span></span>'+
          '<span class="annual-month-ot">OT '+hours(s.otHours)+' ชม.</span>'+
          '<span class="annual-month-net">'+money(s.net)+'</span>'+
        '</div>'+
        '<div class="annual-month-bar"><div class="annual-month-bar-fill" style="width:'+barW+'%"></div></div>'+
        '<div class="annual-month-detail">'+
          '<div class="annual-month-detail-row"><span>เงินเดือน</span><b>'+money(s.proratedSalary)+'</b></div>'+
          '<div class="annual-month-detail-row"><span>ค่าบ้าน</span><b>'+money(s.proratedHousing)+'</b></div>'+
          '<div class="annual-month-detail-row"><span>KPI</span><b>'+money(s.kpi)+'</b></div>'+
          '<div class="annual-month-detail-row"><span>เบี้ยขยัน</span><b>'+money(s.diligence)+'</b></div>'+
          '<div class="annual-month-detail-row"><span>OT ('+hours(s.otHours)+' ชม.)</span><b>'+money(s.otPay)+'</b></div>'+
          '<div class="annual-month-detail-row"><span>สวัสดิการ</span><b>'+money(s.welfare.total)+'</b></div>'+
          '<div class="annual-month-detail-row"><span>ประกันสังคม</span><b>-'+money(s.deductions.social)+'</b></div>'+
          '<div class="annual-month-detail-row"><span>ภาษี</span><b>-'+money(s.deductions.tax)+'</b></div>'+
          '<div class="annual-month-detail-row"><span>หักอื่นๆ</span><b>-'+money(s.deductions.other)+'</b></div>'+
        '</div>'+
      '</div>';
    }
    mEl.innerHTML=html;

    /* Attach expand/collapse listeners */
    Array.prototype.forEach.call(mEl.querySelectorAll('.annual-month-row'),function(row){
      row.querySelector('.annual-month-row-main').onclick=function(){
        row.classList.toggle('expanded');
      };
    });
  }
}

/* ── Annual Bar Chart (12 เดือน) ── */
function drawAnnualBarChart(canvas,labels,values){
  var dpr=window.devicePixelRatio||1;
  var rect=canvas.getBoundingClientRect();
  var w=rect.width*dpr, h=rect.height*dpr;
  canvas.width=w; canvas.height=h;
  var ctx=canvas.getContext('2d');
  ctx.scale(dpr,dpr);
  var cw=rect.width, ch=rect.height;

  var bgColor=varColor('--canvas-bg')||'#ffffff';
  var labelColor=varColor('--canvas-label')||'#61708a';
  var lineColor=varColor('--line')||'#d9dee8';
  var blueColor=varColor('--blue')||'#3b6fd1';
  var greenColor=varColor('--green')||'#22865f';
  var panelColor=varColor('--panel')||'#ffffff';

  ctx.fillStyle=bgColor;
  ctx.fillRect(0,0,cw,ch);

  var padTop=28,padBottom=34,padLeft=12,padRight=12;
  var chartW=cw-padLeft-padRight;
  var chartH=ch-padTop-padBottom;

  var max=Math.max.apply(null,values.concat([1]));
  max=max*1.2;

  var n=values.length;
  var barGap=4;
  var barW=Math.max(8,(chartW/n)-barGap);
  var totalBarSpace=(barW+barGap)*n-barGap;
  var startX=padLeft+(chartW-totalBarSpace)/2;

  /* Grid lines */
  ctx.save();
  ctx.strokeStyle=lineColor;
  ctx.lineWidth=0.5;
  ctx.setLineDash([4,4]);
  var gridLines=4;
  for(var g=0;g<=gridLines;g++){
    var gy=padTop+(chartH/gridLines)*g;
    ctx.beginPath();
    ctx.moveTo(padLeft,gy);
    ctx.lineTo(cw-padRight,gy);
    ctx.stroke();
  }
  ctx.restore();

  /* Parse blue color for gradient */
  var r=parseInt(blueColor.slice(1,3),16)||59;
  var g2=parseInt(blueColor.slice(3,5),16)||111;
  var b=parseInt(blueColor.slice(5,7),16)||209;
  var gr=parseInt(greenColor.slice(1,3),16)||34;
  var gg=parseInt(greenColor.slice(3,5),16)||134;
  var gb=parseInt(greenColor.slice(5,7),16)||95;

  /* Bars */
  for(var i=0;i<n;i++){
    var barH=max>0?(values[i]/max)*chartH:0;
    var x=startX+(barW+barGap)*i;
    var y=padTop+chartH-barH;
    var barRadius=Math.min(barW/2,4);

    /* Bar gradient */
    var grad=ctx.createLinearGradient(0,y,0,padTop+chartH);
    grad.addColorStop(0,'rgba('+r+','+g2+','+b+',0.85)');
    grad.addColorStop(1,'rgba('+gr+','+gg+','+gb+',0.65)');

    /* Draw rounded bar */
    ctx.beginPath();
    if(barH>barRadius*2){
      ctx.moveTo(x,y+barRadius);
      ctx.arc(x+barRadius,y+barRadius,barRadius,Math.PI,Math.PI*1.5);
      ctx.arc(x+barW-barRadius,y+barRadius,barRadius,Math.PI*1.5,0);
      ctx.lineTo(x+barW,padTop+chartH);
      ctx.lineTo(x,padTop+chartH);
    }else if(barH>0){
      ctx.rect(x,y,barW,barH);
    }
    ctx.closePath();
    ctx.fillStyle=grad;
    ctx.fill();

    /* Value label above bar (only if nonzero) */
    if(values[i]>0){
      ctx.font='600 9px -apple-system,BlinkMacSystemFont,"Inter",system-ui,sans-serif';
      ctx.textAlign='center';
      ctx.fillStyle=blueColor;
      var displayVal;
      if(values[i]>=1000000) displayVal=(values[i]/1000000).toFixed(1)+'ล.';
      else if(values[i]>=10000) displayVal=Math.round(values[i]/1000)+'k';
      else if(values[i]>=1000) displayVal=(values[i]/1000).toFixed(1)+'k';
      else displayVal=Math.round(values[i]).toString();
      ctx.fillText(displayVal,x+barW/2,y-5);
    }

    /* X-axis label */
    ctx.font='600 10px -apple-system,BlinkMacSystemFont,"Inter",system-ui,sans-serif';
    ctx.textAlign='center';
    ctx.fillStyle=labelColor;
    ctx.fillText(labels[i],x+barW/2,ch-10);
  }
}

function renderHolidayList(){
  var h=getHolidays(), box=$('holidayList');
  box.innerHTML=h.length?h.map(function(x,i){
    return '<div class="holidayItem"><span><b>'+x.date+'</b><br>'+escapeHtml(x.name)+'</span><button data-edit="'+i+'">แก้ไข</button><button data-del="'+i+'">ลบ</button></div>';
  }).join(''):'<div class="mini">ยังไม่มีวันหยุด</div>';
  Array.prototype.forEach.call(box.querySelectorAll('[data-edit]'),function(b){b.onclick=function(){editHoliday(num(b.getAttribute('data-edit')))}});
  Array.prototype.forEach.call(box.querySelectorAll('[data-del]'),function(b){b.onclick=function(){deleteHoliday(num(b.getAttribute('data-del')))}});
}

function renderAll(){
  renderInfo();renderCalendar();renderDashboard();renderSummary();renderAnnual();renderHolidayList();renderKpiInfo();checkBackupWarning();checkForcedBackupReminder();refreshHistory();
}

function drawCharts(){
  var labels=[],hVals=[],iVals=[];
  /* เดินย้อน 5 รอบบิลจากรอบปัจจุบัน แล้วใช้ periodFor เพื่อตัดตามวันตัดยอดบิล */
  var periods=[];
  var p=currentPeriod;
  for(var i=0;i<6;i++){
    periods.unshift(p);
    p=periodFor(addDays(p.start,-1));
  }
  periods.forEach(function(per){
    var st=periodStats(per);
    /* ใช้เดือนของวันสิ้นสุดรอบบิลเป็น label */
    labels.push(MS[per.end.getMonth()]);
    hVals.push(st.otHours);
    iVals.push(st.net);
  });
  /* Update subtitle with current period's values */
  var curH=hVals[hVals.length-1], curI=iVals[iVals.length-1];
  if($('chartOtSub')) $('chartOtSub').innerText=hours(curH)+' ชม. รอบนี้';
  if($('chartIncomeSub')) $('chartIncomeSub').innerText=money(curI)+' รอบนี้';
  drawAreaChart($('hoursChart'),labels,hVals,'--blue',false);
  drawAreaChart($('incomeChart'),labels,iVals,'--green',true);
}

function varColor(name){return getComputedStyle(document.documentElement).getPropertyValue(name).trim()}

/* ── Google Weather-style Smooth Area Chart ── */
function drawAreaChart(canvas,labels,values,colorVar,isMoney){
  var dpr=window.devicePixelRatio||1;
  var rect=canvas.getBoundingClientRect();
  var w=rect.width*dpr, h=rect.height*dpr;
  canvas.width=w; canvas.height=h;
  var ctx=canvas.getContext('2d');
  ctx.scale(dpr,dpr);
  var cw=rect.width, ch=rect.height;

  /* ── Colors ── */
  var baseColor=varColor(colorVar)||'#3b6fd1';
  var bgColor=varColor('--canvas-bg')||'#ffffff';
  var labelColor=varColor('--canvas-label')||'#61708a';
  var lineColor=varColor('--line')||'#d9dee8';
  var panelColor=varColor('--panel')||'#ffffff';

  /* ── Background ── */
  ctx.fillStyle=bgColor;
  ctx.fillRect(0,0,cw,ch);

  /* ── Layout ── */
  var padTop=30, padBottom=36, padLeft=24, padRight=30;
  var chartW=cw-padLeft-padRight;
  var chartH=ch-padTop-padBottom;

  var max=Math.max.apply(null,values.concat([1]));
  /* Add 15% headroom */
  max=max*1.15;

  var n=values.length;
  if(n<2) return;

  /* ── Calculate data points ── */
  var points=[];
  for(var i=0;i<n;i++){
    var x=padLeft+(chartW/(n-1))*i;
    var y=padTop+chartH-(values[i]/max)*chartH;
    points.push({x:x,y:y});
  }

  /* ── Grid lines (subtle, horizontal dashed) ── */
  ctx.save();
  ctx.strokeStyle=lineColor;
  ctx.lineWidth=0.5;
  ctx.setLineDash([4,4]);
  var gridLines=4;
  for(var g=0;g<=gridLines;g++){
    var gy=padTop+(chartH/gridLines)*g;
    ctx.beginPath();
    ctx.moveTo(padLeft,gy);
    ctx.lineTo(cw-padRight,gy);
    ctx.stroke();
  }
  ctx.restore();

  /* ── Monotone cubic spline (prevents overshoot) ── */
  function bezierPath(pts){
    var n=pts.length;
    if(n<2) return;
    ctx.moveTo(pts[0].x,pts[0].y);
    if(n===2){ctx.lineTo(pts[1].x,pts[1].y);return;}

    /* Compute tangent slopes (Fritsch-Carlson monotone) */
    var slopes=[];
    for(var i=0;i<n-1;i++){
      var dx=pts[i+1].x-pts[i].x;
      slopes.push(dx===0?0:(pts[i+1].y-pts[i].y)/dx);
    }
    var tangents=[slopes[0]];
    for(var i=1;i<n-1;i++){
      if(slopes[i-1]*slopes[i]<=0){
        tangents.push(0);
      } else {
        tangents.push((slopes[i-1]+slopes[i])/2);
      }
    }
    tangents.push(slopes[n-2]);

    /* Monotone correction */
    for(var i=0;i<n-1;i++){
      if(Math.abs(slopes[i])<1e-6){tangents[i]=0;tangents[i+1]=0;continue;}
      var a=tangents[i]/slopes[i], b=tangents[i+1]/slopes[i];
      var s=a*a+b*b;
      if(s>9){var t=3/Math.sqrt(s);tangents[i]=t*a*slopes[i];tangents[i+1]=t*b*slopes[i];}
    }

    /* Draw cubic segments */
    for(var i=0;i<n-1;i++){
      var dx=pts[i+1].x-pts[i].x;
      var cx1=pts[i].x+dx/3;
      var cy1=pts[i].y+tangents[i]*dx/3;
      var cx2=pts[i+1].x-dx/3;
      var cy2=pts[i+1].y-tangents[i+1]*dx/3;
      ctx.bezierCurveTo(cx1,cy1,cx2,cy2,pts[i+1].x,pts[i+1].y);
    }
  }

  /* ── Gradient fill under curve ── */
  var grad=ctx.createLinearGradient(0,padTop,0,padTop+chartH);
  /* Parse base color to rgba */
  var r=parseInt(baseColor.slice(1,3),16)||59;
  var g2=parseInt(baseColor.slice(3,5),16)||111;
  var b=parseInt(baseColor.slice(5,7),16)||209;
  grad.addColorStop(0,'rgba('+r+','+g2+','+b+',0.25)');
  grad.addColorStop(0.6,'rgba('+r+','+g2+','+b+',0.08)');
  grad.addColorStop(1,'rgba('+r+','+g2+','+b+',0.01)');

  ctx.beginPath();
  bezierPath(points);
  ctx.lineTo(points[n-1].x,padTop+chartH);
  ctx.lineTo(points[0].x,padTop+chartH);
  ctx.closePath();
  ctx.fillStyle=grad;
  ctx.fill();

  /* ── Main line ── */
  ctx.beginPath();
  bezierPath(points);
  ctx.strokeStyle=baseColor;
  ctx.lineWidth=2.5;
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.stroke();

  /* ── Data point dots + value labels ── */
  ctx.font='600 11px -apple-system,BlinkMacSystemFont,"Inter",system-ui,sans-serif';
  ctx.textAlign='center';
  points.forEach(function(pt,i){
    /* Outer glow */
    ctx.beginPath();
    ctx.arc(pt.x,pt.y,6,0,Math.PI*2);
    ctx.fillStyle=panelColor;
    ctx.fill();

    /* Inner dot */
    ctx.beginPath();
    ctx.arc(pt.x,pt.y,3.5,0,Math.PI*2);
    ctx.fillStyle=baseColor;
    ctx.fill();

    /* Value label above point — skip last point (pill shows it) */
    if(i===points.length-1) return;
    var val=values[i];
    var displayVal;
    if(isMoney){
      if(val>=1000000) displayVal=(val/1000000).toFixed(1)+'ล้าน';
      else if(val>=10000) displayVal=Math.round(val/1000)+'พัน';
      else if(val>=1000) displayVal=(val/1000).toFixed(1)+'พัน';
      else displayVal=Math.round(val).toString();
    } else {
      displayVal=String(Math.round(val*10)/10);
    }
    ctx.fillStyle=baseColor;
    ctx.font='700 12px -apple-system,BlinkMacSystemFont,"Inter",system-ui,sans-serif';
    ctx.fillText(displayVal,pt.x,pt.y-14);
  });

  /* ── X-axis labels ── */
  ctx.font='600 12px -apple-system,BlinkMacSystemFont,"Inter",system-ui,sans-serif';
  ctx.fillStyle=labelColor;
  points.forEach(function(pt,i){
    ctx.fillText(labels[i],pt.x,ch-10);
  });

  /* ── Highlight current period (last point) with accent pill ── */
  var last=points[n-1];
  var pillVal=isMoney?Math.round(values[n-1]/1000)+'พัน':String(Math.round(values[n-1]*10)/10);
  ctx.font='700 11px -apple-system,BlinkMacSystemFont,"Inter",system-ui,sans-serif';
  var tw=ctx.measureText(pillVal).width;
  var pw=tw+16, ph=22;
  /* Clamp pill so it doesn't overflow canvas right edge */
  var pillCenterX=Math.min(last.x, cw-pw/2-4);
  var px=pillCenterX-pw/2, py=last.y-38;
  /* Pill background */
  ctx.beginPath();
  var pillR=ph/2;
  ctx.moveTo(px+pillR,py);ctx.lineTo(px+pw-pillR,py);
  ctx.arc(px+pw-pillR,py+pillR,pillR,-Math.PI/2,Math.PI/2);
  ctx.lineTo(px+pillR,py+ph);
  ctx.arc(px+pillR,py+pillR,pillR,Math.PI/2,Math.PI*1.5);
  ctx.closePath();
  ctx.fillStyle=baseColor;
  ctx.fill();
  /* Pill text */
  ctx.fillStyle='#ffffff';
  ctx.fillText(pillVal,pillCenterX,py+ph/2+4);

  /* Pill arrow pointing down to actual data point */
  ctx.beginPath();
  ctx.moveTo(last.x-4,py+ph);
  ctx.lineTo(last.x,py+ph+5);
  ctx.lineTo(last.x+4,py+ph);
  ctx.closePath();
  ctx.fillStyle=baseColor;
  ctx.fill();
}



/* ==================================================
   Long-Press Multi-Select Logic
================================================== */
window.multiSelectMode = false;
window.selectedDates = new Set();
let longPressTimer = null;
let touchMoved = false;
let startCell = null;
let gridRect = null;
let touchStartX = 0;
let touchStartY = 0;

function toggleMultiSelect(dateKey, cellElement) {
  if (window.selectedDates.has(dateKey)) {
    window.selectedDates.delete(dateKey);
    cellElement.classList.remove('selected');
  } else {
    window.selectedDates.add(dateKey);
    cellElement.classList.add('selected');
  }
  updateActionBar();
}

function updateActionBar() {
  const bar = $('multiSelectActionBar');
  if (!bar) return;
  const count = window.selectedDates.size;
  $('msCountLabel').innerText = 'เลือกแล้ว ' + count + ' วัน';
  if (count === 0 && window.multiSelectMode) {
    // Keep mode active but show 0
  }
}

function enterMultiSelectMode(cell, dateKey) {
  if (window.multiSelectMode) return;
  window.multiSelectMode = true;
  
  if (navigator.vibrate) {
    navigator.vibrate(50);
  }
  
  $('multiSelectActionBar').classList.add('show');
  
  // Select the initial cell
  if (!window.selectedDates.has(dateKey)) {
    window.selectedDates.add(dateKey);
    cell.classList.add('selected');
  }
  updateActionBar();
}

function exitMultiSelectMode() {
  window.multiSelectMode = false;
  window.selectedDates.clear();
  $('multiSelectActionBar').classList.remove('show');
  const cells = document.querySelectorAll('.cell.selected');
  cells.forEach(c => c.classList.remove('selected'));
}

function initMultiSelect() {
  const grid = $('calendarGrid');
  if (!grid) return;
  
  function getCellFromEvent(e) {
    let clientX, clientY;
    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }
    const el = document.elementFromPoint(clientX, clientY);
    if (el && el.closest('.cell')) {
      return el.closest('.cell');
    }
    return null;
  }
  
  function handleDown(e) {
    if (e.touches && e.touches.length > 1) return; // ignore multi-touch
    const cell = e.target.closest('.cell');
    if (!cell) return;
    
    const dateKey = cell.getAttribute('data-date');
    if (!dateKey) return;
    
    touchMoved = false;
    startCell = cell;
    // เก็บตำแหน่งเริ่มต้นเพื่อเช็ค threshold
    if (e.touches && e.touches.length > 0) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    } else {
      touchStartX = e.clientX;
      touchStartY = e.clientY;
    }
    
    if (!window.multiSelectMode) {
      longPressTimer = setTimeout(() => {
        enterMultiSelectMode(cell, dateKey);
      }, 450); // 450ms long press
    } else {
      // already in multi-select mode, dragging will just select
    }
  }
  
  function handleMove(e) {
    // ยกเลิก timer เมื่อเคลื่อนเกิน 10px เพื่อไม่ให้การสั่นเล็กน้อยรบกวน
    let curX, curY;
    if (e.touches && e.touches.length > 0) {
      curX = e.touches[0].clientX;
      curY = e.touches[0].clientY;
    } else {
      curX = e.clientX;
      curY = e.clientY;
    }
    const moved = Math.abs(curX - touchStartX) > 10 || Math.abs(curY - touchStartY) > 10;
    
    if (moved) {
      touchMoved = true;
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    }
    
    if (window.multiSelectMode) {
      // Avoid default scroll ONLY if moving on calendar in multi-select mode
      e.preventDefault(); 
      
      const cell = getCellFromEvent(e);
      if (cell) {
        const dateKey = cell.getAttribute('data-date');
        if (dateKey && !window.selectedDates.has(dateKey)) {
          window.selectedDates.add(dateKey);
          cell.classList.add('selected');
          updateActionBar();
        }
      }
      
      // Auto-scroll logic (basic)
      let clientY = e.touches ? e.touches[0].clientY : e.clientY;
      if (clientY < 100) {
        window.scrollBy(0, -10);
      } else if (clientY > window.innerHeight - 100) {
        window.scrollBy(0, 10);
      }
    }
  }
  
  function handleUp(e) {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  }

  grid.addEventListener('touchstart', handleDown, { passive: false });
  grid.addEventListener('touchmove', handleMove, { passive: false });
  grid.addEventListener('touchend', handleUp);
  grid.addEventListener('touchcancel', handleUp);
  
  grid.addEventListener('mousedown', handleDown);
  window.addEventListener('mousemove', (e) => {
    if (e.buttons === 1) handleMove(e); // only if mouse is down
  });
  window.addEventListener('mouseup', handleUp);
  
  // Bind actions
  $('msCancelBtn').onclick = exitMultiSelectMode;
  $('msEditBtn').onclick = openBatchEdit;
  $('closeBatchEditTopBtn').onclick = () => {
    $('batchEditOverlay').classList.remove('show');
    if (window.multiSelectMode) {
      $('multiSelectActionBar').classList.add('show');
    }
  };
  
  // Batch Form Toggles — 3 modes: ot / use / holiday
  document.querySelectorAll('input[name="batchEntryKind"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      const v = e.target.value;
      $('batchOtFields').classList.toggle('hide', v !== 'ot');
      $('batchUseFields').classList.toggle('hide', v !== 'use');
      $('batchHolidayFields').classList.toggle('hide', v !== 'holiday');
    });
  });
  
  
  $('batchClearBtn').onclick = () => {
    if(confirm('ยืนยันการล้างข้อมูลทั้งหมดใน ' + window.selectedDates.size + ' วันที่เลือก?')) {
      let data = getCal();
      window.selectedDates.forEach(k => {
        delete data[k];
      });
      setCal(data);
      renderCalendar();
      $('batchEditOverlay').classList.remove('show');
      exitMultiSelectMode();
    }
  };
  
  $('batchSaveBtn').onclick = saveBatchEdit;
}

// Override init() to add initMultiSelect
const originalInit = window.onload;
window.onload = function() {
  if (originalInit) originalInit();
  initMultiSelect();
  
  // Populate leave types in batch modal
  const batchLt = $('batchLeaveType');
  if (batchLt) {
    batchLt.innerHTML = '';
    const types = getLeaveTypes();
    types.forEach(t => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.innerText = t.name_th || t.name || t.id;
      batchLt.appendChild(opt);
    });
  }
};

function openBatchEdit() {
  if (window.selectedDates.size === 0) {
    alert('กรุณาเลือกอย่างน้อย 1 วัน');
    return;
  }
  
  // Warning check
  let countExisting = 0;
  let data = getCal();
  window.selectedDates.forEach(k => {
    if (data[k]) countExisting++;
  });
  
  if (countExisting > 0) {
    $('batchEditWarning').innerText = '⚠️ มี ' + countExisting + ' วันที่มีข้อมูลอยู่แล้ว (การบันทึกจะเขียนทับข้อมูลเดิม)';
  } else {
    $('batchEditWarning').innerText = '⚠️ การบันทึกนี้จะเขียนทับข้อมูลเดิมทั้งหมดในวันที่เลือก';
  }
  
  $('batchEditTitle').innerText = 'แก้ไข ' + window.selectedDates.size + ' วัน';
  
  // Repopulate leave types every time (in case not yet loaded)
  const batchLt = $('batchLeaveType');
  if (batchLt) {
    batchLt.innerHTML = '';
    const types = getLeaveTypes();
    types.forEach(t => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.innerText = t.name_th || t.name || t.id;
      batchLt.appendChild(opt);
    });
  }

  // Reset form to OT mode every time modal opens
  document.querySelector('input[name="batchEntryKind"][value="ot"]').checked = true;
  $('batchOtFields').classList.remove('hide');
  $('batchUseFields').classList.add('hide');
  $('batchUseHours').value = '';
  
  const shifts = getShiftSchedule();
  const nightDates = [...window.selectedDates].filter(k => isNightAttendance(data[k], shifts[k])).length;
  $('batchEntryNight').checked = nightDates === window.selectedDates.size;
  $('batchEntryNight').indeterminate = nightDates > 0 && nightDates < window.selectedDates.size;
  $('batchHolidayName').value = '';
  // Hide holiday fields on reset
  $('batchHolidayFields').classList.add('hide');

  // ซ่อน 1.5x ถ้าทุกวันที่เลือกเป็นวันหยุด (ไม่มีค่า 1.5x ในวันหยุด)
  const allHoliday = [...window.selectedDates].every(k => isHolidayKey(k));
  
  // Clear and add first default rate row for batch edit
  const batchContainer = $('batchRateRowsContainer');
  if (batchContainer) {
    batchContainer.innerHTML = '';
    if (typeof addRateRow === 'function') {
      addRateRow(0, '', allHoliday ? 3 : 1.5, 'money', allHoliday, 'batchRateRowsContainer', 'batch_');
    }
  }

  $('batchEditOverlay').classList.add('show');
  $('multiSelectActionBar').classList.remove('show');
}

function saveBatchEdit() {
  const kind = document.querySelector('input[name="batchEntryKind"]:checked').value;
  const isOT = kind === 'ot';
  const isUse = kind === 'use';
  const isHoliday = kind === 'holiday';
  const isNight = $('batchEntryNight').checked;

  if (isHoliday) {
    const holidayNameStr = ($('batchHolidayName').value || '').trim() || 'วันหยุดนักขัตฤกษ์';
    let h = getHolidays();
    let data = getCal();
    window.selectedDates.forEach(k => {
      // บันทึกวันหยุด
      const ex = h.find(x => x.date === k);
      if (ex) { ex.name = holidayNameStr; }
      else { h.push({ date: k, name: holidayNameStr }); }
      
      // บันทึกกะดึกถ้าเลือก
      if (isNight) {
        if (data[k]) { data[k].isNight = true; }
        else { data[k] = { kind: 'ot', rates: [], isNight: true }; }
      }
    });
    setHolidays(h);
    if (isNight) setCal(data);
    
    renderCalendar();
    $('batchEditOverlay').classList.remove('show');
    exitMultiSelectMode();
    return;
  }

  let hoursVal = isUse ? parseFloat($('batchUseHours').value) : 0;
  const leaveType = $('batchLeaveType').value;
  
  var ratesArr = [];
  var totalBatchH = 0;
  var hasHolidayMultiplier = false;

  if (isOT) {
    var rows = document.querySelectorAll('#batchRateRowsContainer .rate-row');
    rows.forEach(function(row) {
       var idx = row.getAttribute('data-rate-index');
       var h = num(row.querySelector('.rateHours').value);
       var multInput = document.querySelector('input[name="batch_multiplier_'+idx+'"]:checked');
       var payInput = document.querySelector('input[name="batch_payType_'+idx+'"]:checked');
       if(multInput && payInput && h > 0){
          var m = num(multInput.value);
          var pt = payInput.value;
          if (m === 1 || m === 3) hasHolidayMultiplier = true;
          ratesArr.push({
             hours: h,
             multiplier: m,
             payType: pt
          });
          totalBatchH += h;
       }
    });
  }

  if (isNaN(hoursVal) || hoursVal <= 0) hoursVal = 0;

  // ถ้าเลือก "ใช้วันหยุด" ต้องระบุชั่วโมง (ยกเว้นถ้าติ๊กกะดึกอย่างเดียว)
  if (isUse && hoursVal <= 0 && !isNight) {
    alert('กรุณาระบุจำนวนชั่วโมงที่ใช้');
    return;
  }

  // ถ้าเลือก OT แต่ไม่ได้กรอกชั่วโมงและไม่ได้ติ๊กกะดึก → ไม่ทำอะไร
  if (isOT && totalBatchH <= 0 && !isNight) {
    alert('กรุณาระบุชั่วโมง OT หรือติ๊กเข้ากะดึก');
    return;
  }

  let data = getCal();
  const shifts = getShiftSchedule();
  let hList = getHolidays();
  let updatedHolidays = false;

  window.selectedDates.forEach(k => {
    const dateIsNight = $('batchEntryNight').indeterminate ? isNightAttendance(data[k], shifts[k]) : isNight;
    if (isOT && totalBatchH > 0) {
      // Auto mark holiday for 1.0x or 3.0x
      if (hasHolidayMultiplier && !isHolidayKey(k, shifts, hList)) {
        if (!hList.find(x => x.date === k)) {
          hList.push({ date: k, name: 'วันหยุดนักขัตฤกษ์' });
          updatedHolidays = true;
        }
      }
      
      // OT mode: เขียนทับ พร้อม isNight (เซฟเป็น format rates[])
      // Note: total / credit will be computed dynamically in getCal / periodStats if not present, or we can leave them out and let periodStats calculate them.
      // Wait, saveEntry calculates rate and total right away. We should probably do that too.
      var curLabel = periodLabel(currentPeriod);
      var kpiBonusPct = typeof getKpiBonusPct === 'function' ? getKpiBonusPct(curLabel) : 0;
      var rate = typeof getHourlyRate === 'function' ? getHourlyRate(kpiBonusPct) : 0;
      
      var finalRates = ratesArr.map(function(r) {
         return {
            hours: r.hours,
            multiplier: r.multiplier,
            payType: r.payType,
            rate: rate,
            total: r.payType === 'money' ? (rate * r.hours * r.multiplier) : 0,
            credit: r.payType === 'leave' ? r.hours : 0,
            kpiBonusPctAtSave: kpiBonusPct
         };
      });
      
      data[k] = { 
        kind: 'ot', 
        rates: finalRates, 
        isNight: dateIsNight
      };
    } else if (isUse && hoursVal > 0) {
      // ใช้วันหยุด mode: เขียนทับ พร้อม isNight
      data[k] = { kind: 'use', hours: hoursVal, leaveType: leaveType, isNight: dateIsNight };
    } else if (isNight) {
      // กะดึกอย่างเดียว: MERGE ไม่ overwrite ข้อมูลเดิม
      if (data[k]) {
        data[k].isNight = true;   // อัปเดตเฉพาะ flag กะดึก
      } else {
        // สร้างใหม่เป็นกะดึกอย่างเดียว (rates ว่างเปล่า)
        data[k] = { kind: 'ot', rates: [], isNight: true };
      }
    }
    // ถ้าไม่มีอะไรเลยก็ไม่ทำอะไร (ป้องกัน delete ข้อมูลเดิม)
  });

  if (updatedHolidays) setHolidays(hList);
  setCal(data);
  renderCalendar();
  $('batchEditOverlay').classList.remove('show');
  exitMultiSelectMode();
}

/* ═══════════════════════════════════
   Shift Pattern Engine
   ═══════════════════════════════════ */

var shiftPatternSequence = [
  { type: 'day', label: 'เช้า', icon: '☀️' },
  { type: 'day', label: 'เช้า', icon: '☀️' },
  { type: 'night', label: 'ดึก', icon: '🌙' },
  { type: 'night', label: 'ดึก', icon: '🌙' },
  { type: 'off', label: 'หยุด', icon: '🏖️' },
  { type: 'off', label: 'หยุด', icon: '🏖️' }
];

var lastShiftPatternBackup = null;

var SHIFT_PRESETS = {
  '4-2': [
    { type: 'day', label: 'เช้า', icon: '☀️' },
    { type: 'day', label: 'เช้า', icon: '☀️' },
    { type: 'night', label: 'ดึก', icon: '🌙' },
    { type: 'night', label: 'ดึก', icon: '🌙' },
    { type: 'off', label: 'หยุด', icon: '🏖️' },
    { type: 'off', label: 'หยุด', icon: '🏖️' }
  ],
  '6-2': [
    { type: 'day', label: 'เช้า', icon: '☀️' },
    { type: 'day', label: 'เช้า', icon: '☀️' },
    { type: 'day', label: 'เช้า', icon: '☀️' },
    { type: 'night', label: 'ดึก', icon: '🌙' },
    { type: 'night', label: 'ดึก', icon: '🌙' },
    { type: 'night', label: 'ดึก', icon: '🌙' },
    { type: 'off', label: 'หยุด', icon: '🏖️' },
    { type: 'off', label: 'หยุด', icon: '🏖️' }
  ],
  'weekly-rot': [
    { type: 'day', label: 'เช้า', icon: '☀️' },
    { type: 'day', label: 'เช้า', icon: '☀️' },
    { type: 'day', label: 'เช้า', icon: '☀️' },
    { type: 'day', label: 'เช้า', icon: '☀️' },
    { type: 'day', label: 'เช้า', icon: '☀️' },
    { type: 'day', label: 'เช้า', icon: '☀️' },
    { type: 'off', label: 'หยุด', icon: '🏖️' },
    { type: 'night', label: 'ดึก', icon: '🌙' },
    { type: 'night', label: 'ดึก', icon: '🌙' },
    { type: 'night', label: 'ดึก', icon: '🌙' },
    { type: 'night', label: 'ดึก', icon: '🌙' },
    { type: 'night', label: 'ดึก', icon: '🌙' },
    { type: 'night', label: 'ดึก', icon: '🌙' },
    { type: 'off', label: 'หยุด', icon: '🏖️' }
  ]
};

function openShiftPatternModal() {
  var overlay = $('shiftPatternOverlay');
  if (!overlay) return;

  // Set default anchor date to current period start or today
  var anchorInput = $('patternAnchorDate');
  if (anchorInput && !anchorInput.value) {
    var pStart = currentPeriod && currentPeriod.start ? currentPeriod.start : new Date();
    anchorInput.value = dateKey(pStart);
  }

  // Render steps
  renderPatternSteps();

  // Hide result banner
  var banner = $('patternResultBanner');
  if (banner) banner.className = 'pattern-result-banner hide';

  // Show/hide undo
  var undoBtn = $('patternUndoBtn');
  if (undoBtn) undoBtn.classList.toggle('hide', !lastShiftPatternBackup);

  overlay.classList.add('show');
}

function closeShiftPatternModal() {
  var overlay = $('shiftPatternOverlay');
  if (overlay) overlay.classList.remove('show');
}

function renderPatternSteps() {
  var list = $('patternStepList');
  if (!list) return;

  if ($('patternCycleDays')) {
    $('patternCycleDays').innerText = shiftPatternSequence.length;
  }

  var html = '';
  shiftPatternSequence.forEach(function(step, idx) {
    var stepClass = 'step-' + step.type;
    html += '<div class="pattern-step-item ' + stepClass + '" data-step-idx="' + idx + '" title="แตะเพื่อเปลี่ยนประเภท">' +
      '<span class="pattern-step-day">D' + (idx + 1) + '</span>' +
      '<span class="pattern-step-icon">' + step.icon + '</span>' +
      '<span class="pattern-step-label">' + step.label + '</span>' +
    '</div>';
  });
  list.innerHTML = html;

  // Bind click to toggle day type
  list.querySelectorAll('.pattern-step-item').forEach(function(el) {
    el.onclick = function() {
      var idx = parseInt(el.getAttribute('data-step-idx'), 10);
      cycleStepType(idx);
    };
  });
}

function cycleStepType(idx) {
  var current = shiftPatternSequence[idx];
  if (!current) return;
  if (current.type === 'day') {
    shiftPatternSequence[idx] = { type: 'night', label: 'ดึก', icon: '🌙' };
  } else if (current.type === 'night') {
    shiftPatternSequence[idx] = { type: 'off', label: 'หยุด', icon: '🏖️' };
  } else {
    shiftPatternSequence[idx] = { type: 'day', label: 'เช้า', icon: '☀️' };
  }

  // Deselect preset buttons if modified
  document.querySelectorAll('.pattern-preset-btn').forEach(function(b) {
    b.classList.toggle('active', b.getAttribute('data-preset') === 'custom');
  });
  if ($('customCycleControls')) $('customCycleControls').classList.remove('hide');

  renderPatternSteps();
}

function setShiftPreset(presetName) {
  document.querySelectorAll('.pattern-preset-btn').forEach(function(b) {
    b.classList.toggle('active', b.getAttribute('data-preset') === presetName);
  });

  var customControls = $('customCycleControls');
  if (presetName === 'custom') {
    if (customControls) customControls.classList.remove('hide');
  } else {
    if (customControls) customControls.classList.add('hide');
    if (SHIFT_PRESETS[presetName]) {
      shiftPatternSequence = JSON.parse(JSON.stringify(SHIFT_PRESETS[presetName]));
    }
  }
  renderPatternSteps();
}

function addShiftStep() {
  if (shiftPatternSequence.length >= 28) return;
  shiftPatternSequence.push({ type: 'day', label: 'เช้า', icon: '☀️' });
  renderPatternSteps();
}

function removeShiftStep() {
  if (shiftPatternSequence.length <= 2) return;
  shiftPatternSequence.pop();
  renderPatternSteps();
}

function executeGenerateShiftPattern() {
  var anchorVal = $('patternAnchorDate') ? $('patternAnchorDate').value : '';
  if (!anchorVal) {
    alert('กรุณาเลือกวันเริ่มนับรอบ');
    return;
  }
  var anchorDt = parseDateKey(anchorVal);
  if (isNaN(anchorDt.getTime())) {
    alert('รูปแบบวันเริ่มนับรอบไม่ถูกต้อง');
    return;
  }

  var rangeChoice = $('patternRangeSelect') ? $('patternRangeSelect').value : 'current_period';
  var rangeStart, rangeEnd;
  var curY = currentPeriod.end.getFullYear(), curM = currentPeriod.end.getMonth();

  if (rangeChoice === 'current_period') {
    rangeStart = new Date(currentPeriod.start.getFullYear(), currentPeriod.start.getMonth(), currentPeriod.start.getDate());
    rangeEnd = new Date(currentPeriod.end.getFullYear(), currentPeriod.end.getMonth(), currentPeriod.end.getDate());
  } else if (rangeChoice === 'current_month') {
    rangeStart = new Date(curY, curM, 1);
    rangeEnd = new Date(curY, curM + 1, 0);
  } else if (rangeChoice === 'next_month') {
    rangeStart = new Date(curY, curM + 1, 1);
    rangeEnd = new Date(curY, curM + 2, 0);
  } else if (rangeChoice === '3_months') {
    rangeStart = new Date(curY, curM, 1);
    rangeEnd = new Date(curY, curM + 3, 0);
  }

  var includeOt = $('patternIncludeOt') ? $('patternIncludeOt').checked : false;
  var otTargetShift = $('patternOtTargetShift') ? $('patternOtTargetShift').value : 'night';
  var otHours = $('patternOtHours') ? num($('patternOtHours').value) : 2;
  var skipExisting = $('patternSkipExisting') ? $('patternSkipExisting').checked : true;

  var cal = getCal(), shifts = getShiftSchedule(), holidays = getHolidays();
  var changes = [];
  var cycleLen = shiftPatternSequence.length;
  if (cycleLen <= 0) return;

  var generatedCount = 0;
  var skippedCount = 0;
  var cur = new Date(rangeStart);

  while (cur <= rangeEnd) {
    var k = dateKey(cur);
    var diffDays = Math.round((cur - anchorDt) / (1000 * 60 * 60 * 24));
    var stepIdx = ((diffDays % cycleLen) + cycleLen) % cycleLen;
    var step = shiftPatternSequence[stepIdx];

    if (skipExisting && (cal[k] || shifts[k])) {
      skippedCount++;
    } else {
      var previousShift = shifts[k], previousEntry = cal[k];
      shifts[k] = step.type;
      var addOt = step.type !== 'off' && includeOt && otHours > 0 &&
        (otTargetShift === 'all_work' || otTargetShift === step.type);
      if (addOt) {
        var multiplier = isHolidayKey(k, shifts, holidays) ? 3 : 1.5;
        cal[k] = {kind:'ot', rates:[{hours:otHours, multiplier:multiplier, payType:'money'}], isNight:step.type === 'night'};
      } else {
        delete cal[k];
      }
      changes.push({key:k, previousShift:previousShift, previousEntry:previousEntry, shift:step.type, entry:cal[k]});
      generatedCount++;
    }

    cur = addDays(cur, 1);
  }

  if (changes.length) {
    if (!saveShiftPatternChanges(cal, shifts)) return;
    lastShiftPatternBackup = changes;
    renderAll();
  }

  // Show result banner
  var banner = $('patternResultBanner');
  if (banner) {
    banner.className = 'pattern-result-banner success';
    banner.innerHTML = '🎉 <b>สร้างตารางกะสำเร็จ!</b> ลงข้อมูลแล้ว ' + generatedCount + ' วัน' +
      (skippedCount > 0 ? ' (ข้ามวันที่มีข้อมูลเดิม ' + skippedCount + ' วัน)' : '');
  }

  // Show undo button
  var undoBtn = $('patternUndoBtn');
  if (undoBtn) undoBtn.classList.toggle('hide', !lastShiftPatternBackup);
}

/* Both stores belong to the same edit. A failed schedule write must also undo the calendar write. */
function saveShiftPatternChanges(cal, shifts) {
  var previousCal = getLS('ot_cal');
  try {
    setCal(cal);
    try {
      localStorage.setItem('shift_schedule', JSON.stringify(shifts));
    } catch(e) {
      if (previousCal === null) localStorage.removeItem('ot_cal');
      else localStorage.setItem('ot_cal', previousCal);
      throw e;
    }
    return true;
  } catch(e) {
    alert('บันทึกตารางกะไม่ได้ กรุณาตรวจสอบพื้นที่จัดเก็บแล้วลองอีกครั้ง');
    return false;
  }
}

function executeUndoShiftPattern() {
  if (!lastShiftPatternBackup) return;
  var cal = getCal(), shifts = getShiftSchedule(), skipped = 0;
  lastShiftPatternBackup.forEach(function(change){
    var k = change.key;
    if(shifts[k] !== change.shift || JSON.stringify(cal[k]) !== JSON.stringify(change.entry)){
      skipped++;
      return;
    }
    if(change.previousShift) shifts[k] = change.previousShift;
    else delete shifts[k];
    if(change.previousEntry) cal[k] = change.previousEntry;
    else delete cal[k];
  });
  if (!saveShiftPatternChanges(cal, shifts)) return;
  lastShiftPatternBackup = null;
  renderAll();

  var banner = $('patternResultBanner');
  if (banner) {
    banner.className = 'pattern-result-banner warn';
    banner.innerText = 'ย้อนการสร้างตารางกะแล้ว' + (skipped ? ' · เก็บ ' + skipped + ' วันที่มีการแก้ไขภายหลังไว้' : '');
  }

  var undoBtn = $('patternUndoBtn');
  if (undoBtn) undoBtn.classList.add('hide');
}


