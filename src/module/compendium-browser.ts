/*
 * SPDX-FileCopyrightText: 2024 Ethaks <ethaks@pm.me>
 *
 * SPDX-License-Identifier: EUPL-1.2
 */

import { getAllSpheres } from "./item-util";
import { type LocalizationKey, MODULE_ID } from "./util";

export declare class CompendiumBrowser {
  static filterClasses: (typeof BaseFilter)[];
}

export declare class BaseFilter {
  static label: LocalizationKey;
  static type: string;
  static indexField: string;

  choices: Collection<FilterChoice>;
  prepareChoices(): void;
}

export declare interface FilterChoice {
  label: string;
  key: string;
  active?: boolean;
}

export declare class CheckboxFilter extends BaseFilter {
  static getChoicesFromConfig(
    configObject: Record<string, string> | Record<string, Record<string, string>>,
  ): Collection<FilterChoice>;
}

/**
 * Adds a filter to the Feat Browser to filter by sphere.
 */
export const registerSphereFilter = () => {
  const { FeatBrowser, filters } = pf1.applications.compendiumBrowser;
  class SphereFilter extends filters.CheckboxFilter {
    static id = "pf1spheres";
    static label = "PF1SPHERES.SpherePlural";
    static type = "feat";
    static indexField = "flags." + MODULE_ID + ".sphere";

    override prepareChoices() {
      this.choices = SphereFilter.getChoicesFromConfig(getAllSpheres());
    }
  }
  FeatBrowser.filterClasses.push(SphereFilter);
};
