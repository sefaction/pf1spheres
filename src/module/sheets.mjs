// SPDX-License-Identifier: EUPL-1.2
// Native PF1 12.1 character and item sheets. Never touch limited-view sheet parts.
const kinds = { magicTalent: "magicSpheres", combatTalent: "combatSpheres", skillTalent: "skillSpheres" };
const tr = key => game.i18n.localize("PF1SPHERES." + key);
const open = new WeakMap();

export function installSheets() {
  const { CharacterSheetPF, NPCSheetPF } = pf1.applications.actor;
  for (const sheet of [CharacterSheetPF, NPCSheetPF]) {
    const primary = sheet.TABS.primary;
    if (primary.tabs.some(t => t.id === "spheres")) continue;
    // Subclasses inherit the same tab list. Copy it so other PF1 sheet types stay unchanged.
    const tabs = [...primary.tabs];
    tabs.splice(tabs.findIndex(t => t.id === "feats") + 1, 0,
      { id: "spheres", label: "PF1SPHERES.SpherePlural" });
    sheet.TABS = { ...sheet.TABS, primary: { ...primary, tabs } };
    sheet.PARTS = { ...sheet.PARTS, spheres: {
      template: "modules/pf1spheres/templates/spheres-v14.hbs", scrollable: [""],
    } };
  }
}

function node(tag, cls, text) {
  const el = document.createElement(tag);
  el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}

function button(text, action, title = text) {
  const b = node("button", "pf1s-button", text);
  b.type = "button";
  b.title = title;
  b.addEventListener("click", async event => {
    event.preventDefault();
    event.stopPropagation();
    b.disabled = true;
    try { await action(event); }
    catch (err) { console.error("pf1spheres", err); ui.notifications.error(err.message); }
    finally { b.disabled = false; }
  });
  return b;
}

function field(doc, key, label, options, editable) {
  const row = node("label", "form-group pf1s-field");
  const input = node(options ? "select" : "input", "");
  const value = doc.flags.pf1spheres?.[key];
  if (options) {
    input.add(new Option("—", ""));
    for (const [id, option] of Object.entries(options)) input.add(new Option(option.label ?? option, id));
    input.value = value ?? "";
  } else {
    input.type = "checkbox";
    input.checked = value === true;
  }
  input.disabled = !editable;
  // Keep module flags out of PF1's own form payload, including on partial re-renders.
  input.dataset.pf1sFlag = key;
  input.addEventListener("change", async event => {
    event.stopPropagation();
    if (!editable || !doc.isOwner) return;
    input.disabled = true;
    try { await doc.setFlag("pf1spheres", key, options ? input.value : input.checked); }
    catch (err) {
      if (options) input.value = value ?? "";
      else input.checked = value === true;
      ui.notifications.error(err.message);
    } finally { input.disabled = false; }
  });
  row.append(node("span", "", label), input);
  return row;
}

export function onItemSheetRender(app, root) {
  const item = app.item ?? app.document;
  if (!item || app.limited) return;
  const details = root.querySelector('[data-tab="details"].tab');
  if (!details) return;
  details.querySelectorAll(".pf1s-field").forEach(e => e.remove());
  const anchor = details.querySelector('[name="system.subType"]')?.closest(".form-group");
  const editable = app.isEditable && item.isOwner;
  if (item.type === "class") {
    const select = field(item, "casterProgression", tr("CasterProgression"), pf1s.config.progression, editable);
    const casting = details.querySelector(".spellcasting-type");
    if (casting) casting.before(select);
    else if (anchor) anchor.after(select);
    else details.prepend(select);
  }
  const kind = kinds[item.system.subType];
  if (item.type === "feat" && kind && anchor) {
    anchor.after(field(item, "sphere", tr("Sphere"), pf1s.config[kind], editable),
      field(item, "countExcluded", tr("CountExclude"), null, editable));
  }
}

export function onChangeEditorRender(app, root) {
  if (!app.change?.target?.startsWith("spherecl")) {
    root.querySelector('select.change-type option[value="sphereCLCap"]')?.remove();
  }
}

async function showRules(uuid) {
  const page = await fromUuid(uuid);
  if (!page) return ui.notifications.warn("Sphere rules could not be loaded.");
  if (page.documentName === "JournalEntryPage") {
    return page.parent.sheet.render({ force: true, pageId: page.id });
  }
  return page.sheet.render({ force: true });
}

export function onActorSheetRender(app, root) {
  const actor = app.actor;
  const panel = root.querySelector(".tab.pf1s-panel");
  const data = actor?.system.spheres;
  if (!panel || !data || app.limited) return;
  const scroll = panel.scrollTop;
  panel.replaceChildren();
  const editable = app.isEditable && actor.isOwner;
  const stats = node("div", "pf1s-stats");
  for (const [name, key, score, roll] of [
    [tr("CL"), "cl", data.cl.total], [tr("MSB"), "msb", data.msb.total, "rollMsb"],
    [tr("Concentration"), "concentration", data.concentration.total, "rollConcentration"],
    [tr("MSD"), "msd", data.msd.total], ["BAB", null, actor.system.attributes.bab.total],
  ]) {
    const title = key ? "@spheres." + key + ".total" : "@attributes.bab.total";
    const box = roll && actor.isOwner ? button(name, () => actor.spheres[roll](), title) : node("div", "", name);
    box.title = title;
    box.append(node("strong", "", score));
    stats.append(box);
  }
  panel.append(stats);
  const settings = node("div", "pf1s-abilities");
  for (const [key, abbrev] of [["CastingAbility", "cam"], ["PractitionerAbility", "pam"], ["OperativeAbility", "oam"]]) {
    settings.append(field(actor, key[0].toLowerCase() + key.slice(1), tr(key) + " (" + data[abbrev] + ")", pf1.config.abilities, editable));
  }
  panel.append(settings);
  const groups = new Map();
  const resources = node("div", "pf1s-resources");
  for (const item of actor.items) {
    if (/^(spell pool|spell points|martial focus)\b/i.test(item.name) && item.type === "feat") {
      const value = item.maxCharges > 0 ? " · " + item.charges + "/" + item.maxCharges : "";
      resources.append(button(item.name + value, () => item.sheet.render({ force: true })));
    }
    const kind = kinds[item.system.subType];
    if (item.type !== "feat" || !kind) continue;
    const id = item.flags.pf1spheres?.sphere;
    const sphere = Object.hasOwn(pf1s.config[kind], id) ? pf1s.config[kind][id] : null;
    const group = kind + "." + (sphere ? id : "");
    if (!groups.has(group)) groups.set(group, { id, sphere, key: item.system.subType, items: [] });
    groups.get(group).items.push(item);
  }
  if (resources.childElementCount) panel.append(resources);
  if (!groups.size) panel.append(node("p", "hint", "Add a talent from the Spheres compendiums, or select a talent type on a feature’s Details tab."));
  if (!open.has(app)) open.set(app, new Map());
  const expanded = open.get(app);
  for (const [group, { id, sphere, key, items }] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
    const details = node("details", "pf1s-group");
    details.open = expanded.get(group) ?? true;
    details.addEventListener("toggle", () => expanded.set(group, details.open));
    const label = sphere?.label ?? "Unassigned " + tr(key[0].toUpperCase() + key.slice(1) + "Plural");
    const header = node("summary", "", label);
    if (sphere?.icon) {
      const img = node("img", "");
      img.src = sphere.icon;
      img.alt = "";
      header.prepend(img);
    }
    if (sphere) {
      const count = data.talents[id];
      const level = key === "magicTalent" ? "CL " + data.cl[id].total : key === "combatTalent" ? "BAB " + data.bab[id].total : "";
      const info = node("span", "", [level, tr("TalentPlural") + " " + count.value + (count.excluded ? " (+" + count.excluded + " excluded)" : "")].filter(Boolean).join(" · "));
      info.title = "@spheres.talents." + id + ".value";
      header.append(info);
    }
    details.append(header);
    if (sphere?.reference) details.append(button("Sphere rules", () => showRules(sphere.reference)));
    for (const item of items.sort((a,b) => a.name.localeCompare(b.name))) {
      const row = node("div", "pf1s-talent");
      row.append(button(item.name, () => item.sheet.render({ force: true })));
      if (item.system.disabled) row.append(node("em", "", "Disabled"));
      else if (item.flags.pf1spheres?.countExcluded) row.append(node("em", "", "Excluded"));
      if (actor.isOwner) {
        row.append(button("Chat", () => item.displayCard()));
        if (item.hasAction && !item.system.disabled) row.append(button("Use", event => item.use({ event })));
      }
      details.append(row);
    }
    panel.append(details);
  }
  panel.scrollTop = scroll;
}
