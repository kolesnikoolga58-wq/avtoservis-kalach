/* Общий скрипт стилей «Лайт» и «Продающий»: шапка, палитры для галереи, мессенджеры, запись и калькулятор. Без библиотек. */
(() => {
  const body = document.body;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // шапка: тень после прокрутки
  const bar = document.querySelector("[data-s-bar]");
  const onScroll = () => bar && bar.classList.toggle("is-scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // палитры для галереи: ?p=Б или postMessage({ palette: "Б" }) из окна галереи
  const pals = body.dataset.sPalettes ? JSON.parse(body.dataset.sPalettes) : null;
  const applyPalette = (k) => {
    if (!pals || !pals[k]) return;
    for (const [v, hex] of Object.entries(pals[k].vars)) document.documentElement.style.setProperty("--c-" + v, hex);
  };
  if (pals) {
    const q = new URLSearchParams(location.search).get("p"); if (q) applyPalette(q);
    addEventListener("message", (e) => { if (e.data && e.data.palette) applyPalette(e.data.palette); });
  }

  // появление секций (только «Продающий»)
  const rev = document.querySelectorAll(".s-reveal");
  if (rev.length && "IntersectionObserver" in window && !reduce) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    rev.forEach((el) => io.observe(el));
  } else rev.forEach((el) => el.classList.add("is-in"));

  // ---- сообщение в мессенджер
  const brand = (document.querySelector(".s-bar__brand") || {}).textContent || "";
  let message = "Здравствуйте! Пишу с сайта «" + brand.trim() + "».";
  const bubble = document.querySelector("[data-s-bubble]");
  const setMessage = (t) => { message = t; if (bubble) bubble.textContent = t; };
  const isSlot = (s) => !s || /\{\{/.test(s);
  const digits = (s) => String(s).replace(/\D/g, "");
  document.addEventListener("click", async (e) => {
    const a = e.target.closest("[data-s-msg]"); if (!a) return;
    e.preventDefault();
    const kind = a.dataset.sMsg;
    if (kind === "whatsapp") {
      const n = body.dataset.wa; const url = (isSlot(n) ? "https://wa.me/" : "https://wa.me/" + digits(n)) + "?text=" + encodeURIComponent(message);
      window.open(url, "_blank", "noopener"); return;
    }
    // Telegram и MAX не принимают готовый текст по ссылке: копируем его и открываем чат
    try { await navigator.clipboard.writeText(message); } catch (_) {}
    const note = a.closest("form, .s-contacts")?.parentElement?.querySelector("[data-s-copied]") || document.querySelector("[data-s-copied]");
    if (note) { note.hidden = false; setTimeout(() => (note.hidden = true), 4000); }
    const tg = body.dataset.tg; const user = isSlot(tg) ? "" : String(tg).replace(/^@|https?:\/\/t\.me\//g, "");
    window.open("https://t.me/" + user, "_blank", "noopener");
  });

  // неразрывные пробелы: сумма не рвётся переносом
  const rub = (n) => Math.round(n).toLocaleString("ru-RU").replace(/[   ]/g, " ") + " ₽";

  // Request a preferred visit time; this does not reserve a real slot.
  const booking = document.querySelector('[data-s-booking]');
  if (booking) {
    const daysBox=booking.querySelector('[data-s-days]'), timesBox=booking.querySelector('[data-s-times]');
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
    const base=Date.UTC(+parts.year,+parts.month-1,+parts.day), nowMinutes=+parts.hour*60 + +parts.minute;
    const slots=booking.dataset.slots.split(','), closed=booking.dataset.closed.split(',').map(Number);
    const choices=[];
    for(let i=0; choices.length<+booking.dataset.days && i<21;i++) {
      const d=new Date(base+i*86400000), dow=d.getUTCDay();
      if(closed.includes(dow)) continue;
      const available=slots.filter(t=>{const [h,m]=t.split(':').map(Number), mins=h*60+m; return mins < (dow===6?14:17)*60 && (i>0 || mins>nowMinutes);});
      if(!available.length) continue;
      const label=new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',weekday:'short',day:'numeric',month:'short'}).format(d);
      const full=new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(d);
      const index=choices.length; choices.push({available,full,date:d.toISOString().slice(0,10)});
      daysBox.insertAdjacentHTML('beforeend',`<label class="s-chip"><input type="radio" name="day" value="${index}" data-full="${full}" data-date="${choices[index].date}"${index===0?' checked':''}><span>${i===0?'Сегодня':i===1?'Завтра':label}</span></label>`);
    }
    const update=()=>{
      const svc=booking.querySelector('input[name=svc]:checked'), day=daysBox.querySelector('input:checked'), time=timesBox.querySelector('input:checked');
      const valid=!!(svc&&day&&time);
      const msg=valid?booking.dataset.message.replace('{услуга}',svc.dataset.name).replace('{день}',day.dataset.full).replace('{время}',time.value):'Выберите услугу, день и время для сообщения мастеру.';
      setMessage(msg);
      document.querySelectorAll('[data-s-msg="whatsapp"]').forEach(a=>{a.href='https://wa.me/'+digits(body.dataset.wa)+'?text='+encodeURIComponent(msg); a.setAttribute('aria-disabled',String(!valid));});
    };
    const draw=()=>{
      const pick=daysBox.querySelector('input:checked');
      timesBox.innerHTML='';
      if(pick) choices[+pick.value].available.forEach((t,i)=>timesBox.insertAdjacentHTML('beforeend',`<label class="s-chip"><input type="radio" name="time" value="${t}"${i===0?' checked':''}><span>${t}</span></label>`));
    };
    daysBox.addEventListener('change',()=>{draw();update();});
    booking.addEventListener('change',update);
    draw(); update();
  }

  // ---- калькулятор
  const calc = document.querySelector("[data-s-calc]");
  if (calc) {
    const per = JSON.parse(calc.dataset.per || "{}"); // { "canvas": "area" } – цена варианта умножается на значение поля area
    const totalEl = calc.querySelector("[data-s-total]");
    let shown = 0;
    const animateTo = (v) => {
      if (reduce) { totalEl.textContent = rub(v); shown = v; return; }
      const from = shown, t0 = performance.now();
      const step = (t) => { const k = Math.min(1, (t - t0) / 280); totalEl.textContent = rub(from + (v - from) * k); if (k < 1) requestAnimationFrame(step); else shown = v; };
      requestAnimationFrame(step);
    };
    const val = (id) => { const el = calc.querySelector(`input[type=range][name="${id}"]`); return el ? +el.value : 1; };
    const update = () => {
      let total = +calc.dataset.base || 0; const picks = [];
      // поля в порядке, как они стоят в форме: так и сообщение читается по-человечески
      calc.querySelectorAll("input").forEach((el) => {
        if (el.type === "range") {
          calc.querySelector(`[data-s-out="${el.name}"]`).textContent = el.value;
          total += (+el.dataset.price || 0) * +el.value;
          picks.push(el.dataset.say ? el.dataset.say.replace("{v}", el.value) : el.dataset.label.toLowerCase() + " " + el.value + (el.dataset.unit ? " " + el.dataset.unit : ""));
        } else if (el.type === "radio" && el.checked) {
          total += (+el.dataset.price || 0) * (per[el.name] ? val(per[el.name]) : 1);
          picks.push(el.dataset.label.toLowerCase());
        } else if (el.type === "checkbox" && el.checked) {
          total += (+el.dataset.price || 0) * (per[el.name] ? val(per[el.name]) : 1);
          picks.push(el.dataset.label.toLowerCase());
        }
      });
      const min = +calc.dataset.min || 0; let minNote = "";
      if (min && total < min) { total = min; minNote = " (" + calc.dataset.minNote + ")"; }
      animateTo(total);
      setMessage(calc.dataset.message.replace("{выбор}", picks.join(", ")).replace("{итого}", rub(total) + minNote));
    };
    calc.addEventListener("input", update); calc.addEventListener("change", update); update();
  }
})();
