(() => {
  const root = document.documentElement;
  const heading = document.querySelector(".studio-intro h1");
  const wordmark = heading.querySelector(".studio-wordmark");
  const stills = document.querySelector("#stills");
  const stage = stills.querySelector(".stills-sticky");
  const windows = [...stills.querySelectorAll("[data-still-window]")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = value => Math.min(1, Math.max(0, value));
  let nextFrame = 0;

  function updateOpening() {
    nextFrame = 0;
    const travel = Math.min(330, innerHeight * 0.43);
    const fraction = clamp(scrollY / travel);
    const progress = reduced.matches ? Number(fraction > 0.4) : 1 - (1 - fraction) ** 2;
    const origin = heading.getBoundingClientRect();
    const dockScale = 27 / parseFloat(getComputedStyle(heading).fontSize);
    const heroX = (root.clientWidth - wordmark.offsetWidth) / 2;
    const dockX = (root.clientWidth - wordmark.offsetWidth * dockScale) / 2;
    const dockY = innerWidth <= 608 ? 20 : 24;
    root.style.setProperty("--studio-intro-progress", progress.toFixed(3));
    wordmark.classList.toggle("is-small", progress >= 0.96);
    wordmark.style.setProperty("--studio-wordmark-x", `${heroX + (dockX - heroX) * progress}px`);
    wordmark.style.setProperty("--studio-wordmark-y", `${origin.top + (dockY - origin.top) * progress}px`);
    wordmark.style.setProperty("--studio-wordmark-scale", 1 + (dockScale - 1) * progress);

    const stageTop = stage.getBoundingClientRect().top;
    const entry = reduced.matches ? 1 : clamp((innerHeight - stageTop) / (innerHeight * 0.62));
    stills.style.setProperty("--studio-laptop-entry", entry.toFixed(3));
    const span = Math.max(1, stills.offsetHeight - stage.offsetHeight);
    const reveal = clamp(-stills.getBoundingClientRect().top / span);
    for (const [index, panel] of windows.entries()) {
      panel.classList.toggle("is-shown", reduced.matches || reveal >= 0.07 + index * 0.43);
    }
  }

  function queueOpening() {
    if (!nextFrame) nextFrame = requestAnimationFrame(updateOpening);
  }

  root.classList.add("studio-enhanced");
  stills.classList.toggle("is-sequenced", !reduced.matches);
  addEventListener("scroll", queueOpening, { passive: true });
  addEventListener("resize", queueOpening);
  addEventListener("pageshow", queueOpening);
  document.fonts?.ready.then(queueOpening);
  reduced.addEventListener("change", () => {
    stills.classList.toggle("is-sequenced", !reduced.matches);
    queueOpening();
  });
  updateOpening();

  const dialog = document.getElementById("room-project");
  const details = dialog.querySelector(".studio-project-content");
  const title = dialog.querySelector("#studio-project-title");
  const close = dialog.querySelector(".studio-project-close");
  let opener;

  function openProject(trigger) {
    const template = document.getElementById(`project-${trigger.dataset.openProject}`);
    if (!template || dialog.open || typeof dialog.showModal !== "function") return;
    opener = trigger;
    const source = trigger.getBoundingClientRect();
    const content = template.content.cloneNode(true);
    const projectTitle = content.querySelector("h2");
    title.textContent = projectTitle.textContent;
    projectTitle.remove();
    content.querySelector(".project-kind")?.remove();
    details.replaceChildren(content);
    dialog.showModal();
    dialog.scrollTop = 0;

    if (!reduced.matches && typeof dialog.animate === "function") {
      const screen = dialog.getBoundingClientRect();
      const dx = source.left + source.width / 2 - (screen.left + screen.width / 2);
      const dy = source.top + source.height / 2 - (screen.top + screen.height / 2);
      const scale = Math.max(.25, Math.min(.76, source.width / screen.width));
      dialog.animate([
        { opacity: .52, transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
        { opacity: 1, transform: "translate(0, 0) scale(1)" }
      ], { duration: 340, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
    document.dispatchEvent(new Event("room-project-open"));
  }

  document.addEventListener("click", event => {
    const trigger = event.target.closest("[data-open-project]");
    if (trigger) openProject(trigger);
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  details.addEventListener("click", event => {
    const choice = event.target.closest("button[data-player-src]");
    if (!choice || choice.getAttribute("aria-pressed") === "true") return;
    const player = details.querySelector(`#${CSS.escape(choice.getAttribute("aria-controls"))}`);
    if (!player) return;
    player.src = choice.dataset.playerSrc;
    for (const button of choice.parentElement.querySelectorAll("button[data-player-src]")) {
      button.setAttribute("aria-pressed", String(button === choice));
    }
  });
  dialog.addEventListener("close", () => {
    details.replaceChildren();
    opener?.focus({ preventScroll: true });
    document.dispatchEvent(new Event("room-project-close"));
  });
})();

(() => {
  const gallery = document.querySelector(".desktop-section");
  if (!gallery) return;

  const viewport = gallery.querySelector(".desktop-viewport");
  const rail = gallery.querySelector(".desktop-track");
  const cards = [...gallery.querySelectorAll(".desktop-card")];
  const repeat = gallery.querySelector("[data-desktop-repeat]");
  const controls = gallery.querySelector(".desktop-controls");
  const choices = [...controls.querySelectorAll("[data-desktop-select]")];
  const title = controls.querySelector("[data-desktop-title]");
  const activate = controls.querySelector("[data-desktop-activate]");
  const details = controls.querySelector("[data-open-project]");
  const link = controls.querySelector("[data-desktop-link]");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const sources = cards.map(card => {
    const template = document.getElementById(`project-${card.dataset.desktopCard}`);
    return {
      iframe: template?.content.querySelector("iframe.viewer-embed"),
      page: template?.content.querySelector("a.viewer-action[href]")
    };
  });

  let enhanced = false;
  let onscreen = false;
  let current = -1;
  let interacting = false;
  let positions = [];
  let frameDistance = 1;
  let paintRequested = false;
  let mountTimer = 0;
  let touchStart = null;

  function scrollProgress() {
    const distance = -gallery.getBoundingClientRect().top / frameDistance;
    return Math.min(cards.length - 1, Math.max(0, distance));
  }

  function stopInteraction() {
    if (current >= 0) {
      const card = cards[current];
      card.classList.remove("is-interacting");
      card.setAttribute("aria-hidden", "true");
      const host = card.querySelector(".desktop-frame-host");
      host.inert = true;
      const frame = host.querySelector("iframe");
      if (frame) frame.tabIndex = -1;
    }
    interacting = false;
    activate.setAttribute("aria-pressed", "false");
    activate.textContent = "Interact";
  }

  function mount(index) {
    if (index !== current || !onscreen || !sources[index]?.iframe) return;

    const host = cards[index].querySelector(".desktop-frame-host");
    if (host.firstElementChild) return;
    const frame = sources[index].iframe.cloneNode(true);
    frame.removeAttribute("class");
    frame.removeAttribute("id");
    frame.loading = "eager";
    frame.tabIndex = interacting ? 0 : -1;
    host.append(frame);
  }

  function queueMount() {
    clearTimeout(mountTimer);
    if (!onscreen || current < 0) return;
    const index = current;
    mountTimer = setTimeout(() => mount(index), 165);
  }

  function select(index) {
    if (current === index) return;
    const lastCard = cards[current];
    stopInteraction();
    if (lastCard) lastCard.querySelector(".desktop-frame-host").replaceChildren();
    current = index;
    const projectIndex = index % choices.length;
    const projectName = choices[projectIndex].getAttribute("aria-label");
    const source = sources[index];
    title.textContent = projectName;
    details.dataset.openProject = cards[index].dataset.desktopCard;
    details.setAttribute("aria-label", `Details for ${projectName}`);
    activate.disabled = !source.iframe;
    link.hidden = !source.page && !source.iframe;
    if (!link.hidden) {
      link.href = source.page?.href ?? source.iframe.src;
      link.setAttribute("aria-label", `Open ${projectName} in a new tab`);
    }
    choices.forEach((button, i) => button.setAttribute("aria-pressed", String(i === projectIndex)));
    queueMount();
  }

  function paint() {
    paintRequested = false;
    if (!positions.length) return;

    if (!enhanced) {
      const active = positions.slice(0, choices.length).reduce((best, point, index) => (
        Math.abs(point - viewport.scrollLeft) < Math.abs(positions[best] - viewport.scrollLeft) ? index : best
      ), 0);
      select(active);
      return;
    }

    const progress = scrollProgress();
    const start = Math.floor(progress);
    const end = Math.min(positions.length - 1, start + 1);
    const offset = progress - start;
    const eased = offset * offset * (3 - 2 * offset);
    const position = positions[start] + (positions[end] - positions[start]) * eased;
    rail.style.setProperty("--desktop-offset", `${-position}px`);
    // The front screen stays flat when it reaches center; neighboring screens sit farther back.
    for (const [index, card] of cards.entries()) {
      const distance = Math.min(1, Math.max(-1, index - progress));
      card.style.setProperty("--desktop-depth", String(Math.abs(distance)));
      card.style.setProperty("--desktop-yaw", `${-distance * 12}deg`);
    }
    select(Math.round(progress));
  }

  function queuePaint() {
    if (paintRequested) return;
    paintRequested = true;
    requestAnimationFrame(paint);
  }

  function measure() {
    frameDistance = Math.max(230, Math.min(600, window.innerHeight * .62));
    gallery.style.setProperty("--desktop-travel", `${frameDistance * (cards.length - 1)}px`);
    const railLeft = rail.getBoundingClientRect().left;
    positions = cards.map(card => {
      const box = card.getBoundingClientRect();
      return box.left - railLeft + box.width / 2 - viewport.clientWidth / 2;
    });
    queuePaint();
  }

  function setMotionMode() {
    enhanced = !reduceMotion.matches && CSS.supports("position", "sticky");
    gallery.classList.toggle("is-scroll-gallery", enhanced);
    repeat.classList.toggle("is-visible-repeat", enhanced);
    rail.style.removeProperty("--desktop-offset");
    viewport.scrollLeft = 0;
    measure();
  }

  function goTo(index) {
    if (!enhanced) {
      viewport.scrollTo({ left: positions[index % choices.length], behavior: "instant" });
      return;
    }

    const start = window.scrollY + gallery.getBoundingClientRect().top;
    window.scrollTo({ top: start + index * frameDistance, behavior: "smooth" });
  }

  function step(direction) {
    const next = current + direction;
    const count = enhanced ? cards.length : choices.length;
    goTo((next + count) % count);
  }

  function watchView(isOnscreen) {
    onscreen = isOnscreen;
    if (onscreen) {
      queueMount();
    } else if (current >= 0) {
      clearTimeout(mountTimer);
      stopInteraction();
      cards[current].querySelector(".desktop-frame-host").replaceChildren();
    }
  }

  activate.addEventListener("click", () => {
    if (interacting) {
      stopInteraction();
      return;
    }
    if (current < 0 || activate.disabled) return;
    const card = cards[current];
    const host = card.querySelector(".desktop-frame-host");
    interacting = true;
    host.inert = false;
    card.classList.add("is-interacting");
    card.setAttribute("aria-hidden", "false");
    mount(current);
    const frame = host.querySelector("iframe");
    if (frame) frame.tabIndex = 0;
    activate.setAttribute("aria-pressed", "true");
    activate.textContent = "Done";
  });

  choices.forEach((button, index) => {
    button.addEventListener("click", () => goTo(index === 0 && enhanced && current >= cards.length - 2 ? cards.length - 1 : index));
    button.addEventListener("keydown", event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const next = (index + (event.key === "ArrowRight" ? 1 : -1) + choices.length) % choices.length;
      choices[next].focus();
      choices[next].click();
    });
  });

  viewport.addEventListener("keydown", event => {
    if (event.target !== viewport || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    step(event.key === "ArrowRight" ? 1 : -1);
  });

  viewport.addEventListener("wheel", event => {
    if (!enhanced || interacting || event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    const distance = -gallery.getBoundingClientRect().top;
    const total = frameDistance * (cards.length - 1);
    if (event.deltaX < 0 ? distance <= 0 : distance >= total) return;
    if (distance < 0 || distance > total) return;
    const scale = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? frameDistance : 1;
    event.preventDefault();
    window.scrollBy({ top: event.deltaX * scale, behavior: "instant" });
  }, { passive: false });

  viewport.addEventListener("touchstart", event => {
    const touch = event.changedTouches[0];
    touchStart = enhanced && !interacting && event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
  }, { passive: true });

  viewport.addEventListener("touchend", event => {
    if (!touchStart) return;
    const touch = event.changedTouches[0];
    const x = touch.clientX - touchStart.x;
    const y = touch.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(x) > 38 && Math.abs(x) > Math.abs(y) * 1.6) step(x < 0 ? 1 : -1);
  }, { passive: true });

  viewport.addEventListener("touchcancel", () => { touchStart = null; }, { passive: true });
  viewport.addEventListener("scroll", queuePaint, { passive: true });
  window.addEventListener("scroll", queuePaint, { passive: true });
  window.addEventListener("resize", measure);
  reduceMotion.addEventListener("change", setMotionMode);
  controls.hidden = false;
  setMotionMode();

  if ("IntersectionObserver" in window) {
    const visibility = new IntersectionObserver(([entry]) => watchView(entry.isIntersecting && entry.intersectionRatio >= .15), { threshold: [.15] });
    visibility.observe(viewport);
  } else {
    watchView(true);
  }
})();

(() => {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const connection = navigator.connection;
  const televisions = new Map();
  const youtubeId = "quPdZDWmPRs";
  let apiPromise;

  function showStatus(television, message, playing = false) {
    television.box.classList.toggle("is-playing", playing);
    if (television.status && television.status.textContent !== message) {
      television.status.textContent = message;
    }
  }

  function fitsYouTube(television) {
    const screen = television.screen.getBoundingClientRect();
    return screen.width >= 200 && screen.height >= 200;
  }

  function canPlay(television) {
    return !television.failed && television.visible && !document.hidden &&
      !motion.matches && !connection?.saveData && !document.querySelector("dialog[open]") &&
      (!television.youtube || fitsYouTube(television));
  }

  function detachPlayer(television) {
    window.clearTimeout(television.readyTimeout);
    television.player?.destroy();
    television.player = null;
    television.ready = false;
    television.element?.pause?.();
    television.element?.remove();
    television.element = null;
    television.box.classList.remove("has-player");
  }

  function showPoster(television, message) {
    television.failed = true;
    detachPlayer(television);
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

      television.readyTimeout = window.setTimeout(() => {
        showPoster(television, "Open project to watch");
      }, 12000);
      television.player = new api.Player(iframe, {
        events: {
          onReady(event) {
            window.clearTimeout(television.readyTimeout);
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
            window.clearTimeout(television.readyTimeout);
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
      if (!television.failed) showStatus(television, "Preview paused");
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
      if (!fitsYouTube(television)) {
        detachPlayer(television);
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

    if (!shouldPlay) {
      television.element?.pause();
      return;
    }

    if (!television.element) prepareVideo(television);
    if (television.element.paused && !television.playPending) {
      television.playPending = true;
      television.element.play().catch(error => {
        if (error.name !== "AbortError" && canPlay(television)) {
          showPoster(television, "Open project to watch");
        }
      }).finally(() => { television.playPending = false; });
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
