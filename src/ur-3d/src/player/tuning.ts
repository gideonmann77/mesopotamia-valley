/** The numbers of movement (docs/v2/play.md §2, §3). Tune here, then tell the spec. */
export const T = {
  radius: 0.3, height: 1.75, crouchHeight: 1.1, slideHeight: 0.95, eyeBelowTop: 0.13,
  walk: 4.2, sprint: 7.4, crouch: 2.0, jog: 5.2, wade: 2.6, swim: 2.4,
  /** Seconds to full speed and to a stop. */
  accelTime: 0.18, stopTime: 0.12, airControl: 0.3,
  jumpRise: 1.15, gravityUp: 21, gravityDown: 27, maxFall: 40,
  coyote: 0.12, buffer: 0.12, stepUp: 0.45,
  mantleStand: 2.6, airReach: 2.5, vaultHeight: 1.2, vaultDepth: 1.0,
  climbExtra: 1.5, climbSpeed: 1.6, ladderSpeed: 2.2,
  slideTime: 0.8, slideSpeed: 8.5, slideEnd: 5.0,
  sprintStamina: 10, climbStamina: 4, refill: 4, exhaustedUntil: 0.2,
  rollWindow: 0.3, rollTime: 0.45, stumbleTime: 0.65,
  /** Seconds after getting on in which E does not get him down again. */
  settleInSaddle: 0.8,
  swimDepth: 1.2, floatDepth: 1.3,
  strikeReach: 1.6, strikeDamage: 34, stickDamage: 50, strikeWindup: 0.1, strikeEvery: 0.36,
  shoveForce: 5, shoveEvery: 0.5, throwMin: 7, throwMax: 14, throwCharge: 0.6,
  tpDistance: 3.2,
} as const;

export const JUMP_SPEED = Math.sqrt(2 * T.gravityUp * T.jumpRise);
