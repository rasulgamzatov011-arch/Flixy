const root = document.documentElement;
const motion = matchMedia("(prefers-reduced-motion: no-preference)");
const opening = document.querySelector(".opening");
const title = document.querySelector(".opening-title");
const openingAction = document.querySelector(".opening-action");
const dock = document.querySelector(".dock");
const dockBrand = document.querySelector(".dock-brand");
const wordmarkFrame = document.querySelector(".wordmark-frame");
const wordmark = document.querySelector(".wordmark");

let scrollFrame = 0;
let distance = 1;
let openingHeight = 0;
let flight = {x:0,y:0,scaleX:1,scaleY:1};
let dockProgress = null;
let dockLanded = false;
let lastProgress = -1;
let lastDockTime = 0;

function clamp(value) {
  return Math.max(0, Math.min(1, value));
}

function smoothstep(start, end, value) {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
}

function renderDock(time) {
  scrollFrame = 0;
  const animate = motion.matches;
  const y = scrollY;
  if (dockLanded && y < distance - 19) dockLanded = false;
  const target = animate ? (dockLanded ? 1 : clamp((y - 3) / distance)) : Number(y > 37);
  const heroHasPassed = y > openingHeight;
  if (!animate || dockProgress === null || heroHasPassed || Math.abs(target - dockProgress) < .002) {
    dockProgress = target;
  } else {
    const elapsed = Math.min(time - lastDockTime, 32);
    dockProgress += (target - dockProgress) * (1 - Math.exp(-elapsed / 48));
    requestDockFrame();
  }
  lastDockTime = time;
  const progress = dockProgress;
  if (progress === lastProgress) return;
  lastProgress = progress;

  const settled = progress === 1;
  if (settled && animate) dockLanded = true;
  const actionable = progress >= .54;
  dock.classList.toggle("is-visible", progress > .09);
  dock.classList.toggle("is-ready", settled);
  dock.classList.toggle("is-actionable", actionable);
  dock.inert = !actionable;
  dockBrand.inert = !settled;
  openingAction.inert = animate && progress >= .72;
  dock.style.setProperty("--dock-alpha", smoothstep(.09, .64, progress));
  dock.style.setProperty("--dock-action-alpha", smoothstep(.24, .77, progress));

  if (!animate) return;
  opening.style.setProperty("--subtitle-alpha", 1 - smoothstep(.03, .72, progress));

  const eased = smoothstep(0, 1, progress);
  const lift = (distance + 3) * progress * (1 - eased);
  title.style.setProperty("--title-x", flight.x * eased + "px");
  title.style.setProperty("--title-y", flight.y * eased - lift + "px");
  title.style.setProperty("--title-scale-x", 1 + (flight.scaleX - 1) * eased);
  title.style.setProperty("--title-scale-y", 1 + (flight.scaleY - 1) * eased);
}

function requestDockFrame() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(renderDock);
}

function measure() {
  const titleStyle = getComputedStyle(title);
  const titleWidth = parseFloat(titleStyle.width) || title.offsetWidth;
  const titleHeight = parseFloat(titleStyle.height) || title.offsetHeight;
  const titleCenterY = parseFloat(titleStyle.top) + titleHeight / 2;
  const source = opening.getBoundingClientRect();
  openingHeight = source.height;
  const destination = dockBrand.getBoundingClientRect();
  flight = {
    x:destination.left + destination.width / 2 - (source.left + source.right) / 2,
    y:destination.top + destination.height / 2 - titleCenterY,
    scaleX:destination.width / titleWidth,
    scaleY:destination.height / titleHeight
  };
  distance = Math.max(130, Math.min(320, -flight.y * 1.13));
  if (wordmark.offsetWidth) {
    wordmark.style.setProperty("--word-scale", wordmarkFrame.clientWidth * 1.055 / wordmark.offsetWidth);
  }
  lastProgress = -1;
  requestDockFrame();
}


function updateMotion() {
  dockLanded = false;
  dockProgress = null;
  root.classList.toggle("motion", motion.matches);
  measure();
}

updateMotion();
document.fonts?.ready.then(measure);
window.addEventListener("scroll", requestDockFrame, {passive:true});
window.addEventListener("resize", measure, {passive:true});
motion.addEventListener("change", updateMotion);

function prepareHeading(heading) {
  const label = heading.innerText.replace(/\s+/g, " ").trim();
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);

  let order = 0;
  for (const text of textNodes) {
    const fragment = document.createDocumentFragment();
    for (const token of text.data.split(/(\s+)/)) {
      if (!token || /^\s+$/.test(token)) {
        fragment.append(token);
        continue;
      }
      const word = document.createElement("span");
      word.className = "arrival-word";
      for (const character of token) {
        const letter = document.createElement("span");
        letter.className = "arrival-letter arrival-piece";
        letter.textContent = character;
        letter.style.setProperty("--arrival-delay", Math.min(215, order * 20) + "ms");
        order += 1;
        word.append(letter);
      }
      word.setAttribute("aria-hidden", "true");
      fragment.append(word);
    }
    text.replaceWith(fragment);
  }
  heading.setAttribute("aria-label", label);
  heading.classList.add("arrival-heading");
}

if ("IntersectionObserver" in window) {
  const arrivals = new IntersectionObserver((entries) => {
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting) continue;
      target.classList.add("in-view");
      arrivals.unobserve(target);
    }
  }, {threshold:.12});

  const benefitsHeading = document.querySelector("#how-title");
  prepareHeading(benefitsHeading);
  arrivals.observe(benefitsHeading);
  for (const element of document.querySelectorAll(".story-copy, .story-field, .benefits li, #download-title, .platform")) {
    element.classList.add("arrival-block");
    arrivals.observe(element);
  }
  arrivals.observe(wordmarkFrame);
} else wordmarkFrame.classList.add("in-view");

const fiber = document.querySelector(".fiber-canvas");
const ink = fiber.getContext("2d");
const finePointer = matchMedia("(any-hover: hover) and (any-pointer: fine)");
const pose = {x: .5, y: .5, strength: 0};
const targetPose = {...pose};
let fiberWidth = 0;
let fiberHeight = 0;
let fiberFrame = 0;
let fiberTime = 0;
let fiberContact = null;

function drawFiber() {
  ink.clearRect(0, 0, fiberWidth, fiberHeight);
  const gradient = ink.createLinearGradient(0, 0, fiberWidth, 0);
  gradient.addColorStop(0, "#53283900");
  gradient.addColorStop(.19, "#9e4b66");
  gradient.addColorStop(.55, "#f1afbf");
  gradient.addColorStop(.83, "#bd5d7c");
  gradient.addColorStop(1, "#70334900");

  const strandCount = fiberWidth < 360 ? 13 : 19;
  const steps = 64;
  ink.strokeStyle = gradient;
  for (let strand = 0; strand < strandCount; strand += 1) {
    const offset = strand / (strandCount - 1) * 2 - 1;
    const center = 1 - Math.abs(offset);
    ink.lineWidth = .75 + center * .5;
    ink.globalAlpha = .4 + center * .52;
    ink.beginPath();
    for (let point = 0; point <= steps; point += 1) {
      const x = point / steps;
      const belly = Math.sin(x * Math.PI);
      const wave = .54 + .14 * Math.sin(x * Math.PI * 2 - .47) - x * .08;
      const spread = .024 + .13 * belly;
      const focus = Math.exp(-Math.pow((x - pose.x) * 4, 2));
      const pull = (.075 + (pose.y - .5) * .54 - offset * .09) * focus * belly * pose.strength;
      const y = wave + offset * spread + pull;
      if (point === 0) ink.moveTo(0, y * fiberHeight);
      else ink.lineTo(x * fiberWidth, y * fiberHeight);
    }
    ink.stroke();
  }
  ink.globalAlpha = 1;
}

function sizeFiber() {
  const bounds = fiber.getBoundingClientRect();
  if (!ink || !bounds.width || !bounds.height) return;
  fiberWidth = bounds.width;
  fiberHeight = bounds.height;
  const density = Math.min(devicePixelRatio || 1, 2);
  fiber.width = Math.round(fiberWidth * density);
  fiber.height = Math.round(fiberHeight * density);
  ink.setTransform(fiber.width / fiberWidth, 0, 0, fiber.height / fiberHeight, 0, 0);
  drawFiber();
}

function animateFiber(time) {
  fiberFrame = 0;
  const elapsed = fiberTime ? Math.min(time - fiberTime, 48) : 16;
  const ease = 1 - Math.exp(-elapsed / 63);
  for (const key of ["x", "y", "strength"]) {
    pose[key] += (targetPose[key] - pose[key]) * ease;
  }
  const moving = Math.max(
    Math.abs(targetPose.x - pose.x),
    Math.abs(targetPose.y - pose.y),
    Math.abs(targetPose.strength - pose.strength)
  ) > .002;
  if (!moving) Object.assign(pose, targetPose);
  drawFiber();
  fiberTime = moving ? time : 0;
  if (moving) fiberFrame = requestAnimationFrame(animateFiber);
}

function requestFiberFrame() {
  if (ink && fiberWidth && !fiberFrame) fiberFrame = requestAnimationFrame(animateFiber);
}

function trackFiber(event) {
  if (!motion.matches) return;
  if (event.pointerType === "mouse" ? !finePointer.matches : event.pointerId !== fiberContact) return;
  const bounds = fiber.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  targetPose.x = clamp((event.clientX - bounds.left) / bounds.width);
  targetPose.y = clamp((event.clientY - bounds.top) / bounds.height);
  targetPose.strength = 1;
  requestFiberFrame();
}

function releaseFiber() {
  const captured = fiberContact;
  fiberContact = null;
  if (captured !== null && fiber.hasPointerCapture(captured)) fiber.releasePointerCapture(captured);
  targetPose.strength = 0;
  requestFiberFrame();
}

fiber.addEventListener("pointerdown", (event) => {
  if (!motion.matches || event.pointerType === "mouse" || !event.isPrimary) return;
  fiberContact = event.pointerId;
  fiber.setPointerCapture(fiberContact);
  trackFiber(event);
}, {passive: true});
fiber.addEventListener("pointerenter", trackFiber, {passive: true});
fiber.addEventListener("pointermove", trackFiber, {passive: true});
fiber.addEventListener("pointerleave", (event) => {
  if (event.pointerType === "mouse") releaseFiber();
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  fiber.addEventListener(type, (event) => {
    if (event.pointerId === fiberContact) releaseFiber();
  });
}
motion.addEventListener("change", () => {
  releaseFiber();
  if (fiberFrame) cancelAnimationFrame(fiberFrame);
  fiberFrame = 0;
  fiberTime = 0;
  Object.assign(pose, targetPose);
  if (ink && fiberWidth) drawFiber();
});
finePointer.addEventListener("change", releaseFiber);
sizeFiber();
if ("ResizeObserver" in window) new ResizeObserver(sizeFiber).observe(fiber);
else window.addEventListener("resize", sizeFiber, {passive: true});

const storyShell = document.querySelector(".story-shell");
const storyGlow = storyShell.querySelector(".story-glow");
let glowFrame = 0;
let glowPoint;

function trackGlow(event) {
  if (!motion.matches || !finePointer.matches || event.pointerType !== "mouse") return;
  glowPoint = {x: event.clientX, y: event.clientY};
  if (glowFrame) return;
  glowFrame = requestAnimationFrame(() => {
    glowFrame = 0;
    const bounds = storyShell.getBoundingClientRect();
    storyGlow.style.setProperty("--glow-x", (glowPoint.x - bounds.left) + "px");
    storyGlow.style.setProperty("--glow-y", (glowPoint.y - bounds.top) + "px");
    storyShell.classList.add("is-lit");
  });
}

function hideGlow() {
  if (glowFrame) cancelAnimationFrame(glowFrame);
  glowFrame = 0;
  storyShell.classList.remove("is-lit");
}

storyShell.addEventListener("pointermove", trackGlow, {passive: true});
storyShell.addEventListener("pointerleave", hideGlow);
motion.addEventListener("change", hideGlow);
finePointer.addEventListener("change", hideGlow);
