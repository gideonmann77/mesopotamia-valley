import type { NpcRole } from '../core/api';
import type { Mood, Speaker, TalkSet, Topic } from './types';

/**
 * What anybody says when nobody has written better: one set for each walk of life, by the bible's
 * manners and prices. All invented. {n} is the player, {name} the speaker.
 */
const MARK = 'invented' as const;
type T = [id: string, ask: string, ...say: string[]];
interface Raw { greet: string[]; who: string[]; trade: string[]; more: T[]; work: string[]; bye?: string[]; thief?: string[]; warm?: string[]; cold?: string[] }

const COLD = ['You. I remember you. Say it from there.', 'I have nothing for you, {n}.', 'Walk on. I am walking on.', 'We know about you on this lane.'];
const HOSTILE = ['Do not come near me!', 'Get away! Neighbours! He is here again!', 'Say another word and I shout for the ward.'];
const WARM = ['{n}! Lū šalmāta! Stand here, out of the sun.', 'Here is a good man. What is it, {n}?', '{n}, may Sîn and Ningal keep you. I was speaking of you.'];
const BYE = ['Go in peace.', 'Šamaš keep you.', 'Until the next time.', 'Well. Go, then.'];
const THIEF = ['Those are quick hands you have. Keep them where I can see them.', 'Šarrāqum. Yes, I say it to your face.', 'Threefold, the judges say. Threefold! Have you got threefold?'];

const RAW: Record<string, Raw> = {
  man: {
    greet: ['Lū šalmāta, stranger. You want something?', 'Peace. You are in my light, but peace.', 'Mannum atta? Ah, never mind. Speak.'],
    who: ['{name}. My father had this door before me, and his father before him.', '{name}. Two houses along, the one with the bad step.'],
    trade: ['What there is. In autumn I mend roofs, in spring I dig canals, and in summer I complain.', 'A bit of plaster, a bit of carrying. A house eats all the days you give it.'],
    more: [['lane', 'How is life on this lane?', 'My neighbour raised his threshold, so I raised mine. In ten years we will all go in by the roof.', 'Quieter than it was. I would rather it were noisy.'], ['war', 'How was it here in the revolt?', 'Two years with one king, then a morning with another. We hid the good jar. It was the wrong jar.']],
    work: ['Work? You see me standing here.', 'If I heard of any I would take it myself. Still:'],
  },
  woman: {
    greet: ['Peace. Say it quickly, I have dough waiting.', 'You are Nanna-mansum\'s son. You have his way of standing about.', 'Lū šalmāta. Mind the water jar.'],
    who: ['{name}. Everybody\'s aunt, on this lane.', '{name}. I live where the noise comes from.'],
    trade: ['I grind, I bake, I spin, I fetch, and at evening they ask what I did all day.', 'Thread. Give me wool in the morning and a neighbour to talk to, and I will give you thread by night.'],
    more: [['water', 'Is the well good here?', 'Good and deep. And everything that is said in this quarter is said at it first.', 'Go at dawn. At noon you will get mud and advice.'], ['house', 'What does a house need most?', 'New plaster before the rains and a man who notices that it needs it.']],
    work: ['For a man with two arms? Somebody always has something heavy.', 'You could start with that jar. No? Then:'],
  },
  elder: {
    greet: ['Come closer, my eyes stop there. So. Whose are you?', 'Slowly. I am not going anywhere. That is my whole trouble.', 'Lū šalmāta, child. Yes, child. You are all children.'],
    who: ['{name}. I was {name} under four kings.', '{name}. There were three of us with that name. I won.'],
    trade: ['I sit. It is harder than it looks. One must know the sun\'s road along the wall.', 'I remember things. They come and ask who owned what. Then they do not like the answer.'],
    more: [['old', 'What was Ur like when you were young?', 'Ships, boy. From Dilmun, with copper. My uncle smelt of the sea. Now we smell of onions.', 'The river came up to the steps. Now you must go and look for it.'], ['advice', 'Have you any advice for me?', 'Pour water for your dead. Mend the roof in the dry. Never stand surety for a cheerful man.']],
    work: ['Work! I had some once.', 'When I was your age one looked for work by walking toward the shouting.'],
  },
  child: {
    greet: ['What? I didn\'t do it.', 'Are you the man who came on the boat?', 'You talk funny. Say something else.'],
    who: ['{name}. What\'s yours? I know it already. {n}. It is on everyone\'s mouth.', '{name}! I told you!'],
    trade: ['I am to mind the goat. That was yesterday. I don\'t know where she is today.', 'I throw stones at things. Not at people. Not today.'],
    more: [['game', 'What do you play here?', 'Soldiers and rebels. Nobody wants to be the rebels. They always lose and then their mothers call.', 'Knucklebones. You need five and a flat place and somebody stupid.'], ['roofs', 'Can you get up on the roofs?', 'Everybody can. You run at the wall and don\'t think.'], ['secret', 'Do you know any secrets?', 'There is a cat with four kittens in a broken jar. You can\'t tell. If you tell, they move.']],
    work: ['You have to WORK? You are old and you have to look for work?', 'The big people always want somebody to run somewhere.'],
    bye: ['Bye! Bye! Bye!', 'I was going anyway.', 'Race you! No? Bye.'], thief: ['You\'re the thief! Can you show me how?', 'My mother says I may not stand near you.'],
    warm: ['{n}! {n}! Look what I can do!'], cold: ['My mother says I may not talk to you.'],
  },
  vendor: {
    greet: ['Look all you like. Looking weighs nothing. Buying weighs a little.', 'Peace, peace. Hands off the front row until you mean it.', 'Kī maṣi, they all ask. Nobody asks how I am.'],
    who: ['{name}. This stall was my mother\'s. The awning is new. The wind took hers.', '{name}. Ask for me by name and I will find you a good one.'],
    trade: ['I buy at dawn from tired men and sell all day to hungry ones.', 'Scales, stones, patience. The stones are honest. My patience is a little light.'],
    more: [['trade', 'How is business?', 'Everyone touches and nobody weighs. They have silver sewn in their hems and tell me they have none.', 'When a boat ties up I eat. When none does, I count the flies.'], ['thieves', 'Do you lose much to thieves?', 'A handful here, a jar there. I shout, the whole street turns, and that is usually enough. Usually.']],
    work: ['Carry for me and I will pay you in onions. No?', 'Everyone who passes here talks, so:'],
  },
  porter: {
    greet: ['Talk while I have my breath.', 'If it is heavier than you, no.', 'Peace. You are standing where I put things down.'],
    who: ['{name}. You will know me by the back of my neck.', '{name}. Ask at the steps.'],
    trade: ['I pick it up where it is and put it down where it isn\'t. Six grains a day, or bread and beer.', 'Sixty sila in a sack. The sack does not say so. My knees do.'],
    more: [['load', 'What is the worst load?', 'A mirror. It weighs nothing, and the lady walks beside you.', 'Live geese.'], ['quay', 'How do things stand at the quay?', 'Fewer boats. More men sitting on the steps to meet them. You can do that sum without a scribe.']],
    work: ['There is always something to carry. There is not always somebody to pay.', 'Ask me at dawn and you would be beside me on the steps. Now?'],
  },
  priest: {
    greet: ['Silim-ma. Have you washed? No matter. Speak.', 'Peace of Nanna on you. Briefly, please, there is an offering.', 'Lower your voice. He is resting.'],
    who: ['{name}. I serve my days as they fall due.', '{name}, of the house of Nanna.'],
    trade: ['We wash him, we feed him, we sing to him. A god is a great household with one very quiet master.', 'I hold a share in the service: some days of the year, and the bread of those days. A brother holds the rest, and will not discuss it.'],
    more: [['nanna', 'What is Nanna like?', 'He counts. He made the month so that men should know when to pay. And he comes back. Every month he goes, and he comes back.'], ['terrace', 'May I climb the great stair?', 'No. And I say that kindly. The men at the foot of it will say it otherwise.'], ['lady', 'Why is the Gipar empty?', 'There was a high priestess, always a king\'s daughter. Then there was no king to ask for one. We sweep it.']],
    work: ['The god has need of hands. The god\'s stewards have need of receipts.', 'I do not go about much. But one hears, at the gate:'],
  },
  scribe: {
    greet: ['One moment. ... "and seven sila." Yes?', 'If you want something read, it is the same price as something written.', 'Careful, that one is still wet.'],
    who: ['{name}, dub-sar. My father paid for nine years of school. I am still paying for my father.', '{name}. It is spelled better than it sounds.'],
    trade: ['Somebody promises, somebody witnesses, I write. Then for once they both remember the same thing.', 'Wet clay in the morning, a sore thumb by night. The reed must be cut again every twenty lines.'],
    more: [['read', 'Read me something.', '"Speak to my lord: thus says your servant. For three years you have not answered me." It is always that letter. Only the names change.'], ['seal', 'Why does everyone roll a seal?', 'Because a man can swear he never spoke. It is harder to swear that you never rolled.'], ['school', 'Was school hard?', '"The man in charge of silence said, Why did you talk? and caned me." We copied that out. Then we were caned for the spelling.']],
    work: ['I know who is hiring. I wrote the contracts.', 'I ought to charge for this.'],
  },
  beggar: {
    greet: ['A little barley, for Nanna\'s sake. Or a little talk. Talk is something.', 'Ah, sandals from the north. I know a man by his feet.', 'Sit, sit. The ground is free.'],
    who: ['{name}. There used to be more after it.', '{name}. You are the first this month to ask.'],
    trade: ['I sit where the shade will be. One gives a crust, one gives a kick, and I bless them both, the crust longer.', 'People think a beggar sees nothing. People say everything over a beggar\'s head.'],
    more: [['hear', 'What have you heard, sitting here?', 'That the general counts his spears, the temple counts its jars, and nobody has counted us.', 'Feet going to the south tower by night, heavy. Feet coming back, light.'], ['past', 'What were you before?', 'A man with a field. The canal moved. The debt stayed.']],
    work: ['You ask ME? Ha! No, wait, I do know.', 'I have ears, if I have nothing else.'],
    thief: ['They call you thief? They call me worse. Sit down.'], bye: ['The gods count crusts. Go well.', 'Mind your feet. I shall know them again.'],
  },
  watch: {
    greet: ['Stand there. Good. What do you want?', 'You are up to something, or you are lost. Which?', 'Peace. That is what I am here for.'],
    who: ['{name}, for the ward. This stick is also for the ward.', '{name}. I have told you, and I shall know you again.'],
    trade: ['I walk this lane until it is dull, and then I keep it dull.', 'Broken jars, loose donkeys, husbands. Once, a thief.'],
    more: [['rules', 'What gets a man in trouble here?', 'Another man\'s jar, another man\'s donkey, another man\'s roof. If somebody cries out, we come. Three of us, then the gate, then the general\'s men. You do not want the general\'s men.', 'If you must run, do not run past me. I dislike it.'], ['night', 'Is it safe at night?', 'For whom? If you carry a lamp, yes. If you carry a ladder, no.']],
    work: ['Honest work? I am glad to hear the word.', 'Better that than what I find most idle men at.'], bye: ['Walk slowly.', 'I shall be here.', 'Off with you. Slowly.'], thief: ['I know that face, and I know what was in the hands under it. One more cry on this lane and you come with me.'],
  },
  soldier: {
    greet: ['No standing at the post. ... Well, stand. What is it?', 'You have a tablet of the king? No? Then you have a question.', 'Peace, by the life of the king.'],
    who: ['{name}. From up the river. You would not know the village. Nobody does; we left.', '{name}. That will do.'],
    trade: ['I stand. When I have stood, another man stands. Then we eat, if it has come.', 'They promised me a field for this. I have seen the field. It is under water.'],
    more: [['ur', 'What do you make of Ur?', 'The beer is thin and the women laugh at how we say "barley". But the moon is very big here. I grant you the moon.'], ['general', 'What is the general like?', 'He knows how many spears there are, and he knows whose is dull. I sharpen mine.'], ['fight', 'Did you fight in the revolt?', 'We walked for a month. Then there was a morning. I do not tell the morning.']],
    work: ['You want work? Take this spear and I shall go home.', 'The colonels want everything carried and nobody to carry it.'], bye: ['Move along.', 'By the king\'s life, move.'],
  },
  boatman: {
    greet: ['Mind the rope!', 'Speak up, the water is talking.', 'Peace. She floats, before you ask.'],
    who: ['{name}. Water for a father and bitumen for a mother.', '{name}. You will hear me before you see me.'],
    trade: ['Down with the stream, singing. Up with the towrope, not singing.', 'Barley up, reeds down, and a priest now and then, who is sick.'],
    more: [['river', 'How is the river?', 'Low. She shows you her bones in this month. Keep to the outer side of the bend.', 'She is moving away from us. My father tied up where they are growing onions.'], ['toll', 'How does a boat pass the toll?', 'It ties up, it pays, it goes on. Or it goes by night without a lamp, I have heard, from bad men.']],
    work: ['Can you pole? Can you swim? The second matters more.', 'Everything that wants doing in Ur comes over this quay, so:'],
  },
  farmer: {
    greet: ['Off the furrow! ... Peace. Now speak.', 'If you are the tax, I am not here.', 'You have clean hands. City, then.'],
    who: ['{name}. Of this ditch.', '{name}. The oxen know it. Nobody else needs to.'],
    trade: ['Plough, sow, water, pray, reap, pay. Then one eats what is left standing.', 'A third to the owner, a share to the canal, and the birds do not ask.'],
    more: [['salt', 'What is that white on the ground?', 'Salt. It comes up a little farther each year. My grandfather grew wheat there. Now it is barley, and next it will be nothing.'], ['sky', 'Will it rain?', 'Look at the ants. No, I don\'t know either, but it is better than looking at the sky.']],
    work: ['Work he wants! Hold this. No? Then ask in the city.', 'We are always short of hands and never short of advice.'],
  },
  fisher: {
    greet: ['Sh. ... Gone. Well. What?', 'Smell that? Fresh. That is me, too, I am afraid.', 'Peace. Do not stand on the net.'],
    who: ['{name}. The carp call me something else.', '{name}. As it was at the last tide.'],
    trade: ['Net before dawn, sell by noon, mend till dark. The temple\'s share goes first, and it is never the small ones.', 'A net is a great many holes tied together. That is the whole craft.'],
    more: [['marsh', 'Is the marsh dangerous?', 'For a man who talks, very. The reeds all look alike, and they do not answer.', 'People hide out there. I fish round them.'], ['catch', 'What is biting?', 'Barbel at the bend, carp under the bank. Eels wherever you do not want them.']],
    work: ['Can you sit still for three hours? No one can. So ask in town.', 'I hear things at the fish steps:'],
  },
  herder: {
    greet: ['Don\'t run at them. They remember.', 'Peace. That one bites. No, that one.', 'You are the first today who does not chew.'],
    who: ['{name}. Forty-one of these and one of me.', '{name}. Count them with me and I will tell you again.'],
    trade: ['Out at dawn, in at dusk, and count. If the number is wrong, I am wrong, and I pay.', 'A lion took one in my father\'s day. In my day it is always men.'],
    more: [['sheep', 'Whose animals are these?', 'Nanna\'s, most of them. See the notch? A man who eats a notched sheep eats thirtyfold.'], ['dog', 'Is that dog good?', 'He is good to sheep. I could not promise you anything else.']],
    work: ['Can you count to forty-one all day long?', 'Nobody tells a herdsman anything. The sheep hear it first. But:'],
  },
  slave: {
    greet: ['Yes, master? I am expected back.', 'Peace, master. Is it for the house?', 'If I am seen standing, master, it will be talked of.'],
    who: ['{name}, master. That is the name they use.', '{name}, master. I had another. It was my mother\'s choice.'],
    trade: ['Water first, then the floor, then what they think of.', 'I am sent. It is the best part: from the door to the well nobody owns the road.'],
    more: [['free', 'Can you ever be free?', 'If it is said before witnesses and written, master. It is often said. It is not so often written.'], ['house', 'Are they good to you?', 'They are as they are, master. The bread is the same bread.']],
    work: ['Work, master? You may have some of mine.', 'I hear them talk while I pour:'], bye: ['Master.', 'I must run, master.'], thief: ['They would say it was I who took it, master. Please, do not stand here.'],
  },
  merchant: {
    greet: ['Between merchants: peace, and what have you got?', 'Ah, the man with the tin. Is there tin?', 'You have three years of road on your face. Speak, brother.'],
    who: ['{name}. My seal is good from here to Sippar.', '{name}. You have my name; I should like your credit.'],
    trade: ['Oil up the river, wool behind it, and letters asking where the silver is.', 'I put my silver in another man\'s boat and then I do not sleep. That is all trade is.'],
    more: [['price', 'What is worth buying now?', 'Oil, if you can carry it. The temple kitchens will take it at the precinct gate for more than the quay asks.', 'Whatever nobody else has thought of. If I knew it, I should not say it.'], ['mustal', 'Who leads the merchants these days?', 'Nobody. There was Sîn-muštal. Now there is a seal on a door, and five men who each think it is their turn.']],
    work: ['A man of your house, looking for work? These are the times.', 'I had this from a man who owes me, so it is probably true:'],
  },
  alewife: {
    greet: ['Sit down before you fall down! What will it be?', 'Straw or no straw?', 'Peace! Wipe your feet, and your face.'],
    who: ['{name}. If you drank here you know me. If you do not know me, you drank here a lot.', '{name}! And I know yours, from the other side of a tab.'],
    trade: ['Barley bread, dates, water, and three days of leaving it alone. The last is the skill.', 'I pour, and I listen, and I water nobody\'s beer who can still tell.'],
    more: [['beer', 'Which is the good beer?', 'The dark one at the back. The front one is for soldiers.', 'The good beer is the one before the one you regret.'], ['heard', 'What are they saying in here?', 'That the wall is coming down, that prices are going up, and that it is somebody else\'s round.']],
    work: ['I have a floor, a broom and no silver. No? Then:', 'Every man who hires drinks here afterwards.'], bye: ['Come back thirsty!', 'Mind the step. It has had six today.'],
  },
};

/** What a townsman's calling adds: found by the word in his title ("the potter"). */
const CALLING: [RegExp, string, string[]][] = [
  [/seal-cutter/, 'codex.seals', ['I cut a god, a king and a client into a stone the size of a finger. The client always wants to be taller.', 'Two shekels for a good one. Lose it, and you will have it cried in every street before noon.']],
  [/potter|kiln/, 'codex.beer', ['Clay, straw, water, fire. The fire decides. I have shouted at it; it still decides.', 'I throw thirty in a morning. Four crack. I tell people it is two.']],
  [/bak(er|ing)|oven|cook/, 'codex.kitchens', ['You slap it on the hot wall and take it off before it falls. That is baking. The rest is getting up.', 'A grain a loaf, and the crumbs belong to the pigeons.']],
  [/mason|carpenter|builder/, 'codex.wall_and_rampart', ['A wall is only mud that somebody took seriously.', 'We mend what the rain eats. The rain always has another appetite.']],
  [/smith|jewel|goldsmith/, 'codex.weighing_silver', ['The metal tells you when, by its colour. By the time you can explain the colour your eyebrows are gone.', 'Fire in front, creditors behind. I face the fire.']],
  [/barber/, 'codex.dress', ['Chins, heads, and everything that is said while I hold the blade. Men are very truthful then.', 'One lock I never touch without the owner\'s word. The law would have my hand for it.']],
  [/weav|wool|fuller|spinn/, 'codex.tin_and_textiles', ['A good cloth is three months of somebody\'s evenings. Then he feels it between two fingers and says "coarse".', 'Wool in, cloth out. The backache stays with me.']],
  [/leather/, 'codex.dress', ['Sandals, belts, shield covers. You get used to the smell. Your friends do not.']],
  [/reed|mat-|basket/, 'codex.furniture', ['Cut it green, dry it, split it, and it is a mat, a boat, a house or a pen. It depends on who picks it up.']],
  [/midwife|nurse|healer/, 'codex.health', ['I see them in and I see them out. Between the two they never come to visit.', 'Warm water, clean cloth, and a loud voice for the father.']],
  [/diviner|dreams|exorcist/, 'codex.divination', ['The gods write everything down. In livers, in oil, in dreams. Somebody must learn the hand.']],
  [/singer|musician|lament/, 'codex.festivals', ['I sing for the god at dawn and for my supper at dusk. He has never complained of the first.', 'There is a lament for a broken city. We have had to practise it too often.']],
  [/brew|beer/, 'codex.beer', ['Bread that you let go wrong, on purpose, with care. That is beer.']],
  [/donkey/, 'codex.donkeys_and_boats', ['Ten sila of barley a day for the beast, and something for me. The beast earns more.', 'A donkey knows two things: the way home, and that you are wrong.']],
  [/seal|surety|witness/, 'codex.witnesses', ['I stand beside a bargain and remember it. You would not think a man could live on that.']],
];
const ROLE_CODEX: Partial<Record<NpcRole, string>> = {
  fisher: 'codex.fish', boatman: 'codex.donkeys_and_boats', porter: 'codex.wages', priest: 'codex.prebends', scribe: 'codex.literacy', slave: 'codex.how_people_became_slaves',
  soldier: 'codex.soldiers', watch: 'codex.ward', merchant: 'codex.partnerships', alewife: 'codex.beer', farmer: 'codex.seasons', vendor: 'codex.barley_money', beggar: 'codex.population',
};

export type Walk = keyof typeof RAW;
/** Which of the sets speaks for him. */
export function walkOf(s: Pick<Speaker, 'role' | 'sex' | 'age'>): string {
  if (s.age === 'child' || s.role === 'child') return 'child';
  if (s.role === 'townsperson') return s.age === 'old' ? 'elder' : s.sex === 'f' ? 'woman' : 'man';
  return s.role;
}

const calling = (s: Speaker) => s.title && s.age !== 'child' ? CALLING.find(([re]) => re.test(s.title!)) : undefined;
/** The entry of the codex that his trade shows, if there is one. */
export function tradeCodex(s: Speaker): string | null { return s.age === 'child' ? null : calling(s)?.[1] ?? ROLE_CODEX[s.role] ?? null; }

/** "a potter": what one sees he is before one knows his name; null when the role's own word is better. */
export function calledBy(title?: string): string | null {
  const m = /\b(potter|baker|barber|carpenter|mason|fuller|leatherworker|midwife|jeweller|seal-cutter|musician|brewer|shepherd|weaver|onion-seller|bird-netter|reed-cutter|mat-weaver|boatman|fisherman|surveyor|sweeper|cook|gardener|oil-man|donkey-man)\b/.exec(title ?? '');
  return m ? `${/^[aeio]/.test(m[1]!) ? 'an' : 'a'} ${m[1]}` : null;
}

const topic = ([id, ask, ...say]: T): Topic => ({ id, ask, say, mark: MARK });
const cache = new Map<string, TalkSet>();
export function genericSet(s: Speaker): TalkSet {
  const w = walkOf(s), c = calling(s), key = `${w}|${c?.[1] ?? ''}|${c?.[0].source ?? ''}`;
  let set = cache.get(key);
  if (!set) {
    const r = RAW[w] ?? RAW['man']!;
    const greet: Record<Mood, string[]> = { warm: r.warm ?? WARM, neutral: r.greet, cold: r.cold ?? COLD, hostile: HOSTILE };
    set = {
      greet, work: r.work, bye: r.bye ?? BYE, thief: r.thief ?? THIEF,
      topics: [topic(['who', 'Who are you?', ...r.who]), topic(['trade', 'What do you do?', ...(c?.[2] ?? r.trade)]), ...r.more.map(topic)],
    };
    cache.set(key, set);
  }
  return set;
}
export const WALKS = Object.keys(RAW);

/** Said in place of a greeting when something is the matter. {o} is the owner of the thing or beast. */
export const LINES = {
  again: ['You again.', 'Back so soon?', 'Again? Well, speak.', 'You forgot something. No? You forgot to leave.'],
  againWarm: ['Twice in a day! Good.', '{n}! Still about?'],
  night: ['Who is that? Come into the light where I can see your hands.', 'At this hour? Say it softly, people sleep.', 'Honest men are on their roofs by now. So what are you?'],
  nightWatch: ['Who goes there? Oh. Walk with a lamp, will you?'],
  wanted: ['I don\'t know you.', 'I have not seen you. Go away, so that it stays true.', 'Not here! They are looking for you!', 'I know nobody. Least of all you.'],
  wantedWarm: ['{n}! Are you mad? They are all over the lanes. Get up on the roofs, go!'],
  callWatch: ['Here! He is HERE! Ṣabtāšu!', 'Neighbours! It is him! Here!'],
  suspect: ['Hold still a moment. A man of your height was cried on this lane not long ago.', 'You are out of breath. Why are you out of breath?'],
  suspectHold: ['Wait. No, wait. Yes. It IS you. You will come and explain that.'],
  trespass: ['Mannum atta? What are you doing in my house?', 'This is a house! It has a door, and a door has an outside!', 'Out! Before I call the neighbours!'],
  roof: ['Was that you on my roof? It leaks enough without you!', 'Get DOWN from there! The plaster is new!'],
  myBeast: ['That is my donkey you are sitting on! Get off! Šarrāqum!'],
  hisBeast: ['I know that donkey. That is {o}\'s donkey. Does {o} know where it is?', 'Is {o} lending out the beast these days? That is not like {o}.'],
  hisGoods: ['And does {o} know you are carrying that about?', 'That has a look of {o}\'s about it. No, no. I only say.'],
  busy: ['Not now, friend. You see how it is.', 'Hands full! Later!', 'Walk beside me if you like, but I cannot stop.', 'After this. After this!'],
  sorry: ['That is what the fox said, with feathers on his mouth. Well. I heard you.', 'Words are cheap this year. But I heard them.', 'No harm! Then walk softly, and let me see it.'],
  sorryAgain: ['You have said so already.', 'I heard you the first time. I am still thinking about it.'],
  noNews: ['Nothing that you have not heard.', 'You have had it all out of me. Go and make some news.', 'Everybody asks me that. I ask you!'],
  noWork: ['Nobody has asked for a man today that I know of. Try again after sunrise.', 'Not today. Ask by the gates tomorrow; they always want somebody in the morning.'],
  myWork: ['Ha! You have work already.', 'More? Finish what you have.'],
  jobNo: ['As you like. I shall be here.', 'Then somebody else will have it. Or nobody will.'],
  jobYes: ['Good. Go, then, go!', 'May Šamaš walk in front of you.'],
  leadEnd: 'If I can use you in it, I shall call you.',
  lost: { ask: 'I have lost my way.', say: ['It is there. The hole in the wall with the street behind it. Use it.', 'By the door, then, the same way as other people. And do not touch anything.'] },
} as const;
