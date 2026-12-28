/* edit.js — stable Supabase editor + detailed calculator */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const form = $('bookingForm');
  const modal = $('modalBackdrop');
  const dateEl = $('selectedDate');
  const timeEl = $('formTime');
  const postEl = $('formPost');
  const sizeEl = $('wheelSize');
  const totalEl = $('totalPrice');
  const moveBox = $('moveControls');
  const moveDate = $('moveDate');
  const moveTime = $('moveTime');
  const movePost = $('movePost');
  const extraService = $('extraService');
  const dur60 = $('dur60Btn');

  // Разрешаем итоговую сумму с любым целым значением, например 1380 ₽.
  // В index.html исторически стоит step=50, поэтому переопределяем его здесь.
  if (totalEl) {
    totalEl.step = '1';
    totalEl.min = '0';
  }

  const PRICES = [
    {size:'R 12, 13, 14', steel:[130,130,130,135], alloy:[130,130,180,135], rf:null},
    {size:'R 15', steel:[140,140,150,145], alloy:[140,140,200,145], rf:null},
    {size:'R 16', steel:[150,150,165,160], alloy:[150,150,215,160], rf:null},
    {size:'R 15, 16 SUV, Паркетник после 215/65 R16', steel:[165,165,175,170], alloy:[165,165,225,170], rf:null},
    {size:'R 17', steel:[170,170,180,180], alloy:[170,170,230,180], rf:[195,195,240,195]},
    {size:'R 17 Паркетник после 215/60 R17', steel:[190,190,185,185], alloy:[190,190,235,185], rf:null},
    {size:'R 17 SUV', steel:[200,200,195,205], alloy:[200,200,245,205], rf:null},
    {size:'R 18', steel:null, alloy:[205,205,250,215], rf:[220,220,265,220]},
    {size:'R 18 Паркетник', steel:null, alloy:[210,210,255,225], rf:[240,240,280,240]},
    {size:'R 18 SUV', steel:null, alloy:[225,225,265,235], rf:[240,240,280,240]},
    {size:'R 19', steel:null, alloy:[230,230,270,245], rf:[255,255,285,255]},
    {size:'R 19 Паркетник, SUV', steel:null, alloy:[245,245,285,250], rf:null},
    {size:'УАЗ, Газель', steel:[175,175,235,190], alloy:[175,175,260,190], rf:null},
    {size:'R 20', steel:null, alloy:[265,265,300,270], rf:[270,270,330,280]},
    {size:'R 21', steel:null, alloy:[275,275,320,280], rf:[280,280,350,290]},
    {size:'R 22', steel:null, alloy:[285,285,335,295], rf:null},
    {size:'R 23', steel:null, alloy:[300,300,385,315], rf:null}
  ];
  const EXTRAS = [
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
  const TYPE = {stamp:'steel', alloy:'alloy', runflat:'rf'};
  const TYPE_NAME = {stamp:'Штамп.', alloy:'Литые', runflat:'RunFlat'};

  let type = 'alloy';
  let mode = 'full';
  let extras = [];
  let studs = 0;
  let duration = 30;

  function setType(t) {
    type = t || '';
    document.querySelectorAll('#wheelTypes .wt-btn').forEach(b =>
      b.classList.toggle('active', b.dataset.type === type)
    );
  }
  function setDuration(n) {
    duration = n === 60 ? 60 : 30;
    document.querySelectorAll('.dur-btn').forEach(b =>
      b.classList.toggle('active', Number(b.dataset.dur) === duration)
    );
  }
  function slots(d) {
    if (typeof getSlotsForDate === 'function') return getSlotsForDate(d);
    const x = new Date(d+'T00:00:00'), sun=x.getDay()===0, out=[];
    for(let m=(sun?10:9)*60;m<(sun?18:19)*60;m+=30)
      out.push(String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'));
    return out;
  }
  function next(t) { return addMinutes(t,30); }

  function buildUI() {
    // Возвращаем цветовую индикацию кнопок «Объём работ».
    if (!document.getElementById('calcModeStyles')) {
      const st = document.createElement('style');
      st.id = 'calcModeStyles';
      st.textContent = `
      #supabaseCalculator .extra-add-row{
  display:grid;
  grid-template-columns:minmax(0,1fr) auto;
  gap:6px;
  margin-top:5px;
  width:100%;
  min-width:0;
}

#supabaseCalculator .extra-add-row #extraSelect{
  width:100%;
  min-width:0;
  max-width:100%;
  padding:6px;
  box-sizing:border-box;
  overflow:hidden;
  text-overflow:ellipsis;
  white-space:nowrap;
}

#supabaseCalculator .extra-add-row #extraAdd{
  min-width:max-content;
  width:auto;
  flex-shrink:0;
  white-space:nowrap;
  box-sizing:border-box;
}

@media(max-width:700px){
  #supabaseCalculator .extra-add-row{
    grid-template-columns:minmax(0,1fr) auto;
  }
}
        #supabaseCalculator .calc-mode {
          min-height: 56px; padding: 7px 8px; border: 1px solid #cbd5e1;
          border-radius: 7px; cursor: pointer; font: inherit; font-size: 12.5px;
          font-weight: 700; line-height: 1.2; transition: .15s;
          color: #0f172a; background: #fff;
        }
        #supabaseCalculator .calc-mode span {
          display: inline-block; margin-top: 3px; font-size: 12px; font-weight: 800;
        }
        #supabaseCalculator .calc-mode[data-mode="full"] { background:#dbeafe; border-color:#93c5fd; }
        #supabaseCalculator .calc-mode[data-mode="dem_only"] { background:#f1f5f9; border-color:#cbd5e1; }
        #supabaseCalculator .calc-mode[data-mode="mon_bal_rem"] { background:#dcfce7; border-color:#86efac; }
        #supabaseCalculator .calc-mode[data-mode="bal_rem"] { background:#fef3c7; border-color:#fcd34d; }
        #supabaseCalculator .calc-mode[data-mode="mon_bal"] { background:#ede9fe; border-color:#c4b5fd; }
        #supabaseCalculator .calc-mode[data-mode="bal_only"] { background:#f1f5f9; border-color:#cbd5e1; }
        #supabaseCalculator .calc-mode:hover { filter: brightness(.97); transform: translateY(-1px); }
        #supabaseCalculator .calc-mode.active {
          box-shadow: inset 0 0 0 2px #0f172a, 0 1px 3px rgba(15,23,42,.15);
          border-color: #0f172a;
        }
        #supabaseCalculator .calc-mode.active span { color:#0f172a; }
      `;
      document.head.appendChild(st);
    }
    sizeEl.innerHTML = '<option value="-1">— Без шиномонтажа —</option>';
    PRICES.forEach((p,i)=>{
      const o=document.createElement('option');
      o.value=i; o.textContent=p.size; sizeEl.appendChild(o);
    });

    const box=document.createElement('div');
    box.id='supabaseCalculator';
    box.style.cssText='margin:10px 0;padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;';
    box.innerHTML =
      '<div id="calcModes" style="display:none;margin-bottom:10px">'+
      '<b>Объём работ (4 колеса)</b>'+
      '<div id="calcModeBtns" style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:5px">'+
      '<button type="button" class="calc-mode" data-mode="full">Полный комплекс<br><span></span></button>'+
      '<button type="button" class="calc-mode" data-mode="mon_bal_rem">Монтаж + баланс. + сн./уст.<br><span></span></button>'+
      '<button type="button" class="calc-mode" data-mode="bal_rem">Баланс. + сн./уст.<br><span></span></button>'+
      '<button type="button" class="calc-mode" data-mode="mon_bal">Монтаж + баланс.<br><span></span></button>'+
      '<button type="button" class="calc-mode" data-mode="bal_only">Только балансировка<br><span></span></button>'+
      '<button type="button" class="calc-mode" data-mode="dem_only">Только снятие/установка<br><span></span></button>'+
      '</div></div>'+
      '<div><b>Дополнительные работы</b>'+
      '<div class="extra-add-row"><select id="extraSelect"></select><button type="button" id="extraAdd">Добавить</button></div></div>'+
      '<div style="margin-top:8px"><b>Добавленные работы</b><div id="extraList" style="display:grid;gap:4px;margin-top:4px"></div></div>'+
      '<div style="margin-top:8px;display:flex;align-items:center;gap:8px"><b>Дошиповка</b><input id="studs" type="number" min="0" step="1" value="0" style="width:80px;padding:5px"><span id="studsSum">0 ₽</span></div>';
    document.getElementById('wheelTypes').closest('.field').insertAdjacentElement('afterend', box);

    const es=$('extraSelect');
    EXTRAS.forEach((x,i)=>{
      const o=document.createElement('option');o.value=i;o.textContent=x[0]+' — '+x[1]+' ₽';es.appendChild(o);
    });

    $('calcModeBtns').addEventListener('click',e=>{
      const b=e.target.closest('.calc-mode'); if(!b)return;
      mode=b.dataset.mode; recalc();
    });
    $('extraAdd').addEventListener('click',()=>{
      const x=EXTRAS[Number(es.value)]; if(!x)return;
      const f=extras.find(v=>v.name===x[0]);
      if(f)f.qty++;else extras.push({name:x[0],price:x[1],qty:1});
      recalc();
    });
    $('extraList').addEventListener('click',e=>{
      const b=e.target.closest('[data-extra]');if(!b)return;
      const i=Number(b.dataset.extra),a=extras[i];if(!a)return;
      if(b.dataset.act==='plus')a.qty++;
      if(b.dataset.act==='minus')a.qty--;
      if(b.dataset.act==='del')a.qty=0;
      extras=extras.filter(x=>x.qty>0);recalc();
    });
    $('studs').addEventListener('input',e=>{studs=Math.max(0,Number(e.target.value)||0);recalc();});

    sizeEl.addEventListener('change',()=>recalc(),true);
    document.querySelectorAll('#wheelTypes .wt-btn').forEach(b=>{
      b.addEventListener('click',e=>{
        e.preventDefault();e.stopImmediatePropagation();
        if(!b.disabled){setType(b.dataset.type);recalc();}
      },true);
    });
    document.querySelectorAll('.dur-btn').forEach(b=>{
      b.addEventListener('click',()=>{
        if(!b.disabled)setDuration(Number(b.dataset.dur));
      },true);
    });
    recalc();
  }

  function base() {
    const p=PRICES[Number(sizeEl.value)], arr=p&&p[TYPE[type]];
    if(!arr)return null;
    const [dem,mon,bal,rem]=arr;
    const sums={
      full:(dem+mon+bal+rem)*4,
      mon_bal_rem:(mon+bal+rem)*4,
      bal_rem:(bal+rem)*4,
      mon_bal:(mon+bal)*4,
      bal_only:bal*4,
      dem_only:dem*4
    };
    const labels={
      full:'Комплекс 4 кол.',
      mon_bal_rem:'Монтаж+Баланс.+Сн./уст. 4 кол.',
      bal_rem:'Баланс.+Сн./уст. 4 кол.',
      mon_bal:'Монтаж+Баланс. 4 кол.',
      bal_only:'Балансировка 4 кол.',
      dem_only:'Снятие/установка 4 кол.'
    };
    return {p,sums,label:labels[mode]};
  }

  function recalc() {
    const idx=Number(sizeEl.value), p=PRICES[idx];
    document.querySelectorAll('#wheelTypes .wt-btn').forEach(b=>{
      const arr=p&&p[TYPE[b.dataset.type]];
      b.disabled=!arr;
      const s=$(('p-'+b.dataset.type));
      if(s)s.textContent=arr?((arr[0]+arr[1]+arr[2]+arr[3])*4).toLocaleString('ru-RU')+' ₽':'—';
    });
    if(!p){setType('');$('calcModes').style.display='none';}
    else{
      if(!p[TYPE[type]])setType(p.alloy?'alloy':p.steel?'stamp':'runflat');
      const b=base();$('calcModes').style.display='block';
      document.querySelectorAll('.calc-mode').forEach(x=>{
        x.classList.toggle('active',x.dataset.mode===mode);
        x.querySelector('span').textContent=b.sums[x.dataset.mode].toLocaleString('ru-RU')+' ₽';
      });
    }
    let ex=0;
    $('extraList').innerHTML=extras.map((x,i)=>{
      const sum=x.price*x.qty;ex+=sum;
      return '<div style="display:flex;justify-content:space-between;background:#fff;border:1px solid #e2e8f0;border-radius:5px;padding:4px 7px"><span>'+x.name+' × '+x.qty+'</span><span><button type="button" data-extra="'+i+'" data-act="minus">−</button><button type="button" data-extra="'+i+'" data-act="plus">+</button> <b>'+sum.toLocaleString('ru-RU')+' ₽</b> <button type="button" data-extra="'+i+'" data-act="del">×</button></span></div>';
    }).join('');
    $('studsSum').textContent=(studs*17).toLocaleString('ru-RU')+' ₽';
    totalEl.value=(base()?base().sums[mode]:0)+ex+studs*17;
  }

  window.getCalculatorState=()=>{
    const b=base(), services=[];
    if(b)services.push(b.label+' ('+(TYPE_NAME[type]||'')+')');
    if(extraService?.value)services.push(extraService.value);
    extras.forEach(x=>services.push(x.name+(x.qty>1?' ×'+x.qty:'')));
    if(studs)services.push('Дошиповка ('+studs+' шт.)');
    if(!services.length)services.push('Без уточнения услуг');
    return {total:Number(totalEl.value)||0,services,calcMode:mode,addedExtras:JSON.parse(JSON.stringify(extras)),studsQty:studs};
  };
  window.resetCalculatorState=()=>{
    mode='full';extras=[];studs=0;duration=30;
    $('studs').value='0';sizeEl.value='-1';setType('');setDuration(30);recalc();
  };
  window.applyCalculatorStateToModal=b=>{
    mode=b.calcMode||'full';
    extras=Array.isArray(b.addedExtras)?JSON.parse(JSON.stringify(b.addedExtras)):[];
    studs=Number(b.studsQty||0);$('studs').value=studs;
    const i=PRICES.findIndex(x=>x.size===b.radius);
    if(i>=0){sizeEl.value=i;setType(b.wheelType||'alloy');}else{sizeEl.value=-1;setType('');}
    setDuration(b.duration===60?60:30);recalc();totalEl.value=Number(b.total||0);
  };

  function fillMove(d,selected){
    if(!moveTime)return;
    const ignore=$('editId')?.value||'', post=movePost.value, all=loadBookings();
    const free=slots(d).filter(t=>!all.some(b=>{
      if(ignore&&(String(b.id)===String(ignore)||String(b.parentId)===String(ignore)))return false;
      return b.date===d&&String(b.post)===String(post)&&b.time===t;
    }));
    moveTime.innerHTML=free.map(t=>'<option value="'+t+'">'+t+'</option>').join('');
    if(selected&&!free.includes(selected)){
      const o=document.createElement('option');o.value=selected;o.textContent=selected;moveTime.prepend(o);
    }
    moveTime.value=selected||free[0]||'';
  }
  function check60(ignore){
    const d=moveBox.style.display!=='none'?moveDate.value:dateEl.value;
    const t=moveBox.style.display!=='none'?moveTime.value:timeEl.value;
    const p=moveBox.style.display!=='none'?movePost.value:postEl.value;
    const ok=slots(d).includes(next(t))&&!loadBookings().some(b=>{
      if(ignore&&(String(b.id)===String(ignore)||String(b.parentId)===String(ignore)))return false;
      return b.date===d&&String(b.post)===String(p)&&b.time===next(t);
    });
    dur60.disabled=!ok;if(!ok&&duration===60)setDuration(30);
  }

  window.openBookingModal=function(time,post){
    if(isSlotPast(dateEl.value,time)){alert('Нельзя записать на прошедшее время.');renderSchedule();return;}
    $('editId').value='';moveBox.style.display='none';
    timeEl.value=time;postEl.value=post;
    $('slotBanner').textContent='Дата: '+dateEl.value+' • Время: '+time+' • Пост №'+post;
    $('carModel').value='';$('clientName').value='';$('clientPhone').value='';
    if(extraService)extraService.value='';
    $('modalBackdrop').querySelector('.modal-head h2').textContent='Запись клиента';
    $('submitBtn')?.removeAttribute('id');
    window.resetCalculatorState();check60('');
    modal.classList.add('open');$('carModel').focus();
  };

  window.openEditModal=function(id){
    const b=loadBookings().find(x=>String(x.id)===String(id));if(!b)return;
    $('editId').value=b.id;moveBox.style.display='grid';
    moveDate.value=b.date;movePost.value=String(b.post);fillMove(b.date,b.time);
    timeEl.value=b.time;postEl.value=b.post;
    $('slotBanner').textContent='Текущий слот: '+b.date+' • '+b.time+' • Пост №'+b.post;
    $('modalBackdrop').querySelector('.modal-head h2').textContent='Редактирование / Перенос записи';
    $('carModel').value=b.car||'';$('clientName').value=b.name||'';$('clientPhone').value=b.phone||'';
    if(extraService)extraService.value=(b.services||[]).find(s=>!String(s).startsWith('Комплекс')&&s!=='Без уточнения услуг')||'';
    window.applyCalculatorStateToModal(b);check60(b.id);
    modal.classList.add('open');$('carModel').focus();
  };

  form.addEventListener('submit',async e=>{
    e.preventDefault();e.stopImmediatePropagation();
    const editing=$('editId').value;
    const d=editing?moveDate.value:dateEl.value,t=editing?moveTime.value:timeEl.value,p=editing?movePost.value:postEl.value;
    const n=next(t), all=loadBookings(), old=editing?all.find(b=>String(b.id)===String(editing)):null;
    const rest=editing?all.filter(b=>String(b.id)!==String(editing)&&String(b.parentId)!==String(editing)):all;
    if(rest.some(b=>b.date===d&&b.time===t&&String(b.post)===String(p))||(duration===60&&rest.some(b=>b.date===d&&b.time===n&&String(b.post)===String(p)))){
      alert('Выбранное время на Посту №'+p+' уже занято!');return;
    }
    const c=window.getCalculatorState(), idx=Number(sizeEl.value), main={
      date:d,time:t,post:p,duration,
      wheelType:idx>=0?(type||''):'',
      radius:idx>=0?PRICES[idx].size:'Сервис',
      car:$('carModel').value.trim(),name:$('clientName').value.trim(),phone:$('clientPhone').value.trim(),
      services:c.services,total:c.total,done:old?!!old.done:false,parentId:'',isContinuation:false,
      calcMode:c.calcMode,addedExtras:c.addedExtras,studsQty:c.studsQty
    };
    try{
      if(editing){
        await updateBooking(editing,main);
        const kids=all.filter(b=>String(b.parentId)===String(editing));
        if(duration===60){
          const child=Object.assign({},main,{id:kids[0]?.id,parentId:String(editing),isContinuation:true,time:n,total:0});
          if(child.id)await updateBooking(child.id,child);else await insertBooking(child);
        }else if(kids.length)await deleteBookingRows(kids.map(x=>x.id));
      }else{
        const made=await insertBooking(main);
        if(duration===60)await insertBooking(Object.assign({},main,{parentId:String(made.id),isContinuation:true,time:n,total:0}));
      }
      modal.classList.remove('open');$('editId').value='';await refreshBookingsFromSupabase();
    }catch(err){console.error(err);alert('Не удалось сохранить запись: '+(err.message||err));}
  },true);

  moveDate?.addEventListener('change',()=>{fillMove(moveDate.value,moveTime.value);check60($('editId').value)});
  movePost?.addEventListener('change',()=>{fillMove(moveDate.value,moveTime.value);postEl.value=movePost.value;check60($('editId').value)});
  moveTime?.addEventListener('change',()=>{timeEl.value=moveTime.value;check60($('editId').value)});

  buildUI();
})();
