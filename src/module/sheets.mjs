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

function glyph(name) {
  const icon = node("i", "fa-solid fa-" + name);
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

// Respect custom artwork. Use the sphere emblem for default PF1 items and missing files.
// Resolve bundled art next to this runtime even when Foundry has a route prefix.
function artwork(label, ...paths) {
  const frame = node("span", "pf1s-art");
  frame.setAttribute("aria-hidden", "true");
  const sources = new Set();
  for (const path of paths) {
    if (!path || /^(?:\.\/|\/)?icons\/svg\/item-bag\.svg(?:[?#]|$)/.test(path)) continue;
    const prefix = "modules/pf1spheres/assets/";
    sources.add(path.startsWith(prefix) ? new URL("../assets/" + path.slice(prefix.length), import.meta.url).href : path);
  }
  const remaining = sources.values();
  function next() {
    const src = remaining.next().value;
    if (!src) {
      frame.textContent = Array.from(label.trim())[0]?.toUpperCase() || "•";
      return;
    }
    const img = node("img", "");
    img.alt = "";
    img.addEventListener("error", next, { once: true });
    frame.replaceChildren(img);
    img.src = src;
  }
  next();
  return frame;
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
    const caption = node("span", "pf1s-caption", name);
    if (roll && actor.isOwner) caption.prepend(glyph("dice-d20"));
    box.replaceChildren(caption, node("strong", "", score));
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
      const resource = button(item.name + value, () => item.sheet.render({ force: true }));
      resource.prepend(glyph(item.name.toLowerCase().startsWith("martial") ? "shield" : "gem"));
      resources.append(resource);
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
    const header = node("summary", "");
    header.append(glyph("chevron-right"), artwork(label, sphere?.icon), node("strong", "pf1s-name", label));
    if (sphere) {
      const count = data.talents[id];
      const level = key === "magicTalent" ? "CL " + data.cl[id].total : key === "combatTalent" ? "BAB " + data.bab[id].total : "";
      const info = node("span", "pf1s-count", [level, tr("TalentPlural") + " " + count.value + (count.excluded ? " (+" + count.excluded + " excluded)" : "")].filter(Boolean).join(" · "));
      info.title = "@spheres.talents." + id + ".value";
      header.append(info);
    }
    if (sphere?.reference) {
      const rules = button("Rules", () => showRules(sphere.reference), label + " sphere rules");
      rules.prepend(glyph("book-open"));
      header.append(rules);
    }
    details.append(header);
    for (const item of items.sort((a,b) => a.name.localeCompare(b.name))) {
      const row = node("div", "pf1s-talent");
      const link = button(item.name, () => item.sheet.render({ force: true }));
      link.classList.add("pf1s-open");
      link.replaceChildren(artwork(item.name, item.img, sphere?.icon), node("span", "pf1s-name", item.name));
      row.append(link);
      if (item.system.disabled) row.append(node("em", "", "Disabled"));
      else if (item.flags.pf1spheres?.countExcluded) row.append(node("em", "", "Excluded"));
      if (actor.isOwner) {
        const chat = button("Chat", () => item.displayCard(), "Send " + item.name + " to chat");
        chat.prepend(glyph("comment"));
        row.append(chat);
        if (item.hasAction && !item.system.disabled) {
          const use = button("Use", event => item.use({ event }), "Use " + item.name);
          use.prepend(glyph("dice-d20"));
          row.append(use);
        }
      }
      details.append(row);
    }
    panel.append(details);
  }
  panel.scrollTop = scroll;
}
