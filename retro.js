(() => {
  const root = document.documentElement;
  const menu = document.querySelector(".room-nav");
  const intro = document.querySelector(".room-intro");
  const desktop = document.querySelector("#stills");
  const stage = desktop.querySelector(".stills-sticky");
  const windows = [...desktop.querySelectorAll("[data-still-window]")];
  const sections = [...menu.querySelectorAll('nav a[href^="#"]')].map(link => ({
    link, section: document.querySelector(link.getAttribute("href"))
  }));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = value => Math.min(1, Math.max(0, value));
  let tick = 0;

  function updateRooms() {
    tick = 0;
    const introLength = Math.min(innerHeight * 0.42, 360);
    const raw = clamp(scrollY / introLength);
    const progress = reduced.matches ? Number(raw > 0.65) : 1 - (1 - raw) ** 2;
    root.style.setProperty("--room-intro-progress", progress.toFixed(3));
    root.style.setProperty("--room-nav-progress", clamp((progress - 0.65) / 0.27).toFixed(3));
    menu.inert = progress < 0.71;

    const span = Math.max(1, desktop.offsetHeight - stage.offsetHeight);
    const desktopProgress = clamp(-desktop.getBoundingClientRect().top / span);
    for (const [index, card] of windows.entries()) {
      card.classList.toggle("is-shown", reduced.matches || desktopProgress >= 0.08 + index * 0.49);
    }

    let current;
    for (const { section } of sections) {
      if (section && section.getBoundingClientRect().top <= innerHeight * 0.35) current = section.id;
    }
    for (const { link, section } of sections) {
      if (section?.id === current) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }

  function queueRooms() {
    if (!tick) tick = requestAnimationFrame(updateRooms);
  }

  root.classList.add("room-enhanced");
  desktop.classList.toggle("is-sequenced", !reduced.matches);
  addEventListener("scroll", queueRooms, { passive: true });
  addEventListener("resize", queueRooms);
  addEventListener("pageshow", queueRooms);
  reduced.addEventListener("change", () => {
    desktop.classList.toggle("is-sequenced", !reduced.matches);
    queueRooms();
  });
  updateRooms();

  const dialog = document.querySelector("#room-project");
  const details = dialog.querySelector(".room-project-content");
  const close = dialog.querySelector(".room-project-close");
  let opener;

  document.addEventListener("click", event => {
    const trigger = event.target.closest("[data-open-project]");
    if (!trigger || typeof dialog.showModal !== "function") return;
    const template = document.getElementById(`project-${trigger.dataset.openProject}`);
    if (!template) return;
    event.preventDefault();
    opener = trigger;
    details.replaceChildren(template.content.cloneNode(true));
    dialog.setAttribute("aria-labelledby", details.querySelector("h2").id);
    dialog.showModal();
    dialog.scrollTop = 0;
    document.dispatchEvent(new Event("room-project-open"));
  });

  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  details.addEventListener("click", event => {
    const selected = event.target.closest("button[data-player-src]");
    if (!selected || selected.getAttribute("aria-pressed") === "true") return;
    const player = details.querySelector(`#${CSS.escape(selected.getAttribute("aria-controls"))}`);
    if (!player) return;
    player.src = selected.dataset.playerSrc;
    for (const option of selected.parentElement.querySelectorAll("button[data-player-src]")) {
      option.setAttribute("aria-pressed", String(option === selected));
    }
  });
  dialog.addEventListener("close", () => {
    details.replaceChildren();
    opener?.focus({ preventScroll: true });
    document.dispatchEvent(new Event("room-project-close"));
  });
})();

(() => {
  const carousel = document.querySelector(".retro-lab");
  if (!carousel) return;

  const track = carousel.querySelector(".lab-track");
  const items = [...track.querySelectorAll(".lab-item")];
  const controls = carousel.querySelector(".lab-controls");
  const previous = controls.querySelector('[data-lab-direction="-1"]');
  const next = controls.querySelector('[data-lab-direction="1"]');
  const position = controls.querySelector(".lab-position");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let pendingMeasure = false;

  function getStops() {
    const first = items[0].getBoundingClientRect().left;
    const end = Math.max(0, track.scrollWidth - track.clientWidth);
    return items.map(item => Math.min(end, item.getBoundingClientRect().left - first));
  }

  function syncControls() {
    pendingMeasure = false;
    const stops = getStops();
    const scroll = track.scrollLeft;
    const current = stops.reduce((closest, point, index) => (
      Math.abs(scroll - point) < Math.abs(scroll - stops[closest]) ? index : closest
    ), 0);
    const end = stops[stops.length - 1];
    previous.disabled = scroll <= 2;
    next.disabled = scroll >= end - 2;
    const firstVisible = items.findIndex(item => (
      item.getBoundingClientRect().right > track.getBoundingClientRect().left + 2
    ));
    const lastVisible = items.findLastIndex(item => (
      item.getBoundingClientRect().left < track.getBoundingClientRect().right - 2
    ));
    const start = firstVisible < 0 ? current : firstVisible;
    const last = lastVisible < 0 ? start : lastVisible;
    position.textContent = start === last ? `${start + 1} / ${items.length}` : `${start + 1}–${last + 1} / ${items.length}`;
  }

  function requestMeasure() {
    if (pendingMeasure) return;
    pendingMeasure = true;
    requestAnimationFrame(syncControls);
  }

  function step(direction) {
    const stops = getStops();
    const current = track.scrollLeft;
    const target = direction > 0
      ? stops.find(stop => stop > current + 2)
      : stops.findLast(stop => stop < current - 2);
    if (target !== undefined) {
      track.scrollTo({ left: target, behavior: motion.matches ? "auto" : "smooth" });
    }
  }

  previous.addEventListener("click", () => step(-1));
  next.addEventListener("click", () => step(1));
  track.addEventListener("scroll", requestMeasure, { passive: true });
  track.addEventListener("keydown", event => {
    if (event.target !== track || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    step(event.key === "ArrowRight" ? 1 : -1);
  });
  window.addEventListener("resize", requestMeasure);
  controls.hidden = false;
  syncControls();
})();

(() => {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const connection = navigator.connection;
  const televisions = new Map();
  const youtubeId = "quPdZDWmPRs";
  let apiPromise;

  function showStatus(television, message, playing = false) {
    television.box.classList.toggle("is-playing", playing);
    if (television.status) television.status.textContent = message;
  }

  function canPlay(television) {
    return !television.failed && television.visible && !document.hidden &&
      !motion.matches && !connection?.saveData && !document.querySelector("dialog[open]");
  }

  function showPoster(television, message) {
    television.failed = true;
    television.player?.destroy();
    television.player = null;
    television.element?.remove();
    television.box.classList.remove("has-player");
    showStatus(television, message);
  }

  function readYouTubeApi() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (apiPromise) return apiPromise;

    apiPromise = new Promise((resolve, reject) => {
      const existing = window.onYouTubeIframeAPIReady;
      const timeout = window.setTimeout(() => reject(new Error("Preview timed out")), 12000);
      window.onYouTubeIframeAPIReady = () => {
        window.clearTimeout(timeout);
        resolve(window.YT);
        existing?.();
      };

      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.addEventListener("error", () => {
        window.clearTimeout(timeout);
        reject(new Error("Preview unavailable"));
      }, { once: true });
      document.head.append(script);
    });
    return apiPromise;
  }

  async function prepareYouTube(television) {
    television.loading = true;
    showStatus(television, "Tuning in");

    try {
      const api = await readYouTubeApi();
      if (!canPlay(television)) return;

      const url = new URL(`https://www.youtube-nocookie.com/embed/${youtubeId}`);
      url.search = new URLSearchParams({
        enablejsapi: "1",
        origin: window.location.origin,
        playsinline: "1",
        start: "41",
        rel: "0"
      });

      const iframe = document.createElement("iframe");
      iframe.className = "tv-preview-player";
      iframe.title = "Four Waves of Feminism video preview";
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      iframe.allowFullscreen = true;
      iframe.src = url.href;
      television.element = iframe;
      television.screen.append(iframe);
      television.box.classList.add("has-player");

      const readyTimeout = window.setTimeout(() => {
        showPoster(television, "Open project to watch");
      }, 12000);
      television.player = new api.Player(iframe, {
        events: {
          onReady(event) {
            window.clearTimeout(readyTimeout);
            if (television.failed) return;
            television.ready = true;
            if (canPlay(television)) {
              event.target.mute();
              event.target.playVideo();
            }
          },
          onStateChange(event) {
            if (event.data === api.PlayerState.PLAYING) {
              if (canPlay(television)) {
                showStatus(television, "Playing preview", true);
              } else {
                event.target.pauseVideo();
              }
            }
            if (event.data === api.PlayerState.PAUSED || event.data === api.PlayerState.ENDED) {
              showStatus(television, "Preview paused");
            }
          },
          onAutoplayBlocked() {
            showStatus(television, "Press play");
          },
          onError() {
            window.clearTimeout(readyTimeout);
            showPoster(television, "Open project to watch");
          }
        }
      });
    } catch {
      showPoster(television, "Open project to watch");
    } finally {
      television.loading = false;
    }
  }

  function prepareVideo(television) {
    const video = document.createElement("video");
    video.className = "tv-preview-player";
    video.defaultMuted = true;
    video.muted = true;
    video.playsInline = true;
    video.loop = true;
    video.preload = "none";
    video.setAttribute("aria-hidden", "true");
    video.addEventListener("playing", () => {
      if (!canPlay(television)) {
        video.pause();
        return;
      }
      television.box.classList.add("has-player");
      showStatus(television, "Muted preview", true);
    });
    video.addEventListener("pause", () => {
      showStatus(television, "Preview paused");
    });
    video.addEventListener("error", () => showPoster(television, "Open project to watch"), { once: true });
    video.src = television.source;
    television.element = video;
    television.screen.append(video);
  }

  function syncTelevision(television) {
    const shouldPlay = canPlay(television);
    if (!television.source && !television.youtube) return;

    if (television.youtube) {
      // The embedded-player viewport must be at least 200 × 200 CSS pixels.
      const bounds = television.screen.getBoundingClientRect();
      if (bounds.width < 200 || bounds.height < 200) {
        television.player?.pauseVideo();
        television.player?.destroy();
        television.element?.remove();
        television.player = null;
        television.element = null;
        television.ready = false;
        television.box.classList.remove("has-player");
        showStatus(television, "Open project to watch");
      } else if (television.ready) {
        if (shouldPlay) {
          television.player.mute();
          television.player.playVideo();
        } else {
          television.player.pauseVideo();
        }
      } else if (shouldPlay && !television.loading && !television.element) {
        prepareYouTube(television);
      }
      return;
    }

    if (shouldPlay) {
      if (!television.element) prepareVideo(television);
      television.element.play().catch(error => {
        if (error.name !== "AbortError" && canPlay(television)) {
          showPoster(television, "Open project to watch");
        }
      });
    } else {
      television.element?.pause();
    }
  }

  function syncAll() {
    for (const television of televisions.values()) syncTelevision(television);
  }

  for (const box of document.querySelectorAll("[data-tv-project]")) {
    const screen = box.querySelector(".tv-screen");
    if (!screen) continue;
    const television = {
      box,
      screen,
      status: box.querySelector("[data-tv-status]"),
      source: box.dataset.tvSource,
      youtube: box.dataset.tvProject === "four-waves",
      visible: false
    };
    televisions.set(screen, television);
    showStatus(television, "Open project to watch");
  }

  if (!televisions.size || !("IntersectionObserver" in window)) return;

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const television = televisions.get(entry.target);
      television.visible = entry.isIntersecting && entry.intersectionRatio > 0.5;
      syncTelevision(television);
    }
  }, { threshold: [0, 0.51, 1] });

  for (const screen of televisions.keys()) observer.observe(screen);

  document.addEventListener("visibilitychange", syncAll);
  window.addEventListener("resize", syncAll);
  motion.addEventListener("change", syncAll);
  connection?.addEventListener?.("change", syncAll);
  const onDialog = new MutationObserver(syncAll);
  for (const dialog of document.querySelectorAll("dialog")) {
    onDialog.observe(dialog, { attributes: true, attributeFilter: ["open"] });
  }
})();

(() => {
  const section = document.getElementById("feedback");
  if (!section) return;

  const form = section.querySelector(".guestbook-form");
  const nameInput = section.querySelector("#guestbook-name");
  const messageInput = section.querySelector("#guestbook-message");
  const sendButton = section.querySelector(".guestbook-send");
  const list = section.querySelector(".guestbook-messages");
  const stream = section.querySelector(".guestbook-stream");
  const status = section.querySelector(".guestbook-status");
  const earlier = section.querySelector(".guestbook-older");
  const empty = section.querySelector("[data-feedback-empty]");
  const storageKey = "rom-retro-guestbook-v1";
  const endpoint = section.dataset.feedbackEndpoint;
  let records = [];
  let cursor = null;

  function makeRecord({ id, name, message, created_at }) {
    const item = document.createElement("li");
    item.dataset.messageId = id;
    const meta = document.createElement("div");
    meta.className = "guestbook-meta";
    const author = document.createElement("strong");
    author.textContent = name;
    const time = document.createElement("time");
    const date = new Date(created_at);
    time.dateTime = date.toISOString();
    time.textContent = new Intl.DateTimeFormat(undefined, {
      month: "short", day: "numeric", hour: "numeric", minute: "2-digit"
    }).format(date);
    meta.append(author, time);
    const note = document.createElement("p");
    note.className = "guestbook-note";
    note.textContent = message;
    item.append(meta, note);
    return item;
  }

  function render() {
    list.replaceChildren(...records.map(makeRecord));
    empty.hidden = records.length > 0;
    earlier.hidden = cursor === null;
  }

  function bottom() {
    stream.scrollTop = stream.scrollHeight;
  }

  function readLocal() {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    return Array.isArray(saved) ? saved.filter(record =>
      typeof record?.name === "string" &&
      typeof record?.message === "string" &&
      Number.isFinite(record?.created_at)
    ) : [];
  }

  async function requestFeedback(url, options) {
    const response = await fetch(url, options);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.error || "The shared feed is unavailable right now.");
    }
    return payload;
  }

  async function loadFeedback(before = null) {
    if (!endpoint) {
      records = readLocal();
    } else {
      const url = new URL(endpoint, location.href);
      if (before !== null) url.searchParams.set("before", before);
      const data = await requestFeedback(url, { headers: { Accept: "application/json" } });
      records = before === null ? data.entries : [...data.entries, ...records];
      cursor = data.before;
    }
    render();
  }

  async function refresh() {
    try {
      await loadFeedback();
      bottom();
      status.textContent = "";
    } catch {
      status.textContent = endpoint ? "The shared feed could not load." : "Browser storage is unavailable.";
    }
  }

  if (endpoint) {
    section.querySelector(".guestbook-scope").textContent = "Site visitors can read posted messages.";
    empty.textContent = "Loading messages…";
  }
  refresh().finally(() => {
    empty.textContent = "No messages yet.";
    sendButton.disabled = false;
  });

  earlier.addEventListener("click", async () => {
    earlier.disabled = true;
    const height = stream.scrollHeight;
    try {
      await loadFeedback(cursor);
      stream.scrollTop += stream.scrollHeight - height;
    } catch {
      status.textContent = "Earlier messages could not load.";
    } finally {
      earlier.disabled = false;
    }
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const originalName = nameInput.value;
    const originalMessage = messageInput.value;
    const name = originalName.trim() || "Guest";
    const message = originalMessage.trim();
    if (!message) {
      status.textContent = "Enter a message before posting.";
      messageInput.focus();
      return;
    }

    sendButton.disabled = true;
    form.setAttribute("aria-busy", "true");
    status.textContent = "";
    try {
      if (endpoint) {
        const { entry } = await requestFeedback(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ name, message })
        });
        records.push(entry);
      } else {
        records = [...readLocal(), {
          id: Date.now() + "-" + Math.random().toString(36).slice(2),
          name,
          message,
          created_at: Date.now()
        }];
        localStorage.setItem(storageKey, JSON.stringify(records));
      }
      render();
      if (messageInput.value === originalMessage) messageInput.value = "";
      status.textContent = endpoint ? "Message posted to the feed." : "Message saved in this browser.";
      bottom();
    } catch (error) {
      status.textContent = endpoint ? error.message : "This browser could not save the message.";
    } finally {
      sendButton.disabled = false;
      form.removeAttribute("aria-busy");
    }
  });

  window.addEventListener("storage", event => {
    if (!endpoint && event.key === storageKey) refresh();
  });
})();
