/*
  ASCII Eyes — "Coding at its Peak"
  ----------------------------------
  Web version of the Python (OpenCV + Pygame) effect from the video.

  How it works:
  1. A hidden <video> plays video.mp4 (same folder as index.html).
  2. Every frame is drawn onto a tiny off-screen canvas and sampled
     on a grid. Bright cells become target points.
  3. Thousands of ASCII characters start scattered across the screen,
     then spring into place on those points — so the eyes build
     themselves out of code, blink, and move with the video.
  4. If video.mp4 is not uploaded yet, built-in demo eyes are drawn
     instead, so the page is never blank on the hosting.
  5. You can also drop / upload any video to preview it instantly.
*/

(function () {
  "use strict";

  var stage = document.getElementById("stage");
  var canvas = document.getElementById("scene");
  var ctx = canvas.getContext("2d");
  var video = document.getElementById("sourceVideo");
  var statusEl = document.getElementById("status");
  var fileInput = document.getElementById("fileInput");
  var scatterBtn = document.getElementById("scatterBtn");
  var pauseBtn = document.getElementById("pauseBtn");
  var fullBtn = document.getElementById("fullBtn");

  // Brightness -> character. Denser characters for brighter pixels.
  var RAMP = ".:-=+*#%@";
  var MAX_PARTICLES = 7500;
  var THRESHOLD = 0.34; // below this brightness a cell stays empty (black)

  // Off-screen sampling canvas (one pixel per grid cell).
  var sample = document.createElement("canvas");
  var sctx = sample.getContext("2d", { willReadFrequently: true });

  var W = 0, H = 0, DPR = 1;
  var cols = 0, rows = 0, cellW = 0, cellH = 0, fontPx = 10;
  var particles = [];
  var mode = "demo"; // "demo" | "video"
  var paused = false;
  var pointer = { x: -9999, y: -9999, active: false };
  var startTime = performance.now();
  var frame = 0;

  function setStatus(text) {
    statusEl.textContent = text;
  }

  /* ---------------- Sizing ---------------- */

  function resize() {
    var rect = stage.getBoundingClientRect();
    var oldW = W, oldH = H;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(280, rect.width);
    H = Math.max(200, rect.height);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    // Grid density: more columns on wide screens, fewer on phones.
    cols = Math.round(Math.min(205, Math.max(100, W / 5.4)));
    cellW = W / cols;
    cellH = cellW * 1.12;
    rows = Math.max(30, Math.floor(H / cellH));
    cellH = H / rows;
    fontPx = Math.max(7, cellW * 1.28);

    sample.width = cols;
    sample.height = rows;

    // Keep existing particles, scaled into the new size.
    if (oldW > 0 && particles.length) {
      var sx = W / oldW, sy = H / oldH;
      for (var i = 0; i < particles.length; i++) {
        particles[i].x *= sx;
        particles[i].y *= sy;
      }
    }
  }

  /* ---------------- Particles ---------------- */

  function makeParticle() {
    return {
      x: Math.random() * W,
      y: Math.random() * H,
      vx: (Math.random() - 0.5) * 6,
      vy: (Math.random() - 0.5) * 6,
      tx: W / 2,
      ty: H / 2,
      ch: "*",
      alpha: 0,
      targetAlpha: 0,
      size: 1,
      active: false,
      seed: Math.random() * Math.PI * 2
    };
  }

  function scatter() {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      p.x = Math.random() * W;
      p.y = Math.random() * H;
      p.vx = (Math.random() - 0.5) * 9;
      p.vy = (Math.random() - 0.5) * 9;
    }
  }

  /* ---------------- Demo eyes (used until video.mp4 exists) ---------------- */

  function drawDemoEyes(t) {
    var w = cols, h = rows;
    sctx.fillStyle = "#000";
    sctx.fillRect(0, 0, w, h);

    // Blink cycle: mostly open, quick close every ~3.4 seconds.
    var cycle = (t % 3.4) / 3.4;
    var blink = 0;
    if (cycle > 0.92) blink = Math.sin(((cycle - 0.92) / 0.08) * Math.PI);
    // Occasional double-blink.
    var cycle2 = (t % 11) / 11;
    if (cycle2 > 0.965) blink = Math.max(blink, Math.sin(((cycle2 - 0.965) / 0.035) * Math.PI));

    // Pupils wander like the person in the video looking around.
    var lookX = Math.sin(t * 0.55) * 0.55 + Math.sin(t * 1.7) * 0.18;
    var lookY = Math.sin(t * 0.8 + 1.3) * 0.35;
    var open = 1 - blink * 0.94;

    var eyeY = h * 0.52;
    var eyeW = w * 0.27;
    var eyeH = h * 0.34 * Math.max(0.06, open);
    var centers = [w * 0.315, w * 0.685];

    // Soft nose bridge shading between the eyes.
    var nose = sctx.createLinearGradient(w * 0.47, 0, w * 0.53, 0);
    nose.addColorStop(0, "rgba(255,255,255,0)");
    nose.addColorStop(0.5, "rgba(255,255,255,0.58)");
    nose.addColorStop(1, "rgba(255,255,255,0)");
    sctx.fillStyle = nose;
    sctx.fillRect(w * 0.47, h * 0.34, w * 0.06, h * 0.5);

    for (var e = 0; e < 2; e++) {
      var cx = centers[e];

      // Eyebrow.
      sctx.save();
      sctx.strokeStyle = "rgba(255,255,255,0.85)";
      sctx.lineWidth = Math.max(2, h * 0.045);
      sctx.lineCap = "round";
      sctx.shadowColor = "rgba(255,255,255,0.8)";
      sctx.shadowBlur = h * 0.05;
      sctx.beginPath();
      sctx.moveTo(cx - eyeW * 0.52, eyeY - eyeH * 0.95 - h * 0.05);
      sctx.quadraticCurveTo(
        cx, eyeY - eyeH * 1.25 - h * 0.08,
        cx + eyeW * 0.52, eyeY - eyeH * 0.9 - h * 0.04
      );
      sctx.stroke();
      sctx.restore();

      // Eye white (almond shape).
      sctx.save();
      sctx.beginPath();
      sctx.moveTo(cx - eyeW / 2, eyeY);
      sctx.quadraticCurveTo(cx, eyeY - eyeH, cx + eyeW / 2, eyeY);
      sctx.quadraticCurveTo(cx, eyeY + eyeH * 0.82, cx - eyeW / 2, eyeY);
      sctx.closePath();
      var grad = sctx.createRadialGradient(cx, eyeY, 2, cx, eyeY, eyeW * 0.55);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.75, "#e8e8e8");
      grad.addColorStop(1, "#9a9a9a");
      sctx.fillStyle = grad;
      sctx.shadowColor = "rgba(255,255,255,0.55)";
      sctx.shadowBlur = h * 0.06;
      sctx.fill();
      sctx.clip();

      // Iris + pupil (dark hole in the ASCII, like the video).
      var irisR = eyeH * 0.62;
      var ix = cx + lookX * eyeW * 0.16;
      var iy = eyeY + lookY * eyeH * 0.3;
      sctx.shadowBlur = 0;
      sctx.fillStyle = "#2b2b2b";
      sctx.beginPath();
      sctx.arc(ix, iy, irisR, 0, Math.PI * 2);
      sctx.fill();
      sctx.fillStyle = "#000";
      sctx.beginPath();
      sctx.arc(ix, iy, irisR * 0.55, 0, Math.PI * 2);
      sctx.fill();

      // Catch-light.
      sctx.fillStyle = "#fff";
      sctx.beginPath();
      sctx.arc(ix - irisR * 0.32, iy - irisR * 0.34, Math.max(1.2, irisR * 0.16), 0, Math.PI * 2);
      sctx.fill();

      // Upper eyelid shadow.
      var lid = sctx.createLinearGradient(0, eyeY - eyeH, 0, eyeY - eyeH * 0.25);
      lid.addColorStop(0, "rgba(0,0,0,0.55)");
      lid.addColorStop(1, "rgba(0,0,0,0)");
      sctx.fillStyle = lid;
      sctx.fillRect(cx - eyeW / 2, eyeY - eyeH, eyeW, eyeH * 0.8);
      sctx.restore();

      // Eyelash line on top of the eye.
      sctx.save();
      sctx.strokeStyle = "rgba(255,255,255,0.95)";
      sctx.lineWidth = Math.max(1.4, h * 0.022);
      sctx.lineCap = "round";
      sctx.beginPath();
      sctx.moveTo(cx - eyeW / 2, eyeY);
      sctx.quadraticCurveTo(cx, eyeY - eyeH, cx + eyeW / 2, eyeY);
      sctx.stroke();
      sctx.restore();
    }
  }

  /* ---------------- Sampling the source into targets ---------------- */

  function drawVideoCover() {
    var vw = video.videoWidth, vh = video.videoHeight;
    if (!vw || !vh) return false;
    var scale = Math.max(cols / vw, rows / vh);
    var dw = vw * scale, dh = vh * scale;
    sctx.fillStyle = "#000";
    sctx.fillRect(0, 0, cols, rows);
    sctx.drawImage(video, (cols - dw) / 2, (rows - dh) / 2, dw, dh);
    return true;
  }

  function updateTargets(t) {
    var ok = false;
    if (mode === "video" && video.readyState >= 2) ok = drawVideoCover();
    if (!ok) drawDemoEyes(t);

    var data;
    try {
      data = sctx.getImageData(0, 0, cols, rows).data;
    } catch (err) {
      return; // canvas not readable yet; keep last targets
    }

    // Collect bright cells.
    var targets = [];
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var i = (y * cols + x) * 4;
        var lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
        // Contrast curve: skin/background falls away, eye whites stay.
        var b = Math.pow(lum, 1.55);
        if (b > THRESHOLD) targets.push({ x: x, y: y, b: b });
      }
    }

    // Grow the particle pool if needed.
    var needed = Math.min(targets.length, MAX_PARTICLES);
    while (particles.length < needed) particles.push(makeParticle());

    // If there are more targets than particles, sample them evenly.
    var step = targets.length > MAX_PARTICLES ? targets.length / MAX_PARTICLES : 1;
    var count = Math.floor(targets.length / step);

    for (var p = 0; p < particles.length; p++) {
      var particle = particles[p];
      if (p < count) {
        var target = targets[Math.floor(p * step)];
        particle.tx = (target.x + 0.5) * cellW;
        particle.ty = (target.y + 0.5) * cellH;
        var rampIndex = Math.min(
          RAMP.length - 1,
          Math.floor(((target.b - THRESHOLD) / (1 - THRESHOLD)) * RAMP.length)
        );
        particle.ch = RAMP.charAt(Math.max(0, rampIndex));
        particle.targetAlpha = 0.35 + target.b * 0.65;
        particle.size = 0.75 + target.b * 0.55;
        particle.active = true;
      } else {
        particle.active = false;
        particle.targetAlpha = 0;
      }
    }
  }

  /* ---------------- Animation loop ---------------- */

  function tick(now) {
    requestAnimationFrame(tick);
    if (paused) return;
    frame++;
    var t = (now - startTime) / 1000;

    // Re-sample the source at ~30fps; physics runs every frame.
    if (frame % 2 === 0 || particles.length === 0) updateTargets(t);

    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];

      // Spring toward the target cell.
      p.vx += (p.tx - p.x) * 0.038;
      p.vy += (p.ty - p.y) * 0.038;

      // Tiny idle shimmer so the code feels alive.
      p.vx += Math.sin(t * 2.1 + p.seed) * 0.012;
      p.vy += Math.cos(t * 1.7 + p.seed) * 0.012;

      // Pointer pushes characters away; they fly back into the eyes.
      if (pointer.active) {
        var dx = p.x - pointer.x;
        var dy = p.y - pointer.y;
        var dist2 = dx * dx + dy * dy;
        if (dist2 < 110 * 110 && dist2 > 0.01) {
          var dist = Math.sqrt(dist2);
          var force = (1 - dist / 110) * 2.6;
          p.vx += (dx / dist) * force;
          p.vy += (dy / dist) * force;
        }
      }

      p.vx *= 0.84;
      p.vy *= 0.84;
      p.x += p.vx;
      p.y += p.vy;
      p.alpha += (p.targetAlpha - p.alpha) * 0.12;

      if (p.alpha < 0.02) continue;
      ctx.font = "700 " + (fontPx * p.size).toFixed(1) + "px Consolas, 'Courier New', monospace";
      ctx.fillStyle = "rgba(245,248,255," + p.alpha.toFixed(3) + ")";
      ctx.fillText(p.ch, p.x, p.y);
    }
  }

  /* ---------------- Video source handling ---------------- */

  var videoReady = false;

  function useVideo(label) {
    mode = "video";
    videoReady = true;
    var playPromise = video.play();
    if (playPromise && playPromise.catch) {
      playPromise.catch(function () {
        setStatus("Tap / click the eyes to start the video.");
      });
    }
    setStatus(label);
    scatter();
  }

  video.addEventListener("canplay", function () {
    if (!videoReady) useVideo("Playing video.mp4 as ASCII — Coding at its Peak");
  });

  video.addEventListener("error", function () {
    if (!videoReady) {
      mode = "demo";
      setStatus("video.mp4 not found yet — showing demo eyes. Upload video.mp4 next to index.html.");
    }
  }, true);

  // If video.mp4 is missing, some browsers never fire a useful error:
  // fall back to demo eyes after a short wait.
  setTimeout(function () {
    if (!videoReady && video.readyState < 2) {
      mode = "demo";
      setStatus("video.mp4 not found yet — showing demo eyes. Upload video.mp4 next to index.html.");
    }
  }, 2500);

  function loadUploadedFile(file) {
    if (!file || file.type.indexOf("video") !== 0) {
      setStatus("That file is not a video. Please choose a video file.");
      return;
    }
    var url = URL.createObjectURL(file);
    videoReady = false;
    video.src = url;
    video.load();
    video.addEventListener("canplay", function onReady() {
      video.removeEventListener("canplay", onReady);
      useVideo("Playing " + file.name + " as ASCII");
    });
  }

  fileInput.addEventListener("change", function () {
    if (fileInput.files && fileInput.files[0]) loadUploadedFile(fileInput.files[0]);
    fileInput.value = "";
  });

  /* ---------------- Controls ---------------- */

  scatterBtn.addEventListener("click", scatter);

  pauseBtn.addEventListener("click", function () {
    paused = !paused;
    pauseBtn.textContent = paused ? "Play" : "Pause";
    if (mode === "video") {
      if (paused) video.pause();
      else video.play();
    }
  });

  fullBtn.addEventListener("click", function () {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (stage.requestFullscreen) stage.requestFullscreen();
  });

  stage.addEventListener("click", function () {
    if (mode === "video" && video.paused && !paused) video.play();
  });

  /* ---------------- Pointer + drag & drop ---------------- */

  function setPointer(event) {
    var rect = stage.getBoundingClientRect();
    var point = event.touches ? event.touches[0] : event;
    pointer.x = point.clientX - rect.left;
    pointer.y = point.clientY - rect.top;
    pointer.active = true;
  }

  stage.addEventListener("mousemove", setPointer);
  stage.addEventListener("mouseleave", function () { pointer.active = false; });
  stage.addEventListener("touchstart", setPointer, { passive: true });
  stage.addEventListener("touchmove", setPointer, { passive: true });
  stage.addEventListener("touchend", function () { pointer.active = false; });

  ["dragenter", "dragover"].forEach(function (name) {
    stage.addEventListener(name, function (event) {
      event.preventDefault();
      stage.classList.add("dragging");
    });
  });
  ["dragleave", "drop"].forEach(function (name) {
    stage.addEventListener(name, function (event) {
      event.preventDefault();
      stage.classList.remove("dragging");
    });
  });
  stage.addEventListener("drop", function (event) {
    var file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    if (file) loadUploadedFile(file);
  });

  /* ---------------- Start ---------------- */

  var resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  });
  document.addEventListener("fullscreenchange", function () {
    setTimeout(resize, 80);
  });

  resize();
  setStatus("Loading…");
  requestAnimationFrame(tick);
})();
