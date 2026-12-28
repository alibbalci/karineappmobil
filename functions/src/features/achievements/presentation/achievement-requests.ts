import { parserOf } from '../../../core/contract/payload-parser.js';

/** The payload is empty: the user comes only from the verified token. */
export const parseGetAchievementOverview = parserOf<object>('read', {});
