import {gearArt} from "./core-art.mjs";
// PHB tables 44–46. Prices in copper per unit. Missile ranges in table units.
export const catalog=[];
const add=(name,type,price,weight,data)=>catalog.push({name,type,img:gearArt[name],system:{price,weight,...data}});
const rows=source=>source.trim().split("\n").map(line=>line.split("|"));
for(const [name,stats,category="Melee",ammo="",ranges="",notes=""] of rows(`
Arquebus|50000 10 M P 15 1d10 1d10|Other||1/3 5/15/21|GM approval. Resolve special rules manually.
Battle axe|500 7 M S 7 1d8 1d8
Blowgun|500 2 L - 5 - -|Other|blowgun|2 1/2/3
Composite long bow|10000 3 L - 7 - - 2|Bow|bow|2 6/12/21|Flight arrow ranges shown. Sheaf arrow 4/8/17.
Composite short bow|7500 2 M - 6 - - 2|Bow|short|2 5/10/18
Long bow|7500 3 L - 8 - - 2|Bow|bow|2 7/14/21|Flight arrow ranges shown. Sheaf arrow 5/10/17.
Short bow|3000 2 M - 7 - - 2|Bow|short|2 5/10/15
Club|0 3 M B 4 1d6 1d3|Melee||1 1/2/3
Hand crossbow|30000 3 S - 5 - -|Crossbow|hand|1 2/4/6
Heavy crossbow|5000 14 M - 10 - - 2|Crossbow|heavy|1/2 8/16/24
Light crossbow|3500 7 M - 7 - - 2|Crossbow|light|1 6/12/18
Dagger or dirk|200 1 S P 2 1d4 1d3|Melee||2 1/2/3
Dart|50 .5 S P 2 1d3 1d2|Thrown||3 1/2/4
Footman's flail|1500 15 M B 7 1d6+1 2d4
Footman's mace|800 10 M B 7 1d6+1 1d6
Footman's pick|800 6 M P 7 1d6+1 2d4
Hand or throwing axe|100 5 M S 4 1d6 1d4|Melee||1 1/2/3
Harpoon|2000 6 L P 7 2d4 2d6|Thrown||1 1/2/3
Horseman's flail|800 5 M B 6 1d4+1 1d4+1
Horseman's mace|500 6 M B 6 1d6 1d4
Horseman's pick|700 4 M P 5 1d4+1 1d4
Javelin|50 2 M P 4 1d6 1d6|Thrown||1 2/4/6
Knife|50 .5 S P/S 2 1d3 1d2|Melee||2 1/2/3
Heavy horse lance|1500 15 L P 8 1d8+1 3d6
Light horse lance|600 5 L P 6 1d6 1d8
Jousting lance|2000 20 L P 10 1d3-1 1d2-1
Medium horse lance|1000 10 L P 7 1d6+1 2d6
Mancatcher|3000 8 L - 7 - - 2|Melee|||Special capture, resolve manually.
Morning star|1000 12 M B 7 2d4 1d6+1
Awl pike|500 12 L P 13 1d6 1d12 2
Bardiche|700 12 L S 9 2d4 2d6 2
Bec de corbin|800 10 L P/B 9 1d8 1d6 2
Bill-guisarme|700 15 L P/S 10 2d4 1d10 2
Fauchard|500 7 L P/S 8 1d6 1d8 2
Fauchard-fork|800 9 L P/S 8 1d8 1d10 2
Glaive|600 8 L S 8 1d6 1d10 2
Glaive-guisarme|1000 10 L P/S 9 2d4 2d6 2
Guisarme|500 8 L S 8 2d4 1d8 2
Guisarme-voulge|800 15 L P/S 10 2d4 2d4 2
Halberd|1000 15 L P/S 9 1d10 2d6 2
Hook fauchard|1000 8 L P/S 9 1d4 1d4 2
Lucern hammer|700 15 L P/B 9 2d4 1d6 2
Military fork|500 7 L P 7 1d8 2d4 2
Partisan|1000 8 L P 9 1d6 1d6+1 2
Ranseur|600 7 L P 8 2d4 2d4 2
Spetum|500 7 L P 8 1d6+1 2d6 2
Voulge|500 12 L S 10 2d4 2d4 2
Quarterstaff|0 4 L B 4 1d6 1d6 2
Scourge|100 2 S - 5 1d4 1d2
Sickle|60 3 S S 4 1d4+1 1d4
Sling|5 .1 S - 6 - -|Sling|sling|1 4/8/16|Stone ranges shown. Bullet 5/10/20.
Spear|80 5 M P 6 1d6 1d8|Melee||1 1/2/3
Staff sling|20 2 M - 11 - - 2|Sling|sling|2 –/3–6/9
Bastard sword (one hand)|2500 10 M S 6 1d8 1d12
Bastard sword (two hands)|2500 10 M S 8 2d4 2d8 2
Broad sword|1000 4 M S 5 2d4 1d6+1
Khopesh|1000 7 M S 9 2d4 1d6
Long sword|1500 4 M S 5 1d8 1d12|Long sword
Scimitar|1500 4 M S 5 1d8 1d8
Short sword|1000 3 S P 3 1d6 1d8|Short sword
Two-handed sword|5000 15 L S 10 1d10 3d6 2
Trident|1500 5 L P 7 1d6+1 3d4
Warhammer|200 6 M B 4 1d4+1 1d4|Melee||1 1/2/3
Whip|10 2 M - 8 1d2 1d1
`)){
 const [price,weight,size,kind,speed,sm,lg,hands]=stats.split(" ");
 add(name,"weapon",+price,+weight,{proficiency:name.replace(/ \((one hand|two hands)\)$/,""),size,kind,speed:+speed,damageRoll:sm==="-"?"":sm,damageLarge:lg==="-"?"":lg,twoHands:hands==="2",category,ammo,ranges,notes});
}
for(const [name,price,quantity,ammo,damageRoll,damageLarge] of rows(`
Barbed dart|10|1|blowgun|1d3|1d2
Needle|2|1|blowgun|1d1|1d1
Flight arrow|2.5|12|bow short|1d6|1d6
Sheaf arrow|5|6|bow|1d8|1d8
Hand quarrel|100|1|hand|1d3|1d2
Heavy quarrel|20|1|heavy|1d4+1|1d6+1
Light quarrel|10|1|light|1d4|1d4
Sling bullet|1|1|sling|1d4+1|1d6+1
Sling stone|0|1|sling|1d4|1d4
`))add(name,"equipment",+price,ammo==="sling"?.5:.1,{quantity:+quantity,ammo,damageRoll,damageLarge,kind:ammo==="sling"?"B":"P",size:"S"});
for(const [name,price,weight,ac,category="Heavier"] of rows(`
Banded mail|20000|35|4
Brigandine|12000|35|6
Bronze plate mail|40000|45|4
Chain mail|7500|40|5|Chain (Bard)
Field plate|200000|60|2
Full plate|400000|70|1
Hide|1500|30|6
Leather|500|15|8|Leather
Padded|400|10|8|Padded / studded
Plate mail|60000|50|3
Ring mail|10000|30|7
Scale mail|12000|40|6
Splint mail|8000|40|4
Studded leather|2000|25|7|Padded / studded
`))add(name,"armor",+price,+weight,{armorValue:+ac,category,notes:name==="Full plate"?"4,000–10,000 gp. Adjust price to match fit.":""});
for(const [shield,price,weight] of [["Body",1000,15],["Buckler",100,3],["Medium",700,10],["Small",300,5]])
 add(shield==="Buckler"?shield:shield+" shield","armor",price,weight,{shield,armorValue:1,notes:({Buckler:"One chosen attack per round.",Small:"Two chosen frontal attacks per round.",Body:"Extra point against missiles."})[shield]??""});
add("Great helm","equipment",3000,10,{});
add("Basinet","equipment",800,5,{});

export function totals(items){
 let weight=0,price=0;
 for(const {type,system:s} of items)if(["armor","weapon","equipment"].includes(type)){
  weight+=s.weight*s.quantity;
  price+=(s.price||0)*s.quantity;
 }
 return {weight:+weight.toFixed(2),gp:+(price/100).toFixed(3)};
}

add("Holy water (flask)","equipment",2500,1,{kind:"holy-water",quantity:1});

for(const [name,kind,price,weight] of [
 ["Torch","torch",1,1],["Hooded lantern","hooded",700,2],["Bullseye lantern","bullseye",1200,3],
 ["Beacon lantern","beacon",15000,50],["Lamp oil (flask)","lamp-oil",6,1]
])add(name,"equipment",price,weight,{kind,quantity:1});

// Optional equipment wear house rule. One unit pays for one proficiency attempt.
add("Repair supplies","equipment",10,0.25,{kind:"repair-supplies",quantity:1});
