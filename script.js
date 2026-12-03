const saved = JSON.parse(localStorage.getItem('quickplay-state') || '{}');
const state = { bestRound: Number(saved.bestRound || 1), coins: Number(saved.coins || 0), streak: Number(saved.streak || 3), workers: saved.workers || [0, 0, 0], lastSeen: Number(saved.lastSeen || Date.now()), tokens: Number(saved.tokens || 0), purchases: saved.purchases || [], theme: saved.theme || 'default', skin: saved.skin || 'default' };
const minerTiers = [
  { name: 'Rookie Miner', icon: '♟', rate: 1, cost: 50 },
  { name: 'Gem Digger', icon: '◆', rate: 4, cost: 250 },
  { name: 'Crystal Pro', icon: '✦', rate: 15, cost: 1000 },
  { name: 'Cave Scout', icon: '⌁', rate: 35, cost: 3500 },
  { name: 'Ember Smith', icon: '◈', rate: 80, cost: 10000 },
  { name: 'Gold Cartographer', icon: '✧', rate: 180, cost: 30000 },
  { name: 'Magma Engineer', icon: '▲', rate: 400, cost: 85000 },
  { name: 'Expert Molten Driller', icon: '⬢', rate: 1000, cost: 250000 }
];
while (state.workers.length < minerTiers.length) state.workers.push(0);
const $ = (selector) => document.querySelector(selector);
const modal = $('#game-modal');
const playArea = $('#play-area');
const statusText = $('#modal-status');
const action = $('#modal-action');
let activeGame = null;
let gameTimer = null;
let gameFrame = null;
let night = null;
let sprint = null;
let mine = null;

const shopItems = [
  { id: 'skin-neon', name: 'Neon Runner Skin', type: 'skin', cost: 75, icon: 'bolt' , description: 'This skin gives your player an electric cyan glow.' },
  { id: 'skin-gold', name: 'Gold Guard Skin', type: 'skin', cost: 150, icon: 'shield' , description: 'This skin gives your player a polished gold look.' },
  { id: 'theme-sunset', name: 'Sunset Theme', type: 'theme', cost: 100, icon: 'sunny' , description: 'This theme brings warm coral and violet colors to Pixel Party.' },
  { id: 'theme-mint', name: 'Mint Theme', type: 'theme', cost: 125, icon: 'water_drop' , description: 'This theme gives the arcade a fresh mint and sky-blue palette.' }
];
updateTokenUI();
applyCustomization();


function saveState() { state.lastSeen = Date.now(); localStorage.setItem('quickplay-state', JSON.stringify(state)); }
function addTokens(amount, reason) { state.tokens += amount; updateTokenUI(); saveState(); if (reason) showToast(`+${amount} Pixel Tokens · ${reason}`); }
function updateTokenUI() { $('#token-count').textContent = state.tokens.toLocaleString(); $('#shop-token-count').textContent = state.tokens.toLocaleString(); }
function applyCustomization() { document.body.dataset.theme = state.theme; document.body.dataset.skin = state.skin; }
function renderShop() { $('#shop-items').innerHTML = shopItems.map((item) => { const owned = state.purchases.includes(item.id); return `<article class="shop-item ${owned ? 'owned' : ''}"><span class="shop-item-icon material-symbols-rounded">${item.icon}</span><div><h3>${item.name}</h3><p>${item.description}</p></div><button class="shop-buy" data-shop-item="${item.id}" ${owned ? 'disabled' : ''}>${owned ? 'Owned' : `${item.cost} tokens`}</button></article>`; }).join(''); document.querySelectorAll('[data-shop-item]').forEach((button) => button.addEventListener('click', () => buyShopItem(button.dataset.shopItem))); }
function openShop() { renderShop(); $('#shop-modal').classList.add('open'); $('#shop-modal').setAttribute('aria-hidden', 'false'); }
function closeShop() { $('#shop-modal').classList.remove('open'); $('#shop-modal').setAttribute('aria-hidden', 'true'); }
function buyShopItem(id) { const item = shopItems.find((entry) => entry.id === id); if (!item || state.purchases.includes(id)) return; if (state.tokens < item.cost) { showToast(`You need ${item.cost - state.tokens} more tokens`); return; } state.tokens -= item.cost; state.purchases.push(id); if (item.type === 'theme') state.theme = item.id.replace('theme-', ''); if (item.type === 'skin') state.skin = item.id.replace('skin-', ''); applyCustomization(); updateTokenUI(); saveState(); renderShop(); showToast(`${item.name} unlocked`); }
function showToast(message) { const toast = $('#toast'); toast.textContent = message; toast.classList.add('show'); clearTimeout(toast._timer); toast._timer = setTimeout(() => toast.classList.remove('show'), 2200); }
function stopLoops() { clearInterval(gameTimer); cancelAnimationFrame(gameFrame); gameTimer = null; gameFrame = null; }
function closeGame() { stopLoops(); activeGame = null; modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); window.removeEventListener('keydown', handleGameKey); window.removeEventListener('keyup', handleKeyUp); }
function openGame(game) {
  stopLoops(); activeGame = game; modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false'); window.addEventListener('keydown', handleGameKey);
  const config = { night: { kicker: 'NIGHT SHIFT', title: 'Night Shift', instructions: 'Move through the block and outlast the horde.' }, jump: { kicker: 'SKYLINE SPRINT', title: 'Skyline Sprint', instructions: 'Use WASD to move, then press W or Space to jump through the portal.' }, mine: { kicker: 'COZY CAVERNS', title: 'Cozy Caverns', instructions: 'Click the crystals to mine them, then hire a crew that works while you are away.' } }[game];
  $('#modal-kicker').textContent = config.kicker; $('#modal-title').textContent = config.title; $('#modal-instructions').textContent = config.instructions; $('#game-key-hint').textContent = game === 'jump' ? 'WASD / SPACE · ESC to exit' : 'ESC to exit';
  action.textContent = game === 'mine' ? 'Start mining →' : game === 'jump' ? 'Start level →' : 'Start shift →'; statusText.textContent = 'Ready when you are.';
  if (game === 'night') renderNight(); if (game === 'jump') renderSprint(); if (game === 'mine') renderMine();
}

function renderNight() { playArea.innerHTML = `<div class="arena"><div class="arena-moon"></div><div class="arena-floor"></div><div class="arena-player army-player" id="night-player"><span class="army-helmet"></span><span class="army-body"></span><span class="army-gun"></span></div><div class="arena-score">ROUND <span id="night-round">1</span> · <span id="night-zombies">0</span> ZOMBIES</div><div class="powerup-badge" id="powerup-badge">SHIELD READY</div><div class="shoot-hint">SPACE / CLICK TO SHOOT</div></div>`; $('.arena').addEventListener('click', shootNight); action.textContent = 'Start shift →'; }
function startNight() {
  if (night && activeGame === 'night' && night.running) { night.running = false; stopLoops(); action.textContent = 'Restart shift →'; statusText.textContent = 'Paused. The block is waiting.'; return; }
  const board = $('.arena'); night = { x: 50, y: 67, vx: 0, vy: 0, round: 1, zombies: [], running: true, shield: false, lastSpawn: 0, start: performance.now(), shots: 0 };
  action.textContent = 'Pause shift →'; statusText.textContent = 'Move with WASD or arrow keys. Grab the shield when it appears.';
  const spawnZombie = () => { const zombie = document.createElement('span'); zombie.className = 'arena-zombie'; zombie.innerHTML = '<i class="zombie-head"></i><i class="zombie-rib"></i>'; zombie.style.left = `${Math.random() > .5 ? -4 : 100}%`; zombie.style.top = `${25 + Math.random() * 45}%`; board.appendChild(zombie); night.zombies.push({ el: zombie, x: parseFloat(zombie.style.left), y: parseFloat(zombie.style.top) }); $('#night-zombies').textContent = night.zombies.length; };
  const tick = (time) => {
    if (!night.running || activeGame !== 'night') return;
    night.x = Math.max(4, Math.min(91, night.x + night.vx * .25)); night.y = Math.max(25, Math.min(70, night.y + night.vy * .25));
    const player = $('#night-player'); player.style.left = `${night.x}%`; player.style.top = `${night.y}%`;
    if (time - night.lastSpawn > Math.max(420, 1050 - night.round * 65)) { spawnZombie(); night.lastSpawn = time; }
    night.zombies.forEach((zombie) => { zombie.x += (night.x - zombie.x) * .0035; zombie.y += (night.y - zombie.y) * .0035; zombie.el.style.left = `${zombie.x}%`; zombie.el.style.top = `${zombie.y}%`; if (Math.abs(zombie.x - night.x) < 5 && Math.abs(zombie.y - night.y) < 7) { if (night.shield) { zombie.el.remove(); night.zombies = night.zombies.filter((item) => item !== zombie); night.shield = false; $('#powerup-badge').textContent = 'SHIELD USED'; } else { night.running = false; stopLoops(); action.textContent = 'Try again →'; statusText.textContent = `The horde got you on round ${night.round}.`; } } });
    if (night.zombies.length > 8) { const old = night.zombies.shift(); old.el.remove(); }
    if (time - night.start > night.round * 12000) { night.round += 1; night.start = time; state.bestRound = Math.max(state.bestRound, night.round); $('#night-round').textContent = night.round; addTokens(10, `Round ${night.round}`); }
    gameFrame = requestAnimationFrame(tick);
  };
  gameTimer = setInterval(() => { if (!night.running || night.shield) return; if (Math.random() < .12) { night.shield = true; $('#powerup-badge').textContent = '✦ SHIELD ACTIVE'; $('#powerup-badge').classList.add('active'); setTimeout(() => { if (night) { night.shield = false; $('#powerup-badge').textContent = 'SHIELD READY'; $('#powerup-badge').classList.remove('active'); } }, 6000); } }, 1200);
  gameFrame = requestAnimationFrame(tick);
}
function shootNight() {
  if (!night?.running || activeGame !== 'night') return;
  const target = night.zombies.sort((a, b) => Math.abs(a.x - night.x) - Math.abs(b.x - night.x))[0];
  night.shots += 1;
  const flash = document.createElement('span'); flash.className = 'muzzle-flash'; $('#night-player').appendChild(flash); setTimeout(() => flash.remove(), 130);
  if (target) { target.el.classList.add('hit'); setTimeout(() => target.el.remove(), 100); night.zombies = night.zombies.filter((item) => item !== target); $('#night-zombies').textContent = night.zombies.length; statusText.textContent = `Shot ${night.shots} · keep the lane clear.`; addTokens(2); }
}
function handleGameKey(event) {
  if (event.key === 'Escape') { closeGame(); return; }
  if (activeGame === 'night' && night?.running) { const key = event.key.toLowerCase(); if (key === 'a' || key === 'arrowleft') night.vx = -1; if (key === 'd' || key === 'arrowright') night.vx = 1; if (key === 'w' || key === 'arrowup') night.vy = -1; if (key === 's' || key === 'arrowdown') night.vy = 1; if (key === ' ') { event.preventDefault(); shootNight(); } }
  if (activeGame === 'jump' && sprint) { const key = event.key.toLowerCase(); if (['a', 'd', 'w', 'arrowleft', 'arrowright', 'arrowup', ' '].includes(key)) event.preventDefault(); if (key === 'a' || key === 'arrowleft') sprint.keys.left = true; if (key === 'd' || key === 'arrowright') sprint.keys.right = true; if ((key === 'w' || key === 'arrowup' || key === ' ') && sprint.grounded) { sprint.vy = -11; sprint.grounded = false; } }
}
function handleKeyUp(event) { if (!sprint) return; const key = event.key.toLowerCase(); if (key === 'a' || key === 'arrowleft') sprint.keys.left = false; if (key === 'd' || key === 'arrowright') sprint.keys.right = false; }

function renderSprint() { playArea.innerHTML = `<div class="runner"><div class="runner-level-label">LEVEL <span id="sprint-level">1</span> / 3</div><div class="runner-ground"></div><div class="runner-player" id="runner-player"></div><div class="runner-portal">✦</div><div class="runner-score">BEST DISTANCE <span id="sprint-distance">0</span>m</div><div class="runner-platforms"></div></div>`; action.textContent = 'Start level →'; }
function startSprint() {
  if (action.textContent.startsWith('Play again')) renderSprint();
  const levels = [[{ left: 24, bottom: 19, width: 13 }, { left: 44, bottom: 31, width: 14 }, { left: 65, bottom: 45, width: 12 }], [{ left: 21, bottom: 24, width: 11 }, { left: 39, bottom: 39, width: 10 }, { left: 56, bottom: 27, width: 10 }, { left: 73, bottom: 47, width: 11 }], [{ left: 18, bottom: 29, width: 9 }, { left: 34, bottom: 49, width: 9 }, { left: 51, bottom: 31, width: 8 }, { left: 67, bottom: 53, width: 9 }, { left: 82, bottom: 36, width: 8 }]];
  sprint = { level: 1, x: 9, y: 18, vy: 0, grounded: true, keys: { left: false, right: false }, distance: 0, running: true }; window.addEventListener('keyup', handleKeyUp);
  const paintLevel = () => { $('.runner-platforms').innerHTML = levels[sprint.level - 1].map((p) => `<span class="runner-platform" style="left:${p.left}%;bottom:${p.bottom}%;width:${p.width}%"></span>`).join(''); $('#sprint-level').textContent = sprint.level; };
  paintLevel(); action.textContent = 'Restart level →'; statusText.textContent = 'Use A/D or ←/→ to steer. W or Space jumps.';
  const tick = () => { if (!sprint.running || activeGame !== 'jump') return; if (sprint.keys.left) sprint.x -= .34; if (sprint.keys.right) sprint.x += .34; sprint.vy -= .5; sprint.y += sprint.vy; const platform = levels[sprint.level - 1].find((p) => sprint.x + 2 > p.left && sprint.x < p.left + p.width && sprint.vy <= 0 && sprint.y <= p.bottom + 5 && sprint.y >= p.bottom - 2); if (platform) { sprint.y = platform.bottom + 2; sprint.vy = 0; sprint.grounded = true; } else if (sprint.y <= 18) { sprint.y = 18; sprint.vy = 0; sprint.grounded = true; } else { sprint.grounded = false; } sprint.x = Math.max(1, Math.min(91, sprint.x)); sprint.distance = Math.max(sprint.distance, Math.round(sprint.x * 1.5 + (sprint.level - 1) * 30)); const player = $('#runner-player'); player.style.left = `${sprint.x}%`; player.style.bottom = `${sprint.y}%`; $('#sprint-distance').textContent = sprint.distance; if (sprint.x > 87 && sprint.y > 42) { if (sprint.level < 3) { sprint.level += 1; sprint.x = 9; sprint.y = 18; paintLevel(); addTokens(15, `Level ${sprint.level} unlocked`); statusText.textContent = `Level ${sprint.level} unlocked. Keep climbing.`; } else { sprint.running = false; state.bestSprint = Math.max(Number(state.bestSprint || 0), sprint.distance); addTokens(30, 'Skyline complete'); saveState(); action.textContent = 'Play again →'; statusText.textContent = `Skyline complete at ${sprint.distance}m. Nice run.`; } } gameFrame = requestAnimationFrame(tick); };
  gameFrame = requestAnimationFrame(tick);
}

function renderMine() {
  const rate = state.workers.reduce((sum, count, index) => sum + count * minerTiers[index].rate, 0);
  const offline = Math.max(0, Math.min(2500, Math.floor((Date.now() - state.lastSeen) / 60000) * rate));
  state.coins += offline; mine = { coins: state.coins, power: 1 };
  const crewButtons = minerTiers.map((tier, index) => `<button class="mine-upgrade" data-tier="${index}"><span class="worker-icon">${tier.icon}</span><span><strong>${tier.name}</strong><small>+${tier.rate.toLocaleString()} coins / sec</small></span><span class="price">${tier.cost.toLocaleString()}</span></button>`).join('');
  const caveMaterials = Array.from({ length: 40 }, (_, index) => { const type = ['diamond', 'gold', 'silver'][(index * 5 + Math.floor(index / 4)) % 3]; const left = 5 + ((index * 37) % 88); const top = 5 + ((index * 53) % 88); const rotate = (index * 29) % 110 - 55; const scale = .82 + ((index * 7) % 6) * .12; return `<span class="cave-material material-${type}" style="left:${left}%;top:${top}%;transform:rotate(${rotate}deg) scale(${scale})"></span>`; }).join('');
  playArea.innerHTML = `<div class="mine-game"><div class="mine-left"><div class="mine-title">DIAMOND CAVERN</div><div class="mine-header">WALLET <strong><span id="mine-wallet">${mine.coins.toLocaleString()}</span></strong> coins</div><div class="mine-revenue">AUTO REVENUE <strong id="mine-rate">${rate.toLocaleString()}</strong> / SEC</div><div class="cave-material-field">${caveMaterials}</div><div class="mine-pickaxe" id="mine-pickaxe">⛏</div><p class="mine-instruction">Click anywhere in the cavern to mine · +<span id="mine-power">1</span> per hit</p></div><aside class="mine-shop"><h3>Hire your crew</h3><p>Eight specialists keep digging while you take a break.</p><div class="mine-wallet">⛏ <span id="mine-shop-wallet">${mine.coins.toLocaleString()}</span> coins</div><div class="crew-summary"><span>YOUR CREW</span><strong id="mine-workers"></strong></div>${crewButtons}</aside></div>`;
  const cave = $('.mine-left');
  cave.addEventListener('pointermove', (event) => { const rect = cave.getBoundingClientRect(); const pickaxe = $('#mine-pickaxe'); pickaxe.style.left = `${event.clientX - rect.left - 20}px`; pickaxe.style.top = `${event.clientY - rect.top - 22}px`; });
  updateMineUI();
  cave.addEventListener('click', () => { mine.coins += mine.power; addTokens(1); $('#mine-pickaxe').classList.remove('swing'); void $('#mine-pickaxe').offsetWidth; $('#mine-pickaxe').classList.add('swing'); updateMineUI(); saveState(); });
  document.querySelectorAll('.mine-upgrade').forEach((button) => button.addEventListener('click', () => buyMiner(Number(button.dataset.tier))));
  gameTimer = setInterval(() => { mine.coins += state.workers.reduce((sum, count, index) => sum + count * minerTiers[index].rate, 0); updateMineUI(); saveState(); }, 1000);
  statusText.textContent = offline ? `Welcome back. Your crew found ${offline.toLocaleString()} coins while you were away.` : 'Your crew is ready. Move your pickaxe over the cave to start mining.'; action.textContent = 'Keep mining →';
}
function updateMineUI() { if (!mine) return; const rate = state.workers.reduce((sum, count, index) => sum + count * minerTiers[index].rate, 0); $('#mine-wallet').textContent = mine.coins.toLocaleString(); $('#mine-shop-wallet').textContent = mine.coins.toLocaleString(); $('#mine-power').textContent = mine.power; $('#mine-rate').textContent = rate.toLocaleString(); $('#mine-workers').innerHTML = state.workers.map((count, index) => count ? `<span class="worker-chip">${minerTiers[index].icon} ${minerTiers[index].name} ×${count}</span>` : '').join('') || '<span class="worker-empty">No crew yet</span>'; document.querySelectorAll('.mine-upgrade').forEach((button, index) => { button.disabled = mine.coins < minerTiers[index].cost; }); }
function buyMiner(tier) { const selected = minerTiers[tier]; if (!selected || mine.coins < selected.cost) return; mine.coins -= selected.cost; state.workers[tier] += 1; if (tier === 0) mine.power += 1; updateMineUI(); saveState(); showToast(`${selected.name} hired`); }

action.addEventListener('click', () => { if (activeGame === 'night') { if (action.textContent.startsWith('Try again')) { renderNight(); startNight(); } else startNight(); } else if (activeGame === 'jump') startSprint(); else if (activeGame === 'mine') statusText.textContent = 'Click crystals, then hire miners when you can afford them.'; });
document.querySelectorAll('[data-play]').forEach((button) => button.addEventListener('click', () => openGame(button.dataset.play)));
$('#close-modal').addEventListener('click', closeGame); modal.addEventListener('click', (event) => { if (event.target === modal) closeGame(); });
$('#shop-button').addEventListener('click', openShop); $('#shop-close').addEventListener('click', closeShop); $('#shop-modal').addEventListener('click', (event) => { if (event.target === $('#shop-modal')) closeShop(); });
window.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeShop(); });
$('#shortcuts-button').addEventListener('click', () => showToast('Use WASD to move, W or Space to jump, and Escape to exit.')); $('#profile-button').addEventListener('click', () => showToast('Your progress is saved automatically.')); window.addEventListener('beforeunload', saveState);
