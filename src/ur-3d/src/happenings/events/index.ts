import type { Happening } from '../stage';
import { boltingDonkey, cutpurse, looseGoose, lostChild, truant } from './chases';
import { burglar, debtor, neighbours, shakedown, watchCall } from './quarrels';
import { funeral, offerings, prisoner, wedding, beer } from './processions';
import { diviner, driftingBoat, lament, oilSlick, ovenFire, wrestlers } from './corners';

/** Every happening the director may choose from. */
export const HAPPENINGS: readonly Happening[] = [
  cutpurse, boltingDonkey, neighbours, debtor, oilSlick, funeral, wedding, truant, looseGoose, diviner, shakedown,
  prisoner, ovenFire, beer, wrestlers, lament, watchCall, lostChild, offerings, driftingBoat, burglar,
];
