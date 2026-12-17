(() => {
  const root = document.documentElement;
  root.classList.add("js");

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  /* Reveal sections and stagger sibling items */
  const reveals = $$(".reveal");
  reveals.forEach((el) => {
    const siblings = $$(".reveal", el.parentElement ?? document);
    const index = Math.max(0, siblings.indexOf(el));
    el.style.setProperty("--d", `${Math.min(index, 5) * 75}ms`);
  });
  if (reduceMotion || !("IntersectionObserver" in window)) {
    reveals.forEach((el) => el.classList.add("is-visible"));
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    reveals.forEach((el) => observer.observe(el));
  }

  /* Scroll progress */
  const progress = $("#scrollBar");
  let ticking = false;
  const updateProgress = () => {
    if (!progress) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    progress.style.transform = `scaleX(${ratio})`;
    ticking = false;
  };
  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateProgress);
      }
    },
    { passive: true },
  );
  updateProgress();

  /* Pointer parallax on the hero stage */
  const heroStage = $("#heroStage");
  if (heroStage && !reduceMotion && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    heroStage.addEventListener("pointermove", (event) => {
      const rect = heroStage.getBoundingClientRect();
      const mx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      const my = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      heroStage.style.setProperty("--mx", mx.toFixed(3));
      heroStage.style.setProperty("--my", my.toFixed(3));
    });
    heroStage.addEventListener("pointerleave", () => {
      heroStage.style.setProperty("--mx", "0");
      heroStage.style.setProperty("--my", "0");
    });
  }

  /* Workspace material tabs */
  const tabButtons = $$('.tabs [role="tab"]');
  const panels = $$(".tab-panel");
  const selectTab = (button) => {
    const target = button.dataset.tab;
    tabButtons.forEach((tab) => {
      const selected = tab === button;
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      tab.tabIndex = selected ? 0 : -1;
    });
    panels.forEach((panel) => {
      panel.classList.toggle("is-active", panel.dataset.panel === target);
    });
  };
  tabButtons.forEach((button, index) => {
    button.addEventListener("click", () => selectTab(button));
    button.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      const next = tabButtons[(index + (event.key === "ArrowRight" ? 1 : -1) + tabButtons.length) % tabButtons.length];
      next.focus();
      selectTab(next);
    });
  });

  /* Agent demo streams */
  const scripts = {
    default: {
      tools: ["Read your note", "Found 2 source passages", "Preparing a question"],
      reply: "Before I explain — if you double the input, what happens to the input value needed to reach the same point on the curve?",
    },
    quiz: {
      tools: ["Read your note", "Checked your last 3 answers", "Built 3 questions"],
      reply: "Try this one: if f(2x) compresses the graph, what transformation does f(½x) apply? Answer in your own words — I'll wait.",
    },
    mark: {
      tools: ["Loaded the rubric", "Read your answer", "Checked 2 criteria"],
      reply: "You identified the compression correctly. Your explanation skipped the reason: each input now arrives twice as fast. Add one sentence on that and the mark moves up.",
    },
    cards: {
      tools: ["Read your note", "Extracted 4 key ideas", "Drafted 6 cards"],
      reply: "I've prepared 6 cards from your note, including one on the direction of the stretch. Check them before they're added to the topic.",
    },
    explain: {
      tools: ["Read your note", "Found 2 sources", "Prepared explanation"],
      reply: "Think of the graph as a machine: f(2x) reaches every point twice as fast, so the same picture is squeezed into half the horizontal space.",
    },
    custom: {
      tools: ["Read your note", "Searched this topic", "Preparing a question"],
      reply: "Let's take that slowly. Tell me what you already know about the transformation and I'll ask the next question.",
    },
  };

  const agentTools = $("#agentTools");
  const agentReply = $("#agentReply");
  const userMsg = $(".msg-user p");
  const agentThread = $("#agentThread");
  let typeTimer = null;
  let stepTimers = [];

  const typeInto = (element, text, token) => {
    if (!element) return;
    if (reduceMotion) {
      element.textContent = text;
      return;
    }
    element.textContent = "";
    let index = 0;
    const typeNext = () => {
      if (token !== renderToken) return;
      element.textContent = text.slice(0, index);
      index += 1;
      if (index <= text.length) {
        typeTimer = window.setTimeout(typeNext, index < 12 ? 16 : 20);
      }
    };
    typeNext();
  };

  let renderToken = 0;
  const renderAgent = (key, customText) => {
    const script = scripts[key] ?? scripts.default;
    renderToken += 1;
    const token = renderToken;
    window.clearTimeout(typeTimer);
    stepTimers.forEach((timer) => window.clearTimeout(timer));
    stepTimers = [];

    if (userMsg) {
      userMsg.textContent =
        key === "custom" && customText
          ? customText
          : key === "quiz"
            ? "Quiz me on this topic."
            : key === "mark"
              ? "Mark my answer to question 2."
              : key === "cards"
                ? "Make cards from this note."
                : key === "explain"
                  ? "Explain the stretch in f(2x)."
                  : "I still don't get why f(2x) compresses the graph.";
    }

    if (agentTools) {
      agentTools.innerHTML = script.tools
        .map((label, index) => `<div class="tool-row${index === 0 ? " is-done" : ""}" data-step="${index}">${label}</div>`)
        .join("");
    }

    if (reduceMotion) {
      $$(".tool-row", agentTools).forEach((row) => row.classList.add("is-done"));
      if (agentReply) agentReply.textContent = script.reply;
      return;
    }

    const rows = $$(".tool-row", agentTools);
    rows.forEach((row, index) => {
      const timer = window.setTimeout(() => row.classList.add("is-done"), 180 + index * 260);
      stepTimers.push(timer);
    });
    const replyDelay = 300 + rows.length * 260;
    const replyTimer = window.setTimeout(() => {
      if (token !== renderToken) return;
      typeInto(agentReply, script.reply, token);
    }, replyDelay);
    stepTimers.push(replyTimer);
  };

  $$("[data-prompt]").forEach((button) => {
    button.addEventListener("click", () => {
      $$("[data-prompt]").forEach((chip) => chip.classList.remove("is-selected"));
      button.classList.add("is-selected");
      renderAgent(button.dataset.prompt);
      agentThread?.scrollTo({ top: agentThread.scrollHeight, behavior: reduceMotion ? "auto" : "smooth" });
    });
  });

  const agentForm = $("#agentForm");
  const agentInput = $("#agentInput");
  if (agentForm && agentInput) {
    agentForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const text = agentInput.value.trim();
      if (!text) return;
      renderAgent("custom", text);
      agentInput.value = "";
      agentThread?.scrollTo({ top: agentThread.scrollHeight, behavior: reduceMotion ? "auto" : "smooth" });
    });
  }

  if (!reduceMotion) {
    window.setTimeout(() => renderAgent("default"), 900);
  }

  /* Focus timer */
  const focusButton = $("#focusButton");
  const focusTime = $("#focusTime");
  const focusRing = $("#focusRing");
  const totalSeconds = 25 * 60;
  let remainingSeconds = totalSeconds;
  let focusInterval = null;
  const renderFocus = () => {
    if (!focusTime) return;
    const minutes = String(Math.floor(remainingSeconds / 60)).padStart(2, "0");
    const seconds = String(remainingSeconds % 60).padStart(2, "0");
    focusTime.textContent = `${minutes}:${seconds}`;
    if (focusRing) {
      const circumference = 88;
      const progress = 1 - remainingSeconds / totalSeconds;
      focusRing.style.strokeDashoffset = String(circumference * (1 - progress));
    }
  };
  if (focusButton) {
    focusButton.addEventListener("click", () => {
      if (focusInterval) {
        window.clearInterval(focusInterval);
        focusInterval = null;
        focusButton.textContent = "Resume focus";
        return;
      }
      if (remainingSeconds <= 0) remainingSeconds = totalSeconds;
      focusButton.textContent = "Pause focus";
      focusInterval = window.setInterval(() => {
        remainingSeconds -= 1;
        renderFocus();
        if (remainingSeconds <= 0) {
          window.clearInterval(focusInterval);
          focusInterval = null;
          focusButton.textContent = "Start focus";
        }
      }, 1000);
    });
  }
  renderFocus();

  /* Flashcard flip + rating */
  const flashcard = $("#flashcard");
  if (flashcard) {
    flashcard.addEventListener("click", () => {
      const flipped = flashcard.getAttribute("aria-pressed") === "true";
      flashcard.setAttribute("aria-pressed", flipped ? "false" : "true");
    });
  }
  $$("[data-grade]").forEach((button) => {
    button.addEventListener("click", () => {
      $$("[data-grade]").forEach((b) => b.classList.remove("is-selected"));
      button.classList.add("is-selected");
    });
  });

  /* Subject scene tabs */
  const subjectTabs = $$(".subject-tab");
  const subjectPanels = $$(".subject-panel");
  subjectTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.subject;
      subjectTabs.forEach((item) => {
        const selected = item === tab;
        item.setAttribute("aria-selected", selected ? "true" : "false");
      });
      subjectPanels.forEach((panel) => {
        panel.classList.toggle("is-active", panel.dataset.subject === target);
      });
    });
  });

  /* Avoid hidden content when arriving via hash or reloading mid-page */
  if (location.hash) {
    window.setTimeout(() => {
      const target = document.querySelector(location.hash);
      if (target) target.scrollIntoView({ block: "start" });
    }, 60);
  }
})();
