// The guide (docs/engine/README.md §16 "The guide"): where the one primary label leads, computed
// here so every client and every test reads the same lead. Pure: the state and the view's jobs in,
// the lead out.
import { splitTime } from "./calendar.ts";
import type { Ctx } from "./context.ts";
import { needLevel } from "./money.ts";
import type { GuideTarget, View } from "./types/view.ts";

const jobNo = (id: string) => Number(id.replace(/\D+/g, "")) || 0;
const FED = "You have eaten; there is no need of it now.";

export function guideOf(ctx: Ctx, jobs: View["jobs"]): View["guide"] {
  const s = ctx.state;
  const none = { primary: null, others: [], why: null };
  // 1. before the toll is paid, the inspector's prompt is the only thing lit
  if (!s.lessons.fired.includes("first_silver_weighed")) return none;
  const open = jobs
    .filter((j) => j.goal && !j.status.startsWith("closed") && j.markers.length)
    .sort((a, b) => jobNo(a.id) - jobNo(b.id));
  const target = (j: View["jobs"][number]): GuideTarget => ({ job: j.id, title: j.title, district: j.markers[0].district, place: j.markers[0].place, person: j.markers[0].person });
  const homeId = s.player.home;
  const home = homeId ? ctx.idx.places.get(homeId) : undefined;
  const named = !!home && (s.player.visited_places.includes(home.id) || jobs.some((j) => j.goal?.params.place === home.id));
  const inHome = !!home && s.player.place === home.id;
  const house: GuideTarget | null = home && named && !inHome ? { job: null, title: "Your house", district: home.district, place: home.id, person: null } : null;
  const { watch } = splitTime(s.t);
  // 2. evening and night: the house
  if (watch === "evening" || watch === "night") {
    return { primary: house, others: open.map(target), why: house ? `It is ${watch}: be home before dark; your house is in ${(ctx.idx.districts.get(home!.district)?.name ?? "").replace(/^The /, "the ")}.` : null };
  }
  // 3. the errands that can be done now and are wanted, the district he is in first, then in the order given
  const fed = needLevel(s.player.needs.satiety) === 0;
  const wanted = (j: View["jobs"][number]) => !(fed && j.goal && (j.goal.action === "have" || j.goal.action === "buy") && isFood(ctx, j.goal.params.good));
  const doable = open.filter((j) => j.markers[0].now && wanted(j));
  const here = doable.filter((j) => j.markers[0].district === s.player.district);
  const lead = here[0] ?? doable[0] ?? null;
  const primary = lead ? target(lead) : house; // 4. none: the house, else nothing
  const first = open[0];
  let why: string | null = null;
  if (first && first.id !== lead?.id) why = !wanted(first) ? FED : first.next;
  return { primary, others: open.filter((j) => j.id !== lead?.id).map(target), why };
}

function isFood(ctx: Ctx, good: unknown): boolean {
  return typeof good === "string" && good.split("|").some((g) => !!ctx.idx.goods.get(g)?.food);
}
