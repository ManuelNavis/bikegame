/* TRACE 12 — original, independently designed environments. Coordinates in metres. */
'use strict';
const TraceWorlds=(()=>{
 const road=(name,points,width=4.2,closed=false)=>({name,type:'road',points,width,closed});
 const course=(id,name,category,points,opts={})=>({id,name,category,points,type:category==='moto-dirt'||category==='velo-dirt'||category==='mixte'?'enduro':'road',track:true,closed:true,width:3.1,spacing:32,level:'Intermédiaire',desc:'Circuit aménagé et chronométré',...opts});
 const access=(name,points,dirt=false)=>({name,type:dirt?'dirt':'road',access:true,points,width:3.1});
 const stunt=(name,points)=>({name,type:'road',track:true,stunt:true,closed:true,width:6.0,points});
 const poi=(name,type,kind,x,d,desc)=>({name,type,kind,x,d,desc});
 const coast={
 id:'corail',name:'Côte de Corail',tag:'Littoral tropical',description:'Lagon turquoise, plage, marché et villages créoles. Le seul monde insulaire, avec un grand boulevard côtier.',
 theme:{map:'#70926b',ground:['365d39','789955','375d3a'],vegetation:1,palms:.74,shape:[.047,.031,.018],base:8,rolling:2.2,paved:[[0,0,302,345],[-60,-350,82,66],[55,-350,39,75],[1360,350,48,30]],mountains:[[-800,675,440,460,39],[655,530,500,450,27],[-600,-250,510,550,15]]},
 world:{rx:1710,rd:1430},
 routes:[
 road('Boulevard de Corail',[[0,-1160],[-550,-1090],[-1000,-900],[-1260,-550],[-1370,-350],[-1390,0],[-1370,350],[-1220,690],[-820,1000],[-300,1120],[0,1150],[550,1100],[1000,880],[1260,550],[1360,350],[1380,-30],[1360,-350],[1210,-650],[850,-940],[430,-1110]],4.8,true),
 road('Avenue du Marché',[[0,-1160],[0,-930],[0,-700],[0,-350],[0,0],[0,350],[0,670],[0,1150]],4.0),
 road('Route des Salines',[[-1370,-350],[-1000,-370],[-700,-350],[-350,-350],[0,-350],[300,-350],[520,-350],[950,-370],[1360,-350]],3.8),
 road('Route des Vergers',[[-1370,350],[-1060,380],[-700,350],[-340,350],[0,350],[310,350],[650,350],[1010,370],[1360,350]],3.8),
 road('Rue des Hibiscus',[[-350,-350],[-295,-140],[-255,60],[-340,350]],3.15),
 road('Rue des Bougainvilliers',[[300,-350],[252,-140],[260,110],[310,350]],3.15),
 road('Rue des Commerces',[[-255,60],[-115,45],[0,0],[130,55],[260,110]],3.1),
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
 id:'massif',name:'Massif des Brumes',tag:'Alpin · Vallées & cols',description:'Un territoire continental : lacets, vallées encaissées, conifères, pierriers et refuges. Aucun littoral.',
 theme:{map:'#657068',ground:['475b49','819479','485a52'],vegetation:1.04,palms:0,shape:[0,0,0],inland:true,base:65,rolling:3.1,mountains:[[-1180,500,720,780,105],[-540,890,650,650,70],[1180,1160,680,700,140],[380,1400,540,570,98],[-1700,1750,700,650,210],[1770,1760,730,780,180]]},
 world:{rx:1920,rd:1680},
 routes:[
 road('Route des Épingles',[[-900,-1000],[-1180,-820],[-1360,-540],[-1450,-170],[-1320,150],[-1120,340],[-1280,530],[-1090,710],[-870,650],[-780,850],[-540,970],[-300,840],[-370,610],[-495,530],[-365,440],[-170,430],[-260,185],[-120,-30],[-320,-290],[-310,-525],[-550,-710],[-580,-930]],4.15,true),
 road('Route du Torrent',[[-120,-30],[140,-110],[340,-300],[660,-390],[920,-310],[1190,-80],[1360,80]],4.0),
 road('Route de la Haute Vallée',[[1360,80],[1190,350],[950,450],[780,630],[510,770],[220,690],[-170,430]],3.8),
 course('brumes_gp','Circuit du Granit','moto-road',[[760,-610],[560,-720],[610,-1010],[830,-1150],[1090,-1060],[1250,-870],[1180,-670],[1000,-600]],{width:5.2,spacing:34,desc:'Anneau de vitesse de fond de vallée, longues courbes et freinages'}),
 course('brumes_mx','Motocross de la Scierie','moto-dirt',[[20,-560],[-180,-620],[-260,-810],[-120,-1000],[130,-1080],[320,-960],[240,-860],[375,-710],[240,-600],[135,-700]],{width:3.8,profile:'mx',difficulty:1,spacing:24,desc:'Piste de vallée, bosses et virages relevés',jumps:[[95,.85,5,9],[310,1.05,6,11],[590,.72,5,8]]}),
 course('brumes_sm','Supermotard de la Carrière','moto-supermot',[[-1060,-420],[-1160,-230],[-1010,-80],[-1080,110],[-880,230],[-760,100],[-890,-40],[-700,-160],[-540,-270],[-720,-400]],{width:3.8,profile:'supermot',difficulty:1,spacing:26,dirtSegments:[3,4,5,6],jumpSegments:[4],desc:'Ancienne carrière, piste mixte sinueuse'}),
 course('brumes_enduro','L’Enclos des Pins','mixte',[[640,-160],[450,-45],[385,130],[550,280],[720,190],[810,340],[980,225],[1050,50],[920,-130],[785,-80]],{width:2.6,difficulty:2,spacing:24,desc:'Enduro dans les bois, franchissements en pente'}),
 course('brumes_dh','Descente de l’Aiguille','velo-dirt',[[1180,1050],[1250,970],[1110,880],[1275,820],[1150,720],[1310,650],[1230,540],[1190,405]],{closed:false,width:2.65,profile:'dh',difficulty:2,spacing:22,desc:'Descente du versant est, épingles et pierriers',jumps:[[142,.55,4,8],[440,.65,4.8,8]]}),
 course('brumes_col','Ascension de la Roche Noire','velo-road',[[220,690],[55,850],[270,920],[100,1030],[350,1150],[210,1270],[460,1390]],{closed:false,width:3.55,level:'Difficile',spacing:31,desc:'Route de col avec lacets, dénivelé et panorama'}),
 stunt('Plateau des Figures',[[-1030,-760],[-960,-805],[-855,-790],[-835,-710],[-900,-650],[-1000,-670],[-1050,-705]]),
 access('Accès Granit',[[660,-390],[720,-505],[760,-610]]),
 access('Accès Scierie',[[340,-300],[165,-420],[20,-560]],true),
 access('Accès Carrière',[[-1360,-540],[-1220,-510],[-1060,-420]]),
 access('Accès Pins',[[660,-390],[650,-270],[640,-160]],true),
 access('Navette Aiguille',[[780,630],[815,850],[930,1050],[1180,1050]],true),
 access('Sortie Aiguille',[[1190,405],[1190,350]],true),
 access('Retour Roche Noire',[[460,1390],[640,1260],[680,1030],[625,900],[510,770]]),
 access('Accès Plateau',[[-1180,-820],[-1100,-790],[-1030,-760]])
 ],
 pois:[poi('Refuge du Val','Garage','garage',-900,-1000,'Le garage de la vallée.'),poi('Carrière du Val','Carrière','view',-1360,-540,'Ancienne exploitation minérale.'),poi('Col des Épingles','Belvédère','view',-1090,710,'Point de vue sur les crêtes.'),poi('Refuge du Torrent','Village','village',-120,-30,'Hameau de montagne.'),poi('Les Pins','Village','village',660,-390,'Accès à la vallée orientale.'),poi('Sommet Aiguille','Sommet','view',1180,1050,'Départ de la descente.'),poi('Roche Noire','Col','view',460,1390,'Arrivée de l’ascension.'),poi('Plateau des Figures','Zone sportive','stunt',-1030,-760,'Aire réservée aux figures.')]
 };
 const sport={
 id:'arena',name:'Autodrome Horizon',tag:'Circuit · Paddocks & tribunes',description:'Un véritable parc de compétition compact, entièrement à terre : grand circuit, ovale, MX, paddocks asphaltés et équipements sportifs.',
 theme:{map:'#7d8b63',ground:['697e48','9aaa65','7b8058'],vegetation:.19,palms:0,shape:[0,0,0],inland:true,base:12,rolling:.45,mountains:[[-1560,1200,600,450,9],[1600,1250,670,550,13]],paved:[[-130,-850,112,62],[475,-390,67,47],[-545,-560,90,25],[570,300,75,38],[-405,530,88,35],[0,770,90,46]]},
 world:{minX:-1440,maxX:1440,minD:-1200,maxD:1200,rx:1440,rd:1200},
 routes:[
 road('Voie des Paddocks',[[-130,-850],[300,-850],[530,-650],[480,-390],[240,-210],[180,70],[430,300],[470,520],[200,760],[-120,770],[-260,530],[-160,250],[-260,-30],[-470,-270],[-430,-560],[-300,-730]],4.8,true),
 course('horizon_gp','Grand Circuit Horizon','moto-road',[[-630,-560],[-625,-40],[-740,120],[-970,160],[-1170,-50],[-1190,-410],[-1090,-750],[-930,-875],[-770,-780],[-850,-670],[-710,-650]],{width:6.4,spacing:35,level:'Difficile',desc:'Grand circuit à longue ligne droite, épingle et chicane'}),
 course('horizon_velo','Anneau du Club','velo-road',[[730,-650],[745,-815],[930,-915],[1130,-865],[1240,-700],[1200,-560],[1020,-475],[830,-495]],{width:4.7,spacing:30,level:'Accessible',desc:'Ovale rapide, régulier et propice aux groupes'}),
 course('horizon_kart','Supermotard Apex','moto-supermot',[[-180,-620],[-165,-735],[40,-750],[150,-655],[70,-580],[160,-500],[75,-420],[-75,-455],[-110,-540]],{width:3.7,profile:'supermot',difficulty:1,spacing:22,dirtSegments:[4,5,6,7],jumpSegments:[5],desc:'Karting supermotard compact, chicanes et terre'}),
 course('horizon_mx','MX Stadium','moto-dirt',[[700,300],[660,150],[825,105],[1000,150],[950,275],[1120,330],[1220,475],[1065,615],[930,545],[875,705],[700,640],[785,470]],{width:4.0,profile:'mx',difficulty:1,spacing:23,desc:'Véritable stade MX serpentin, sauts et virages relevés',jumps:[[112,.82,5,10],[290,.98,6,11],[525,.8,5,10],[790,.95,6,11]]}),
 course('horizon_xc','Tech Trail','velo-dirt',[[-550,530],[-625,355],[-850,325],[-1080,430],[-1160,610],[-1050,850],[-850,930],[-690,810],[-790,650],[-625,625]],{width:2.65,profile:'xc',difficulty:1,spacing:22,desc:'Cross-country rapide et technique',jumps:[[230,.42,4,8]]}),
 course('horizon_enduro','Enduro Arena','mixte',[[150,230],[30,180],[-40,295],[35,380],[-55,505],[65,610],[235,575],[315,460],[230,345]],{width:2.8,difficulty:2,spacing:24,desc:'Atelier d’enduro de précision, bosses et ornières'}),
 stunt('Esplanade Freestyle',[[760,-150],[820,-225],[965,-220],[1030,-135],[1010,-30],[900,10],[800,-40]]),
 access('Accès Grand Circuit',[[-430,-560],[-525,-560],[-630,-560]]),
 access('Accès Club',[[530,-650],[640,-650],[730,-650]]),
 access('Accès Apex',[[-300,-730],[-245,-680],[-180,-620]]),
 access('Accès MX',[[430,300],[570,300],[700,300]],true),
 access('Accès Tech Trail',[[-260,530],[-400,530],[-550,530]],true),
 access('Accès Enduro',[[180,70],[155,150],[150,230]],true),
 access('Accès Freestyle',[[480,-390],[650,-250],[760,-150]])
 ],
 pois:[poi('Paddock Horizon','Garage','garage',-130,-850,'Zone de préparation asphaltée.'),poi('Tribune Grand Circuit','Tribune','view',-630,-560,'Vue sur la ligne droite.'),poi('Accueil Club','Accueil','paddock',530,-650,'Ovale du club.'),poi('Pôle Technique','Ateliers','paddock',480,-390,'Ateliers et stands.'),poi('Village MX','Paddock','paddock',430,300,'Accès motocross.'),poi('Parc Technique','Paddock','paddock',-260,530,'Cross-country.'),poi('Tribune centrale','Tribune','view',200,760,'Vue sur l’enduro et les paddocks.'),poi('Esplanade Freestyle','Zone sportive','stunt',760,-150,'Aire de figures bitumée.')]
 };
 const all=[coast,mountain,sport];
 return {all,select(id){return all.find(w=>w.id===id)||all[0]}};
})();
