// ============================================================
// LorenMine — interface : HUD, barre d'objets, panneaux, boutique, quêtes, mini-carte
// Aucun texte en dur : tout passe par LM.t().
// ============================================================
'use strict';

LM.ui = {
    $: (id) => document.getElementById(id),
    openPanel: null,
    _layoutMap: null,
    _toastTimers: [],
    _minimapColors: new Map(),
    _shopTab: 'sell',
    _lastNight: null,
    ICON_VIDEO: '<svg class="svg-ico btn-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/></svg>',
    ICON_SUN: '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></svg>',
    ICON_MOON: '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/></svg>',

    init() {
        // Icônes pixel dans tout le HTML
        document.querySelectorAll('img[data-icon]').forEach(img => { img.src = LM.tex.icon(img.dataset.icon); });
        this.$('version').textContent = LM.VERSION;
        // Disposition du clavier (pour afficher ZQSD ou WASD)
        if (navigator.keyboard && navigator.keyboard.getLayoutMap) {
            navigator.keyboard.getLayoutMap().then(m => { this._layoutMap = m; this.renderHints(); }).catch(() => {});
        }
        // Fermeture des panneaux
        document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => this.close()));
        this.$('modal-backdrop').addEventListener('click', () => { if (this.openPanel && this.openPanel !== 'panel-pause' && this.openPanel !== 'screen-death') this.close(); });
        // Onglets de la boutique
        document.querySelectorAll('#panel-shop .tab').forEach(tab => tab.addEventListener('click', () => {
            this._shopTab = tab.dataset.tab;
            document.querySelectorAll('#panel-shop .tab').forEach(t => t.classList.toggle('active', t === tab));
            this.renderShop();
            LM.audio.play('click');
        }));
        this.$('hint-close').addEventListener('click', () => this.hideHint());
    },

    // ---------------- Panneaux ----------------
    open(id) {
        if (this.openPanel) this.$(this.openPanel).classList.remove('open');
        this.openPanel = id;
        this.$(id).classList.add('open');
        this.$('modal-backdrop').classList.add('open');
        LM.input.releaseAll();
        LM.input.exitLock();
        LM.game.onPanelChange();
    },
    close() {
        if (!this.openPanel) return;
        const was = this.openPanel;
        this.$(was).classList.remove('open');
        this.openPanel = null;
        this.$('modal-backdrop').classList.remove('open');
        // Fermeture du comptoir après un achat ou une vente : pause naturelle → interstitiel (fréquence gérée par le Bridge)
        if (was === 'panel-shop' && LM.game._shopDeal) { LM.game._shopDeal = false; LM.platform.midgame(); }
        // Les sous-panneaux du menu pause reviennent au menu pause
        if (['panel-settings', 'panel-controls', 'panel-stats'].includes(was) && LM.game.pauseRequested) { this.open('panel-pause'); return; }
        LM.game.onPanelChange();
    },
    isOpen(id) { return this.openPanel === id; },

    confirm(text, onOk) {
        const prev = this.openPanel;
        this.$('confirm-text').textContent = text;
        this.open('dialog-confirm');
        const ok = this.$('confirm-ok'), cancel = this.$('confirm-cancel');
        const done = (yes) => {
            ok.onclick = null; cancel.onclick = null;
            this.close();
            if (prev) this.open(prev);
            if (yes) onOk();
        };
        ok.onclick = () => done(true);
        cancel.onclick = () => done(false);
    },

    // ---------------- Messages ----------------
    toast(text, kind) {
        const box = this.$('toasts');
        const el = document.createElement('div');
        el.className = 'toast ' + (kind || '');
        el.textContent = text;
        box.appendChild(el);
        while (box.children.length > 3) box.removeChild(box.firstChild);
        setTimeout(() => el.classList.add('out'), 2200);
        setTimeout(() => el.remove(), 2700);
    },
    prompt(text) {
        const el = this.$('prompt');
        if (text) { el.textContent = text; el.classList.add('show'); } else el.classList.remove('show');
    },
    flashDamage() {
        const el = this.$('damage-flash');
        el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    },
    showItemName(text) {
        const el = this.$('item-name');
        el.textContent = text;
        el.classList.add('show');
        clearTimeout(this._itemTimer);
        this._itemTimer = setTimeout(() => el.classList.remove('show'), 1400);
    },

    // ---------------- Touches selon le clavier ----------------
    keyLabel(code) {
        if (this._layoutMap && this._layoutMap.get(code)) return this._layoutMap.get(code).toUpperCase();
        const special = { Space: LM.t('key.space'), ShiftLeft: 'Shift', Escape: 'Esc', Tab: 'Tab' };
        if (special[code]) return special[code];
        if (code.startsWith('Key')) {
            // Repli : disposition AZERTY supposée pour le français
            if (LM.i18n.lang === 'fr') { const az = { KeyW: 'Z', KeyA: 'Q', KeyQ: 'A', KeyZ: 'W' }; if (az[code]) return az[code]; }
            return code.slice(3);
        }
        if (code.startsWith('Digit')) return code.slice(5);
        return code;
    },
    moveKeys() { return ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map(c => this.keyLabel(c)).join(''); },

    // ---------------- Aide de démarrage ----------------
    renderHints() {
        const list = this.$('hint-list');
        list.innerHTML = '';
        const items = LM.game.touchMode
            ? [['touch.stick', 'hint.move'], ['touch.drag', 'hint.look'], ['touch.holdMine', 'hint.mine'], ['touch.tapPlace', 'hint.place'], ['touch.jumpBtn', 'hint.jump']]
            : [[this.moveKeys(), 'hint.move'], ['hint.mouse', 'hint.look'], ['hint.holdLeft', 'hint.mine'], ['hint.right', 'hint.place'], [this.keyLabel('Space'), 'hint.jump'], [this.keyLabel('KeyE'), 'hint.bag']];
        for (const [k, v] of items) {
            const li = document.createElement('li');
            const kb = document.createElement('kbd');
            kb.textContent = k.includes('.') ? LM.t(k) : k;
            const sp = document.createElement('span');
            sp.textContent = LM.t(v);
            li.append(kb, sp);
            list.appendChild(li);
        }
        this.renderControls();
    },
    showHint() { this.renderHints(); this.$('hint-overlay').classList.add('show'); clearTimeout(this._hintTimer); this._hintTimer = setTimeout(() => this.hideHint(), 14000); },
    hideHint() {
        if (!this.$('hint-overlay').classList.contains('show')) return;
        this.$('hint-overlay').classList.remove('show');
        LM.game.settings.hintSeen = true;
        LM.save.saveSettings(LM.game.settings);
    },

    renderControls() {
        const list = this.$('controls-list');
        list.innerHTML = '';
        const rows = [
            [this.moveKeys(), 'hint.move'], ['hint.mouse', 'hint.look'], ['hint.holdLeft', 'hint.mine'], ['hint.right', 'hint.place'],
            [this.keyLabel('Space'), 'hint.jump'], ['1–9 / ' + LM.t('hint.wheel'), 'ctl.select'], [this.keyLabel('KeyE'), 'hint.bag'],
            [this.keyLabel('KeyR'), 'ctl.weapon'], [this.keyLabel('KeyB'), 'ctl.shop'], [this.keyLabel('KeyH'), 'ctl.home'],
            [this.keyLabel('KeyT'), 'ctl.torch'], [this.keyLabel('KeyF'), 'ctl.fly'], ['Shift', 'ctl.down'], [this.keyLabel('KeyP'), 'ctl.pause'],
        ];
        for (const [k, v] of rows) {
            const li = document.createElement('li');
            const kb = document.createElement('kbd');
            kb.textContent = k.includes('.') ? LM.t(k) : k;
            const sp = document.createElement('span');
            sp.textContent = LM.t(v);
            li.append(kb, sp);
            list.appendChild(li);
        }
    },

    // ---------------- HUD ----------------
    updateCoins(n) { this.$('coins-value').textContent = n; },
    updateHealth(h, max) {
        const pct = Math.max(0, h / max) * 100;
        const fill = this.$('health-fill');
        fill.style.width = pct + '%';
        fill.classList.toggle('low', pct <= 30);
        this.$('health-text').textContent = Math.ceil(h);
    },
    updatePack(used, cap, creative) {
        this.$('pack').style.display = creative ? 'none' : '';
        if (creative) return;
        const pct = Math.min(100, used / cap * 100);
        const fill = this.$('pack-fill');
        fill.style.width = pct + '%';
        fill.classList.toggle('full', used >= cap);
        this.$('pack-text').textContent = used + '/' + cap;
    },
    updateWeapon(key, ammo, creative) {
        const icon = LM.tex.icon(key || 'hand');
        this.$('weapon-icon').src = icon;
        this.$('tb-weapon-icon').src = icon;
        this.$('ammo-text').textContent = key === 'bow' ? (creative ? '∞' : String(ammo)) : '';
    },
    updateTime(dayTime, isNight) {
        const totalMin = Math.floor(dayTime * 24 * 60);
        const h = Math.floor(totalMin / 60), m = totalMin % 60;
        this.$('time-value').textContent = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
        if (this._lastNight !== isNight) { this._lastNight = isNight; this.$('time-icon').innerHTML = isNight ? this.ICON_MOON : this.ICON_SUN; }
        this.$('chip-time').classList.toggle('night', isNight);
    },
    setMiningProgress(p) {
        const ring = this.$('mine-ring');
        const len = 2 * Math.PI * 14;
        ring.style.strokeDasharray = len;
        ring.style.strokeDashoffset = len * (1 - Math.max(0, Math.min(1, p)));
        this.$('crosshair').classList.toggle('mining', p > 0);
    },
    setFps(text) { this.$('fps').textContent = text; },

    // Barre d'objets : 9 cases sur PC, 6 en tactile (la dernière ouvre le sac si besoin)
    renderHotbar() {
        const g = LM.game;
        const bar = this.$('hotbar');
        bar.innerHTML = '';
        const items = g.hotbarItems();
        const max = g.touchMode ? 6 : (g.mode === 'creative' ? 12 : 9);
        const shown = items.length > max ? items.slice(0, max - 1) : items;
        shown.forEach((key, i) => {
            const slot = document.createElement('button');
            slot.className = 'slot' + (key === g.selected ? ' active' : '');
            slot.title = LM.t('item.' + key);
            const img = document.createElement('img');
            img.src = LM.tex.icon(key);
            img.alt = '';
            slot.appendChild(img);
            if (!g.touchMode && i < 9) { const n = document.createElement('span'); n.className = 'num'; n.textContent = i + 1; slot.appendChild(n); }
            if (g.mode !== 'creative') { const c = document.createElement('span'); c.className = 'count'; c.textContent = g.inv[key] || 0; slot.appendChild(c); }
            const pick = (e) => { e.preventDefault(); e.stopPropagation(); g.selectItem(key); };
            slot.addEventListener('click', pick);
            slot.addEventListener('touchstart', pick, { passive: false });
            bar.appendChild(slot);
        });
        if (items.length > max) {
            const more = document.createElement('button');
            more.className = 'slot more';
            more.textContent = '+' + (items.length - shown.length);
            const openBag = (e) => { e.preventDefault(); e.stopPropagation(); g.toggleBag(); };
            more.addEventListener('click', openBag);
            more.addEventListener('touchstart', openBag, { passive: false });
            bar.appendChild(more);
        }
        if (items.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'hotbar-empty';
            empty.textContent = LM.t('hotbar.empty');
            bar.appendChild(empty);
        }
    },

    // ---------------- Quête ----------------
    renderQuest(q, progress, done) {
        const card = this.$('quest-card');
        if (!q) {
            this.$('quest-icon').src = LM.tex.icon('lorenite_ore');
            this.$('quest-title').textContent = LM.t('quest.allDone');
            this.$('quest-text').textContent = LM.t('quest.allDoneText');
            this.$('quest-fill').style.width = '100%';
            card.classList.add('complete');
            return;
        }
        card.classList.toggle('complete', !!done);
        const iconKey = q.targets ? q.targets[q.targets.length - 1] : q.target || (q.type === 'sell' || q.type === 'earn' ? 'coin' : 'heart');
        this.$('quest-icon').src = LM.tex.icon(q.type === 'survive_night' ? 'heart' : iconKey);
        this.$('quest-title').textContent = LM.t('quest.label') + ' ' + (LM.QUESTS.indexOf(q) + 1) + '/' + LM.QUESTS.length;
        this.$('quest-text').textContent = LM.t('quest.' + q.id, { n: q.count }) + '  ' + Math.min(progress, q.count) + '/' + q.count;
        this.$('quest-fill').style.width = Math.min(100, progress / q.count * 100) + '%';
    },
    pulseQuest() { const c = this.$('quest-card'); c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse'); },

    // ---------------- Sac ----------------
    renderBag() {
        const g = LM.game;
        const creative = g.mode === 'creative';
        this.$('bag-capacity').textContent = creative ? LM.t('bag.creative') : LM.t('bag.capacity', { used: g.packUsed(), cap: g.packCapacity() });
        const eq = this.$('bag-equipment');
        eq.innerHTML = '';
        const pick = g.currentPickaxe();
        eq.appendChild(this._card(pick.key, LM.t('item.' + pick.key), LM.t('bag.tier', { n: pick.tier }), false));
        const weapons = creative ? LM.WEAPON_KEYS : Object.keys(g.weapons);
        weapons.forEach(k => {
            const w = LM.WEAPONS[k];
            const sub = creative ? '' : LM.t('bag.durability', { n: Math.ceil(g.weapons[k] / w.durability * 100) });
            const card = this._card(k, LM.t('item.' + k), sub, g.weapon === k);
            card.addEventListener('click', () => { g.equipWeapon(k); this.renderBag(); });
            eq.appendChild(card);
        });
        const list = this.$('bag-items');
        list.innerHTML = '';
        const keys = creative ? LM.CREATIVE_BLOCKS : Object.keys(g.inv).filter(k => g.inv[k] > 0);
        if (!keys.length) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = LM.t('bag.empty'); list.appendChild(p); }
        keys.forEach(k => {
            const placeable = !!LM.BLOCK_ID[k];
            const sub = creative ? '' : '×' + g.inv[k] + (LM.ORES[k] ? ' · ' + LM.t('shop.each', { n: LM.ORES[k].price }) : '');
            const card = this._card(k, LM.t('item.' + k), sub, g.selected === k);
            if (placeable) card.addEventListener('click', () => { g.selectItem(k); this.renderBag(); });
            else card.classList.add('static');
            list.appendChild(card);
        });
        this.$('btn-home').style.display = creative ? 'none' : '';
    },

    _card(icon, title, sub, active) {
        const b = document.createElement('button');
        b.className = 'card' + (active ? ' active' : '');
        const img = document.createElement('img');
        img.src = LM.tex.icon(icon); img.alt = '';
        const t = document.createElement('span'); t.className = 'card-title'; t.textContent = title;
        b.append(img, t);
        if (sub) { const s = document.createElement('span'); s.className = 'card-sub'; s.textContent = sub; b.appendChild(s); }
        return b;
    },

    // ---------------- Boutique ----------------
    renderShop() {
        const g = LM.game;
        const box = this.$('shop-content');
        box.innerHTML = '';
        const row = (icon, title, desc, label, enabled, onClick, owned) => {
            const r = document.createElement('div');
            r.className = 'shop-row' + (owned ? ' owned' : '');
            const img = document.createElement('img'); img.src = LM.tex.icon(icon); img.alt = '';
            const txt = document.createElement('div'); txt.className = 'shop-txt';
            const t = document.createElement('div'); t.className = 'shop-title'; t.textContent = title;
            const d = document.createElement('div'); d.className = 'shop-desc'; d.textContent = desc;
            txt.append(t, d);
            const btn = document.createElement('button');
            btn.className = 'btn small' + (enabled ? ' primary' : '');
            btn.disabled = !enabled;
            btn.innerHTML = '';
            if (typeof label === 'number') {
                const ci = document.createElement('img'); ci.src = LM.tex.icon('coin'); ci.className = 'ico'; ci.alt = '';
                btn.append(ci, document.createTextNode(' ' + label));
            } else btn.textContent = label;
            btn.addEventListener('click', () => { onClick(); });
            r.append(img, txt, btn);
            box.appendChild(r);
        };
        if (this._shopTab === 'sell') {
            const total = g.sellValue();
            const head = document.createElement('div');
            head.className = 'sell-head';
            head.textContent = total > 0 ? LM.t('shop.sellTotal', { n: total }) : LM.t('shop.nothingToSell');
            box.appendChild(head);
            LM.ORE_KEYS.forEach(k => {
                const n = g.inv[k] || 0;
                if (!n) return;
                row(k, LM.t('item.' + k) + ' ×' + n, LM.t('shop.each', { n: LM.ORES[k].price }), n * LM.ORES[k].price, true, () => g.sell(k));
            });
            if (total > 0) {
                const all = document.createElement('button');
                all.className = 'btn primary wide';
                all.textContent = LM.t('shop.sellAll', { n: total });
                all.addEventListener('click', () => g.sellAll());
                box.appendChild(all);
                // Vidéo récompensée, au choix du joueur : vente doublée
                if (g.doubleSellReady) {
                    const dbl = document.createElement('button');
                    dbl.className = 'btn reward wide';
                    dbl.innerHTML = this.ICON_VIDEO + '<span></span>';
                    dbl.querySelector('span').textContent = LM.t('ad.sellDouble', { n: total * 2 });
                    dbl.addEventListener('click', async () => { dbl.disabled = true; await g.sellAllDouble(); if (this.isOpen('panel-shop')) this.renderShop(); });
                    box.appendChild(dbl);
                }
            }
        } else if (this._shopTab === 'upgrades') {
            LM.PICKAXES.forEach((p, i) => {
                if (p.phase === 2 || i === 0) return;
                const owned = g.pickaxe >= i;
                const prevOk = g.pickaxe >= i - 1;
                row(p.key, LM.t('item.' + p.key), LM.t('shop.pickDesc', { n: p.tier, ore: LM.t('item.' + this._oreForTier(p.tier)) }),
                    owned ? LM.t('shop.owned') : p.price, !owned && prevOk && g.coins >= p.price, () => g.buyPickaxe(i), owned);
            });
            const bpNext = LM.BACKPACK[g.backpack + 1];
            if (bpNext) row('backpack', LM.t('shop.backpack', { n: g.backpack + 2 }), LM.t('shop.backpackDesc', { n: bpNext.capacity }), bpNext.price, g.coins >= bpNext.price, () => g.buyBackpack());
            else row('backpack', LM.t('shop.backpack', { n: g.backpack + 1 }), LM.t('shop.maxed'), LM.t('shop.owned'), false, () => {}, true);
            const hpNext = LM.MAX_HEALTH_UPGRADES[g.healthLevel + 1];
            if (hpNext) row('heart', LM.t('shop.health'), LM.t('shop.healthDesc', { n: hpNext.max }), hpNext.price, g.coins >= hpNext.price, () => g.buyHealth());
            else row('heart', LM.t('shop.health'), LM.t('shop.maxed'), LM.t('shop.owned'), false, () => {}, true);
            const note = document.createElement('p');
            note.className = 'muted';
            note.textContent = LM.t('shop.moreSoon');
            box.appendChild(note);
        } else {
            LM.WEAPON_KEYS.forEach(k => {
                const w = LM.WEAPONS[k];
                const owned = g.weapons[k] !== undefined;
                const full = owned && g.weapons[k] >= w.durability;
                row(k, LM.t('item.' + k), LM.t(w.type === 'ranged' ? 'shop.bowDesc' : 'shop.swordDesc', { n: w.damage }),
                    full ? LM.t('shop.owned') : w.price, !full && g.coins >= w.price, () => g.buyWeapon(k), full);
            });
            LM.SHOP_GOODS.forEach(s => {
                row(s.item, LM.t('shop.pack', { n: s.qty, item: LM.t('item.' + s.item) }), LM.t('shop.goods.' + s.id), s.price, g.coins >= s.price, () => g.buyGoods(s));
            });
        }
    },
    _oreForTier(t) { return ({ 1: 'copper', 2: 'iron', 3: 'gold', 4: 'diamond', 5: 'lorenite' })[t] || 'coal'; },

    // ---------------- Statistiques ----------------
    renderStats() {
        const s = LM.game.stats;
        const list = this.$('stats-list');
        list.innerHTML = '';
        const rows = [
            ['stats.mined', s.mined], ['stats.ores', s.ores], ['stats.placed', s.placed], ['stats.kills', s.kills],
            ['stats.coins', s.coinsEarned], ['stats.nights', s.nights], ['stats.deaths', s.deaths],
            ['stats.time', Math.floor(s.playTime / 60) + ' min'],
        ];
        for (const [k, v] of rows) {
            const li = document.createElement('li');
            const a = document.createElement('span'); a.textContent = LM.t(k);
            const b = document.createElement('kbd'); b.textContent = v;
            li.append(a, b);
            list.appendChild(li);
        }
    },

    // ---------------- Mini-carte ----------------
    drawMinimap(px, py, pz, yaw, monsters, base) {
        const cv = this.$('minimap');
        const ctx = cv.getContext('2d');
        const S = cv.width, half = S / 2, range = 64, scale = S / (range * 2);
        ctx.fillStyle = '#0b0b16';
        ctx.fillRect(0, 0, S, S);
        const CS = LM.CFG.CHUNK;
        const pcx = Math.floor(px / CS), pcz = Math.floor(pz / CS);
        const cr = Math.ceil(range / CS) + 1;
        for (let dz = -cr; dz <= cr; dz++) for (let dx = -cr; dx <= cr; dx++) {
            const cx = pcx + dx, cz = pcz + dz;
            const key = cx + ',' + cz;
            if (!LM.world.chunks.has(key)) continue;
            let color = this._minimapColors.get(key);
            if (!color) {
                const b = LM.world.getBiome(cx * CS + 8, cz * CS + 8);
                color = { plains: '#4f7f3a', forest: '#2f5f2f', hills: '#6f6a3c', mountains: '#8a8a8a' }[b];
                this._minimapColors.set(key, color);
            }
            ctx.fillStyle = color;
            const sx = half + (cx * CS - px) * scale, sz = half + (cz * CS - pz) * scale;
            ctx.fillRect(sx, sz, CS * scale + 0.5, CS * scale + 0.5);
        }
        // Base du marchand
        if (base) {
            let bx = half + (base.x + 0.5 - px) * scale, bz = half + (base.z + 0.5 - pz) * scale;
            const out = bx < 6 || bx > S - 6 || bz < 6 || bz > S - 6;
            bx = Math.max(6, Math.min(S - 6, bx)); bz = Math.max(6, Math.min(S - 6, bz));
            ctx.fillStyle = '#f2c12e';
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.rect(bx - 4, bz - 4, 8, 8); ctx.fill(); ctx.stroke();
            if (!out) { ctx.fillStyle = '#5a3a12'; ctx.fillRect(bx - 1, bz - 1, 2, 2); }
        }
        ctx.fillStyle = '#ff4040';
        for (const m of monsters) {
            if (m.dead) continue;
            const p = m.group.position;
            const sx = half + (p.x - px) * scale, sz = half + (p.z - pz) * scale;
            if (sx < 0 || sx > S || sz < 0 || sz > S) continue;
            ctx.beginPath(); ctx.arc(sx, sz, 2.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.save();
        ctx.translate(half, half);
        ctx.rotate(-yaw);
        ctx.fillStyle = '#FFD700';
        ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(-5, 5); ctx.lineTo(5, 5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#000'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.restore();
        this.$('minimap-coords').textContent = Math.floor(px) + ', ' + Math.floor(py) + ', ' + Math.floor(pz);
    },

    // ---------------- Réglages ----------------
    bindSettings() {
        const g = LM.game, s = g.settings;
        const range = (id, valId, get, set, fmt) => {
            const el = this.$(id), val = this.$(valId);
            el.value = get();
            val.textContent = fmt ? fmt(get()) : get();
            el.oninput = () => { set(+el.value); val.textContent = fmt ? fmt(+el.value) : el.value; g.applySettings(); LM.save.saveSettings(s); };
        };
        range('set-volume', 'set-volume-val', () => Math.round(s.volume * 100), v => { s.volume = v / 100; }, v => v + '%');
        range('set-sens', 'set-sens-val', () => s.sensitivity, v => { s.sensitivity = v; });
        range('set-distance', 'set-distance-val', () => s.renderDistance, v => { s.renderDistance = v; });
        range('set-fly', 'set-fly-val', () => s.flySpeed, v => { s.flySpeed = v; });
        const q = this.$('set-quality');
        q.value = s.quality;
        q.onchange = () => { s.quality = q.value; g.applySettings(); LM.save.saveSettings(s); };
        const fps = this.$('set-fps');
        fps.checked = s.showFps;
        fps.onchange = () => { s.showFps = fps.checked; g.applySettings(); LM.save.saveSettings(s); };
        const dmg = this.$('set-damage');
        dmg.checked = s.creativeDamage;
        dmg.onchange = () => { s.creativeDamage = dmg.checked; LM.save.saveSettings(s); };
        document.querySelectorAll('[data-lang]').forEach(b => {
            b.classList.toggle('active', b.dataset.lang === LM.i18n.lang);
            b.onclick = () => {
                s.lang = b.dataset.lang;
                LM.save.saveSettings(s);
                LM.i18n.set(s.lang);
                g.refreshTexts();
                this.bindSettings();
            };
        });
    },
};
