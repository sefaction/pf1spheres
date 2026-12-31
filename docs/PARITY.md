# Spheres parity map

For a visible change, trace the relevant row across all listed surfaces. Implement closely related changes together or link a `type: parity` issue with acceptance criteria. Ask the owner before leaving an unsettled difference in place. Record the decision in the PR and extend this map for new patterns.

| Behavior | Surfaces to check | Expected result |
| --- | --- | --- |
| Actor statistics and rolls | Full character and NPC Spheres tabs, PF1 changes, roll data and chat | CL, BAB, MSB, MSD and concentration agree across displays and rolls. |
| Abilities and progression | Actor selectors, class Details, item flags, reload | Saved selections affect calculations once and persist after reopening. |
| Talent assignment | Magic, combat and skill talent Details, actor groups, browser filters, compendium imports | Counts handle exclusions and disabled or unassigned talents consistently. |
| Artwork and actions | Sphere headings, talent rows, linked rules, Chat and Use, narrow and wide windows | Custom images win, missing art falls back, actions run once and links open the intended entry. |
| Permissions | Owner, observer, limited actor access, item details | Observers cannot edit. Limited views reveal no restricted data. |
| Resources | Spell Pool, Spell Points and Martial Focus features, displayed charges | Values reflect the source item. Avoid spending twice. |
| Content and updates | Six packs, journal UUIDs, existing actors, new imports and optional content module | Existing references survive updates. Check standalone use before integrations. |

Test on an authorized disposable world with synthetic data for live behavior. Record which cases a fixture covers and which still need in-game testing.
