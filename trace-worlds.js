/* TRACE 12 — original, independently designed environments. Coordinates in metres. */
'use strict';
const TraceWorlds=(()=>{
 const road=(name,points,width=4.2,closed=false)=>({name,type:'road',points,width,closed});
 const course=(id,name,category,points,opts={})=>({id,name,category,points,type:category==='moto-dirt'||category==='velo-dirt'||category==='mixte'?'enduro':'road',track:true,closed:true,width:3.1,spacing:32,level:'Intermédiaire',desc:'Circuit aménagé et chronométré',...opts});
 const access=(name,points,dirt=false)=>({name,type:dirt?'dirt':'road',access:true,points,width:3.1});
 const stunt=(name,points)=>({name,type:'road',track:true,stunt:true,closed:true,width:6.0,points});
 const poi=(name,type,kind,x,d,desc)=>({name,type,kind,x,d,desc});
 const coast={
 id:'corail',name:'Côte de Corail',tag:'Littoral tropical',description:'Boulevard côtier, villages et routes de campagne. Circuits en retrait de la circulation.',
 theme:{map:'#70926b',ground:['365d39','789955','375d3a'],vegetation:1,palms:.74,shape:[.034,.025,.014],base:9,rolling:2.6,mountains:[[-800,675,440,460,39],[655,530,500,450,27],[-600,-250,510,550,15]]},
 world:{rx:1830,rd:1560},
 routes:[
 road('Boulevard de Corail',[[0,-1160],[-550,-1090],[-1000,-900],[-1260,-550],[-1370,-350],[-1390,0],[-1370,350],[-1220,690],[-820,1000],[-300,1120],[0,1150],[550,1100],[1000,880],[1260,550],[1360,350],[1380,-30],[1360,-350],[1210,-650],[850,-940],[430,-1110]],4.8,true),
 road('Avenue du Marché',[[0,-1160],[0,-930],[0,-700],[0,-350],[0,0],[0,350],[0,670],[0,1150]],4.0),
 road('Route des Salines',[[-1370,-350],[-1000,-370],[-700,-350],[-350,-350],[0,-350],[300,-350],[520,-350],[950,-370],[1360,-350]],3.8),
 road('Route des Vergers',[[-1370,350],[-1060,380],[-700,350],[-340,350],[0,350],[310,350],[650,350],[1010,370],[1360,350]],3.8),
 course('corail_gp','Parc Saint-Roch','moto-road',[[-830,-470],[-980,-560],[-960,-730],[-780,-830],[-545,-830],[-410,-730],[-425,-600],[-560,-540],[-650,-575],[-690,-470]],{width:5.7,spacing:36,desc:'Asphalte large, grande ligne droite et chicane'}),
 course('corail_criterium','Critérium de la Baie','velo-road',[[540,-480],[380,-565],[375,-735],[520,-840],[775,-825],[930,-710],[885,-565],[735,-465]],{width:3.9,spacing:30,level:'Accessible',desc:'Boucle roulante, virages ouverts et relances'}),
 course('corail_mix','Supermotard des Dunes','moto-supermot',[[-750,-230],[-1010,-200],[-1050,-50],[-930,90],[-835,45],[-885,-35],[-740,-10],[-590,125],[-475,60],[-495,-100],[-590,-170]],{width:4.0,profile:'supermot',difficulty:1,spacing:25,dirtSegments:[3,4,5,6],jumpSegments:[5],desc:'Portion asphaltée, terre compacte et sauts progressifs'}),
 course('corail_rally','Rallye des Citronniers','moto-dirt',[[620,230],[480,115],[440,-55],[560,-220],[825,-225],[1010,-100],[1025,95],[860,225]],{width:4.1,profile:'rally',difficulty:1,spacing:32,desc:'Longs virages sur terre, sans obstacles artificiels excessifs'}),
 course('corail_xc','Cross-country des Amandiers','velo-dirt',[[-720,480],[-930,475],[-1050,590],[-935,685],[-1010,770],[-825,860],[-655,805],[-550,720],[-640,645],[-465,570],[-550,480]],{width:2.5,profile:'xc',difficulty:1,spacing:24,desc:'Piste forestière roulante, virages et dénivelé doux'}),
 course('corail_enduro','Les Jardins Rouges','mixte',[[630,480],[465,560],[510,690],[630,745],[580,850],[790,900],[965,795],[995,625],[830,515],[740,600]],{width:2.65,difficulty:2,spacing:25,desc:'Boucle technique, bosses et montées progressives'}),
 stunt('Aire de Figures de la Baie',[[120,-700],[160,-770],[235,-770],[280,-715],[280,-610],[215,-560],[140,-580],[110,-625]]),
 access('Accès Saint-Roch',[[-700,-350],[-765,-395],[-830,-470]]),
 access('Accès Critérium',[[520,-350],[525,-410],[540,-480]]),
 access('Accès Dunes',[[-700,-350],[-730,-290],[-750,-230]]),
 access('Accès Rallye',[[650,350],[635,290],[620,230]],true),
 access('Accès Amandiers',[[-700,350],[-710,410],[-720,480]],true),
 access('Accès Jardins',[[650,350],[645,420],[630,480]],true),
 access('Accès Figures',[[0,-700],[60,-700],[120,-700]])
 ],
 pois:[poi('Marina de Corail','Garage','garage',0,-1160,'Départ et stationnement.'),poi('Anse des Sables','Plage','beach',-1000,-900,'Plage et promenade.'),poi('Pointe de l’Écume','Phare','lighthouse',-1390,0,'Vue sur l’océan.'),poi('Les Vergers','Village','village',-700,350,'Croisement des routes et accès aux pistes.'),poi('Marché Central','Village','village',0,-350,'Commerces et avenue principale.'),poi('Belvédère de Jade','Belvédère','view',550,1100,'Panorama de la côte.'),poi('Port des Pêcheurs','Village','village',1360,350,'Quartier côtier.'),poi('Aire de Figures','Zone sportive','stunt',120,-700,'Zone réservée aux figures.')]
 };
 const mountain={
 id:'massif',name:'Massif des Brumes',tag:'Montagne & forêt',description:'Cols, routes sinueuses, descentes et chemins forestiers. De vrais dénivelés, avec des zones de départ séparées.',
 theme:{map:'#566d53',ground:['344d36','698150','2d483b'],vegetation:1.13,palms:.10,shape:[.047,.018,.024],base:10,rolling:4,mountains:[[-760,870,640,610,142],[790,880,640,620,128],[-620,60,480,490,36],[700,50,490,490,27]]},
 world:{rx:1840,rd:1600},
 routes:[
 road('Route des Trois Cols',[[180,-1150],[-250,-1070],[-780,-990],[-1120,-730],[-1270,-380],[-1380,0],[-1330,310],[-1300,640],[-1120,900],[-950,1010],[-730,1030],[-570,1170],[-250,1150],[80,1180],[620,1080],[1040,850],[1280,500],[1340,310],[1390,-80],[1280,-380],[1100,-710],[750,-990]],4.4,true),
 road('Route de la Vieille Scierie',[[180,-1150],[120,-930],[40,-720],[-25,-400],[-60,-305],[25,-80],[-40,130],[65,310],[20,610],[145,870],[80,1180]],3.7),
 road('Traversée basse',[[-1270,-380],[-1040,-350],[-680,-320],[-350,-360],[-60,-305],[290,-350],[620,-320],[950,-375],[1280,-380]],3.7),
 road('Traversée des Érables',[[-1330,310],[-1060,330],[-600,310],[-300,370],[65,310],[320,340],[610,370],[980,320],[1340,310]],3.7),
 course('brumes_mx','Motocross de la Scierie','moto-dirt',[[-680,-455],[-860,-465],[-965,-570],[-880,-640],[-1000,-735],[-820,-820],[-675,-745],[-580,-800],[-445,-685],[-500,-565]],{width:4.1,profile:'mx',difficulty:1,spacing:24,desc:'Circuit de motocross, bosses progressives et virages relevés',jumps:[[96,.85,5,9],[310,1.05,6,11],[590,.72,5,8]]}),
 course('brumes_gp','Circuit du Granit','moto-road',[[620,-460],[420,-535],[400,-730],[570,-865],[825,-850],[1000,-715],[950,-570],[810,-490]],{width:5.0,spacing:35,desc:'Circuit asphalté dans la vallée, freinages et grandes courbes'}),
 course('brumes_sm','Supermotard de la Carrière','moto-supermot',[[-690,-180],[-920,-180],[-1030,-60],[-970,115],[-825,210],[-775,105],[-860,28],[-700,50],[-510,200],[-430,35],[-510,-120]],{width:3.8,profile:'supermot',difficulty:1,spacing:25,dirtSegments:[3,4,5,6],jumpSegments:[4],desc:'Asphalte de carrière et section de terre technique'}),
 course('brumes_enduro','L’Enclos des Pins','mixte',[[610,210],[415,95],[480,-10],[395,-160],[570,-235],[750,-175],[920,-205],[1010,-60],[930,105],[795,215]],{width:2.7,difficulty:2,spacing:25,desc:'Montées courtes, ornières et passages en forêt'}),
 course('brumes_dh','Descente de l’Aiguille','velo-dirt',[[-770,840],[-670,775],[-800,720],[-660,650],[-740,590],[-605,535],[-690,475],[-600,370]],{closed:false,width:2.7,profile:'dh',difficulty:2,spacing:23,desc:'Descente de montagne avec épingles et relief naturel',jumps:[[140,.56,4.2,8],[420,.66,4.8,8]]}),
 course('brumes_col','Ascension de la Roche Noire','velo-road',[[610,470],[780,525],[675,600],[860,645],[765,735],[930,800],[820,900],[780,980]],{closed:false,width:3.65,level:'Difficile',spacing:31,desc:'Ascension chronométrée sur lacets, gestion de l’effort'}),
 stunt('Plateau des Figures',[[120,-720],[180,-780],[270,-750],[310,-650],[250,-565],[155,-580],[110,-635]]),
 access('Accès Scierie',[[-680,-320],[-675,-390],[-680,-455]],true),
 access('Accès Granit',[[620,-320],[620,-390],[620,-460]]),
 access('Accès Carrière',[[-680,-320],[-685,-245],[-690,-180]]),
 access('Accès Pins',[[610,370],[625,280],[610,210]],true),
 access('Accès Sommet Aiguille',[[-730,1030],[-745,935],[-770,840]],true),
 access('Sortie Aiguille',[[-600,370],[-600,310]],true),
 access('Accès Roche Noire',[[610,370],[610,470]]),
 access('Sortie Roche Noire',[[780,980],[620,1080]]),
 access('Accès Plateau',[[40,-720],[80,-720],[120,-720]])
 ],
 pois:[poi('Refuge du Val','Garage','garage',180,-1150,'Garage au pied du massif.'),poi('Ferme des Sapins','Village','village',-780,-990,'Hameau de montagne.'),poi('Col des Érables','Belvédère','view',-1330,310,'Accès à la traversée nord.'),poi('Refuge de l’Aiguille','Sommet','view',-730,1030,'Départ vers la descente.'),poi('Vieille Scierie','Village','village',-60,-305,'Carrefour de vallée.'),poi('Col de Roche Noire','Sommet','view',620,1080,'Arrivée de l’ascension.'),poi('Hameau des Pins','Village','village',610,370,'Accès aux chemins et lacets.'),poi('Plateau des Figures','Zone sportive','stunt',120,-720,'Plateforme dédiée à l’entraînement.')]
 };
 const sport={
 id:'arena',name:'Autodrome Horizon',tag:'Complexe sportif',description:'Circuits regroupés par discipline, paddocks, accès distincts et pistes séparées des voies de circulation.',
 theme:{map:'#8c9465',ground:['687d48','9aab63','65784a'],vegetation:.46,palms:.27,shape:[.022,.018,.012],base:13,rolling:1.25,mountains:[[-1120,900,450,390,13],[1100,900,410,410,12]]},
 world:{rx:1810,rd:1500},
 routes:[
 road('Anneau de Service Horizon',[[0,-1120],[-520,-1080],[-980,-850],[-1270,-550],[-1350,-310],[-1370,70],[-1340,320],[-1170,680],[-770,965],[-260,1100],[0,1120],[520,1080],[960,880],[1250,560],[1350,320],[1380,0],[1350,-310],[1190,-650],[850,-900],[440,-1080]],4.9,true),
 road('Avenue des Paddocks',[[0,-1120],[0,-890],[0,-710],[0,-330],[0,0],[0,330],[0,700],[0,1120]],4.8),
 road('Voie des Ateliers',[[-1350,-310],[-1010,-340],[-700,-330],[-340,-330],[0,-330],[340,-330],[650,-330],[1020,-340],[1350,-310]],4.2),
 road('Voie des Pilotages',[[-1340,320],[-1010,350],[-650,330],[-325,330],[0,330],[325,330],[650,330],[990,350],[1350,320]],4.2),
 course('horizon_gp','Grand Circuit Horizon','moto-road',[[-700,-455],[-1015,-470],[-1120,-600],[-980,-800],[-825,-875],[-505,-875],[-350,-735],[-390,-610],[-550,-545],[-575,-650],[-710,-695],[-810,-600]],{width:6.7,spacing:35,level:'Difficile',desc:'Circuit principal avec longue ligne droite, épingle et chicane'}),
 course('horizon_velo','Anneau du Club','velo-road',[[650,-455],[430,-480],[345,-640],[450,-830],[720,-875],[975,-780],[1080,-600],[915,-455]],{width:4.5,spacing:32,level:'Accessible',desc:'Circuit cycliste rapide, virages larges et réguliers'}),
 course('horizon_kart','Supermotard Apex','moto-supermot',[[-700,-210],[-1000,-210],[-1075,-55],[-1000,155],[-830,215],[-765,95],[-880,15],[-725,-65],[-560,40],[-465,200],[-365,90],[-410,-125],[-560,-205]],{width:4.2,profile:'supermot',difficulty:1,spacing:25,dirtSegments:[4,5,6,7],jumpSegments:[6],desc:'Chicanes asphaltées, terre et rampe de franchissement'}),
 course('horizon_mx','MX Stadium','moto-dirt',[[650,215],[420,200],[360,90],[515,30],[435,-85],[540,-215],[700,-145],[800,-220],[1005,-140],[1065,0],[925,125],[820,65],[755,205]],{width:4.2,profile:'mx',difficulty:1,spacing:24,desc:'Terrain de motocross dédié, sauts et virages relevés',jumps:[[100,.82,5,10],[285,.98,6,11],[520,.8,5,10],[805,.95,6,11]]}),
 course('horizon_xc','Tech Trail','velo-dirt',[[-650,470],[-880,475],[-1040,610],[-975,735],[-805,690],[-860,840],[-690,925],[-500,850],[-400,735],[-560,635],[-435,530]],{width:2.8,profile:'xc',difficulty:1,spacing:23,desc:'Cross-country technique, virages décalés et petites bosses',jumps:[[230,.45,4,8]]}),
 course('horizon_enduro','Enduro Arena','mixte',[[650,470],[455,515],[420,685],[550,775],[660,670],[750,810],[910,850],[1035,715],[960,560],[810,505]],{width:3.0,difficulty:2,spacing:25,desc:'Zone d’enduro de précision, bosses et ornières'}),
 stunt('Esplanade Freestyle',[[120,-710],[170,-800],[255,-800],[305,-725],[310,-600],[245,-535],[160,-565],[110,-620]]),
 access('Accès Grand Circuit',[[-700,-330],[-700,-395],[-700,-455]]),
 access('Accès Club',[[650,-330],[650,-390],[650,-455]]),
 access('Accès Apex',[[-700,-330],[-700,-270],[-700,-210]]),
 access('Accès MX',[[650,330],[650,270],[650,215]],true),
 access('Accès Tech Trail',[[-650,330],[-650,400],[-650,470]],true),
 access('Accès Enduro',[[650,330],[650,400],[650,470]],true),
 access('Accès Freestyle',[[0,-710],[60,-710],[120,-710]])
 ],
 pois:[poi('Paddock Horizon','Garage','garage',0,-1120,'Garage et zone de préparation.'),poi('Entrée Grand Circuit','Accueil','paddock',-700,-330,'Accès aux pistes asphaltées.'),poi('Accueil Club','Accueil','paddock',650,-330,'Circuit cycliste et paddock.'),poi('Centre Technique','Ateliers','paddock',0,-330,'Ateliers et voies de service.'),poi('Village MX','Paddock','paddock',650,330,'Accès terre et enduro.'),poi('Parc Technique','Paddock','paddock',-650,330,'Accès au cross-country.'),poi('Tribune Horizon','Belvédère','view',0,1120,'Vue sur le complexe.'),poi('Esplanade Freestyle','Zone sportive','stunt',120,-710,'Zone fermée pour les figures.')]
 };
 const all=[coast,mountain,sport];
 return {all,select(id){return all.find(w=>w.id===id)||all[0]}};
})();
