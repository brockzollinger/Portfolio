(function () {
  const hero = document.getElementById("hero");
  const ridgeSvg = document.getElementById("ridgeSvg");
  const ridgePath = document.getElementById("ridgePath");

  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");

  const navSearch = document.getElementById("navSearch");
  const clearSearch = document.getElementById("clearSearch");

  const tracePanel = document.getElementById("tracePanel");
  const traceDots = document.getElementById("traceDots");
  const pointCount = document.getElementById("pointCount");
  const undoPoint = document.getElementById("undoPoint");
  const clearPoints = document.getElementById("clearPoints");
  const copyPath = document.getElementById("copyPath");

  const defaultPathPercent = [
    [0, 56],
    [8, 55],
    [13, 51],
    [20, 47],
    [26, 45],
    [32, 29],
    [34, 28],
    [39, 21],
    [42, 24],
    [43, 23],
    [46, 26],
    [52, 16],
    [55, 17],
    [57, 16],
    [61, 22],
    [63, 22],
    [71, 43],
    [78, 47],
    [80, 49],
  ];

  let traceMode = false;
  let pointsPct = [];

  function heroSize() {
    return {
      width: hero.clientWidth,
      height: hero.clientHeight
    };
  }

  function ridgeOffset() {
    const cssOffset = getComputedStyle(document.documentElement).getPropertyValue("--ridgeOffsetY").trim();
    const parsed = Number(cssOffset);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function setSvgViewBox() {
    const { width, height } = heroSize();
    ridgeSvg.setAttribute("viewBox", `0 0 ${Math.max(width, 1)} ${Math.max(height, 1)}`);
  }

  function pathFromPoints(rawPoints) {
    if (!rawPoints.length) return "";
    const [first, ...rest] = rawPoints;
    const start = `M ${first.x.toFixed(2)} ${first.y.toFixed(2)}`;
    const segments = rest.map((p) => `L ${p.x.toFixed(2)} ${p.y.toFixed(2)}`);
    return [start, ...segments].join(" ");
  }

  function smoothPathFromPoints(rawPoints) {
    if (rawPoints.length < 3) return pathFromPoints(rawPoints);

    let d = `M ${rawPoints[0].x.toFixed(2)} ${rawPoints[0].y.toFixed(2)}`;
    for (let i = 1; i < rawPoints.length - 1; i += 1) {
      const curr = rawPoints[i];
      const next = rawPoints[i + 1];
      const midX = (curr.x + next.x) / 2;
      const midY = (curr.y + next.y) / 2;
      d += ` Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`;
    }

    const last = rawPoints[rawPoints.length - 1];
    d += ` T ${last.x.toFixed(2)} ${last.y.toFixed(2)}`;
    return d;
  }

  function animatePathDraw() {
    const length = ridgePath.getTotalLength();
    ridgePath.style.strokeDasharray = `${length}`;
    ridgePath.style.strokeDashoffset = `${length}`;

    const duration = 1800;
    const start = performance.now();

    function step(ts) {
      const progress = Math.min((ts - start) / duration, 1);
      ridgePath.style.strokeDashoffset = `${length * (1 - progress)}`;
      if (progress < 1) {
        requestAnimationFrame(step);
      }
    }

    requestAnimationFrame(step);
  }

  function pointsPctToPx(rawPointsPct) {
    const { width, height } = heroSize();
    return rawPointsPct.map((p) => ({
      x: (p.xPct / 100) * width,
      y: (p.yPct / 100) * height
    }));
  }

  function pxToPct(pointPx) {
    const { width, height } = heroSize();
    return {
      xPct: width ? (pointPx.x / width) * 100 : 0,
      yPct: height ? (pointPx.y / height) * 100 : 0
    };
  }

  function buildDefaultPath() {
    const { width, height } = heroSize();
    const offsetY = ridgeOffset();

    const pxPoints = defaultPathPercent.map(([xPct, yPct]) => ({
      x: (xPct / 100) * width,
      y: (yPct / 100) * height + offsetY
    }));

    ridgePath.setAttribute("d", pathFromPoints(pxPoints));
  }

  function redrawDots() {
    const pxPoints = pointsPctToPx(pointsPct);
    traceDots.innerHTML = "";
    pxPoints.forEach((p) => {
      const dot = document.createElement("span");
      dot.className = "trace-dot";
      dot.style.left = `${p.x}px`;
      dot.style.top = `${p.y}px`;
      traceDots.appendChild(dot);
    });
  }

  function updatePointCount() {
    pointCount.textContent = `Points: ${pointsPct.length}`;
  }

  function updatePathFromTrace() {
    if (pointsPct.length < 2) return;
    const pxPoints = pointsPctToPx(pointsPct);
    ridgePath.setAttribute("d", pathFromPoints(pxPoints));
    animatePathDraw();
  }

  function toggleTraceMode(force) {
    traceMode = typeof force === "boolean" ? force : !traceMode;
    tracePanel.hidden = !traceMode;
    hero.style.cursor = traceMode ? "crosshair" : "default";
  }

  function toHeroCoordinates(event) {
    const rect = hero.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top + ridgeOffset()
    };
  }

  function copyText(text) {
    if (!text) return;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).catch(() => {
        console.log("Clipboard write failed. Path output:\n", text);
      });
      return;
    }

    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.left = "0";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  }

  menuToggle.addEventListener("click", function () {
    const isOpen = navLinks.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });

  navLinks.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", function () {
      navLinks.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
    });
  });

  // Other dropdown — toggle on click, close on outside click
  var dropdownWrap = document.getElementById("otherDropdown");
  var dropdownToggle = dropdownWrap && dropdownWrap.querySelector(".nav-dropdown-toggle");

  if (dropdownToggle) {
    dropdownToggle.addEventListener("click", function (e) {
      e.stopPropagation();
      var isOpen = dropdownWrap.classList.toggle("open");
      dropdownToggle.setAttribute("aria-expanded", String(isOpen));
    });

    document.addEventListener("click", function () {
      dropdownWrap.classList.remove("open");
      dropdownToggle.setAttribute("aria-expanded", "false");
    });

    dropdownWrap.addEventListener("click", function (e) {
      e.stopPropagation();
    });
  }

  clearSearch.addEventListener("click", function () {
    navSearch.value = "";
    navSearch.focus();
  });

  navSearch.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      navSearch.value = "";
      navSearch.blur();
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.target && (event.target.tagName === "INPUT" || event.target.tagName === "TEXTAREA")) {
      return;
    }

    if (event.key.toLowerCase() === "t") {
      toggleTraceMode();
    }
  });

  hero.addEventListener("click", function (event) {
    if (!traceMode) return;

    const clickedNav = event.target.closest(".top-nav");
    const clickedPanel = event.target.closest(".trace-panel");
    if (clickedNav || clickedPanel) return;

    const pointPx = toHeroCoordinates(event);
    pointsPct.push(pxToPct(pointPx));
    updatePointCount();
    redrawDots();
    updatePathFromTrace();
  });

  undoPoint.addEventListener("click", function () {
    if (!pointsPct.length) return;
    pointsPct.pop();
    updatePointCount();
    redrawDots();
    if (pointsPct.length >= 2) {
      const pxPoints = pointsPctToPx(pointsPct);
      ridgePath.setAttribute("d", pathFromPoints(pxPoints));
      animatePathDraw();
    } else {
      buildDefaultPath();
      animatePathDraw();
    }
  });

  clearPoints.addEventListener("click", function () {
    pointsPct = [];
    updatePointCount();
    redrawDots();
    buildDefaultPath();
    animatePathDraw();
  });

  copyPath.addEventListener("click", function () {
    const pxPoints = pointsPctToPx(pointsPct);
    const linear = pxPoints.length >= 2 ? pathFromPoints(pxPoints) : ridgePath.getAttribute("d");
    const smooth = pxPoints.length >= 2 ? smoothPathFromPoints(pxPoints) : "";

    const payload = smooth
      ? `Linear path:\n${linear}\n\nSmoothed path:\n${smooth}`
      : `Path:\n${linear}`;

    copyText(payload);
    console.log(payload);
  });

  window.addEventListener("resize", function () {
    setSvgViewBox();
    if (pointsPct.length >= 2) {
      const pxPoints = pointsPctToPx(pointsPct);
      ridgePath.setAttribute("d", pathFromPoints(pxPoints));
      redrawDots();
    } else {
      buildDefaultPath();
    }
  });

  function init() {
    setSvgViewBox();
    buildDefaultPath();
    animatePathDraw();
    updatePointCount();
  }

  init();
})();

// Typewriter effect
(function () {
  var el = document.querySelector(".typewriter-text");
  if (!el) return;

  var phrases = ["Analyst.", "Leader.", "Builder.", "Innovator."];
  var phraseIndex = 0;
  var charIndex = 0;
  var deleting = false;

  var typeSpeed   = 85;
  var deleteSpeed = 45;
  var pauseEnd    = 1800;
  var pauseStart  = 300;

  function tick() {
    var current = phrases[phraseIndex];

    if (!deleting) {
      el.textContent = current.slice(0, charIndex + 1);
      charIndex++;
      if (charIndex === current.length) {
        deleting = true;
        setTimeout(tick, pauseEnd);
        return;
      }
    } else {
      el.textContent = current.slice(0, charIndex - 1);
      charIndex--;
      if (charIndex === 0) {
        deleting = false;
        phraseIndex = (phraseIndex + 1) % phrases.length;
        setTimeout(tick, pauseStart);
        return;
      }
    }

    setTimeout(tick, deleting ? deleteSpeed : typeSpeed);
  }

  tick();
})();

// Mobile tap-to-expand for timeline cards
(function () {
  if (!("ontouchstart" in window || navigator.maxTouchPoints > 0)) return;

  document.querySelectorAll(".tl-card").forEach(function (card) {
    card.addEventListener("click", function () {
      const isOpen = card.classList.toggle("tl-open");
      document.querySelectorAll(".tl-card.tl-open").forEach(function (other) {
        if (other !== card) other.classList.remove("tl-open");
      });
      if (!isOpen) card.classList.remove("tl-open");
    });
  });
})();

// Project image carousels
(function () {
  document.querySelectorAll(".proj-split-right").forEach(function (panel) {
    const imgs = panel.querySelectorAll(".proj-carousel-img");
    const dots = panel.querySelectorAll(".proj-carousel-dot");
    const prev = panel.querySelector(".proj-carousel-prev");
    const next = panel.querySelector(".proj-carousel-next");
    if (!imgs.length) return;

    var current = 0;

    function goTo(index) {
      imgs[current].classList.remove("active");
      dots[current] && dots[current].classList.remove("active");
      current = (index + imgs.length) % imgs.length;
      imgs[current].classList.add("active");
      dots[current] && dots[current].classList.add("active");
    }

    prev && prev.addEventListener("click", function () { goTo(current - 1); });
    next && next.addEventListener("click", function () { goTo(current + 1); });
    dots.forEach(function (dot, i) {
      dot.addEventListener("click", function () { goTo(i); });
    });
  });
})();

// Search functionality
(function () {
  var searchInput = document.getElementById("navSearch");
  var clearBtn    = document.getElementById("clearSearch");
  if (!searchInput) return;

  var index = [
    // Sections
    { label: "Work Experience",  sub: "Section",       anchor: "#work-section"     },
    { label: "Projects",         sub: "Section",       anchor: "#projects-section" },
    { label: "Skills",           sub: "Section",       anchor: "#skills-section"   },
    { label: "Contact",          sub: "Section",       anchor: "#contact-section"  },
    // Jobs
    { label: "Financial Analysis Intern",              sub: "NuSkin",                       anchor: "#work-section" },
    { label: "Junior Team Lead – Sales Representative",sub: "Go Squeeze",                   anchor: "#work-section" },
    { label: "Teacher",                                sub: "Missionary Training Center",   anchor: "#work-section" },
    { label: "Administrative Assistant",               sub: "Church of Jesus Christ",       anchor: "#work-section" },
    // Projects
    { label: "Basic Call Center Dashboard", sub: "Project", anchor: "#projects-section" },
    { label: "GravITee Brand Creation",     sub: "Project", anchor: "#projects-section" },
    { label: "Portfolio Website",           sub: "Project", anchor: "#projects-section" },
    // Technical skills
    { label: "Excel",                  sub: "Technical Skill", anchor: "#skills-section" },
    { label: "Python",                 sub: "Technical Skill", anchor: "#skills-section" },
    { label: "R Studio",               sub: "Technical Skill", anchor: "#skills-section" },
    { label: "Financial Analysis / FP&A", sub: "Technical Skill", anchor: "#skills-section" },
    { label: "Vibe Coding",            sub: "Technical Skill", anchor: "#skills-section" },
    { label: "Sales",                  sub: "Technical Skill", anchor: "#skills-section" },
    // Soft skills
    { label: "Adaptability",    sub: "Soft Skill", anchor: "#skills-section" },
    { label: "Coachability",    sub: "Soft Skill", anchor: "#skills-section" },
    { label: "Problem Solving", sub: "Soft Skill", anchor: "#skills-section" },
    { label: "Vision",          sub: "Soft Skill", anchor: "#skills-section" },
    { label: "Creativity",      sub: "Soft Skill", anchor: "#skills-section" },
    { label: "Patience",        sub: "Soft Skill", anchor: "#skills-section" },
  ];

  var resultsEl = document.createElement("div");
  resultsEl.className = "search-results";
  resultsEl.hidden = true;
  searchInput.parentNode.appendChild(resultsEl);

  function closeResults() {
    resultsEl.hidden = true;
    resultsEl.innerHTML = "";
  }

  function showResults(query) {
    var q = query.trim().toLowerCase();
    if (!q) { closeResults(); return; }

    var matches = index.filter(function (item) {
      return item.label.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q);
    }).slice(0, 7);

    if (!matches.length) {
      resultsEl.innerHTML = '<p class="search-no-results">No results for "' + query + '"</p>';
      resultsEl.hidden = false;
      return;
    }

    resultsEl.innerHTML = matches.map(function (item) {
      return '<a class="search-result-item" href="' + item.anchor + '">' +
        '<span class="search-result-label">' + item.label + '</span>' +
        '<span class="search-result-sub">' + item.sub + '</span>' +
        '</a>';
    }).join("");

    resultsEl.querySelectorAll(".search-result-item").forEach(function (link) {
      link.addEventListener("click", function () {
        searchInput.value = "";
        closeResults();
      });
    });

    resultsEl.hidden = false;
  }

  searchInput.addEventListener("input", function () { showResults(searchInput.value); });
  searchInput.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { searchInput.value = ""; searchInput.blur(); closeResults(); }
  });
  clearBtn && clearBtn.addEventListener("click", function () { closeResults(); });
  document.addEventListener("click", function (e) {
    if (!searchInput.parentNode.contains(e.target)) closeResults();
  });
})();

// Skill bar animations
(function () {
  var bars = document.querySelectorAll(".skill-bar");
  if (!bars.length || !("IntersectionObserver" in window)) {
    bars.forEach(function (bar) { bar.style.width = bar.dataset.width + "%"; });
    return;
  }

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.style.width = entry.target.dataset.width + "%";
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.4 });

  bars.forEach(function (bar) { observer.observe(bar); });
})();

// Timeline scroll-in animations
(function () {
  const entries = document.querySelectorAll(".timeline-entry");
  if (!entries.length || !("IntersectionObserver" in window)) {
    entries.forEach(function (el) { el.classList.add("tl-visible"); });
    return;
  }

  const observer = new IntersectionObserver(function (observed) {
    observed.forEach(function (item) {
      if (item.isIntersecting) {
        item.target.classList.add("tl-visible");
        observer.unobserve(item.target);
      }
    });
  }, { threshold: 0.15 });

  entries.forEach(function (el) { observer.observe(el); });
})();
