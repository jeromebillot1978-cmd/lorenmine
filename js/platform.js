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
    midgame() { return this.requestAd('midgame'); },
    rewarded() { return this.requestAd('rewarded'); },

    // --------- Stockage ---------
    // localStorage pour le moment ; remplaçable ici sans toucher au reste du jeu.
    storage: {
        get(key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
        set(key, value) { try { localStorage.setItem(key, value); return true; } catch (e) { return false; } },
        remove(key) { try { localStorage.removeItem(key); } catch (e) {} },
    },
};
