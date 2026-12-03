// ============================================================
// LorenMine — couche plateforme (CrazyGames SDK v3 + repli sans SDK)
// Tout ce qui dépend de CrazyGames passe par ce fichier :
// type d'appareil, langue, événements de jeu, publicités, stockage.
// Sans SDK (Vercel, test local), le jeu fonctionne normalement.
// ============================================================
'use strict';

LM.platform = {
    sdk: null,
    env: 'none',            // 'crazygames' | 'local' | 'disabled' | 'none'
    device: 'desktop',      // 'desktop' | 'tablet' | 'mobile'
    locale: null,
    adPlaying: false,
    _gameplay: false,
    _loading: false,
    onAdStart: null,        // fourni par le jeu : pause + coupure du son
    onAdEnd: null,

    SDK_URL: 'https://sdk.crazygames.com/crazygames-sdk-v3.js',

    get active() { return !!this.sdk && (this.env === 'crazygames' || this.env === 'local'); },

    // Chargement du SDK avec délai maximal : le jeu ne reste jamais bloqué
    async init() {
        this.device = this.detectDevice();
        try {
            await this._loadScript(this.SDK_URL, 3000);
            const SDK = window.CrazyGames && window.CrazyGames.SDK;
            if (SDK) {
                await Promise.race([SDK.init(), new Promise((_, rej) => setTimeout(() => rej(new Error('sdk timeout')), 3000))]);
                this.sdk = SDK;
                this.env = SDK.environment || 'none';
                if (this.active) {
                    const info = SDK.user && SDK.user.systemInfo;
                    if (info) {
                        if (info.device && info.device.type) this.device = String(info.device.type).toLowerCase();
                        this.locale = info.locale || info.language || null;
                    }
                }
            }
        } catch (e) {
            this.sdk = null;
            this.env = 'none';
        }
        return this;
    },

    _loadScript(src, timeout) {
        return new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = src;
            s.async = true;
            const timer = setTimeout(() => reject(new Error('script timeout')), timeout);
            s.onload = () => { clearTimeout(timer); resolve(); };
            s.onerror = () => { clearTimeout(timer); reject(new Error('script error')); };
            document.head.appendChild(s);
        });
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

    // --------- Événements de jeu (Game module) ---------
    loadingStart() { if (this._loading) return; this._loading = true; this._call(() => this.sdk.game.loadingStart()); },
    loadingStop()  { if (!this._loading) return; this._loading = false; this._call(() => this.sdk.game.loadingStop()); },
    gameplayStart() { if (this._gameplay) return; this._gameplay = true; this._call(() => this.sdk.game.gameplayStart()); },
    gameplayStop()  { if (!this._gameplay) return; this._gameplay = false; this._call(() => this.sdk.game.gameplayStop()); },
    happytime() { this._call(() => this.sdk.game.happytime && this.sdk.game.happytime()); },

    _call(fn) {
        if (!this.active) return;
        try { fn(); } catch (e) { /* le jeu continue sans SDK */ }
    },

    // --------- Publicités ---------
    // Renvoie une promesse : true si la pub a été vue jusqu'au bout.
    // En Basic Launch ou hors CrazyGames : résout false immédiatement.
    requestAd(type) {
        return new Promise((resolve) => {
            if (!this.active || !this.sdk.ad) { resolve(false); return; }
            let done = false;
            // Sécurité : si la pub ne démarre pas en 5 s, le jeu continue sans elle
            const startTimer = setTimeout(() => { if (!this.adPlaying) finish(false); }, 5000);
            const finish = (ok) => {
                if (done) return;
                done = true;
                clearTimeout(startTimer);
                if (this.adPlaying) {
                    this.adPlaying = false;
                    if (this.onAdEnd) this.onAdEnd();
                }
                resolve(ok);
            };
            try {
                this.sdk.ad.requestAd(type, {
                    adStarted: () => { this.adPlaying = true; if (this.onAdStart) this.onAdStart(); },
                    adFinished: () => finish(true),
                    adError: () => finish(false),
                });
            } catch (e) { finish(false); }
        });
    },
    midgame() { return this.requestAd('midgame'); },
    rewarded() { return this.requestAd('rewarded'); },

    // --------- Stockage ---------
    // Phase 1 : localStorage (sauvegardé aussi par le système APS de CrazyGames).
    // Phase 2 : bascule vers le module Data du SDK ici, sans toucher au reste du jeu.
    storage: {
        get(key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
        set(key, value) { try { localStorage.setItem(key, value); return true; } catch (e) { return false; } },
        remove(key) { try { localStorage.removeItem(key); } catch (e) {} },
    },
};
