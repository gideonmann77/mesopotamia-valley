# Surface Parity Style Guide

This guide defines how **command-line surfaces and dashboard surfaces stay
identical** across the da2 suite. It is the first of the da2 style-guide
series (see also [`web-style-guide.md`](web-style-guide.md), which owns the
visual language; this guide owns the *control* language).

The reference implementation is the da2 Services page and `da service`
(`src/host/services.py`, `src/host/da/commands/service.py`,
`src/server/dashboard/templates/services.html`), but the rules apply to any
system in the organization that exposes the same operations through more than
one surface.

## The problem this solves

A dashboard and a CLI that grow independently drift one string at a time: a
button with no command behind it, a verb only scripts can reach, confirmation
copy that says one thing in the browser and another in the terminal, controls
rendered on a host where they cannot succeed. Each drift is small; together
they mean the operator can no longer predict one surface from the other.

## The three rules

### 1. One element, one verb, everywhere

**Every operational element maps 1-to-1 to a CLI verb, and every dashboard
control is a rendering of exactly one such element.**

- The CLI is the *complete* surface: anything the dashboard can do has a
  canonical CLI spelling (in da2: `da service <id> <verb>`).
- The dashboard is a *marked subset*: each verb declares whether it appears
  there (`dashboard: true|false` in the manifest). A CLI-only verb (e.g.
  `da service mailserver mode`) is a deliberate, recorded decision — not an
  accident of nobody having built the button.
- Gates travel with the verb, not the surface. A verb's confirmation tier —
  `none`, `confirm` (yes/no; `-y` / a modal button answers it), `typed` (the
  operator types the name of the thing being destroyed; `-y` never satisfies
  it), or `posture` (the gate depends on system state, e.g. deploy-vs-redeploy)
  — is identical on every surface, and so is the **consequence copy** the
  operator agrees to. One string, rendered twice.
- Refusals are quoted, never paraphrased. When a verb is not offered, both
  surfaces show the registry's own refusal sentence, which names the reason
  and the next step.

### 2. Rows are concerns; processes are components

**A dashboard row (and a CLI element id) is an operator concern, identified by
its destination — not a process.** Processes are components within a concern:
each has its own health, its own lifecycle controls, and its own manifest
entry, but concerns — not processes — get rows and pages.

- Two processes serving one destination are one row with two components
  (da2: caragate + mcp-adapters → the **Access control** row).
- One lifecycle serving two destinations is two rows.
- The test: what does the operator click the name to *see*? That page is the
  concern. What do they start and stop? Those are the components.

### 3. A control renders only where its executor exists

**Never render a control that cannot succeed from where it is rendered.**
Every element declares the platforms it is deployed on (in da2:
`workstation`, `ctrl-instance`); a verb is offered only where its executor —
script, systemd unit, compose project, API call — actually exists. Elsewhere
the row still reports **true run state** (health is a fact everywhere) with a
detail line naming where control lives, because "not controllable from here"
and "not running" are different facts and conflating them misleads the
operator.

### 3b. A control renders only where the thing is *owned*

Rule 3 asks whether a verb *can* succeed here. This one asks whether it
*should be offered* here, which is a different question and has bitten us
once.

An element shared by many installations — a **fleet-global singleton** —
must not carry per-installation controls. Its verbs would succeed, so rule 3
is satisfied, but on a fleet of N installations there are then N surfaces
each rendering a control over the same one thing, and each states a blast
radius N times smaller than the truth. The mail edge is the case that forced
this rule: one instance accepts inbound mail for every managed domain, and
every domain's dashboard offered a **Pause** whose real effect was a
fleet-wide outage (issue #376).

Such an element is marked `fleet_scoped`, and the split is:

- **state everywhere** — health is a fact, and "is this being served?" is a
  fair question from inside any installation;
- **verbs in the owning suite only** — `verbs_for(id, scope=...)` returns
  nothing at installation scope, so the row keeps its pill and loses its
  buttons with no template change;
- **the refusal names the owning surface** — "controlled from the fleet
  suite: `dfleet edge pause`", never a bare "unsupported", because the verb
  exists and the operator needs to know where. Only name a command that
  actually exists there: a verb the owning suite does not offer either
  (`destroy`) must keep its own pointer.

Consequence copy is read through `control(id, verb)`, which answers from the
spec rather than from a row's offered verbs — the warning is a property of
the verb, not of who may run it, so the owning surface can still render it.

## The manifest

Parity is not a convention — it is a data structure both surfaces render
from. One registry owns, per element:

| Field | Meaning |
|---|---|
| `id`, `name`, `description` | The element and its operator-facing words |
| `concern` / `concern_name` | Presentation grouping (rule 2); defaults to the element itself |
| `component` | The short label a grouped row gives this element's controls |
| `controls` | Per verb: `dashboard` marker, `confirm` tier, `consequence` copy |
| `platforms` | Where the element is deployed and controllable (rule 3) |
| `fleet_scoped` | The element is a singleton shared by every installation: state renders everywhere, verbs only at fleet scope (rule 3b) |
| `open_url` / `fallback_url` | The concern's destination, running / stopped |

The dashboard renders rows, buttons, gates and modal copy from this payload
(`/api/services` in da2); the CLI renders prompts and refusals from the same
structure. **The templates hold no control copy of their own.**

Parity is then machine-checked, both directions
(`tests/test_surface_parity.py` in da2):

- every `dashboard: true` verb has an API route and a rendered control;
- every declared verb is accepted by the CLI dispatcher;
- the template consumes the manifest fields and contains none of the old
  literals;
- a gated verb carries consequence copy.

## Adding a verb or element (checklist)

1. Declare it in the registry manifest: verbs, `dashboard` markers, confirm
   tiers, consequence copy, platforms, concern.
2. Implement the action once, in the shared library — never in a route
   handler or a command function. Both surfaces must call the same function.
3. Let the surfaces render it: the CLI dispatcher and the dashboard template
   pick new verbs up from the manifest; a new *verb shape* (a new gate kind,
   a new argument) extends both surfaces in the same change.
4. Run the parity tests; update the element's validation workflow.

## What this guide does not cover

Suite-level orchestration verbs (`ddev up`, a ctrl instance's first-boot
converge) sequence many elements and belong to one platform by design; they
are built *on* the element verbs and are exempt from the 1-to-1 rule.
Read-only reporting (`status`, `list`) is available on every surface but is
not a control and needs no marker. Visual style is
[`web-style-guide.md`](web-style-guide.md).
