/* Killhouse quiz: the questions. Add a line to add a question.
   quiz: question|right answer|wrong|wrong|wrong. Only facts that will not change; keep answers under about 24 letters.
   sort, for the last run: category|things that belong|things that do not. */
'use strict';
const TRIVIA = {
quiz: `
Which planet is closest to the Sun?|Mercury|Venus|Mars|Earth
Which planet has the shortest day?|Jupiter|Earth|Mars|Venus
Which gas do plants take in to make food?|Carbon dioxide|Oxygen|Nitrogen|Helium
What is the chemical symbol for gold?|Au|Ag|Gd|Go
What is the chemical symbol for iron?|Fe|Ir|In|Fr
How many bones does an adult human usually have?|206|180|232|312
What is the largest organ of the human body?|The skin|The liver|The brain|The lungs
Which blood cells fight infection?|White|Red|Blue|Platelets
What is the hardest natural material?|Diamond|Quartz|Granite|Steel
Which metal is liquid at room temperature?|Mercury|Lead|Tin|Zinc
What does a Geiger counter detect?|Radiation|Earthquakes|Humidity|Metal
At what Celsius temperature does water boil at sea level?|100|90|112|212
Celsius and Fahrenheit read the same at what temperature?|Minus 40|Zero|Minus 100|32
Which part of the eye controls how much light gets in?|Iris|Cornea|Retina|Lens
What is the smallest prime number?|2|1|3|0
How many sides does a dodecagon have?|12|10|20|15
What is the Roman numeral for 50?|L|C|D|X
What do you call a triangle with three different sides?|Scalene|Isosceles|Equilateral|Obtuse
How many degrees do the angles of a triangle add up to?|180|90|270|360
What is 15% of 200?|30|15|45|20
What is the square root of 144?|12|14|11|16
How many zeros are in one million?|6|5|7|9
Which vitamin does your skin make in sunlight?|Vitamin D|Vitamin C|Vitamin A|Vitamin K
What is the most common gas in Earth's air?|Nitrogen|Oxygen|Carbon dioxide|Argon
What force keeps the Moon in orbit?|Gravity|Magnetism|Friction|Tension
What shape is a DNA molecule?|A double helix|A ring|A cube|A flat sheet
Who came up with the theory of general relativity?|Albert Einstein|Isaac Newton|Niels Bohr|Galileo
Which scientist won Nobel Prizes in both physics and chemistry?|Marie Curie|Albert Einstein|Ernest Rutherford|Niels Bohr
What is the capital of Australia?|Canberra|Sydney|Melbourne|Perth
What is the capital of Canada?|Ottawa|Toronto|Vancouver|Montreal
What is the capital of Turkey?|Ankara|Istanbul|Izmir|Antalya
What is the capital of Brazil?|Brasilia|Rio de Janeiro|Sao Paulo|Salvador
What is the capital of New Zealand?|Wellington|Auckland|Christchurch|Queenstown
What is the capital of Bulgaria?|Sofia|Bucharest|Belgrade|Varna
What is the capital of Morocco?|Rabat|Casablanca|Marrakesh|Fez
What is the capital of Vietnam?|Hanoi|Ho Chi Minh City|Da Nang|Hue
What is the smallest country in the world by area?|Vatican City|Monaco|San Marino|Malta
What is the largest country in the world by area?|Russia|Canada|China|United States
Which ocean is the largest?|Pacific|Atlantic|Indian|Arctic
Which is the largest hot desert?|Sahara|Gobi|Kalahari|Mojave
Which river runs through Paris?|Seine|Rhine|Loire|Danube
Which river runs through Vienna and Budapest?|Danube|Rhine|Elbe|Volga
Which country has a maple leaf on its flag?|Canada|Lebanon|Norway|Mexico
Which country's flag is not a rectangle?|Nepal|Bhutan|Peru|Qatar
Which two colours are on the flag of Poland?|White and red|Blue and yellow|Green and white|Black and red
In which country would you find Machu Picchu?|Peru|Mexico|Chile|Bolivia
In which country would you find Petra?|Jordan|Egypt|Syria|Greece
In which country would you find Angkor Wat?|Cambodia|Thailand|Vietnam|Laos
Which city is split between Europe and Asia?|Istanbul|Athens|Cairo|Moscow
Mount Everest sits on the border of Nepal and where?|China|India|Bhutan|Pakistan
Which US state is made up only of islands?|Hawaii|Alaska|Florida|Rhode Island
Which US state is the largest by area?|Alaska|Texas|California|Montana
How many stripes are on the US flag?|13|50|12|15
Which country gave the Statue of Liberty to the US?|France|Britain|Spain|Italy
What is the currency of Japan?|Yen|Won|Yuan|Ringgit
What is the currency of the United Kingdom?|Pound|Euro|Crown|Franc
Which language has the most native speakers?|Mandarin Chinese|English|Hindi|Portuguese
What is the main language of Brazil?|Portuguese|Spanish|French|Brazilian
In which year did the Titanic sink?|1912|1905|1918|1923
In which year did the Berlin Wall fall?|1989|1979|1991|1985
In which year did people first walk on the Moon?|1969|1959|1972|1965
In which year did World War II end?|1945|1939|1943|1950
Who was the first person in space?|Yuri Gagarin|Neil Armstrong|Buzz Aldrin|John Glenn
Who was the first president of the United States?|George Washington|Thomas Jefferson|John Adams|Abraham Lincoln
Which volcano buried Pompeii?|Vesuvius|Etna|Krakatoa|Stromboli
Which ancient people built Machu Picchu?|The Inca|The Maya|The Aztecs|The Olmecs
What was the ancient Egyptian writing system called?|Hieroglyphs|Cuneiform|Runes|Cyrillic
Which empire was ruled by Genghis Khan?|Mongol|Ottoman|Persian|Roman
What did Vikings actually not have on their helmets?|Horns|Metal|Nose guards|Rivets
What was the Trojan Horse made of?|Wood|Stone|Bronze|Clay
Who painted the Mona Lisa?|Leonardo da Vinci|Michelangelo|Raphael|Rembrandt
Who painted The Starry Night?|Vincent van Gogh|Claude Monet|Pablo Picasso|Salvador Dali
Who painted the melting clocks?|Salvador Dali|Pablo Picasso|Andy Warhol|Henri Matisse
Who wrote Romeo and Juliet?|William Shakespeare|Charles Dickens|Jane Austen|Oscar Wilde
Who wrote Frankenstein?|Mary Shelley|Bram Stoker|Edgar Allan Poe|H. G. Wells
Who wrote Dracula?|Bram Stoker|Mary Shelley|Stephen King|Jules Verne
Who wrote 1984?|George Orwell|Aldous Huxley|Ray Bradbury|Ernest Hemingway
Which detective lives at 221B Baker Street?|Sherlock Holmes|Hercule Poirot|Miss Marple|Inspector Morse
What does Captain Ahab hunt?|A white whale|A giant squid|A shark|A ghost ship
In The Lord of the Rings, what is Gollum's old name?|Smeagol|Sauron|Samwise|Saruman
What is Harry Potter's owl called?|Hedwig|Errol|Scabbers|Crookshanks
What is Batman's real name?|Bruce Wayne|Clark Kent|Peter Parker|Tony Stark
What is Superman's home planet?|Krypton|Vulcan|Asgard|Tatooine
What metal is Captain America's film shield made of?|Vibranium|Adamantium|Titanium|Mithril
What kind of animal is Simba?|Lion|Tiger|Leopard|Hyena
What colour pill does Neo take in The Matrix?|Red|Blue|Green|White
Who directed Jurassic Park?|Steven Spielberg|James Cameron|George Lucas|Ridley Scott
Who directed Pulp Fiction?|Quentin Tarantino|Martin Scorsese|David Fincher|Guy Ritchie
What is the name of the hotel in The Shining?|The Overlook|The Bates|The Continental|The Grand Budapest
Which film has the line "Here's Johnny!"?|The Shining|Psycho|Scream|Saw
In which film does a killer doll named Chucky first appear?|Child's Play|Saw|Annabelle|Dead Silence
What does Jason Voorhees famously wear?|A hockey mask|A ghost mask|A clown wig|A gas mask
In Finding Nemo, what kind of fish is Nemo?|Clownfish|Goldfish|Blue tang|Pufferfish
What is the name of the cowboy in Toy Story?|Woody|Buzz|Rex|Hamm
Who lives in a pineapple under the sea?|SpongeBob|Patrick|Squidward|Ariel
What are the Simpsons' neighbours called?|The Flanders|The Griffins|The Smiths|The Belchers
In Game of Thrones, which house raises Jon Snow?|Stark|Lannister|Tyrell|Baratheon
What does Walter White teach in Breaking Bad?|Chemistry|Physics|Biology|Maths
Which band recorded Bohemian Rhapsody?|Queen|The Beatles|Led Zeppelin|Pink Floyd
Which band recorded Smells Like Teen Spirit?|Nirvana|Pearl Jam|Green Day|Radiohead
Who recorded the album Thriller?|Michael Jackson|Prince|Stevie Wonder|Madonna
Which band were John, Paul, George and Ringo?|The Beatles|The Beach Boys|The Rolling Stones|The Kinks
How many strings does a standard guitar have?|6|4|5|8
How many strings does a violin have?|4|5|6|3
How many keys does a full-size piano have?|88|76|96|100
Which instrument has pipes, pedals and several keyboards?|Organ|Harp|Accordion|Oboe
Which composer went deaf but kept writing music?|Beethoven|Mozart|Bach|Chopin
In Counter-Strike, what do the terrorists plant?|C4|A mine|A flag|A beacon
In Counter-Strike, what cuts bomb defusal time in half?|A defuse kit|A knife|Kevlar|A smoke grenade
Which game is Dust II a map from?|Counter-Strike|Halo|Quake|Overwatch
What are the enemies that explode in Minecraft called?|Creepers|Endermen|Zombies|Blazes
In Minecraft, how many obsidian blocks make the smallest full portal frame?|14|10|12|16
What is the name of the princess Mario saves?|Peach|Zelda|Samus|Rosa
What is the hero of The Legend of Zelda called?|Link|Zelda|Ganon|Epona
What colour is Pac-Man?|Yellow|Red|Blue|Orange
How many ghosts chase Pac-Man in the original game?|4|3|5|6
In Tetris, how many squares make up each piece?|4|3|5|6
Which company makes the PlayStation?|Sony|Nintendo|Microsoft|Sega
Which company created Sonic the Hedgehog?|Sega|Nintendo|Capcom|Konami
Which Pokemon is number 25?|Pikachu|Charmander|Bulbasaur|Eevee
What does Pikachu evolve into?|Raichu|Pichu|Jolteon|Electabuzz
Which company made Half-Life and Portal?|Valve|Blizzard|id Software|Epic Games
In Portal, what treat are you promised?|Cake|Ice cream|Pizza|Cookies
What is the assassin in the Hitman games called?|Agent 47|Agent 99|Snake|Sam Fisher
In Among Us, who sabotages the ship?|The impostor|The captain|The medic|The stowaway
In which game do you drop from a flying Battle Bus?|Fortnite|PUBG|Apex Legends|Warzone
In chess, which piece can only move diagonally?|Bishop|Rook|Knight|King
How many squares are on a chessboard?|64|49|81|100
How many cards are in a standard deck without jokers?|52|48|54|50
How many dots are on a standard six-sided die in total?|21|18|24|36
In poker, which of these hands is best?|Full house|Flush|Straight|Three of a kind
Which number is at the top of a dartboard?|20|1|12|50
How many pins are set up in ten-pin bowling?|10|9|12|15
How many players does a football (soccer) team have on the pitch?|11|10|9|12
How many points is a touchdown worth before the extra point?|6|7|3|5
How many rings are on the Olympic flag?|5|4|6|7
In which sport would you use a puck?|Ice hockey|Lacrosse|Polo|Curling
What is the score called in tennis when both are at 40?|Deuce|Love|Match point|Advantage
How long is a marathon, to the nearest kilometre?|42|40|45|38
Which sport has a yokozuna?|Sumo|Judo|Karate|Kendo
In golf, what is one stroke under par?|Birdie|Eagle|Bogey|Albatross
What is the tallest living animal?|Giraffe|Elephant|Ostrich|Moose
What is the largest animal ever known?|Blue whale|Megalodon|African elephant|T. rex
What is the fastest land animal?|Cheetah|Lion|Pronghorn|Greyhound
How many hearts does an octopus have?|3|1|2|8
How many legs does a spider have?|8|6|10|12
What are baby goats called?|Kids|Lambs|Calves|Cubs
What is a group of lions called?|A pride|A pack|A herd|A murder
What is a group of crows called?|A murder|A pride|A gaggle|A school
What do you call a baby kangaroo?|Joey|Kit|Cub|Calf
Which is the only mammal that can truly fly?|Bat|Flying squirrel|Sugar glider|Colugo
Which bird can fly backwards?|Hummingbird|Eagle|Pigeon|Owl
What do giant pandas mostly eat?|Bamboo|Fish|Fruit|Eucalyptus
What do koalas mostly eat?|Eucalyptus|Bamboo|Grass|Insects
Which animal's black and white stripes are unique to each one?|Zebra|Panda|Skunk|Badger
Which of these animals lays eggs?|Platypus|Dolphin|Bat|Hedgehog
Which animal can sleep standing up?|Horse|Dog|Rabbit|Hamster
Under the fur, what colour is a polar bear's skin?|Black|White|Pink|Brown
What is a female fox called?|Vixen|Doe|Sow|Mare
What is the main ingredient of guacamole?|Avocado|Peas|Cucumber|Lime
What is hummus mainly made from?|Chickpeas|Lentils|White beans|Aubergine
What is tofu made from?|Soybeans|Rice|Milk|Wheat
Which nut is used to make marzipan?|Almond|Cashew|Walnut|Hazelnut
Which country does feta cheese come from?|Greece|Italy|France|Spain
Which country did pizza Margherita come from?|Italy|Greece|United States|Spain
Which spice comes from crocus flowers?|Saffron|Vanilla|Cinnamon|Paprika
What gives bread its rise?|Yeast|Salt|Butter|Flour
What is sushi rice usually seasoned with?|Vinegar|Soy sauce|Fish sauce|Lemon
What fruit is dried to make raisins?|Grapes|Plums|Dates|Figs
What fruit is dried to make prunes?|Plums|Grapes|Figs|Cherries
Which vegetable makes people cry when it is cut?|Onion|Carrot|Leek|Radish
What is the main ingredient of an omelette?|Eggs|Cheese|Potato|Flour
What does "www" stand for?|World Wide Web|World Web Wide|Wide World Web|Web World Wide
How many bits are in a byte?|8|4|16|10
What does CPU stand for?|Central processing unit|Core power unit|Computer program unit|Central print unit
What does "USB" start with?|Universal|United|Unified|Ultra
Who co-founded Apple with Steve Wozniak?|Steve Jobs|Bill Gates|Tim Cook|Paul Allen
Which key is usually the largest on a keyboard?|Space bar|Enter|Shift|Backspace
Which number does binary 101 stand for?|5|3|4|6
What is a fear of spiders called?|Arachnophobia|Claustrophobia|Acrophobia|Ophidiophobia
What is a fear of small spaces called?|Claustrophobia|Agoraphobia|Arachnophobia|Nyctophobia
What are people with triskaidekaphobia afraid of?|The number 13|Clowns|The dark|Ghosts
What is the birthstone for April?|Diamond|Ruby|Emerald|Opal
What do you mix with blue to make green?|Yellow|Red|White|Purple
How many minutes are in a full day?|1,440|1,240|1,600|2,400
How many weeks are in a year, roughly?|52|48|50|56
Which month has the fewest days?|February|April|June|November
What is the first letter of the Greek alphabet?|Alpha|Beta|Omega|Gamma
What does a sommelier know most about?|Wine|Cheese|Bread|Coffee
What does a cartographer make?|Maps|Barrels|Shoes|Clocks
What does a cobbler repair?|Shoes|Roofs|Clocks|Barrels
What does an arsonist do?|Starts fires|Forges money|Picks locks|Steals art
What is the art of folding paper called?|Origami|Ikebana|Bonsai|Kabuki
Which Greek god ruled the underworld?|Hades|Zeus|Ares|Poseidon
Who had snakes for hair?|Medusa|Athena|Hera|Circe
What is the Norse god of thunder called?|Thor|Loki|Odin|Tyr
What creature is half man and half bull?|Minotaur|Centaur|Satyr|Griffin
What traditionally kills a werewolf?|A silver bullet|Garlic|Salt|Holy water
What does a vampire not have in a mirror?|A reflection|A cape|Fangs|A shadow puppet
`.trim().split('\n').map(s => s.split('|')),
sort: `
Planets|Mars,Venus,Saturn,Neptune,Uranus,Jupiter,Earth,Mercury|Titan,Orion,Sirius,Halley,Europa,The Sun,The Moon,Polaris
Prime numbers|2,5,7,11,13,17,19,23|1,9,15,21,27,33,39,51
Countries in Africa|Kenya,Egypt,Ghana,Mali,Chad,Angola,Morocco,Zambia|Peru,Nepal,Yemen,Laos,Cuba,Oman,Guyana,Fiji
Countries in South America|Peru,Chile,Bolivia,Uruguay,Ecuador,Brazil,Guyana,Colombia|Cuba,Panama,Spain,Honduras,Portugal,Mexico,Jamaica,Angola
Capital cities|Rome,Cairo,Oslo,Lima,Madrid,Seoul,Sofia,Ottawa|Sydney,Milan,New York,Dubai,Mumbai,Barcelona,Toronto,Istanbul
Mammals|Whale,Bat,Otter,Platypus,Seal,Hedgehog,Dolphin,Mole|Penguin,Shark,Gecko,Toad,Ostrich,Newt,Tuna,Turtle
Birds|Kiwi,Penguin,Puffin,Emu,Heron,Magpie,Toucan,Wren|Bat,Moth,Flying fish,Lemur,Gecko,Wasp,Otter,Newt
Insects|Ant,Beetle,Moth,Wasp,Cricket,Ladybird,Flea,Termite|Spider,Scorpion,Snail,Tick,Worm,Centipede,Crab,Slug
Words with exactly four letters|Bomb,Loot,Case,Duel,Ruin,Echo,Zero,Fake|Knife,Gun,Skins,Crate,Rifle,Ace,Smoke,Target
Chess pieces|King,Queen,Rook,Bishop,Knight,Pawn|Jack,Joker,Baron,Duke,Ace,Checker,Prince,Archer
Metals|Iron,Copper,Zinc,Tin,Nickel,Silver,Titanium,Lead|Carbon,Helium,Glass,Neon,Sulphur,Diamond,Oxygen,Plastic
Zodiac signs|Leo,Aries,Libra,Gemini,Taurus,Virgo,Pisces,Scorpio|Orion,Hydra,Phoenix,Draco,Apollo,Pegasus,Lyra,Titan
String instruments|Violin,Harp,Cello,Guitar,Banjo,Ukulele,Viola,Lute|Flute,Trumpet,Oboe,Tuba,Drum,Clarinet,Triangle,Saxophone
Greek letters|Alpha,Delta,Omega,Sigma,Theta,Gamma,Kappa,Beta|Bravo,Tango,Echo,Zulu,Foxtrot,Ampere,Victor,Lima
Bones|Femur,Skull,Rib,Tibia,Pelvis,Sternum,Ulna,Kneecap|Biceps,Kidney,Retina,Tendon,Spleen,Tongue,Aorta,Liver
Pasta shapes|Penne,Fusilli,Farfalle,Linguine,Rigatoni,Orzo,Spaghetti,Macaroni|Risotto,Gelato,Pesto,Focaccia,Mozzarella,Salami,Paella,Polenta
Olympic sports|Archery,Fencing,Judo,Rowing,Handball,Sailing,Boxing,Swimming|Chess,Darts,Snooker,Sumo,Bowling,Paintball,Kabaddi,Poker
Even numbers|14,38,56,72,90,108,3006,44|13,37,55,71,93,107,4003,81
Programming languages|Python,Java,Ruby,Rust,Swift,Perl,C++,Go|Chrome,Windows,Photoshop,Linux,Excel,Bluetooth,Firefox,Wi-Fi
Dinosaurs|T. rex,Triceratops,Stegosaurus,Velociraptor,Diplodocus,Spinosaurus,Allosaurus,Iguanodon|Mammoth,Dodo,Sabre-tooth cat,Megalodon,Crocodile,Pterodactyl,Komodo dragon,Rhino
Chemical elements|Oxygen,Carbon,Neon,Iron,Helium,Iodine,Sodium,Gold|Water,Steel,Salt,Bronze,Brass,Ammonia,Plastic,Sugar
Shades of blue|Navy,Cobalt,Azure,Sapphire,Cerulean,Indigo|Crimson,Olive,Amber,Scarlet,Maroon,Beige,Ochre,Coral
Words that rhyme with "dead"|Bread,Shed,Said,Thread,Red,Bed,Instead,Fled|Bead,Deal,Paid,Maid,Seed,Weed,Deed,Plead
Card suits and court cards|Hearts,Spades,Clubs,Diamonds,King,Queen,Jack|Shields,Swords,Coins,Knight,Bishop,Wands,Duke,Rook
`.trim().split('\n').map(s => { const [name, y, n] = s.split('|'); return { name, yes: y.split(','), no: n.split(',') }; })
};
