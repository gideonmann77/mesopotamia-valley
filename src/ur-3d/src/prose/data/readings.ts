import type { Mark } from '../../core/api';
import type { Reading, ReadingType } from '../types';
import { pieceId } from './dsl';

/**
 * What is written on Ur, and where. The first word of each row says where it may be found:
 * `wall:<place|kind[@district]|name>` on an outer wall, `door:` beside a door, `roof:` on a roof,
 * `street:<district>` in the lane, `anchor:<kind[:what]>[@district]` by a thing that stands there,
 * `field:` in open ground of that district. place.ts finds the spot; the same city gives the same spots.
 *
 * [where, line in the old tongue or null, English, mark?, source?]
 */
type Row = [where: string, line: string | null, text: string, mark?: Mark, source?: string];
const B = 'research_notes/Ur 3D city/city_bible.md', ETCSL = 'ETCSL, Sumerian proverbs';
const RIME = 'Known brick stamps of the kings of Ur (RIME 3/2, RIME 4); wording from general knowledge, not checked in this repository';

const ROWS: Record<ReadingType, Row[]> = {
  // ───────────── stamped bricks ─────────────
  brick: [
    ['wall:Etemenniguru, the ziggurat of Nanna', 'ur-nammu · lugal uri-ma', 'Ur-Nammu, king of Ur, who built the house of Nanna.', 'inferred', RIME],
    ['wall:Etemenniguru, the ziggurat of Nanna', 'nanna · lugal-a-ni', 'For Nanna, his lord, Ur-Nammu, king of Ur, built his house. He built the wall of Ur.', 'inferred', RIME],
    ['wall:Etemenniguru, the ziggurat of Nanna', null, 'The king\'s stamp, upside down. Somebody was in a hurry, three hundred and fifty years ago, and hoped nobody would look.'],
    ['wall:Etemenniguru, the ziggurat of Nanna', null, 'No king on this one. A dog\'s foot, very clear, right across the name.', 'inferred', 'Ur-Namma brick with a dog\'s paw prints, BM 137495'],
    ['wall:place.nanna_great_court', 'amar-suen · nibru-a', 'Amar-Suen, called by Enlil in Nippur, the mighty king, king of Ur, king of the four quarters.', 'inferred', RIME],
    ['wall:place.nanna_great_court', null, 'Under the king\'s name, in a small neat hand: "and forty-one men of Girsu, who carried it".'],
    ['wall:The Ehursag', 'shul-gi · nita kala-ga', 'Šulgi, mighty man, king of Ur, king of Sumer and Akkad. Somebody has added, with a nail, a pair of running legs.', 'inferred', `${RIME}; the legs are invented`],
    ['wall:The Mausolea of the Old Kings', null, 'Amar-Suen\'s stamp. It is turned to the inside, where he could read it.'],
    ['wall:place.ningal_temple', null, 'For Ningal, his lady, for his life. The king\'s name has been worn off by the shoulders of women waiting.'],
    ['wall:place.ganunmah', null, 'Three kings have mended this corner and each has signed it. The crack goes through all three.'],
    ['wall:place.enki_temple', 'rim-sin · lugal larsa', 'Rim-Sîn, king of Larsa, built it for Enki, for his own life. It is the old Rim-Sîn. Nobody has scratched him out.', 'inferred', 'codex.enki_temple'],
    ['wall:place.dublamah', null, 'Išme-Dagan, king of Isin, had this laid. Isin has not ruled here for two hundred years. The brick has not been told.', 'inferred', `${B}: bricks of Išme-Dagan at Ur`],
    ['anchor:work:demolition', 'nanna · suhush mada', 'A cone of baked clay, broken in two. "Warad-Sîn... the wall whose name is: Nanna Makes Firm the Foundations of the Land." The other half is in somebody\'s oven.', 'inferred', 'codex.wall_and_rampart: the wall\'s name is attested'],
    ['anchor:work:demolition', null, 'A brick from the middle of the wall, where nobody was meant to look. Pressed in with a finger: "I, Ilī-iddinam, am tired."'],
    ['anchor:work:demolition', null, 'Two small hands, side by side, in the clay. A child leaned here while it was wet. The hands would be a hundred years old.'],
    ['anchor:oven:brick_kiln', null, 'New brick, still warm. It says "Samsu-iluna, king of Babylon", and it is a finger thinner than the old ones.'],
    ['wall:big_house@south_quarter', null, 'Baked brick, very good. Under the plaster, where a corner has come away, you can just read "...the house of Nanna". So that is where it went.'],
    ['wall:house@east_quarter', null, 'Ur-Nammu, king of Ur, is holding up a shelf of onions.'],
  ],
  // ───────────── sockets and sills ─────────────
  socket: [
    ['door:place.gate_of_nanna', null, 'The stone the door turns on. "Whoever moves this stone, may Nanna move him." It has been moved. You can see the scrape.'],
    ['door:place.ningal_temple', 'nin-gal · nin-a-ni', 'A door-stone, black, polished by three hundred years of the same hinge. "For Ningal, his lady." The rest is under the hinge, where only she can read it.', 'inferred', RIME],
    ['door:place.ganunmah', null, 'Cut in the sill: "The store-house of Nanna. He who carries out by night, let it be weighed upon him by day."'],
    ['door:place.enki_temple', null, 'A step from an older temple, laid sideways. It says, "stand here and", and then the wall begins.'],
    ['door:place.barracks', null, 'A socket brought from some other door. It names a king of Isin and a house that no longer exists. A Babylonian has sharpened his knife on it.'],
    ['door:place.merchants_assembly', null, 'On the sill, in good clear signs: "True weight in, true weight out." The middle is worn quite away.'],
    ['door:place.family_house', null, 'Low down by the pivot, where only a child would sit: a row of scratches, and a crooked sign that is meant to be your name. You had forgotten.'],
    ['door:place.house_of_sin_mustal', null, 'The general\'s seal across the bolt. Look closely: there are two seals. One is pressed very carefully into the bruise of another.', 'inferred', 'person.rish_shamash: the seal was broken once and rolled again; invented in the v1 world'],
  ],
  // ───────────── debts and orders at the door ─────────────
  notice: [
    ['door:house@old_quarter', '1/3 gín kù-babbar', 'One third of a shekel of silver, from Ili-ippalsam. He will pay at the harvest. It does not say which harvest.'],
    ['door:house@old_quarter', null, 'To the owner of the goat. It has eaten my roof. I do not ask for a new goat. I ask for a new roof.'],
    ['door:house@old_quarter', null, 'Room to let. Dry. (Under this, in another hand:) Dry in summer.'],
    ['door:house@old_quarter', null, 'My brother does not live here. My brother has never lived here. If he owes you, he lives with his wife\'s people, in the third lane.'],
    ['door:house@east_quarter', null, 'Two soldiers, lodged. Twelve days\' bread, owed by the palace. Then it says thirteen. Then fourteen. The strokes go round the corner.'],
    ['door:house@west_quarter', null, 'Sick within. The exorcist has been. Knock on the left, not on the right.'],
    ['door:house@north_quarter', null, 'Wanted, the oar with a white band. It was my father\'s. I will not ask where it has been.'],
    ['door:house@south_quarter', null, 'The family is visiting relations. The servants know nothing. Please do not ask the servants. There is a dog.'],
    ['door:place.shut_villa', null, 'By order: this door is sealed for the palace. Beneath, tiny, scratched with a pin: "the back one is not".'],
    ['door:place.grain_merchant', null, 'Barley lent at sowing. For every gur, a gur and a third at harvest. Kind words are free and will be entered.', 'inferred', 'A third on barley is the customary rate; codex.loans_at_ur'],
    ['door:place.toll_station', null, 'Every boat, one tenth. No boat is empty. A boat which says that it is empty will be looked at twice.'],
    ['door:place.great_gate', null, 'By order of Samsu-iluna, king of Babylon: the wall of Ur shall come down. All households shall send a man. Bring your own basket.', 'inferred', 'The slighting of the walls of Ur in Samsu-iluna\'s 11th year name; the notice is invented'],
    ['door:place.school_house', null, 'Fees are due at the new moon. Thirty grains. Fathers who send dates will have dates returned to them in the form of sons.'],
    ['door:place.tavern_reed_boat', null, 'Charcoal tallies, wall to wall. One long row has a line drawn round it and a small lamp in front. Nobody will ever pay it, and it is not for paying.'],
    ['door:place.house_of_iddin_ningal', null, 'From the tenant to the landlord: the roof. From the landlord to the tenant: the rent. From the tenant: the ROOF.'],
    ['door:place.house_of_ea_nasir', 'a-na é-a-na-ṣi-ir', 'A tablet let into the wall, over the bins. "To Ea-nāṣir, say this: when may I expect my ingots?" The plaster has been carefully smoothed around it. He kept it for show.'],
    ['door:storehouse@karum', null, 'Contents: wool, nine bales; oil, four jars; one box, the property of a man who will come for it. That last is dated the third year of the king. The box is still here.'],
    ['door:place.barracks', null, 'It is forbidden to sell sandals, spears or shields to the townspeople. It is forbidden again.'],
  ],
  // ───────────── scratched in plaster ─────────────
  scratch: [
    ['wall:place.school_house', null, 'Awīl-ilim has a face like a dropped loaf.'],
    ['wall:place.school_house', null, 'Awīl-ilim has corrected this. "Like a dropped loaf" is written with the other sign. Copy it ten times.'],
    ['wall:house@old_quarter', null, 'Kubbutija was here. (Under it:) Kubbutija was supposed to be at school.'],
    ['wall:house@old_quarter', null, 'Iltani. Iltani. Iltani. (Lower down, in a girl\'s hand:) Yes? What?'],
    ['wall:house@old_quarter', null, 'A drawing of the ward overseer as an ox. He has added a tail himself, it is said, for accuracy.'],
    ['wall:house@old_quarter', null, 'If you can read this, you are too old to be hiding here.'],
    ['wall:house@old_quarter', null, 'No throwing of slops after dark. (Beneath, stained:) SORRY.'],
    ['wall:house@old_quarter', null, 'Twenty squares, scratched for a game. Someone has carved, in the last one, a very small angry face.'],
    ['wall:place.tavern_five_ways', null, 'The beer is thin. So is the ladder. So was my father, after the beer and the ladder.'],
    ['wall:place.tavern_reed_boat', null, 'I drank here on the last night before the army came. If I am alive, I owe two bowls. (There is a second line, in fresh plaster:) Paid.'],
    ['wall:place.tavern_harbour', null, 'He said he would marry me when the water came back. I have named the mud after him.'],
    ['wall:place.tavern_gate', null, 'One donkey went in here. Two came out. I have never found the bottom of it.'],
    ['wall:place.tavern_potters', null, 'Drink up. The jar was going to break anyway.'],
    ['wall:place.khan', null, 'Bed: hard. Bread: harder. Woman at the oven: like the lady of heaven. I stayed nine days. A man of Mari.'],
    ['wall:place.khan', null, 'There is something living in the third room. It is not on the bill.'],
    ['wall:place.khan_great_way', null, 'Do not trust the one with the ring. (Then, in several hands:) Which ring? / Ivory. / Too late.'],
    ['wall:place.barracks', null, 'Eight months. (Eight strokes, and a ninth just begun.)'],
    ['wall:place.barracks', null, 'My mother\'s bread. My mother\'s bread. My mother\'s bread.'],
    ['wall:place.barracks', null, 'A map of a village: a well, two palms, a house with smoke. An arrow, pointing out through the wall, to the north.'],
    ['wall:house@east_quarter', null, 'Babylonians go home. (Under it, in a northern hand:) We should like to.'],
    ['wall:house@east_quarter', null, 'RIM-SÎN. It has been plastered over four times, and each time somebody has patiently scraped the plaster off again.'],
    ['wall:house@north_quarter', null, 'High-water marks, with the names of the years. The top one is at your chin. The lowest is at your ankle, and is this year\'s.'],
    ['wall:house@north_quarter', null, 'Bēja sank it. (Crossed out:) The bitumen sank it. (Crossed out:) Abum-waqar sank it. (Not crossed out.)'],
    ['wall:house@west_quarter', null, 'Smoke gets in the eyes of the just and of Ilī-iddinam alike.'],
    ['wall:house@south_quarter', null, 'Rich man, rich man, how high is your wall? I can see you scratch from my aunt\'s.'],
    ['wall:house@clergy_quarter', null, 'He who scratches on this wall, may his hand wither. (Neatly, below:) Mine is quite well, thank you. Try the other god.'],
    ['wall:house@clergy_quarter', null, 'Uṣelli took it. Everybody knows that Uṣelli took it. (It is twenty-one years old, and it has been re-cut this summer.)'],
    ['anchor:oven:brick_kiln', null, 'Here Ilum-nāṣir burned forty jars and his beard.'],
  ],
  // ───────────── tallies ─────────────
  tally: [
    ['anchor:mooring@karum', null, 'Strokes in bundles of ten: jars off a boat. At a hundred and sixty there is a gap, and a thumbprint, and it begins again at a hundred and forty.'],
    ['anchor:mooring@karum', null, 'Reeds, reeds, reeds, reeds. Then one line in a different hand: "very heavy reeds".'],
    ['anchor:mooring@karum', null, 'A row for each day that no boat came. It goes the whole length of the bollard and starts up the other side. The year is not written. It need not be.'],
    ['anchor:mooring@north_quarter', null, 'Water at the steps, by the hand: nine, eight, eight, seven, six, six, four. Then the steps.'],
    ['anchor:stall:fish', null, 'Carp to the temple: sixty owed. Eleven strokes. A drawing of a carp, smiling.'],
    ['anchor:stall:barley', null, 'Price of barley, by the month, up and down like a donkey\'s back. In the siege it goes off the top of the board.'],
    ['anchor:well:', null, 'A stroke for each jar, a line for each house. The house with no line is the one everyone was talking about.'],
    ['anchor:game_board:twenty_squares', null, 'Scores. "Dada" has won sixty-one. "Ninurta-gamil" has won two, and has drawn a wreath round them.'],
    ['anchor:oven:brick_kiln', null, 'Firing no. 214. Three days, two loads of dung, one of tamarisk. Good. Firing no. 215. We do not speak of it.'],
    ['anchor:work:demolition', null, 'So many baskets to the day. The overseer\'s count is on the left and the gang\'s is on the right. They have not met since the second morning.'],
  ],
  // ───────────── school work ─────────────
  school: [
    ['roof:house@old_quarter', 'a · a-a · a-a-a', 'A, a-a, a-a-a. The first row is quite good. By the third the boy has seen a bird.', 'inferred', 'codex.sign_shapes: the first school exercises'],
    ['roof:house@old_quarter', null, 'On the front, the teacher\'s line: "The palace is a forest." On the back, the pupil\'s: "The palis is a florist."', 'inferred', `${ETCSL} 2.155 for the teacher's line; the pupil is invented`],
    ['roof:house@old_quarter', null, 'Six sixes are thirty-six. Seven sixes are forty-two. Eight sixes are a lot.'],
    ['roof:house@old_quarter', null, 'A model letter. "Say to my lord: I am in good health. Send bread." The pupil has improved it: "Send bread. Send BREAD."'],
    ['roof:house@old_quarter', null, 'A list of every kind of tree. After "willow" it says "the one by our door". After that it says "I want to go home".'],
    ['roof:house@clergy_quarter', 'é-dub-ba-a', 'Schoolboy, where did you go today? I went to school. What did you do in the school? I read my tablet, ate my lunch, and was caned. (In that order.)', 'inferred', 'After the Sumerian "Schooldays" composition; person.shumum_libshi in the world data'],
    ['roof:house@clergy_quarter', null, 'A beautiful copy of a hymn to King Rim-Sîn. The king\'s name has been rubbed out with a wet thumb, and "THE KING" has been written over it, slightly too large.'],
    ['roof:house@clergy_quarter', null, 'Names of professions: priest, sweeper of the court, singer of laments, snake charmer. Beside "snake charmer" there is a small, hopeful star.'],
    ['roof:place.school_house', null, 'Lines. "I shall not put a frog in the clay bin." There are twenty of them. In the last, "frog" has become "two frogs".'],
    ['roof:place.school_house', null, 'A field has sides of thirty and forty. What is its length across? The answer is right. Beside it: "Who measured it for you?"', 'inferred', 'Old Babylonian school problems of this kind are well known; this one is invented'],
    ['roof:place.house_of_ili_ippalsam', null, 'A small girl\'s hand, very careful. "Loan. Interest. Interest on the interest. Sheep." The sheep is a drawing.'],
    ['roof:house@south_quarter', null, 'Speak to my father; thus says your son: the tutor is a goat. Do not show this to the tutor. (Marked, in red ochre: Seen.)'],
    ['roof:house@east_quarter', null, 'Sums. A gang of eleven pulls down a wall in twenty days. How long would it take ONE man? "All his life," the boy has put. It has been marked right.'],
    ['roof:house@west_quarter', null, 'A tablet that has been a tablet nine times: you can see them all, faintly, one under another, like people sleeping in a row.'],
  ],
  // ───────────── potters' marks ─────────────
  potmark: [
    ['anchor:stall:pottery', null, 'Three lines and a thumb. The thumb has a scar.'],
    ['anchor:prop_cluster:jars@old_quarter', null, 'Scratched before firing: "Not this one, it leaks." It was sold all the same.'],
    ['anchor:prop_cluster:jars@karum', null, 'Dates of Dilmun. The jar has been here longer than the word has been true. Something in it moves when you tilt it.'],
    ['anchor:prop_cluster:jars@west_quarter', null, 'A fish, down where the hand goes. No one was meant to see it. Now there are two of you.'],
    ['wall:place.ganunmah', null, 'Painted by a store-room hatch: ghee, for the god. A clerk\'s seal, a second clerk\'s seal, and the print of one licked finger.'],
    ['anchor:prop_cluster:jars@east_quarter', null, 'Oil. In smaller signs: "mostly".'],
    ['anchor:prop_cluster:potter', null, 'A trial piece, with every mark in the street on it. The oldest is only a dot. They say he was a man of few words.'],
    ['anchor:prop_cluster:jars@south_quarter', null, 'For the wedding of my daughter. The wax has never been broken.'],
  ],
  // ───────────── letters in the dust ─────────────
  letter: [
    ['street:old_quarter', 'a-na ab-ba-a-a qí-bí-ma', 'Say to my father: thus says your son. I am well, do not worry. The roof here is good. The food is good. The pay is late. Do not worry. When are you coming to fetch me?', 'inferred', 'Phrases of real Old Babylonian letters: ordinary_lives_and_names.md (AbB); the letter is invented'],
    ['street:old_quarter', null, 'To my sister. You wrote that you weep every day. I have asked the neighbours. They say that it is on market days, and that it is over the price of wool.'],
    ['street:old_quarter', null, 'To Ummī. Last year thieves broke in and took everything I had. This year they came again, looked round, and left a loaf.', 'inferred', 'AbB 12 12 for the first sentence; the second is invented'],
    ['street:old_quarter', null, 'Say to Kunî: you sent me a she-ass and called her four years old. She has shown me her teeth, and she is older than your promises.'],
    ['street:old_quarter', null, 'My lord knows that I am not a man who complains. This is my ninth letter.'],
    ['street:east_quarter', null, 'Say to the captain: a man has been bitten by a dog. Send oil. If there is no oil, send another dog, for this one is very sorry and will not eat.', 'inferred', 'AbB 11 57 has the bitten man and the oil; the rest is invented'],
    ['street:east_quarter', null, 'To my brother in Sippar. Everyone here is polite to us. They fall silent when we come in. I never knew how loud my sandals were.'],
    ['street:east_quarter', null, 'As you know, he who goes to Babylon cannot go empty-handed. I shall be going empty-handed. Tell mother it was a fever.', 'inferred', 'AbB 11 16 for the first sentence; the rest is invented'],
    ['street:karum', null, 'To Abum-waqar. You write: "The barley is wet." Barley that is at the bottom of a river is wet. I await your next discovery.'],
    ['street:karum', null, 'My partner is blaming me for everything. He blamed me for the river. I had to look at it for some time to be sure that it was not me.', 'inferred', 'AbB 12 65 for the first sentence; the rest is invented'],
    ['street:karum', null, 'Send me by the bearer one hundred locusts, dried, and none of the legs. Last time it was mostly legs.', 'inferred', 'Oppenheim, Letters from Mesopotamia no. 19, asks for a hundred locusts; the legs are invented'],
    ['street:karum', null, 'The tin is where the heron stands. Burn this. (It is clay. Someone has tried. It is now much easier to read.)'],
    ['street:clergy_quarter', null, 'To my brother, who lives on the other side of this wall. I can hear you reading this aloud to your wife. That is not how I sound.'],
    ['street:clergy_quarter', null, 'You say: "The priest-share is mine." The bread of it is yours. The getting up at dawn has been mine for eleven years. Let us divide it by hours.'],
    ['street:south_quarter', null, 'To the steward. Bury the good silver under the third tree. Not the third from the gate, the third from the house. We have moved the house-dog so that he will not point.'],
    ['street:south_quarter', null, 'I cannot sleep at night for worrying about you. I have also stopped sleeping by day. If you are well, write quickly; if you are not well, write first to your aunt.', 'inferred', 'Oppenheim, Letters from Mesopotamia no. 18 for the first sentence; the rest is invented'],
    ['street:north_quarter', null, 'Say to the owner of the big boat: the harbour you sent it to is not there any more. We have put it in the onions. Please advise.'],
    ['street:north_quarter', null, 'This is nice! A brother, a mother\'s son, and I must hear from the fishmonger that you are married.', 'inferred', 'AbB 9 39 has "This is nice!"; the rest is invented'],
    ['street:west_quarter', null, 'Come home. Father has forgiven you the kiln. He says that he never liked that kiln. Bring a kiln.'],
    ['street:precinct', null, 'From the chief of stores, to all: butter does not evaporate.'],
    ['street:rampart', null, 'To the king, my lord. The work goes well. The wall is nearly down. It has been nearly down since the last letter. Send baskets.'],
    ['wall:place.house_of_ea_nasir', 'um-ma na-an-ni-ma', 'You said: "I will give good copper." You showed my man copper that was not good and told him to take it or leave it. Who am I, that you treat me so?', 'inferred', 'A free paraphrase of UET 5 81, Nanni to Ea-nāṣir'],
    ['wall:place.house_of_ea_nasir', null, 'Say to Ea-nāṣir: I have sent for my silver three times, through enemy country. My man says that you gave him a chair, a fig and a long story about your health.'],
    ['wall:place.house_of_ea_nasir', null, 'Say to Ea-nāṣir: the copper has arrived. I have shown it to the smith. He laughed, and then he called in the other smiths.'],
    ['wall:place.house_of_ea_nasir', null, 'Say to Ea-nāṣir: I am told that your neighbours have also bought your copper. I am comforted. I had thought that it was personal.'],
    ['wall:place.house_of_ea_nasir', null, 'In a different hand, on the back of an old complaint: "Answer this one nicely." It has not been answered.'],
  ],
  // ───────────── omens ─────────────
  omen: [
    ['door:place.diviners_house', 'šumma', 'If a snake falls upon a man from a roof: he will have an enemy, and he will have a fright. The second is certain.'],
    ['door:place.diviners_house', null, 'If the liver is smooth, the king is well. If the liver is speckled, the king is well, but do not tell him so.'],
    ['wall:place.diviners_house', null, 'If ants are seen fighting at the gate, war. If ants are seen making peace, look again: they are carrying something.'],
    ['roof:place.diviners_house', null, 'If the moon is seen on the first day: order in the land. If it is seen on the thirtieth: cold, and the noise of men explaining.'],
    ['wall:chapel@east_quarter', null, 'If a man sets out and a donkey laughs at him, the road is safe. Donkeys do not laugh at the dead.'],
    ['wall:chapel@old_quarter', null, 'If a dog lies down in a chapel, the god has a guest. If two dogs, the god has a household.'],
    ['wall:chapel@clergy_quarter', null, 'A lump of clay in the shape of a sheep\'s liver, marked out in squares like a field. In the square called "the palace gate" somebody has pressed a thumb, hard.', 'inferred', 'codex.divination: clay liver models'],
    ['wall:hut@fields', null, 'If the marsh birds go over at noon, water. If they go over at night, ask who woke them.'],
  ],
  // ───────────── songs ─────────────
  song: [
    ['roof:house@old_quarter', null, 'Sleep, little one of the house. The door is shut. The one who bangs on it is only the wind, and we owe the wind nothing.'],
    ['roof:house@north_quarter', null, 'Hush, the boat is coming. Hush, the boat is late. Hush, your father\'s rowing it, and he has far to wait.'],
    ['roof:house@west_quarter', null, 'You woke the god of the hearth, small screamer. He says, "Who has disturbed me?" We said, "The neighbours."', 'inferred', 'Old Babylonian baby incantations scold a child for waking the house god; the last line is invented'],
    ['wall:reed_hut@karum', null, 'We had a door in Uruk, it opened to the sun. We had a dog in Uruk, he could not learn to run. Sleep now, sleep now, there\'s a reed for everyone.'],
    ['roof:house@east_quarter', null, 'Over goes the father, under goes the son. Over goes the rebel king. Pull it tight. Done.'],
  ],
  // ───────────── boundaries ─────────────
  boundary: [
    ['field:fields', null, 'Whoever moves this stone, may his ditch run dry, may his ox sit down, and may his neighbours be always at home.'],
    ['field:fields', null, 'From the tamarisk to the ditch: Atanah-ilī. This has been struck out. From the tamarisk to the ditch: Ahum. The tamarisk has fallen over.'],
    ['field:fields', null, 'The field of Ea-kurî. (On the other face:) and of Sîn-māgir. (On the edge, very small:) and of the ox.'],
    ['field:fields', null, 'This stone was moved in the year the canal was dug. It was moved back in the year after. The god Ningublaga knows by whom, and so does everybody.'],
    ['anchor:tree:@fields', null, 'The palms on this side are the god\'s. The palms on that side are also the god\'s. The onions are a private arrangement.'],
    ['anchor:tree:@south_quarter', null, 'Fruit which falls on the street belongs to the street. Fruit which is helped to fall does not.'],
  ],
  // ───────────── proverbs ─────────────
  proverb: [
    ['wall:house@clergy_quarter', null, 'One does not return borrowed bread.', 'attested', `${ETCSL} 1.31`],
    ['wall:place.ganunmah', null, 'The palace is a slippery place, which catches those who do not know it.', 'attested', `${ETCSL} 2.156`],
    ['wall:house@south_quarter', null, 'To be wealthy, and to insist on demanding more, is abominable.', 'attested', `${ETCSL} 1.23`],
    ['wall:house@west_quarter', null, 'The poor man must always look to his next meal.', 'attested', `${ETCSL} 2.15`],
    ['wall:place.house_of_ili_ippalsam', null, 'You should not vouch for someone: that man will have a hold on you.', 'attested', 'ETCSL, The Instructions of Šuruppak'],
    ['wall:place.merchants_assembly', null, 'A stranger\'s ox eats grass, while my ox lies hungry.', 'attested', `${ETCSL} 2.93`],
    ['wall:place.harbour_storehouse', null, 'When a trustworthy boat is sailing, Utu seeks out a trustworthy harbour for it.', 'attested', `${ETCSL} 1.83`],
    ['wall:place.barracks', null, 'The quick one hid, the strong one fled; the one with the tongue got into the palace.', 'inferred', 'After UET 6/2 281'],
    ['wall:house@old_quarter', null, 'Build a house and you will have a debt. Sell a house and you will have a brother-in-law.'],
    ['wall:workshop@west_quarter', null, 'A cracked jar does not gossip about the well.'],
  ],
  // ───────────── gifts to gods ─────────────
  votive: [
    ['wall:chapel@old_quarter', null, 'A clay foot, life-size, with thanks. The toes have been done with love.'],
    ['wall:chapel@north_quarter', null, 'A small clay boat with four small clay men. One was made later, of different clay.'],
    ['wall:chapel@west_quarter', null, 'For the god, from the potters: a very ugly bowl. "It is the first that my son made. Please say something kind."'],
    ['wall:chapel@south_quarter', null, 'Silver ring, weight eight grains, for a safe journey. The ring is no longer there. One hopes that the god has it.'],
    ['wall:place.temple_of_gula', null, 'A clay dog, for the goddess who heals. On its side: "He bit me, and I got better, and so did he."', 'inferred', 'Dogs were given to Gula; this one is invented'],
    ['wall:place.inanna_temple', null, 'A bead, a bead, a bead, a lock of hair, a bead. A scrap of clay: "Him. Or his brother."'],
    ['wall:place.hendursag_chapel', null, 'Lord of the night street, here is oil for your torch. My son walks home late, and he will not say from where.'],
    ['wall:place.ninshubur_chapel', null, 'You who carry words up to the great gods: carry this. It is short. "Again, please."'],
  ],
};

export const TYPE_NAMES: Record<ReadingType, [one: string, many: string]> = {
  brick: ['stamped brick', 'Bricks and cones'], socket: ['door-stone', 'Sills and door-stones'], notice: ['notice', 'Debts and notices'],
  scratch: ['scratches', 'Scratched in plaster'], tally: ['tally', 'Tallies'], school: ['school tablet', 'School work'], potmark: ['mark on the jar', 'Potters\' marks'],
  letter: ['letter', 'Letters'], omen: ['omen', 'Omens'], song: ['song', 'Songs'], boundary: ['boundary stone', 'Boundaries'], proverb: ['saying', 'Sayings'], votive: ['offering', 'Offerings'],
};
/** What the first of each kind teaches the codex, where it has an entry that fits. */
export const TYPE_CODEX: Partial<Record<ReadingType, string>> = {
  brick: 'codex.wall_and_rampart', notice: 'codex.loans_at_ur', tally: 'codex.numbers', school: 'codex.schools', omen: 'codex.divination', proverb: 'codex.proverbs', votive: 'codex.wayside_chapels',
};
export const READINGS: (Reading & { where: string })[] = (Object.entries(ROWS) as [ReadingType, Row[]][]).flatMap(([type, rows]) =>
  rows.map(([where, line, text, mark, source]) => ({
    id: pieceId('reading', text), kind: 'reading' as const, type, mark: mark ?? 'invented', trigger: `read:${where}`, where, text,
    ...(line ? { line } : {}), ...(source ? { source } : {}),
  })));
