/*
 * SPDX-FileCopyrightText: 2022 Ethaks <ethaks@pm.me>
 *
 * SPDX-License-Identifier: EUPL-1.2
 */
/**
 * The main entry point for the PF1 Spheres module.
 * The exports of this module are available globally under the `pf1s` namespace, e.g. `pf1s.config`.
 *
 * @module pf1s
 */

// Import TypeScript modules
import { registerSettings } from "./settings";

import { installSheets, onItemSheetRender, onActorSheetRender, onChangeEditorRender } from "./sheets.mjs";
import { onActorBasePreparation } from "./actor";
import { localizeChanges, onAddDefaultChanges, onGetChangeFlat, registerChanges } from "./changes";
import { MODULE_ID, getGame } from "./util";
import type { PF1ModuleData } from "./common-data";

import { initializeModuleIntegrations } from "./integrations";
import { PF1CONFIG_EXTRA } from "./config-extra";

// API
import * as PF1S from "./config";
import { registerSphereFilter } from "./compendium-browser";


export { PF1S as config };

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Hooks {
    interface StaticCallbacks {
      "pf1.register.Conditions": (registry: Registry, model: unknown) => void;
      /**
       * A hook event that fires after the module's base config has been initialised.
       * This does _not_ include derived config values (i.e. sphere-specific CL/BAB change targets).
       * Modules wishing to add spheres should do so here,
       * as the modules registers its Changes with the system _afterwards_.
       *
       * @group Initialization
       * @param config - The {@link pf1s.config config} object also available globally via `CONFIG.PF1SPHERES`
       * @remarks This is called by {@link Hooks.callAll}
       */
      pf1spheresConfig: (config: typeof pf1s.config) => void;

      /**
       * A hook event that fires after the module's {@link Hooks.StaticCallbacks["init"] init} hook has been called.
       * At this point, all of the module's config is available.
       *
       * @group Initialization
       * @remarks This is called by {@link Hooks.callAll}
       */
      pf1spheresPostInit: () => void;
    }
  }

  // eslint-disable-next-line
  var pf1s: {
    config: typeof PF1S;
  };
}

globalThis.pf1s = {
  config: { ...PF1S },
};

// Initialize module
Hooks.once("init", () => {
  console.log("pf1spheres | Initializing pf1spheres");
  // Register custom module settings
  registerSettings();

  installSheets();

  initializeModuleIntegrations();

  // Make own config available via shortcut
  CONFIG.PF1SPHERES = pf1s.config;

  // Merge additions to the system's config
  for (const [key, entries] of Object.entries(PF1CONFIG_EXTRA)) {
    Object.assign(pf1.config[key] ??= {}, entries);
  }

  // Call hooks once base config has been initialised
  Hooks.callAll("pf1spheresConfig", pf1s.config);

  // Register changes
  registerChanges();

  registerSphereFilter();

  pf1.config.sheetSections.features.magicTalent = {
    label: "PF1SPHERES.MagicTalentPlural",
    interface: { create: true, actions: true, types: true },
    filters: [{ type: "feat", subTypes: ["magicTalent"] }],
    create: { type: "feat", system: { subType: "magicTalent" } },
    sort: 2_600,
  };
  pf1.config.sheetSections.features.combatTalent = {
    label: "PF1SPHERES.CombatTalentPlural",
    interface: { create: true, actions: true, types: true },
    filters: [{ type: "feat", subTypes: ["combatTalent"] }],
    create: { type: "feat", system: { subType: "combatTalent" } },
    sort: 2_400,
  };
  pf1.config.sheetSections.features.skillTalent = {
    label: "PF1SPHERES.SkillTalentPlural",
    interface: { create: true, actions: true, types: true },
    filters: [{ type: "feat", subTypes: ["skillTalent"] }],
    create: { type: "feat", system: { subType: "skillTalent" } },
    sort: 2_600,
  };

  // Call hooks after derived config has been initialised
  Hooks.callAll("pf1spheresPostInit");
});

Hooks.on("pf1.register.Conditions", (registry, _model) => {
  registry.register(MODULE_ID, "battered", {
    name: "PF1SPHERES.Battered",
    texture: "modules/pf1spheres/assets/icons/battered.png",
    journal:
      "Compendium.pf1spheres.rules.JournalEntry.7w1QY2Ta5P5wv8RT.JournalEntryPage.7gQkrcn5c8cn5nXk",
    mechanics: {
      changes: [{ formula: -2, target: "cmd", type: "untyped" }],
    },
  });
});

// Setup module
Hooks.once("i18nInit", () => {
  // Localise config
  const toLocalize = ["progression", "magicSpheres", "combatSpheres", "skillSpheres"] as const;
  const toSort = ["magicSpheres", "combatSpheres", "skillSpheres"] as const;

  const game = getGame();
  const localizeObject = (
    obj: Record<string, string | { label: string }>,
    sort = false,
  ): Record<string, string | { label: string }> => {
    const localized = Object.entries(obj).map(([key, value]) => {
      let newValue;
      if (typeof value === "object" && value.label != null)
        newValue = { ...value, label: game.i18n.localize(value.label) };
      else if (typeof value === "string") newValue = game.i18n.localize(value);
      return [key, newValue];
    });
    if (sort)
      localized.sort((a, b) => {
        const labelA =
          typeof a[1] === "object" && a[1].label != null ? a[1].label : (a[1] as string);
        const labelB =
          typeof b[1] === "object" && b[1].label != null ? b[1].label : (b[1] as string);
        return labelA.localeCompare(labelB);
      });
    return Object.fromEntries(localized);
  };

  // Replace every localisable object with a localised version
  for (const o of toLocalize) {
    // @ts-expect-error Ignore as const definition of config, strings get replaced in-place
    pf1s.config[o] = localizeObject(pf1s.config[o], toSort.includes(o));
  }

  // Apply special localisation to cl/bab buff targets
  localizeChanges();
});

Hooks.once("setup", () => {
  // Enable API
  const moduleData: PF1ModuleData | undefined = getGame().modules?.get("pf1spheres");
  if (moduleData) {
    moduleData.api = {
      config: pf1s.config,
      _internal: {
        packUtils: undefined,
        devUtils: undefined,
      },
    };
  }
});

Hooks.on("renderItemSheetPF", onItemSheetRender);

Hooks.on("renderActorSheetPF", onActorSheetRender);

Hooks.on("renderChangeEditor", onChangeEditorRender);

Hooks.on("pf1.actor.prepareBaseData", onActorBasePreparation);
Hooks.on("pf1.change.defaults", onAddDefaultChanges);
Hooks.on("pf1.rollData", (actor, data) => {
  if (actor.system?.spheres) data.spheres = foundry.utils.deepClone(actor.system.spheres);
});
Hooks.on("pf1.change.targets", (target, results, { type, actor }) => {
  if (!actor.system.spheres) return;
  const paths = [];
  onGetChangeFlat(paths, target, type);
  for (const path of paths) {
    if (!results.includes(path)) results.push(path);
    // PF1 12.1 builds overrides via system.getChangeTargets, bypassing module hooks.
    // Change.applyChange skips paths lacking per-operator storage.
    if (!actor.changeOverrides || actor.changeOverrides[path]) continue;
    const slots = () => Object.fromEntries(Object.keys(pf1.config.bonusTypes)
      .map(key => [key, { value: null, sources: [] }]));
    actor.changeOverrides[path] = { add: slots(), set: slots() };
  }
});
