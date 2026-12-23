import type { Game, GoodData, Npc, NpcId, System, TradeApi } from '../core/api';
import { byPlayer, flat, onBody } from './heat-util';
import { priceOf, saleOffer, StolenLedger, wants, willDeal, type SaleOffer } from './trade-rules';

const REACH = 3.2;
/** A little longer than the props module's grace for paying (6 s). */
const GRACE_TICKS = 6.5 * 60;
const TRADERS = new Set(['vendor', 'merchant', 'alewife', 'priest', 'boatman', 'soldier']);

interface Deal { npc: Npc; good: GoodData; offer: SaleOffer; qty: number; pay: number; fromHand: number | null; refuses?: boolean }

/** Prices, selling, buyers' markers and stolen goods (docs/v2/play.md §6). Buying is done by props. */
export class TradeSystem implements System, TradeApi {
  readonly name = 'trade';
  private game!: Game;
  private ledger = new StolenLedger();
  /** Props taken and not paid for, not yet in the bag. */
  private hot = new Set<number>();
  /** The last things picked up; what went into the bag, and how many, once the bag has said so. */
  private takings: { propId: number; tick: number; value: number; good?: string; qty?: number }[] = [];
  private sold = new Map<string, number>();
  private deal: Deal | null = null;
  private fence: NpcId | null = null;
  private marked: NpcId | null = null;

  init(game: Game) {
    this.game = game;
    game.trade = this;
    game.save.register('trade', () => ({ stolen: this.ledger.toJSON(), sold: [...this.sold] }),
      (d) => { this.ledger.fromJSON(d?.stolen); this.sold = new Map(d?.sold ?? []); this.hot.clear(); });
    game.events.on('day-started', () => this.sold.clear());
    game.events.on('prop-taken', (e) => {
      this.takings.push({ propId: e.propId, tick: game.tick, value: e.value });
      if (this.takings.length > 12) this.takings.shift();
    });
    game.events.on('crime', (e) => { if (byPlayer(e) && (e.kind === 'theft' || (e.kind === 'sacrilege' && e.value))) this.wasTheft(e.value ?? 0); });
    game.events.on('item-changed', (e) => {
      const last = this.takings[this.takings.length - 1];
      if (e.delta > 0 && last && last.tick === game.tick && !last.good) { last.good = e.item; last.qty = e.delta; }
      // Never count more stolen than he carries.
      const over = e.delta < 0 ? this.ledger.stolen(e.item, Infinity) - e.qty : 0;
      if (over > 0) this.ledger.remove(e.item, over);
    });
    game.interact.add({
      // Offered to a man he looks in the face, never over the goods in front of him.
      id: 'trade:sell', radius: REACH, size: 0.25, aim: 12,
      position: () => { const p = this.deal?.npc.position; return p ? onBody(game, p) : { x: 0, y: -1000, z: 0 }; },
      prompt: () => this.promptText(),
      onUse: () => this.close(),
    });
  }

  /** The props module says "theft" once the grace is over, oldest first: the first taken that is worth that. */
  private wasTheft(value: number) {
    const i = this.takings.findIndex((t) => t.value === value), t = this.takings[i];
    if (!t) return;
    this.takings.splice(i, 1);
    if (t.good) this.ledger.add(t.good, t.qty ?? 1);
    else this.hot.add(t.propId);
  }
  /** Something he picked up moments ago may still be unpaid for: nobody buys from him yet. */
  private get unsettled() { return this.takings.some((t) => this.game.tick - t.tick < GRACE_TICKS); }

  /** Before the judges: everything stolen that he still has goes back. */
  surrenderStolen() {
    const g = this.game;
    for (const [good, n] of this.ledger.entries()) {
      const have = Math.min(n, g.wallet.items.get(good) ?? 0);
      if (have > 0) g.wallet.take(good, have);
    }
    this.ledger.clear();
    const held = g.props.held;
    if (held && (this.hot.has(held.id) || held.owner !== null)) g.props.remove(held.id);
    this.hot.clear();
  }

  // ── TradeApi ──
  price(goodId: string, districtId?: string | null, month = this.game.clock.month, side: 'buy' | 'sell' = 'buy', qty = 1): number {
    const good = this.game.content.good(goodId);
    if (!good) return 0;
    const p = this.game.player.position;
    const id = districtId === undefined ? this.game.city.districtAt(p.x, p.z) : districtId;
    const d = this.game.city.plan.districts.find((x) => x.id === id);
    return priceOf(good, d ? { id: d.id, kind: d.kind } : null, month, side, qty);
  }

  refuses(npcId: NpcId) { const n = this.game.npcs.get(npcId); return !!n && !willDeal(n.regard); }
  stolenQty(goodId: string) { return this.ledger.stolen(goodId, this.game.wallet.items.get(goodId) ?? 0); }

  buyersFor(goodId: string, stolen = false): { npc: NpcId; price: number }[] {
    const good = this.game.content.good(goodId), out: { npc: NpcId; price: number }[] = [];
    if (!good) return out;
    for (const n of this.game.npcs.all) {
      if (stolen ? n.id !== this.fence : !this.wants(n, good) || !willDeal(n.regard)) continue;
      const o = this.offer(n, good, 1, stolen);
      if (o) out.push({ npc: n.id, price: o.unit });
    }
    return out.sort((a, b) => b.price - a.price);
  }

  sell(npcId: NpcId, goodId: string, qty: number): boolean {
    const g = this.game, n = g.npcs.get(npcId), good = g.content.good(goodId), have = g.wallet.items.get(goodId) ?? 0;
    if (!n || !good || qty <= 0 || have < qty || !willDeal(n.regard)) return false;
    const stolenHere = n.id === this.fence;
    const offer = this.offer(n, good, 1, stolenHere);
    if (!offer || qty > offer.max) return false;
    if (!g.wallet.take(goodId, qty)) return false;
    if (offer.stolen) this.ledger.remove(goodId, qty);
    this.settle(n, good, qty, Math.max(1, Math.round(this.perUnit(n, good, offer) * qty)));
    return true;
  }

  // ── inside ──
  private wants(n: Npc, good: GoodData) {
    return wants(n.role, good.id) || (!!n.person && !!good.buyers?.includes(n.person));
  }
  private soldKey(n: Npc, good: GoodData) { return `${n.id}:${good.id}`; }
  private batch(good: GoodData) { return Math.max(1, good.lot ?? (good.price < 3 ? 10 : 1)); }

  /** The offer for one batch (a sack, a jar, a mina). `hand`: a held thing, stolen or not. */
  private offer(n: Npc, good: GoodData, _qty: number, stolen: boolean, hand = false): SaleOffer | null {
    const have = this.game.wallet.items.get(good.id) ?? 0;
    const bad = hand ? (stolen ? 1 : 0) : stolen ? Math.max(1, this.stolenQty(good.id)) : 0;
    const clean = hand ? (stolen ? 0 : 1) : Math.max(have ? 0 : 1, have - this.stolenQty(good.id));
    return saleOffer({
      price: this.price(good.id, n.district, undefined, 'sell', this.batch(good)),
      clean, stolen: bad, fence: n.id === this.fence, wants: this.wants(n, good),
      soldToday: this.sold.get(this.soldKey(n, good)) ?? 0,
    });
  }
  private perUnit(_n: Npc, good: GoodData, o: SaleOffer) { return o.unit / this.batch(good); }

  private settle(n: Npc, good: GoodData, qty: number, pay: number) {
    const g = this.game, k = this.soldKey(n, good);
    this.sold.set(k, (this.sold.get(k) ?? 0) + qty / this.batch(good));
    g.wallet.add(pay, `sold ${good.name.toLowerCase()}`);
    if (n.id !== this.fence) n.regard = Math.min(100, n.regard + 1);
  }

  fixedUpdate() {
    const t = this.game.tick;
    if (t % 15 === 0) this.deal = this.findDeal();
    if (t % 120 === 30) { this.findFence(); this.mark(); }
  }

  /** What is in the hands, if it is goods he may sell; null while it is still to be paid for. */
  private inHand(): { good: GoodData; stolen: boolean; id: number } | null {
    const held = this.game.props.held, good = held?.good ? this.game.content.good(held.good) : null;
    if (!held || !good) return null;
    const stolen = this.hot.has(held.id);
    if (held.owner !== null && !stolen) return null;
    return { good, stolen, id: held.id };
  }

  private findDeal(): Deal | null {
    const g = this.game, p = g.player.position, held = g.props.held;
    const hand = this.inHand();
    if ((held && !hand) || this.unsettled) return null;
    if (!hand && !g.wallet.items.size) return null;
    const near = [...(g.npcs.near(p, REACH, (n) => (TRADERS.has(n.role) || n.id === this.fence) && !['down', 'sleeping', 'fleeing', 'chasing', 'fighting'].includes(n.state)) ?? [])]
      .sort((a, b) => flat(a.position, p) - flat(b.position, p));
    for (const n of near) {
      let best: Deal | null = null;
      const consider = (good: GoodData, stolen: boolean, fromHand: number | null) => {
        const o = this.offer(n, good, 1, stolen, fromHand !== null);
        if (!o) return;
        const lot = this.batch(good);
        const qty = fromHand !== null ? lot : Math.min(lot, o.max);
        const pay = Math.max(1, Math.round((o.unit / lot) * qty));
        if (!best || pay > best.pay) best = { npc: n, good, offer: o, qty, pay, fromHand };
      };
      if (hand) consider(hand.good, hand.stolen, hand.id);
      else for (const [id, have] of g.wallet.items) {
        const good = g.content.good(id);
        if (!good || have <= 0) continue;
        const stolen = this.stolenQty(id);
        if (n.id === this.fence) { if (stolen > 0) consider(good, true, null); } else if (have > stolen) consider(good, false, null);
      }
      const found = best as Deal | null;
      if (found) return { ...found, refuses: !willDeal(n.regard) };
    }
    return null;
  }

  private promptText(): string | null {
    const d = this.deal;
    if (!d) return null;
    if (d.refuses) return 'Will not deal with you';
    const unit = d.good.lotName ?? (d.qty > 1 ? `${d.qty} ${d.good.unit} of ${d.good.name.toLowerCase()}` : d.good.name.toLowerCase());
    return `Sell ${unit} — ${this.game.wallet.format(d.pay)}`;
  }

  private close() {
    const d = this.deal, g = this.game;
    if (!d || d.refuses) return;
    if (d.fromHand !== null) {
      if (g.props.held?.id !== d.fromHand) return;
      g.props.remove(d.fromHand);
      this.hot.delete(d.fromHand);
      this.settle(d.npc, d.good, d.qty, d.pay);
    } else this.sell(d.npc.id, d.good.id, d.qty);
    if (d.offer.stolen) g.npcs.say(d.npc.id, 'I did not ask, and you did not say.');
    this.deal = this.findDeal();
  }

  /** The one man who buys without asking (invented): a boatman at the north harbour. */
  private findFence() {
    const g = this.game;
    if (this.fence !== null && g.npcs.get(this.fence)) return;
    this.fence = null;
    if (!g.npcs.all.length) return;
    const moor = g.city.anchors('mooring', 'north_quarter')[0] ?? g.city.anchors('mooring', 'karum')[0];
    if (!moor) return;
    const node = g.city.nearestNode(moor.x, moor.z);
    if (!node) return;
    const at = { x: node.x, y: g.city.heightAt(node.x, node.z), z: node.z };
    const n = g.npcs.spawn({ role: 'boatman', name: 'the boatman who does not ask', position: at, scripted: true });
    if (!n) return;
    this.fence = n.id;
    g.npcs.order(n.id, { kind: 'stay', at });
  }

  /** One marker, over whoever pays best for what he holds. */
  private mark() {
    const g = this.game, hand = this.inHand();
    const best = hand ? this.buyersFor(hand.good.id, hand.stolen)[0] : undefined;
    const id = best?.npc ?? null;
    if (id === this.marked) return;
    if (this.marked !== null) g.ui.removeMarker('trade:buyer');
    this.marked = id;
    if (id === null) return;
    const n = g.npcs.get(id)!;
    g.ui.addMarker({ id: 'trade:buyer', kind: 'buyer', position: () => g.npcs.get(id)?.position ?? n.position, label: `Buys ${hand!.good.name.toLowerCase()}` });
  }
}
