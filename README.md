# Spheres for Pathfinder 1e · Foundry 14

Community port of [Ethaks and Xavion’s pf1spheres](https://github.com/Ethaks/pf1spheres) for Foundry **14.371** and Pathfinder 1e **12.1**. This fork keeps the `pf1spheres` ID, flag names, six original compendiums and their document IDs. It does not migrate world data.

## Install

Back up your world and any local edits to the module first. The fork shares its ID with the original, so install only one copy. In Setup → Add-on Modules → Install Module, use this manifest.

```
https://github.com/sefaction/pf1spheres/releases/latest/download/module.json
```

If Setup reports that the original is already installed, back up its folder, remove the old module from Setup and install the fork with this URL. Confirm version 0.10.0 or later. Enable Spheres for Pathfinder 1e in a disposable PF1 world first. Enable Additional Spheres Content afterward if desired.

## Check a character

1. Use the standard PF1 character or full NPC sheet. In Class → Details choose a caster progression. A fifth-level mid-caster should have CL 3, MSB 5 and MSD 16.
2. On Spheres choose a casting ability. With a +4 modifier, concentration should be +9. Roll MSB and concentration. Set practitioner and operative abilities here too.
3. Add a magic or combat talent. In its Details choose a sphere. Check that excluding it changes the count and disabling it removes its contribution. Reopen the sheet and reload the world to check saved flags.
4. Compare a duplicate of an existing character before switching your campaign. Test linked references and any other sheet modules separately.

**Scope.** Standard full sheets only. Open existing Spell Pool, Spell Points or Martial Focus features from the tab to manage them. Configured uses are displayed when available. Descriptive compendium entries still need manual setup. This release does not automate spending or recovery. Automated tests cover derived statistics and sheet registration. A licensed world smoke test remains necessary.

## Build and test

Use Node 24 and Python 3. The build checks the SHA-256 of the upstream 0.9.0 archive and copies only its compiled packs. It transpiles the runtime from this checkout. Supply the upstream ZIP path as the second argument for an offline build.

```sh
node tools/build-v14.mjs
node --test test/v14.test.mjs
PF1_MAP=/path/to/pf1/pf1.mjs.map node --test test/v14.test.mjs
```

The optional last run uses the exact PF1 12.1 release source map to exercise target dispatch, sorting and applying changes. It checks the map digest before loading those functions. Document storage, rolls and Foundry events are simulated. GitHub Actions publishes the tested ZIP and manifest after an approved merge into this fork’s `master` branch. See [the development and release guide](https://github.com/sefaction/pf1spheres/blob/master/CONTRIBUTING.md) for version preparation, checks and recovery. The older Vite development setup and pre-14 tests are retained for upstream reference.

## Legal

The software component of this system is licensed primarily under the EUPL v. 1.2.
REUSE is used to specify licenses for individual files in the form of headers or `.license` files, or in `.reuse/dep5`.
The rules and game content is distributed under the terms of the Open Gaming License v1.0a.
The terms of the [Foundry Virtual Tabletop End User License Agreement](https://foundryvtt.com/article/license/) apply.

This system uses trademarks and/or copyrights owned by Paizo Inc., which are used under [Paizo's Community Use Policy](https://paizo.com/community/communityuse).
We are expressly prohibited from charging you to use or access this content.
This module is not published, endorsed, or specifically approved by Paizo Inc.
For more information about Paizo's Community Use Policy, please visit [paizo.com/communityuse](https://paizo.com/communityuse).
For more information about Paizo Inc. and Paizo products, please visit [paizo.com](https://paizo.com).
