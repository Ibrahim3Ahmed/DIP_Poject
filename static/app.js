(() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Filter Catalog (All 19 GOAL_MAP Operations)
  // ---------------------------------------------------------------------------
  const CATEGORIES = {
    tone: "Tone & Color",
    denoise: "Denoise & Blur",
    edges: "Edges & Detail",
    freqseg: "Freq & Seg",
  };

  const FILTERS = [
    // Tone & Color
    {
      goal: "grayscale",
      tab: "tone",
      name: "Grayscale",
      sub: "0.299R + 0.587G + 0.114B",
      desc: "Pixel-by-pixel luminance conversion matching the section formula.",
      param: null,
    },
    {
      goal: "threshold",
      tab: "tone",
      name: "Binary Threshold",
      sub: "Black & white cutoff T",
      desc: "Sets pixels >= T to 255 and below T to 0 on auto-grayscaled input.",
      param: { label: "Threshold (T)", min: 0, max: 255, step: 1, defaultVal: 128 },
    },
    {
      goal: "brightness",
      tab: "tone",
      name: "Brightness Bias",
      sub: "Add bias & clip [0, 255]",
      desc: "Shifts pixel intensities in int32 and clips cleanly to [0, 255].",
      param: { label: "Bias Offset", min: -150, max: 150, step: 1, defaultVal: 40 },
    },
    {
      goal: "contrast_stretch",
      tab: "tone",
      name: "Contrast Stretch",
      sub: "Per-channel min-max",
      desc: "Expands each channel from [r_min, r_max] across the full 0-255 range.",
      param: null,
    },
    {
      goal: "hist_eq",
      tab: "tone",
      name: "Histogram Eq.",
      sub: "CDF lookup equalization",
      desc: "Computes 256-bin histogram, CDF, and lookup table for global contrast.",
      param: null,
    },
    {
      goal: "gamma",
      tab: "tone",
      name: "Gamma Correction",
      sub: "Power-law curve (gamma)",
      desc: "Applies normalized power-law transformation I^gamma to fix dark/bright scenes.",
      param: { label: "Gamma", min: 0.1, max: 4.0, step: 0.1, defaultVal: 1.5 },
    },

    // Denoise & Blur
    {
      goal: "median",
      tab: "denoise",
      name: "Median Filter",
      sub: "Salt & pepper removal",
      desc: "Sliding k x k window sorting neighborhood values per channel and picking median.",
      param: { label: "Kernel Size (k)", min: 3, max: 9, step: 2, defaultVal: 3 },
    },
    {
      goal: "average",
      tab: "denoise",
      name: "Average Filter",
      sub: "Uniform k x k smoothing",
      desc: "Convolves a uniform 1/(k*k) box mask over each color channel.",
      param: { label: "Kernel Size (k)", min: 3, max: 9, step: 2, defaultVal: 3 },
    },
    {
      goal: "gaussian_lp",
      tab: "denoise",
      name: "Gaussian Low-Pass",
      sub: "Smooth FFT attenuation",
      desc: "2D FFT Gaussian mask exp(-D^2 / (2*D0^2)) for ringing-free smoothing.",
      param: { label: "Cutoff Radius (D0)", min: 5, max: 150, step: 1, defaultVal: 30 },
    },
    {
      goal: "butterworth_lp",
      tab: "denoise",
      name: "Butterworth Low-Pass",
      sub: "Order n=2 FFT smooth",
      desc: "2D FFT transfer H = 1 / (1 + (D/D0)^(2n)) balancing blur and ringing.",
      param: { label: "Cutoff Radius (D0)", min: 5, max: 150, step: 1, defaultVal: 30 },
    },

    // Edges & Detail
    {
      goal: "sobel",
      tab: "edges",
      name: "Sobel Edges",
      sub: "3x3 Gx/Gy magnitude",
      desc: "Convolves horizontal and vertical Sobel kernels and normalizes gradient magnitude.",
      param: null,
    },
    {
      goal: "laplacian",
      tab: "edges",
      name: "Laplacian Edges",
      sub: "4-neighbor 2nd deriv.",
      desc: "Applies 3x3 Laplacian mask [0,-1,0; -1,4,-1; 0,-1,0] and normalizes |L|.",
      param: null,
    },
    {
      goal: "sharpen",
      tab: "edges",
      name: "Butterworth Sharpen",
      sub: "High-pass boost (FFT)",
      desc: "Extracts Butterworth high-pass frequencies and adds them back to luminance.",
      param: { label: "Cutoff Radius (D0)", min: 5, max: 150, step: 1, defaultVal: 30 },
    },

    // Freq & Seg
    {
      goal: "ideal_lp",
      tab: "freqseg",
      name: "Ideal Low-Pass",
      sub: "Hard circular FFT mask",
      desc: "Passes frequencies within radius D <= D0 and zeros higher frequencies.",
      param: { label: "Cutoff Radius (D0)", min: 5, max: 150, step: 1, defaultVal: 30 },
    },
    {
      goal: "ideal_hp",
      tab: "freqseg",
      name: "Ideal High-Pass",
      sub: "Hard edge FFT pass",
      desc: "Zeros low frequencies inside D <= D0 to isolate crisp structural edges.",
      param: { label: "Cutoff Radius (D0)", min: 5, max: 150, step: 1, defaultVal: 30 },
    },
    {
      goal: "gaussian_hp",
      tab: "freqseg",
      name: "Gaussian High-Pass",
      sub: "1 - Gaussian LP (FFT)",
      desc: "Smoothly attenuates low frequencies using 1 - exp(-D^2 / (2*D0^2)).",
      param: { label: "Cutoff Radius (D0)", min: 5, max: 150, step: 1, defaultVal: 30 },
    },
    {
      goal: "edge_seg",
      tab: "freqseg",
      name: "Edge + Hole Fill",
      sub: "Sobel + deque BFS fill",
      desc: "Thresholds Sobel edges and runs border BFS flood-fill to segment enclosed objects.",
      param: null,
    },
    {
      goal: "knn_seg",
      tab: "freqseg",
      name: "KNN Color Seg.",
      sub: "Euclidean RGB clustering",
      desc: "Classifies every pixel against RGB prototypes via majority vote over K neighbors.",
      param: { label: "Neighbors (K)", min: 1, max: 5, step: 1, defaultVal: 3 },
    },
  ];

  const NOISE_META = {
    goal: "add_noise",
    name: "Salt & Pepper Noise",
    desc: "Random salt (255) and pepper (0) impulse corruption at 5% density.",
  };

  // ---------------------------------------------------------------------------
  // 2. State & DOM References
  // ---------------------------------------------------------------------------
  const state = {
    activeTab: "edges",
    selectedGoal: "sobel",
    paramValues: {},
    viewMode: "dual",
    splitPercent: 50,
    zoom: 1,
    panX: 0,
    panY: 0,
    isPanning: false,
    panStartX: 0,
    panStartY: 0,
    origDataUrl: "",
    origWidth: 0,
    origHeight: 0,
    history: [], // Array of step objects; index 0 is baseline original
    historyIndex: 0,
    histModeOrig: "rgb",
    histModeProc: "rgb",
    isPeeking: false,
    isProcessing: false,
    sourceLabel: "Architecture",
  };

  FILTERS.forEach((f) => {
    if (f.param) state.paramValues[f.goal] = f.param.defaultVal;
  });

  const el = {
    viewDualBtn: document.getElementById("viewDualBtn"),
    viewSplitBtn: document.getElementById("viewSplitBtn"),
    addNoiseBtn: document.getElementById("addNoiseBtn"),
    undoBtn: document.getElementById("undoBtn"),
    resetBtn: document.getElementById("resetBtn"),
    execTimer: document.getElementById("execTimer"),
    dimBadge: document.getElementById("dimBadge"),
    codeDrawerToggle: document.getElementById("codeDrawerToggle"),

    dropZone: document.getElementById("dropZone"),
    fileInput: document.getElementById("fileInput"),
    sourceModeTag: document.getElementById("sourceModeTag"),
    samplePills: Array.from(document.querySelectorAll(".sample-pill")),
    diagStatus: document.getElementById("diagStatus"),
    diagChips: document.getElementById("diagChips"),

    tabBtns: Array.from(document.querySelectorAll(".tab-btn")),
    filterGrid: document.getElementById("filterGrid"),
    activeGoalTag: document.getElementById("activeGoalTag"),
    selectedCategoryTag: document.getElementById("selectedCategoryTag"),
    selectedFilterName: document.getElementById("selectedFilterName"),
    selectedFilterDesc: document.getElementById("selectedFilterDesc"),
    sliderBlock: document.getElementById("sliderBlock"),
    noParamNote: document.getElementById("noParamNote"),
    paramLabel: document.getElementById("paramLabel"),
    paramValue: document.getElementById("paramValue"),
    paramSlider: document.getElementById("paramSlider"),
    paramMin: document.getElementById("paramMin"),
    paramMax: document.getElementById("paramMax"),
    chainToggle: document.getElementById("chainToggle"),
    applyBtn: document.getElementById("applyBtn"),

    breadcrumbsBar: document.getElementById("breadcrumbsBar"),
    breadcrumbsList: document.getElementById("breadcrumbsList"),

    dualStage: document.getElementById("dualStage"),
    splitStage: document.getElementById("splitStage"),
    origFrame: document.getElementById("origFrame"),
    procFrame: document.getElementById("procFrame"),
    origImg: document.getElementById("origImg"),
    procImg: document.getElementById("procImg"),
    origMeta: document.getElementById("origMeta"),
    procBadge: document.getElementById("procBadge"),
    procMeta: document.getElementById("procMeta"),
    scanlineOverlay: document.getElementById("scanlineOverlay"),

    origHistPanel: document.getElementById("origHistPanel"),
    procHistPanel: document.getElementById("procHistPanel"),
    origHistCanvas: document.getElementById("origHistCanvas"),
    procHistCanvas: document.getElementById("procHistCanvas"),

    splitViewport: document.getElementById("splitViewport"),
    splitOrigImg: document.getElementById("splitOrigImg"),
    splitProcImg: document.getElementById("splitProcImg"),
    splitDivider: document.getElementById("splitDivider"),
    splitMeta: document.getElementById("splitMeta"),

    loupeSwatch: document.getElementById("loupeSwatch"),
    loupeCoords: document.getElementById("loupeCoords"),
    loupeRgb: document.getElementById("loupeRgb"),
    zoomOutBtn: document.getElementById("zoomOutBtn"),
    zoomFitBtn: document.getElementById("zoomFitBtn"),
    zoomInBtn: document.getElementById("zoomInBtn"),
    peekBtn: document.getElementById("peekBtn"),
    downloadBtn: document.getElementById("downloadBtn"),
    exportReportBtn: document.getElementById("exportReportBtn"),

    codeDrawer: document.getElementById("codeDrawer"),
    drawerBackdrop: document.getElementById("drawerBackdrop"),
    closeDrawerBtn: document.getElementById("closeDrawerBtn"),
    copyCodeBtn: document.getElementById("copyCodeBtn"),
    drawerFuncTitle: document.getElementById("drawerFuncTitle"),
    drawerCodeBody: document.getElementById("drawerCodeBody"),

    origBufferCanvas: document.getElementById("origBufferCanvas"),
    procBufferCanvas: document.getElementById("procBufferCanvas"),
    toast: document.getElementById("toast"),
  };

  // ---------------------------------------------------------------------------
  // 3. Utilities & Notifications
  // ---------------------------------------------------------------------------
  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add("hidden"), 2600);
  }

  function getFilterMeta(goal) {
    return FILTERS.find((f) => f.goal === goal) || FILTERS[0];
  }

  function loadImageElement(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  function drawToBufferCanvas(imgEl, canvasEl) {
    const w = imgEl.naturalWidth || imgEl.width;
    const h = imgEl.naturalHeight || imgEl.height;
    canvasEl.width = w;
    canvasEl.height = h;
    const ctx = canvasEl.getContext("2d", { willReadFrequently: true });
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(imgEl, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h);
  }

  // ---------------------------------------------------------------------------
  // 4. Workbench Tabs, Filter Pills & Dynamic Slider
  // ---------------------------------------------------------------------------
  function renderFilterGrid() {
    const items = FILTERS.filter((f) => f.tab === state.activeTab);
    el.filterGrid.innerHTML = "";
    items.forEach((f) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `filter-pill${f.goal === state.selectedGoal ? " active" : ""}`;
      btn.dataset.goal = f.goal;
      btn.innerHTML = `<span class="fp-name">${f.name}</span><span class="fp-sub">${f.sub}</span>`;
      btn.addEventListener("click", () => selectFilter(f.goal));
      el.filterGrid.appendChild(btn);
    });
  }

  function switchTab(tabKey) {
    state.activeTab = tabKey;
    el.tabBtns.forEach((b) => {
      const active = b.dataset.tab === tabKey;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    renderFilterGrid();
  }

  function selectFilter(goal, customParamValue = null) {
    const meta = getFilterMeta(goal);
    if (meta.tab !== state.activeTab) {
      switchTab(meta.tab);
    }
    state.selectedGoal = meta.goal;
    if (customParamValue !== null && meta.param) {
      state.paramValues[meta.goal] = customParamValue;
    }

    el.activeGoalTag.textContent = meta.goal;
    el.selectedCategoryTag.textContent = CATEGORIES[meta.tab];
    el.selectedFilterName.textContent = meta.name;
    el.selectedFilterDesc.textContent = meta.desc;

    if (meta.param) {
      el.sliderBlock.classList.remove("hidden");
      el.noParamNote.classList.add("hidden");
      el.paramLabel.textContent = meta.param.label;
      el.paramSlider.min = String(meta.param.min);
      el.paramSlider.max = String(meta.param.max);
      el.paramSlider.step = String(meta.param.step);
      const val = state.paramValues[meta.goal];
      el.paramSlider.value = String(val);
      el.paramValue.textContent = String(val);
      el.paramMin.textContent = String(meta.param.min);
      el.paramMax.textContent = String(meta.param.max);
    } else {
      el.sliderBlock.classList.add("hidden");
      el.noParamNote.classList.remove("hidden");
    }

    renderFilterGrid();
  }

  el.tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      switchTab(btn.dataset.tab);
      const firstInTab = FILTERS.find((f) => f.tab === btn.dataset.tab);
      if (firstInTab && getFilterMeta(state.selectedGoal).tab !== btn.dataset.tab) {
        selectFilter(firstInTab.goal);
      }
    });
  });

  el.paramSlider.addEventListener("input", () => {
    const meta = getFilterMeta(state.selectedGoal);
    if (!meta.param) return;
    const val = meta.param.step < 1 ? parseFloat(el.paramSlider.value) : parseInt(el.paramSlider.value, 10);
    state.paramValues[meta.goal] = val;
    el.paramValue.textContent = String(val);
  });

  // ---------------------------------------------------------------------------
  // 5. Image Loading & Smart Diagnostics Engine (analyzeImageForHints)
  // ---------------------------------------------------------------------------
  function analyzeImageForHints(imageData) {
    const t0 = performance.now();
    const { data, width, height } = imageData;
    let count = 0;
    let sumLuma = 0;
    let sumLumaSq = 0;
    let impulseCount = 0;
    let edgeCount = 0;
    let sumSat = 0;

    for (let y = 1; y < height - 1; y += 2) {
      for (let x = 1; x < width - 1; x += 2) {
        const idx = (y * width + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;

        sumLuma += luma;
        sumLumaSq += luma * luma;

        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        sumSat += maxC > 0 ? (maxC - minC) / maxC : 0;

        const idxR = (y * width + (x + 1)) * 4;
        const idxD = ((y + 1) * width + x) * 4;
        const lumaR = 0.299 * data[idxR] + 0.587 * data[idxR + 1] + 0.114 * data[idxR + 2];
        const lumaD = 0.299 * data[idxD] + 0.587 * data[idxD + 1] + 0.114 * data[idxD + 2];
        const grad = Math.abs(luma - lumaR) + Math.abs(luma - lumaD);
        if (grad > 38) edgeCount++;

        // Check isolated salt/pepper spike relative to immediate neighbors
        const idxL = (y * width + (x - 1)) * 4;
        const idxU = ((y - 1) * width + x) * 4;
        const lumaL = 0.299 * data[idxL] + 0.587 * data[idxL + 1] + 0.114 * data[idxL + 2];
        const lumaU = 0.299 * data[idxU] + 0.587 * data[idxU + 1] + 0.114 * data[idxU + 2];
        const avgNbr = (lumaR + lumaL + lumaD + lumaU) * 0.25;
        if ((luma > 245 || luma < 10) && Math.abs(luma - avgNbr) > 95) {
          impulseCount++;
        }
        count++;
      }
    }

    const mean = sumLuma / Math.max(1, count);
    const variance = Math.max(0, sumLumaSq / Math.max(1, count) - mean * mean);
    const stdDev = Math.sqrt(variance);
    const impulseRatio = impulseCount / Math.max(1, count);
    const edgeRatio = edgeCount / Math.max(1, count);
    const meanSat = sumSat / Math.max(1, count);

    let statusText = "Balanced exposure & detail";
    let recs = [];

    if (impulseRatio > 0.012) {
      statusText = "Impulse noise detected";
      recs = [
        { goal: "median", label: "Median (3x3)", param: 3 },
        { goal: "average", label: "Average (3x3)", param: 3 },
        { goal: "gaussian_lp", label: "Gaussian LP (D0=35)", param: 35 },
      ];
    } else if (mean < 88) {
      statusText = `Low-key / dark (${Math.round(mean)} luma)`;
      recs = [
        { goal: "brightness", label: "Brighten (+55)", param: 55 },
        { goal: "gamma", label: "Gamma (0.6)", param: 0.6 },
        { goal: "hist_eq", label: "Histogram Eq.", param: null },
      ];
    } else if (stdDev < 46) {
      statusText = `Flat / hazy contrast (σ=${stdDev.toFixed(0)})`;
      recs = [
        { goal: "contrast_stretch", label: "Contrast Stretch", param: null },
        { goal: "hist_eq", label: "Histogram Eq.", param: null },
        { goal: "gamma", label: "Gamma (1.4)", param: 1.4 },
      ];
    } else if (mean > 192 && meanSat > 0.16) {
      statusText = "Bright backdrop object";
      recs = [
        { goal: "threshold", label: "Threshold (T=185)", param: 185 },
        { goal: "edge_seg", label: "Edge Hole-Fill", param: null },
        { goal: "knn_seg", label: "KNN Color Seg", param: 3 },
      ];
    } else if (edgeRatio > 0.14) {
      statusText = "Strong geometric edges";
      recs = [
        { goal: "sobel", label: "Sobel Edges", param: null },
        { goal: "laplacian", label: "Laplacian Edges", param: null },
        { goal: "sharpen", label: "Butterworth Sharpen", param: 35 },
      ];
    } else {
      recs = [
        { goal: "sobel", label: "Sobel Edges", param: null },
        { goal: "contrast_stretch", label: "Contrast Stretch", param: null },
        { goal: "knn_seg", label: "KNN Color Seg", param: 3 },
      ];
    }

    const elapsed = (performance.now() - t0).toFixed(1);
    el.diagStatus.textContent = `${statusText} (${elapsed} ms)`;
    el.diagChips.innerHTML = "";

    recs.forEach((rec) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "diag-chip";
      chip.textContent = rec.label;
      chip.title = `Select ${rec.label} with recommended parameter`;
      chip.addEventListener("click", () => {
        selectFilter(rec.goal, rec.param);
        showToast(`Configured ${rec.label}`);
      });
      el.diagChips.appendChild(chip);
    });
  }

  async function setOriginalFromDataUrl(dataUrl, label, modeTag) {
    const imgEl = await loadImageElement(dataUrl);
    state.origDataUrl = dataUrl;
    state.origWidth = imgEl.naturalWidth;
    state.origHeight = imgEl.naturalHeight;
    state.sourceLabel = label;

    el.sourceModeTag.textContent = modeTag;
    el.dimBadge.textContent = `${state.origWidth} × ${state.origHeight} px`;
    el.origMeta.textContent = `${state.origWidth}×${state.origHeight}`;

    el.origImg.src = dataUrl;
    el.splitOrigImg.src = dataUrl;

    const origData = drawToBufferCanvas(imgEl, el.origBufferCanvas);
    analyzeImageForHints(origData);

    // Initialize clean pipeline history baseline
    state.history = [
      {
        image: dataUrl,
        goal: "original",
        label: "Original",
        funcName: "original_input",
        code: "# Baseline input image loaded in studio.",
        elapsedMs: null,
        width: state.origWidth,
        height: state.origHeight,
        param: null,
      },
    ];
    state.historyIndex = 0;

    await applyCurrentHistoryState();
    resetZoomAndPan();
  }

  async function loadSampleImage(filename, label) {
    el.samplePills.forEach((p) => p.classList.toggle("active", p.dataset.sample === filename));
    const res = await fetch(`/static/samples/${filename}`);
    const blob = await res.blob();
    const reader = new FileReader();
    reader.onload = () => setOriginalFromDataUrl(reader.result, label, "Sample");
    reader.readAsDataURL(blob);
  }

  function handleUploadedFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      showToast("Please select a valid PNG, JPG, or WEBP image.");
      return;
    }
    el.samplePills.forEach((p) => p.classList.remove("active"));
    const reader = new FileReader();
    reader.onload = () => setOriginalFromDataUrl(reader.result, file.name, "Uploaded");
    reader.readAsDataURL(file);
  }

  // Dropzone & File Input events
  el.dropZone.addEventListener("click", () => el.fileInput.click());
  el.dropZone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      el.fileInput.click();
    }
  });
  el.fileInput.addEventListener("change", (e) => {
    if (e.target.files[0]) handleUploadedFile(e.target.files[0]);
    e.target.value = "";
  });
  el.dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    el.dropZone.classList.add("dragover");
  });
  el.dropZone.addEventListener("dragleave", () => el.dropZone.classList.remove("dragover"));
  el.dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    el.dropZone.classList.remove("dragover");
    if (e.dataTransfer.files[0]) handleUploadedFile(e.dataTransfer.files[0]);
  });

  el.samplePills.forEach((pill) => {
    pill.addEventListener("click", () => loadSampleImage(pill.dataset.sample, pill.dataset.label));
  });

  // ---------------------------------------------------------------------------
  // 6. Backend Execution (/process), Laser Scanline & History Stack
  // ---------------------------------------------------------------------------
  async function executeOperation(goal, param, displayLabel, forceChain = null) {
    if (!state.origDataUrl || state.isProcessing) return;
    state.isProcessing = true;
    el.applyBtn.disabled = true;
    el.scanlineOverlay.classList.remove("hidden");

    const shouldChain = forceChain !== null ? forceChain : el.chainToggle.checked;
    const currentStep = state.history[state.historyIndex];
    const sourceImage = shouldChain && currentStep ? currentStep.image : state.origDataUrl;

    const t0 = performance.now();
    try {
      const response = await fetch("/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: sourceImage,
          goal,
          param,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Server processing failed");
      }

      const elapsedMs = Math.round(performance.now() - t0);
      const stepLabel = param !== null ? `${displayLabel} (${param})` : displayLabel;

      // Truncate redo tail if user branched from an earlier breadcrumb
      const nextHistory = shouldChain
        ? state.history.slice(0, state.historyIndex + 1)
        : [state.history[0]];

      nextHistory.push({
        image: payload.image,
        goal,
        label: stepLabel,
        funcName: payload.func_name,
        code: payload.code,
        elapsedMs,
        width: payload.width,
        height: payload.height,
        param,
      });

      state.history = nextHistory;
      state.historyIndex = nextHistory.length - 1;
      await applyCurrentHistoryState();
    } catch (err) {
      showToast(err.message || "Error running filter");
    } finally {
      state.isProcessing = false;
      el.applyBtn.disabled = false;
      el.scanlineOverlay.classList.add("hidden");
    }
  }

  async function applyCurrentHistoryState() {
    const step = state.history[state.historyIndex];
    if (!step) return;

    const procEl = await loadImageElement(step.image);
    el.procImg.src = step.image;
    el.splitProcImg.src = step.image;
    drawToBufferCanvas(procEl, el.procBufferCanvas);

    if (step.goal === "original") {
      el.procBadge.textContent = "PROCESSED RESULT";
      el.procMeta.textContent = "Ready";
      el.execTimer.textContent = "-- ms";
      el.drawerFuncTitle.textContent = "filters.py";
      el.drawerCodeBody.textContent = "# Apply any filter to inspect its Python source code.";
    } else {
      el.procBadge.textContent = "PROCESSED RESULT";
      el.procMeta.textContent = step.label;
      el.execTimer.textContent = `${step.elapsedMs} ms`;
      el.drawerFuncTitle.textContent = `${step.funcName}()`;
      el.drawerCodeBody.textContent = step.code;
    }

    el.undoBtn.disabled = state.historyIndex <= 0;
    renderBreadcrumbs();
    renderVisibleHistograms();
  }

  function renderBreadcrumbs() {
    if (state.history.length <= 1) {
      el.breadcrumbsBar.classList.add("hidden");
      el.breadcrumbsList.innerHTML = "";
      return;
    }

    el.breadcrumbsBar.classList.remove("hidden");
    el.breadcrumbsList.innerHTML = "";
    state.history.forEach((step, idx) => {
      if (idx > 0) {
        const sep = document.createElement("span");
        sep.className = "bc-sep";
        sep.textContent = "→";
        el.breadcrumbsList.appendChild(sep);
      }
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `bc-chip${idx === state.historyIndex ? " active" : ""}`;
      chip.textContent = step.label;
      chip.addEventListener("click", async () => {
        state.historyIndex = idx;
        await applyCurrentHistoryState();
      });
      el.breadcrumbsList.appendChild(chip);
    });
  }

  el.applyBtn.addEventListener("click", () => {
    const meta = getFilterMeta(state.selectedGoal);
    const param = meta.param ? state.paramValues[meta.goal] : null;
    executeOperation(meta.goal, param, meta.name);
  });

  el.addNoiseBtn.addEventListener("click", () => {
    executeOperation("add_noise", 0.05, NOISE_META.name, state.historyIndex > 0 ? el.chainToggle.checked : false);
  });

  el.undoBtn.addEventListener("click", async () => {
    if (state.historyIndex > 0) {
      state.historyIndex -= 1;
      await applyCurrentHistoryState();
    }
  });

  el.resetBtn.addEventListener("click", async () => {
    if (state.history.length > 0) {
      state.history = [state.history[0]];
      state.historyIndex = 0;
      await applyCurrentHistoryState();
      resetZoomAndPan();
      showToast("Reset to original image");
    }
  });

  // ---------------------------------------------------------------------------
  // 7. Live 256-Bin RGB & Luminance Histograms
  // ---------------------------------------------------------------------------
  function computeHistogram(canvasEl) {
    const ctx = canvasEl.getContext("2d", { willReadFrequently: true });
    const { width, height } = canvasEl;
    if (!width || !height) return null;
    const data = ctx.getImageData(0, 0, width, height).data;

    const rHist = new Uint32Array(256);
    const gHist = new Uint32Array(256);
    const bHist = new Uint32Array(256);
    const lHist = new Uint32Array(256);

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      rHist[r]++;
      gHist[g]++;
      bHist[b]++;
      const y = Math.min(255, Math.round(0.299 * r + 0.587 * g + 0.114 * b));
      lHist[y]++;
    }
    return { rHist, gHist, bHist, lHist };
  }

  function drawHistogram(sourceCanvas, targetCanvas, mode) {
    const bins = computeHistogram(sourceCanvas);
    if (!bins) return;

    const ctx = targetCanvas.getContext("2d");
    const W = targetCanvas.width;
    const H = targetCanvas.height;
    ctx.clearRect(0, 0, W, H);

    // Subtle baseline grid
    ctx.strokeStyle = "rgba(41, 55, 86, 0.55)";
    ctx.lineWidth = 1;
    for (let gx = 1; gx < 4; gx++) {
      const xPos = (W / 4) * gx;
      ctx.beginPath();
      ctx.moveTo(xPos, 0);
      ctx.lineTo(xPos, H);
      ctx.stroke();
    }

    const drawChannel = (arr, strokeColor, fillColor) => {
      let maxVal = 1;
      for (let i = 0; i < 256; i++) {
        if (arr[i] > maxVal) maxVal = arr[i];
      }
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let i = 0; i < 256; i++) {
        const x = (i / 255) * W;
        const y = H - (arr[i] / maxVal) * (H - 6);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fillStyle = fillColor;
      ctx.fill();

      ctx.beginPath();
      for (let i = 0; i < 256; i++) {
        const x = (i / 255) * W;
        const y = H - (arr[i] / maxVal) * (H - 6);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    };

    if (mode === "luma") {
      drawChannel(bins.lHist, "#f59e0b", "rgba(217, 119, 6, 0.25)");
    } else {
      drawChannel(bins.rHist, "rgba(248, 113, 113, 0.9)", "rgba(248, 113, 113, 0.16)");
      drawChannel(bins.gHist, "rgba(74, 222, 128, 0.9)", "rgba(74, 222, 128, 0.16)");
      drawChannel(bins.bHist, "rgba(56, 189, 248, 0.9)", "rgba(56, 189, 248, 0.16)");
    }
  }

  function renderVisibleHistograms() {
    if (!el.origHistPanel.classList.contains("hidden")) {
      drawHistogram(el.origBufferCanvas, el.origHistCanvas, state.histModeOrig);
    }
    if (!el.procHistPanel.classList.contains("hidden")) {
      drawHistogram(el.procBufferCanvas, el.procHistCanvas, state.histModeProc);
    }
  }

  document.querySelectorAll(".hist-toggle-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.histTarget;
      const panel = target === "orig" ? el.origHistPanel : el.procHistPanel;
      const isHidden = panel.classList.toggle("hidden");
      btn.setAttribute("aria-expanded", String(!isHidden));
      renderVisibleHistograms();
    });
  });

  [el.origHistPanel, el.procHistPanel].forEach((panel, idx) => {
    const isOrig = idx === 0;
    panel.querySelectorAll(".hist-mode-btn").forEach((modeBtn) => {
      modeBtn.addEventListener("click", () => {
        panel.querySelectorAll(".hist-mode-btn").forEach((b) => b.classList.remove("active"));
        modeBtn.classList.add("active");
        if (isOrig) state.histModeOrig = modeBtn.dataset.histMode;
        else state.histModeProc = modeBtn.dataset.histMode;
        renderVisibleHistograms();
      });
    });
  });

  // ---------------------------------------------------------------------------
  // 8. View Mode Toggle (Dual Cards vs. Split Curtain)
  // ---------------------------------------------------------------------------
  function setViewMode(mode) {
    state.viewMode = mode;
    el.viewDualBtn.classList.toggle("active", mode === "dual");
    el.viewSplitBtn.classList.toggle("active", mode === "split");
    el.dualStage.classList.toggle("hidden", mode !== "dual");
    el.splitStage.classList.toggle("hidden", mode !== "split");
  }

  el.viewDualBtn.addEventListener("click", () => setViewMode("dual"));
  el.viewSplitBtn.addEventListener("click", () => setViewMode("split"));

  function updateSplitPosition(percent) {
    const clamped = Math.max(0, Math.min(100, percent));
    state.splitPercent = clamped;
    el.splitDivider.style.left = `${clamped}%`;
    el.splitDivider.setAttribute("aria-valuenow", String(Math.round(clamped)));
    el.splitProcImg.style.clipPath = `inset(0 0 0 ${clamped}%)`;
    el.splitMeta.textContent = `${Math.round(clamped)}% Divider`;
  }

  let isDraggingSplit = false;
  function handleSplitPointer(clientX) {
    const rect = el.splitViewport.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    updateSplitPosition(pct);
  }

  el.splitDivider.addEventListener("pointerdown", (e) => {
    isDraggingSplit = true;
    el.splitDivider.setPointerCapture(e.pointerId);
  });
  el.splitViewport.addEventListener("pointerdown", (e) => {
    isDraggingSplit = true;
    handleSplitPointer(e.clientX);
  });
  window.addEventListener("pointermove", (e) => {
    if (isDraggingSplit) handleSplitPointer(e.clientX);
  });
  window.addEventListener("pointerup", () => {
    isDraggingSplit = false;
  });

  el.splitDivider.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? 10 : 2;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      updateSplitPosition(state.splitPercent - step);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      updateSplitPosition(state.splitPercent + step);
    }
  });

  // ---------------------------------------------------------------------------
  // 9. Synchronized Zoom, Pan & Live Pixel Loupe
  // ---------------------------------------------------------------------------
  function applyTransform() {
    const t = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
    el.origImg.style.transform = t;
    el.procImg.style.transform = t;
    el.zoomFitBtn.textContent = `Fit (${Math.round(state.zoom * 100)}%)`;
  }

  function resetZoomAndPan() {
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
    applyTransform();
  }

  function adjustZoom(delta) {
    state.zoom = Math.max(0.5, Math.min(4.0, +(state.zoom + delta).toFixed(2)));
    applyTransform();
  }

  el.zoomInBtn.addEventListener("click", () => adjustZoom(0.25));
  el.zoomOutBtn.addEventListener("click", () => adjustZoom(-0.25));
  el.zoomFitBtn.addEventListener("click", resetZoomAndPan);

  function bindStageInteractions(frameEl, imgEl, bufferCanvas) {
    frameEl.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.15 : -0.15;
        adjustZoom(delta);
      },
      { passive: false }
    );

    frameEl.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      state.isPanning = true;
      state.panStartX = e.clientX - state.panX;
      state.panStartY = e.clientY - state.panY;
    });

    frameEl.addEventListener("mousemove", (e) => {
      if (state.isPanning) {
        state.panX = e.clientX - state.panStartX;
        state.panY = e.clientY - state.panStartY;
        applyTransform();
        return;
      }

      const rect = imgEl.getBoundingClientRect();
      if (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      ) {
        return;
      }
      const w = bufferCanvas.width;
      const h = bufferCanvas.height;
      if (!w || !h) return;

      const x = Math.max(0, Math.min(w - 1, Math.floor(((e.clientX - rect.left) / rect.width) * w)));
      const y = Math.max(0, Math.min(h - 1, Math.floor(((e.clientY - rect.top) / rect.height) * h)));

      const ctx = bufferCanvas.getContext("2d", { willReadFrequently: true });
      const pixel = ctx.getImageData(x, y, 1, 1).data;
      el.loupeCoords.textContent = `X: ${x}, Y: ${y}`;
      el.loupeRgb.textContent = `RGB(${pixel[0]}, ${pixel[1]}, ${pixel[2]})`;
      el.loupeSwatch.style.backgroundColor = `rgb(${pixel[0]}, ${pixel[1]}, ${pixel[2]})`;
    });
  }

  window.addEventListener("mouseup", () => {
    state.isPanning = false;
  });

  bindStageInteractions(el.origFrame, el.origImg, el.origBufferCanvas);
  bindStageInteractions(el.procFrame, el.procImg, el.procBufferCanvas);

  // ---------------------------------------------------------------------------
  // 10. Hold-to-Peek Original (Button & Spacebar) + Keyboard Undo
  // ---------------------------------------------------------------------------
  function startPeek() {
    if (state.isPeeking || !state.origDataUrl || state.historyIndex === 0) return;
    state.isPeeking = true;
    el.peekBtn.classList.add("active");
    el.procImg.src = state.origDataUrl;
    el.procBadge.textContent = "PEEKING ORIGINAL";
  }

  function stopPeek() {
    if (!state.isPeeking) return;
    state.isPeeking = false;
    el.peekBtn.classList.remove("active");
    const step = state.history[state.historyIndex];
    if (step) el.procImg.src = step.image;
    el.procBadge.textContent = "PROCESSED RESULT";
  }

  el.peekBtn.addEventListener("pointerdown", startPeek);
  el.peekBtn.addEventListener("pointerup", stopPeek);
  el.peekBtn.addEventListener("pointerleave", stopPeek);

  window.addEventListener("keydown", (e) => {
    const tag = document.activeElement ? document.activeElement.tagName : "";
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      el.undoBtn.click();
      return;
    }
    if (e.code === "Space" && tag !== "INPUT" && tag !== "TEXTAREA" && document.activeElement !== el.dropZone) {
      e.preventDefault();
      startPeek();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "Space") stopPeek();
  });

  // ---------------------------------------------------------------------------
  // 11. Download PNG & One-Click Export Comparison Report (MSE + PSNR)
  // ---------------------------------------------------------------------------
  el.downloadBtn.addEventListener("click", () => {
    const step = state.history[state.historyIndex];
    if (!step) return;
    const link = document.createElement("a");
    link.href = step.image;
    link.download = `PixelForge_${step.goal}.png`;
    link.click();
  });

  function computeMseAndPsnr() {
    const w = el.origBufferCanvas.width;
    const h = el.origBufferCanvas.height;
    if (!w || !h) return { mse: 0, psnr: "∞ dB" };

    const orig = el.origBufferCanvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    const proc = el.procBufferCanvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data;

    let sqSum = 0;
    const totalChannels = w * h * 3;
    for (let i = 0; i < orig.length; i += 4) {
      const dr = orig[i] - proc[i];
      const dg = orig[i + 1] - proc[i + 1];
      const db = orig[i + 2] - proc[i + 2];
      sqSum += dr * dr + dg * dg + db * db;
    }
    const mse = sqSum / Math.max(1, totalChannels);
    const psnr = mse === 0 ? "∞ dB" : `${(10 * Math.log10((255 * 255) / mse)).toFixed(2)} dB`;
    return { mse, psnr };
  }

  el.exportReportBtn.addEventListener("click", async () => {
    const step = state.history[state.historyIndex];
    if (!step) return;

    const origImg = await loadImageElement(state.origDataUrl);
    const procImg = await loadImageElement(step.image);
    const { mse, psnr } = computeMseAndPsnr();

    const pad = 36;
    const headerH = 92;
    const footerH = 88;
    const cardW = 540;
    const maxImgH = 380;
    const scale = Math.min(cardW / origImg.naturalWidth, maxImgH / origImg.naturalHeight);
    const drawW = Math.round(origImg.naturalWidth * scale);
    const drawH = Math.round(origImg.naturalHeight * scale);

    const canvasW = pad * 3 + cardW * 2;
    const canvasH = headerH + drawH + 92 + footerH;

    const reportCanvas = document.createElement("canvas");
    reportCanvas.width = canvasW;
    reportCanvas.height = canvasH;
    const ctx = reportCanvas.getContext("2d");

    // Midnight Cobalt Background
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, canvasW, canvasH);

    // Header Banner
    ctx.fillStyle = "#131c31";
    ctx.fillRect(0, 0, canvasW, headerH);
    ctx.fillStyle = "#d97706";
    ctx.fillRect(0, headerH - 3, canvasW, 3);

    ctx.fillStyle = "#f1f5f9";
    ctx.font = "bold 24px 'Space Grotesk', Inter, sans-serif";
    ctx.fillText("PixelForge Lab — Digital Image Processing Report", pad, 42);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "14px 'JetBrains Mono', monospace";
    ctx.fillText(
      `Source: ${state.sourceLabel} (${state.origWidth}x${state.origHeight})   |   Function: ${step.funcName}()`,
      pad,
      68
    );

    // Two Comparison Cards
    const cardTop = headerH + 24;
    const leftX = pad;
    const rightX = pad * 2 + cardW;

    [
      { x: leftX, title: "ORIGINAL INPUT", badgeColor: "#38bdf8", img: origImg },
      { x: rightX, title: `PROCESSED RESULT — ${step.label}`, badgeColor: "#f59e0b", img: procImg },
    ].forEach((c) => {
      ctx.fillStyle = "#131c31";
      ctx.strokeStyle = "#293756";
      ctx.lineWidth = 2;
      ctx.fillRect(c.x, cardTop, cardW, drawH + 54);
      ctx.strokeRect(c.x, cardTop, cardW, drawH + 54);

      ctx.fillStyle = c.badgeColor;
      ctx.font = "bold 13px 'JetBrains Mono', monospace";
      ctx.fillText(c.title, c.x + 16, cardTop + 26);

      const imgX = c.x + Math.round((cardW - drawW) / 2);
      const imgY = cardTop + 40;
      ctx.fillStyle = "#090e1a";
      ctx.fillRect(imgX - 4, imgY - 4, drawW + 8, drawH + 8);
      ctx.drawImage(c.img, imgX, imgY, drawW, drawH);
    });

    // Footer Metrics Banner
    const footerY = canvasH - footerH;
    ctx.fillStyle = "#131c31";
    ctx.fillRect(0, footerY, canvasW, footerH);
    ctx.fillStyle = "#293756";
    ctx.fillRect(0, footerY, canvasW, 2);

    const pipelineText = state.history
      .slice(0, state.historyIndex + 1)
      .map((s) => s.label)
      .join(" -> ");

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "13px 'JetBrains Mono', monospace";
    ctx.fillText(`Pipeline: ${pipelineText}`, pad, footerY + 32);

    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 15px 'JetBrains Mono', monospace";
    const timeText = step.elapsedMs !== null ? `${step.elapsedMs} ms` : "-- ms";
    ctx.fillText(`MSE: ${mse.toFixed(2)}   |   PSNR: ${psnr}   |   Exec Time: ${timeText}`, pad, footerY + 60);

    const link = document.createElement("a");
    link.href = reportCanvas.toDataURL("image/png");
    link.download = `DIP_Report_${step.goal}.png`;
    link.click();
    showToast(`Exported DIP_Report_${step.goal}.png`);
  });

  // ---------------------------------------------------------------------------
  // 12. Slide-Over Source Code Drawer
  // ---------------------------------------------------------------------------
  function setDrawerOpen(open) {
    el.codeDrawer.classList.toggle("open", open);
    el.codeDrawer.setAttribute("aria-hidden", String(!open));
  }

  el.codeDrawerToggle.addEventListener("click", () => setDrawerOpen(true));
  el.closeDrawerBtn.addEventListener("click", () => setDrawerOpen(false));
  el.drawerBackdrop.addEventListener("click", () => setDrawerOpen(false));

  el.copyCodeBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(el.drawerCodeBody.textContent);
      showToast("Python source copied to clipboard");
    } catch {
      showToast("Clipboard unavailable");
    }
  });

  // ---------------------------------------------------------------------------
  // 13. Bootstrap Studio
  // ---------------------------------------------------------------------------
  selectFilter("sobel");
  updateSplitPosition(50);
  loadSampleImage("architecture.jpg", "Architecture");
})();
