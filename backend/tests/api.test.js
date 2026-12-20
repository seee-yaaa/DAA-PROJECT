const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../dist/app');
const { env } = require('../dist/config/env');

let server;
let baseUrl;

async function apiJson(path, options = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        ...options,
    });
    const body = await res.json();
    return { status: res.status, body };
}

async function createIsolatedGame(difficulty = 'normal') {
    const res = await apiJson('/api/game/new', {
        method: 'POST',
        body: JSON.stringify({ mapId: 'city-01', difficulty }),
    });
    assert.equal(res.status, 201);
    return res.body;
}

describe('Clockwork Courier Backend API & C++ Route Integration', () => {
    before(async () => {
        const app = createApp();
        await new Promise((resolve) => {
            server = app.listen(0, '127.0.0.1', () => {
                const { port } = server.address();
                baseUrl = `http://127.0.0.1:${port}`;
                resolve();
            });
        });
    });

    after(async () => {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
    });

    it('1. Health endpoint returns service and C++ engine status', async () => {
        const { status, body } = await apiJson('/api/health');
        assert.equal(status, 200);
        assert.equal(body.status, 'ok');
        assert.equal(body.service, 'clockwork-courier-backend');
        assert.equal(typeof body.cppEngineAvailable, 'boolean');
        assert.equal(body.cppEngineAvailable, true);
    });

    it('2. Create game initializes city-01 with budgets and deliveries', async () => {
        const game = await createIsolatedGame('normal');
        assert.ok(game.gameId.startsWith('game-'));
        assert.equal(game.status, 'active');
        assert.equal(game.currentNode, 0);
        assert.equal(game.remainingTime, 60);
        assert.equal(game.remainingBattery, 90);
        assert.equal(game.nodes.length, 8);
        assert.equal(game.deliveries.length, 5);
    });

    it('3. Analyze game invokes C++ engine with explicit nodeCount', async () => {
        const game = await createIsolatedGame('normal');
        const { status, body } = await apiJson(`/api/game/${game.gameId}/analyze`, {
            method: 'POST',
        });
        assert.equal(status, 200);
        assert.equal(body.command, 'analyze');
        assert.equal(body.mergeSort.batchSize, 5);
        assert.equal(body.greedyRecommendation.hasRecommendation, true);
        assert.equal(body.dynamicProgramming.validInput, true);
        assert.equal(body.backtracking.validInput, true);
        assert.equal(body.route.reachable, true);
        assert.ok(Array.isArray(body.route.nodes));
    });

    it('4. Successful delivery acceptance validates route via C++ engine', async () => {
        const game = await createIsolatedGame('normal');
        const { status, body } = await apiJson(`/api/game/${game.gameId}/deliveries/accept`, {
            method: 'POST',
            body: JSON.stringify({ requestId: 1 }),
        });
        assert.equal(status, 200);
        assert.equal(body.activeRequestId, 1);
        const req1 = body.deliveries.find((d) => d.id === 1);
        assert.equal(req1.status, 'accepted');
    });

    it('5. Rejects unreachable delivery with 409 NO_ROUTE', async () => {
        const game = await createIsolatedGame('normal');
        // Disconnect node 7 by closing both (5, 7) and (6, 7).
        await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 5, to: 7, open: false }),
        });
        await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 6, to: 7, open: false }),
        });

        // Request 4 targets node 7.
        const { status, body } = await apiJson(`/api/game/${game.gameId}/deliveries/accept`, {
            method: 'POST',
            body: JSON.stringify({ requestId: 4 }),
        });
        assert.equal(status, 409);
        assert.equal(body.error.code, 'NO_ROUTE');
    });

    it('6. Rejects delivery when shift time is insufficient (409 INSUFFICIENT_TIME)', async () => {
        const game = await createIsolatedGame('hard'); // remainingTime = 45
        // Make road (0, 1) slow (40) and close (0, 2) so reaching node 3 exceeds 45 min.
        await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 0, to: 1, open: true, travelTime: 42 }),
        });
        await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 0, to: 2, open: false }),
        });

        // Request 1 -> node 3: travelTime = 42 + 4 = 46, + serviceTime 2 = 48 > 45.
        const { status, body } = await apiJson(`/api/game/${game.gameId}/deliveries/accept`, {
            method: 'POST',
            body: JSON.stringify({ requestId: 1 }),
        });
        assert.equal(status, 409);
        assert.equal(body.error.code, 'INSUFFICIENT_TIME');
    });

    it('7. Rejects delivery when combined battery is insufficient (409 INSUFFICIENT_BATTERY)', async () => {
        const game = await createIsolatedGame('normal'); // remainingBattery = 90
        const cppService = require('../dist/services/cppEngineService');
        const originalRequestRoute = cppService.requestRoute;
        cppService.requestRoute = async () => ({
            command: 'route',
            reachable: true,
            travelTime: 5,
            energyCost: 85, // 85 route + 6 estimatedEnergy = 91 > 90 remainingBattery
            nodes: [0, 1, 3],
        });

        try {
            const { status, body } = await apiJson(`/api/game/${game.gameId}/deliveries/accept`, {
                method: 'POST',
                body: JSON.stringify({ requestId: 1 }),
            });
            assert.equal(status, 409);
            assert.equal(body.error.code, 'INSUFFICIENT_BATTERY');
        } finally {
            cppService.requestRoute = originalRequestRoute;
        }
    });

    it('8. Advances game using actual Dijkstra travelTime and combined battery', async () => {
        const game = await createIsolatedGame('normal');
        // Request 4 -> node 7:
        // Shortest path 0->1->3->5->7: travelTime = 4+4+5+4 = 17, routeEnergy = 3+3+4+3 = 13.
        // Request 4: serviceTime = 4, estimatedEnergy = 13.
        // Actual stepTime = 17 + 4 = 21; actual energyUsed = 13 + 13 = 26.
        await apiJson(`/api/game/${game.gameId}/deliveries/accept`, {
            method: 'POST',
            body: JSON.stringify({ requestId: 4 }),
        });
        const { status, body } = await apiJson(`/api/game/${game.gameId}/advance`, {
            method: 'POST',
            body: JSON.stringify({ action: 'complete_current_delivery' }),
        });
        assert.equal(status, 200);
        assert.equal(body.currentNode, 7);
        assert.equal(body.currentTime, 21);
        assert.equal(body.remainingTime, 39);
        assert.equal(body.remainingBattery, 64);
        assert.equal(body.score, 80);
    });

    it('9. Rejects acceptance when route time causes deadline violation (409 DEADLINE_MISSED)', async () => {
        const game = await createIsolatedGame('normal');
        // Slow road (0, 1) to 12 and close (0, 2) -> node 3 takes 12+4 + 2 = 18 > deadline 15.
        await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 0, to: 1, open: true, travelTime: 12 }),
        });
        await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 0, to: 2, open: false }),
        });

        const { status, body } = await apiJson(`/api/game/${game.gameId}/deliveries/accept`, {
            method: 'POST',
            body: JSON.stringify({ requestId: 1 }),
        });
        assert.equal(status, 409);
        assert.equal(body.error.code, 'DEADLINE_MISSED');
    });

    it('10. Road closure after acceptance blocks advance safely without corrupting state, and restoring allows completion', async () => {
        const game = await createIsolatedGame('normal');
        // Accept Request 4 (node 7) while roads are open.
        const acc = await apiJson(`/api/game/${game.gameId}/deliveries/accept`, {
            method: 'POST',
            body: JSON.stringify({ requestId: 4 }),
        });
        assert.equal(acc.status, 200);

        // Close both roads into node 7 after acceptance.
        await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 5, to: 7, open: false }),
        });
        await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 6, to: 7, open: false }),
        });

        // Advance must fail with 409 NO_ROUTE and preserve state.
        const failAdv = await apiJson(`/api/game/${game.gameId}/advance`, {
            method: 'POST',
            body: JSON.stringify({ action: 'complete_current_delivery' }),
        });
        assert.equal(failAdv.status, 409);
        assert.equal(failAdv.body.error.code, 'NO_ROUTE');

        const afterFail = await apiJson(`/api/game/${game.gameId}`);
        assert.equal(afterFail.body.currentNode, 0);
        assert.equal(afterFail.body.remainingTime, 60);
        assert.equal(afterFail.body.remainingBattery, 90);
        assert.equal(afterFail.body.activeRequestId, 4);

        // Restore (6, 7) -> detour route 0->2->4->6->7 (travel=20, routeEnergy=16, + service=4 -> 24 <= 36).
        await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 6, to: 7, open: true }),
        });
        const okAdv = await apiJson(`/api/game/${game.gameId}/advance`, {
            method: 'POST',
            body: JSON.stringify({ action: 'complete_current_delivery' }),
        });
        assert.equal(okAdv.status, 200);
        assert.equal(okAdv.body.currentNode, 7);
        assert.equal(okAdv.body.currentTime, 24);
        assert.equal(okAdv.body.remainingBattery, 61);
        assert.equal(okAdv.body.score, 80);
    });

    it('11. Game results endpoint returns accurate shift summary', async () => {
        const game = await createIsolatedGame('normal');
        await apiJson(`/api/game/${game.gameId}/deliveries/accept`, {
            method: 'POST',
            body: JSON.stringify({ requestId: 1 }),
        });
        await apiJson(`/api/game/${game.gameId}/advance`, {
            method: 'POST',
            body: JSON.stringify({ action: 'complete_current_delivery' }),
        });
        await apiJson(`/api/game/${game.gameId}/advance`, {
            method: 'POST',
            body: JSON.stringify({ action: 'end_shift' }),
        });

        const { status, body } = await apiJson(`/api/game/${game.gameId}/results`);
        assert.equal(status, 200);
        assert.equal(body.status, 'finished');
        assert.equal(body.completedCount, 1);
        assert.equal(body.score, 35);
        assert.equal(body.elapsedTime, 10);
    });

    it('12. Returns 503 ENGINE_NOT_READY when C++ executable is unavailable', async () => {
        const game = await createIsolatedGame('normal');
        const originalPath = env.cppEngine.executablePath;
        env.cppEngine.executablePath = 'nonexistent_clockwork_engine.exe';
        try {
            const analyzeRes = await apiJson(`/api/game/${game.gameId}/analyze`, {
                method: 'POST',
            });
            assert.equal(analyzeRes.status, 503);
            assert.equal(analyzeRes.body.error.code, 'ENGINE_NOT_READY');

            const acceptRes = await apiJson(`/api/game/${game.gameId}/deliveries/accept`, {
                method: 'POST',
                body: JSON.stringify({ requestId: 1 }),
            });
            assert.equal(acceptRes.status, 503);
            assert.equal(acceptRes.body.error.code, 'ENGINE_NOT_READY');
        } finally {
            env.cppEngine.executablePath = originalPath;
        }
    });

    it('13. Rejects invalid road-event & accept types, handles reverse-direction road updates, and blocks finished games', async () => {
        const game = await createIsolatedGame('normal');

        const badAccept = await apiJson(`/api/game/${game.gameId}/deliveries/accept`, {
            method: 'POST',
            body: JSON.stringify({ requestId: true }),
        });
        assert.equal(badAccept.status, 400);
        assert.equal(badAccept.body.error.code, 'INVALID_INPUT');

        const badFrom = await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: null, to: 1, open: false }),
        });
        assert.equal(badFrom.status, 400);
        assert.equal(badFrom.body.error.code, 'INVALID_INPUT');

        const badTo = await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 0, to: true, open: false }),
        });
        assert.equal(badTo.status, 400);
        assert.equal(badTo.body.error.code, 'INVALID_INPUT');

        const badTravelTime = await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 0, to: 1, open: true, travelTime: null }),
        });
        assert.equal(badTravelTime.status, 400);
        assert.equal(badTravelTime.body.error.code, 'INVALID_INPUT');

        const outOfRange = await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 99, to: 0, open: false }),
        });
        assert.equal(outOfRange.status, 404);
        assert.equal(outOfRange.body.error.code, 'ROAD_NOT_FOUND');

        const missingRoad = await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 0, to: 7, open: false }),
        });
        assert.equal(missingRoad.status, 404);
        assert.equal(missingRoad.body.error.code, 'ROAD_NOT_FOUND');

        // Reverse-direction update (5, 3) updates undirected road (3, 5).
        const revClose = await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 5, to: 3, open: false }),
        });
        assert.equal(revClose.status, 200);
        assert.equal(
            revClose.body.roads.find((r) => r.from === 3 && r.to === 5).open,
            false
        );

        const endRes = await apiJson(`/api/game/${game.gameId}/advance`, {
            method: 'POST',
            body: JSON.stringify({ action: 'end_shift' }),
        });
        assert.equal(endRes.status, 200);

        const afterFinish = await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 3, to: 5, open: true }),
        });
        assert.equal(afterFinish.status, 409);
        assert.equal(afterFinish.body.error.code, 'GAME_ALREADY_FINISHED');
    });

    it('14. Re-analyzing after road closure and restoration updates C++ route', async () => {
        const game = await createIsolatedGame('normal');

        const initial = await apiJson(`/api/game/${game.gameId}/analyze`, {
            method: 'POST',
        });
        assert.equal(initial.status, 200);
        assert.equal(initial.body.greedyRecommendation.requestId, 4);
        assert.deepEqual(initial.body.route.nodes, [0, 1, 3, 5, 7]);
        assert.equal(initial.body.route.travelTime, 17);

        // Close (5, 7) and re-analyze.
        const closeRes = await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 5, to: 7, open: false }),
        });
        assert.equal(closeRes.status, 200);

        const detour = await apiJson(`/api/game/${game.gameId}/analyze`, {
            method: 'POST',
        });
        assert.equal(detour.status, 200);
        assert.equal(detour.body.route.reachable, true);
        assert.notDeepEqual(detour.body.route.nodes, [0, 1, 3, 5, 7]);
        for (let i = 0; i + 1 < detour.body.route.nodes.length; i += 1) {
            const u = detour.body.route.nodes[i];
            const v = detour.body.route.nodes[i + 1];
            assert.equal((u === 5 && v === 7) || (u === 7 && v === 5), false);
        }

        // Restore (5, 7) and verify original route returns.
        const restoreRes = await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 5, to: 7, open: true }),
        });
        assert.equal(restoreRes.status, 200);

        const restored = await apiJson(`/api/game/${game.gameId}/analyze`, {
            method: 'POST',
        });
        assert.equal(restored.status, 200);
        assert.equal(restored.body.greedyRecommendation.requestId, 4);
        assert.deepEqual(restored.body.route.nodes, [0, 1, 3, 5, 7]);
        assert.equal(restored.body.route.travelTime, 17);
    });

    it('15. Post-acceptance detour causing deadline miss expires delivery with zero reward', async () => {
        const game = await createIsolatedGame('normal');

        // Accept Request #1 (dest=3, deadline=15, serviceTime=2, reward=35).
        const acc = await apiJson(`/api/game/${game.gameId}/deliveries/accept`, {
            method: 'POST',
            body: JSON.stringify({ requestId: 1 }),
        });
        assert.equal(acc.status, 200);

        // Close (1, 3) and (3, 4) -> detour 0->2->4->6->5->3 takes 22 travel + 2 service = 24 > 15.
        await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 1, to: 3, open: false }),
        });
        await apiJson(`/api/game/${game.gameId}/road-event`, {
            method: 'POST',
            body: JSON.stringify({ from: 3, to: 4, open: false }),
        });

        const adv = await apiJson(`/api/game/${game.gameId}/advance`, {
            method: 'POST',
            body: JSON.stringify({ action: 'complete_current_delivery' }),
        });
        assert.equal(adv.status, 200);
        assert.equal(adv.body.currentNode, 3);
        assert.equal(adv.body.currentTime, 24);
        assert.equal(adv.body.remainingTime, 36);
        assert.equal(adv.body.score, 0);
        assert.equal(adv.body.activeRequestId, null);

        const req1 = adv.body.deliveries.find((d) => d.id === 1);
        assert.equal(req1.status, 'expired');
    });
});
