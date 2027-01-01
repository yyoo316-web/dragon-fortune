(() => {
  // src/treasure/payout.js
  function presentPayout({ stage: stage2, skip, total, balance, amount, before, after, locked, fx, audio, money: money2, fast, reduced: reduced2, fanfare }) {
    const duration = reduced2 ? 1350 : fast ? 950 : 2650;
    const meter = balance.parentElement;
    const coins = [], sounds = /* @__PURE__ */ new Set();
    let frame, timeout, complete = false, landed = 0;
    const play = (name, volume) => audio.play(name, { volume, group: sounds });
    return new Promise((resolve) => {
      function finish() {
        if (complete) return;
        complete = true;
        clearTimeout(timeout);
        cancelAnimationFrame(frame);
        document.removeEventListener("visibilitychange", visibility);
        window.removeEventListener("dfd-native-state", native);
        window.removeEventListener("resize", finish);
        for (const s of sounds) {
          try {
            s.stop();
          } catch {
          }
        }
        for (const el of coins) el.remove();
        meter.classList.remove("dt-paid");
        balance.textContent = money2(after);
        stage2.classList.remove("sending", "collecting");
        skip.onclick = null;
        skip.hidden = true;
        resolve();
      }
      function visibility() {
        if (document.hidden) finish();
      }
      function native(e) {
        if (!e.detail.active) finish();
      }
      skip.hidden = false;
      skip.onclick = finish;
      skip.focus({ preventScroll: true });
      document.addEventListener("visibilitychange", visibility);
      window.addEventListener("dfd-native-state", native);
      window.addEventListener("resize", finish);
      timeout = setTimeout(finish, duration);
      if (document.hidden) {
        finish();
        return;
      }
      balance.textContent = money2(before);
      stage2.classList.add("collecting");
      const b = meter.getBoundingClientRect();
      if (b.bottom > innerHeight - 24 || b.top < 32) meter.scrollIntoView({ block: "center", behavior: "instant" });
      const target = meter.getBoundingClientRect();
      const x = target.left + target.width * 0.7, y = target.top + target.height / 2;
      const sourceY = Math.max(74, Math.min(innerHeight * 0.39, y - 115));
      stage2.style.setProperty("--pay-y", sourceY + "px");
      play(fanfare, 0.9);
      audio.haptic("success");
      fx.burst(total, 72);
      if (reduced2) return;
      const count = Math.min(12, locked), size = Math.min(54, innerWidth * 0.092);
      const start = performance.now();
      function tick(now) {
        const t = (now - start) / duration;
        if (t >= 1) {
          finish();
          return;
        }
        if (t >= 0.32 && !coins.length) {
          stage2.classList.add("sending");
          const rect = total.getBoundingClientRect();
          const sx = rect.left + rect.width / 2, sy = rect.top + rect.height / 2;
          for (let i = 0; i < count; i++) {
            const el = document.createElement("div");
            el.className = "dt-flight";
            el.setAttribute("aria-hidden", "true");
            Object.assign(el.style, { width: size + "px", height: size + "px", left: sx - size / 2 + "px", top: sy - size / 2 + "px" });
            stage2.append(el);
            coins.push(el);
            const dx = x - sx, dy = y - sy;
            const arc = (i % 2 ? 1 : -1) * Math.min(110, innerWidth * 0.2) * (0.6 + i % 4 * 0.12);
            el.animate([
              { opacity: 0, transform: "scale(.35)" },
              { opacity: 1, offset: 0.18, transform: "translate(" + arc * 0.55 + "px,-22px) rotateY(90deg)" },
              { opacity: 1, offset: 0.55, transform: "translate(" + (dx * 0.4 + arc) + "px," + dy * 0.23 + "px) rotateY(245deg)" },
              { opacity: 1, transform: "translate(" + dx + "px," + dy + "px) rotateY(360deg) scale(.28)" }
            ], { duration: duration * 0.25, delay: duration * 0.34 * i / (count - 1), fill: "backwards", easing: "ease-in" });
            el.style.opacity = "0";
          }
        }
        const arrived = Math.min(count, Math.floor((t - 0.57) * (count - 1) / 0.34 + 1.00001));
        if (arrived > landed) {
          const first = !landed;
          landed = arrived;
          balance.textContent = money2(landed === count ? after : before + amount * landed / count);
          meter.classList.add("dt-paid");
          if (first || landed % 2 === 0 || landed === count) play("coin", 0.58);
          if (first || landed === count) audio.haptic(12);
          if (landed === count) fx.burst(balance, 22);
        }
        frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    });
  }

  // src/treasure/model.js
  function treasureRules(C2, random = Math.random) {
    const tiers = Object.keys(C2.JP_TIER_P);
    function roll() {
      const u = random();
      let threshold = 0;
      for (const tier of tiers) {
        threshold += C2.JP_TIER_P[tier];
        if (u < threshold) return { tier };
      }
      const values = C2.BONUS_COIN_DIST;
      return { mult: values[Math.floor(random() * values.length)] };
    }
    function start(seedCount, bet, jp) {
      const cells = Array(15).fill(null);
      let placed=0;
      while(placed<Math.min(seedCount,15)){
        const i=Math.floor(random()*15);
        if(!cells[i]){cells[i]=roll();placed++}
      }
      return { bet, jp: { ...jp }, cells, left: 3 };
    }
    function respin(round) {
      const cells = round.cells.slice(), hits = [];
      const order=[];
      cells.forEach((v,i)=>{if(!v)order.push(i)});
      for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
      const outcome=order.map(()=>random()<C2.BONUS_FILL?roll():null);
      const hitAt=outcome.findIndex(Boolean);
      if(hitAt>-1&&hitAt!==outcome.length-1){
        const last=outcome.length-1;
        [outcome[hitAt],outcome[last]]=[outcome[last],outcome[hitAt]];
      }
      order.forEach((i,k)=>{if(outcome[k]){cells[i]=outcome[k];hits.push(i)}});

      return { next: { ...round, cells, left: hits.length ? 3 : round.left - 1 }, hits };
    }
    const value = (round, v) => v.tier ? Math.round(round.jp[v.tier] * round.bet) : v.mult * round.bet;
    function score(round) {
      const coins = round.cells.filter(Boolean);
      const full = coins.length === 15;
      const claimed = new Set(coins.map((v) => v.tier).filter(Boolean));
      let total = coins.reduce((n, v) => n + value(round, v), 0);
      if (full) {
        claimed.add("grand");
        total += Math.round(round.jp.grand * round.bet);
      }
      return { total, full, claimed, locked: coins.length, done: full || round.left === 0 };
    }
    function settle(state, round) {
      const result = score(round);
      if (!result.done || state.treasureRound !== round) return null;
      delete state.treasureRound;
      const { total, claimed } = result;
      state.coins += total;
      state.stats.totalWon += total;
      state.stats.biggestWin = Math.max(state.stats.biggestWin, total);
      state.stats.jackpots += claimed.size;
      for (const tier of claimed) state.jp[tier] = C2.JP_BASE[tier];
      return result;
    }
    return { start, respin, value, score, settle };
  }

  // src/treasure/bonus.js
  var { CFG: C, state: S, ui: U, audio: A } = DF;
  var rules = treasureRules(C);
  var $ = U.$;
  var stage = $("bonusStage");
  var fmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });
  var money = (n) => fmt.format(n);
  var reduced = () => S.settings.reduceMotion || matchMedia("(prefers-reduced-motion: reduce)").matches;
  var delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  var running = false;
  function sparks() {
    const canvas = stage.querySelector("canvas"), ctx = canvas.getContext("2d");
    let frame = 0, last = 0;
    const dots = [];
    function paint(now) {
      const dt = Math.min(40, now - last) / 1e3;
      last = now;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = dots.length - 1; i >= 0; i--) {
        const p = dots[i];
        p.life -= dt;
        if (p.life <= 0) {
          dots.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 310 * dt;
        ctx.globalAlpha = Math.min(1, p.life * 3);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size * (1 + Math.abs(p.vy) / 120));
      }
      frame = dots.length ? requestAnimationFrame(paint) : 0;
    }
    function burst(el, n) {
      if (reduced() || document.hidden || !ctx) return;
      if (!frame) {
        canvas.width = canvas.clientWidth;
        canvas.height = canvas.clientHeight;
        last = performance.now();
        frame = requestAnimationFrame(paint);
      }
      const b = el.getBoundingClientRect();
      for (let i = 0; i < n && dots.length < 88; i++) {
        const angle = i * 2.39996, speed = 55 + i * 37 % 180;
        dots.push({
          x: b.left + b.width / 2,
          y: b.top + b.height / 2,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 120,
          life: 0.42 + i % 10 * 0.055,
          size: 1 + i % 3,
          color: ["#fff9bc", "#ffb42a", "#ff7221"][i % 3]
        });
      }
    }
    function clear() {
      cancelAnimationFrame(frame);
      frame = 0;
      dots.length = 0;
      canvas.width = canvas.height = 1;
    }
    return { burst, clear };
  }
  function validRound(r) {
    return r && C.BETS.includes(r.bet) && Number.isInteger(r.left) && r.left>=0 && r.left<=3 &&
      r.jp && Object.keys(C.JP_BASE).every(k=>Number.isFinite(r.jp[k])&&r.jp[k]>=C.JP_BASE[k]&&r.jp[k]<=C.JP_CAP[k]) &&
      Array.isArray(r.cells) && r.cells.length===15 && r.cells.filter(Boolean).length>=C.BONUS_TRIGGER &&
      r.cells.every(v=>v===null || (v&&typeof v==='object'&&(v.tier?Object.hasOwn(C.JP_TIER_P,v.tier):C.BONUS_COIN_DIST.includes(v.mult))));
  }
  async function runBonus(seedCount) {
    if (running) return 0;
    const restored = S.treasureRound;
    if(restored && !validRound(restored)) throw Error("Invalid saved treasure round; progress preserved");
    running = true;
    let round = restored || rules.start(seedCount, U.bet(), S.jp);
    const spin = $("dtSpin"), skip = $("dtSkip"), grid = $("dtGrid"), total = $("dtTotal");
    const fx = sparks(), fast = S.settings.turbo;
    const persist = () => {
      DF.save();
      return DF.saveFlush();
    };
    async function checkpoint() {
      while (!persist()) {
        spin.textContent = "RETRY SAVE";
        $("dtLabel").textContent = "Storage unavailable";
        await waitForTap();
      }
      spin.textContent = "RESPIN";
      $("dtLabel").textContent = "TOTAL TREASURE";
    }
    function waitForTap() {
      spin.disabled = false;
      spin.focus({ preventScroll: true });
      return new Promise((done) => {
        spin.onclick = () => {
          spin.onclick = null;
          spin.disabled = true;
          done();
        };
      });
    }
    const track = (name, data) => DF.analytics?.track(name, data);
    const main = document.querySelector(".stage");
    const previousFocus = document.activeElement;
    main.inert = true;
    stage.hidden = false;
    stage.className = "show";
    stage.querySelector(".dt-jp").innerHTML = Object.entries(round.jp).map(([k, v]) => '<span class="' + k + '">' + k + "<b>" + money(Math.round(v * round.bet)) + "</b></span>").join("");
    grid.innerHTML = "<div></div>".repeat(15);
    const tiles = [...grid.children];
    function lock(i, v) {
      const amount = money(rules.value(round, v));
      const tile = tiles[i];
      tile.className = "dt-lock " + (v.tier || "");
      tile.innerHTML = '<div class="dt-coin"><b>' + amount + "</b></div>";
      if (v.tier) {
        const label = document.createElement("small");
        label.textContent = v.tier;
        tile.append(label);
      }
      const text = tile.querySelector("b");
      text.style.fontSize = (amount.length <= 3 ? 28 : Math.min(23, 120 / amount.length)) + "%";
    }
    function meters(view) {
      const m = rules.score(view);
      $("dtLeft").textContent = view.left;
      $("dtCount").textContent = m.locked + "/15";
      $("dtGems").innerHTML = [1, 2, 3].map((i) => '<i class="' + (i <= view.left ? "lit" : "") + '"></i>').join("");
      total.textContent = money(m.total);
      total.style.fontSize = "calc(var(--u) * " + Math.min(10, 91 / total.textContent.length) + ")";
    }
    async function cinema(name, ms) {
      stage.classList.add(name);
      skip.hidden = false;
      skip.focus({ preventScroll: true });
      await new Promise((done) => {
        const timer = setTimeout(done, reduced() ? 100 : fast ? 480 : ms);
        skip.onclick = () => {
          clearTimeout(timer);
          done();
        };
      });
      skip.onclick = null;
      skip.hidden = true;
      fx.clear();
      stage.classList.remove(name);
    }
    try {
      spin.disabled = true;
      skip.hidden = true;
      A.vaultMix(true);
      S.treasureRound = round;
      await checkpoint();
      if (!restored) track("hold_spin_start", { seed_coins: seedCount });
      $("dtLabel").textContent = "TOTAL TREASURE";
      spin.disabled = true;
      spin.textContent = "RESPIN";
      round.cells.forEach((v, i) => {
        if (v) lock(i, v);
      });
      meters(round);
      if (!restored) {
        A.bonusTrigger();
        A.haptic("heavy");
        if (!fast && !reduced()) A.play("dragonRoar", { volume: 0.62, delay: 0.14 });
        fx.burst(grid, 65);
        await cinema("entering", 2100);
      }
      while (!rules.score(round).done) {
        await waitForTap();
        A.leverSnd();
        A.haptic(15);
        const { next, hits } = rules.respin(round);
        S.treasureRound = next;
        await checkpoint();
        const empty = tiles.map((_, i) => i).filter((i) => !round.cells[i]);
        for (const i of empty) tiles[i].className = "dt-roll";
        await delay(reduced() ? 0 : fast ? 150 : 450);
        let roared = false;
        let displayRound={...round,cells:round.cells.slice()};
        for (const i of empty) {
          tiles[i].className = "";
          const v = next.cells[i];
          if (v) {
            displayRound.cells[i] = v;
            lock(i, v);
            meters(displayRound);
            fx.burst(tiles[i], v.tier ? 44 : 16);
            A.coinClink(0, 0.085);
            A.haptic(v.tier ? "heavy" : 15);
            if (v.tier && !roared) {
              A.dragonRoar();
              roared = true;
            }
          }
          if (!reduced()) await delay(fast ? 32 : 95);
        }
        round = next;
        meters(round);
        if (hits.length && !rules.score(round).done) A.haptic([25, 20, 35]);
        await delay(reduced() ? 30 : fast ? 100 : 310);
      }
      const before = S.coins;
      const result = rules.settle(S, round);
      if (!result) throw Error("Treasure settlement mismatch");
      const { total: amount, full, claimed, locked } = result;
      const jackpot = claimed.size > 0;
      await checkpoint();
      if (full) DF.ach.check("full_board");
      if (jackpot) DF.ach.check("jackpot");
      U.ui();
      DF.ach.check("balance");
      DF.save(); DF.saveFlush();
      track("hold_spin_end", { total_win: amount, full_board: full, jackpot_tiers: claimed.size, locked_cells: locked });
      if (jackpot) track("jackpot_hit", { full_board: full, jackpot_tiers: claimed.size, total_win: amount });
      $("dtLabel").textContent = "TOTAL WIN";
      $("dtDetail").textContent = full ? "GRAND JACKPOT \xB7 CREDITS" : jackpot ? "JACKPOT \xB7 CREDITS" : "VIRTUAL CREDITS";
      meters(round);
      const fanfare = jackpot ? "jackpot" : amount >= round.bet * 25 ? "mega" : amount >= round.bet * 10 ? "big" : "small";
      await presentPayout({
        stage,
        skip,
        total,
        balance: $("mBalance"),
        amount,
        before,
        after: S.coins,
        locked,
        fx,
        audio: A,
        money,
        fast,
        reduced: reduced(),
        fanfare
      });
      return amount;
    } finally {
      A.vaultMix(false);
      fx.clear();
      spin.onclick = skip.onclick = null;
      grid.replaceChildren();
      stage.hidden = true;
      stage.className = "";
      main.inert = false;
      previousFocus?.focus({ preventScroll: true });
      running = false;
    }
  }
  DF.bonus = { runBonus };
})();
