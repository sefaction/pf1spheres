# Spheres work queue

Use the fork's [issues](https://github.com/sefaction/pf1spheres/issues) and [pull requests](https://github.com/sefaction/pf1spheres/pulls) as the current record. There is no issue cap. Choose the oldest ready item by creation date within each tier.

1. The owner's explicit request for this session.
2. `priority: urgent` for security, data loss or a broken installation.
3. User reports, including unlabeled and unknown-origin reports.
4. Features, then `type: parity` follow-ups.
5. Agent findings by high, normal, then low priority. Normal has no priority label.

After a nonurgent agent finding, take a user report or feature next if one is ready. Respect dependencies and active owners. Re-read claims before writing. Continue independent work while a decision or review is pending. Stop when the queue is empty. Do not start an unsolicited audit.

## Intake and completion

- A title and plain-language report are enough. Check open and closed issues and PRs for duplicates. Keep the original account. Ask one focused question for unclear intent and mark `status: needs decision`. Mark `triage: complete` only when intent and success criteria are clear.
- Preserve origin. Apply `from: agent` only to independently discovered problems. Describe where each occurs, impact, steps or concrete evidence and how to verify a fix. Set the relevant type and area from [the label definitions](../.github/labels.json). Do not file speculative tickets or separate issues for defects in your own unmerged changes.
- Record ownership and link the working branch or PR. Use `status: in progress` or `status: review` as appropriate. Check for concurrent updates before editing a report.
- After merge, update each affected issue and parent with the PR, revision, evidence, limitations and next action. Close only finished work or explicitly transferred remainders with linked acceptance criteria and rationale. Remove open status labels on closure and verify edits. Keep broad trackers open while work remains.
