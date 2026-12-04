(() => {
  const D = window.ASTERION;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, attrs = {}, html = "") => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (html) n.innerHTML = html;
    return n;
  };
  const color = (c, l = 62) => `hsl(${c.hue} ${c.sat ?? 70}% ${l}%)`;

  /* ---------- Sigil: a constellation drawn from the name ---------- */
  function rng(seed) {
    let h = 2166136261;
    for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507), h = Math.imul(h ^ (h >>> 13), 3266489909), (h ^= h >>> 16) >>> 0) / 4294967296);
  }
  function sigil(c) {
    const r = rng(c.id + c.name);
    const n = 5 + Math.floor(r() * 4);
    const pts = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + r() * 0.9;
      const d = 22 + r() * 22;
      return [50 + Math.cos(a) * d, 46 + Math.sin(a) * d * 0.9];
    });
    const order = pts.map((p, i) => i).sort((a, b) => Math.atan2(pts[a][1] - 46, pts[a][0] - 50) - Math.atan2(pts[b][1] - 46, pts[b][0] - 50));
    const path = order.map((i, k) => `${k ? "L" : "M"}${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}`).join(" ");
    const extra = `M${pts[order[0]][0].toFixed(1)} ${pts[order[0]][1].toFixed(1)} L${pts[order[Math.floor(n / 2)]][0].toFixed(1)} ${pts[order[Math.floor(n / 2)]][1].toFixed(1)}`;
    const dust = Array.from({ length: 26 }, () => `<circle cx="${(r() * 100).toFixed(1)}" cy="${(r() * 100).toFixed(1)}" r="${(r() * 0.5 + 0.15).toFixed(2)}" fill="#fff" opacity="${(r() * 0.6 + 0.2).toFixed(2)}"/>`).join("");
    const gid = "g" + c.id;
    return `<svg class="sigil" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><radialGradient id="${gid}" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="${color(c, 34)}"/><stop offset=".55" stop-color="${color(c, 12)}"/><stop offset="1" stop-color="#05070d"/></radialGradient></defs>
      <rect width="100" height="100" fill="url(#${gid})"/>${dust}
      <path d="${path} Z ${extra}" fill="none" stroke="${color(c, 78)}" stroke-width=".45" opacity=".75"/>
      ${pts.map(([x, y], i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === 0 ? 1.8 : 1.1}" fill="${i === 0 ? "#fff" : color(c, 85)}" style="filter:drop-shadow(0 0 1.5px ${color(c, 70)})"/>`).join("")}
    </svg>`;
  }
  // Image slots replace the sigil when present: cards use assets/portraits/<id>.webp,
  // the profile uses the wide assets/banners/<id>.webp and falls back to the portrait.
  function portrait(c, host, dirs = ["portraits"]) {
    const img = new Image();
    img.alt = "";
    img.decoding = "async";
    let k = 0;
    img.onload = () => host.insertBefore(img, host.querySelector(".card__label, .profile__glyph"));
    img.onerror = () => { if (++k < dirs.length) img.src = `assets/${dirs[k]}/${c.id}.webp`; };
    img.src = `assets/${dirs[0]}/${c.id}.webp`;
  }

  /* ---------- Rosters ---------- */
  function roster(kind) {
    const list = D[kind];
    const wrap = $(`[data-cards="${kind}"]`);
    const prof = $(`[data-profile="${kind}"]`);
    if (!wrap || !prof) return;
    list.forEach((c, i) => {
      const b = el("button", { class: "card", type: "button", role: "tab", "aria-selected": "false", "aria-controls": `prof-${kind}`, id: `tab-${c.id}`, tabindex: i ? "-1" : "0" });
      b.style.setProperty("--c", color(c));
      b.innerHTML = sigil(c) + `<span class="card__label"><strong>${c.name}</strong><span>${c.title || c.tag}</span></span>`;
      portrait(c, b);
      b.addEventListener("click", () => show(i, true));
      wrap.appendChild(b);
    });
    prof.id = `prof-${kind}`;
    prof.setAttribute("role", "tabpanel");
    const tabs = $$(".card", wrap);
    wrap.addEventListener("keydown", (e) => {
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      const k = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: tabs.length - 1 - i }[e.key];
      if (k === undefined) return;
      e.preventDefault();
      const j = (i + k + tabs.length) % tabs.length;
      tabs[j].focus();
      show(j, true);
    });

    function show(i, user) {
      const c = list[i];
      tabs.forEach((t, k) => { t.setAttribute("aria-selected", String(k === i)); t.tabIndex = k === i ? 0 : -1; });
      if (user) tabs[i].scrollIntoView({ block: "nearest", inline: "nearest", behavior: reduce ? "auto" : "smooth" });
      prof.setAttribute("aria-labelledby", `tab-${c.id}`);
      prof.style.setProperty("--c", color(c));
      prof.style.setProperty("--c-line", color(c, 40));
      const facts = kind === "constellations"
        ? [["등급", c.rank], ["계약자", c.contractor || "미정"], ["권능", c.skill]]
        : [["소속", c.role], ["구분", c.tag]];
      prof.innerHTML = `
        <div class="profile__art">${sigil(c)}<span class="profile__glyph" aria-hidden="true">${c.en}</span></div>
        <div class="profile__body">
          <div class="profile__meta"><span class="chip chip--c">${kind === "constellations" ? c.rank : c.tag}</span>${c.traits.map((t) => `<span class="chip">${t}</span>`).join("")}</div>
          <div><h3 class="profile__name">${c.name}</h3><p class="profile__title">${c.title || c.role}</p></div>
          <p class="profile__quote">“${c.quote}”</p>
          <dl class="profile__facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
        </div>`;
      portrait(c, $(".profile__art", prof), ["banners", "portraits"]);
      if (user && !reduce) { prof.classList.remove("is-swap"); void prof.offsetWidth; prof.classList.add("is-swap"); }
    }
    show(0, false);
  }
  roster("constellations");
  roster("students");

  /* ---------- Countdown ---------- */
  $$("[data-countdown], [data-countdown-num]").forEach((n) => {
    const t = new Date(n.dataset.countdown || n.dataset.countdownNum);
    const days = Math.ceil((t - Date.now()) / 864e5);
    const txt = days > 0 ? String(days) : days === 0 ? "DAY" : "입학 완료";
    n.textContent = n.dataset.countdown ? (days > 0 ? `D-${days}` : days === 0 ? "D-DAY" : "진행 중") : txt;
  });

  /* ---------- Calendar ---------- */
  const tl = $("[data-timeline]");
  function term(name) {
    const today = new Date();
    const year = 2027;
    let marked = false;
    tl.innerHTML = D.schedule[name].map((e) => {
      const [m, d] = e.d.split(".").map(Number);
      const isNext = !marked && new Date(year, m - 1, d) >= today && (marked = true);
      return `<li class="${isNext ? "is-next" : ""}"><time>${e.d}</time><strong>${e.t}</strong><p>${e.s}</p></li>`;
    }).join("");
    $$("[data-term]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.term === name)));
  }
  $$("[data-term]").forEach((b) => b.addEventListener("click", () => term(b.dataset.term)));
  term("1학기");

  /* ---------- Dungeons ---------- */
  const gradeColor = { F: "#8fd3a8", E: "#8fc7d3", D: "#8fa8d3", C: "#c9b46b", B: "#e08a4f", A: "#e5484d", S: "#ff3b6b" };
  $("[data-dungeons]").innerHTML = D.dungeons.map((g) => `
    <li class="dg" style="--gc:${gradeColor[g.g]}">
      <span class="dg__g" aria-label="${g.g}급">${g.g}</span>
      <div><h3>${g.name}</h3><span class="dg__when">${g.when}</span></div>
      <p class="dg__foes">${g.foes}</p>
      <p class="dg__rule">${g.rule}</p>
    </li>`).join("");

  /* ---------- Notice board ---------- */
  $("[data-news]").innerHTML = D.news.map((n, i) => `
    <li class="board__row${i === 0 ? " is-pin" : ""}"><span class="board__k">${n.k}</span><span class="board__t">${n.t}</span><span class="board__d">${n.d}</span></li>`).join("");

  /* ---------- Curriculum ---------- */
  $("[data-years]").innerHTML = D.curriculum.map((c) => `
    <li class="year"><span class="year__y">${c.y}</span><h3>${c.t}</h3><p>${c.s}</p></li>`).join("");
  $("[data-timetable]").innerHTML = D.timetable.map(([d, t]) => `<div><dt>${d}</dt><dd>${t}</dd></div>`).join("");

  /* ---------- Campus ---------- */
  $("[data-campus]").innerHTML = D.facilities.map((f, i) => `
    <li class="place"><span class="place__n">${String(i + 1).padStart(2, "0")}</span><h3>${f.n}</h3><p>${f.s}</p></li>`).join("");

  /* ---------- FAQ ---------- */
  $("[data-faq]").innerHTML = D.faq.map((f, i) => `
    <details class="qa"${i === 0 ? " open" : ""}><summary><span class="qa__q">Q</span>${f.q}</summary><p><span class="qa__a">A</span>${f.a}</p></details>`).join("");

  /* ---------- Starfield ---------- */
  const cv = $(".hero__sky");
  if (cv) {
    const ctx = cv.getContext("2d");
    let W, H, stars = [], mx = 0, my = 0, raf;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    function size() {
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round((W * H) / 2600);
      stars = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, z: Math.random(), p: Math.random() * 6.28, s: 0.4 + Math.random() * 1.6 }));
      sample();
      draw(0);
    }
    let glitch = 0, bands = [];
    function draw(t) {
      ctx.clearRect(0, 0, W, H);
      for (const s of stars) {
        const tw = reduce ? 0.8 : 0.55 + 0.45 * Math.sin(t / 900 * s.s + s.p);
        let x = s.x + mx * s.z * 14, y = s.y + my * s.z * 10;
        if (glitch) for (const b of bands) if (y > b.y && y < b.y + b.h) x += b.dx;
        ctx.globalAlpha = (0.25 + s.z * 0.75) * tw;
        ctx.fillStyle = s.z > 0.92 ? "#f1d48a" : "#dfe7ff";
        ctx.beginPath(); ctx.arc(x, y, s.z * 1.4 + 0.2, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
      drawAscii(t);
    }
    // ASCII mosaic: the hero photo, sampled into a glyph grid that drifts over its bright parts
    const ac = $(".hero__ascii");
    const actx = ac && ac.getContext("2d");
    const GLYPHS = " .:-+=*t2#";
    let cell = 12, cols = 0, rows = 0, px = null, lastA = 0;
    const photo = new Image();
    photo.onload = () => sample();
    if (ac && !reduce) photo.src = getComputedStyle($(".hero__bg i")).backgroundImage.slice(5, -2);
    function sample() {
      if (!photo.naturalWidth || !W) return;
      cell = W < 720 ? 9 : 12;
      cols = Math.ceil(W / cell); rows = Math.ceil(H / cell);
      ac.width = W * dpr; ac.height = H * dpr; actx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const s = document.createElement("canvas"); s.width = cols; s.height = rows;
      const sx = s.getContext("2d", { willReadFrequently: true });
      // match .hero__bg i: inset -2%, background-size cover, centred
      const bw = W * 1.04, bh = H * 1.04, k = Math.max(bw / photo.naturalWidth, bh / photo.naturalHeight);
      const dw = photo.naturalWidth * k, dh = photo.naturalHeight * k;
      sx.drawImage(photo, (-W * 0.02 + (bw - dw) / 2) / cell, (-H * 0.02 + (bh - dh) / 2) / cell, dw / cell, dh / cell);
      try { px = sx.getImageData(0, 0, cols, rows).data; } catch { px = null; }
    }
    const hash = (a, b, c) => { const h = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5; return h - Math.floor(h); };
    const blobs = [
      { x: .66, y: .40, ax: .08, ay: .08, f: 1.0, r: 14 },
      { x: .84, y: .55, ax: .07, ay: .12, f: 0.7, r: 12 },
      { x: .55, y: .74, ax: .10, ay: .06, f: 0.5, r: 11 },
      { x: .90, y: .24, ax: .05, ay: .08, f: 1.3, r: 9 }
    ];
    let slices = [];
    const rollSlices = () => {
      slices = Array.from({ length: 3 + Math.floor(Math.random() * 5) }, () => ({
        r: Math.floor(Math.random() * rows), h: 1 + Math.floor(Math.random() * 6), dx: Math.round((Math.random() - 0.5) * 24)
      }));
    };
    function drawAscii(t) {
      if (!px || t - lastA < 50) return;
      lastA = t;
      actx.clearRect(0, 0, W, H);
      actx.font = `600 ${cell}px ${getComputedStyle(document.body).getPropertyValue("--f-hud")}`;
      actx.textAlign = "center"; actx.textBaseline = "middle";
      const tick = Math.floor(t / 110), boost = glitch ? 1.7 : 1, wide = W >= 900;
      const live = blobs.map((b, i) => ({
        c: (b.x + b.ax * Math.sin(t / 2600 * b.f + i * 2)) * cols,
        r: (b.y + b.ay * Math.cos(t / 3100 * b.f + i)) * rows,
        rad: b.r * boost * (wide ? 1 : 1.2) * (0.85 + 0.15 * Math.sin(t / 700 + i * 3))
      }));
      for (let r = 0; r < rows; r++) {
        const sl = glitch && slices.find((s) => r >= s.r && r < s.r + s.h);
        for (let c = 0; c < cols; c++) {
          let m = 0;
          for (const b of live) { const d = Math.hypot((c - b.c) * 0.8, r - b.r) / b.rad; if (d < 1) m = Math.max(m, 1 - d); }
          if (sl && c > cols * 0.4) m = Math.max(m, 0.55);
          // keep the headline column (desktop) or the text block (phone) clear
          m *= wide ? Math.min(1, Math.max(0, (c / cols - 0.36) / 0.16)) : Math.min(1, Math.max(0, (r / rows - 0.48) / 0.12));
          const n = hash(c, r, tick);
          if (m < 0.08 + n * 0.32) continue;
          const sc = Math.min(cols - 1, Math.max(0, c - (sl ? sl.dx : 0)));
          const i = (r * cols + sc) * 4, R = px[i], G = px[i + 1], B = px[i + 2];
          const L = (R * 0.3 + G * 0.59 + B * 0.11) / 255;
          const lift = 1.2 + m * 1.4;
          const g = n > 0.9 ? GLYPHS[1 + Math.floor(hash(r, c, tick) * 9)] : GLYPHS[Math.min(8, Math.floor((L * 1.5 + m * 0.35) * 9))];
          if (g === " ") continue;
          actx.globalAlpha = m * 0.22;
          actx.fillStyle = `rgb(${R},${G},${B})`;
          actx.fillRect(c * cell, r * cell, cell - 1, cell - 1);
          actx.globalAlpha = Math.min(1, 0.3 + m * 0.9);
          actx.fillStyle = `rgb(${Math.min(255, R * lift + 24)},${Math.min(255, G * lift + 20)},${Math.min(255, B * lift + 10)})`;
          actx.fillText(g, c * cell + cell / 2, r * cell + cell / 2);
        }
      }
      actx.globalAlpha = 1;
    }
    function loop(t) { draw(t); raf = requestAnimationFrame(loop); }

    // Glitch: short bursts every few seconds (off under reduced motion)
    const hero = cv.closest(".hero");
    const altar = $(".hero__altar", hero);
    if (altar && !reduce) {
      ["r", "c"].forEach((k) => {
        const cl = altar.cloneNode(true);
        cl.classList.add("hero__altar--ghost", "hero__altar--" + k);
        altar.after(cl);
      });
      const burst = () => {
        const n = 8 + Math.floor(Math.random() * 10);
        bands = Array.from({ length: n }, () => ({
          x: Math.random() * W * 0.6, y: Math.random() * H, w: W * (0.15 + Math.random() * 0.6),
          h: 2 + Math.random() * 28, dx: (Math.random() - 0.5) * 160
        }));
        rollSlices();
        glitch = 1;
        hero.style.setProperty("--gx", ((Math.random() < .5 ? -1 : 1) * (10 + Math.random() * 26)).toFixed(1) + "px");
        hero.style.setProperty("--gy", ((Math.random() - 0.5) * 12).toFixed(1) + "px");
        hero.classList.add("is-glitch");
        const flicker = setInterval(() => { bands.forEach((b) => { b.y = Math.random() * H; b.dx = (Math.random() - 0.5) * 160; }); hero.style.setProperty("--gx", ((Math.random() - 0.5) * 60).toFixed(1) + "px"); rollSlices(); }, 60);
        setTimeout(() => { clearInterval(flicker); glitch = 0; hero.classList.remove("is-glitch"); }, 220 + Math.random() * 380);
        setTimeout(burst, 900 + Math.random() * 2100);
      };
      setTimeout(burst, 1200);
    }
    size();
    addEventListener("resize", size);
    if (!reduce) {
      addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
      new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting) raf = requestAnimationFrame(loop); }).observe(cv);
    }
  }

  /* ---------- Active section (nav + rail) ---------- */
  const links = $$('.nav__links a, .rail a');
  const io = new IntersectionObserver((ents) => {
    ents.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.setAttribute("aria-current", String(a.getAttribute("href") === "#" + e.target.id)));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  $$("main section[id]").forEach((s) => io.observe(s));

  /* ---------- 성좌 메시지 toasts ---------- */
  const box = $(".toasts");
  let mi = 0, muted = false, timer;
  function toast(text) {
    if (muted || document.hidden) return;
    const t = el("div", { class: "toast", role: "status" }, `<span>[${text}]</span><button class="toast__x" type="button" aria-label="성좌 메시지 끄기">&times;</button>`);
    $(".toast__x", t).addEventListener("click", () => { muted = true; clearInterval(timer); $$(".toast", box).forEach((x) => x.remove()); });
    box.appendChild(t);
    while (box.children.length > 2) box.firstChild.remove();
    setTimeout(() => { t.classList.add("is-out"); setTimeout(() => t.remove(), reduce ? 0 : 300); }, 6500);
  }
  setTimeout(() => {
    toast("다수의 성좌가 당신에게 관심을 갖습니다");
    timer = setInterval(() => { if (!rite.open) toast(D.messages[mi++ % D.messages.length]); }, 14000);
  }, 4000);

  /* ---------- 간택의식 dialog ---------- */
  const rite = $(".rite");
  const log = $("[data-rite-log]", rite);
  const picks = $("[data-rite-picks]", rite);
  const result = $("[data-rite-result]", rite);
  const goddesses = D.constellations.filter((c) => ["serena", "lumie", "nova"].includes(c.id));
  const drak = D.constellations.find((c) => c.id === "drak");
  const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, reduce ? 0 : ms));

  function line(html, sys) { log.appendChild(el("p", sys ? { class: "sys" } : {}, html)); }
  function start() {
    timers.splice(0).forEach(clearTimeout);
    log.innerHTML = ""; picks.hidden = true; result.hidden = true; picks.innerHTML = ""; result.innerHTML = "";
    line("학사처: “다음. 간택은 받을지 말지 본인이 고르시면 됩니다. 전부 거절하셔도 규정 위반은 아닙니다.”");
    later(() => line("당신이 마법진 위에 올라선다. 발밑의 문양이 하나씩 켜지자 강당이 조용해진다."), 900);
    later(() => line("[다수의 성좌가 당신에게 관심을 갖습니다]", true), 1900);
    later(() => line("[성좌 '웃는 가면의 광대'가 박수를 칩니다]", true), 2700);
    later(offer, 3500);
  }
  function offer() {
    picks.innerHTML = goddesses.map((c) => `
      <button class="pick" type="button" data-pick="${c.id}" style="--c:${color(c)}">${sigil(c)}
        <em>${c.title}</em><strong>${c.name}</strong><span>“${c.quote}”</span></button>`).join("") +
      `<div class="rite__alt">
        <button class="btn btn--ghost" type="button" data-pick="drak">늦게 도착한 지원서 열기</button>
        <button class="btn btn--ghost" type="button" data-pick="none">전부 거절</button>
      </div>`;
    picks.hidden = false;
    $(".pick", picks).focus();
  }
  picks.addEventListener("click", (e) => {
    const b = e.target.closest("[data-pick]");
    if (!b) return;
    const id = b.dataset.pick;
    picks.hidden = true;
    let h, p;
    if (id === "none") {
      h = "성좌 미정으로 입학합니다.";
      p = "무계약도 정상 입학입니다. 축제와 공개평가 때 재간택이 자주 옵니다. 그리고 성좌들은 이제 당신이 더 궁금해졌습니다.";
      line("[성좌 '만물을 적는 서기'가 주석을 추가합니다 (주1: 전부 거절. 매우 흥미로움)]", true);
    } else if (id === "drak") {
      h = "지원서가 반려되었습니다.";
      p = "간택 시간이 이미 지났습니다. 드라크는 다음 축제에 8번째 지원서를 내겠다고 합니다.";
      line(`[성좌 '${drak.title}'이 숨을 헐떡이며 도착합니다]`, true);
      line(`드라크: “${drak.quote}”`);
    } else {
      const c = goddesses.find((g) => g.id === id);
      h = `${c.name}와(과) 계약했습니다.`;
      p = `${c.note} 화신은 이제 당신 반경 100m 안에 머뭅니다. 룸메이트에게 미리 말해두세요.`;
      line(`[성좌 '${c.title}'이 당신의 계약자가 됩니다]`, true);
      line(`${c.name}: “${c.quote}”`);
      later(() => line(`[성좌 '${drak.title}'이 여전히 당신에게 지원서를 보냅니다 (7번째)]`, true), 900);
    }
    later(() => {
      result.innerHTML = `<h3>${h}</h3><p>${p}</p><div><button class="btn btn--primary" type="button" data-close>입학 완료</button> <button class="btn btn--ghost" type="button" data-restart>다시 고르기</button></div>`;
      result.hidden = false;
      $("[data-close]", result).focus();
    }, 1300);
  });
  rite.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]") || e.target === rite) rite.close();
    if (e.target.closest("[data-restart]")) start();
  });
  rite.addEventListener("close", () => timers.splice(0).forEach(clearTimeout));
  $$("[data-open-ceremony]").forEach((b) => b.addEventListener("click", (e) => {
    if (!rite.showModal) return;
    e.preventDefault();
    rite.showModal();
    start();
  }));
})();
