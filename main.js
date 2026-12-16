/* Rumazi, coming soon. No dependencies. */
(() => {
  "use strict";
  document.documentElement.classList.add("js");

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* ---------- Nav turns solid once the hero is behind it ---------- */
  const nav = document.querySelector("[data-nav]");
  const hero = document.querySelector("[data-hero]");
  if (nav && hero) {
    const navIO = new IntersectionObserver(
      ([entry]) => nav.classList.toggle("is-solid", !entry.isIntersecting),
      { rootMargin: "-72px 0px 0px 0px", threshold: 0.02 }
    );
    // watch the bottom slice of the hero, so the nav goes solid as the hero leaves
    const sentinel = document.createElement("div");
    sentinel.style.cssText = "position:absolute;left:0;right:0;bottom:0;height:1px;pointer-events:none";
    hero.appendChild(sentinel);
    navIO.observe(sentinel);
  }

  // Move the journal and street at different depths as the visitor explores.
  if (hero) {
    const updateDepth = () => {
      const drift = reduce.matches ? 0 : Math.min(window.scrollY * .18, 95);
      hero.style.setProperty("--drift", drift + "px");
    };
    const center = () => {
      hero.style.setProperty("--turn", "0deg");
      hero.style.setProperty("--tilt", "0deg");
    };
    hero.addEventListener("pointermove", event => {
      if (reduce.matches || event.pointerType !== "mouse") return;
      const rect = hero.getBoundingClientRect();
      hero.style.setProperty("--turn", ((event.clientX - rect.left) / rect.width - .5) * 22 + "deg");
      hero.style.setProperty("--tilt", (.5 - (event.clientY - rect.top) / rect.height) * 14 + "deg");
    });
    hero.addEventListener("pointerleave", center);
    window.addEventListener("scroll", updateDepth, { passive: true });
    reduce.addEventListener("change", () => { center(); updateDepth(); });
    updateDepth();
  }

  /* ---------- Reveal-on-enter ---------- */
  const revealIO = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          revealIO.unobserve(e.target);
        }
      }
    },
    { rootMargin: "0px 0px -12% 0px", threshold: 0.12 }
  );
  document.querySelectorAll(".in-view").forEach((el) => revealIO.observe(el));

  /* ---------- Screen to street: a phone-sized window opens into the city ---------- */
  const routeFiles = new Map();
  function routeFile(path) {
    if (!routeFiles.has(path)) {
      const loading = fetch(path).then(async response => {
        if (!response.ok) throw new Error("Route unavailable");
        return URL.createObjectURL(await response.blob());
      }).catch(error => { routeFiles.delete(path); throw error; });
      routeFiles.set(path, loading);
    }
    return routeFiles.get(path);
  }
  /* ---------- Manifesto: words light up as you read down ---------- */
  const man = document.querySelector("[data-manifesto]");
  if (man) {
    const text = man.textContent.trim();
    man.setAttribute("aria-label", text);
    man.innerHTML = text.split(/\s+/).map((w) => `<span class="w" aria-hidden="true">${w}</span>`).join(" ");
    const words = [...man.querySelectorAll(".w")];
    if (reduce.matches) words.forEach((w) => w.classList.add("on"));
    else {
      let raf2 = 0, on = false;
      const paint = () => {
        const r = man.getBoundingClientRect(), vh = window.innerHeight;
        const p = clamp((vh * 0.82 - r.top) / (r.height + vh * 0.32));
        const n = Math.round(p * words.length);
        words.forEach((w, i) => w.classList.toggle("on", i < n));
        raf2 = on ? requestAnimationFrame(paint) : 0;
      };
      new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !raf2) raf2 = requestAnimationFrame(paint); }).observe(man);
    }
  }

  /* ---------- Product: the chapter in the middle of the screen drives the phone ---------- */
  const product = document.querySelector("[data-product]");
  if (product) {
    const screens = [...product.querySelectorAll("[data-screen]")];
    const chaps = [...product.querySelectorAll("[data-chapter]")];
    let cur2 = 0;
    const show = (i) => {
      if (i === cur2) return;
      cur2 = i;
      screens.forEach((s, j) => s.classList.toggle("is-on", j === i));
      chaps.forEach((c, j) => c.classList.toggle("is-on", j === i));
    };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) show(+e.target.dataset.chapter);
    }, { rootMargin: "-45% 0px -45% 0px" });
    chaps.forEach((c) => io.observe(c));
  }

  /* ---------- Cities: local time, and picking one turns the globe ---------- */
  const cities = document.querySelector("[data-cities]");
  if (cities) {
    const buttons = [...cities.querySelectorAll("[data-city-index]")];
    const fmt = {};
    const tickClock = () => buttons.forEach((b) => {
      const el = b.querySelector("[data-tz]"); const tz = el.dataset.tz;
      fmt[tz] ||= new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz });
      el.textContent = fmt[tz].format(new Date());
    });
    tickClock(); setInterval(tickClock, 15000);
    let current = 0;
    const show = (i) => {
      if (i === current) return;
      current = i;
      buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(j === i)));
      window.dispatchEvent(new CustomEvent("rumazi:city", { detail: { index: i, lat: +buttons[i].dataset.lat, lng: +buttons[i].dataset.lng } }));
    };
    const compact = window.matchMedia("(max-height:520px)");
    const stage = cities.querySelector(".cities__grid");
    const films = [...cities.querySelector(".street-films").children];
    let queued = false;
    let visibleCity = -1;
    let progress = 0;
    function seek(video) {
      if (video !== films[visibleCity] || !Number.isFinite(video.duration) || video.seeking) return;
      const start = Number(video.dataset.start || 0);
      const time = start + progress * Math.max(0, video.duration - start - 1 / 24);
      if (Math.abs(video.currentTime - time) > 1 / 48) video.currentTime = time;
    }
    const loadingRoutes = new WeakSet();
    async function loadRoute(index) {
      const video = films[index];
      if (!video?.dataset.route || loadingRoutes.has(video) || video.hasAttribute("src")) return;
      loadingRoutes.add(video);
      try {
        // A complete local blob stays seekable even on hosts without HTTP range support.
        video.preload = "auto";
        video.src = await routeFile(video.dataset.route);
      } catch {
        loadingRoutes.delete(video);
      }
    }
    films.forEach(video => {
      video.addEventListener("loadedmetadata", () => seek(video));
      video.addEventListener("seeked", () => seek(video));
    });
    function paint(position) {
      const city = Math.min(buttons.length - 1, Math.floor(position));
      progress = reduce.matches || compact.matches ? .35 : clamp(position - city);
      if (city !== visibleCity) {
        visibleCity = city;
        show(city);
        films.forEach((video, i) => video.classList.toggle("is-current", i === city));
        loadRoute(city);
      }
      if (progress > .7) loadRoute(city + 1);
      if (progress < .25) loadRoute(city - 1);
      buttons[city].style.setProperty("--walk-progress", progress.toFixed(4));
      seek(films[city]);
    }
    function updateCamera() {
      queued = false;
      const bounds = cities.getBoundingClientRect();
      if (bounds.bottom < 0 || bounds.top > innerHeight) return;
      const calm = reduce.matches || compact.matches;
      const travel = Math.max(1, cities.offsetHeight - stage.offsetHeight);
      const position = clamp(-bounds.top / travel) * (buttons.length - .0001);
      const open = calm ? 1 : easeInOut(clamp(position / .44));
      const width = Math.min(stage.clientWidth * .5, stage.clientHeight * .27);
      stage.style.setProperty("--pw", width + "px");
      stage.style.setProperty("--ph", width * 2 + "px");
      stage.style.setProperty("--inset-x", (stage.clientWidth - width) * .5 * (1-open) + "px");
      stage.style.setProperty("--inset-y", (stage.clientHeight - width*2) * .5 * (1-open) + "px");
      stage.style.setProperty("--radius", 36 * (1-open) + "px");
      stage.style.setProperty("--intro", calm ? 0 : 1-clamp(position/.18));
      stage.style.setProperty("--invitation", calm ? 0 : clamp((position-.27)/.15)*clamp((.85-position)/.25));
      stage.style.setProperty("--controls", calm ? 1 : clamp((position-.73)/.16));
      stage.querySelector(".cities__copy").inert = !calm && position < .73;
      paint(calm ? current : position);
    }
    function schedule() {
      if (!queued) { queued = true; requestAnimationFrame(updateCamera); }
    }
    buttons.forEach((button, i) => button.addEventListener("click", () => {
      if (reduce.matches || compact.matches) { paint(i); return; }
      const start = cities.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: start + (cities.offsetHeight - stage.offsetHeight) * (i === 0 ? .9 : i + .03) / (buttons.length - .0001), behavior: "instant" });
      paint(i);
    }));
    cities.classList.add("city-tour");
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    reduce.addEventListener("change", schedule);
    updateCamera();
  }

  /* ---------- Waitlist (front end only) ---------- */
  // To connect a backend, set window.RUMAZI_WAITLIST_ENDPOINT to a URL that accepts
  // POST { email, city, source } as JSON. Without it, sign-ups are kept in this browser only.
  const KEY = "rumazi.waitlist.v1";
  const EMAIL_RE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i;
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } },
    set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ } },
  };

  const send = async (payload) => {
    const url = window.RUMAZI_WAITLIST_ENDPOINT;
    if (!url) { await new Promise((r) => setTimeout(r, 900)); return; }
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    if (!res.ok) throw new Error("waitlist " + res.status);
  };

  const roots = [...document.querySelectorAll("[data-waitlist-root]")];
  const navBtn = document.querySelector("[data-join-jump]");
  const navLabel = document.querySelector("[data-join-label]");

  const renderDone = (state, focusRoot) => {
    roots.forEach((root) => {
      const form = root.querySelector("[data-waitlist]");
      const done = root.querySelector("[data-done]");
      form.hidden = true;
      done.hidden = false;
      const body = done.querySelector("[data-done-body]");
      done.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.city === state.city)));
      body.textContent = state.city
        ? `Noted. We’ll tell you the moment ${state.city} opens.`
        : "Which city should we open for you first?";
    });
    if (navBtn) { navBtn.classList.add("is-joined"); }
    if (navLabel) navLabel.textContent = "You’re on the list";
    if (focusRoot) focusRoot.querySelector(".done__title")?.focus({ preventScroll: true });
  };

  roots.forEach((root) => {
    const form = root.querySelector("[data-waitlist]");
    const input = form.querySelector("input[type=email]");
    const btn = form.querySelector("button[type=submit]");
    const msg = form.querySelector(".waitlist__msg");

    const setError = (text) => {
      form.classList.toggle("is-invalid", !!text);
      input.setAttribute("aria-invalid", text ? "true" : "false");
      msg.classList.remove("is-quiet");
      msg.textContent = text || "";
    };

    input.addEventListener("input", () => { if (form.classList.contains("is-invalid")) setError(""); });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = input.value.trim();
      if (!email) { setError("Enter your email address to join."); input.focus(); return; }
      if (!EMAIL_RE.test(email)) { setError("That doesn’t look like a full email address. Try name@example.com."); input.focus(); return; }
      setError("");
      form.classList.add("is-loading");
      btn.disabled = true;
      btn.setAttribute("aria-label", "Joining the waitlist");
      try {
        await send({ email, city: null, source: root.closest("section")?.className.split(" ")[0] || "page" });
        const state = { email, city: null, at: new Date().toISOString() };
        store.set(state);
        renderDone(state, root);
      } catch {
        setError("We couldn’t add you just now. Check your connection and try again.");
      } finally {
        form.classList.remove("is-loading");
        btn.disabled = false;
        btn.removeAttribute("aria-label");
      }
    });

    root.querySelectorAll(".chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const state = store.get() || {};
        state.city = state.city === chip.dataset.city ? null : chip.dataset.city;
        store.set(state);
        renderDone(state);
        if (state.city && window.RUMAZI_WAITLIST_ENDPOINT && state.email) {
          send({ email: state.email, city: state.city, source: "city" }).catch(() => {});
        }
      });
    });
  });

  const saved = store.get();
  if (saved && saved.email) renderDone(saved);

  /* Nav button: go to the nearest form */
  navBtn?.addEventListener("click", () => {
    const heroForm = hero?.querySelector("[data-waitlist-root]");
    const r = hero?.getBoundingClientRect();
    const heroVisible = r && r.bottom > window.innerHeight * 0.55;
    const root = heroVisible ? heroForm : document.getElementById("join");
    const field = root?.querySelector("input:not([hidden])");
    if (!heroVisible) root.scrollIntoView({ behavior: reduce.matches ? "auto" : "smooth", block: "start" });
    if (field && !field.closest("[hidden]")) setTimeout(() => field.focus({ preventScroll: true }), heroVisible ? 0 : 650);
    else root?.querySelector(".done__title")?.focus({ preventScroll: true });
  });

  /* ---------- Photo credits ---------- */
  const dlg = document.querySelector("[data-credits]");
  document.querySelector("[data-credits-open]")?.addEventListener("click", () => dlg?.showModal());
  document.querySelector("[data-credits-close]")?.addEventListener("click", () => dlg?.close());
  dlg?.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  /* Placeholder links */
  document.querySelectorAll("[data-todo]").forEach((a) => a.addEventListener("click", (e) => e.preventDefault()));
})();
