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
  for (const element of document.querySelectorAll(".story-copy, .story-field, .benefit-stage, #download-title, .platform")) {
    element.classList.add("arrival-block");
    arrivals.observe(element);
  }
  arrivals.observe(wordmarkFrame);
} else wordmarkFrame.classList.add("in-view");

const benefitStage = document.querySelector(".benefit-stage");
const desktopBenefits = matchMedia("(min-width: 721px)");
let openCard = null;
let openedByMouse = false;

function setCardExpanded(item, expanded) {
  item.card.classList.toggle("is-open", expanded);
  item.button.setAttribute("aria-expanded", String(expanded));
  item.body.setAttribute("aria-hidden", String(!expanded));
}

function showCard(item, mouse = false) {
  if (openCard === item && openedByMouse === mouse) return;
  if (openCard && openCard !== item) setCardExpanded(openCard, false);
  openCard = item;
  openedByMouse = mouse;
  if (item) setCardExpanded(item, true);
}

for (const lane of benefitStage.querySelectorAll(".benefits > li")) {
  const item = {
    card: lane.querySelector(".benefit-card"),
    button: lane.querySelector(".benefit-toggle"),
    body: lane.querySelector(".benefit-body")
  };
  setCardExpanded(item, false);
  lane.addEventListener("pointerover", (event) => {
    if (desktopBenefits.matches && event.pointerType === "mouse" && item.button.contains(event.target)) {
      showCard(item, true);
    }
  });
  lane.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse" && openedByMouse && openCard === item) showCard(null);
  });
  item.button.addEventListener("click", (event) => {
    if (event.pointerType === "mouse" && openCard === item && openedByMouse) return;
    showCard(openCard === item ? null : item);
  });
}
benefitStage.classList.add("is-ready");
benefitStage.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && openCard) {
    showCard(null);
    event.preventDefault();
  }
});
desktopBenefits.addEventListener("change", () => showCard(null));

const magnet = document.querySelector(".magnet-canvas");
const ink = magnet.getContext("2d");
const finePointer = matchMedia("(any-hover: hover) and (any-pointer: fine)");
const pose = {x: .5, y: .5, strength: 0};
const targetPose = {...pose};
let magnetWidth = 0;
let magnetHeight = 0;
let magnetFrame = 0;
let magnetTime = 0;
let magnetContact = null;

function drawMagnet() {
  ink.clearRect(0, 0, magnetWidth, magnetHeight);
  const columns = magnetWidth < 370 ? 17 : 23;
  const rows = 13;
  const spacing = magnetWidth / columns;
  const pointerX = pose.x * magnetWidth;
  const pointerY = pose.y * magnetHeight;
  const radius = Math.min(magnetWidth * .37, 156);
  ink.lineCap = "round";

  for (let row = 0; row < rows; row += 1) {
    const y = (.5 + row) / rows;
    for (let column = 0; column < columns; column += 1) {
      const x = (column + (row % 2 ? .74 : .26)) / columns;
      const edge = Math.hypot((x - .5) / .49, (y - .5) / .47);
      const visibility = 1 - smoothstep(.52, 1, edge);
      if (visibility <= 0) continue;

      const px = x * magnetWidth;
      const py = y * magnetHeight;
      const distance = Math.hypot(pointerX - px, pointerY - py);
      const influence = (1 - smoothstep(0, radius, distance)) * pose.strength;
      const restingAngle = (x - .5) * 2.05 + Math.sin(y * Math.PI * 2) * .3 - .43;
      const delta = Math.atan2(pointerY - py, pointerX - px) - restingAngle;
      const turn = Math.atan2(Math.sin(2 * delta), Math.cos(2 * delta)) / 2;
      const angle = restingAngle + turn * influence;
      const half = spacing * (.23 + influence * .19);
      const dx = Math.cos(angle) * half;
      const dy = Math.sin(angle) * half;

      ink.lineWidth = 1.05 + influence * .9;
      ink.globalAlpha = visibility * (.47 + influence * .5);
      ink.strokeStyle = influence > .62 ? "#f6cedb" : "#da8da8";
      ink.beginPath();
      ink.moveTo(px - dx, py - dy);
      ink.lineTo(px + dx, py + dy);
      ink.stroke();
    }
  }
  ink.globalAlpha = 1;
}


function sizeMagnet() {
  const bounds = magnet.getBoundingClientRect();
  if (!ink || !bounds.width || !bounds.height) return;
  magnetWidth = bounds.width;
  magnetHeight = bounds.height;
  const density = Math.min(devicePixelRatio || 1, 2);
  magnet.width = Math.round(magnetWidth * density);
  magnet.height = Math.round(magnetHeight * density);
  ink.setTransform(magnet.width / magnetWidth, 0, 0, magnet.height / magnetHeight, 0, 0);
  drawMagnet();
}

function animateMagnet(time) {
  magnetFrame = 0;
  const elapsed = magnetTime ? Math.min(time - magnetTime, 48) : 16;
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
  drawMagnet();
  magnetTime = moving ? time : 0;
  if (moving) magnetFrame = requestAnimationFrame(animateMagnet);
}

function requestMagnetFrame() {
  if (ink && magnetWidth && !magnetFrame) magnetFrame = requestAnimationFrame(animateMagnet);
}

function trackMagnet(event) {
  if (!motion.matches) return;
  if (event.pointerType === "mouse" ? !finePointer.matches : event.pointerId !== magnetContact) return;
  const bounds = magnet.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  targetPose.x = clamp((event.clientX - bounds.left) / bounds.width);
  targetPose.y = clamp((event.clientY - bounds.top) / bounds.height);
  targetPose.strength = 1;
  requestMagnetFrame();
}

function releaseMagnet() {
  const captured = magnetContact;
  magnetContact = null;
  if (captured !== null && magnet.hasPointerCapture(captured)) magnet.releasePointerCapture(captured);
  targetPose.strength = 0;
  requestMagnetFrame();
}

magnet.addEventListener("pointerdown", (event) => {
  if (!motion.matches || event.pointerType === "mouse" || !event.isPrimary) return;
  magnetContact = event.pointerId;
  magnet.setPointerCapture(magnetContact);
  trackMagnet(event);
}, {passive: true});
magnet.addEventListener("pointerenter", trackMagnet, {passive: true});
magnet.addEventListener("pointermove", trackMagnet, {passive: true});
magnet.addEventListener("pointerleave", (event) => {
  if (event.pointerType === "mouse") releaseMagnet();
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  magnet.addEventListener(type, (event) => {
    if (event.pointerId === magnetContact) releaseMagnet();
  });
}
motion.addEventListener("change", () => {
  releaseMagnet();
  if (magnetFrame) cancelAnimationFrame(magnetFrame);
  magnetFrame = 0;
  magnetTime = 0;
  Object.assign(pose, targetPose);
  if (ink && magnetWidth) drawMagnet();
});
finePointer.addEventListener("change", releaseMagnet);
sizeMagnet();
if ("ResizeObserver" in window) new ResizeObserver(sizeMagnet).observe(magnet);
else window.addEventListener("resize", sizeMagnet, {passive: true});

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
