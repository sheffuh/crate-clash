/* The trivia questions of the Killhouse quiz and the daily trivia: sport, science and the world. Games, film, music and the like are in trivia-pop.js.
   A line like "# Movies, easy" opens a category and level. Under it, one question a line: question|right answer|wrong|wrong|wrong.
   Easy: most people know it. Medium: you follow the subject a little. Hard: fans know it, others can still guess from the options.
   Look the answer up before adding it, and leave out answers that change with time (current records, champions, prices) or name
   the year. Keep answers under about 24 letters. Every category needs all three levels.
   sort, for the last run: category|things that belong|things that do not. */
'use strict';
const TRIVIA = {
  levels: ['easy', 'medium', 'hard'],
  cats: {}, /* category: { easy: [questions], medium: [...], hard: [...] }. A question also carries its .cat and .level */
  add(text) { let c, v; for (const l of text.trim().split('\n')) if (l[0] === '#') { [c, v] = l.slice(2).split(', '); (TRIVIA.cats[c] = TRIVIA.cats[c] || {})[v] = []; } else TRIVIA.cats[c][v].push(Object.assign(l.split('|'), { cat: c, level: v })); },
  get quiz() { return Object.values(TRIVIA.cats).flatMap(c => TRIVIA.levels.flatMap(v => c[v])); },
  sorts: text => text.trim().split('\n').map(s => { const [name, y, n] = s.split('|'); return { name, yes: y.split(','), no: n.split(',') }; })
};
TRIVIA.add(`
# Sports, easy
How many pins are set up in ten-pin bowling?|10|9|12|15
How many points is a touchdown worth before the extra point?|6|7|3|5
How many rings are on the Olympic flag?|5|4|6|7
In which sport would you use a puck?|Ice hockey|Lacrosse|Polo|Curling
What is the score called in tennis when both are at 40?|Deuce|Love|Match point|Advantage
In golf, what is one stroke under par?|Birdie|Eagle|Bogey|Albatross
Which wrestler became an actor known as The Rock?|Dwayne Johnson|John Cena|Dave Bautista|Steve Austin
Which wrestler says "You can't see me"?|John Cena|The Undertaker|Randy Orton|Triple H
Which sprinter is nicknamed Lightning?|Usain Bolt|Tyson Gay|Carl Lewis|Noah Lyles
Which swimmer has won 23 Olympic gold medals?|Michael Phelps|Mark Spitz|Ryan Lochte|Ian Thorpe
Which country is Giannis Antetokounmpo from?|Greece|Nigeria|Cyprus|Turkey
Which hockey player was called The Great One?|Wayne Gretzky|Mario Lemieux|Gordie Howe|Bobby Orr
What was Muhammad Ali's birth name?|Cassius Clay|Joe Louis|Marcellus Wallace|Walker Smith
Which country was Ayrton Senna from?|Brazil|Argentina|Portugal|Italy
How many times did Rafael Nadal win the French Open?|14|12|10|9
What is a perfect game score in ten-pin bowling?|300|200|250|360
# Sports, medium
How long is a marathon, to the nearest kilometre?|42|40|45|38
Which sport has a yokozuna?|Sumo|Judo|Karate|Kendo
Which boxer bit off part of Evander Holyfield's ear?|Mike Tyson|Lennox Lewis|Riddick Bowe|George Foreman
Who scored 100 points in one NBA game?|Wilt Chamberlain|Kobe Bryant|Michael Jordan|Elgin Baylor
Who passed Kareem as the NBA's all-time top scorer in 2023?|LeBron James|Kevin Durant|Karl Malone|Kobe Bryant
How high is an NBA basket?|10 feet|9 feet|11 feet|12 feet
Which country is Nikola Jokic from?|Serbia|Croatia|Slovenia|Montenegro
How many points did Kobe Bryant score against Toronto in 2006?|81|60|73|100
What is the Super Bowl trophy named after?|Vince Lombardi|George Halas|Don Shula|Pete Rozelle
Which team had won the most World Series by 2025?|New York Yankees|St. Louis Cardinals|Boston Red Sox|Los Angeles Dodgers
Who did Muhammad Ali beat in the Rumble in the Jungle?|George Foreman|Joe Frazier|Sonny Liston|Ken Norton
What record did Floyd Mayweather retire with?|50-0|49-1|45-0|56-2
Who beat Conor McGregor at UFC 229 in 2018?|Khabib Nurmagomedov|Nate Diaz|Dustin Poirier|Jose Aldo
What was Usain Bolt's 100 metres world record in 2009?|9.58 seconds|9.69 seconds|9.63 seconds|9.72 seconds
How many events are in a decathlon?|10|7|12|5
How many Olympic medals did Michael Phelps win in total?|28|23|25|32
Which two F1 drivers were level on seven titles in 2025?|Schumacher and Hamilton|Senna and Prost|Hamilton and Vettel|Fangio and Verstappen
In which year did Max Verstappen win his first F1 title?|2021|2020|2019|2022
What does the winner of the Masters in golf get to wear?|A green jacket|A gold belt|A red cap|A blue blazer
What is the highest normal break in snooker?|147|155|180|100
Which jersey does the best climber wear in the Tour de France?|Polka dot|Yellow|Green|White
What is it called when a bowler gets three strikes in a row?|A turkey|A hat-trick|An eagle|A triple
Which NBA team won 73 games in 2015-16?|Golden State Warriors|Chicago Bulls|San Antonio Spurs|Cleveland Cavaliers
Who first ran a mile in under four minutes?|Roger Bannister|Jesse Owens|Sebastian Coe|Paavo Nurmi
Which college did Michael Jordan play for?|North Carolina|Duke|Kentucky|UCLA
Which two countries play cricket for The Ashes?|England and Australia|India and Pakistan|South Africa and England|Australia and New Zealand
# Sports, hard
Which Boston Celtic won 11 NBA titles as a player?|Bill Russell|Larry Bird|Paul Pierce|Bob Cousy
Whose outline is the NBA logo based on?|Jerry West|Larry Bird|Magic Johnson|Bill Russell
Which NFL team finished a perfect season in 1972?|Miami Dolphins|Pittsburgh Steelers|Dallas Cowboys|Green Bay Packers
Which number has been retired by every MLB team?|42|3|23|44
Which trick did Tony Hawk first land in 1999?|The 900|The 720|The kickflip|The 1080
Which NFL team lost four Super Bowls in a row?|Buffalo Bills|Minnesota Vikings|Denver Broncos|New England Patriots
Who scored the first perfect 10 in Olympic gymnastics?|Nadia Comaneci|Olga Korbut|Mary Lou Retton|Larisa Latynina
Who won Wimbledon at 17 in 1985?|Boris Becker|Pete Sampras|Bjorn Borg|Stefan Edberg
In which event did Bulgaria's Stefka Kostadinova set a record in 1987?|High jump|Long jump|Triple jump|Pole vault
At which Olympics did the US Dream Team play in 1992?|Barcelona|Atlanta|Seoul|Los Angeles
Which team drafted Kobe Bryant before trading him?|Charlotte Hornets|Los Angeles Lakers|New Jersey Nets|Philadelphia 76ers
Who was picked first in the 1984 NBA draft, ahead of Jordan?|Hakeem Olajuwon|Sam Bowie|Charles Barkley|Patrick Ewing
What is the NBA championship trophy called?|Larry O'Brien Trophy|Bill Russell Trophy|Lombardi Trophy|Naismith Trophy
# Soccer, easy
How many players does a football (soccer) team have on the pitch?|11|10|9|12
Which country won the men's football World Cup in 2022?|Argentina|France|Brazil|Croatia
Which country won the men's football World Cup in 2026?|Spain|Argentina|France|England
Who scored a hat-trick for France in the 2022 World Cup final?|Kylian Mbappe|Olivier Giroud|Antoine Griezmann|Karim Benzema
Who beat Brazil 7-1 at the 2014 World Cup?|Germany|Argentina|Netherlands|France
Against which team did Maradona score the Hand of God goal?|England|West Germany|Belgium|Italy
How many World Cups did Pele win as a player?|3|2|1|4
Which team went unbeaten in the 2003-04 Premier League?|Arsenal|Chelsea|Manchester United|Liverpool
Which country won Euro 2024?|Spain|England|France|Germany
Which club plays at Old Trafford?|Manchester United|Manchester City|Everton|Leeds United
Which club sings You'll Never Walk Alone at Anfield?|Liverpool|Everton|Chelsea|Arsenal
Which two clubs play El Clasico?|Real Madrid and Barcelona|Milan and Inter|Boca and River Plate|Benfica and Porto
Who hosted the 2010 World Cup, the first in Africa?|South Africa|Nigeria|Egypt|Morocco
# Soccer, medium
Who won the first World Cup in 1930?|Uruguay|Argentina|Brazil|Italy
How many men's World Cups did Brazil win from 1958 to 2002?|5|4|6|3
Who scored the winning goal in the 2010 World Cup final?|Andres Iniesta|David Villa|Fernando Torres|Xavi
Who did Zidane headbutt in the 2006 World Cup final?|Marco Materazzi|Fabio Cannavaro|Gennaro Gattuso|Andrea Pirlo
What was Cristiano Ronaldo's first professional club?|Sporting CP|Benfica|Porto|Manchester United
How many Ballons d'Or had Messi won by the end of 2023?|8|7|6|9
Who won the men's Ballon d'Or in 2024?|Rodri|Vinicius Junior|Jude Bellingham|Erling Haaland
Who won the men's Ballon d'Or in 2025?|Ousmane Dembele|Lamine Yamal|Kylian Mbappe|Raphinha
Which club had won the most Champions Leagues by 2025?|Real Madrid|AC Milan|Bayern Munich|Liverpool
Who came back from 3-0 down to win the 2005 Champions League final?|Liverpool|AC Milan|Manchester United|Barcelona
Which club won the Premier League at odds of 5000-1 in 2016?|Leicester City|Tottenham|Crystal Palace|Southampton
Whose stoppage-time goal won Man City the 2012 title?|Sergio Aguero|Edin Dzeko|Mario Balotelli|Carlos Tevez
Which team won Euro 2004 as huge outsiders?|Greece|Portugal|Czech Republic|Denmark
Which country won the 2023 Women's World Cup?|Spain|England|United States|Sweden
What is a softly chipped penalty down the middle called?|A Panenka|A rabona|A nutmeg|A trivela
Which club sold Neymar to PSG for 222 million euros?|Barcelona|Santos|Real Madrid|Chelsea
Which Italian club is called the Old Lady?|Juventus|AC Milan|Roma|Napoli
Who scored a record 36 Premier League goals in 2022-23?|Erling Haaland|Mohamed Salah|Harry Kane|Ivan Toney
Where was Zlatan Ibrahimovic born?|Sweden|Bosnia|Croatia|Denmark
How far from goal is the penalty spot?|12 yards|10 yards|15 yards|18 yards
In which 2018 final did Gareth Bale score an overhead kick?|Champions League|Copa del Rey|Club World Cup|Europa League
Which country lost the 1974, 1978 and 2010 World Cup finals?|Netherlands|West Germany|Sweden|Hungary
With which club did Mourinho win the Champions League in 2004?|Porto|Chelsea|Benfica|Inter Milan
Which English club won the treble in 1999?|Manchester United|Arsenal|Liverpool|Chelsea
At which club did Kylian Mbappe start his professional career?|Monaco|PSG|Lyon|Lille
Who won the Golden Boot at the 2002 World Cup with 8 goals?|Ronaldo|Rivaldo|Miroslav Klose|Ronaldinho
Who scored against England with a solo run minutes after the Hand of God?|Diego Maradona|Jorge Valdano|Gary Lineker|Mario Kempes
In which city was Zinedine Zidane born?|Marseille|Paris|Lyon|Bordeaux
# Soccer, hard
Who scored the winning goal in the 2014 World Cup final?|Mario Gotze|Thomas Muller|Miroslav Klose|Toni Kroos
Who won the Golden Boot at the 2018 World Cup?|Harry Kane|Kylian Mbappe|Romelu Lukaku|Cristiano Ronaldo
Which Bulgarian shared the Golden Boot at the 1994 World Cup?|Hristo Stoichkov|Emil Kostadinov|Dimitar Berbatov|Yordan Letchkov
Which team knocked Germany out of the 1994 World Cup?|Bulgaria|Sweden|Romania|Italy
Who is the only goalkeeper to win the men's Ballon d'Or?|Lev Yashin|Gianluigi Buffon|Iker Casillas|Manuel Neuer
What is Boca Juniors' stadium nicknamed?|La Bombonera|El Monumental|Maracana|San Siro
Who scored five goals in nine minutes in 2015?|Robert Lewandowski|Lionel Messi|Thomas Muller|Luis Suarez
What kind of animal found the stolen World Cup trophy in 1966?|A dog|A cat|A horse|A parrot
Who scored a hat-trick in the 1966 World Cup final?|Geoff Hurst|Bobby Charlton|Uwe Seeler|Bobby Moore
Who scored 13 goals at the 1958 World Cup?|Just Fontaine|Pele|Raymond Kopa|Garrincha
With which club did Stoichkov win the 1992 European Cup?|Barcelona|CSKA Sofia|Parma|Sampdoria
What is the San Siro's official name?|Giuseppe Meazza|Stadio Olimpico|Diego Maradona|Luigi Ferraris
# Tech and brands, easy
What does "www" stand for?|World Wide Web|World Web Wide|Wide World Web|Web World Wide
How many bits are in a byte?|8|4|16|10
What does CPU stand for?|Central processing unit|Core power unit|Computer program unit|Central print unit
What does "USB" start with?|Universal|United|Unified|Ultra
Who co-founded Apple with Steve Wozniak?|Steve Jobs|Bill Gates|Tim Cook|Paul Allen
Which key is usually the largest on a keyboard?|Space bar|Enter|Shift|Backspace
Which number does binary 101 stand for?|5|3|4|6
Which streamer is known for blue hair and Fortnite?|Ninja|Shroud|xQc|Tfue
Which YouTuber is known for huge cash giveaways and stunts?|MrBeast|PewDiePie|Markiplier|Logan Paul
What is MrBeast's first name?|Jimmy|Chris|Karl|Chandler
What animal is the Doge meme?|Shiba Inu|Corgi|Husky|Pug
What kind of animal is Pepe in the meme?|Frog|Toad|Lizard|Duck
What was Harambe?|A gorilla|A lion|A hippo|A llama
What was the Oxford Word of the Year for 2025?|Rage bait|Rizz|Brain rot|Goblin mode
What was the Oxford Word of the Year for 2023?|Rizz|Selfie|Brain rot|Vax
What does "rizz" mean?|Charm|Money|Anger|Sleep
What does "GOAT" stand for?|Greatest of all time|Game of all time|Go on and try|Good or a tie
What colours was the real dress in the 2015 internet argument?|Blue and black|White and gold|Green and brown|Pink and grey
Which app was known for six-second videos?|Vine|Snapchat|Periscope|TikTok
What was X called before 2023?|Twitter|Threads|Bluesky|Mastodon
What did people pour over their heads in a 2014 challenge?|Ice water|Slime|Milk|Honey
What is the ugly-cute fanged toy by Pop Mart called?|Labubu|Furby|Squishmallow|Sonny Angel
Which virtual pet from 1996 lived on a keychain?|Tamagotchi|Furby|Neopet|Digivice
How many small squares are on one face of a classic Rubik's Cube?|9|6|12|16
How many colours are on a classic Rubik's Cube?|6|4|8|9
Which toy brand's name comes from Danish for "play well"?|LEGO|Playmobil|Duplo Bear|Brio
What colour is Barbie's signature shade?|Pink|Purple|Red|Yellow
Which brand has a swoosh logo?|Nike|Adidas|Puma|Reebok
Which basketball star are Air Jordans named after?|Michael Jordan|DeAndre Jordan|LeBron James|Kobe Bryant
What is the first video on YouTube called?|Me at the zoo|Charlie bit my finger|Hello world|Evolution of Dance
What was the first YouTube video to reach a billion views?|Gangnam Style|Baby|Despacito|Baby Shark
What did Lamborghini make before sports cars?|Tractors|Bicycles|Boats|Watches
What is the Reddit alien called?|Snoo|Wumpus|Clyde|Larry
What is Discord's mascot called?|Wumpus|Snoo|Clippy|Duke
Which country does Red Bull come from?|Austria|Switzerland|Germany|Thailand
Which brand made Yeezy shoes with Kanye West until 2022?|Adidas|Nike|Puma|New Balance
Which company bought Instagram in 2012?|Facebook|Google|Twitter|Yahoo
What kind of animal is Moo Deng?|Pygmy hippo|Tapir|Baby elephant|Piglet
Which purple McDonald's character went viral with a shake in 2023?|Grimace|Hamburglar|Birdie|Mayor McCheese
Which animated series has heads coming out of toilets?|Skibidi Toilet|Happy Tree Friends|Battle for Dream Island|Salad Fingers
Which car maker built the Skyline GT-R?|Nissan|Toyota|Mazda|Honda
Which car maker built the Supra?|Toyota|Nissan|Subaru|Mitsubishi
# Tech and brands, medium
Which app was merged into TikTok in 2018?|Musical.ly|Vine|Dubsmash|Triller
What does the B in BMW stand for?|Bavarian|Berlin|British|Brothers
Which brand was started by the brother of Adidas's founder?|Puma|Reebok|Fila|Umbro
What name did the inventor of Bitcoin use?|Satoshi Nakamoto|Vitalik Buterin|Hal Finney|Charlie Lee
Which company owns TikTok's original app Douyin?|ByteDance|Tencent|Alibaba|Baidu
Which city did the skate brand Supreme start in?|New York|Los Angeles|San Francisco|London
Which mountain is linked with the Toblerone box?|Matterhorn|Mont Blanc|Eiger|Everest
Who is Bluetooth named after?|A Danish king|A Viking ship|Its inventor|A Norse god
What is the Python programming language named after?|Monty Python|A snake|A Greek myth|A rock band
Who sent the first tweet?|Jack Dorsey|Evan Williams|Biz Stone|Elon Musk
# Tech and brands, hard
What did Nintendo first make in 1889?|Playing cards|Toy trains|Radios|Umbrellas
Nike is named after the Greek goddess of what?|Victory|Speed|War|Hunting
Which site did Twitch grow out of?|Justin.tv|Ustream|Blip|Own3d
What did someone famously buy for 10,000 bitcoins in 2010?|Two pizzas|A laptop|A used car|A haircut
Who founded the fashion brand Off-White?|Virgil Abloh|Kanye West|Jerry Lorenzo|Pharrell Williams
What is the default Windows XP wallpaper called?|Bliss|Green Hill|Serenity|Meadow
X.com and Confinity merged and became which company?|PayPal|eBay|Stripe|Venmo
What was the first item sold on eBay?|A broken laser pointer|A toy car|A baseball card|A used book
What was Pepsi first called?|Brad's Drink|Cola Two|Doc's Soda|Pep Cola
Which book does the name Starbucks come from?|Moby-Dick|Treasure Island|Dracula|Robinson Crusoe
What did the first text message, sent in 1992, say?|Merry Christmas|Hello world|Can you hear me?|Happy New Year
Which star cluster is on the Subaru badge?|The Pleiades|The Big Dipper|Orion's Belt|The Hyades
What is the figure on a Rolls-Royce bonnet called?|Spirit of Ecstasy|Silver Lady of Speed|Flying Lady Grace|Winged Victory
What did Samsung first trade in when it began in 1938?|Groceries|Radios|Cars|Furniture
Which city is Hello Kitty from, in her official story?|London|Tokyo|Paris|New York
# Science and nature, easy
Which planet is closest to the Sun?|Mercury|Venus|Mars|Earth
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
Which part of the eye controls how much light gets in?|Iris|Cornea|Retina|Lens
What is the smallest prime number?|2|1|3|0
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
What is a female fox called?|Vixen|Doe|Sow|Mare
What is the nearest star to the Sun?|Proxima Centauri|Sirius|Barnard's Star|Betelgeuse
What is the smallest bone in the human body?|Stapes|Anvil|Coccyx|Kneecap
Which animal has cube-shaped poo?|Wombat|Koala|Sloth|Armadillo
Which shark is the largest fish alive?|Whale shark|Great white|Basking shark|Tiger shark
Which sea animal's male gives birth?|Seahorse|Octopus|Clownfish|Dolphin
What do bees collect to make honey?|Nectar|Pollen|Sap|Dew
In which period did T. rex live?|Cretaceous|Jurassic|Triassic|Permian
# Science and nature, medium
Which planet has the shortest day?|Jupiter|Earth|Mars|Venus
Celsius and Fahrenheit read the same at what temperature?|Minus 40|Zero|Minus 100|32
How many sides does a dodecagon have?|12|10|20|15
Under the fur, what colour is a polar bear's skin?|Black|White|Pink|Brown
Which planet has the tallest volcano in the solar system?|Mars|Venus|Earth|Jupiter
What is the chemical symbol for potassium?|K|P|Po|Pt
What is absolute zero in Celsius?|-273.15|-300|-459.67|-173.15
What is the unit of electrical resistance?|Ohm|Volt|Watt|Ampere
What part of the cell makes most of its energy?|Mitochondria|Nucleus|Ribosome|Golgi body
Which blood type can be given to almost anyone?|O negative|AB positive|A negative|O positive
What colour is an octopus's blood?|Blue|Red|Green|Clear
What is a group of owls called?|A parliament|A flamboyance|A murder|A court
Which is the fastest bird in a dive?|Peregrine falcon|Golden eagle|Swift|Osprey
Which mammal was the first to be cloned from an adult cell?|A sheep|A mouse|A cow|A pig
What are the first three digits of pi after "3."?|141|142|159|314
What is the most common element in the universe?|Hydrogen|Helium|Oxygen|Carbon
What is the hardest substance in the human body?|Tooth enamel|The skull|Fingernails|The thigh bone
Which moon has a thick atmosphere?|Titan|Europa|Ganymede|Io
What are tardigrades also called?|Water bears|Moss mites|Sea monkeys|Dust pigs
Which country do wild axolotls come from?|Mexico|Brazil|Australia|Japan
What is the longest bone in the human body?|Femur|Tibia|Humerus|Spine
What is the study of fungi called?|Mycology|Phycology|Entomology|Ornithology
What is the largest organ inside the human body?|Liver|Lung|Brain|Stomach
What do you call an animal that eats only insects?|Insectivore|Herbivore|Omnivore|Frugivore
Which element has the atomic number 79?|Gold|Silver|Platinum|Mercury
# Science and nature, hard
On which planet is a day longer than its year?|Venus|Mercury|Mars|Uranus
What is the largest moon in the solar system?|Ganymede|Titan|Callisto|Europa
What is the chemical symbol for tungsten?|W|T|Tu|Tn
Besides mercury, which element is liquid at room temperature?|Bromine|Iodine|Sulphur|Chlorine
What is the lightest metal?|Lithium|Aluminium|Sodium|Magnesium
Which animal has fingerprints very like a human's?|Koala|Raccoon|Kangaroo|Otter
What is a group of flamingos called?|A flamboyance|A parliament|A murder|A gaggle
Which metal conducts electricity best?|Silver|Copper|Gold|Aluminium
Which planet is less dense than water?|Saturn|Neptune|Jupiter|Uranus
How many Earth years does Neptune take to orbit the Sun?|About 165|About 84|About 29|About 12
Which animal has the largest eyes ever recorded?|Colossal squid|Blue whale|Ostrich|Horse
# World and culture, easy
What is the capital of Australia?|Canberra|Sydney|Melbourne|Perth
What is the capital of Canada?|Ottawa|Toronto|Vancouver|Montreal
What is the capital of Brazil?|Brasilia|Rio de Janeiro|Sao Paulo|Salvador
What is the capital of Bulgaria?|Sofia|Bucharest|Belgrade|Varna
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
In chess, which piece can only move diagonally?|Bishop|Rook|Knight|King
How many squares are on a chessboard?|64|49|81|100
How many cards are in a standard deck without jokers?|52|48|54|50
How many dots are on a standard six-sided die in total?|21|18|24|36
In poker, which of these hands is best?|Full house|Flush|Straight|Three of a kind
Which number is at the top of a dartboard?|20|1|12|50
What is the main ingredient of guacamole?|Avocado|Peas|Cucumber|Lime
What is hummus mainly made from?|Chickpeas|Lentils|White beans|Aubergine
What is tofu made from?|Soybeans|Rice|Milk|Wheat
Which country does feta cheese come from?|Greece|Italy|France|Spain
Which country did pizza Margherita come from?|Italy|Greece|United States|Spain
Which spice comes from crocus flowers?|Saffron|Vanilla|Cinnamon|Paprika
What gives bread its rise?|Yeast|Salt|Butter|Flour
What fruit is dried to make raisins?|Grapes|Plums|Dates|Figs
What fruit is dried to make prunes?|Plums|Grapes|Figs|Cherries
Which vegetable makes people cry when it is cut?|Onion|Carrot|Leek|Radish
What is the main ingredient of an omelette?|Eggs|Cheese|Potato|Flour
What is a fear of spiders called?|Arachnophobia|Claustrophobia|Acrophobia|Ophidiophobia
What is a fear of small spaces called?|Claustrophobia|Agoraphobia|Arachnophobia|Nyctophobia
What do you mix with blue to make green?|Yellow|Red|White|Purple
How many weeks are in a year, roughly?|52|48|50|56
Which month has the fewest days?|February|April|June|November
What is the first letter of the Greek alphabet?|Alpha|Beta|Omega|Gamma
What does a sommelier know most about?|Wine|Cheese|Bread|Coffee
What does a cobbler repair?|Shoes|Roofs|Clocks|Barrels
What does an arsonist do?|Starts fires|Forges money|Picks locks|Steals art
What is the art of folding paper called?|Origami|Ikebana|Bonsai|Kabuki
Which Greek god ruled the underworld?|Hades|Zeus|Ares|Poseidon
Who had snakes for hair?|Medusa|Athena|Hera|Circe
What is the Norse god of thunder called?|Thor|Loki|Odin|Tyr
What creature is half man and half bull?|Minotaur|Centaur|Satyr|Griffin
What traditionally kills a werewolf?|A silver bullet|Garlic|Salt|Holy water
What does a vampire not have in a mirror?|A reflection|A cape|Fangs|A shadow puppet
What is the deepest lake in the world?|Lake Baikal|Lake Superior|Lake Tanganyika|Caspian Sea
What is the highest mountain in Africa?|Kilimanjaro|Mount Kenya|Atlas|Table Mountain
Which war was fought between 1950 and 1953?|Korean War|Vietnam War|Gulf War|Crimean War
Who was the last pharaoh of ancient Egypt?|Cleopatra|Nefertiti|Tutankhamun|Hatshepsut
Which city was destroyed by the first atomic bomb used in war?|Hiroshima|Nagasaki|Tokyo|Kyoto
What is the largest city in South America by population?|Sao Paulo|Buenos Aires|Rio de Janeiro|Lima
What is the main ingredient of falafel?|Chickpeas|Lentils|Potatoes|Aubergine
Who is the Greek god of war?|Ares|Apollo|Hermes|Hephaestus
What is the Norse end of the world called?|Ragnarok|Valhalla|Bifrost|Yggdrasil
# World and culture, medium
What is the capital of Turkey?|Ankara|Istanbul|Izmir|Antalya
What is the capital of New Zealand?|Wellington|Auckland|Christchurch|Queenstown
What is the capital of Morocco?|Rabat|Casablanca|Marrakesh|Fez
In which country would you find Angkor Wat?|Cambodia|Thailand|Vietnam|Laos
Which nut is used to make marzipan?|Almond|Cashew|Walnut|Hazelnut
What is sushi rice usually seasoned with?|Vinegar|Soy sauce|Fish sauce|Lemon
What are people with triskaidekaphobia afraid of?|The number 13|Clowns|The dark|Ghosts
What is the birthstone for April?|Diamond|Ruby|Emerald|Opal
How many minutes are in a full day?|1,440|1,240|1,600|2,400
What does a cartographer make?|Maps|Barrels|Shoes|Clocks
What is the capital of Switzerland?|Bern|Zurich|Geneva|Basel
What is the capital of Nigeria?|Abuja|Lagos|Accra|Kano
What is the capital of Iceland?|Reykjavik|Oslo|Nuuk|Helsinki
What is the capital of Pakistan?|Islamabad|Karachi|Lahore|Delhi
What is the longest river in Europe?|Volga|Danube|Rhine|Dnieper
What is the largest desert in the world, counting cold ones?|Antarctica|Sahara|Gobi|Arabian
Which country has a dragon on its flag?|Bhutan|China|Vietnam|Mongolia
What was Istanbul called before it was Constantinople?|Byzantium|Troy|Ephesus|Smyrna
Who was US president during most of World War II?|Franklin D. Roosevelt|Harry Truman|Dwight Eisenhower|Herbert Hoover
On which island did Napoleon die?|Saint Helena|Elba|Corsica|Malta
Which empire did Suleiman the Magnificent rule?|Ottoman|Persian|Mughal|Byzantine
Which empire had its capital at Cusco?|Inca|Maya|Aztec|Olmec
Which country eats kimchi as its national dish?|South Korea|Japan|China|Thailand
Which spice is the most expensive by weight?|Saffron|Vanilla|Cardamom|Cinnamon
Which pepper scale measures how hot a chilli is?|Scoville|Richter|Beaufort|Mohs
Which country lies completely inside South Africa?|Lesotho|Eswatini|Botswana|Namibia
Which country used to be called Ceylon?|Sri Lanka|Myanmar|Malaysia|Bangladesh
Which country used to be called Siam?|Thailand|Cambodia|Laos|Vietnam
Which country lost a "war" against emus in 1932?|Australia|New Zealand|South Africa|Argentina
Who was the first Roman emperor?|Augustus|Julius Caesar|Nero|Tiberius
In which country is Angel Falls, the tallest waterfall?|Venezuela|Brazil|Guyana|Colombia
How many official national languages does Switzerland have?|4|3|2|5
Which is the driest desert that is not near the poles?|Atacama|Gobi|Sahara|Mojave
# World and culture, hard
What is the capital of Kazakhstan?|Astana|Almaty|Tashkent|Bishkek
What is the capital of Myanmar?|Naypyidaw|Yangon|Mandalay|Vientiane
Which country has the most time zones, counting its territories?|France|Russia|United States|China
Which country has the most islands?|Sweden|Indonesia|Philippines|Greece
What is the smallest country in Africa by area?|Seychelles|Gambia|Mauritius|Rwanda
Which country has an AK-47 on its flag?|Mozambique|Angola|Zimbabwe|Cuba
Which is the only country whose flag has different sides?|Paraguay|Moldova|Peru|Nepal
Which Roman emperor is said to have wanted his horse as consul?|Caligula|Nero|Augustus|Hadrian
In which country was the Cyrillic alphabet first developed?|Bulgaria|Russia|Greece|Ukraine
Which sea has no coastline?|Sargasso Sea|Dead Sea|Coral Sea|Caspian Sea
Which country has three capital cities?|South Africa|Bolivia|Netherlands|Malaysia
How long did the Hundred Years' War last?|116 years|100 years|99 years|87 years
The shortest war in history was Britain against whom?|Zanzibar|Monaco|Iceland|Malta
Where was Hawaiian pizza invented?|Canada|Hawaii|Italy|Australia
`);
TRIVIA.sort = TRIVIA.sorts(`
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
`);
