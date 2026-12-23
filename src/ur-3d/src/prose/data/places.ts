import { A, before, I, OATH, piece } from './dsl';
import type { Entry, Piece } from '../types';

/**
 * What the city says of its places: a small card when he first comes to one. Smell, grievance, what
 * happened last winter. Two to four sentences. The title is the place's own name unless given.
 */
const B = 'research_notes/Ur 3D city/city_bible.md';
const CARDS: Record<string, [string, ...Entry[]]> = {
  // ───────────── quarters ─────────────
  'district:old_quarter': ['The old quarter', 'Nobody planned it. A man built a house, his son built against it, his grandson quarrelled with the wall. The lanes are what was left over. It smells of bread until noon and of drains after.'],
  'district:precinct': ['The sacred precinct', 'The god\'s household, and like any great household it runs on lists. Butter in, butter out, a man to count it and a man to count him. It has the best walls in the city and the longest memory for a missing jar.'],
  'district:clergy_quarter': ['The priests\' quarter', 'Swept twice a day, and the second time is for show. Half the houses hold a share in some temple duty: ten days a year of sweeping, five of guarding a door. The shares are bought, leased, quarrelled over and left to nephews.'],
  'district:south_quarter': ['The new quarter', A('They still call it new. It was laid out in straight lines four generations ago, for people who wished to be able to see their neighbours coming.', `${B} §3.3`), 'Since the spring a good many of the doors have been shut. The servants who were left behind keep the steps clean, in case.'],
  'district:north_quarter': ['The harbour quarter', 'It smells of wet rope and yesterday\'s fish. The basin has been filling with mud for thirty years, and for thirty years somebody has been about to dredge it. The boatmen have begun to plant onions.'],
  'district:west_quarter': ['The west bank quarter', 'Clay comes in wet at one end and goes out hard at the other. Everyone between has a cough. When the wind is in the west the priests complain to the overseer, and when it is in the east nobody does.'],
  'district:east_quarter': ['The gate quarter', 'Built for people passing through, by people who saw them coming. Beds by the night, stalls by the day, beer by the jar. Last winter the garrison was billeted here on credit, and the credit is still billeted here.'],
  'district:rampart': ['The wall', I('A bank of earth as wide as a street is long, and a king\'s wall on top of it. Warad-Sîn gave the wall a name, "Nanna makes firm the foundations of the land". The gangs have got as far as the second word.', 'codex.wall_and_rampart; the gangs\' progress is invented')],
  'district:karum': ['The kārum', 'The merchants\' quay has its own hall, its own elders and its own smell: bitumen, onions, wet donkey. It stands outside the wall because merchants like to be able to leave. This year it also stands outside the argument about the wall, and says so often.'],
  'district:fields': ['The fields', 'Long strips, each with its ditch, each ditch with its feud. The barley goes in now and comes out in spring. In between there is nothing to do but watch the water and one\'s neighbour.'],
  'district:marsh': ['The marsh', 'The reeds stand twice as high as a man and close behind him. People live in here who owe the temple fish and the king nothing they can remember. They hear a boat long before it hears them.'],
  'district:river': ['The river', 'It is as low as anyone can remember, and everyone can remember. The old channel lies a bowshot off with weeds in it. The river did not say why, and the priests are still asking.'],

  // ───────────── the old quarter ─────────────
  'place:place.family_house': ['Your father\'s house', 'Nanna-mansum built the front wall himself and was told so by every mason who passed. Two rooms leak. The front one is let to a weaver, for seven grains a month and the company.'],
  'place:place.hendursag_chapel': ['Chapel of Hendursag', A('The god of the night streets, on a corner, up two steps. A bull-man of baked clay guards the door, painted red, with black eyes.', 'codex.wayside_chapels'), 'Families leave their tablets here when they do not trust their own roof. In the revolt nobody trusted any roof, and the back room is full to the lintel.'],
  'place:place.ninshubur_chapel': ['The Five Ways', 'Five lanes run into each other here and stop to talk. There is a chapel with a box of painted snakes, and a brick stand nobody can explain. If you wait on this corner long enough you will be hired, robbed or married.'],
  'place:place.cook_shop': ['The Cook-Shop', 'Bread and stew come out through a hole in the wall, silver goes in. Ummī-ṭābat has never been seen below the elbows by most of her customers. She fed half the lane on credit last winter, and she has not forgotten which half.'],
  'place:place.lane_of_booths': ['The Lane of the Booths', 'One man sells sandals, the next sells charms against sore feet. They are cousins. By evening the shutters go up, and what was not sold is discussed.'],
  'place:place.coppersmith': ['The coppersmith\'s', 'Ilī-tūram beats out blades, pins and the weights that other men swear by. It is the hottest room in the lane and has the most boys looking in at the door. Ask him about copper and he will ask you whose.'],
  'place:place.school_house': ['The House of Tablets', 'Eleven boys, one bin of wet clay, one stick. Awīl-ilim says the stick is for pointing. He is also the man to see for a letter to your brother, and will improve what you say to him unless stopped.'],
  'place:place.grain_merchant': ['The grain merchant\'s', 'Barley below, prices above. Iddin-Amurrum lends at sowing and collects at harvest, and is always very sorry. The boy who carries his sacks is a pledge for his father\'s debt. He knows the sum to the grain.'],
  'place:place.house_of_ili_ippalsam': ['House of Ili-ippalsam', A('He lends a little, to a great many. He also lets a loft on his roof for two thirds of a shekel a year.', `${B} §3.1: 1 Store Street`), 'His uncle says the whole trade was a mistake and sits on the step to say it to customers.'],
  'place:place.house_of_ea_nasir': ['House of Ea-nāṣir', A('He sold copper to half the Gulf, and half the Gulf wrote to complain. He kept the letters.', 'codex.ea_nasir; UET 5 81'), 'He has been dead for two generations. People in the lane still say "Ea-nāṣir weight" for a thing that is lighter than it looks.'],
  'place:place.house_of_abisum': ['House of the General', 'It was a rich man\'s house until spring, and then it was found that the rich man had sealed for the rebel. The cook stayed. She has now cooked for three governments, and says they all want more salt.'],
  'place:place.widows_house': ['House of Lamassāni', 'One room, one loft, one spindle. She found the boy as others find a coin of luck, and no one in the lane has ever asked aloud where. The roof is patched with a door.'],
  'place:place.khan': ['The Khan', A('Nineteen rooms round a yard, with walls thicker than any house needs. The back part is six steps down from the street.', `${B} §3.1`), 'Merchants of six cities have slept here and scratched their opinion of the beds beside the beds.'],
  'place:place.tavern_five_ways': ['The Strainer', 'A small house, a large jar and a bench round the wall. The keeper pours for the ward\'s elders and the ward\'s thieves on different evenings. When she mixes the evenings up, there is singing.'],
  'place:place.barracks': ['The garrison\'s barracks', 'It held wool until the summer. The soldiers say it still does, and scratch. They were promised land, and have been given a floor.'],

  // ───────────── the quay ─────────────
  'place:place.boat_landing': ['The landing steps', 'Everyone who ever came to Ur by water has slipped on the fourth step. The porters know, and wait there. In the revolt no boat tied up for a year, and the weed grew down to meet the river.'],
  'place:place.toll_station': ['The King\'s Toll', 'A mat, a table, a pair of scales and two soldiers. One jar in ten goes to the left. Ipiq-Marduk writes everything down, and it is the writing down that people mind.'],
  'place:place.merchants_assembly': ['The House of the Quay', 'Benches in order of seniority, cushions in order of profit. Five men ran this hall under the old governor. Two are dead, one is shut up behind a seal, and two say they were never here.'],
  'place:place.tavern_reed_boat': ['The Reed Boat', 'Bēltāni\'s house: river beer, river men, river stories. The stool by the door has no owner since the siege, and nobody has sat on it. She will not tell you why. Everyone else will.'],
  'place:place.house_of_sin_remeni_rival': ['House of Sîn-rēmēni', before(OATH, 'New plaster and a cedar door, in a year when others burned theirs for warmth. He says he was careful. He was partner to four men who went north, and you are the first who came back.')],
  'place:place.house_of_sin_mustal': ['The Sealed House', 'Clay across the bolt, with the General\'s seal in it. A soldier comes every dawn to see that it is whole. Inside, a jar went over last month. Everyone in the lane heard it, and nobody has told the soldier.'],
  'place:place.quay_storehouse': ['The Storehouse of the Quay', 'Rooms let by the month to people who trust one another as far as the bolt. There is wool here from a man who died and oil from a man who hopes to. The rats pay nothing and are the oldest tenants.'],
  'place:place.donkey_yard': ['The Donkey Yard', 'Ḫabil-kīnum hires out beasts for the road and swears by each. His own donkey is not for hire, and has a blanket. On windy days the whole quay knows which way the yard lies.'],
  'place:place.quay_market': ['The Quay Booths', 'It begins before light, by touch. Onions, mats, salt, dates, a woman who sells string. By the time the rich are up, the good fish has gone and the good gossip is going.'],
  'place:place.fish_landing': ['The Fish Steps', 'The boats come in at first light and the temple\'s man is already standing there with his basket. He takes the god\'s share off the top. The god is partial to carp.'],
  'place:place.uruk_huts': ['The Uruk huts', 'Six families from Uruk, one winter, no papers. They came for a month. They weave mats, and the mats are better than Ur\'s, and this has been noticed by the mat-weavers of Ur.'],
  'place:place.tavern_harbour': ['The Heron', 'One wall is the side of a boat. The keeper says it was paid for. The floor slopes toward the harbour, which saves sweeping.'],

  // ───────────── the wall and gates ─────────────
  'place:place.great_gate': ['The great gate', 'Kings have come in through this passage, and brides, and in autumn an army. Now it is let out by the basket. Nergal-ḫāzir keeps it as his father did, and has asked in writing whom he should hand the keys to.'],
  'place:place.gate_tower_post': ['The Tower Post', 'The garrison lives in the half of the tower that is still up. At night they hear the other half being stolen. They have asked for orders.'],
  'place:place.gate_well': ['The gate well', 'The rope has worn nine grooves in the kerb. Women fill their jars here twice a day, and the news once. If you want something kept quiet, draw your water elsewhere.'],
  'place:place.masons_yard': ['The Mason\'s Yard', 'Bricks in stacks, straw in heaps, men in rows hoping to be pointed at. A day\'s work is a day\'s barley, whether you are putting the city up or taking it down.'],
  'place:place.gatekeepers_house': ['House of the Gatekeeper', 'Three rooms against the bank. She nurses soldiers and he does not speak to them. They manage it by eating at different ends of the same mat.'],
  'place:place.south_tower_rubble': ['The Brick Heap', 'All that is left of the south tower. The king\'s bricks belong to the king, the overseer says, twice a day, louder in the evening. Half the new ovens in the gate quarter have very good corners.'],
  'place:place.ningishzida_temple': ['Temple of Ningišzida', 'A god of the world below, housed in the thickness of the wall. His priest is a cheerful man and grows cucumbers. When the wall comes down there will be the question of where to put them both.'],
  'place:place.enki_temple': ['Temple of Enki', A('The old Rim-Sîn set it on the wall itself, looking across the plain to Eridu.', 'codex.enki_temple'), 'At night there is singing, toward the south. The gangs have orders to stop ten paces short of it. They stop at twenty.'],
  'name:The North Water Gate': ['The north water gate', 'Ships went out here to Dilmun, with the oars up. Now two men and a heron share the watch. The heron catches more.'],
  'name:The West Water Gate': ['The west water gate', 'The inlet is so silted that boats are let through one at a time and pushed. The gatekeeper charges for the pushing. He used to be a poet, or says so.'],
  'name:The South Bridge House': ['The south bridge', 'It stands in the water and no longer quite reaches either side. Somebody goes over it at night all the same. There are fresh planks, and nobody has claimed them.'],
  'gate:canal_mouth': ['The canal mouth', 'Where the city\'s water leaves it, with everything the city has put in. Boys fish here for lost sandals. It is a better living than it sounds.'],
  'breach': ['A breach', 'They cut it in a week, and by the second week it had a path through it. A woman sells radishes on the slope. Ask her what she thinks of the king\'s order and she will ask you what you think of the radishes.'],

  // ───────────── the precinct ─────────────
  'place:place.ziggurat_terrace': ['The terrace', 'Higher than the roofs and swept to the bone. Priests cross it without looking up, as sailors do not look at the sea. In the revolt soldiers slept here, and it has been washed eleven times since.'],
  'name:Etemenniguru, the ziggurat of Nanna': ['Etemenniguru', A('"House whose foundation is clad in terror." Ur-Nammu\'s bricks, laid in black bitumen, three and a half centuries ago.', `${B} §2.1`), 'Children are told it is hollow. Priests are told not to discuss it.'],
  'place:place.nanna_great_court': ['The Great Court of Nanna', 'Sunk like a basin, ringed with rooms, bright enough to hurt. On feast days there is not space to raise an arm. On other days there is Apilša, with a broom, starting again from the east.'],
  'place:place.ganunmah': ['The Ganunmah', 'The god\'s storehouse: silver, oil, butter, dates, honey, and a tally of every one. Things have gone missing from it under four kings. The tallies never have.'],
  'place:place.dublamah': ['The Dublamah', 'A great gate that was bricked up and went on being a gate. Judges sit before it and men swear in front of it. A baker used to live in sight of it. He moved: too many people crying before breakfast.'],
  'place:place.gate_of_nanna': ['The Gate of Nanna', 'The elders\' bench is on the shady side and has a dip in it for each of them. They hear debts, walls, donkeys and wives. The mayor sits at the end nearest the exit.'],
  'place:place.ningal_temple': ['The Gipar', 'Two houses inside one wall: the goddess has the south, and the north was for her high priestess. There has been no priestess since your father was a child. They still sweep her stairs, in case she is only late.'],
  'place:place.gipar_court_c7': ['The stela court', A('A black stone of King Hammurabi on a brick platform, a stone basin, an altar coated in bitumen.', 'codex.gipar_stela'), 'Doves drink from the basin. The stone is warm by noon and the doorkeeper leans on it when he thinks no one can see.'],
  'place:place.en_cemetery': ['The ladies\' burial ground', A('Enanedu found it open and falling in. She built this wall and set a watch over the women who had held her office before her.', 'codex.en_cemetery'), 'The watch still comes. He says goodnight to them, by name.'],
  'place:place.ningublaga_temple': ['Temple of Ningublaga', 'A son of Nanna, a keeper of cattle, and nobody\'s fool. When a matter cannot be settled they carry out his weapon and ask you to say it again with your hand on that. Most matters are then settled.'],
  'place:place.inanna_temple': ['Temple of Inanna', 'On a side lane, with a door that sticks. People come about love and about war, and the priest says it is the same queue. There are beads trodden into the floor from a hundred years of hoping.'],
  'name:The Kitchens and the Great Oven': ['The great oven', A('They say of it in the hymns that it roars. It does.', `${B} §2.2: Nur-Adad\'s oven "roars"`), 'The god eats twice a day, and what he leaves is eaten by priority. The smell goes over the wall free of charge, and there are poor men who time their walk by it.'],
  'name:The Ehursag': ['The Ehursag', I('King Šulgi built it. He boasted he could run from Nippur to Ur and back in a day, and he wrote it down so that nobody could argue.', `${B} §2.2, §9`), 'It is a mound of old brick now, and goats run up and down it with no one to praise them.'],
  'name:The Mausolea of the Old Kings': ['The tombs of the old kings', A('Three kings lay here, deep down, under vaults. They were robbed before anyone now living was born.', `${B} §2.2`), 'People have built houses on top. The rent is low. The tenants say they hear nothing, and say it before you have asked.'],

  // ───────────── the priests' quarter ─────────────
  'place:place.purification_priests_house': ['House of the Purifiers', 'Ku-Ningal taught here, and prayed here, and left four sons and no clear instructions. They copy hymns in one room and divide the sesame in the next. The boys at their lessons learn both.'],
  'place:place.house_of_shamash_nasir': ['House of the Chief of Stores', 'He gives out the god\'s butter and knows who has had more than his share. It has made him respected and thin. The bench in his lobby is for people who have come to explain.'],
  'place:place.house_of_e_igidubi_isilim': ['House of E-igidubi-isilim', 'The old purifier\'s seal is on half the tablets of the quarter, as witness. He cannot always remember what he saw. He remembers perfectly what he sealed.'],
  'place:place.diviners_house': ['House of the Diviner', 'You bring a lamb and a question. You go home with the answer and some of the lamb. Ṣilli-Šamaš has been wrong about the weather, the war and his wife, and has a tablet to show that each time the signs were right.'],
  'place:place.house_of_iddin_ningal': ['House of Iddin-Ningal', 'Let to a priest at a shekel and a bit a year. The landlord is worried about the roof and the tenant is worried about the landlord. They exchange tablets, though they live eleven doors apart.'],
  'place:place.house_of_ibbi_ilabrat': ['House of the Chief Mason', 'The king\'s order to pull down the wall was read to him in his own court. He asked for it to be read again. Then he asked what it paid.'],
  'place:place.little_square': ['The little square', 'A well, a fig, and shade that belongs to whoever is oldest. The king\'s decree about debts was cried here, two years ago. People still come and stand on the spot, as if there might be more of it.'],

  // ───────────── the other quarters ─────────────
  'place:place.temple_of_gula': ['Temple of Gula', 'The goddess of healing, and of dogs. The sick leave little clay dogs in thanks, the dogs leave what dogs leave. The priestess can set a bone, and will tell you what you did to deserve it.'],
  'place:place.temple_of_ninlil': ['Temple of Ninlil', 'A quiet house for a goddess from Nippur, kept by families from Nippur who have been here for two generations and still say "at home". The bread at the door is made their way, flat and burnt.'],
  'place:place.khan_great_way': ['The Gate Khan', 'Stable below, sleeping above, and only a mat between the two. Couriers from Babylon have the good corner. The keeper listens to them all night, and in the morning is the best-informed man in the street.'],
  'place:place.khan_date_street': ['The Date Khan', 'Date merchants from the groves stay here at harvest, and wasps stay with them. In the off season it lets to anyone. This year that has meant cousins.'],
  'place:place.tavern_gate': ['The Unladen Donkey', 'A joke, by a man who died. His widow keeps the house and has never explained it to a customer. Weigh out your silver first here: soldiers have spoiled it for everyone.'],
  'place:place.tavern_potters': ['The Cracked Jar', 'Potters drink here at noon, because the kilns do not need them until dusk. There is a shelf of pots that failed in interesting ways. The one with a face won a wager.'],
  'place:place.harbour_storehouse': ['The Harbour Storehouse', 'It was built to hold a fleet\'s cargo and it holds an echo. The keeper inspects it every evening, all nine rooms, with a lamp. He has told his wife there is still a great deal to do.'],
  'place:place.reed_store': ['The Reed Store', 'Reeds for roofs, mats, boats, pens and baskets: the city would fall down without them, and one spark would do for the lot. No lamps past the door. Mice, warmth, a smell like the inside of summer.'],
  'place:place.potters_yard': ['The Potters\' Yard', 'Clay is trodden here by men who have trodden it since they could stand. Their ankles are the finest in Ur. They will not thank you for saying so.'],
  'place:place.house_of_sin_nada': ['House of Sîn-nādā', A('Sixteen rooms, a yard with its own kitchen, and two domed ovens so that nobody need wait for bread.', `${B} §3.3`), 'It was built by a steward of a great lady. The great lady\'s temple was always a little short of brick that year.'],
  'place:place.villa_of_balmunamhe': ['House of Balmunamhe', 'He has bought land from three widows this year, and each time he sent a sheep to the funeral. His oxen plough half the south. The other half is thinking about his offer.'],
  'place:place.shut_villa': ['The Shut House', 'They went north in the night with two carts and the family gods. The dog was left, and stayed a month. If you put your ear to the door there is something knocking, slowly, under the floor.'],

  // ───────────── outside ─────────────
  'place:place.temple_date_grove': ['The Grove of Nanna', 'The palms belong to the god, the dates to his accounts, the shade to anybody. Onions grow at their feet and pomegranates at their knees. The gardener has a name for each tree, and has not been good at hiding which he prefers.'],
  'place:place.threshing_floor': ['The threshing floor', 'A circle of earth beaten hard by oxen, and by four generations of dancing after the oxen. It is empty now. Farmers cross it a little faster than they need to.'],
  'place:place.canal_sluice': ['The sluice', 'One gate, six villages, and Enlil-bāni sitting on it. He opens for barley and shuts for arguments. A man drowned a neighbour\'s field from here in the year the old king died, and they still show you the board.'],
  'place:place.sesame_field': ['The sesame field', 'Ištar-ili rents the land from one man, the oxen from another, and the seed from a third. If it rains when it should, he will have worked all year for the pleasure of paying them. He whistles while he does it.'],
  'place:place.fishermans_hut': ['Ubar-Ninazu\'s hut', 'Reeds bent and tied, as they have been since the gods lived in such houses. He owes the temple stores sixty carp. He has explained to the carp.'],
  'place:place.sheepfold': ['The fold', 'The god\'s own sheep, with the god\'s own ticks. Gurudum can tell you the mother of every one. He cannot tell you the name of the king, and does not feel the lack.'],

  // ───────────── kinds of house ─────────────
  'kind:shop': ['A shop', 'A hatch, a counter, a man behind it with the look of having just put something under it. Goods are for the front of the shop. The good goods are for people he knows.'],
  'kind:tavern': ['A tavern', I('The keeper is a woman, and the law makes her answer for the talk as well as the measure. So she hears nothing, all evening, with great care.', 'codex.alewife_duty')],
  'kind:bakery': ['A bakehouse', 'The dough is slapped on the inside wall of the oven, by hand, all night. Bakers have no hair on their arms. They will sell you yesterday\'s loaf with a very straight face.'],
  'kind:school': ['A school', 'Wet clay, bored boys, and a man who was once a bored boy. It is how a city remembers things.'],
  'kind:chapel@old_quarter': ['A corner chapel', 'Two steps, a screen door, a god the size of a child. The families of the lane keep him in oil. When the oil runs low he is mentioned to visitors.'],
  'kind:chapel@north_quarter': ['A boatmen\'s chapel', 'Little clay boats on the shelf, one for each man who came back. There is a gap at the end of the shelf. Nobody dusts the gap.'],
  'kind:chapel@west_quarter': ['A potters\' chapel', 'The guardian at the door has been mended so often that he is more patch than bull. The potters are proud of it. They say he has been fired more than any of them.'],
  'kind:chapel@east_quarter': ['A travellers\' chapel', 'Men stop here on the way out and promise things. Fewer stop on the way in. The priest does not chase them, but he does write down the names.'],
  'kind:chapel@south_quarter': ['A family\'s chapel', 'A rich man built it so that his household need not queue behind the neighbours\'. The god is the same one. The oil is better.'],
  'kind:chapel@clergy_quarter': ['A priests\' chapel', 'Priests, off duty, come here to pray like other people. They do it very fast.'],
  'kind:workshop@west_quarter': ['A potter\'s workshop', 'A wheel in a pit, a wall of drying jars, a boy turning, a man shaping, and nobody speaking. Each jar takes as long as a short quarrel. The kiln takes one in nine for itself.'],
  'kind:workshop': ['A workshop', 'Shavings, sinew, glue, a stool worn to the shape of one man. He is not here; he has just stepped out. He has been just stepped out since the morning.'],
  'kind:ruin@old_quarter': ['A fallen house', 'The family went when the army came, and the roof went when the rains came. A fig has started in the room where the bed was. The neighbours have moved their wall in by a brick, and are waiting to see if anybody minds.'],
  'kind:ruin@west_quarter': ['A fallen house', 'Nobody burned it. It was only empty, and rain does the rest. Children play "house" in it, with rules about who may come in.'],
  'kind:ruin@south_quarter': ['A big house, fallen in', 'You can see the bathroom from the street, which would have killed the owner. The beams were gone within a week. The neighbours were shocked, and have a new stair.'],
  'kind:ruin': ['An empty house', 'Weeds on the threshold and no door on the pivot. The dead are still under the main room, of course. They were not asked.'],
  'kind:storehouse': ['A storehouse', 'One door, no windows, three seals on the bolt. Everything of value in Ur is behind a lump of clay the size of a fig.'],
  'kind:reed_hut@marsh': ['A reed house', 'Bundles bent over and tied, mats on top, and it is done by evening. It will last ten years and can be carried on two boats. The people inside knew you were coming before you did.'],
  'kind:hut@fields': ['A field hut', 'Somewhere to keep a hoe and a grievance. A jar, a mat, a dog who has not been told how small it is. At harvest nine people will sleep in there.'],
  'kind:big_house@south_quarter': ['A villa', 'You could drop our lane into its yard and lose it. There is a tree in there that nobody needs. One lamp is lit where there used to be ten.'],
  'kind:big_house@east_quarter': ['A big house on the gate side', 'Three generations of selling to strangers paid for that lintel. The daughter married into Larsa, which was a triumph for about five years.'],
  'kind:big_house': ['A big house', 'The door is no bigger than its neighbours\', and the neighbours all know why. Behind it there is a second court, a third store-room, and a man whose only work is the door.'],

  // ───────────── streets, water ─────────────
  'street:The Great Way': ['The great way', 'It runs from the gate to the god and takes the long way, past every stall. Processions use the middle. Everyone else uses the edges and apologises to the donkeys.'],
  'street:Street of Amurrum': ['Street of Amurrum', A('Named for the god of the Amorites, who came in from the steppe with tents and sheep and are now everyone\'s landlords.', 'codex.street_of_amurrum; the god of the Amorites'), 'He is a god of weather and wandering. The street has not moved once.'],
  'street:Quiet Street': ['Quiet Street', 'It is, except when the brothers at the seventh door are dividing something. Neighbours have learned to tell from the footsteps whether it is land or furniture.'],
  'street:Potters Street': ['Potters\' Street', 'You walk on it as you would on a beach: it is potsherds all the way down. Wear sandals. Everyone here has one good story about a foot.'],
  'street:Kiln Street': ['Kiln Street', 'The walls are warm on one side of the street, and in winter that is where the old men are. There is a rota. It has caused two broken noses.'],
  'street:Smoke Street': ['Smoke Street', 'Washing is done upwind of here or not at all. Brides from this street are said to be easy to recognise in the dark.'],
  'street:Boatmen Street': ['Boatmen\'s Street', 'The doorposts are old masts. In the storm of six winters ago the street sent out four boats and got back three, and it still counts by it: before, and after.'],
  'street:Heron Street': ['Heron Street', 'It used to end at the water, and the herons came up it. Now it ends in mud. The herons still come, look, and go away again.'],
  'street:Mat-weavers Street': ['Mat-weavers\' Street', 'Reeds go in at one door and mats come out at the next. Since the women from Uruk began selling at the quay, no one here has a good word for Uruk. They have been to look at how the corners are done.'],
  'street:Barley Street': ['Barley Street', 'Swept every evening by women with small brooms and smaller bags. A sack always leaks a little on its way. Some sacks have been taught to.'],
  'street:Date Street': ['Date Street', 'Sticky underfoot since the harvest. Wasps, children, one very fat dog. Nobody here has ever been quite able to put a thing down.'],
  'street:Fig Street': ['Fig Street', 'The fig was cut down in your grandfather\'s time after a lawsuit. Both families lost. The street kept the name to annoy them.'],
  'street:Water Street': ['Water Street', 'It floods in winter, and the people have stopped carrying things upstairs and simply live there. The ground floors are let to frogs.'],
  'street:Low Street': ['Low Street', 'Every other street has risen on its own rubbish. This one is swept, and so has sunk, and so gets the rain from all the rest. There is a lesson in it, and nobody here wants to hear it.'],
  'street:Barracks Street': ['Barracks Street', 'Shutters go up early. The girls are sent round by Date Street now. The sandal-maker has never done so well, and hates it.'],
  'street:Rim-Sin\'s Street': ['Rim-Sîn\'s Street', 'Named for the first of that name, who was a great king for sixty years. Since the second one it has been wiser to call it "the one with the well".'],
  'street:Long Street': ['Long Street', 'Straight as a rule and just as warm. A debtor once saw his creditor enter at the far end and had time to sell his house.'],
  'street:The Old Kings\' Lane': ['The old kings\' lane', 'It runs along the side of the tombs. People walk down the other side. There is no other side, so they walk quickly.'],
  'street:Under the Wall': ['Under the wall', 'All day long bits of it come down: dust, chips, a word from the gang above. Those who live here have asked to be told in advance about the larger pieces.'],
  'street:The Rampart Crest': ['The top of the wall', 'You can go right round the city up here, and lovers, runners and tax officials do. There are gaps now. The lovers have started meeting at them.'],
  'street:Canal Bank': ['The canal bank', 'Washing on one side, slops on the other, and a rule about which is upstream. The rule is older than the ward and is broken before breakfast.'],
  'street:Towpath': ['The towpath', 'Worn a hand deep by men leaning. The rope goes over the left shoulder, always, and you can tell a tower in any tavern by the way he sits.'],
  'street:The Eridu Road': ['The Eridu road', I('It goes to the oldest city there is, and there is nobody at the other end but some priests\' cousins and the wind.', `${B} §1.6; city_bible §8 for the spring procession`), 'Once a year the god\'s procession goes down it singing. The rest of the time it is for salt and brushwood.'],
  'street:The Larsa Road': ['The Larsa road', 'The army came down it, and the refugees went up it, and they had to make room for each other at the bridge. The melon-seller by the third palm served both.'],
  'street:Reed Causeway': ['The reed causeway', 'Every year they lay new reeds on top and every year it sinks by as much. Somewhere at the bottom is the road that Ur-Nammu walked on, still wet.'],
  'water:north_harbour': ['The north harbour', 'Ships from Dilmun lay here three deep, and a boy could cross on the decks. There is one good channel left, and a bad-tempered man who knows where it is. The hulls on the mud belong to people who are coming back for them.'],
  'water:west_harbour': ['The west harbour', 'Priests\' boats on one side and potters\' on the other. They have not spoken since a jar of temple oil went in, and came up, and was found to be water.'],
  'water:canal': ['The canal', 'It goes through the city like a rumour, and picks things up as it goes. It was last cleared the winter before the revolt. The rota says whose turn it is, and he has moved to Isin.'],
  'water:marsh_lagoon': ['The lagoon', 'Flat, bright, and deeper than it lets on. The fishers will not whistle here after dark. Ask why and they tell you about somebody\'s brother.'],
};

const at = (trigger: string, title: string, list: Entry[]): Piece => {
  // A card's sentences may rest on different ground: the card carries the surest, and its source.
  const notes = list.map((e) => (typeof e === 'string' ? { t: e } : e)) as { t: string; mark?: Piece['mark']; source?: string; after?: string; before?: string }[];
  const sure = notes.find((n) => n.mark === 'attested') ?? notes.find((n) => n.mark === 'inferred');
  const mixed = notes.some((n) => !n.mark || n.mark === 'invented');
  return piece('place', trigger, {
    t: notes.map((n) => n.t).join(' '), title,
    // Fact and fancy on one card is not a fact.
    mark: sure ? (mixed ? 'inferred' : sure.mark) : 'invented',
    source: sure ? `${sure.source}${mixed ? '; the rest of the card is invented' : ''}` : undefined,
    after: notes.find((n) => n.after)?.after, before: notes.find((n) => n.before)?.before,
  });
};
export const PLACES: Piece[] = Object.entries(CARDS).map(([trigger, [title, ...list]]) => at(trigger, title, list));
