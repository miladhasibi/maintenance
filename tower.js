// Fetch the view after the game code, keeping the requests sequential.
const response = await fetch('/tower.html', { priority: 'low', mode: 'same-origin' });
if (!response.ok) throw new Error(`Game view returned ${response.status}`);

const view = document.createElement('template');
view.innerHTML = await response.text();
if (!view.content.querySelector('#tower')) throw new Error('Missing game view');
document.querySelector('main').append(view.content);

const byId = id => document.getElementById(id);
const game = byId('tower');
const hoist = byId('hoist');
const block = byId('block');
const levels = byId('levels');
const debris = byId('debris');
const guide = byId('guide');
const points = byId('points');
const number = new Intl.NumberFormat('fa-IR').format;
const recordKey = 'maintenance.tower.best';
const width = 160, height = 50, ground = 350;
const colors = ['#ff9362', '#ffbf50', '#71d6bb', '#82bbff', '#ffa495'];

let best = 0;
try {
  best = Number(localStorage.getItem(recordKey)) || 0;
} catch {} // Storage can be disabled in private browsing.
byId('best').textContent = number(best);

// A nested SVG clips the windows without stretching them as the tower narrows.
function floor(w, crop = (width - w) / 2) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', w);
  svg.setAttribute('height', height);
  svg.setAttribute('color', colors[count % colors.length]);
  svg.innerHTML = `
    <use href="#floor" x="${-crop}"/>
    <rect x="1.4" y="1.4" width="${Math.max(0, w - 2.8)}" height="47.2" rx="3"
          fill="none" stroke="#20232b" stroke-width="2.8"/>`;
  return svg;
}

function move(node, x, y, angle = 0) {
  node.setAttribute('transform', `translate(${x} ${y}) rotate(${angle})`);
}

let state, elapsed, phase, count, score, newRecord;
let left, size, x, y, offcut, lastTime, frame;

// Once the first floor lands, the camera keeps the roof at a fixed height.
const roof = () => count ? ground - height : ground;

function start() {
  count = score = elapsed = 0;
  newRecord = false;
  phase = -0.8;
  left = (400 - width) / 2;
  size = width;
  levels.replaceChildren();
  debris.replaceChildren();
  points.textContent = '';
  move(byId('building'), 0, 0);
  move(byId('city'), 0, 0);
  byId('score').textContent = number(0);
  game.classList.remove('over');
  game.setAttribute('aria-label', 'برج‌ساز، رها کردن بلوک');
  prepare();
  swing();
  resume();
}

function prepare() {
  state = 'swing';
  block.replaceChildren(floor(size));
  const span = size * 0.36;
  byId('sling').setAttribute('d', `M-${span} 48L0 14 ${span} 48`);
}

function swing() {
  const angle = 0.95 * Math.sin(phase);
  const cx = 200 + 136 * Math.sin(angle);
  const cy = 14 + 136 * Math.cos(angle);
  byId('cable').setAttribute('d', `M200 14L${cx} ${cy}`);
  move(hoist, cx, cy);
  if (state !== 'swing') return;
  x = cx - size / 2;
  y = cy + 48;
  move(block, x, y);
  guide.setAttribute('d', `M${cx} ${y + height + 6}V${roof() - 5}`);
}

function release() {
  if (state === 'over') return start();
  if (state !== 'swing') return;
  state = 'drop';
  elapsed = 0;
  guide.removeAttribute('d');
}

function land() {
  const offset = Math.round(x - left);
  if (Math.abs(offset) >= size) {
    state = 'miss';
    return;
  }

  // The two pieces share the original facade at the instant of impact.
  const perfect = Math.abs(offset) <= 7;
  const cut = perfect ? 0 : Math.abs(offset);
  const crop = (width - size) / 2;
  const kept = floor(size - cut, crop + (offset < 0 ? cut : 0));
  kept.setAttribute('y', ground - (count + 1) * height);
  if (cut) {
    const right = offset > 0;
    const piece = floor(cut, crop + (right ? size - cut : 0));
    piece.setAttribute('x', -cut / 2);
    piece.setAttribute('y', -height / 2);
    debris.replaceChildren(piece);
    offcut = {
      x: left + (right ? size + cut / 2 : -cut / 2),
      y: roof() - height / 2,
      direction: Math.sign(offset),
    };
    if (right) left += cut;
    size -= cut;
  } else {
    offcut = null;
  }

  block.replaceChildren();
  kept.setAttribute('x', left);
  levels.append(kept);
  if (levels.childElementCount > 5) levels.firstElementChild.remove();
  count++;
  const earned = perfect ? 2 : 1;
  score += earned;
  points.textContent = '+' + number(earned);
  byId('score').textContent = number(score);
  if (score > best) {
    best = score;
    newRecord = true;
    byId('best').textContent = number(best);
    try { localStorage.setItem(recordKey, best); } catch {}
  }
  state = 'settle';
  elapsed = 0;
  settle();
}

function settle() {
  const progress = Math.min(elapsed / 0.42, 1);
  const pan = 1 - (1 - progress) ** 3;
  const camera = count === 1 ? 0 : (count - 2 + pan) * height;
  move(byId('building'), 0, camera);
  move(byId('city'), 0, Math.min(220, camera * 0.2));
  if (offcut) {
    const dx = offcut.direction * progress;
    move(debris, offcut.x + dx * 60, offcut.y + 230 * progress ** 2, dx * 115);
  }
  move(points, left + size / 2, roof() - 10 - 48 * progress);
  points.setAttribute('opacity', Math.min(1, 3 - 3 * progress));
  if (progress === 1) {
    debris.replaceChildren();
    prepare();
    swing();
  }
}

function finish() {
  state = 'over';
  byId('message').textContent = newRecord ? 'رکورد جدید!' : 'پایان بازی';
  byId('summary').textContent = `${number(score)} امتیاز · ${number(count)} طبقه`;
  game.classList.add('over');
  game.setAttribute('aria-label', 'برج‌ساز، بازی دوباره');
}

function tick(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  elapsed += dt;
  phase += dt * Math.min(2.8, 1.65 + count * 0.055);
  swing();
  if (state === 'drop' || state === 'miss') {
    const bottom = y + height + 1750 * elapsed ** 2;
    move(block, x, bottom - height);
    if (state === 'miss') {
      if (bottom > 520) finish();
    } else if (bottom >= roof()) {
      land();
    }
  } else if (state === 'settle') {
    settle();
  }
  frame = state === 'over' ? null : requestAnimationFrame(tick);
}

function resume() {
  if (frame || state === 'over') return;
  lastTime = performance.now();
  frame = requestAnimationFrame(tick);
}

game.addEventListener('click', release);
document.addEventListener('keydown', event => {
  if (event.code !== 'Space' || event.target.closest('.retry') ||
      event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  if (!event.repeat) release();
});

start();
const notice = document.querySelector('.notice');
const before = notice.getBoundingClientRect();
game.hidden = false;
if (game.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const after = notice.getBoundingClientRect();
  const shift = `translate(${before.left - after.left}px, ${before.top - after.top}px)`;
  notice.animate([{ transform: shift }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
  game.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 220, duration: 200, fill: 'backwards' });
}

if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) return resume();
    cancelAnimationFrame(frame);
    frame = null;
  }).observe(game);
}
