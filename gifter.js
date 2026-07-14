// Steam "Award All" — paste into the DevTools console while on a profile page
// (e.g. https://steamcommunity.com/id/9-ii). Sends every community award you
// haven't already sent to that profile, cheapest first. You must be logged in.
(async () => {
    const PROFILE_TARGET_TYPE = 3;
    const DELAY_MS = 500;
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const log = (...a) => console.log('%c[Award All]', 'color:#66c0f4;font-weight:bold', ...a);

    try {
        // --- who are we awarding ---
        if (typeof g_rgProfileData === 'undefined' || !g_rgProfileData.steamid) {
            throw new Error('Not on a profile page (g_rgProfileData missing).');
        }
        const targetID = g_rgProfileData.steamid;
        const targetName = g_rgProfileData.personaname || targetID;
        if (typeof g_steamID !== 'undefined' && String(g_steamID) === targetID) {
            throw new Error('You cannot award your own profile.');
        }

        // --- loyalty token (same-origin endpoint, needs login) ---
        const tokRes = await fetch('https://steamcommunity.com/pointssummary/ajaxgetasyncconfig');
        const tok = await tokRes.json();
        const token = tok && tok.data && tok.data.webapi_token;
        if (!token) throw new Error('No loyalty token — are you logged in?');

        // --- live award list + what was already sent + my balance ---
        const api = 'https://api.steampowered.com/ILoyaltyRewardsService';
        const [cfg, sentRes, sumRes] = await Promise.all([
            fetch(`${api}/GetReactionConfig/v1/`).then(r => r.json()),
            fetch(`${api}/GetReactions/v1/?access_token=${token}&target_type=${PROFILE_TARGET_TYPE}&targetid=${targetID}`).then(r => r.json()),
            typeof g_steamID !== 'undefined'
                ? fetch(`${api}/GetSummary/v1/?access_token=${token}&steamid=${g_steamID}`).then(r => r.json())
                : Promise.resolve(null)
        ]);

        const sent = new Set(((sentRes.response && sentRes.response.reactionids) || []).map(Number));
        const balance0 = sumRes && sumRes.response && sumRes.response.summary
            ? parseInt(sumRes.response.summary.points, 10) : NaN;

        const todo = (cfg.response.reactions || [])
            .filter(r => r.purchaseable
                && (r.valid_target_types || []).includes(PROFILE_TARGET_TYPE)
                && !sent.has(Number(r.reactionid)))
            .sort((a, b) => a.points_cost - b.points_cost);

        if (todo.length === 0) {
            log(`"${targetName}" already has every award you can send. Nothing to do.`);
            return;
        }

        const total = todo.reduce((s, r) => s + r.points_cost, 0);
        log(`Target: ${targetName} (${targetID})`);
        log(`Awards to send: ${todo.length}, total cost ${total.toLocaleString()} points` +
            (Number.isFinite(balance0) ? ` — your balance: ${balance0.toLocaleString()}` : ''));
        console.table(todo.map(r => ({ id: r.reactionid, award: r.localized_title, cost: r.points_cost })));

        if (!confirm(
            `Send ${todo.length} awards to "${targetName}"?\n\n` +
            `Total cost: ${total.toLocaleString()} points.` +
            (Number.isFinite(balance0) ? `\nYour balance: ${balance0.toLocaleString()} points.` : '') +
            (Number.isFinite(balance0) && balance0 < total
                ? '\n\n⚠️ Not enough for all — cheapest are sent first until points run out.' : '')
        )) { log('Cancelled.'); return; }

        // --- send, cheapest first ---
        let ok = 0, fail = 0, balance = balance0;
        for (let i = 0; i < todo.length; i++) {
            const r = todo[i];
            if (Number.isFinite(balance) && balance < r.points_cost) {
                log(`Stopping: not enough points for "${r.localized_title}" (${r.points_cost}).`);
                break;
            }
            try {
                const res = await fetch(
                    `${api}/AddReaction/v1/?access_token=${token}&target_type=${PROFILE_TARGET_TYPE}&targetid=${targetID}&reactionid=${r.reactionid}`,
                    { method: 'POST' });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                ok++;
                if (Number.isFinite(balance)) balance -= r.points_cost;
                log(`${i + 1}/${todo.length} ✅ ${r.localized_title} (-${r.points_cost})`);
            } catch (e) {
                fail++;
                log(`${i + 1}/${todo.length} ❌ ${r.localized_title}: ${e.message}`);
            }
            await sleep(DELAY_MS);
        }

        // --- verify against Steam ---
        const afterRes = await fetch(`${api}/GetReactions/v1/?access_token=${token}&target_type=${PROFILE_TARGET_TYPE}&targetid=${targetID}`).then(r => r.json());
        const confirmed = ((afterRes.response && afterRes.response.reactionids) || [])
            .map(Number).filter(id => !sent.has(id)).length;

        log(`Done. Confirmed new awards on profile: ${confirmed} (sent ok: ${ok}, failed: ${fail}).`);
        log('Reload the profile page to see them.');
    } catch (e) {
        console.error('[Award All]', e.message || e);
    }
})();
