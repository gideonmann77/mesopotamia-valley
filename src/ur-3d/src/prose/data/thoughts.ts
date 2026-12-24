import { A, after, before, HOME, I, OATH, pool, TABLET } from './dsl';

/**
 * What goes through Nūr-Sîn's head (docs/world/protagonist.md): thirty-two, a small merchant, home
 * after nearly three years in the north, in the lanes he ran as a boy. Wry, short of silver, and not
 * as calm as he makes out. One or two sentences, never more than thirty words.
 */
const B = 'research_notes/Ur 3D city/city_bible.md';
export const THOUGHTS = pool('thought', {
  // ───────────── coming into a quarter ─────────────
  'district:old_quarter': [
    'I could walk these lanes blind. As a boy I did, for a bet, and lost a tooth on Kunî\'s doorstep.',
    'They have not widened the lanes. I have widened.',
    'Everyone here knows my father\'s name, and what he paid for his donkey.',
    I('The street has climbed another hand since I left. One day we shall go down into our houses by ladder.', `${B} §3.4: rubbish raised the lanes`),
    'Three years away, and the same dog looks at me as if I had gone out for bread.',
    'Bread, dung smoke, somebody\'s onions. If I went blind and deaf I would still know I was home.',
  ],
  'district:precinct': [
    'I always lower my voice in here. Nobody ever told me to. The walls do it.',
    'My mother washed my neck before she would bring me through this gate. I still feel the cloth.',
    'So much brick, and every one of them carried by someone who was not thanked.',
    'The priests walk as if the ground were asleep.',
    'If the god sees into a man\'s purse, he will think I have come to beg.',
  ],
  'district:clergy_quarter': [
    'Clean doorsteps. I was thrown out of this quarter once for eating a melon.',
    'They speak softly here because the walls are thin and the neighbours are educated.',
    'You can smell the difference: less fish, more juniper.',
    'Every second man here is a priest, and every man here lends silver.',
    'My father used to say: count your fingers after a purifier blesses your hand.',
  ],
  'district:south_quarter': [
    'Straight streets. You can see who is coming, which is why nobody here ever borrows anything.',
    'As boys we came here to look at the yards. A yard! For nothing! For a tree to stand in!',
    'Big doors, and half of them have not been opened since the rebels went.',
    'The rich build their walls plain, so that nobody will know. Everybody knows.',
    'It is so quiet I can hear my sandals cost less than theirs.',
  ],
  'district:north_quarter': [
    'Fish on the wind, fish on the walls, fish in the talk. My mother would have held her veil to her nose.',
    'The harbour was full once. My grandfather crossed it on the decks and never wet a foot.',
    'Harbour children swim before they walk. I learned at nine, by being pushed.',
    'Mud where there were masts. Nobody has said the word yet, so I shall not either.',
    'A man can still get a boat here with no questions. He can also get a hole in it.',
  ],
  'district:west_quarter': [
    'Kiln smoke. It gets into the bread here, and nobody minds, because it is hot.',
    'We were told not to come here as boys, so I know it very well.',
    'Half the jars in my father\'s store were born on this street.',
    'The poor of Ur live nearest the river, so that the river has something to do.',
    'Thumbs everywhere: in the pots, in the plaster, in the bread. This is where the city is pinched into shape.',
  ],
  'district:east_quarter': [
    'Everything that comes into Ur comes along this street, and stops, and is sold twice.',
    'Donkeys have the right of way. They have never been told so. They simply have it.',
    'Barracks, taverns, khans. A man could be born at one end of this street and robbed at the other.',
    'More soldiers than I remember. More Babylonian than I like in the shouting.',
    'My father sold cloth here, in the good years, from a mat no wider than himself.',
  ],
  'district:karum': [
    'Tin, tar and shouting. I have stood on nine quays between here and Aššur, and this is the one I dreamed about.',
    'Here a man is what he owes. It is very restful, once you know the sum.',
    I('Debts fall due at the quay. My father hated the smell of it, and came every day.', `${B} §1.5: loans were repaid "at the quay of Ur"`),
    before(OATH, 'Sîn-rēmēni lives on this quay, in a house with a new door. I would like to know whose twenty shekels hung it.'),
    'Porters are looking at my shoulders. I am being priced.',
    'The river brings everything here except the people I am waiting for.',
  ],
  'district:rampart': [
    'I rolled a cheese down this bank once. It got further than I have.',
    A('Ur-Nammu heaped this up, they say, basket by basket. Now they carry it off basket by basket. The basket does not mind which.', `${B} §1.4`),
    'It was always there. I never looked at it, the way you never look at your own roof until it rains.',
    'A wall takes a king five months to build. I wonder what it takes one to forget why.',
    'From up here the city looks like something someone put down and meant to come back for.',
  ],
  'district:river': [
    'Brown, wide, in no hurry. It has carried everything I ever owned, and wetted most of it.',
    'It has moved again. My father showed me a bank out there with a poplar on it. No bank. No poplar.',
    'The river judges, they say. I should like to know who judges the river.',
    'It took me north on the end of a rope, and has brought me home three years late.',
  ],
  'district:marsh': [
    'My uncle Ṣilli went into these reeds for ducks and came out with a wife. Nobody speaks of the ducks.',
    'In here a man is a noise, and after a while not even that.',
    'The reeds close behind you like a curtain. As a boy I loved that. I am less sure now.',
    'No walls, no tax man, no neighbours. I see why people come. I see why they come back.',
    'Something is looking at me. Several somethings. I hope they are frogs.',
  ],
  'district:fields': [
    'So much sky. A lane-bred man wants to put his hands on his head and hold it down.',
    'Barley is patient. It is the only thing in Ur that pays back what you lend it, and more.',
    I('White patches in the low field. Salt. There were fewer when I was a boy, and nobody cried them out either.', `${B} §1.6: salt-white fallow`),
    'The farmers look at my hands and are polite.',
    'Out here you see the whole city at once: one great stair, and a lot of us sitting round its feet.',
  ],

  // ───────────── named places ─────────────
  'place:place.family_house': [
    'Twelve courses of baked brick. My father counted them aloud whenever a guest was late.',
    'I hit my head on the lintel. Good. It is the right house.',
    after(HOME, 'I came in listening for her. Somebody will have to tell my ears.'),
    'The front room is let to a weaver. There is a stranger\'s child asleep where I kept my beetles.',
  ],
  'place:place.hendursag_chapel': [
    'The red bull-man still guards the door. I was so afraid of him I used to bring him dates.',
    'Mother left our papers with this god. He walks the streets at night with a torch, so at least he is awake.',
  ],
  'place:place.ninshubur_chapel': [
    A('Nobody knows what the brick stand in the middle is for. I have heard nine answers, and given two of them.', 'codex.five_ways_pedestal'),
    'Five lanes meet here, and every one of them has an opinion.',
  ],
  'place:place.cook_shop': [
    'Ummī-ṭābat\'s hatch. I burned my whole mouth here at seven and came back the next day.',
    'The stew never ends. She adds to it. There may be a turnip in there from before the revolt.',
  ],
  'place:place.lane_of_booths': [
    'Seals, sandals, charms against toothache. I once bought a whistle here that only the dogs admired.',
  ],
  'place:place.coppersmith': [
    'Three beats and a rest, three beats and a rest. I learned to walk to that hammer.',
  ],
  'place:place.school_house': [
    'I had two winters in here. I can write my name, a sheep, and half of an apology.',
    'The boys are chanting. Tu, ta, ti. My palms have started to hurt from memory.',
  ],
  'place:place.grain_merchant': [
    'Barley measured to the grain. There is a boy in the cellar who is part of somebody\'s arithmetic.',
  ],
  'place:place.house_of_ili_ippalsam': [
    'He calls everyone brother. I have seen what he does to his brothers.',
    'Amat-Ninsun pawned a tablet of ours in there to buy beer for a funeral. I owe that house politeness.',
  ],
  'place:place.house_of_ea_nasir': [
    A('Ea-nāṣir\'s house. Dead before my father was grown, and the copper is still not good.', 'codex.ea_nasir; UET 5 81'),
    'Boys dare each other to knock here and shout "Good copper!" I am too old for it. Nearly.',
  ],
  'place:place.house_of_abisum': [
    'Two stairs, nineteen courses, and a guard who looks at your hands. The General lives as he fights: up high.',
  ],
  'place:place.widows_house': [
    'Lamassāni\'s spindle never stops. I think if it did, the lane would fall over.',
  ],
  'place:place.khan': [
    'Nineteen rooms, and in every one a man from somewhere else, lying about the road.',
  ],
  'place:place.tavern_five_ways': [
    'Named for the strainer. Everything in here has been through something fine and come out thinner.',
  ],
  'place:place.tavern_reed_boat': [
    'Bēltāni gave me my first beer. She also gave my father the bill.',
    'Everything I know about law I learned by listening to men lose their cases in here.',
  ],
  'place:place.tavern_harbour': [
    'The Heron. You stand on one leg because someone is using the other.',
  ],
  'place:place.tavern_gate': [
    'Donkey-men drink like donkeys: long, serious, and without looking up.',
  ],
  'place:place.tavern_potters': [
    'They serve it in the jars that did not sell. Mind your lip.',
  ],
  'place:place.toll_station': [
    'I showed that officer my tablet of the king, and he read it as one reads a stain.',
    'A tenth for the king. The king has never carried a tenth of anything.',
  ],
  'place:place.merchants_assembly': [
    'My father sat on that third bench for eleven years, and got up from it owed money.',
    before(OATH, 'They all smiled at me. It is how a merchant says: we have heard, and we are not going to be the ones to mention it.'),
  ],
  'place:place.house_of_sin_remeni_rival': [
    before(TABLET, 'My father\'s partner. He wept for me, he says. The plaster is new, the door is cedar, and he wept.'),
    before(OATH, 'He called me "friend" twice before the gate was open. My father kept a tally of that word.'),
    after(OATH, 'He would not swear. I thought I would feel taller, passing this door. I feel about the same, but I pass it slower.'),
  ],
  'place:place.house_of_sin_mustal': [
    'A seal across the door, and a soldier to look at the seal. When I left, he gave me his blessing from that step.',
    'He was chief of us all. Now children lower their voices for a shut door.',
  ],
  'place:place.boat_landing': [
    'She came here every day a boat was due. An old woman, for three years, counting other people\'s sons.',
    'The seventh step has a notch. I made it, with my first knife, on the day I got my first knife.',
  ],
  'place:place.quay_market': [
    'Onions, mats, salt. If you want to know what a city is afraid of, ask the price of its onions.',
  ],
  'place:place.fish_landing': [
    'The gulls here have better manners than the buyers.',
  ],
  'place:place.uruk_huts': [
    'They had houses in Uruk. One woman still sweeps the threshold of a reed hut, twice a day, as if it were brick.',
  ],
  'place:place.donkey_yard': [
    'Every donkey in this yard is six years old, sound, and gentle. They have been so since I was a boy.',
  ],
  'place:place.quay_storehouse': [
    'It smells of other people\'s money: wool grease, oil, and something that died behind the sacks.',
  ],
  'place:place.great_gate': [
    'Two towers, once. We used to shout our names into the passage, and it gave them back bigger.',
    'Nergal-ḫāzir still stands there asking who goes. The gate has gone from round him, and he has not been told to stop.',
  ],
  'place:place.gate_tower_post': [
    'A soldier up there is mending his sandal with a priest\'s thread. I did not see that.',
  ],
  'place:place.gate_well': [
    'If it was said anywhere in Ur, it was said here first, by a woman with a full jar and all morning.',
  ],
  'place:place.masons_yard': [
    'They built it, now they are paid to unbuild it. "Same wage," one told me. "Less measuring."',
  ],
  'place:place.gatekeepers_house': [
    'Awat-Aya lets a room to the very soldiers who are eating her husband\'s gate.',
  ],
  'place:place.barracks': [
    'I can hear three hundred men not being paid.',
  ],
  'place:place.south_tower_rubble': [
    'Good baked brick, lying about like loaves. At night the heap gets smaller. In the morning nobody has seen anything.',
  ],
  'place:place.enki_temple': [
    'Built on the wall itself. Even the king\'s order has to walk round a god.',
    I('From these steps you can see Eridu, a tooth on the edge of the plain. They say the first city. They say that of all the empty ones.', `${B} §1.6`),
  ],
  'place:place.ningishzida_temple': [
    'A small god with a door to the dark. People bring him very small offerings, and come away quickly.',
  ],
  'place:place.dublamah': [
    A('A gate that was walled up long ago, and still the most important door in Ur. You go up to it, and swear, and stay outside.', 'codex.dublamah'),
    before(OATH, 'Men have gone grey in front of that wall with their hand in the air. I wonder how his will look up there.'),
  ],
  'place:place.gate_of_nanna': [
    'The elders sit in the shade and the claims sit in the sun. That is most of the law.',
  ],
  'place:place.nanna_great_court': [
    'It opens in front of you like cold water. All that light, and one man sweeping it.',
  ],
  'place:place.ganunmah': [
    'Walls three paces thick, to keep butter in. The god must be very fond of butter.',
  ],
  'place:place.ningal_temple': [
    A('A king\'s sister lived in the north half, once, and nobody walked under her window. The window is still there. So is nobody.', 'codex.no_en_priestess'),
  ],
  'place:place.gipar_court_c7': [
    'Hammurabi\'s black stone. I can read the numbers and the word for "king". That is probably the gist.',
  ],
  'place:place.en_cemetery': [
    'Someone walled the dead ladies in, so they would not be disturbed. Or so that we would not.',
  ],
  'place:place.ningublaga_temple': [
    'They bring out the god\'s own weapon for you to swear by. It is quite small. It works very well.',
  ],
  'place:place.inanna_temple': [
    'My aunt left a bead here every spring for a husband. She got three. She said stop when you are ahead.',
  ],
  'place:place.ziggurat_terrace': [
    'From below it is a mountain. From here it is a great many bricks, which is worse.',
    'I am standing where only priests stand. It is windier than I expected. Nobody ever mentions the wind.',
  ],
  'place:place.purification_priests_house': [
    'Four brothers, one house, and a father who left them a curse apiece. You can hear them being polite from the street.',
  ],
  'place:place.diviners_house': [
    'A sheep went in there this morning with a question in it.',
  ],
  'place:place.house_of_iddin_ningal': [
    'The landlord comes by every evening to look at his own wall. The tenant comes out to look at the landlord.',
  ],
  'place:place.house_of_ibbi_ilabrat': [
    'The chief mason\'s own wall has a crack you could post a loaf through.',
  ],
  'place:place.little_square': [
    'A well, a fig, somewhere to sit. If I were an old man I would be here already.',
  ],
  'place:place.temple_of_gula': [
    'The healing goddess likes dogs. One is asleep on her step with the face of a very expensive physician.',
  ],
  'place:place.villa_of_balmunamhe': [
    'He is so rich that he is on first terms with his oxen. I counted eleven. He saw me counting, and was pleased.',
  ],
  'place:place.shut_villa': [
    'They took the beds and left the door. Someone has been sweeping the step. I do not like that.',
  ],
  'place:place.potters_yard': [
    'Five hundred jars drying in rows, all with their mouths open, like a school.',
  ],
  'place:place.harbour_storehouse': [
    'Built for the ships of Dilmun. Now it holds rope, and the smell of rope.',
  ],
  'place:place.temple_date_grove': [
    'Under the palms it is always evening. I had my first kiss here, and my first beating, within the hour.',
  ],
  'place:place.threshing_floor': [
    'Bare now. At harvest we slept out here on the straw, and woke up with it in places I will not list.',
  ],
  'place:place.canal_sluice': [
    'Lift one board and you have made a field. Forget one board and you have made an enemy.',
  ],
  'place:place.fishermans_hut': [
    'Nets, smoke, a pot with something looking out of it. I have stayed in worse houses with doors.',
  ],
  'place:place.sheepfold': [
    'The dog has decided I am a sheep of poor quality.',
  ],

  // ───────────── first sight of the big things ─────────────
  'see:ziggurat': [
    'There it is. At Aššur I used to look for it out of habit, over the roofs, and find only sky.',
    'You never lose your way in Ur. You only lose the wish to admit where you are.',
    'The low sun is on the stair. When I was small I thought it was lit from inside.',
  ],
  'see:north_harbour': [
    'That was water, all of it. A boat is lying on its side out there with grass in its mouth.',
    'The harbour has a tide-line of old oars. My grandfather would have wept. He would have sold the oars first.',
  ],
  'see:west_harbour': [
    'Herons standing about in the west basin, like creditors.',
  ],
  'see:breach': [
    'There is sky where the wall should be. It looks like a mouth after a fight.',
    'So it is true. We heard it at Sippar and laughed. Who would pull down Ur\'s wall?',
  ],
  'see:river': [
    'Low water. The bank is showing its ribs.',
    'All of it came past Babylon first. I try not to hold that against it.',
  ],
  'see:gipar': [
    'Ningal\'s house. Half of it has smoke rising. The other half has pigeons.',
  ],
  'see:karum': [
    'Masts! Not many. I counted, of course. I am my father\'s son.',
  ],
  'see:marsh': [
    'The reeds go on until they are sky. The city ends, and nobody has put up a sign.',
  ],
  'see:kilns': [
    'Smoke over the brick kilns. They are baking new ones, a short walk from where they are smashing the old.',
  ],
  'see:great_gate': [
    'The great gate has lost its teeth. I came through it on my father\'s shoulders and had to duck.',
  ],
  'see:wall': [
    'From here it still looks whole. If you half close your eyes, and do not listen to the hammers.',
  ],
  'see:enki_temple': [
    'Rim-Sin\'s little temple, up on the wall. The old Rim-Sin. One learns to say which.',
  ],
  'see:canal': [
    'The canal. I have fallen in it at five different ages.',
  ],
  'see:ehursag': [
    'A palace, they say, and now a hill with goats. Kings should have to look at it once a year.',
  ],

  // ───────────── the hours, the moon, the weather, the months ─────────────
  'hour:dawn': [
    'Querns. The whole city wakes up with its teeth grinding.',
    'First light on the top step, then the next, then the next. The god comes downstairs like anyone else.',
    'Cold brick under my feet. For a breath I am nine, and late.',
    'Somebody on the next roof is folding a blanket and pretending not to look at me.',
    'The bread is not out yet, and already two people are quarrelling about it.',
  ],
  'hour:morning': [
    'A good hour for business. Nobody has lied yet.',
    'The sun has reached the bottom of the lane. It gets there about as often as the overseer.',
    'Everyone is walking fast and carrying something. I should pick something up.',
    'Doors open, slops out, donkeys in. I have missed being nearly hit.',
  ],
  'hour:noon': [
    'No shadow to speak of. Even the dogs have stopped having opinions.',
    'Every sensible person is indoors. That leaves me, the flies, and the soldiers.',
    'The plaster is so bright it hums.',
    'At noon the whole city shuts one eye.',
  ],
  'hour:afternoon': [
    'The light has gone the colour of beer. I take it as advice.',
    'Shadows are coming out from under things and stretching their legs.',
    'The long part of the day, when debts are remembered.',
  ],
  'hour:dusk': [
    'Smoke lying flat over the roofs. Every house in Ur is about to eat, and I can smell who can afford to.',
    'The swallows go in and the bats come out, and for a moment they share.',
    'My mother used to call us home at this hour from the roof, by name, in order of who was in trouble.',
    'Red all the way up the stair. Even the poor quarter looks as if somebody paid for it.',
    'Doors are being barred, one after another, all the way down the lane. It sounds like someone counting.',
  ],
  'hour:night': [
    'Dark. A man\'s whole city shrinks to what his feet can remember.',
    'A crack of lamplight under a door, and someone laughing behind it. That is the loneliest sound I know.',
    'Frogs by the canal, a baby, a dog, another dog\'s reply.',
    I('The watchman coughs before every corner, so as not to surprise anyone he would have to arrest.', 'person.ili_remanni; the watch is attested, the cough is not'),
    'Everything I am afraid of is awake now, and so am I.',
  ],
  'hour:deep': [
    'Nobody is up at this hour but bakers, thieves and men who owe. I count for one and a half.',
    'It is so still that I can hear the wall losing a brick.',
    'The dead are under the floors and the living are on the roofs. I am the only one in between.',
  ],
  'moon:new': [
    'A crescent thin as a nail paring, and lying on its back like a boat. A new month. All debts one month older.',
    'The new moon. Somewhere behind me an old woman is pouring water for her dead, and naming them.',
  ],
  'moon:half': [
    'Half a moon. Enough to be seen by and not enough to see with.',
    'The god is halfway through some work of his own. He does not look down.',
  ],
  'moon:full': [
    'Full moon over his own house. You could read a contract up here. You could seal one, and be sorry by daylight.',
    'So bright that the roofs look wet. No night for thieves. A fine night for being mistaken for one.',
  ],
  'moon:dark': [
    'No moon at all. The priests say he is resting. Everyone locks up anyway.',
    'In Nanna\'s own city, no Nanna. It is like coming home and finding the chair empty.',
  ],
  'weather:rain': [
    'Rain! Everyone runs for the washing, and then stands in the doorway with their hand out, smiling.',
    'It hits the dust and the whole lane smells of new pots.',
    'Our roof is reeds, mud and hope, and Amat-Ninsun has put a bowl under the hope.',
    'The gutters are spitting. As boys we stood under them on purpose. I have moved over, a little.',
  ],
  'weather:mud': [
    'The lane has taken my sandal and is thinking about the foot.',
    A('That is why we build the thresholds high. The street comes to visit every winter.', 'docs/world/events.md: raised thresholds, UE VII pp. 16-17'),
    'Mud to the ankle. The rich are sending someone else\'s ankles.',
  ],
  'weather:cold': [
    'Cold enough to see my own breath. In Aššur they would call this spring, and be unbearable about it.',
    'The wind comes off the north like a man with a claim.',
    'I should have bought the thick shawl. I sold the thick shawl.',
  ],
  'weather:heat': [
    'The air has weight. One could sell it by the sila.',
    'Even the river is lying down.',
    'Hot. I shall do one thing today, and it will be small.',
  ],
  'weather:clear': [
    'A sky with nothing in it. After three years of northern cloud I keep checking.',
    'One of those days when the edges of everything have been sharpened.',
  ],
  'month:8': ['Sowing month. All over the plain men are throwing away good barley and calling it sense.'],
  'month:9': ['The ninth month. Mud and patience, and the king\'s men asking after the canal rota.'],
  'month:10': ['The cold month. They have called the great festival by its name and will find out who can still afford a sheep.'],
  'month:11': ['The barley is up, green as a lie.'],
  'month:12': ['Shearing. The whole of the south road smells of sheep who have been told nothing.'],
  'month:1': ['A new year. We shall learn what the king did in the old one when they tell us its name.'],
  'month:2': ['Gold to the edge of the world, and every debtor in Ur looking at it with his fingers moving.'],
  'month:3': ['Brick-making month. You could bake one by leaving it out and speaking to it firmly.'],
  'month:4': ['The month they weep for the city. This year they may not need the drum.'],
  'month:5': ['Dust in the bread, dust in the beer, dust on the god.'],
  'month:6': ['Date harvest, and boys being sick behind the palms. Some rites need no priest.'],
  'month:7': ['Nanna\'s boat goes out this month with its lamps lit. I held a rope once. I have told everyone I ever met.'],

  // ───────────── the first time he does a thing ─────────────
  'do:theft': [
    'Well. That is what my hand looks like with another man\'s goods in it.',
    'I weighed silver honestly in nine cities to come home and do this in the first week.',
    'My father would have turned the jar over, found the maker\'s mark, and taken it back. I have kept walking.',
  ],
  'do:roof': [
    'Up here it is one great mud field with holes in it, and people living in the holes.',
    'I had forgotten that the roofs are a second city, and that nobody up here pays toll.',
    'My knees remember this better than they forgive it.',
  ],
  'do:roof_other': [
    'Somebody\'s bedding, somebody\'s onions. I am walking on a stranger\'s ceiling, and his ceiling is listening.',
  ],
  'do:ride': [
    'He knows the way. I know the way. It is not the same way.',
    'Dignity is a matter of sitting well back and looking as if you chose this.',
  ],
  'do:boat': [
    'It turns when I do not and does not when I do. Exactly like the last boat.',
    'My father was sick in every boat he ever owned. He owned four.',
  ],
  'do:swim': [
    'Cold, brown and in both ears. Welcome home.',
    A('They throw men in here to find out the truth. So far I am innocent, and there is a reed up my nose.', 'codex.river_ordeal'),
  ],
  'do:night': [
    'My first night out in my own city in three years. It has kept my place, I think. It has not kept my purse.',
  ],
  'do:arrest': [
    'So that is the Dublamah from the other side. The elders remembered my father. It made it worse.',
    'They wrote my name down. It is well written. I have never seen it look so guilty.',
  ],
  'do:beaten': [
    'I shall sleep on my front, and think about the word "superior".',
  ],
  'do:sacrilege': [
    'If the god was asleep, I have been very quiet. If he was not, I have been very stupid.',
    'A child of the Lane of the Booths, on the god\'s own brick. Mother, look away.',
  ],
  'do:trespass': [
    'Somebody\'s supper is on the fire, and it is not mine. I should not be learning their names.',
  ],
  'do:shove': [
    'He went over like a stack of baskets. I did mean it. I did not mean all of it.',
  ],
  'do:strike': [
    'My hand hurts. They never put that in the soldiers\' songs.',
  ],
  'do:break': [
    'Every pot breaks in the end, the potters say. They say it cheerfully.',
    'That was forty years of somebody\'s grandmother.',
  ],
  'do:buy': [
    'He watched the beam, I watched his thumb. It is good to be home.',
  ],
  'do:sell': [
    'Sold. I have already begun to think I let it go too cheap, which means the price was right.',
  ],
  'do:squares_won': [
    'Seven home. My grandfather taught me that game to teach me patience. I learned the game.',
  ],
  'do:squares_lost': [
    'He rolled what he needed every time. I shall ask to see those knucklebones, from a distance.',
  ],
  'do:race_won': [
    'First round the wall! I shall mention it only when spoken to, or when near people.',
  ],
  'do:range_won': [
    'Beat the boys at their own sling. They are nine. It still counts.',
  ],
  'do:job_done': [
    'Paid. I walked in owing the day nothing and came out ahead by a supper.',
    'That is one more person in Ur who will nod before I do.',
  ],
  'do:job_failed': [
    'I shall take a longer way home, by streets where nobody asks.',
    'Not every jar gets there. My father said that too, though never to the customer.',
  ],
  'do:grabbed': [
    'I can still feel his fingers round my arm. Potter, by the grip. Or somebody\'s father.',
  ],
  'do:loose': [
    'Loose! He has a handful of my shawl. I hope it suits him.',
  ],
  'do:bribe': [
    'He put it away without looking at it. A man who does not look has looked before.',
  ],
  'do:down': [
    'I woke with the taste of the lane in my mouth. It has not improved since I was six.',
  ],
  'do:sleep': [
    after(HOME, 'I slept over my father, my mother and two brothers who never got names. It was a good night. They are quiet people.'),
  ],
  'do:festival': [
    'So many people, all facing one way. I lost my mother in a crowd like this once, and was fed by eleven strangers.',
  ],
  'do:donkey_own': [
    'I own a donkey. I am therefore a man of substance, and that substance needs to be fed.',
  ],
  'do:mapped': [
    'All of it, from up here. I could cover the house I was born in with one thumb. So I do.',
  ],
  'do:rich': [
    'Ten shekels. I have never carried so much of my own. Everyone\'s eyes have become very round and very low.',
  ],
  'do:poor': [
    'I can hear my purse, and what I hear is the string.',
  ],

  // ───────────── the watch (said when it is over) ─────────────
  'heat:1': [
    'They are pointing. It is only pointing. I shall walk like a man with an aunt in this street.',
    'Someone has said "thief" and someone else has said "where", and there I am, in the middle of the sentence.',
    'That was a look. I know that look. It is on its way to fetch a cousin.',
  ],
  'heat:over2': [
    'Neighbours with sticks. I know those sticks. They prop up those same neighbours\' awnings.',
    'Gone. My heart is still running; it will catch me up.',
    'I must learn to steal from slower streets.',
  ],
  'heat:over3': [
    'They barred the gates for me. For me! My father was never once worth a bar.',
    'The gate watch runs well, for men who spend their lives leaning.',
  ],
  'heat:over4': [
    'Soldiers. Axes. For a moment there I was a province.',
    'I ran past my own door and did not dare look at it. That is a new kind of poor.',
  ],
  'heat:over5': [
    'The whole garrison. I have cost the king more this evening than my family earned him in two reigns.',
    'I should leave the city. I came three years\' road to get back into it. I shall leave tomorrow.',
  ],

  // ───────────── standing still ─────────────
  'idle:old_quarter': [
    'Imgur-Sîn has sat on that same step since my father was a boy. I believe the house was built behind him.',
    'A woman is telling a shut door exactly what she thinks of it. The door is getting the worst of it.',
    'Somebody is frying onions with intent.',
    'If I stand here long enough, someone will ask me what I am standing here for, and then ask after my liver.',
    'Pirhum just ran past with something under his shirt. I did not see it. I hope it was bread.',
    after(HOME, 'Her voice was good for three lanes. I keep standing where I ought to be able to hear it.'),
    'That drain has been blocked since the days of King Hammurabi. It should have a stela.',
  ],
  'idle:precinct': [
    'A sweeper goes by, and behind him the dust sits down again.',
    'Harps, somewhere behind three walls. Someone is learning the same bar I am now learning.',
    'They say each brick has the king\'s name on it. All that writing, all facing inward.',
    'A dove has built on the god\'s own cornice. Nobody has asked for her tablet.',
    'I count eleven doors, and a man in each one whose work is to say no.',
  ],
  'idle:clergy_quarter': [
    'Somebody\'s son is reciting the names of trees. He has reached the poplar, and his mother has reached the end.',
    'A priest passed, barefoot, clean as an egg. He owes my neighbour two shekels.',
    'It is so quiet I can hear a tablet being disagreed with.',
    'They burn juniper here to cover the smell of money.',
  ],
  'idle:south_quarter': [
    'A pomegranate hangs over that wall. It is on the street side. In law it is a very interesting pomegranate.',
    'One could fit our whole house into that yard, and still have room for the argument about it.',
    'Somebody\'s servant is watching me from a roof. She has a broom, and authority.',
    'Balmunamhe\'s oxen went by. They were better dressed than I am.',
  ],
  'idle:north_quarter': [
    'A net is drying across the whole lane, and everyone ducks, and nobody says a word about it.',
    'Two old boatmen are arguing over where the channel was. They are both pointing at mud.',
    'A heron has been fishing that puddle since I got here. I admire it. I also know how it ends.',
    'My mother\'s cousin lived down here. We visited twice a year, upwind.',
  ],
  'idle:west_quarter': [
    'The wheel hums, stops, hums. Somewhere a jar has just become a bowl.',
    'Children with grey hands are selling me a clay dog. It is quite a good dog. It has five legs.',
    'The wall of that house is half potsherds. They have been building with their mistakes, and it stands.',
    'Smoke in the eyes. Everyone in this quarter looks as if they had just had news.',
  ],
  'idle:east_quarter': [
    'A donkey has stopped in the middle of the great way to consider its life. Forty people are considering it too.',
    'That stall has sold "the last of the good oil" three times since I stopped here.',
    'A soldier is buying blue thread and trying to look as if it is for his spear.',
    'You can tell the Babylonians by how they look at the wall: as if it were already gone.',
  ],
  'idle:karum': [
    'The tally-man makes a stroke, the porter makes a face, the jar goes in. It has gone on for a thousand years.',
    'Someone is singing on the Reed Boat\'s roof. He knows four words and trusts them completely.',
    'A trader of Dilmun is sitting on his own copper, waiting for the world to start again.',
    before(OATH, 'Twenty shekels. I have carried it so long in my head that it has worn a place there.'),
    'Every time a boat noses in I look to see who gets off. I do not know whom I expect. I am here.',
  ],
  'idle:rampart': [
    'Chip, chip, basket. Chip, chip, basket. It would send a child to sleep, if the child did not know what it was.',
    'On this side, roofs. On that side, barley. I am standing on the only line there is, and they are rubbing it out.',
    'A goat is eating the defences.',
    'Someone has hung washing on the parapet. If the enemy comes, he will have to duck under a tunic.',
  ],
  'idle:river': [
    'I threw a stick in here as a boy and told it to go to the sea. I still wonder.',
    'A branch goes past with a frog on it. He looks like a man with a tablet of the king.',
    'Water talks all day and never says whose side it is on.',
  ],
  'idle:marsh': [
    'Not wind. That was not wind.',
    'A dragonfly has settled on my sleeve and we are both pretending to be reeds.',
    'You can hear them talking in the huts, over the water, clear as if they were in your ear. They are talking about me.',
    'Everything in here is either eating or being very still.',
  ],
  'idle:fields': [
    'The ox looked at me, then at the field, then at me again. I have been compared with worse.',
    'He walks, he throws, he walks. Half of it is for the birds, and he has told them so.',
    'From here the hammers on the wall are just a small dry sound, like someone cracking nuts.',
    'My father bought a field once. He came out every week to stand in it, and be a landowner until it was time to go home.',
  ],
  'idle:roof': [
    'Every roof has its loaf, its blanket and its secret. That one has two blankets.',
    'I could cross to the Five Ways from here without touching the ground. I could at twelve. I shall wait until nobody is looking.',
    'Pigeons, laundry, the god. In that order, going up.',
    'Down in that court a man is counting something, stopping, and counting it again. I know the sum by his shoulders.',
    'We slept up here in summer, all in a row, and my father told us the stars. He made up most of them.',
  ],
  'idle:home': [
    after(HOME, 'Amat-Ninsun has put my mother\'s bowl back where it was. Neither of us has said anything about it.'),
    'Mattatum\'s loom goes all day in the front room. I have begun to walk in time with it.',
    'The roof wants mats before the rains. The roof has wanted mats since before I was born.',
    'There is a basket of old loans under the stair. Men who owe us barley, dead men, men who will cross the street. I should read it.',
    after(TABLET, 'My father\'s seal, deep in the clay. He always pressed too hard. He said silver respects a dent.'),
    'My whole house, and I am standing in it like a guest who has come on the wrong day.',
  ],
  'idle:water': [
    'If you look straight down you can see the bottom. If you look a little longer, you can see that it is not the bottom.',
    'Everything that falls in here is either lost or evidence.',
    'A child upstream has launched a boat made of a date stone. It has already gone further than my last venture.',
  ],
  'idle:market': [
    'She says ten, he says six, they both know it is eight. They will be here until noon, and enjoy it.',
    'There goes a hand towards a basket. There goes another hand, and smacks it. The market is in good health.',
    'I came to look. That is what the ox said.',
    'The fishwife has a voice that could be used to clean copper.',
  ],
  'idle:tavern': [
    'Three men are explaining the war to each other. None of them was in it. The one who was is looking at his beer.',
    'She keeps the tally on the wall in charcoal. My father\'s strokes are still up there, under the new ones.',
    'Somebody has fallen asleep with the straw in his mouth, and the beer is still going down.',
  ],
  'idle:shrine': [
    'A pinch of flour, a drop of oil. It is not much. But he is a small god, and I am a small merchant.',
    'The flour on the altar has little footprints in it. The god is a sparrow, or has guests.',
    'I never know what to say to them. I give my name and my father\'s name, as if I had come about a loan.',
  ],
  'idle:dark': [
    'If I do not move, I am a jar. I am a large jar that is breathing.',
    'Somebody else is standing in the dark over there. We have agreed not to notice.',
    'Someone is snoring on the roof above me. A happy man, with all his doors shut.',
  ],
  'idle:heights': [
    'It is a long way down, and the whole city would come out to see it.',
    'A kite is hanging just there, level with my eyes. He gives me the look one professional gives another.',
  ],
  'idle:any': [
    after(OATH, 'He could not lift his hand. I keep seeing it: his hand, and how heavy it was.'),
    'Three years I rehearsed walking these streets with something to show for it.',
    'I have begun to talk to myself. My father did it too. He was the better listener.',
    'I still wake sorting northern words. Here I open my mouth and my grandmother comes out.',
    'I ought to find a wife. I ought to find a roof mat. The roof mat is cheaper.',
    'There is something in my sandal. It has come all the way from Sippar. I feel I should let it stay.',
    'I keep my hand on my seal. Lose your purse and you are poor. Lose your seal and someone else is you.',
    'Whoever I meet, I look first to see whether he is glad. Then I look to see why.',
  ],
});
