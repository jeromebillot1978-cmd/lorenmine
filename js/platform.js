// ============================================================
// LorenMine — couche plateforme (Playgama Bridge + repli sans SDK)
// Tout ce qui dépend de la plateforme passe par ce fichier :
// type d'appareil, langue, publicités, stockage.
// Sans SDK (test local, hébergement direct), le jeu fonctionne normalement :
// les boutons de pub restent cachés.
// ============================================================
'use strict';

LM.platform = {
    bridge: null,           // objet global fourni par playgama-bridge.js
    env: 'none',            // 'playgama' | 'none'
    device: 'desktop',      // 'desktop' | 'tablet' | 'mobile'
    locale: null,
    adPlaying: false,
    _pending: null,         // { type, resolve, timer } : pub en cours de demande
    _loading: false,
    _gameplay: false,
    onAdStart: null,        // fourni par le jeu : pause + coupure du son
    onAdEnd: null,

    get active() { return !!this.bridge && this.env === 'playgama'; },

    // Initialisation avec délai maximal : le jeu ne reste jamais bloqué
    async init() {
        this.device = this.detectDevice();
        const bridge = window.bridge;
        if (!bridge || !bridge.advertisement) return this;
        try {
            await Promise.race([
                bridge.initialize(),
                new Promise((_, rej) => setTimeout(() => rej(new Error('bridge timeout')), 3000)),
            ]);
            this.bridge = bridge;
            this.env = 'playgama';
            this.locale = (navigator.language || 'en').slice(0, 2);
            this._listenAds();
            this._initPayments();
            this._syncFromCloud();
            this._signalReady();
        } catch (e) {
            this.bridge = null;
            this.env = 'none';
        }
        return this;
    },

    // Détection sans « ontouchstart » (les PC tactiles existent) :
    // un appareil dont TOUS les pointeurs sont grossiers est tactile.
    detectDevice() {
        const mm = (q) => window.matchMedia && window.matchMedia(q).matches;
        const coarseOnly = mm('(pointer: coarse)') && !mm('(any-pointer: fine)');
        if (!coarseOnly) return 'desktop';
        const minSide = Math.min(screen.width, screen.height);
        return minSide >= 600 ? 'tablet' : 'mobile';
    },

    get isTouch() { return this.device === 'mobile' || this.device === 'tablet'; },

    // --------- Événements de jeu ---------
    // Playgama n'exige pas ces signaux pour le moment : le jeu les garde pour
    // ne rien changer dans game.js. À compléter selon la doc Playgama si besoin.
    loadingStart() { this._loading = true; },
    loadingStop()  { this._loading = false; },
    gameplayStart() { this._gameplay = true; },
    gameplayStop()  { this._gameplay = false; },
    happytime() {},

    // --------- Publicités ---------
    // Écoute unique des états de pub, puis résout la demande en cours.
    _listenAds() {
        const ad = this.bridge.advertisement;
        const on = (name, fn) => { try { ad.on(name, fn); } catch (e) { /* événement absent */ } };
        on('interstitial_state_changed', (state) => this._onState('midgame', state));
        on('rewarded_state_changed', (state) => this._onState('rewarded', state));
    },

    _onState(type, state) {
        const p = this._pending;
        if (!p || p.type !== type) return;
        if (state === 'opened') {
            this.adPlaying = true;
            // Pub ouverte : délai de sécurité plus long pour ne jamais bloquer le jeu
            clearTimeout(p.timer);
            p.timer = setTimeout(() => this._finish(false), 180000);
            if (this.onAdStart) this.onAdStart();
        } else if (state === 'rewarded') {
            p.rewarded = true;                       // récompense acquise
        } else if (state === 'closed' || state === 'failed') {
            const ok = type === 'midgame' ? state === 'closed' : !!p.rewarded;
            this._finish(ok);
        }
    },

    _finish(ok) {
        const p = this._pending;
        if (!p) return;
        this._pending = null;
        clearTimeout(p.timer);
        if (this.adPlaying) {
            this.adPlaying = false;
            if (this.onAdEnd) this.onAdEnd();
        }
        p.resolve(ok);
    },

    // Renvoie une promesse : true si la pub a été vue jusqu'au bout.
    // Hors Playgama ou pub indisponible : résout false immédiatement.
    requestAd(type) {
        return new Promise((resolve) => {
            if (!this.active || this._pending) { resolve(false); return; }
            const ad = this.bridge.advertisement;
            const supported = type === 'rewarded' ? ad.isRewardedSupported : ad.isInterstitialSupported;
            if (!supported) { resolve(false); return; }
            // Sécurité : si la pub ne démarre pas en 5 s, le jeu continue sans elle
            const timer = setTimeout(() => { if (!this.adPlaying) this._finish(false); }, 5000);
            this._pending = { type, resolve, timer, rewarded: false };
            try {
                if (type === 'rewarded') ad.showRewarded('rewarded');
                else ad.showInterstitial('midgame');
            } catch (e) {
                this._finish(false);
            }
        });
    },
    // --------- Classements et bannières (Playgama) ---------
    // Score envoyé seulement si la plateforme le permet ; sans SDK, rien ne se passe.
    submitScore(board, score) {
        if (!this.active || !this.bridge.leaderboards) return;
        try { const p = this.bridge.leaderboards.setScore(board, Math.floor(score)); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignoré */ }
    },
    getBoard(board) {
        return new Promise((resolve) => {
            if (!this.active || !this.bridge.leaderboards) { resolve(null); return; }
            try {
                Promise.resolve(this.bridge.leaderboards.getEntries(board))
                    .then(e => resolve(Array.isArray(e) ? e : (e && e.entries) || null))
                    .catch(() => resolve(null));
            } catch (e) { resolve(null); }
        });
    },
    showBanner(placement) {
        if (!this.active) return;
        try { if (this.bridge.advertisement.isBannerSupported) this.bridge.advertisement.showBanner('bottom', placement); } catch (e) { /* ignoré */ }
    },
    hideBanner() {
        if (!this.active) return;
        try { this.bridge.advertisement.hideBanner(); } catch (e) { /* ignoré */ }
    },
    midgame() { return this.requestAd('midgame'); },
    rewarded() { return this.requestAd('rewarded'); },

    // --------- Achats in-app ---------
    // Actifs seulement si Playgama les propose pour ce jeu (bridge.payments.isSupported).
    paymentsSupported: false,
    catalog: [],            // [{ id, price, ... }] renvoyé par la plateforme
    owned: {},              // achats permanents déjà possédés { id: true }

    _initPayments() {
        const pay = this.bridge.payments;
        if (!pay || !pay.isSupported) return;
        this.paymentsSupported = true;
        try {
            pay.getCatalog().then((items) => { this.catalog = items || []; }).catch(() => {});
            pay.getPurchases().then((list) => {
                for (const p of list || []) if (LM.PRODUCTS[p.id] && LM.PRODUCTS[p.id].type === 'permanent') this.owned[p.id] = true;
            }).catch(() => {});
        } catch (e) { this.paymentsSupported = false; }
    },

    priceOf(id) {
        const it = this.catalog.find(x => x.id === id);
        return it ? it.price : null;
    },

    // Renvoie true si l'achat est effectué (la récompense est donnée par le jeu)
    async purchase(id) {
        if (!this.paymentsSupported) return false;
        try {
            await this.bridge.payments.purchase(id);
            if (LM.PRODUCTS[id].type === 'consumable') {
                try { await this.bridge.payments.consumePurchase(id); } catch (e) { /* déjà consommé */ }
            } else this.owned[id] = true;
            return true;
        } catch (e) {
            return false;
        }
    },

    owns(id) { return !!this.owned[id]; },

    // Le « game_ready » aide la plateforme à savoir que le jeu est jouable
    _signalReady() {
        try { this.bridge.platform.sendMessage('game_ready'); } catch (e) { /* facultatif */ }
    },

    // Les clés de sauvegarde sont aussi copiées dans le stockage Playgama (cloud),
    // et restaurées au premier lancement sur un nouvel appareil.
    _cloudKeys: ['lorenmine_settings', 'lorenmine_survival', 'lorenmine_survival_world', 'lorenmine_creative', 'lorenmine_creative_world', 'lorenmine_daily', 'lorenmine_login'],
    _syncFromCloud() {
        const st = this.bridge && this.bridge.storage;
        if (!st) return;
        try {
            st.get(this._cloudKeys).then((data) => {
                if (!data) return;
                for (const k of this._cloudKeys) {
                    if (data[k] != null && localStorage.getItem(k) == null) {
                        try { localStorage.setItem(k, data[k]); } catch (e) {}
                    }
                }
            }).catch(() => {});
        } catch (e) { /* hors ligne : on reste sur localStorage */ }
    },

    // --------- Stockage ---------
    // localStorage est la source principale (lecture synchrone) ;
    // chaque écriture est aussi envoyée au stockage Playgama quand il est disponible.
    storage: {
        get(key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
        set(key, value) {
            let ok = false;
            try { localStorage.setItem(key, value); ok = true; } catch (e) {}
            const b = LM.platform.bridge;
            if (b && b.storage) { try { b.storage.set(key, value).catch(() => {}); } catch (e) {} }
            return ok;
        },
        remove(key) {
            try { localStorage.removeItem(key); } catch (e) {}
            const b = LM.platform.bridge;
            if (b && b.storage) { try { b.storage.delete(key).catch(() => {}); } catch (e) {} }
        },
    },
};
