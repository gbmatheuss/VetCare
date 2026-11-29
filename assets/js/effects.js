// Animações e efeitos visuais. Nada aqui altera dados; tudo é desligado com "reduzir movimento".
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const html = document.documentElement;
const PAW = '<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="13" cy="28" rx="7" ry="9"/><ellipse cx="25" cy="15" rx="7" ry="9.500"/><ellipse cx="41" cy="15" rx="7" ry="9.500"/><ellipse cx="52" cy="28" rx="7" ry="9"/><path d="M33 29c10 0 19 12 19 20 0 6-5 8-9 8s-6-3-10-3-6 3-10 3-9-2-9-8c0-8 9-20 19-20Z"/></svg>';

let pointer = null;
addEventListener('pointerdown', e => { pointer = { x: e.clientX, y: e.clientY, at: performance.now() }; }, { passive: true, capture: true });

function sprite(className, x, y, vars = {}) {
  const el = document.createElement('span');
  el.className = className;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = PAW;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  for (const [key, value] of Object.entries(vars)) el.style.setProperty(key, value);
  document.body.append(el);
  el.addEventListener('animationend', () => el.remove(), { once: true });
  return el;
}

/* ---------- Troca de página ---------- */
let turn = 0;
// "public": a nova página se abre em círculo a partir do clique, seguida de pegadas.
// "panel": só o conteúdo do painel desliza; o menu lateral fica parado.
export function transition(paint, kind = 'public') {
  if (calm.matches || !document.startViewTransition || document.hidden) { paint(); return Promise.resolve(); }
  const id = ++turn;
  const recent = pointer && performance.now() - pointer.at < 1500;
  const x = recent ? pointer.x : innerWidth / 2;
  const y = recent ? pointer.y : innerHeight / 3;
  html.dataset.vt = kind;
  html.style.setProperty('--vt-x', `${x}px`);
  html.style.setProperty('--vt-y', `${y}px`);
  html.style.setProperty('--vt-r', `${Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)))}px`);
  const view = document.startViewTransition(() => { paint(); if (kind === 'public') scrollTo({ top: 0, behavior: 'instant' }); });
  view.ready.then(() => { if (kind === 'public') pawWalk(x, y); }).catch(() => {});
  view.finished.finally(() => { if (id === turn) delete html.dataset.vt; }).catch(() => {});
  return view.updateCallbackDone;
}

function pawWalk(fromX, fromY) {
  const toX = innerWidth / 2, toY = innerHeight / 2;
  const far = Math.hypot(toX - fromX, toY - fromY) > 120;
  const endX = far ? toX : fromX + (fromX < toX ? 260 : -260);
  const endY = far ? toY : fromY + 220;
  const angle = Math.atan2(endY - fromY, endX - fromX);
  for (let i = 0; i < 5; i++) {
    const t = (i + 1) / 5, side = i % 2 ? 17 : -17;
    sprite('fx-step', fromX + (endX - fromX) * t - Math.sin(angle) * side, fromY + (endY - fromY) * t + Math.cos(angle) * side, {
      '--turn': `${angle + Math.PI / 2}rad`, '--delay': `${i * 90}ms`
    });
  }
}

/* ---------- Entrada da página e rolagem ---------- */
let observer = null;
export function enter(root, animate = true) {
  observer?.disconnect();
  const items = root.querySelectorAll('.reveal');
  if (!animate || calm.matches) {
    items.forEach(el => el.classList.add('is-visible', 'is-static'));
  } else {
    observer = new IntersectionObserver(entries => {
      let order = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.style.setProperty('--reveal-delay', `${order++ * 90}ms`);
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0, rootMargin: '0px 0px -40px' });
    items.forEach(el => observer.observe(el));
    root.querySelectorAll('.public-main h1, .public-main h2').forEach(splitWords);
    root.querySelectorAll('.stat-number').forEach(countUp);
  }
  trail = [];
  // Mede a página só no quadro seguinte, sem forçar um recálculo de layout durante a troca.
  requestAnimationFrame(() => { buildTrail(root); onScroll(); });
}

// Envolve cada palavra para que os títulos "subam" uma a uma, preservando <br> e <em>.
function splitWords(heading) {
  let index = 0;
  const walk = node => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.ELEMENT_NODE) { walk(child); continue; }
      if (child.nodeType !== Node.TEXT_NODE || !child.textContent.trim()) continue;
      const parts = document.createDocumentFragment();
      for (const piece of child.textContent.split(/(\s+)/)) {
        if (!piece.trim()) { parts.append(piece); continue; }
        const word = document.createElement('span');
        word.className = 'fx-word';
        const inner = document.createElement('span');
        inner.textContent = piece;
        inner.style.setProperty('--word', index++);
        word.append(inner);
        parts.append(word);
      }
      child.replaceWith(parts);
    }
  };
  walk(heading);
}

function countUp(el) {
  const text = el.firstChild;
  if (el.children.length || !/^\d+$/.test(text?.textContent || '')) return;
  const goal = Number(text.textContent);
  if (!goal) return;
  const start = performance.now();
  text.textContent = '0';
  const tick = now => {
    const p = Math.min(1, Math.max(0, (now - start) / 900));
    text.textContent = String(Math.round(goal * (1 - (1 - p) ** 3)));
    if (p < 1 && el.isConnected) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Trilha de pegadas na margem das páginas públicas: aparece conforme a rolagem.
let trail = [];
function buildTrail(root) {
  trail = [];
  const main = root.querySelector('.public-main');
  if (!main || calm.matches) return;
  main.querySelector('.fx-trail')?.remove();
  const holder = document.createElement('div');
  holder.className = 'fx-trail';
  holder.setAttribute('aria-hidden', 'true');
  const count = Math.floor((main.offsetHeight - 160) / 85);
  for (let i = 0; i < count; i++) {
    const paw = document.createElement('i');
    paw.innerHTML = PAW;
    paw.style.top = `${90 + i * 85}px`;
    paw.style.left = `${i % 2 ? 38 : 12}px`;
    paw.style.setProperty('--turn', `${i % 2 ? 198 : 162}deg`);
    holder.append(paw);
    trail.push(paw);
  }
  main.append(holder);
}

const progress = document.createElement('div');
progress.className = 'fx-progress';
progress.setAttribute('aria-hidden', 'true');
progress.innerHTML = `<i></i><span>${PAW}</span>`;
document.body.append(progress);

let queued = false;
function onScroll() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    const max = html.scrollHeight - innerHeight;
    const ratio = max > 40 ? Math.min(1, scrollY / max) : 0;
    html.style.setProperty('--progress', ratio.toFixed(4));
    html.classList.toggle('fx-scrolled', scrollY > 24);
    const hero = document.querySelector('.public-hero, .welcome-banner');
    if (hero && !calm.matches) hero.style.setProperty('--shift', `${Math.min(scrollY, 600)}`);
    if (!trail.length) return;
    const line = scrollY + innerHeight * (0.45 + 0.55 * ratio);
    const top = trail[0].parentElement.getBoundingClientRect().top + scrollY;
    for (const paw of trail) paw.classList.toggle('on', ratio > 0 && top + parseFloat(paw.style.top) < line);
  });
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll, { passive: true });

/* ---------- Interações ---------- */
const TILT = '.public-card, .public-vet-card, .stat-card';
let tilted = null;
function resetTilt() { if (tilted) { tilted.style.transform = ''; tilted.classList.remove('fx-tilting'); tilted = null; } }
addEventListener('pointermove', e => {
  if (!finePointer.matches || calm.matches) return;
  const card = e.target.closest?.(TILT);
  if (card !== tilted) resetTilt();
  if (!card) return;
  tilted = card;
  const box = card.getBoundingClientRect();
  const x = (e.clientX - box.left) / box.width, y = (e.clientY - box.top) / box.height;
  card.classList.add('fx-tilting');
  card.style.setProperty('--glow-x', `${x * 100}%`);
  card.style.setProperty('--glow-y', `${y * 100}%`);
  card.style.transform = `perspective(700px) rotateX(${(0.5 - y) * 7}deg) rotateY(${(x - 0.5) * 7}deg) translateY(-4px)`;
}, { passive: true });
html.addEventListener('pointerleave', resetTilt);

addEventListener('pointerdown', e => {
  const button = e.target.closest?.('.btn');
  if (!button || button.disabled || calm.matches) return;
  const box = button.getBoundingClientRect();
  const wave = document.createElement('span');
  wave.className = 'fx-ripple';
  wave.style.left = `${e.clientX - box.left}px`;
  wave.style.top = `${e.clientY - box.top}px`;
  button.append(wave);
  wave.addEventListener('animationend', () => wave.remove(), { once: true });
}, { passive: true });

// Chuva de patinhas para comemorar um envio ou cadastro concluído.
export function celebrate() {
  if (calm.matches) return;
  const x = pointer?.x ?? innerWidth / 2, y = pointer?.y ?? innerHeight / 2;
  for (let i = 0; i < 14; i++) {
    const angle = (Math.PI * 2 * i) / 14, reach = 70 + Math.random() * 90;
    sprite(`fx-burst fx-tone-${i % 3}`, x, y, {
      '--dx': `${Math.cos(angle) * reach}px`, '--dy': `${Math.sin(angle) * reach - 40}px`, '--turn': `${Math.random() * 360 - 180}deg`
    });
  }
}
