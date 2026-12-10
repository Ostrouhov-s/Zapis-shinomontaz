/* edit.js — исправленная версия
   Полностью работает с текущим app.js + Supabase.
   Важно: не использует let/const-переменные app.js напрямую,
   поэтому форма и калькулятор работают между двумя script-файлами.
*/
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const form = $('bookingForm');
  const modal = $('modalBackdrop');
  const dateInput = $('selectedDate');
  const formTime = $('formTime');
  const formPost = $('formPost');
  const wheelSizeEl = $('wheelSize');
  const totalEl = $('totalPrice');
  const dur60Btn = $('dur60Btn');
  const slotBanner = $('slotBanner');
  const scheduleBody = $('scheduleBody');
  const moveControls = $('moveControls');
  const moveDateEl = $('moveDate');
  const moveTimeEl = $('moveTime');
  const movePostEl = $('movePost');
  const extraServiceEl = $('extraService');

  const DETAILED_PRICES = [
    {size:'R 12, 13, 14',steel:[130,130,130,135],alloy:[130,130,180,135],rf:null},
    {size:'R 15',steel:[140,140,150,145],alloy:[140,140,200,145],rf:null},
    {size:'R 16',steel:[150,150,165,160],alloy:[150,150,215,160],rf:null},
    {size:'R 15, 16 SUV, Паркетник после 215/65 R16',steel:[165,165,175,170],alloy:[165,165,225,170],rf:null},
    {size:'R 17',steel:[170,170,180,180],alloy:[170,170,230,180],rf:[195,195,240,195]},
    {size:'R 17 Паркетник после 215/60 R17',steel:[190,190,185,185],alloy:[190,190,235,185],rf:null},
    {size:'R 17 SUV',steel:[200,200,195,205],alloy:[200,200,245,205],rf:null},
    {size:'R 18',steel:null,alloy:[205,205,250,215],rf:[220,220,265,220]},
    {size:'R 18 Паркетник',steel:null,alloy:[210,210,255,225],rf:[240,240,280,240]},
    {size:'R 18 SUV',steel:null,alloy:[225,225,265,235],rf:[240,240,280,240]},
    {size:'R 19',steel:null,alloy:[230,230,270,245],rf:[255,255,285,255]},
    {size:'R 19 Паркетник, SUV',steel:null,alloy:[245,245,285,250],rf:null},
    {size:'УАЗ, Газель',steel:[175,175,235,190],alloy:[175,175,260,190],rf:null},
    {size:'R 20',steel:null,alloy:[265,265,300,270],rf:[270,270,330,280]},
    {size:'R 21',steel:null,alloy:[275,275,320,280],rf:[280,280,350,290]},
    {size:'R 22',steel:null,alloy:[285,285,335,295],rf:null},
    {size:'R 23',steel:null,alloy:[300,300,385,315],rf:null}
  ];

  const EXTRA_WORKS = [
    ['Балансировка чёрными грузами (1 колесо)',200],
    ['Обработка ступицы медной смазкой (1 шт.)',100],
    ['Съём секретки экстрактором (1 шт.)',300],
    ['Балансировка на шпильках + (1 шт.)',100],
    ['Ремонт бескамерной шины — жгут',250],
    ['Ремонт протектора простой — латка',600],
    ['Ремонт камерного колеса — камера',250],
    ['Ремонт бокового пореза — мелкий',900],
    ['Ремонт бокового пореза — средний',1200],
    ['Ремонт бокового пореза — сложный',1500],
    ['Герметизация бортов R12–14 (1 сторона)',100],
    ['Герметизация бортов R15–16 (1 сторона)',130],
    ['Герметизация бортов R17+ (1 сторона)',150],
    ['Зачистка диска (1 сторона)',150],
    ['Установка датчика давления (1 шт.)',100],
    ['Диагностика колеса (1 шт.)',100]
  ];

  const TYPE_MAP = {stamp:'steel', alloy:'alloy', runflat:'rf'};
  const TYPE_RU = {stamp:'Штамп.', alloy:'Литые', runflat:'RunFlat'};

  let calcMode = 'full';
  let addedExtras = [];
  let studsQty = 0;
  let localDuration = 30;

  function selectedType() {
    const active = document.querySelector('#wheelTypes .wt-btn.active');
    return active ? active.dataset.type : '';
  }

  function setType(type) {
    document.querySelectorAll('#wheelTypes .wt-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.type === type);
    });
  }

  function getDuration() {
    const active = document.querySelector('.dur-btn.active');
    return active ? Number(active.dataset.dur) || 30 : localDuration;
  }

  function setDurationSafe(n) {
    localDuration = n;
    if (typeof window.setDuration === 'function') window.setDuration(n);
    else document.querySelectorAll('.dur-btn').forEach(b =>
      b.classList.toggle('active', Number(b.dataset.dur) === n)
    );
  }

  function fillSizes() {
    if (!wheelSizeEl) return;
    wheelSizeEl.innerHTML = '<option value="-1">— Без шиномонтажа —</option>';
    DETAILED_PRICES.forEach((p,i) => {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = p.size;
      wheelSizeEl.appendChild(o);
    });
  }

  function resetWheel() {
    wheelSizeEl.value = '-1';
    setType('');
    ['stamp','alloy','runflat'].forEach(t => {
      const b = document.querySelector('#wheelTypes .wt-btn[data-type="'+t+'"]');
      const p = $('p-'+t);
      if (b) { b.disabled = true; b.classList.remove('active'); }
      if (p) p.textContent = '—';
    });
    if (totalEl) totalEl.value = 0;
  }

  function baseCalc() {
    const idx = Number(wheelSizeEl.value);
    const type = selectedType();
    if (idx < 0 || !DETAILED_PRICES[idx] || !TYPE_MAP[type]) return null;
    const item = DETAILED_PRICES[idx];
    const p = item[TYPE_MAP[type]];
    if (!p) return null;
    const sums = {
      full:(p[0]+p[1]+p[2]+p[3])*4,
      mon_bal_rem:(p[1]+p[2]+p[3])*4,
      bal_rem:(p[2]+p[3])*4,
      mon_bal:(p[1]+p[2])*4,
      bal_only:p[2]*4
    };
    const labels = {
      full:'Комплекс 4 кол.',
      mon_bal_rem:'Монтаж+Баланс.+Сн./уст. 4 кол.',
      bal_rem:'Баланс.+Сн./уст. 4 кол.',
      mon_bal:'Монтаж+Баланс. 4 кол.',
      bal_only:'Балансировка 4 кол.'
    };
    return {item,sums,currentSum:sums[calcMode],currentLabel:labels[calcMode]};
  }

  function recalc() {
    const modes = $('calcModesRow');
    const idx = Number(wheelSizeEl.value);

    ['stamp','alloy','runflat'].forEach(t => {
      const b = document.querySelector('#wheelTypes .wt-btn[data-type="'+t+'"]');
      const p = $('p-'+t);
      const arr = idx >= 0 && DETAILED_PRICES[idx] ? DETAILED_PRICES[idx][TYPE_MAP[t]] : null;
      if (b) b.disabled = !arr;
      if (p) p.textContent = arr ? ((arr[0]+arr[1]+arr[2]+arr[3])*4).toLocaleString('ru-RU')+' ₽' : '—';
    });

    if (idx >= 0 && DETAILED_PRICES[idx]) {
      const item = DETAILED_PRICES[idx];
      if (!TYPE_MAP[selectedType()] || !item[TYPE_MAP[selectedType()]]) {
        setType(item.alloy ? 'alloy' : (item.steel ? 'stamp' : 'runflat'));
      }
      if (modes) modes.style.display = 'block';
      const base = baseCalc();
      document.querySelectorAll('#calcModeBtns .cm-btn').forEach(btn => {
        const active = btn.dataset.mode === calcMode;
        btn.style.borderColor = active ? '#2563eb' : '#cbd5e1';
        btn.style.background = active ? '#eff6ff' : '#fff';
        const price = btn.querySelector('.cm-price');
        if (price && base) price.textContent = base.sums[btn.dataset.mode].toLocaleString('ru-RU')+' ₽';
      });
    } else if (modes) {
      modes.style.display = 'none';
    }

    const receipt = $('modalReceiptList');
    let extrasSum = 0;
    if (receipt) {
      receipt.innerHTML = addedExtras.map((ex,i) => {
        const sum = ex.price * ex.qty;
        extrasSum += sum;
        return '<div style="display:flex;justify-content:space-between;align-items:center;background:#fff;padding:4px 8px;border:1px solid #e2e8f0;border-radius:5px;">' +
          '<span style="flex:1;padding-right:6px;">'+ex.name+' × '+ex.qty+'</span>' +
          '<span><button type="button" data-act="dec" data-idx="'+i+'">−</button> ' +
          '<button type="button" data-act="inc" data-idx="'+i+'">+</button> ' +
          '<strong style="margin:0 6px;">'+sum.toLocaleString('ru-RU')+' ₽</strong>' +
          '<button type="button" data-act="del" data-idx="'+i+'" style="color:#dc2626;border:none;background:none;cursor:pointer;font-weight:bold;">×</button></span></div>';
      }).join('');
    }

    const studsSum = studsQty * 17;
    if ($('modalStudsSum')) $('modalStudsSum').textContent = studsSum.toLocaleString('ru-RU')+' ₽';
    const base = baseCalc();
    if (totalEl) totalEl.value = (base ? base.currentSum : 0) + extrasSum + studsSum;
  }

  function buildCalculator() {
    if (!wheelSizeEl) return;
    fillSizes();

    const wt = $('wheelTypes');
    if (!wt || !wt.parentNode) return;

    const box = document.createElement('div');
    box.id = 'inlineCalcBox';
    box.style.cssText='margin:10px 0;padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;';
    box.innerHTML =
      '<div id="calcModesRow" style="display:none;margin-bottom:10px;">'+
      '<div style="font-weight:600;margin-bottom:5px;color:#334155;">Объём работ (за 4 колеса):</div>'+
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;" id="calcModeBtns">'+
      '<button type="button" class="cm-btn active" data-mode="full" style="grid-column:1/-1;padding:6px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;cursor:pointer;text-align:center;"><div style="font-weight:600;">Полный комплекс</div><div class="cm-price">0 ₽</div></button>'+
      '<button type="button" class="cm-btn" data-mode="mon_bal_rem" style="padding:6px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;cursor:pointer;text-align:left;"><div style="font-weight:600;">Монтаж + Баланс. + Сн./уст.</div><div class="cm-price">0 ₽</div></button>'+
      '<button type="button" class="cm-btn" data-mode="bal_rem" style="padding:6px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;cursor:pointer;text-align:left;"><div style="font-weight:600;">Баланс. + Сн./уст.</div><div class="cm-price">0 ₽</div></button>'+
      '<button type="button" class="cm-btn" data-mode="mon_bal" style="padding:6px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;cursor:pointer;text-align:left;"><div style="font-weight:600;">Монтаж + Баланс.</div><div class="cm-price">0 ₽</div></button>'+
      '<button type="button" class="cm-btn" data-mode="bal_only" style="padding:6px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;cursor:pointer;text-align:left;"><div style="font-weight:600;">Только балансировка</div><div class="cm-price">0 ₽</div></button>'+
      '</div></div>'+
      '<div style="margin-top:8px;"><label style="display:block;font-weight:600;margin-bottom:4px;">Дополнительные работы</label>'+
      '<div style="display:flex;gap:5px;"><select id="modalExtraSel" style="flex:1;padding:6px;"></select><button type="button" id="modalAddExtraBtn" style="padding:6px 10px;">Добавить</button></div></div>'+
      '<div style="margin-top:8px;"><div style="font-weight:600;margin-bottom:4px;">Добавленные работы</div><div id="modalReceiptList" style="display:grid;gap:4px;"></div></div>'+
      '<div style="margin-top:8px;display:flex;gap:8px;align-items:center;"><label for="modalStudsQty" style="font-weight:600;">Дошиповка, шт. (17 ₽/шт.)</label><input id="modalStudsQty" type="number" min="0" step="1" value="0" style="width:90px;padding:5px;"><span id="modalStudsSum">0 ₽</span></div>';
    wt.parentNode.insertBefore(box, wt.nextSibling);

    if ($('addBags')?.parentElement) $('addBags').parentElement.style.display='none';

    const sel = $('modalExtraSel');
    EXTRA_WORKS.forEach((x,i) => {
      const o=document.createElement('option');
      o.value=String(i); o.textContent=x[0]+' — '+x[1]+' ₽'; sel.appendChild(o);
    });

    $('calcModeBtns').addEventListener('click', e => {
      const b=e.target.closest('.cm-btn'); if(!b)return;
      calcMode=b.dataset.mode; recalc();
    });
    $('modalAddExtraBtn').addEventListener('click', () => {
      const x=EXTRA_WORKS[Number(sel.value)]; if(!x)return;
      const f=addedExtras.find(a=>a.name===x[0]);
      if(f)f.qty++; else addedExtras.push({name:x[0],price:x[1],qty:1});
      recalc();
    });
    $('modalReceiptList').addEventListener('click', e => {
      const b=e.target.closest('button[data-act]'); if(!b)return;
      const i=Number(b.dataset.idx); if(!addedExtras[i])return;
      if(b.dataset.act==='inc')addedExtras[i].qty++;
      if(b.dataset.act==='dec'){addedExtras[i].qty--;if(addedExtras[i].qty<=0)addedExtras.splice(i,1);}
      if(b.dataset.act==='del')addedExtras.splice(i,1);
      recalc();
    });
    $('modalStudsQty').addEventListener('input', e => {
      studsQty=Math.max(0,Number(e.target.value)||0); recalc();
    });
    wheelSizeEl.addEventListener('change', () => {
      if(wheelSizeEl.value==='-1')setType('');
      recalc();
    });
    document.querySelectorAll('#wheelTypes .wt-btn').forEach(btn => {
      btn.addEventListener('click', () => setTimeout(recalc,0));
    });

    const style=document.createElement('style');
    style.textContent='#inlineCalcBox .cm-btn{min-height:44px}#inlineCalcBox button{font:inherit}';
    document.head.appendChild(style);
    recalc();
  }

  window.getCalculatorState = function () {
    const base=baseCalc(), services=[];
    if(base)services.push(base.currentLabel+' ('+(TYPE_RU[selectedType()]||'')+')');
    if(extraServiceEl?.value)services.push(extraServiceEl.value);
    addedExtras.forEach(x=>services.push(x.name+(x.qty>1?' ×'+x.qty:'')));
    if(studsQty>0)services.push('Дошиповка ('+studsQty+' шт.)');
    if(!services.length)services.push('Без уточнения услуг');
    return {total:Number(totalEl?.value)||0,services,calcMode,addedExtras:JSON.parse(JSON.stringify(addedExtras)),studsQty};
  };

  window.resetCalculatorState = function () {
    calcMode='full'; addedExtras=[]; studsQty=0;
    if($('modalStudsQty'))$('modalStudsQty').value='0';
    if(wheelSizeEl)wheelSizeEl.value='-1';
    setType('');
    if(totalEl)totalEl.value=0;
    recalc();
  };

  window.applyCalculatorStateToModal = function (b) {
    calcMode=b.calcMode||'full';
    addedExtras=Array.isArray(b.addedExtras)?JSON.parse(JSON.stringify(b.addedExtras)):[];
    studsQty=Number(b.studsQty||0);
    if($('modalStudsQty'))$('modalStudsQty').value=String(studsQty);
    const idx=DETAILED_PRICES.findIndex(x=>x.size===b.radius);
    if(idx>=0){wheelSizeEl.value=String(idx);setType(b.wheelType||'alloy');}
    else resetWheel();
    recalc();
    if(totalEl)totalEl.value=Number(b.total||0);
  };

  function fillMoveTimes(dateStr, selected) {
    if(!moveTimeEl)return;
    const ignore=$('editId')?.value||'';
    const post=movePostEl?.value||formPost?.value;
    const slots=getSlotsForDate(dateStr);
    const all=loadBookings();
    const free=slots.filter(t=>!all.some(b=>{
      if(ignore&&(String(b.id)===String(ignore)||String(b.parentId)===String(ignore)))return false;
      return b.date===dateStr&&String(b.post)===String(post)&&b.time===t;
    }));
    moveTimeEl.innerHTML=free.map(t=>'<option value="'+t+'" '+(t===selected?'selected':'')+'>'+t+'</option>').join('');
    if(selected&&!free.includes(selected)){
      const o=document.createElement('option');o.value=selected;o.textContent=selected;o.selected=true;moveTimeEl.prepend(o);
    }
  }

  function refresh60(ignore) {
    const d=moveControls?.style.display!=='none'&&moveDateEl?moveDateEl.value:dateInput.value;
    const t=moveControls?.style.display!=='none'&&moveTimeEl?moveTimeEl.value:formTime.value;
    const p=moveControls?.style.display!=='none'&&movePostEl?movePostEl.value:formPost.value;
    const next=addMinutes(t,30),slots=getSlotsForDate(d),all=loadBookings();
    const ok=slots.includes(next)&&!all.some(b=>{
      if(ignore&&(String(b.id)===String(ignore)||String(b.parentId)===String(ignore)))return false;
      return b.date===d&&String(b.post)===String(p)&&b.time===next;
    });
    if(dur60Btn)dur60Btn.disabled=!ok;
    if(!ok&&getDuration()===60)setDurationSafe(30);
  }

  window.openBookingModal = function(time,post){
    const d=dateInput.value;
    if(isSlotPast(d,time)){alert('Нельзя записать на прошедшее время.');renderSchedule();return;}
    if($('editId'))$('editId').value='';
    const h=document.querySelector('.modal-head h2'); if(h)h.textContent='Запись клиента';
    const sb=$('submitBtn')||form?.querySelector('button[type="submit"]');if(sb)sb.textContent='Записать на этот слот';
    if(moveControls)moveControls.style.display='none';
    formTime.value=time;formPost.value=post;
    slotBanner.textContent='Дата: '+d+' • Время: '+time+' • Пост №'+post;
    $('carModel').value='';$('clientName').value='';$('clientPhone').value='';
    if(extraServiceEl)extraServiceEl.value='';
    resetWheel();window.resetCalculatorState();
    refresh60(null);setDurationSafe(30);
    modal.classList.add('open');$('carModel').focus();
  };

  window.openEditModal = function(id){
    const b=loadBookings().find(x=>String(x.id)===String(id));if(!b)return;
    if($('editId'))$('editId').value=b.id;
    const h=document.querySelector('.modal-head h2');if(h)h.textContent='Редактирование / Перенос записи';
    const sb=$('submitBtn')||form?.querySelector('button[type="submit"]');if(sb)sb.textContent='Сохранить изменения';
    formTime.value=b.time;formPost.value=b.post;
    slotBanner.textContent='Текущий слот: '+b.date+' • '+b.time+' • Пост №'+b.post;
    if(moveControls){
      moveControls.style.display='grid';moveDateEl.value=b.date;movePostEl.value=String(b.post);fillMoveTimes(b.date,b.time);
    }
    $('carModel').value=b.car||'';$('clientName').value=b.name||'';$('clientPhone').value=b.phone||'';
    if(extraServiceEl){
      const simple=(b.services||[]).find(s=>!String(s).startsWith('Комплекс')&&s!=='Без уточнения услуг');
      extraServiceEl.value=simple||'';
    }
    setDurationSafe(b.duration===60?60:30);refresh60(b.id);
    window.applyCalculatorStateToModal(b);
    modal.classList.add('open');$('carModel').focus();
  };

  moveDateEl?.addEventListener('change',()=>{fillMoveTimes(moveDateEl.value,moveTimeEl.value);refresh60($('editId')?.value||'');});
  moveTimeEl?.addEventListener('change',()=>{formTime.value=moveTimeEl.value;refresh60($('editId')?.value||'');});
  movePostEl?.addEventListener('change',()=>{formPost.value=movePostEl.value;fillMoveTimes(moveDateEl.value,moveTimeEl.value);refresh60($('editId')?.value||'');});
  document.querySelectorAll('.dur-btn').forEach(b=>b.addEventListener('click',()=>setTimeout(()=>{localDuration=Number(b.dataset.dur)||30;refresh60($('editId')?.value||'');},0)));

  form?.addEventListener('submit',async e=>{
    e.preventDefault();e.stopImmediatePropagation();
    const editing=$('editId')?.value||'';
    const d=editing&&moveDateEl?moveDateEl.value:dateInput.value;
    const t=editing&&moveTimeEl?moveTimeEl.value:formTime.value;
    const p=editing&&movePostEl?movePostEl.value:formPost.value;
    const duration=getDuration(),next=addMinutes(t,30);
    if(!editing&&isSlotPast(d,t)){alert('Это время уже прошло.');modal.classList.remove('open');renderSchedule();return;}
    const all=loadBookings(),old=editing?all.find(b=>String(b.id)===String(editing)):null;
    const rest=editing?all.filter(b=>String(b.id)!==String(editing)&&String(b.parentId)!==String(editing)):all;
    if(rest.some(b=>b.date===d&&b.time===t&&String(b.post)===String(p))||
       (duration===60&&rest.some(b=>b.date===d&&b.time===next&&String(b.post)===String(p)))){
      alert('Выбранное время на Посту №'+p+' уже занято!');return;
    }
    const idx=Number(wheelSizeEl.value),has=idx>=0&&DETAILED_PRICES[idx];
    const calc=window.getCalculatorState();
    const main={
      date:d,time:t,post:p,duration,
      wheelType:has?selectedType():'',
      radius:has?DETAILED_PRICES[idx].size:'Сервис',
      car:$('carModel').value.trim(),name:$('clientName').value.trim(),phone:$('clientPhone').value.trim(),
      services:calc.services,total:calc.total,done:old?!!old.done:false,parentId:'',isContinuation:false,
      calcMode:calc.calcMode,addedExtras:calc.addedExtras,studsQty:calc.studsQty
    };
    try{
      if(editing){
        await updateBooking(editing,main);
        const children=all.filter(b=>String(b.parentId)===String(editing));
        if(duration===60){
          const child=Object.assign({},main,{parentId:String(editing),isContinuation:true,time:next,total:0});
          if(children.length){child.id=children[0].id;await updateBooking(child.id,child);}
          else await insertBooking(child);
        }else if(children.length)await deleteBookingRows(children.map(b=>b.id));
      }else{
        const created=await insertBooking(main);
        if(duration===60)await insertBooking(Object.assign({},main,{parentId:String(created.id),isContinuation:true,time:next,total:0}));
      }
      if($('editId'))$('editId').value='';
      modal.classList.remove('open');dateInput.value=d;await refreshBookingsFromSupabase();
    }catch(err){
      console.error('Supabase save:',err);alert('Не удалось сохранить запись: '+(err.message||err));
    }
  },true);

  scheduleBody?.addEventListener('click',e=>{
    if(e.target.closest('button'))return;
    const card=e.target.closest('.busy-slot,.cont-slot');if(!card)return;
    const row=card.closest('.schedule-row');if(!row)return;
    const time=row.querySelector('.time-cell')?.textContent.trim();
    const cells=[...row.querySelectorAll('.slot-cell')];
    const post=cells.indexOf(card.parentElement)===0?'1':'2';
    const b=loadBookings().find(x=>x.date===dateInput.value&&x.time===time&&String(x.post)===post);
    if(b)window.openEditModal(b.isContinuation?b.parentId:b.id);
  });

  buildCalculator();
})();
