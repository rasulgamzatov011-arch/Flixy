const root = document.documentElement;
const motion = matchMedia("(prefers-reduced-motion: no-preference)");
const opening = document.querySelector(".opening");
const title = document.querySelector(".opening-title");
const openingAction = document.querySelector(".opening-action");
const dock = document.querySelector(".dock");
const dockBrand = document.querySelector(".dock-brand");
const dockAction = dock.querySelector(".dock-download");
const dockStart = 28;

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
  if (dockLanded && y < dockStart + distance - 22) dockLanded = false;
  const target = animate ? (dockLanded ? 1 : clamp((y - dockStart) / distance)) : Number(y > 37);
  const heroHasPassed = y > openingHeight;
  opening.classList.toggle("is-offscreen", heroHasPassed);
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
  const activeElement = document.activeElement;
  openingAction.inert = animate && progress >= .72;
  dock.classList.toggle("is-visible", progress > .09);
  dock.classList.toggle("is-ready", settled);
  dock.classList.toggle("is-actionable", actionable);
  dock.inert = !actionable;
  dockBrand.inert = !settled;
  dock.style.setProperty("--dock-alpha", smoothstep(.09, .64, progress));
  dock.style.setProperty("--dock-action-alpha", smoothstep(.24, .77, progress));
  if (!actionable && dock.contains(activeElement)) openingAction.focus({preventScroll: true});
  else if (activeElement === openingAction && openingAction.inert) dockAction.focus({preventScroll: true});

  if (!animate) return;
  opening.style.setProperty("--subtitle-alpha", 1 - smoothstep(.03, .72, progress));

  const eased = smoothstep(0, 1, progress);
  const lift = (distance + dockStart) * progress * (1 - eased);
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
  lastProgress = -1;
  requestDockFrame();
}

function updateMotion() {
  dockLanded = false;
  dockProgress = null;
  root.classList.toggle("motion", motion.matches);
  measure();
}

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
        letter.style.setProperty("--arrival-delay", Math.min(150, order * 10) + "ms");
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
  for (const element of document.querySelectorAll(".story-copy, .story-field, .benefit-stage, .repository-copy, .repository-action, .network-art")) {
    element.classList.add("arrival-block");
    arrivals.observe(element);
  }
  arrivals.observe(document.querySelector(".download"));
}

const benefitStage = document.querySelector(".benefit-stage");
const benefitList = benefitStage.querySelector(".benefits");
const benefitItems = Array.from(benefitList.children, lane => ({
  card: lane.querySelector(".benefit-card"),
  tab: lane.querySelector(".benefit-tab"),
  button: lane.querySelector(".benefit-toggle"),
  body: lane.querySelector(".benefit-body")
}));
let openBenefit = null;
let dismissedHoverCard = null;

function setCardExpanded(item, expanded) {
  item.card.classList.toggle("is-open", expanded);
  item.button.setAttribute("aria-expanded", String(expanded));
  item.body.setAttribute("aria-hidden", String(!expanded));
}

function showCard(item, input = "press") {
  const previous = openBenefit?.item;
  if ((!item && !previous) || (previous === item && openBenefit.input === input)) return;
  benefitStage.classList.toggle("is-keyboard", input === "keyboard");
  if (previous && previous !== item) setCardExpanded(previous, false);
  openBenefit = item ? {item, input} : null;
  if (item) setCardExpanded(item, true);
}

for (const item of benefitItems) {
  setCardExpanded(item, false);
  item.button.addEventListener("click", (event) => {
    const alreadyOpen = openBenefit?.item === item;
    if (event.pointerType === "mouse" && alreadyOpen && openBenefit.input === "hover") return;
    showCard(alreadyOpen ? null : item, event.detail === 0 ? "keyboard" : "press");
  });
}
benefitStage.classList.add("is-ready");
benefitStage.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse") return;

  // The trigger row stays in place while the cards slide out of it.
  const rowBottom = benefitList.getBoundingClientRect().bottom;
  const x = event.clientX;
  const y = event.clientY;
  const item = benefitItems.find(candidate => {
    const {left, right, height} = candidate.tab.getBoundingClientRect();
    return x >= left && x < right && y >= rowBottom - height && y < rowBottom;
  });
  if (item && dismissedHoverCard === item) return;
  dismissedHoverCard = null;
  if (item) {
    showCard(item, "hover");
    return;
  }
  if (openBenefit?.input !== "hover") return;

  const {tab, card, body} = openBenefit.item;
  const {left, right} = tab.getBoundingClientRect();
  const cardTop = card.getBoundingClientRect().top;
  const inOpenColumn = x >= left && x < right && y >= cardTop && y < rowBottom;
  if (!inOpenColumn && !body.contains(event.target)) showCard(null);
}, {passive: true});
benefitStage.addEventListener("pointerleave", (event) => {
  if (event.pointerType !== "mouse") return;
  dismissedHoverCard = null;
  if (openBenefit?.input === "hover") showCard(null);
});
document.addEventListener("click", (event) => {
  if (openBenefit && !openBenefit.item.card.contains(event.target)) showCard(null);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && openBenefit) {
    dismissedHoverCard = openBenefit.input === "hover" ? openBenefit.item : null;
    showCard(null, "keyboard");
    event.preventDefault();
  }
});
const lens = document.querySelector(".lens-canvas");
const lensField = lens.closest(".story-field");
const ink = lens.getContext("2d");
const drawing = document.createElement("canvas");
const pose = {x: .5, y: .5, strength: 0};
const targetPose = {...pose};
let lensWidth = 0;
let lensHeight = 0;
let lensFrame = 0;
let lensTime = 0;
let lensContact = null;

function drawCircuit() {
  const plate = drawing.getContext("2d");
  const scale = Math.min(lensWidth / 520, lensHeight / 320);
  plate.setTransform(drawing.width / lensWidth, 0, 0, drawing.height / lensHeight, 0, 0);
  plate.translate(lensWidth / 2, lensHeight / 2 + 5);
  plate.scale(scale, scale);
  plate.lineCap = "round";
  plate.lineJoin = "round";

  function line(points, color, width = 1.2, fill) {
    plate.beginPath();
    points.forEach(([x, y], index) => {
      if (index === 0) plate.moveTo(x, y);
      else plate.lineTo(x, y);
    });
    if (fill) {
      plate.closePath();
      plate.fillStyle = fill;
      plate.fill();
    }
    plate.strokeStyle = color;
    plate.lineWidth = width;
    plate.stroke();
  }

  const tracks = [
    [[-99,-46],[-136,-67],[-190,-67],[-225,-85]],
    [[-129,-30],[-163,-48],[-215,-48]],
    [[-143,-13],[-185,9],[-231,9]],
    [[-111,8],[-157,33],[-202,33],[-228,47]],
    [[-72,28],[-127,61],[-176,61],[-205,77]],
    [[97,-48],[139,-72],[187,-72],[214,-86]],
    [[129,-31],[167,-53],[218,-53]],
    [[141,-6],[174,12],[228,12]],
    [[109,15],[159,42],[201,42],[229,56]],
    [[71,36],[119,65],[181,65],[207,79]]
  ];
  for (const points of tracks) {
    line(points, "#b36e8b91");
    const [x, y] = points[points.length - 1];
    plate.beginPath();
    plate.arc(x, y, 3.2, 0, Math.PI * 2);
    plate.strokeStyle = "#d99cb6a6";
    plate.stroke();
  }

  line([[0,-92],[152,-10],[152,7],[0,90],[-152,7],[-152,-10]], "#86556d", 1.2, "#1c1420");
  line([[-152,-10],[0,73],[152,-10]], "#d88eae8c", 1.2);
  line([[0,73],[0,90]], "#c581a16b");

  const glass = plate.createLinearGradient(-96, -76, 84, 68);
  glass.addColorStop(0, "#784157");
  glass.addColorStop(.56, "#4a283b");
  glass.addColorStop(1, "#281e2a");
  line([[0,-92],[152,-10],[0,73],[-152,-10]], "#e5a1bbbc", 1.3, glass);
  line([[-152,-10],[0,-92],[152,-10]], "#ffe0e9a1", 1);
  line([[0,-72],[116,-10],[0,52],[-116,-10]], "#d4acc579", 1, "#251a26");
  const die = plate.createLinearGradient(0, -56, 50, 32);
  die.addColorStop(0, "#76425d");
  die.addColorStop(1, "#3c263d");
  line([[0,-53],[79,-10],[0,33],[-79,-10]], "#eaaac4a6", 1.1, die);
  for (let offset = -32; offset <= 32; offset += 8) {
    const run = 39 - Math.abs(offset) * .72;
    line([[offset - run, -8 + run * .54],[offset + run, -8 - run * .54]], "#ecbacf65", 1);
  }
}

function drawLens() {
  ink.clearRect(0, 0, lensWidth, lensHeight);
  ink.drawImage(drawing, 0, 0, lensWidth, lensHeight);
  if (pose.strength <= 0) return;

  const x = pose.x * lensWidth;
  const y = pose.y * lensHeight;
  const radius = Math.min(lensWidth * .185, lensHeight * .3) * (.7 + .3 * pose.strength);
  const zoom = 1 + .57 * pose.strength;
  ink.save();
  ink.beginPath();
  ink.arc(x, y, radius, 0, Math.PI * 2);
  ink.clip();
  ink.globalAlpha = pose.strength * .91;
  ink.fillStyle = "#221321";
  ink.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ink.globalAlpha = pose.strength;
  ink.drawImage(drawing, x * (1 - zoom), y * (1 - zoom), lensWidth * zoom, lensHeight * zoom);
  const sheen = ink.createLinearGradient(x - radius, y - radius, x + radius, y + radius);
  sheen.addColorStop(0, "#fbbed94d");
  sheen.addColorStop(.42, "#c978a218");
  sheen.addColorStop(1, "#5d234712");
  ink.fillStyle = sheen;
  ink.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ink.restore();
  ink.save();
  ink.globalAlpha = pose.strength;
  ink.strokeStyle = "#f4c2d8df";
  ink.lineWidth = 1.25;
  ink.beginPath();
  ink.arc(x, y, radius, 0, Math.PI * 2);
  ink.stroke();
  ink.restore();
}


function sizeLens() {
  const bounds = lens.getBoundingClientRect();
  if (!ink || !bounds.width || !bounds.height) return;
  lensWidth = bounds.width;
  lensHeight = bounds.height;
  const density = Math.min(devicePixelRatio || 1, 2);
  lens.width = Math.round(lensWidth * density);
  lens.height = Math.round(lensHeight * density);
  ink.setTransform(lens.width / lensWidth, 0, 0, lens.height / lensHeight, 0, 0);
  drawing.width = lens.width;
  drawing.height = lens.height;
  drawCircuit();
  drawLens();
}

function animateLens(time) {
  lensFrame = 0;
  const elapsed = lensTime ? Math.min(time - lensTime, 48) : 16;
  const ease = 1 - Math.exp(-elapsed / 63);
  if (lensContact !== null) {
    pose.x = targetPose.x;
    pose.y = targetPose.y;
  }
  for (const key of ["x", "y", "strength"]) {
    pose[key] += (targetPose[key] - pose[key]) * ease;
  }
  const moving = Math.max(
    Math.abs(targetPose.x - pose.x),
    Math.abs(targetPose.y - pose.y),
    Math.abs(targetPose.strength - pose.strength)
  ) > .002;
  if (!moving) Object.assign(pose, targetPose);
  drawLens();
  lensTime = moving ? time : 0;
  if (moving) lensFrame = requestAnimationFrame(animateLens);
}

function requestLensFrame() {
  if (ink && lensWidth && !lensFrame) lensFrame = requestAnimationFrame(animateLens);
}

function trackLens(event) {
  if (!motion.matches || (event.pointerType !== "mouse" && event.pointerId !== lensContact)) return;
  const bounds = lens.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  targetPose.x = clamp((event.clientX - bounds.left) / bounds.width);
  targetPose.y = clamp((event.clientY - bounds.top) / bounds.height);
  targetPose.strength = 1;
  requestLensFrame();
}

function releaseLens() {
  const captured = lensContact;
  lensContact = null;
  if (captured !== null && lensField.hasPointerCapture(captured)) lensField.releasePointerCapture(captured);
  targetPose.strength = 0;
  requestLensFrame();
}

lensField.addEventListener("pointerdown", (event) => {
  if (!motion.matches || event.pointerType === "mouse" || !event.isPrimary) return;
  lensContact = event.pointerId;
  lensField.setPointerCapture(lensContact);
  trackLens(event);
}, {passive: true});
lensField.addEventListener("pointerenter", trackLens, {passive: true});
lensField.addEventListener("pointermove", trackLens, {passive: true});
lensField.addEventListener("pointerleave", (event) => {
  if (event.pointerType === "mouse") releaseLens();
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  lensField.addEventListener(type, (event) => {
    if (event.pointerId === lensContact) releaseLens();
  });
}
function resetLens() {
  releaseLens();
  if (lensFrame) cancelAnimationFrame(lensFrame);
  lensFrame = 0;
  lensTime = 0;
  Object.assign(pose, targetPose);
  if (ink && lensWidth) drawLens();
}
sizeLens();
if ("ResizeObserver" in window) new ResizeObserver(sizeLens).observe(lens);
else window.addEventListener("resize", sizeLens, {passive: true});

const storyShell = document.querySelector(".story-shell");
const storyGlow = storyShell.querySelector(".story-glow");
let glowFrame = 0;
let glowPoint;

function trackGlow(event) {
  if (!motion.matches || event.pointerType !== "mouse") return;
  glowPoint = {x: event.clientX, y: event.clientY};
  if (glowFrame) return;
  glowFrame = requestAnimationFrame(() => {
    glowFrame = 0;
    const bounds = storyShell.getBoundingClientRect();
    storyGlow.style.transform = "translate3d(" + (glowPoint.x - bounds.left) + "px," +
      (glowPoint.y - bounds.top) + "px,0) translate(-50%,-50%)";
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
motion.addEventListener("change", () => {
  updateMotion();
  if (!motion.matches) {
    resetLens();
    hideGlow();
  }
});
window.addEventListener("scroll", requestDockFrame, {passive:true});
window.addEventListener("resize", measure, {passive:true});
updateMotion();
document.fonts?.ready.then(measure);
