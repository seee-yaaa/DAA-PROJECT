import { Router } from 'express';
import {
    acceptDeliveryRequest,
    advanceGameTurn,
    analyzeGameState,
    applyRoadEvent,
    createNewGame,
    getGameResults,
    getGameState,
} from '../controllers/gameController';

const router = Router();

router.post('/new', createNewGame);
router.get('/:gameId', getGameState);
router.post('/:gameId/analyze', analyzeGameState);
router.post('/:gameId/deliveries/accept', acceptDeliveryRequest);
router.post('/:gameId/advance', advanceGameTurn);
router.post('/:gameId/road-event', applyRoadEvent);
router.get('/:gameId/results', getGameResults);

export default router;
