import {registerSpellShortcuts} from "./spell-shortcuts.mjs";
import {registerShortcuts} from "./attack-shortcuts.mjs";
import {registerArtUpgrade} from "./art-upgrade.mjs";
import {registerEquipment} from "./equipment-library.mjs";
import {registerSpellLibrary} from "./spell-library.mjs";
import {registerCombatLog} from "./combat-log.mjs";
import {registerBattle} from "./battle.mjs";
import {registerBestiary} from "./bestiary.mjs";
import {registerMagicLibrary} from "./magic-library.mjs";
import {registerRelics} from "./relics.mjs";
import {registerIntelligent} from "./intelligent.mjs";
import {registerRecharge} from "./recharge.mjs";
import {registerCreation} from "./creation.mjs";
import {registerResearch} from "./research.mjs";
import {registerScribing} from "./scribing.mjs";
import {registerBrewing} from "./brewing.mjs";
import {registerCrafting} from "./crafting.mjs";
import {registerDurability} from "./durability.mjs";
import {linkSaveCard} from "./history.mjs";
import {registerItemSaves} from "./item-saves.mjs";
import {registerGear} from "./enchanted-gear.mjs";
import {registerShop} from "./shops.mjs";
import {registerSky} from "./sky.mjs";
import {registerWeather} from "./weather.mjs";
import {registerMounts} from "./mounts.mjs";
import {features} from "./traits.mjs";
import {registerIllness} from "./afflictions.mjs";
import {publishSaves} from "./area-saves.mjs";
import {isDead,woundView} from "./dying.mjs";
import {registerLights} from "./lights.mjs";
import {registerExploration} from "./exploration.mjs";
import {registerCompanions} from "./companions.mjs";
import {registerTurning} from "./turning.mjs";
import {registerMagicItems} from "./magic-items.mjs";
import {types as damageTypes,elements} from "./damage.mjs";
import {registerCasting} from "./casting.mjs";
import {registerBattlefield} from "./battlefield.mjs";
import {dispatch,opportunityAttack,setSheetHP,adjust,illnessSave,blocked,trapHit} from "./play.mjs";
import {registerCriticals} from "./criticals.mjs";
import {registerConditions} from "./condition-panel.mjs";
import {conditions} from "./conditions.mjs";
import {registerMonsterHP} from "./monster.mjs";
import {registerBleeding,registerPlayerSaves} from "./play.mjs";
import {registerRules} from "./automation.mjs";
import {registerParty} from "./party.mjs";
import {prepareLoad,registerLoad} from "./load.mjs";
import {hpMaximum} from "./abilities.mjs";
import {initiativeConfig} from "./spells.mjs";
import {equip,GearSheet,initiativeSpeed,equipmentAC} from "./items.mjs";
import {NativeSheet,saveBonus} from "./sheet.mjs";
const fields = foundry.data.fields;

const integer = (initial = 0, { min, max } = {}) => new fields.NumberField({
  initial, integer: true, required: true, ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max })
});

const text = (initial = "") => new fields.StringField({ initial, required: true });

/** A declarative rule attached to a race, class, ability, spell, or item. */
const ruleElement = () => new fields.SchemaField({
  key: text("rule"),
  kind: text("modifier"),
  target: text(""),
  mode: text("add"),
  value: new fields.NumberField({ initial: 0, required: true }),
  chance: new fields.NumberField({ initial: 0, min: 0, max: 100, required: true }),
  predicate: text(""),
  timing: text("always"),
  label: text("")
});

const requirement = () => new fields.SchemaField({
  key: text("race"),
  operator: text("equals"),
  value: text("")
});

class AdndCharacterData extends foundry.abstract.TypeDataModel {
  prepareDerivedData() {
    super.prepareDerivedData();
    if(this.parent)prepareLoad(this.parent);
    this.combat.weaponSpeed=initiativeSpeed(this.parent,this.training.transformed);
    this.abilities.constitution.value-=this.training.conLoss;
    if(this.training.hitDiceLog.trim()){
      try { this.resources.hitPoints.max=hpMaximum(this); }
      catch { /* Retain the manually entered maximum for invalid imported data. */ }
    }
  }
  static defineSchema() {
    const ability = () => new fields.SchemaField({
      value: integer(10, { min: 1 }),
      temporary: integer(0)
    });
    return {
      proficiencies:new fields.SchemaField({
        weapons:new fields.ArrayField(text(),{initial:[]}),specialty:text(),additionalSpecialties:new fields.ArrayField(text(),{initial:[]}),
        nonweapon:new fields.ArrayField(new fields.SchemaField({name:text(),detail:text(),rank:integer(0,{min:0})}),{initial:[]})
      }),
      training: new fields.SchemaField({
        magicResistance:integer(0,{min:0,max:100}),lowerMR:new fields.BooleanField({initial:false}),immuneThrough:integer(0,{min:0,max:9}),spellImmunities:text(),
        exposureLoss:integer(0,{min:0}),size:text("M"),criticalBody:text("Auto"),
        transformed:new fields.BooleanField({initial:false}),attack:integer(),save:integer(),damage:integer(),protection:integer(),morale:integer(10),reaction:integer(),
        hd:new fields.NumberField({initial:0,min:0,required:true}),hdBonus:integer(),
        exceptional:integer(0,{min:0,max:100}),hitDiceLog:text(),fixedHP:integer(0),
        energyLoss:new fields.ArrayField(new fields.ObjectField(),{initial:[]}),
        initialCon:integer(0,{min:0,max:25}),revived:integer(0,{min:0}),conLoss:integer(0,{min:0}),
        failedRevival:new fields.BooleanField({initial:false}),bedDays:integer(0,{min:0}),
        magicalYears:integer(0,{min:0}),weekly:integer(),reactionRound:text(),reactions:integer(),naturalReach:integer(5,{min:0}),round:text(),strikes:integer(),aprCombat:text(),aprRound:integer(),aprOffset:integer(),song:text(),
        intent:new fields.BooleanField({initial:false}),
        formAttacks:integer(1,{min:1}),formDamage:text("1d6"),
        spentPSP:integer(0,{min:0}),stout:integer(-1),armor:text("Leather"),enemy:text(),creature:text(),summoned:text("No"),
        used:new fields.ArrayField(text(),{initial:[]}),
        ...Object.fromEntries(Array.from({length:8},(_,i)=>["p"+i,integer(0,{min:0})]))
      }),
      magic: new fields.SchemaField({
        focus:text(),silenced:new fields.BooleanField({initial:false}),bound:new fields.BooleanField({initial:false}),missingMaterials:new fields.BooleanField({initial:false}),
        rested: new fields.BooleanField({initial:false}),
        open: new fields.BooleanField({initial:false}),
        research:new fields.ArrayField(new fields.SchemaField({
          id:text(),name:text(),kind:text(),description:text(),level:integer(1,{min:1,max:9}),school:integer(-1,{min:-1,max:8}),complete:new fields.BooleanField({initial:false})
        }),{initial:[]}),
        schools:new fields.ArrayField(text(),{initial:[]}),
        known: new fields.ArrayField(text(),{initial:[]}),
        prepared: new fields.ArrayField(text(),{initial:[]})
      }),
      identity: new fields.SchemaField({
        className: text(""), race: text(""), alignment: text(""),
        classItemId: text(""), raceItemId: text(""),
        level: integer(1, { min: 0 }), experience: integer(0), rankApproval:integer(0),
        dual:new fields.BooleanField({initial:false}),hpCarry:integer(),priorDice:text(),priorFixed:integer(),
        paths:new fields.ArrayField(new fields.SchemaField({
          name:text(),level:integer(1,{min:1,max:20}),xp:integer(0,{min:0}),approval:integer()
        }),{initial:[]})
      }),
      abilities: new fields.SchemaField({
        strength: ability(), dexterity: ability(), constitution: ability(),
        intelligence: ability(), wisdom: ability(), charisma: ability()
      }),
      combat: new fields.SchemaField({
        thac0: integer(20), armorClass: integer(10), initiativeModifier: integer(0), weaponSpeed:integer(),loadHit:integer(),loadAC:integer(),
        saves: new fields.SchemaField({
          paralyzation: integer(), rod: integer(), petrification: integer(),
          breath: integer(), spell: integer()
        })
      }),
      resources: new fields.SchemaField({
        hitPoints: new fields.SchemaField({ value: integer(), max: integer(), temporary: integer() }),
        bodyWeight: integer(0,{min:0}),movement: integer(12,{min:0}),autoMove:new fields.BooleanField({initial:true}),
        clothed:new fields.BooleanField({initial:true}),
        coins:new fields.SchemaField(Object.fromEntries(["cp","sp","ep","gp","pp"].map(k=>[k,integer(0,{min:0})])))
      }),
      details: new fields.SchemaField({ notes: text(), biography: new fields.HTMLField({ initial: "" }) })
    };
  }
}

class AdndNpcData extends AdndCharacterData {
 static defineSchema(){
  return {...super.defineSchema(),monster:new fields.SchemaField({
   xp:integer(0,{min:0}),xpAdjustment:integer(0,{min:0,max:100}),
   regen:integer(0,{min:0,max:9999}),moraleAt:integer(0,{min:0,max:100}),rout:text(),tickCombat:text(),tickRound:integer(),wasLow:new fields.BooleanField({initial:false}),
   turnAs:text(),holyLoss:integer(0,{min:0}),holyImmune:new fields.BooleanField({initial:false}),
   silverBypass:new fields.BooleanField({initial:false}),silverHalf:new fields.BooleanField({initial:false}),
   trollRegen:new fields.BooleanField({initial:false}),woundedCombat:text(),woundedRound:integer(),
   minimumMagic:integer(0,{min:0,max:10}),naturalMagic:integer(0,{min:0,max:10}),
   damageRates:new fields.SchemaField(Object.fromEntries(Object.keys(damageTypes).map(k=>[k,integer(100,{min:0,max:200})]))),breathType:text(),
   immuneB:new fields.BooleanField({initial:false}),immuneP:new fields.BooleanField({initial:false}),immuneS:new fields.BooleanField({initial:false}),
   breathEnabled:new fields.BooleanField({initial:false}),breathShape:text("cone"),breathLength:integer(30,{min:1,max:1000}),breathWidth:integer(10,{min:1,max:500}),breathDamage:text("6d6"),breathSave:integer(0,{min:-99,max:99}),
   bloodless:new fields.BooleanField({initial:false}),ignoreInjury:new fields.BooleanField({initial:false}),
   overrideXP:new fields.BooleanField({initial:false}),rollOnDrop:new fields.BooleanField({initial:false}),
   attacks:new fields.ArrayField(new fields.SchemaField({
    durationRoll:text(),durationTurns:new fields.BooleanField({initial:false}),
    poisonDamage:text("0"),allowSave:new fields.BooleanField({initial:true}),drain:integer(1,{min:1,max:25}),criticalKind:text(),criticalSize:text(),effect:text(),rounds:integer(1,{min:0,max:9999}),saveMod:integer(0,{min:-99,max:99}),
    name:text("Natural attack"),speed:text(),damage:text("1d6"),count:integer(1,{min:1,max:12}),bonus:integer(0,{min:-50,max:50})
   }),{initial:[]}),special:text(),
   climate:text(),frequency:text(),organization:text(),activity:text(),diet:text(),intelligence:text(),treasure:text(),
   appearing:text(),movementModes:text(),sizeDetail:text(),moraleClass:text(),source:text(),reference:text(),variant:text(),
   description:text(),combatNotes:text(),society:text(),ecology:text(),specialAttacks:text(),specialDefenses:text(),
   resistance:integer(0,{min:0,max:100}),
   immunities:new fields.SchemaField(Object.fromEntries(Object.keys(conditions).map(k=>[k,new fields.BooleanField({initial:false})])))
  })};
 }
}

class AdndItemData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      durability:integer(10,{min:0,max:10}),equipBonuses:text(),relicId:text(),mindId:text(),secretId:text(),scribeId:text(),inscription:text(),identifyClues:text(),power:text(),cursed:new fields.BooleanField({initial:false}),
      charges:integer(0,{min:0,max:9999}),chargeMax:integer(0,{min:0,max:9999}),chargeCost:integer(1,{min:1,max:9999}),
      elements:new fields.SchemaField(Object.fromEntries(elements.map(k=>[k,text()]))),
      elementsActive:new fields.BooleanField({initial:true}),
      description: new fields.HTMLField({ initial: "" }),
      price:new fields.NumberField({initial:0,min:0,required:true}),size:text(),kind:text(),proficiency:text(),silvered:new fields.BooleanField({initial:false}),magicBonus:integer(0,{min:0}),speed:integer(0,{min:0}),
      underwater:new fields.BooleanField({initial:false}),reach:integer(0,{min:0}),ranges:text(),ammo:text(),shield:text(),damageLarge:text(),twoHands:new fields.BooleanField({initial:false}),
      strBow:new fields.BooleanField({initial:false}),category:text(),notes:text(),damageRoll:text("1d6"),armorValue:integer(10),attackBonus:integer(),damageBonus:integer(),
      quantity: integer(1, { min: 0 }),
      weight: new fields.NumberField({ initial: 0, required: true, min:0 }),
      bag:text(),ground:new fields.BooleanField({initial:false}),magicArmor:new fields.BooleanField({initial:false}),
      capacity:new fields.NumberField({initial:0,required:true,min:0}),
      equipped: new fields.BooleanField({ initial: false }),
      requirements: new fields.ArrayField(requirement(), { initial: [] }),
      rules: new fields.ArrayField(ruleElement(), { initial: [] }),
      actions: new fields.ArrayField(new fields.SchemaField({
        label: text("Action"), formula: text("1d20"), trait: text("")
      }), { initial: [] })
    };
  }
}

/** Shared rule queries used by sheets, roll handlers, and item-selection UI. */
const RuleEngine = {
  rulesFor(actor, { kind, target } = {}) {
    const rules = [];
    for (const item of actor?.items ?? []) {
      if (item.type==="race" && item.id!==actor.system.identity.raceItemId) continue;
      if (item.type==="class" && item.id!==actor.system.identity.classItemId) continue;
      if (["armor","weapon","equipment"].includes(item.type) && !item.system.equipped) continue;
      if (item.type==="spell") continue;
      for (const rule of item.system.rules ?? []) {
        if (rule.predicate || !["always","target"].includes(rule.timing)) continue;
        if (kind && rule.kind !== kind) continue;
        if (target && rule.target !== target) continue;
        rules.push({ ...rule, sourceId: item.id, sourceName: item.name });
      }
    }
    return rules;
  },

  meetsRequirements(actor, requirements = []) {
    return requirements.every((requirement) => {
      const actual = this.readActorValue(actor, requirement.key);
      switch (requirement.operator) {
        case "equals": return String(actual ?? "").toLowerCase() === requirement.value.toLowerCase();
        case "notEquals": return String(actual ?? "").toLowerCase() !== requirement.value.toLowerCase();
        case "atLeast": return Number(actual) >= Number(requirement.value);
        case "atMost": return Number(actual) <= Number(requirement.value);
        default: return false;
      }
    });
  },

  eligibleClasses(actor, classes) {
    return classes.filter((item) => item.type === "class" && this.meetsRequirements(actor, item.system.requirements));
  },

  /** Rolls percentile resistance rules matching a spell/action trait. */
  async checkResistance(actor, target) {
    const rule = this.rulesFor(actor, { kind: "resistance", target })
      .sort((a, b) => (b.chance||b.value) - (a.chance||a.value))[0];
    if (!rule) return { resisted: false, applicable: false, target };
    const roll = await (new Roll("1d100")).evaluate();
    const chance = Number(rule.chance || rule.value || 0);
    const resisted = roll.total <= chance;
    return {
      applicable: true, resisted, target, chance, total: roll.total,
      sourceId: rule.sourceId, sourceName: rule.sourceName, roll
    };
  },

  readActorValue(actor, key) {
    if (!actor || !key) return undefined;
    return key.split(".").reduce((value, part) => value?.[part], actor.system);
  }
};

Hooks.once("init", () => {
  Hooks.on("preUpdateActor",(a,patch)=>{
   if(!game.user.isGM&&["magic.research","training.magicResistance","training.immuneThrough","training.spellImmunities","monster.resistance"].some(k=>("system."+k) in patch||foundry.utils.getProperty(patch,"system."+k)!==undefined))return false;
   const hp=a.system.resources?.hitPoints,loss=a.system.training?.exposureLoss;
   const value=patch.system?.resources?.hitPoints?.value;
   if(!loss||!hp||!Number.isFinite(value)||value<=hp.value||patch.system?.training?.exposureLoss!==undefined)return;
   const cap=Math.max(0,hp.max-value-(patch.system?.monster?.holyLoss??a.system.monster?.holyLoss??0));
   if(loss>cap)(patch.system.training??={}).exposureLoss=cap;
  });
  registerShortcuts(dispatch);
  registerSpellShortcuts();
  registerCompanions();
  registerTurning();
  registerItemSaves(linkSaveCard);
  registerMagicItems({equip,dispatch,adjust,isDead,blocked,illnessSave,publishSaves});
  registerGear();
  registerLights();
  registerExploration();
  registerIllness({adjust,isDead});
  registerCombatLog();
  registerBattle();
  registerParty({features,blocked,trapHit,illnessSave,publishSaves,isDead,woundView,equipmentAC,setSheetHP});
  registerRules();
  registerCasting();
  registerPlayerSaves();
  registerBleeding();
  registerConditions();
  registerCriticals();
  registerWeather();
  registerSky();
  registerDurability();
  registerCrafting(blocked);
  registerBrewing(blocked);
  registerScribing(blocked);
  registerResearch(blocked);
  registerCreation(blocked);
  registerRecharge(blocked,saveBonus);
  registerIntelligent();
  registerRelics();
  registerMagicLibrary();
  registerArtUpgrade();
  registerSpellLibrary();
  registerEquipment();
  registerBestiary();
  registerShop();
  registerBattlefield(opportunityAttack);
  registerMounts();
  registerMonsterHP();
  initiativeConfig();
  if(!CONFIG.statusEffects.some(s=>s.id==="petrified"))CONFIG.statusEffects.push({id:"petrified",name:"Petrified",img:"icons/svg/statue.svg"});
  registerLoad();
  game.settings.register("adnd2e-native","intLimit",{name:"Optional INT spellbook limit",hint:"Use PHB Table 4 when learning spells. Existing spells are retained.",scope:"world",config:true,type:Boolean,default:false});
  CONFIG.Actor.dataModels.character = AdndCharacterData;
  CONFIG.Actor.dataModels.npc = AdndNpcData;
  for (const type of ["weapon", "armor", "equipment", "spell", "class", "race", "ability", "skill"]) {
    CONFIG.Item.dataModels[type] = AdndItemData;
  }
  foundry.applications.apps.DocumentSheetConfig.registerSheet(CONFIG.Actor.documentClass,"adnd2e-native",NativeSheet,{types:["character","npc"],makeDefault:true,label:"AD&D 2e • Character Record"});
  foundry.applications.apps.DocumentSheetConfig.registerSheet(CONFIG.Item.documentClass,"adnd2e-native",GearSheet,{types:["armor","weapon","equipment","ability","skill","class","race","spell"],makeDefault:true,label:"AD&D 2e • Item"});
  globalThis.ADND2E = Object.freeze({ RuleEngine });
  console.info("AD&D 2e Native | Data models and rule engine registered.");
});
