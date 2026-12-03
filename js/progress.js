// ============================================================
// LorenMine — succès et défis quotidiens (Phase 2)
// Les compteurs vivent dans game.stats (sauvegardés automatiquement) :
//   stats.achv      : succès débloqués { id: true }
//   stats.bossKills : boss vaincus { key: n }
//   stats.oreFound  : minerais trouvés { key: n }
//   stats.daily     : progression du jour { date, ores, kills, sold, done: {} }
// ============================================================
'use strict';

LM.ACHIEVEMENTS = [
    { id: 'first_ore',   test: s => s.ores >= 1 },
    { id: 'ores_100',    test: s => s.ores >= 100 },
    { id: 'kills_25',    test: s => s.kills >= 25 },
    { id: 'nights_5',    test: s => s.nights >= 5 },
    { id: 'coins_1000',  test: s => s.coinsEarned >= 1000 },
    { id: 'boss_golem',  test: s => (s.bossKills || {}).stone_golem >= 1 },
    { id: 'boss_spider', test: s => (s.bossKills || {}).spider_queen >= 1 },
    { id: 'boss_magma',  test: s => (s.bossKills || {}).magma_king >= 1 },
    { id: 'lorenite',    test: s => (s.oreFound || {}).lorenite >= 1 },
];

LM.CHALLENGES = [
    { id: 'c_mine', metric: 'ores',  target: 30,  reward: 40 },
    { id: 'c_kill', metric: 'kills', target: 5,   reward: 30 },
    { id: 'c_sell', metric: 'sold',  target: 100, reward: 50 },
];

LM.progress = {
    _today() { return new Date().toISOString().slice(0, 10); },

    _daily(game) {
        const s = game.stats;
        const today = this._today();
        if (!s.daily || s.daily.date !== today) s.daily = { date: today, ores: 0, kills: 0, sold: 0, done: {} };
        return s.daily;
    },

    // Ajoute n à un compteur du jour, puis vérifie les défis et les succès
    bump(game, metric, n) {
        if (game.mode !== 'survival' || !n) return;
        const d = this._daily(game);
        d[metric] = (d[metric] || 0) + n;
        for (const c of LM.CHALLENGES) {
            if (d.done[c.id] || c.metric !== metric || d[metric] < c.target) continue;
            d.done[c.id] = true;
            game.addCoins(c.reward);
            LM.ui.toast(LM.t('chal.done', { name: LM.t('chal.' + c.id), n: c.reward }), 'gold');
        }
        this.checkAchievements(game);
    },

    checkAchievements(game) {
        const s = game.stats;
        s.achv = s.achv || {};
        for (const a of LM.ACHIEVEMENTS) {
            if (s.achv[a.id] || !a.test(s)) continue;
            s.achv[a.id] = true;
            LM.audio.play('quest');
            LM.ui.toast(LM.t('ach.unlocked', { name: LM.t('ach.' + a.id) }), 'gold');
        }
    },
};
