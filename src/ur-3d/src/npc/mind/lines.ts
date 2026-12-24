import type { CrimeKind, NpcRole } from '../../core/api';
import type { Agent } from './agent';

/**
 * What people shout. The Akkadian is the composed set of bible §7 (plausible, not attested,
 * except lū šalmāta and the blessings); the English follows it, short.
 */
const ROLE_LABEL: Record<NpcRole, string> = {
  townsperson: 'A man of the quarter', vendor: 'A stallholder', porter: 'A porter', priest: 'A priest', scribe: 'A scribe',
  child: 'A child', beggar: 'A beggar', watch: 'A watchman', soldier: 'A soldier', boatman: 'A boatman', farmer: 'A field worker',
  fisher: 'A fisherman', herder: 'A herdsman', slave: 'A house slave', merchant: 'A merchant', alewife: 'The tavern-keeper',
};

export function roleLabel(a: Agent): string {
  if (a.looks.age === 'child') return a.looks.sex === 'f' ? 'A girl' : 'A boy';
  if (a.looks.sex === 'f' && (a.role === 'townsperson' || a.role === 'porter' || a.role === 'fisher' || a.role === 'farmer')) return a.looks.age === 'old' ? 'An old woman' : 'A woman';
  if (a.role === 'townsperson' && a.looks.age === 'old') return 'An old man';
  return ROLE_LABEL[a.role];
}

export const WARES: [RegExp, string[]][] = [
  [/fish/, ['Nūnū! Fish! Live fish!', 'Nūnū balṭūtum! Still jumping!']],
  [/date|onion|fruit/, ['Suluppū ṭābūtum! Good dates!', 'Dates! Onions! Sweet and sour!']],
  [/bread|cook|food/, ['Akalum emmum! Hot bread!', 'Bread! Hot from the wall of the oven!']],
  [/beer|tavern|ale/, ['Šikarum ṭābum! Good beer!', 'Good beer! Bring your own straw!']],
  [/pot|jar|clay/, ['Jars! Knock on them, they ring!', 'Pots! Not one of them leaks!']],
  [/wool|cloth|textile/, ['Wool! Feel the weight of it!', 'Cloth for the living and the dead!']],
  [/copper|metal/, ['Good copper! Ask anyone! Not him.', 'Copper! Bring your scales!']],
  [/oil/, ['Sesame oil! Clear as the canal in spring!']],
  [/reed|mat|basket/, ['Mats! Baskets! Dry reed, tight weave!']],
];
export const WARES_ANY = ['Kaspam šuqul! Weigh out the silver!', 'Come and look! Looking weighs nothing!', 'Kī maṣi? How much? Ask me how much!'];
export function wareLines(what: string | undefined): string[] {
  if (what) for (const [re, lines] of WARES) if (re.test(what)) return lines;
  return WARES_ANY;
}

export const CRY: Record<CrimeKind, string[]> = {
  theft: ['Šarrāqum! Thief!', 'Šarrāqum! Ṣabtāšu! Thief! Seize him!', 'He took it! I saw him! Šarrāqum!'],
  damage: ['Hey! Who pays for that?', 'He broke it! You all saw!', 'That was a good jar!'],
  shove: ['Hey! Keep your hands to yourself!', 'Did you see that? He pushed him!'],
  assault: ['He struck him! Stop him!', 'Ṣabtāšu! Seize him!', 'Leave him alone!'],
  trespass: ['Mannum atta? Who are you? Out!', 'Atlak! Get out of there!', 'There is a man in the house!'],
  sacrilege: ['Not there! That is the god\'s!', 'Sacrilege! Nanna sees you!'],
  animal_theft: ['That is not your donkey!', 'Šarrāqum! He is taking the beast!'],
  boat_theft: ['The boat! Šarrāqum! He has the boat!'],
  evading: ['There he goes!', 'He is running!'],
  smuggling: ['Kanīkka! Where is your sealed tablet?'],
};
export const VICTIM: Partial<Record<CrimeKind, string[]>> = {
  theft: ['Šarrāqum! Thief! That is mine!', 'My goods! Ṣabtāšu! Seize him!'],
  damage: ['My jar! You will weigh out silver for that!', 'You broke it! You broke it!'],
  assault: ['He hit me! You all saw it!'],
  animal_theft: ['My donkey! Šarrāqum!'],
  boat_theft: ['My boat! Come back here!'],
};
export const NOTICED = ['Where is my... Who took it? Šarrāqum!', 'It was here. It was right here!'];
export const SHOVED = ['Watch it!', 'Oaf!', 'Are you blind?', 'By Nanna, my elbow!'];
/** Up again after he was put in the dust. */
export const GOT_UP = ['I know your face! I know your father\'s DOOR!', 'My whole house will hear of this! Tonight!', 'You are home one day, and you hit people?', 'Go on, run! I know where you sleep!'];
export const FIGHT_BACK = ['You want a fight? Here!', 'Come here, then!', 'I will crack your seal for you!'];
export const RUN_AWAY = ['Help! Help me!', 'Leave me be!', 'Neighbours! Neighbours!'];
export const DODGE = ['Hey! Slow down!', 'Mind the jars!', 'Imērka kīl! Hold your donkey, man!', 'The river is the other way!', 'Where is the fire?'];
export const IN_THE_WAY = ['Out of the way!', 'Stand aside, man!', 'Move, or carry it yourself!'];
export const JEER = ['Run! Run! They are behind you!', 'Fat legs! Fat legs!', 'Do it again!', 'He runs like a goose!', 'My sister is faster!'];
export const CHASE: Partial<Record<NpcRole, string[]>> = {
  watch: ['Iziz! Stop!', 'Stop in the name of the ward!', 'Ṣabtāšu! Seize him!', 'Cut him off!'],
  soldier: ['Iziz! Stand!', 'Stand, or you will lie down!', 'In the General\'s name, stand!'],
};
export const CHASE_ANY = ['Šarrāqum! Stop him!', 'Come back here!', 'Give it back!'];
export const LOST = ['Where did he go?', 'He was here. He was just here.', 'Which way? Which way?'];
export const GAVE_UP = ['Gone. The marsh can have him.', 'Let him run. I know his face.', 'Atlak, then! And stay gone!'];
export const POINTED = ['That way! He went that way!', 'There! Behind you!', 'Over there, running!'];
export const ROOF = ['He is on the roof!', 'Alkam! Come down!', 'Up there! Look!'];
export const WATER = ['He is in the water!', 'Let him swim. The river judges.'];
export const YIELD = ['Enough! Enough!', 'I yield!'];
export const GREET_STRANGER = ['Lū šalmāta, stranger.', 'Peace, stranger.', 'New sandals? You are not from this lane.', 'Mannum atta? Do I know you?'];
/** {n} is the player's name. */
export const GREET_KNOWN = ['Lū šalmāta, {n}!', '{n}! Sîn and Ningal keep you!', 'There goes {n}.', '{n}! Still on your feet?'];
export const GREET_COLD = ['You. I remember you.', 'Atlak! Go away!', 'Hold on to your jars, everyone.', 'Walk on, {n}. Walk on.'];
export const GREET_WARM = ['{n}! Come and drink with us!', 'Here is a good man. Lū šalmāta, {n}!'];
export const PLAYER_NAME = 'Nūr-Sîn';
export const TAG = ['You are it!', 'Cannot catch me!', 'Not fair! Not fair!'];
export const HYMN = ['Nanna zà-mí! Praise be to Nanna!', 'A uru-ĝu! Alas, my city!'];
export const BEG = ['A little barley, for Nanna\'s sake.', 'A crust. The gods count crusts.'];
