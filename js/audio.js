// ============================================================
// LorenMine — sons synthétiques (Web Audio, aucun fichier à charger)
// Volume général, coupure pendant les pubs, reprise iOS au toucher.
// ============================================================
'use strict';

LM.audio = {
    ctx: null,
    master: null,
    volume: 0.8,
    muted: false,

    init() {
        const unlock = () => {
            if (!this.ctx) {
                try {
                    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
                    this.master = this.ctx.createGain();
                    this.master.connect(this.ctx.destination);
                    this._applyGain();
                } catch (e) { this.ctx = null; }
            }
            // iOS suspend le son en arrière-plan : reprise dans un geste du joueur
            if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        };
        ['click', 'touchend', 'keydown', 'pointerdown'].forEach(ev => document.addEventListener(ev, unlock, { passive: true }));
        this.startMusic();
    },

    // Musique d'ambiance : petite boucle pentatonique générée en direct (aucun fichier)
    _mTimer: null, _mNext: 0, _mStep: 0,
    startMusic() { if (!this._mTimer) this._mTimer = setInterval(() => this._musicTick(), 200); },
    _musicTick() {
        const g = LM.game;
        if (!this.ctx || this.muted || !g || !g.started || g.paused || g.dead || this.ctx.state !== 'running') return;
        const now = this.ctx.currentTime;
        if (this._mNext < now) this._mNext = now + 0.05;
        const notes = [261.6, 293.7, 329.6, 392.0, 440.0];
        while (this._mNext < now + 0.7) {
            const s = this._mStep++;
            const at = this._mNext - now;
            if (s % 8 === 0) this.tone(s % 16 === 0 ? 65.4 : 98.0, 1.4, 'sine', 0.018, at);
            if (s % 2 === 0) this.tone(notes[(s * 3 + Math.floor(s / 8)) % 5], 0.4, 'triangle', 0.010, at);
            this._mNext += 0.25;
        }
    },

    setVolume(v) { this.volume = Math.max(0, Math.min(1, v)); this._applyGain(); },
    setMuted(m) { this.muted = !!m; this._applyGain(); },
    _applyGain() { if (this.master) this.master.gain.value = this.muted ? 0 : this.volume; },

    tone(freq, duration = 0.08, type = 'sine', vol = 0.05, delay = 0, slide = 0) {
        if (!this.ctx || this.muted || this.volume <= 0) return;
        try {
            const t0 = this.ctx.currentTime + delay;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, t0);
            if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + duration);
            gain.gain.setValueAtTime(vol, t0);
            gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
            osc.connect(gain).connect(this.master);
            osc.start(t0);
            osc.stop(t0 + duration + 0.02);
        } catch (e) {}
    },

    noise(duration = 0.06, vol = 0.04, filterFreq = 1200) {
        if (!this.ctx || this.muted || this.volume <= 0) return;
        try {
            const len = Math.floor(this.ctx.sampleRate * duration);
            const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
            const src = this.ctx.createBufferSource();
            src.buffer = buf;
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = filterFreq;
            const gain = this.ctx.createGain();
            gain.gain.value = vol;
            src.connect(filter).connect(gain).connect(this.master);
            src.start();
        } catch (e) {}
    },

    // Effets nommés
    play(name, opt) {
        switch (name) {
            case 'dig': this.noise(0.05, 0.05, 900 + Math.random() * 600); break;
            case 'break': this.noise(0.12, 0.08, 700); this.tone(140, 0.08, 'triangle', 0.03); break;
            case 'ore': this.noise(0.1, 0.06, 1400); this.tone(880, 0.12, 'sine', 0.05, 0.03); this.tone(1320, 0.15, 'sine', 0.04, 0.09); break;
            case 'pickup': this.tone(660, 0.06, 'sine', 0.035, 0, 220); break;
            case 'place': this.noise(0.05, 0.05, 500); break;
            case 'coin': this.tone(988, 0.08, 'square', 0.025); this.tone(1319, 0.14, 'square', 0.025, 0.07); break;
            case 'sell': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.04, i * 0.06)); break;
            case 'buy': this.tone(523, 0.1, 'triangle', 0.04); this.tone(784, 0.16, 'triangle', 0.04, 0.08); break;
            case 'quest': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.05, i * 0.08)); break;
            case 'hurt': this.tone(160, 0.15, 'sawtooth', 0.06, 0, -60); break;
            case 'hit': this.tone(250, 0.08, 'square', 0.04); break;
            case 'kill': this.tone(700, 0.12, 'sine', 0.04); break;
            case 'bow': this.tone(400, 0.1, 'triangle', 0.035, 0, 200); break;
            case 'deny': this.tone(200, 0.12, 'square', 0.03); break;
            case 'click': this.tone(600, 0.04, 'triangle', 0.025); break;
            case 'step': this.noise(0.03, 0.015, 400); break;
            case 'death': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.05, i * 0.15)); break;
            case 'mob': if (opt) this.tone(opt.freq, 0.2, opt.wave || 'sine', 0.02); break;
            case 'thunder': this.noise(0.8, 0.12, 200); break;
        }
    },
};
