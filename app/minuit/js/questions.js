// Contenu du jeu, prêt à jouer : personne n'a de question à écrire.
// Format : question | bonne réponse | trois mauvaises.
const parse = (t) => t.trim().split('\n').map((l) => { const [q, ...o] = l.split('|').map((x) => x.trim()); return { q, o }; });

export const QUIZ = parse(`
Quelle est la capitale de l'Australie ?|Canberra|Sydney|Melbourne|Perth
Quelle est la capitale du Canada ?|Ottawa|Toronto|Montréal|Vancouver
Quelle est la capitale de la Turquie ?|Ankara|Istanbul|Izmir|Antalya
Quelle est la capitale du Maroc ?|Rabat|Casablanca|Marrakech|Fès
Quelle est la capitale de la Suisse, de fait ?|Berne|Zurich|Genève|Lausanne
Quel est le plus petit État du monde ?|Le Vatican|Monaco|Saint-Marin|Malte
Quel est le plus grand océan ?|Pacifique|Atlantique|Indien|Arctique
Quel est le plus grand pays du monde par la superficie ?|La Russie|Le Canada|La Chine|Les États-Unis
Quel fleuve traverse Lyon avec la Saône ?|Le Rhône|La Loire|La Garonne|La Seine
Quel fleuve traverse Londres ?|La Tamise|Le Danube|Le Rhin|Le Tibre
Dans quel pays se trouve le Machu Picchu ?|Le Pérou|Le Chili|La Bolivie|Le Mexique
Dans quel pays se trouve la ville de Petra ?|La Jordanie|L'Égypte|Le Liban|La Syrie
Quel pays a la forme d'une botte ?|L'Italie|La Grèce|Le Portugal|La Croatie
Combien d'étoiles compte le drapeau européen ?|12|15|27|10
Combien de rayures compte le drapeau américain ?|13|50|11|15
Quel pays a un drapeau avec une feuille d'érable ?|Le Canada|La Suède|Le Liban|La Finlande
Quel est le plus haut sommet des Alpes ?|Le mont Blanc|Le Cervin|Le mont Rose|L'Aiguille du Midi
Dans quelle ville se trouve la Sagrada Família ?|Barcelone|Madrid|Séville|Valence
Quelle mer borde la Croatie ?|L'Adriatique|La mer Noire|La mer Égée|La mer du Nord
Quel désert couvre une grande partie du nord de l'Afrique ?|Le Sahara|Le Gobi|Le Kalahari|L'Atacama
En quelle année a eu lieu la prise de la Bastille ?|1789|1792|1799|1815
En quelle année est tombé le mur de Berlin ?|1989|1991|1985|1979
En quelle année l'homme a-t-il marché sur la Lune ?|1969|1959|1972|1965
Qui était surnommé le Roi-Soleil ?|Louis XIV|Louis XVI|François Ier|Henri IV
Quelle bataille Napoléon a-t-il perdue en 1815 ?|Waterloo|Austerlitz|Iéna|Marengo
En quelle année les Françaises ont-elles obtenu le droit de vote ?|1944|1918|1936|1958
Quel paquebot a coulé en 1912 ?|Le Titanic|Le Normandie|Le Lusitania|Le France
Qui a peint la Joconde ?|Léonard de Vinci|Michel-Ange|Raphaël|Botticelli
Qui a peint La Nuit étoilée ?|Vincent van Gogh|Claude Monet|Paul Cézanne|Paul Gauguin
Qui a peint Guernica ?|Pablo Picasso|Salvador Dalí|Joan Miró|Henri Matisse
Qui a écrit Les Misérables ?|Victor Hugo|Émile Zola|Honoré de Balzac|Gustave Flaubert
Qui a écrit Le Petit Prince ?|Antoine de Saint-Exupéry|Marcel Pagnol|Jules Verne|Jacques Prévert
Qui a écrit Vingt Mille Lieues sous les mers ?|Jules Verne|Alexandre Dumas|Victor Hugo|Guy de Maupassant
Qui a écrit Roméo et Juliette ?|William Shakespeare|Molière|Charles Dickens|Oscar Wilde
Qui a écrit L'Avare ?|Molière|Racine|Corneille|Marivaux
Comment s'appelle le chien d'Obélix ?|Idéfix|Milou|Rantanplan|Bill
Quel est le métier de Tintin ?|Reporter|Détective|Policier|Marin
Comment s'appelle la chouette de Harry Potter ?|Hedwige|Errol|Coquecigrue|Buck
Dans Le Roi lion, comment s'appelle le père de Simba ?|Mufasa|Scar|Rafiki|Zazu
Dans quel film entend-on « Je suis ton père » ?|L'Empire contre-attaque|Le Retour du Jedi|Un nouvel espoir|La Menace fantôme
Qui a réalisé Titanic et Avatar ?|James Cameron|Steven Spielberg|Ridley Scott|Christopher Nolan
Quel acteur joue Omar Sy dans la série Lupin : quel est son personnage ?|Assane Diop|Arsène Raoul|Driss Bassari|Karim Diallo
Dans quelle série trouve-t-on les maisons Stark et Lannister ?|Game of Thrones|Vikings|The Crown|The Witcher
Quel groupe a chanté Bohemian Rhapsody ?|Queen|The Beatles|Les Rolling Stones|Pink Floyd
Quel groupe suédois a chanté Dancing Queen ?|ABBA|Roxette|Ace of Base|Europe
Qui chante La Vie en rose à l'origine ?|Édith Piaf|Dalida|Barbara|Juliette Gréco
Qui a chanté Alors on danse ?|Stromae|Soprano|Gims|Orelsan
De quelle ville viennent les Beatles ?|Liverpool|Londres|Manchester|Birmingham
Combien de cordes a un violon ?|4|5|6|8
Combien de touches a un piano classique ?|88|76|92|100
Combien de joueurs une équipe de foot aligne-t-elle ?|11|10|12|9
Combien de joueurs une équipe de rugby à XV aligne-t-elle ?|15|13|11|7
En quelle année la France a-t-elle gagné sa première Coupe du monde de foot ?|1998|2000|1984|2018
Qui a marqué deux buts en finale de la Coupe du monde 1998 ?|Zinédine Zidane|Thierry Henry|Didier Deschamps|Lilian Thuram
Quelle ville a accueilli les Jeux olympiques d'été 2024 ?|Paris|Los Angeles|Tokyo|Londres
Quels pays ont organisé la Coupe du monde de foot 2026 ?|États-Unis, Canada, Mexique|Espagne, Portugal, Maroc|Brésil, Argentine, Chili|Japon, Corée du Sud
Dans quel pays ont eu lieu les Jeux d'hiver 2026 ?|L'Italie|La France|La Suisse|L'Autriche
Quelle est la distance d'un marathon ?|42,195 km|40 km|45,2 km|38,5 km
Quelle couleur de maillot porte le leader du Tour de France ?|Jaune|Vert|Blanc|Rose
Sur quelle surface se joue Roland-Garros ?|Terre battue|Gazon|Dur|Moquette
Quel est le plus grand mammifère du monde ?|La baleine bleue|L'éléphant d'Afrique|Le cachalot|L'orque
Quel est l'animal terrestre le plus rapide ?|Le guépard|Le lion|L'antilope|Le lévrier
Combien de cœurs a une pieuvre ?|3|1|2|8
Combien de pattes a une araignée ?|8|6|10|12
Comment s'appelle le petit du sanglier ?|Le marcassin|Le faon|Le lionceau|Le levraut
Comment s'appelle la femelle du cerf ?|La biche|La chevrette|La hase|La laie
Quel oiseau est le plus grand du monde ?|L'autruche|L'émeu|Le condor|Le pélican
Quel animal est un cachalot ?|Un mammifère|Un poisson|Un reptile|Un mollusque
Combien de dents a un adulte, sagesse comprise ?|32|28|30|36
Quel est le plus grand organe du corps humain ?|La peau|Le foie|Le cerveau|Les poumons
Où se trouve le plus petit os du corps humain ?|Dans l'oreille|Dans le nez|Dans le pied|Dans la main
Quel gaz les plantes absorbent-elles pour la photosynthèse ?|Le dioxyde de carbone|L'oxygène|L'azote|L'hélium
Quel est le symbole chimique de l'or ?|Au|Or|Ag|Go
Quel est le symbole chimique du fer ?|Fe|Fr|F|Ir
Quelle planète est la plus proche du Soleil ?|Mercure|Vénus|Mars|La Terre
Quelle planète est surnommée la planète rouge ?|Mars|Jupiter|Vénus|Saturne
Quelle est la plus grande planète du système solaire ?|Jupiter|Saturne|Neptune|Uranus
À quelle température l'eau bout-elle au niveau de la mer ?|100 °C|90 °C|110 °C|120 °C
Qui a formulé la théorie de la relativité ?|Albert Einstein|Isaac Newton|Galilée|Niels Bohr
Quelle scientifique a reçu deux prix Nobel ?|Marie Curie|Ada Lovelace|Rosalind Franklin|Simone Veil
Combien y a-t-il de minutes dans une journée ?|1 440|1 240|1 640|2 400
Combien font 7 × 8 ?|56|54|48|63
Combien font 15 % de 200 ?|30|15|25|35
Combien de côtés a un hexagone ?|6|5|7|8
Combien y a-t-il de zéros dans un milliard ?|9|6|12|10
Quel est le nombre romain L ?|50|100|500|10
Quel fromage met-on dans une vraie tartiflette ?|Le reblochon|Le comté|Le beaufort|La raclette
De quel pays vient le fromage feta ?|La Grèce|L'Italie|La Turquie|La Bulgarie
Quel est l'ingrédient principal du houmous ?|Le pois chiche|La lentille|La fève|L'aubergine
Quel est l'ingrédient principal du guacamole ?|L'avocat|Le concombre|Le petit pois|Le poivron vert
Avec quoi fait-on le tofu ?|Du soja|Du riz|Du lait|Du blé
Quelle épice colore la paella en jaune ?|Le safran|Le cumin|Le paprika|La cannelle
De quelle région vient le kouign-amann ?|La Bretagne|L'Alsace|La Normandie|Le Pays basque
De quelle ville la bouillabaisse est-elle la spécialité ?|Marseille|Nice|Bordeaux|La Rochelle
Quel fruit devient un pruneau une fois séché ?|La prune|Le raisin|La figue|L'abricot
Combien de bouteilles standard contient un magnum ?|2|3|4|1,5
Quel moine est associé à l'histoire du champagne ?|Dom Pérignon|Frère Jacques|Dom Juan|L'abbé Pierre
Que mange-t-on aux douze coups de minuit en Espagne ?|12 grains de raisin|12 olives|12 amandes|12 churros
Quel mot chante-t-on souvent à minuit avec « Auld Lang Syne » ? Cette chanson vient…|D'Écosse|De Norvège|D'Allemagne|Du Québec
Comment s'appelle la nuit du 31 décembre ?|La Saint-Sylvestre|La Saint-Jean|La Saint-Martin|La Chandeleur
Quelle fête chinoise ne tombe jamais le 1er janvier ?|Le Nouvel An lunaire|La fête de la Lune|Qixi|Le Double Neuf
Dans quel jeu achète-t-on la rue de la Paix ?|Le Monopoly|Le Cluedo|Le Risk|La Bonne Paye
Dans quel jeu accuse-t-on le colonel Moutarde ?|Le Cluedo|Le Monopoly|Les Loups-garous|Le Uno
Combien de cases a un échiquier ?|64|81|100|49
Combien vaut un K au Scrabble français ?|10 points|8 points|5 points|3 points
Quelle pièce d'échecs se déplace en L ?|Le cavalier|Le fou|La tour|La dame
Comment s'appelle le frère de Mario ?|Luigi|Wario|Toad|Yoshi
Quelle entreprise fabrique l'iPhone ?|Apple|Samsung|Google|Sony
Que signifie le W de WWW ?|World|Web|Wide-area|Wire
Quel mot est bien orthographié ?|Dilemme|Dilemne|Dylemme|Dilème
Quel est le pluriel de « cheval » ?|Chevaux|Chevals|Chevaus|Chevales
Quel mot est le contraire d'« éphémère » ?|Durable|Fragile|Rapide|Rare
Quel est le numéro d'urgence européen ?|112|18|911|115
Quelle année est bissextile ?|2028|2026|2027|2030
Quelle est la capitale du Portugal ?|Lisbonne|Porto|Madrid|Faro
Quelle est la capitale du Japon ?|Tokyo|Kyoto|Osaka|Séoul
Quelle est la capitale de l'Écosse ?|Édimbourg|Glasgow|Dublin|Cardiff
Quelle est la capitale du Brésil ?|Brasilia|Rio de Janeiro|São Paulo|Salvador
Dans quel pays se trouve le Kilimandjaro ?|La Tanzanie|Le Kenya|L'Éthiopie|L'Afrique du Sud
Quelle île française est surnommée l'île de Beauté ?|La Corse|La Réunion|L'île de Ré|La Martinique
Dans quelle ville se trouve le Colisée ?|Rome|Athènes|Naples|Florence
Dans quelle ville peut-on voir la Petite Sirène au bord de l'eau ?|Copenhague|Stockholm|Oslo|Amsterdam
Dans quel pays se trouve le Taj Mahal ?|L'Inde|Le Pakistan|L'Iran|Le Népal
Quelle ville est surnommée la Ville rose ?|Toulouse|Montpellier|Bordeaux|Albi
Quel pays a offert la statue de la Liberté aux États-Unis ?|La France|Le Royaume-Uni|L'Italie|L'Espagne
Quel pays n'a pas de frontière avec la France métropolitaine ?|Le Portugal|La Belgique|Monaco|Le Luxembourg
À quel Romain prête-t-on les mots « Toi aussi, mon fils » ?|Jules César|Néron|Auguste|Caligula
Qui était la femme de Louis XVI ?|Marie-Antoinette|Joséphine|Catherine de Médicis|Anne d'Autriche
Quel général a lancé l'appel du 18 juin ?|Charles de Gaulle|Leclerc|Foch|Joffre
Quel explorateur a atteint l'Amérique en 1492 ?|Christophe Colomb|Vasco de Gama|Magellan|Jacques Cartier
Quelle reine d'Égypte a séduit Jules César ?|Cléopâtre|Néfertiti|Hatchepsout|Isis
Quelle monnaie utilisait-on en France avant l'euro ?|Le franc|La livre|La lire|Le mark
Dans quel conte trouve-t-on une pantoufle de verre ?|Cendrillon|La Belle au bois dormant|Peau d'âne|Blanche-Neige
Combien de nains entourent Blanche-Neige ?|7|6|8|5
Quel animal est Bambi ?|Un faon|Un lapin|Un poulain|Un renard
De quelle couleur sont les Schtroumpfs ?|Bleus|Verts|Jaunes|Rouges
Comment s'appelle la femme de Shrek ?|Fiona|Aurore|Ariel|Raiponce
Comment s'appelle le père de Nemo ?|Marin|Crush|Gill|Hank
Dans quelle ville vivent les Simpson ?|Springfield|Riverdale|Hill Valley|Quahog
Quel détective habite au 221B Baker Street ?|Sherlock Holmes|Hercule Poirot|Columbo|Arsène Lupin
Quel chanteur a créé Thriller ?|Michael Jackson|Prince|Stevie Wonder|Elton John
Qui chante « Allumer le feu » ?|Johnny Hallyday|Florent Pagny|Eddy Mitchell|Patrick Bruel
Qui a chanté « Comme d'habitude » ?|Claude François|Joe Dassin|Michel Sardou|Charles Aznavour
Qui a chanté « Les Champs-Élysées » ?|Joe Dassin|Yves Montand|Gilbert Bécaud|Serge Lama
De quel instrument joue un batteur ?|La batterie|La basse|Le clavier|La trompette
Combien de temps dure un match de foot, hors arrêts de jeu ?|90 minutes|80 minutes|100 minutes|60 minutes
Combien d'anneaux compte le drapeau olympique ?|5|4|6|7
Dans quel sport utilise-t-on un volant ?|Le badminton|Le squash|Le tennis de table|Le padel
Dans quel sport Teddy Riner est-il champion ?|Le judo|La boxe|La lutte|L'escrime
Tous les combien d'années ont lieu les Jeux olympiques d'été ?|4 ans|2 ans|3 ans|5 ans
Quel animal est le plus haut du monde ?|La girafe|L'éléphant|Le dromadaire|L'élan
Combien de bosses a un dromadaire ?|1|2|3|0
Que mange principalement le panda géant ?|Du bambou|Du poisson|Des baies|Du miel
Quel insecte fabrique le miel ?|L'abeille|La guêpe|La coccinelle|La fourmi
Comment s'appelle le cri du cheval ?|Le hennissement|Le braiment|Le bêlement|Le barrissement
Quel oiseau est incapable de voler ?|Le manchot|Le cygne|Le pélican|Le corbeau
En quoi se transforme une chenille ?|En papillon|En libellule|En scarabée|En abeille
De quoi est composée l'eau ?|Hydrogène et oxygène|Hydrogène et azote|Oxygène et carbone|Azote et oxygène
Combien de planètes compte le système solaire ?|8|9|7|10
Quel astre provoque surtout les marées ?|La Lune|Mars|Vénus|L'étoile Polaire
Combien de jours compte une année bissextile ?|366|365|364|367
Combien font 9 × 6 ?|54|56|45|63
Combien font 12 × 12 ?|144|124|132|148
Combien y a-t-il de secondes dans une heure ?|3 600|6 000|1 800|2 400
Combien d'œufs y a-t-il dans deux douzaines ?|24|12|20|36
Quelle est la moitié de la moitié de 100 ?|25|50|20|10
Quel légume fait pleurer quand on le coupe ?|L'oignon|Le poireau|Le céleri|Le navet
Quel alcool met-on dans un mojito ?|Du rhum|De la vodka|Du gin|De la tequila
Avec quel fruit fait-on le cidre ?|La pomme|La poire|Le raisin|La cerise
De quel pays viennent les sushis tels qu'on les connaît ?|Le Japon|La Chine|La Thaïlande|La Corée du Sud
Quel fromage italien met-on sur une pizza Margherita ?|La mozzarella|Le gorgonzola|La ricotta|Le mascarpone
Quelle sauce accompagne les œufs Bénédicte ?|La sauce hollandaise|La sauce béchamel|La sauce tartare|La sauce gribiche
Avec quoi fait-on traditionnellement les blinis ?|De la farine de sarrasin|De la farine de maïs|De la semoule|De la fécule de riz
De quel oiseau vient la plupart du foie gras français ?|Le canard|L'oie|La dinde|Le chapon
Quel dessert de fêtes imite un morceau de bois ?|La bûche|Le pandoro|Le panettone|Le stollen
Dans quel jeu dit-on « échec et mat » ?|Les échecs|Les dames|Le backgammon|Le go
Combien de cartes compte un jeu classique, sans les jokers ?|52|54|32|48
Quel plombier saute sur des champignons ?|Mario|Sonic|Link|Rayman
Quelle entreprise a créé PlayStation ?|Sony|Nintendo|Microsoft|Sega
Comment dit-on « bonne année » en anglais ?|Happy New Year|Good New Day|Merry Year|Best New Time
Comment dit-on « merci » en espagnol ?|Gracias|Grazie|Obrigado|Danke
Comment dit-on « santé ! » en italien, verre à la main ?|Salute|Prost|Cheers|Skål
Quel jour fête-t-on les Rois mages ?|Le 6 janvier|Le 2 février|Le 25 décembre|Le 15 janvier
Que cache-t-on dans la galette des rois ?|Une fève|Une pièce|Une amande|Un grain de maïs
Quelle est la capitale de la Grèce ?|Athènes|Sparte|Thessalonique|Rome
Quelle est la capitale de l'Irlande ?|Dublin|Belfast|Cork|Londres
Quelle est la capitale de l'Égypte ?|Le Caire|Alexandrie|Louxor|Tunis
Quelle est la capitale de la Norvège ?|Oslo|Bergen|Stockholm|Helsinki
Quelle ville est surnommée Big Apple ?|New York|Los Angeles|Chicago|Boston
Dans quelle ville se trouve le pont du Golden Gate ?|San Francisco|New York|Miami|Seattle
Dans quelle ville se trouve l'opéra en forme de voiles ?|Sydney|Singapour|Dubaï|Auckland
Quel est le plus long fleuve de France ?|La Loire|La Seine|Le Rhône|La Garonne
Quelle montagne est la plus haute du monde ?|L'Everest|Le K2|Le mont Blanc|Le Kilimandjaro
Dans quelle ville italienne circule-t-on en gondole ?|Venise|Milan|Turin|Pise
Quel pays est célèbre pour ses tulipes et ses moulins ?|Les Pays-Bas|Le Danemark|La Suède|La Pologne
Quel célèbre mur antique court dans le nord de la Chine ?|La Grande Muraille|Le mur d'Hadrien|Les Longs Murs|Le mur d'Antonin
Qui fut le premier président des États-Unis ?|George Washington|Abraham Lincoln|Thomas Jefferson|Benjamin Franklin
Qui fut le premier homme à marcher sur la Lune ?|Neil Armstrong|Youri Gagarine|Buzz Aldrin|Thomas Pesquet
Quel empereur est né à Ajaccio ?|Napoléon Ier|Charlemagne|Jules César|Napoléon III
Quelle héroïne a été brûlée vive à Rouen ?|Jeanne d'Arc|Sainte Geneviève|Aliénor d'Aquitaine|Charlotte Corday
Qui a peint le plafond de la chapelle Sixtine ?|Michel-Ange|Raphaël|Léonard de Vinci|Le Caravage
Qui a peint Les Nymphéas ?|Claude Monet|Edgar Degas|Auguste Renoir|Édouard Manet
Qui a sculpté Le Penseur ?|Auguste Rodin|Camille Claudel|Bartholdi|Donatello
Qui a écrit Harry Potter ?|J. K. Rowling|J. R. R. Tolkien|Stephen King|Roald Dahl
Dans Les Trois Mousquetaires, quel héros rejoint le trio ?|D'Artagnan|Cyrano|Zorro|Lagardère
Quel animal est Garfield ?|Un chat|Un chien|Un hamster|Un tigre
Quel fruit la sorcière donne-t-elle à Blanche-Neige ?|Une pomme|Une poire|Une prune|Une cerise
Comment s'appelle la souris amie de Mickey ?|Minnie|Daisy|Clarabelle|Jerry
Quel super-héros vit à Gotham City ?|Batman|Superman|Spider-Man|Iron Man
Quel film raconte l'histoire d'un parc de dinosaures ?|Jurassic Park|King Kong|Godzilla|Avatar
Quel chanteur était surnommé le King ?|Elvis Presley|Frank Sinatra|Ray Charles|Johnny Cash
Quel groupe a chanté « Yesterday » ?|Les Beatles|Queen|ABBA|Genesis
Combien de cordes a une guitare classique ?|6|4|5|8
Combien y a-t-il de notes de do à si ?|7|8|6|12
Combien de joueurs une équipe de basket a-t-elle sur le terrain ?|5|6|7|4
Quel nageur français a gagné quatre médailles d'or à Paris en 2024 ?|Léon Marchand|Florent Manaudou|Camille Lacourt|Alain Bernard
Dans quel pays est né le judo ?|Le Japon|La Chine|La Corée du Sud|La Thaïlande
Quel animal dort la tête en bas ?|La chauve-souris|Le paresseux|Le hibou|Le koala
Quel animal change de couleur sur les branches ?|Le caméléon|L'iguane|Le gecko|La salamandre
Comment s'appelle le petit de la vache ?|Le veau|L'agneau|Le poulain|Le chevreau
Quel est le plus gros animal terrestre ?|L'éléphant d'Afrique|Le rhinocéros|L'hippopotame|La girafe
Quel organe pompe le sang ?|Le cœur|Le foie|Le rein|Le poumon
Quelle planète est célèbre pour ses anneaux ?|Saturne|Mars|Vénus|Mercure
Combien de degrés compte un angle droit ?|90|45|180|100
Combien font 25 % de 80 ?|20|25|40|16
Quel métal est liquide à température ambiante ?|Le mercure|Le plomb|L'étain|L'aluminium
Avec quoi fait-on le chocolat ?|Des fèves de cacao|Des grains de café|Des noix de coco|Des châtaignes
Quel pays a inventé la pizza ?|L'Italie|La Grèce|Les États-Unis|L'Espagne
Quelle pâtisserie porte le nom d'un phénomène d'orage ?|L'éclair|Le mille-feuille|Le macaron|Le financier
Quelle est la capitale de l'Allemagne ?|Berlin|Munich|Francfort|Hambourg
Quelle est la capitale de l'Autriche ?|Vienne|Salzbourg|Innsbruck|Graz
Quelle est la capitale de la Pologne ?|Varsovie|Cracovie|Gdansk|Prague
Quelle est la capitale de la Hongrie ?|Budapest|Bucarest|Belgrade|Bratislava
Quelle est la capitale de la Roumanie ?|Bucarest|Budapest|Sofia|Belgrade
Quelle est la capitale de la Suède ?|Stockholm|Göteborg|Malmö|Oslo
Quelle est la capitale de la Finlande ?|Helsinki|Tallinn|Riga|Turku
Quelle est la capitale de l'Islande ?|Reykjavik|Nuuk|Oslo|Akureyri
Quelle est la capitale de la Tunisie ?|Tunis|Sousse|Sfax|Tripoli
Quelle est la capitale du Sénégal ?|Dakar|Bamako|Saint-Louis|Abidjan
Quelle est la capitale du Kenya ?|Nairobi|Mombasa|Kampala|Addis-Abeba
Quelle est la capitale de Cuba ?|La Havane|Santiago|Kingston|Varadero
Quelle est la capitale de l'Argentine ?|Buenos Aires|Montevideo|Rosario|Santiago
Quelle est la capitale du Pérou ?|Lima|Cuzco|Quito|La Paz
Quelle est la capitale de la Thaïlande ?|Bangkok|Phuket|Hanoï|Chiang Mai
Quelle est la capitale de la Corée du Sud ?|Séoul|Busan|Pyongyang|Tokyo
Quelle est la capitale de l'Inde ?|New Delhi|Bombay|Calcutta|Bangalore
Quelle est la capitale des États-Unis ?|Washington|New York|Philadelphie|Boston
Sur quel continent se trouve l'Égypte, pour l'essentiel ?|L'Afrique|L'Asie|L'Europe|L'Océanie
Dans quel océan se trouve l'île de La Réunion ?|L'océan Indien|L'océan Pacifique|L'océan Atlantique|L'océan Arctique
Quelle mer borde la Martinique ?|La mer des Caraïbes|La Méditerranée|La mer Rouge|La mer Baltique
Quel détroit sépare l'Espagne du Maroc ?|Gibraltar|Le Bosphore|Béring|Messine
Quelle mer sépare la France de l'Angleterre ?|La Manche|La Baltique|L'Adriatique|La mer Noire
Quel canal relie la Méditerranée à la mer Rouge ?|Suez|Panama|Corinthe|Kiel
Quelle chaîne de montagnes sépare la France de l'Espagne ?|Les Pyrénées|Les Alpes|Le Jura|Les Vosges
Dans quelle région se trouve Strasbourg ?|Le Grand Est|La Normandie|Les Hauts-de-France|La Bretagne
Dans quelle ville française se trouve la place Stanislas ?|Nancy|Metz|Reims|Dijon
Dans quelle ville se trouve le Vieux-Port le plus célèbre de France ?|Marseille|Le Havre|Brest|Calais
Dans quelle ville voit-on la tour penchée ?|Pise|Bologne|Venise|Gênes
Dans quelle ville se trouve Big Ben ?|Londres|Édimbourg|Dublin|New York
Dans quelle ville se trouve le Christ rédempteur ?|Rio de Janeiro|Buenos Aires|Lima|Lisbonne
Dans quelle ville se trouve l'Acropole ?|Athènes|Rome|Istanbul|Le Caire
Dans quel pays se trouve la ville de Marrakech ?|Le Maroc|L'Algérie|La Tunisie|L'Égypte
Dans quel pays se trouve Prague ?|La République tchèque|La Slovaquie|La Hongrie|L'Autriche
Dans quel pays se trouve la ville de Cracovie ?|La Pologne|La Russie|L'Ukraine|La Lituanie
Dans quel pays se trouve le mont Fuji ?|Le Japon|La Chine|Le Népal|L'Indonésie
Quelles chutes d'eau sont à la frontière du Canada et des États-Unis ?|Niagara|Iguazú|Victoria|Salto Ángel
Dans quel État américain se trouve Las Vegas ?|Le Nevada|La Californie|Le Texas|La Floride
Dans quel État américain se trouve Miami ?|La Floride|Le Texas|La Géorgie|La Louisiane
Quel archipel est un État américain dans le Pacifique ?|Hawaï|Les Bahamas|Les Canaries|Les Maldives
À quel pays appartiennent les îles Canaries ?|L'Espagne|Le Portugal|Le Maroc|La France
À quel pays appartient la Sicile ?|L'Italie|La Grèce|Malte|L'Espagne
Quel pays a un drapeau rouge avec une croix blanche au centre ?|La Suisse|La Norvège|L'Autriche|La Pologne
De quelles couleurs est le drapeau italien ?|Vert, blanc, rouge|Bleu, blanc, rouge|Vert, blanc, orange|Noir, jaune, rouge
Que voit-on au centre du drapeau japonais ?|Un cercle rouge|Une étoile jaune|Un croissant blanc|Une fleur rose
Quelle langue parle-t-on au Brésil ?|Le portugais|L'espagnol|Le brésilien|L'italien
Quelle langue parle-t-on en Autriche ?|L'allemand|L'autrichien|Le hongrois|Le français
Quelle est la monnaie du Japon ?|Le yen|Le yuan|Le won|Le baht
Quelle est la monnaie du Royaume-Uni ?|La livre sterling|L'euro|Le dollar|La couronne
Quelle est la monnaie de la Suisse ?|Le franc suisse|L'euro|Le mark|La couronne
Quel siècle commence en 1801 ?|Le XIXe|Le XVIIIe|Le XXe|Le XVIIe
En quelle année commence la Première Guerre mondiale ?|1914|1912|1916|1918
En quelle année se termine la Seconde Guerre mondiale ?|1945|1944|1943|1947
En quelle année les billets en euros sont-ils arrivés dans nos poches ?|2002|1999|2000|2005
Quel jour célèbre-t-on l'armistice de 1918 ?|Le 11 novembre|Le 8 mai|Le 14 juillet|Le 6 juin
Quel jour a eu lieu le Débarquement de Normandie ?|Le 6 juin 1944|Le 8 mai 1945|Le 11 novembre 1942|Le 14 juillet 1943
Qui fut sacré empereur en l'an 800 ?|Charlemagne|Clovis|Hugues Capet|Pépin le Bref
Quel chef gaulois a affronté César à Alésia ?|Vercingétorix|Astérix|Ambiorix|Brennus
Quel roi a fait agrandir et briller Versailles ?|Louis XIV|Henri IV|François Ier|Louis-Philippe
Quel roi de France fut guillotiné en 1793 ?|Louis XVI|Louis XV|Charles X|Louis XVIII
Qui a fait voter la loi qui autorise l'avortement en France en 1975 ?|Simone Veil|Simone de Beauvoir|Gisèle Halimi|Édith Cresson
Quel président français a succédé à François Mitterrand ?|Jacques Chirac|Nicolas Sarkozy|François Hollande|Georges Pompidou
Quel leader a fait campagne avec « Yes we can » ?|Barack Obama|Bill Clinton|Joe Biden|John Kennedy
Quel homme a passé 27 ans en prison avant de présider l'Afrique du Sud ?|Nelson Mandela|Desmond Tutu|Thabo Mbeki|Steve Biko
Quel leader indien prônait la non-violence ?|Gandhi|Nehru|Tagore|Bouddha
Qui a prononcé « I have a dream » ?|Martin Luther King|Malcolm X|John Kennedy|Barack Obama
Quel peuple a construit le Machu Picchu ?|Les Incas|Les Mayas|Les Aztèques|Les Olmèques
Quel monument Gustave Eiffel a-t-il laissé à Paris ?|La tour Eiffel|L'Arc de triomphe|Le Sacré-Cœur|Le Grand Palais
Pour quel événement la tour Eiffel a-t-elle été construite ?|L'Exposition universelle|Les Jeux olympiques|Un couronnement|La fin d'une guerre
Dans quel musée se trouve la Joconde ?|Le Louvre|Le musée d'Orsay|Le Prado|Les Offices
Quel peintre s'est coupé un morceau d'oreille ?|Vincent van Gogh|Paul Gauguin|Edvard Munch|Salvador Dalí
Qui a peint Le Cri ?|Edvard Munch|Gustav Klimt|Egon Schiele|Francis Bacon
Qui a peint des montres molles ?|Salvador Dalí|René Magritte|Pablo Picasso|Joan Miró
Quel peintre a écrit « Ceci n'est pas une pipe » ?|René Magritte|Marcel Duchamp|Salvador Dalí|Georges Braque
Qui a peint La Jeune Fille à la perle ?|Johannes Vermeer|Rembrandt|Rubens|Frans Hals
Quel artiste a peint des boîtes de soupe Campbell ?|Andy Warhol|Roy Lichtenstein|Keith Haring|Banksy
Qui a écrit Germinal ?|Émile Zola|Victor Hugo|Stendhal|Honoré de Balzac
Qui a écrit Les Fables avec la cigale et la fourmi ?|Jean de La Fontaine|Charles Perrault|Molière|Voltaire
Qui a écrit Madame Bovary ?|Gustave Flaubert|Guy de Maupassant|George Sand|Émile Zola
Qui a écrit L'Étranger ?|Albert Camus|Jean-Paul Sartre|André Gide|Boris Vian
Qui a écrit Le Comte de Monte-Cristo ?|Alexandre Dumas|Jules Verne|Victor Hugo|Eugène Sue
Qui a écrit Le Seigneur des anneaux ?|J. R. R. Tolkien|C. S. Lewis|George R. R. Martin|J. K. Rowling
Qui a créé Hercule Poirot ?|Agatha Christie|Conan Doyle|Georges Simenon|Mary Shelley
Quel commissaire fume la pipe chez Simenon ?|Maigret|Moulin|Adamsberg|Navarro
Quel héros de Jules Verne fait le tour du monde en 80 jours ?|Phileas Fogg|Capitaine Nemo|Michel Strogoff|Robur
Quel capitaine commande le Nautilus ?|Nemo|Achab|Crochet|Haddock
Comment s'appelle le chien de Tintin ?|Milou|Idéfix|Rantanplan|Pif
Quel capitaine crie « Mille sabords ! » ?|Haddock|Crochet|Sparrow|Nemo
Quel cow-boy tire plus vite que son ombre ?|Lucky Luke|Blueberry|Billy the Kid|Jesse James
Comment s'appelle le cheval de Lucky Luke ?|Jolly Jumper|Petit Tonnerre|Silver|Tornado
Qui prépare la potion magique dans Astérix ?|Panoramix|Assurancetourix|Abraracourcix|Agecanonix
Dans Astérix, qui chante faux ?|Assurancetourix|Ordralfabétix|Cétautomatix|Panoramix
Quel gaffeur travaille chez Spirou ?|Gaston Lagaffe|Achille Talon|Cubitus|Boule
De quel conte vient la phrase « Tire la chevillette, la bobinette cherra » ?|Le Petit Chaperon rouge|Le Petit Poucet|Barbe-Bleue|Le Chat botté
Que sème le Petit Poucet pour retrouver son chemin ?|Des cailloux|Des graines|Des plumes|Des boutons
Quel pantin voit son nez s'allonger ?|Pinocchio|Guignol|Polichinelle|Casimir
Quel ours adore le miel ?|Winnie|Paddington|Baloo|Colargol
Quel ours apprend à Mowgli qu'il en faut peu pour être heureux ?|Baloo|Bagheera|Kaa|Akela
Comment s'appelle le lion ami de Timon et Pumbaa ?|Simba|Nala|Alex|Aslan
Quel petit bonhomme vert vit chez les Jedi ?|Yoda|Shrek|Hulk|Gizmo
Quelle reine des neiges chante « Libérée, délivrée » ?|Elsa|Anna|Raiponce|Vaiana
Comment s'appelle le bonhomme de neige de La Reine des neiges ?|Olaf|Sven|Kristoff|Hans
Dans quel film un rat cuisine-t-il à Paris ?|Ratatouille|Stuart Little|Fievel|Souris City
De quelle couleur sont les Minions ?|Jaunes|Verts|Bleus|Orange
Quel acteur joue Jack Sparrow ?|Johnny Depp|Orlando Bloom|Brad Pitt|Tom Cruise
Qui joue Jack dans Titanic ?|Leonardo DiCaprio|Brad Pitt|Matt Damon|Tom Hanks
Quel acteur joue Forrest Gump ?|Tom Hanks|Robin Williams|Kevin Costner|Tom Cruise
Quel acteur joue Terminator ?|Arnold Schwarzenegger|Sylvester Stallone|Bruce Willis|Dolph Lundgren
Quel boxeur Sylvester Stallone incarne-t-il ?|Rocky|Rambo|Creed|Ali
Quel acteur français joue Obélix dans plusieurs films ?|Gérard Depardieu|Christian Clavier|Jean Reno|Clovis Cornillac
Quel film réunit Omar Sy et François Cluzet ?|Intouchables|Samba|Le Dîner de cons|La Vie scolaire
Quel duo joue dans Les Visiteurs ?|Reno et Clavier|Bourvil et de Funès|Chevallier et Laspalès|Éric et Ramzy
Dans quel film Kad Merad est-il muté dans le Nord ?|Bienvenue chez les Ch'tis|Camping|Les Tuche|Brice de Nice
Dans La Grande Vadrouille, qui joue avec Louis de Funès ?|Bourvil|Fernandel|Jean Gabin|Lino Ventura
Comment s'appelle la station des Bronzés font du ski ?|Val d'Isère|Courchevel|Megève|Tignes
Quel agent a pour matricule 007 ?|James Bond|Jason Bourne|Ethan Hunt|OSS 117
Quel archéologue porte un fouet et un chapeau ?|Indiana Jones|Lara Croft|Allan Quatermain|Benjamin Gates
Dans Matrix, quelle pilule Neo choisit-il ?|La rouge|La bleue|La verte|La blanche
Dans Friends, comment s'appelle le café ?|Central Perk|Monk's|MacLaren's|Le Peach Pit
Dans quelle école étudie Harry Potter ?|Poudlard|Beauxbâtons|Durmstrang|Nevermore
Quel animal est Scooby-Doo ?|Un chien|Un ours|Un loup|Un chat
Quel aliment donne de la force à Popeye ?|Les épinards|Les brocolis|Les carottes|Les lentilles
Où vit Bob l'éponge ?|Dans un ananas|Dans un coquillage|Dans une bouteille|Dans un phare
Quelle chanteuse a sorti « Désenchantée » ?|Mylène Farmer|Patricia Kaas|Vanessa Paradis|Jeanne Mas
Qui a chanté « Je te promets » ?|Johnny Hallyday|Eddy Mitchell|Francis Cabrel|Alain Souchon
Qui a chanté « Je l'aime à mourir » ?|Francis Cabrel|Michel Berger|Daniel Balavoine|Renaud
Qui a chanté « Gigi l'amoroso » ?|Dalida|Sheila|Sylvie Vartan|Nana Mouskouri
Qui a chanté « La Bohème » ?|Charles Aznavour|Charles Trenet|Jacques Brel|Yves Montand
Qui a chanté « Ne me quitte pas » en 1959 ?|Jacques Brel|Georges Brassens|Léo Ferré|Serge Gainsbourg
Qui a chanté « La Mer » ?|Charles Trenet|Tino Rossi|Gilbert Bécaud|Henri Salvador
Qui a chanté « Mistral gagnant » ?|Renaud|Francis Cabrel|Maxime Le Forestier|Alain Bashung
Qui a chanté « Djadja » ?|Aya Nakamura|Wejdene|Angèle|Amel Bent
Quelle chanteuse belge a sorti « Balance ton quoi » ?|Angèle|Clara Luciani|Louane|Lous and the Yakuza
Qui chante « Shape of You » ?|Ed Sheeran|Justin Bieber|Sam Smith|Bruno Mars
Qui chante « Rolling in the Deep » ?|Adele|Amy Winehouse|Beyoncé|Rihanna
Qui chante « Umbrella » ?|Rihanna|Beyoncé|Shakira|Lady Gaga
Qui chante « Poker Face » ?|Lady Gaga|Madonna|Katy Perry|Britney Spears
Qui chante « Hips Don't Lie » ?|Shakira|Jennifer Lopez|Beyoncé|Rihanna
Quel groupe chante « Get Lucky » ?|Daft Punk|Justice|Air|Phoenix
Quel groupe chante « Highway to Hell » ?|AC/DC|Metallica|Iron Maiden|Kiss
Quel groupe chante « Satisfaction » en 1965 ?|Les Rolling Stones|Les Beatles|The Who|The Doors
Quel groupe chante « YMCA » ?|Village People|Bee Gees|Boney M.|Earth, Wind & Fire
Quel chanteur jamaïcain a popularisé le reggae ?|Bob Marley|Jimmy Cliff|Sean Paul|Shaggy
Quel compositeur a écrit Les Quatre Saisons ?|Vivaldi|Mozart|Bach|Verdi
Quel compositeur a écrit La Flûte enchantée ?|Mozart|Beethoven|Rossini|Haydn
Qui a composé l'opéra Carmen ?|Georges Bizet|Giuseppe Verdi|Claude Debussy|Jacques Offenbach
À quelle famille appartient la trompette ?|Les cuivres|Les bois|Les cordes|Les percussions
De quel pays vient le flamenco ?|L'Espagne|Le Portugal|L'Argentine|Le Mexique
De quel pays vient le tango ?|L'Argentine|L'Espagne|Cuba|Le Brésil
Dans quel sport marque-t-on un essai ?|Le rugby|Le handball|Le hockey|Le water-polo
Dans quel sport parle-t-on de « ace » ?|Le tennis|Le judo|Le cyclisme|L'aviron
Dans quel sport fait-on un « strike » avec des quilles ?|Le bowling|La pétanque|Le billard|Le curling
Dans quel sport balaie-t-on la glace ?|Le curling|Le hockey|Le bobsleigh|Le patinage
Combien de trous compte un parcours de golf classique ?|18|9|12|24
Combien de joueurs une équipe de handball a-t-elle sur le terrain ?|7|6|5|11
Combien de joueurs une équipe de volley a-t-elle sur le terrain ?|6|5|7|8
Quelle est la longueur d'un bassin olympique ?|50 mètres|25 mètres|100 mètres|75 mètres
Quel pays a gagné la Coupe du monde de foot 2018 ?|La France|La Croatie|L'Allemagne|Le Brésil
Quel pays a gagné la Coupe du monde de foot 2022 ?|L'Argentine|La France|Le Maroc|La Croatie
Quel joueur est surnommé « la Pulga » ?|Lionel Messi|Cristiano Ronaldo|Neymar|Diego Maradona
Dans quelle ville joue l'OM ?|Marseille|Monaco|Montpellier|Metz
Quel sprinteur détient le record du monde du 100 mètres ?|Usain Bolt|Carl Lewis|Christophe Lemaitre|Justin Gatlin
Quel joueur a gagné le plus souvent Roland-Garros ?|Rafael Nadal|Roger Federer|Novak Djokovic|Björn Borg
Sur quelle surface se joue Wimbledon ?|Le gazon|La terre battue|Le parquet|Le dur
Quelle couleur de maillot porte le meilleur grimpeur du Tour de France ?|Blanc à pois rouges|Vert|Jaune|Bleu
Au judo, laquelle de ces ceintures est la plus élevée ?|La noire|La marron|La bleue|La verte
Avec quoi joue-t-on à la pétanque, en plus des boules ?|Un cochonnet|Un palet|Un volant|Une quille
Combien de pattes a un insecte ?|6|8|4|10
Quel animal porte ses petits dans une poche ?|Le kangourou|Le castor|Le raton laveur|Le lémurien
Quel animal construit des barrages ?|Le castor|La loutre|Le ragondin|Le blaireau
Quel animal est le roi de la savane, dit-on ?|Le lion|L'éléphant|Le tigre|Le léopard
Quel animal a des rayures noires et blanches ?|Le zèbre|Le tapir|L'okapi|Le guépard
Comment s'appelle le mâle de la poule ?|Le coq|Le chapon|Le jars|Le dindon
Comment s'appelle la femelle du sanglier ?|La laie|La truie|La biche|La hase
Comment s'appelle la femelle du cheval ?|La jument|L'ânesse|La pouliche|La mule
Comment s'appelle le petit du cerf ?|Le faon|Le chevreau|Le marcassin|Le veau
Comment s'appelle le petit du canard ?|Le caneton|L'oisillon|Le poussin|Le canari
Quel est le cri de la grenouille ?|Le coassement|Le croassement|Le jappement|Le gloussement
Que fait l'éléphant quand il crie ?|Il barrit|Il brame|Il rugit|Il blatère
Quel animal à piquants se met en boule dans nos jardins ?|Le hérisson|La taupe|Le crapaud|Le mulot
Quel animal est célèbre pour sa lenteur et sa coquille ?|L'escargot|Le crabe|La limace|L'huître
Quel poisson remonte les rivières pour pondre ?|Le saumon|La sardine|Le thon|La sole
Combien de bras a, en général, une étoile de mer ?|5|4|6|10
Quel félin tacheté court le plus vite ?|Le guépard|Le jaguar|L'ocelot|La panthère
Quel oiseau est le symbole de la paix ?|La colombe|Le cygne|L'aigle|Le rossignol
Quel oiseau pond dans le nid des autres ?|Le coucou|Le pic-vert|La pie|Le merle
Quel animal est le symbole de la France au rugby ?|Le coq|L'aigle|Le lion|Le taureau
Quel arbre donne des glands ?|Le chêne|Le hêtre|Le châtaignier|Le noyer
Quelle fleur offre-t-on le 1er mai ?|Le muguet|La jonquille|Le mimosa|Le lilas
Quelle fleur se tourne vers le soleil ?|Le tournesol|La tulipe|La rose|L'iris
Quel est le gaz majoritaire dans l'air ?|L'azote|L'oxygène|Le gaz carbonique|L'argon
Quel gaz respirons-nous pour vivre ?|L'oxygène|L'hélium|Le méthane|Le néon
Quelle vitamine le soleil aide-t-il à fabriquer ?|La vitamine D|La vitamine C|La vitamine A|La vitamine B12
Combien de poumons a un être humain ?|2|1|3|4
Quel organe filtre le sang et fabrique l'urine ?|Les reins|Le foie|L'estomac|La rate
Où se trouve le tibia ?|Dans la jambe|Dans le bras|Dans le dos|Dans la main
Où se trouve l'humérus ?|Dans le bras|Dans la cuisse|Dans le pied|Dans le cou
Combien font les doigts de deux mains plus les orteils d'un pied ?|15|10|20|12
À quelle température l'eau gèle-t-elle ?|0 °C|4 °C|-10 °C|10 °C
Quel est le symbole chimique de l'argent ?|Ag|Ar|Au|At
Quelle est la formule de l'eau ?|H2O|CO2|O2|HO2
Quelle couleur obtient-on en mélangeant du bleu et du jaune ?|Du vert|De l'orange|Du violet|Du marron
Quelle couleur obtient-on en mélangeant du rouge et du jaune ?|De l'orange|Du vert|Du violet|Du rose
Combien de couleurs compte-t-on dans l'arc-en-ciel ?|7|6|5|8
Qui a découvert la gravitation, une pomme à l'appui ?|Isaac Newton|Albert Einstein|Galilée|Copernic
Qui a mis au point le vaccin contre la rage ?|Louis Pasteur|Pierre Curie|Alexander Fleming|Claude Bernard
Quel savant a découvert la pénicilline ?|Alexander Fleming|Louis Pasteur|Robert Koch|Charles Darwin
Quelle étoile est la plus proche de la Terre ?|Le Soleil|Sirius|L'étoile Polaire|Bételgeuse
En combien de temps la Terre tourne-t-elle autour du Soleil ?|Un an|Un mois|Un jour|Dix ans
Quel est le mois le plus court ?|Février|Avril|Juin|Novembre
Combien de mois comptent 31 jours ?|7|6|5|8
Combien y a-t-il de semaines dans une année ?|52|48|50|56
Combien y a-t-il de grammes dans un kilo et demi ?|1 500|1 050|150|15 000
Combien de centilitres y a-t-il dans un litre ?|100|10|1 000|50
Combien font 11 × 11 ?|121|111|112|131
Combien font 8 × 8 ?|64|56|72|63
Combien font 100 moins 37 ?|63|73|67|57
Combien font 20 % de 50 ?|10|5|20|15
Combien font un demi plus un quart ?|Trois quarts|Un tiers|Deux tiers|Un sixième
Combien de côtés a un octogone ?|8|6|7|10
Combien de faces a un dé classique ?|6|8|4|12
Quel nombre romain s'écrit C ?|100|50|500|1 000
Quel est le premier nombre premier ?|2|1|3|0
De quelle ville vient la salade niçoise ?|Nice|Cannes|Toulon|Monaco
De quelle région vient la choucroute française ?|L'Alsace|La Savoie|L'Auvergne|La Picardie
De quelle région vient le cassoulet ?|L'Occitanie|La Bretagne|La Lorraine|La Corse
Avec quel lait fait-on le roquefort ?|Le lait de brebis|Le lait de vache|Le lait de chèvre|Le lait de bufflonne
De quel pays vient le gouda ?|Les Pays-Bas|La Belgique|La Suisse|Le Danemark
De quel pays vient la paella ?|L'Espagne|L'Italie|Le Portugal|Le Mexique
De quel pays viennent les tacos ?|Le Mexique|L'Espagne|Le Chili|Cuba
De quel pays vient le kimchi ?|La Corée|Le Japon|Le Vietnam|La Chine
De quel pays vient la soupe phở ?|Le Vietnam|La Thaïlande|La Chine|Les Philippines
Quel est l'ingrédient principal du tzatziki, avec le yaourt ?|Le concombre|L'aubergine|L'avocat|Le poivron
De quoi se compose la pâte d'amande, en plus des amandes ?|De sucre|De sel|De farine|De levure
Quel fromage trouve-t-on dans une fondue savoyarde ?|Le beaufort|Le camembert|Le roquefort|La feta
Quel légume est la base du gratin dauphinois ?|La pomme de terre|La courgette|Le chou-fleur|Le potiron
Quel légume orange creuse-t-on à Halloween ?|La citrouille|La carotte|La patate douce|Le potimarron
Quel légume va dans la ratatouille avec l'aubergine ?|La courgette|Le chou|Le panais|L'endive
Avec quelle céréale fait-on le risotto ?|Le riz|Le blé|L'orge|Le maïs
Avec quelle céréale fait-on le pop-corn ?|Le maïs|Le riz|L'avoine|Le seigle
De quel fruit vient l'huile la plus utilisée en Provence ?|L'olive|La noix|Le raisin|L'avocat
Quel fruit donne le vin ?|Le raisin|La pomme|La mûre|La prune
Quelle ville est la capitale des bouchons, ces petits restaurants ?|Lyon|Paris|Lille|Nantes
Quelle ville est célèbre pour ses calissons ?|Aix-en-Provence|Montélimar|Cambrai|Nancy
Quelle ville est célèbre pour son nougat ?|Montélimar|Bayonne|Dijon|Tours
Quelle ville est célèbre pour sa moutarde ?|Dijon|Reims|Orléans|Limoges
Quelle région produit le champagne ?|La Champagne|La Bourgogne|L'Alsace|Le Bordelais
Quel cocktail mélange champagne et crème de cassis ?|Le kir royal|Le spritz|Le mimosa|Le bellini
Quel cocktail mélange champagne et jus d'orange ?|Le mimosa|Le bellini|Le kir royal|Le daïquiri
Quel alcool trouve-t-on dans un spritz classique, avec l'amer ?|Du prosecco|De la vodka|Du whisky|Du cognac
Avec quelle plante fait-on la tequila ?|L'agave|La canne à sucre|Le genièvre|Le houblon
Avec quoi fait-on le rhum ?|La canne à sucre|La pomme de terre|L'orge|Le raisin
Dans quel jeu peut-on être envoyé en prison sans toucher 20 000 ?|Le Monopoly|La Bonne Paye|Le Trivial Pursuit|Destins
Dans quel jeu crie-t-on son nom à la dernière carte ?|Uno|Le tarot|La belote|Le rami
Combien de points vaut un E au Scrabble français ?|1|2|0|3
Dans quel jeu vidéo capture-t-on Pikachu ?|Pokémon|Zelda|Digimon|Kirby
Quel hérisson bleu court très vite ?|Sonic|Crash|Knuckles|Rayman
Dans quel jeu vidéo empile-t-on des briques qui tombent ?|Tetris|Pac-Man|Pong|Snake
Quelle marque de jouets vient du Danemark ?|Lego|Playmobil|Barbie|Meccano
Quel réseau social a pour logo un fantôme ?|Snapchat|TikTok|Instagram|WhatsApp
Quelle entreprise a créé Windows ?|Microsoft|Apple|IBM|Google
Qui a fondé Facebook ?|Mark Zuckerberg|Bill Gates|Steve Jobs|Jeff Bezos
De quel pays vient la marque Ferrari ?|L'Italie|L'Allemagne|L'Espagne|La France
De quel pays vient la marque IKEA ?|La Suède|Le Danemark|La Norvège|La Finlande
De quel pays vient la marque Toyota ?|Le Japon|La Corée du Sud|La Chine|Les États-Unis
Quelle marque a pour logo un lion ?|Peugeot|Renault|Citroën|Jaguar
Quelle marque a pour logo un losange ?|Renault|Citroën|Opel|Peugeot
Comment dit-on « bonne année » en espagnol ?|Feliz año nuevo|Buon anno|Frohes neues Jahr|Feliz cumpleaños
Comment dit-on « bonjour » en japonais ?|Konnichiwa|Arigato|Sayonara|Ni hao
Comment dit-on « merci » en allemand ?|Danke|Bitte|Tschüss|Prost
Comment dit-on « chien » en anglais ?|Dog|Cat|Duck|Frog
Que veut dire « ciao » ?|Salut|Merci|Pardon|Santé
Quel est le féminin de « loup » ?|Louve|Loupe|Louette|Loupiote
Quel est le pluriel de « bijou » ?|Bijoux|Bijous|Bijoues|Bijouxs
Comment écrit-on ce qu'on note dans son agenda ?|Rendez-vous|Rendé-vous|Rendez-vou|Rendevous
Quel est le contraire de « avare » ?|Généreux|Radin|Riche|Timide
Finis l'expression : « Avoir un chat dans… »|La gorge|Le sac|La poche|Le nez
Finis l'expression : « Poser un… »|Lapin|Canard|Pigeon|Cochon
Finis l'expression : « Tomber dans les… »|Pommes|Poires|Fraises|Prunes
Finis l'expression : « Raconter des… »|Salades|Carottes|Navets|Radis
Finis l'expression : « Avoir un poil dans… »|La main|La soupe|Le dos|L'oreille
Finis l'expression : « Mettre les pieds dans… »|Le plat|La soupe|Le beurre|La marmite
Finis l'expression : « Il pleut des… »|Cordes|Clous|Briques|Tuiles
Avoir le cafard, c'est être…|Triste|Affamé|En retard|Amoureux
Finis le proverbe : « Qui vole un œuf vole un… »|Bœuf|Veau|Coq|Mouton
Finis le proverbe : « L'habit ne fait pas le… »|Moine|Roi|Soldat|Prêtre
Finis le proverbe : « Pierre qui roule n'amasse pas… »|Mousse|Mouche|Poussière|Feuille
Finis le proverbe : « Après la pluie, le… »|Beau temps|Soleil|Vent|Printemps
Finis le proverbe : « Tel père, tel… »|Fils|Frère|Oncle|Chien
Que risque-t-on en brisant un miroir, dit-on ?|7 ans de malheur|13 ans de malheur|Un an de malheur|3 jours de malheur
Quel nombre fait peur aux superstitieux ?|13|7|9|21
Qui apporte les pièces sous l'oreiller en France ?|La petite souris|La fée Clochette|Le lapin|Le marchand de sable
Quel jour fait-on des blagues avec des poissons ?|Le 1er avril|Le 1er mai|Le 14 février|Le 31 octobre
Que mange-t-on à la Chandeleur ?|Des crêpes|Des œufs|Une bûche|Une galette
Quel jour est la fête nationale française ?|Le 14 juillet|Le 8 mai|Le 11 novembre|Le 15 août
Combien de rennes a le Père Noël, Rodolphe compris ?|9|8|6|12
De quelle couleur est le nez du renne Rodolphe ?|Rouge|Noir|Vert|Doré
Combien de coups sonnent à minuit ?|12|24|10|1
Quelle plante accroche-t-on pour s'embrasser au Nouvel An ?|Le gui|Le houx|Le lierre|Le laurier
Quelle capitale organise un célèbre feu d'artifice du Nouvel An près de Big Ben ?|Londres|Berlin|Madrid|Rome
Sur quelle place de New York une boule descend-elle à minuit ?|Times Square|Central Park|Union Square|Wall Street
Quel pays européen fête le Nouvel An après Paris, à cause du décalage horaire ?|Le Portugal|L'Italie|La Grèce|La Pologne
Quel pays a le plus de fuseaux horaires, territoires compris ?|La France|La Russie|Les États-Unis|Le Royaume-Uni
Quelle est la capitale de la Nouvelle-Zélande ?|Wellington|Auckland|Christchurch|Hamilton
Quel est le plus petit pays d'Afrique continentale ?|La Gambie|Le Togo|Le Lesotho|Djibouti
Combien de temps environ a duré la guerre de Cent Ans ?|116 ans|100 ans|87 ans|99 ans
Qui était président de la République avant François Mitterrand ?|Valéry Giscard d'Estaing|Georges Pompidou|Charles de Gaulle|Jacques Chirac
En quelle année la guillotine a-t-elle servi pour la dernière fois en France ?|1977|1939|1958|1981
Quel mammifère pond des œufs ?|L'ornithorynque|La chauve-souris|Le tatou|Le paresseux
Quelle est la couleur de la peau de l'ours polaire ?|Noire|Blanche|Rose|Grise
De quelle couleur est le sang d'une pieuvre ?|Bleu|Rouge|Vert|Transparent
Quel film d'animation a révélé Woody et Buzz en 1995 ?|Toy Story|Shrek|Le Monde de Nemo|1001 pattes
Qui a réalisé Le Fabuleux Destin d'Amélie Poulain ?|Jean-Pierre Jeunet|Luc Besson|Michel Gondry|Cédric Klapisch
Combien d'Oscars Titanic a-t-il gagnés ?|11|9|7|14
Quelle noix utilise-t-on dans le vrai pesto genovese ?|Le pignon de pin|La noisette|L'amande|La pistache
Botaniquement, laquelle est une baie ?|La banane|La fraise|La framboise|La mûre
De quel pays vient le croissant, dans sa version ancêtre, le kipferl ?|L'Autriche|La Turquie|L'Italie|La Belgique
Combien de temps dure un match de rugby à XV, hors pauses ?|80 minutes|90 minutes|60 minutes|70 minutes
Quel pays a gagné le plus de Coupes du monde de foot masculines ?|Le Brésil|L'Allemagne|L'Italie|L'Argentine
Combien de points vaut un tir réussi derrière l'arc au basket ?|3|2|4|1
Quel est l'élément le plus abondant dans l'univers ?|L'hydrogène|L'oxygène|Le carbone|L'hélium
Combien d'os a un adulte ?|206|186|226|300
Combien de temps environ la lumière du Soleil met-elle pour arriver sur Terre ?|8 minutes|8 secondes|1 heure|1 jour
Quel compositeur, presque sourd, a écrit la 9e Symphonie avec l'Ode à la joie ?|Beethoven|Mozart|Bach|Chopin
Quel instrument a des pédales, des cordes et se joue pincé ?|La harpe|Le piano|Le violoncelle|La guitare
Avec quelle chanson Céline Dion a-t-elle gagné l'Eurovision 1988 ?|Ne partez pas sans moi|Pour que tu m'aimes encore|My Heart Will Go On|D'amour ou d'amitié
Quelle est la capitale du Kazakhstan ?|Astana|Almaty|Tachkent|Bakou
Quel est le plus grand lac d'Afrique ?|Le lac Victoria|Le lac Tchad|Le lac Tanganyika|Le lac Malawi
En quelle année Constantinople est-elle prise par les Ottomans ?|1453|1492|1204|1515
En quelle année a eu lieu la bataille de Marignan ?|1515|1415|1610|1572
Combien d'estomacs, ou compartiments, a une vache ?|4|2|3|1
Combien de temps dure environ la gestation d'une éléphante ?|22 mois|9 mois|12 mois|30 mois
Qui a réalisé Psychose ?|Alfred Hitchcock|Stanley Kubrick|Orson Welles|Billy Wilder
Quel acteur joue Gladiator dans le film de 2000 ?|Russell Crowe|Mel Gibson|Brad Pitt|Gerard Butler
Quelle épice est, au poids, la plus chère du monde ?|Le safran|La vanille|La cardamome|La cannelle
Combien de litres contient une bouteille de champagne jéroboam ?|3 litres|1,5 litre|6 litres|9 litres
Dans quelle ville ont eu lieu les premiers Jeux olympiques modernes ?|Athènes|Paris|Londres|Rome
Combien de temps dure un round de boxe professionnelle masculine ?|3 minutes|2 minutes|5 minutes|4 minutes
Quelle planète est la plus chaude du système solaire ?|Vénus|Mercure|Mars|Jupiter
Quel est le symbole chimique du potassium ?|K|P|Po|Pt
De quel pays vient le groupe A-ha ?|La Norvège|La Suède|Le Danemark|L'Islande
Quel musicien était surnommé Satchmo ?|Louis Armstrong|Miles Davis|Duke Ellington|Ray Charles
`);
QUIZ.find((x) => x.o[0] === 'Assane Diop').q = 'Quel personnage Omar Sy joue-t-il dans la série Lupin ?';
QUIZ.find((x) => x.o[0] === "D'Écosse").q = "D'où vient « Auld Lang Syne », chanté à minuit dans beaucoup de pays ?";
QUIZ.find((x) => x.o[0] === 'Un mammifère').q = 'À quelle famille appartient le cachalot ?';
QUIZ.find((x) => x.o[0] === 'Le Nouvel An lunaire').q = 'Quelle fête tombe entre fin janvier et fin février ?';

// « Qui de nous… ? »
export const QUI = `
survivrait le moins longtemps sur une île déserte ?
serait capable de se perdre avec un GPS ?
mettrait le plus de temps à se préparer pour sortir ?
finirait par adopter dix chats ?
rirait au pire moment possible ?
deviendrait insupportable en gagnant au loto ?
tiendrait le plus longtemps sans son téléphone ?
mangerait le dernier morceau sans prévenir ?
serait le premier éliminé dans un film d'horreur ?
s'endormirait avant minuit ?
ferait le meilleur espion ?
raconterait un secret en moins de cinq minutes ?
tricherait à ce jeu s'il était sûr de ne pas être pris ?
est le plus mauvais perdant ?
pourrait gagner une émission de cuisine ?
brûlerait des pâtes ?
serait le meilleur président de la République ?
parle le plus fort au téléphone ?
arriverait en retard à son propre anniversaire ?
pleurerait devant un dessin animé ?
achèterait une bêtise à 3 heures du matin ?
gagnerait un concours de mauvaise foi ?
tiendrait une semaine dans un monastère silencieux ?
oublierait le prénom de quelqu'un juste après les présentations ?
deviendrait célèbre par accident ?
négocierait le prix dans un supermarché ?
dit le plus souvent « j'arrive » sans être parti ?
survivrait à une invasion de zombies ?
monterait un meuble sans lire la notice, et le raterait ?
finira la soirée sur la piste de danse ?
tiendra le moins longtemps ses résolutions de janvier ?
choisirait le pire cadeau de Noël ?
se prendrait une porte vitrée en voulant faire son entrée ?
enverrait un message à la mauvaise personne ?
parle à ses plantes ?
aurait le pire tatouage ?
ferait semblant d'avoir vu le film ?
mentirait sur son âge ?
chanterait le plus faux au karaoké ?
rirait à un enterrement ?
se ferait expulser d'un musée ?
garde des sacs dans un sac de sacs ?
commanderait une salade puis finirait les frites des autres ?
dirait « on se refait ça vite » sans jamais rappeler ?
tomberait amoureux d'un personnage de série ?
ferait demi-tour pour vérifier que la porte est fermée ?
applaudirait quand l'avion atterrit ?
pourrait vivre une semaine en pyjama ?
se battrait avec une imprimante ?
ferait un discours beaucoup trop long à un mariage ?
raconte toujours la même histoire ?
lirait les conditions générales jusqu'au bout ?
survivrait en mangeant uniquement du fromage ?
a le rire le plus reconnaissable ?
se ferait arnaquer par un prince sur Internet ?
donnerait un surnom à sa voiture ?
`.trim().split('\n');

// Le bluff : la vraie réponse est toujours authentique. Format : question | vérité | leurres de secours.
export const BLUFF = parse(`
En Suisse, la loi interdit de posséder un seul…|cochon d'Inde|parapluie|ski
L'animal national de l'Écosse est…|la licorne|le blaireau|le monstre du Loch Ness
La pogonophobie, c'est la peur…|des barbes|des trampolines|des dimanches
La crotte du wombat a une forme très particulière : c'est…|un cube|une étoile|un anneau
Avant la gomme en caoutchouc, on effaçait le crayon avec…|de la mie de pain|une patte de lapin|du savon noir
Dans les années 1830, aux États-Unis, on vendait le ketchup comme…|médicament|cirage|teinture pour cheveux
À l'origine, le papier bulle devait servir de…|papier peint|matelas gonflable|rideau de douche
Avant d'être un jouet, la pâte à modeler Play-Doh servait à…|nettoyer le papier peint|boucher les tuyaux|fixer les dentiers
En 1974, le premier article scanné avec un code-barres en magasin était…|un paquet de chewing-gums|une boîte de sardines|un slip
Pour blanchir leur linge, les Romains utilisaient…|de l'urine|du lait d'ânesse|du vin blanc
En 1932, l'armée australienne a mené, et raté, une « guerre » contre…|des émeus|des kangourous|des surfeurs
Les cendres d'Ed Headrick, père du frisbee moderne, ont été transformées en…|frisbees|confettis|sablier
Une partie des cendres du créateur de l'emballage des Pringles repose dans…|une boîte de Pringles|une pomme de terre|un distributeur
En 1386, à Falaise en Normandie, un tribunal a condamné à mort…|une truie|un épouvantail|une horloge
En 1518, à Strasbourg, des dizaines d'habitants n'arrivaient plus à s'arrêter de…|danser|rire|éternuer
L'île japonaise d'Okunoshima est célèbre parce qu'elle est peuplée de…|lapins|sosies d'Elvis|poupées géantes
La Garde royale de Norvège compte parmi ses gradés…|un manchot|un renne|un bonhomme de neige
À Talkeetna, en Alaska, le maire honoraire a longtemps été…|un chat|un élan empaillé|un enfant de 6 ans
Pour ne pas se séparer en dormant, les loutres de mer…|se tiennent la patte|ronflent en rythme|s'attachent aux bateaux
De retour de la Lune, les astronautes d'Apollo 11 ont dû remplir…|une déclaration de douane|un constat amiable|une demande de congés
L'hymne national espagnol a une particularité officielle : il n'a pas…|de paroles|de fin|de tambours
Au Danemark, un célibataire qui fête ses 25 ans risque d'être couvert de…|cannelle|harengs|autocollants
Au Danemark, au Nouvel An, on porte chance à ses amis en jetant sur leur porte…|de la vaisselle|du poisson|des chaussettes
En Colombie, au Nouvel An, on fait le tour du quartier avec… pour voyager dans l'année|une valise vide|un coq|des palmes aux pieds
En Italie, pour avoir de la chance au Nouvel An, on porte…|des sous-vêtements rouges|un collier d'ail|ses chaussures à l'envers
La nomophobie, c'est la peur…|d'être séparé de son téléphone|des nains de jardin|des prénoms composés
En anglais, un groupe de corbeaux s'appelle poétiquement…|un meurtre|un orchestre|un enterrement
En Équateur, à minuit le 31 décembre, on brûle…|des mannequins|des factures|des matelas
Au Brésil, au Nouvel An, pour attirer la chance, on saute par-dessus…|sept vagues|une chèvre|son frigo
Des chercheurs ont montré que les vaches ont…|des meilleures amies|des tics de langage|peur des clowns
En Perse, les talons hauts servaient d'abord à…|tenir dans les étriers|éviter la boue|écraser les scorpions
Le cœur de la crevette est situé dans…|sa tête|sa queue|ses pattes
Avant les réveils, en Angleterre, des gens étaient payés pour…|taper aux fenêtres des dormeurs|jeter de l'eau froide|imiter le coq
`);

// Phrases de départ du téléphone dessiné : absurdes, mais dessinables par n'importe qui.
export const DESSINS = `
Une mamie qui fait du skate
Un chat qui passe un entretien d'embauche
Un poulpe qui joue de la batterie
Le Père Noël coincé dans une cheminée
Une girafe dans un ascenseur
Un pingouin à la plage
Un escargot flashé pour excès de vitesse
Une vache qui fait du parachute
Un fantôme qui a peur du noir
Une baguette de pain qui fait de la musculation
Un dinosaure chez le dentiste
Un vampire qui commande une salade
Une licorne coincée dans un embouteillage
Un bonhomme de neige au sauna
Un requin qui prend des cours de natation
Un cochon qui conduit un tracteur
Une fourmi qui soulève un frigo
Un robot amoureux d'un grille-pain
Un ours qui fait du yoga
Un pirate qui a le mal de mer
Une tortue sur une moto
Un extraterrestre perdu au supermarché
Un hérisson dans un magasin de ballons
Une sirène qui apprend à marcher
Un éléphant sur un trampoline
Un lama chez le coiffeur
Une momie qui déroule son papier toilette
Un crocodile avec un appareil dentaire
Un chien qui promène son maître
Un magicien qui rate son tour avec un lapin
Une poule qui couve un ballon de foot
Un cow-boy sur un cheval à bascule
Un sumo qui danse le ballet
Un chevalier bloqué par une porte tournante
Une abeille allergique aux fleurs
Un moustique qui demande pardon
Un astronaute qui passe l'aspirateur sur la Lune
Une citrouille qui a trop mangé
Un kangourou facteur
Un policier qui arrête une voiture de clowns
Une chauve-souris qui dort debout
Un glaçon qui prend un bain chaud
Un roi assis sur des toilettes en or
Un mouton qui compte des humains pour dormir
`.trim().split('\n');
export const BOT_MOTS = ['Une pomme de terre en colère', 'Mon voisin un lundi matin', 'Un canard, ou un avion', 'La tour Eiffel après l’apéro', 'Quelqu’un qui a perdu ses clés', 'Un spaghetti géant', 'Tonton en vacances', 'Une chaise qui s’enfuit'];
// Mime express : à mimer sans parler. Des scènes plutôt que des mots, pour que ce soit drôle à regarder.
export const MIMES = `
Un pingouin
Un gorille
Une poule qui pond
Un serpent
Un kangourou
Un crabe
Un paresseux
Un chat qui se lave
Un chien qui attend sa balle
Un flamant rose
Une autruche
Un moustique
Un éléphant
Un poisson hors de l'eau
Un homard dans une casserole
Quelqu'un qui monte un meuble
Quelqu'un qui a marché sur un Lego
Quelqu'un qui cherche ses lunettes sur sa tête
Quelqu'un qui n'a pas de réseau
Quelqu'un qui a trop mangé
Quelqu'un qui mange un piment
Quelqu'un coincé dans un pull
Quelqu'un qui marche contre le vent
Quelqu'un qui rate son bus
Quelqu'un qui essaie de tuer un moustique la nuit
Quelqu'un qui pousse une porte où il faut tirer
Quelqu'un qui porte des talons pour la première fois
Quelqu'un qui se gare en créneau
Quelqu'un qui fait un selfie raté
Quelqu'un qui ouvre un cadeau décevant
Quelqu'un qui entre dans une piscine glacée
Quelqu'un qui a des fourmis dans la jambe
Quelqu'un qui s'endort en réunion
Quelqu'un qui passe la sécurité à l'aéroport
Quelqu'un qui fait semblant de travailler
Quelqu'un qui se bat avec une imprimante
Quelqu'un qui plie un drap-housse
Quelqu'un qui ouvre une bouteille de champagne
Quelqu'un qui fait la queue aux toilettes
Quelqu'un qui goûte un plat immonde poliment
Quelqu'un qui perd à la machine à sous
Quelqu'un qui glisse sur une peau de banane
Quelqu'un qui change une couche
Quelqu'un qui prend une photo de groupe
Quelqu'un qui a oublié son code
Quelqu'un qui épile ses jambes à la cire
Quelqu'un qui descend une piste noire
Quelqu'un qui mange des spaghettis
Quelqu'un qui coupe des oignons
Quelqu'un qui retourne une crêpe
Quelqu'un qui promène dix chiens
Quelqu'un qui a une abeille autour de la tête
Quelqu'un qui se rase
Quelqu'un qui danse seul dans sa cuisine
Un bébé qui apprend à marcher
Un chirurgien
Un chef d'orchestre
Un catcheur
Un surfeur
Un sumo
Un boxeur
Un escrimeur
Un haltérophile
Un cow-boy
Un ninja
Un pirate
Un zombie
Un vampire
Un robot en panne
Un astronaute
Un mannequin de défilé
Un maître nageur
Un prof de yoga
Un prof de zumba
Un serveur débordé
Un coiffeur
Un dentiste
Un magicien
Un policier qui fait la circulation
Un pilote d'avion
Une hôtesse de l'air qui montre les issues
Un DJ
Un guitariste de rock
Un pianiste passionné
Un batteur
Un chanteur d'opéra
Un torero
Un jongleur
Un funambule
Un archéologue
Un peintre
Un sculpteur
Un arbitre de foot
Un gardien de but
Un joueur de tennis
Un joueur de golf
Un joueur de pétanque
Un joueur de curling
Un cavalier
Un cycliste dans une montée
Un plongeur sous-marin
Un trampoline
Le karaoké
Le limbo
La Macarena
La danse des canards
Le petit train de mariage
Le tango
Le Père Noël dans la cheminée
La Statue de la Liberté
La tour Eiffel
Le Penseur de Rodin
La Joconde
King Kong
Dark Vador
Spider-Man
Superman
Harry Potter
Charlie Chaplin
Michael Jackson
Titanic, à l'avant du bateau
Tarzan
Pinocchio
La Belle au bois dormant
Le Petit Chaperon rouge
Un feu d'artifice
Le compte à rebours de minuit
La bise du Nouvel An
Une machine à laver
Un grille-pain
Une fontaine
Un essuie-glace
Un réveil le lundi matin
Une crêpe
Un popcorn
Un ascenseur
Des montagnes russes
Un embouteillage
Une tempête de neige
Un volcan
`.trim().split('\n');
