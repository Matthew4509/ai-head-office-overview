# Changes in AI Head Office Overview

What each version changed, newest first. The version you have is under Settings › About. Back to the [README](README.md).

## 0.1.21

- **To Do keeps its rows when another program holds its file.** A `todo.json` held for a moment by another program
  (a virus scanner, a sync program) at the office's first read was taken as an empty To Do for the whole run, and the
  next row you added was saved over every other row. Now the To Do says the file is held, changes nothing, and reads
  it again on the next look.
- **The planner keeps its categories when `categories.json` has the wrong shape.** A file whose list was not a list
  (edited by hand or by another program) made the next planner save take every project out of its categories, with no
  copy kept. Now the file is copied aside first and each category a project names is kept.
- The README is shorter and says up front which version to pick; these notes moved here, and the full list of audit
  checks moved to `docs/built-in-audit.md`. Five new screenshots from the demo.

## 0.1.20

- **The planner keeps your categories.** A `categories.json` that was cut short, or held for a moment by another
  program (a virus scanner, a sync program), could make the next planner save take every project out of its
  categories. Now the categories are kept, and a planner read while a file was held is shown but never saved back.
- **Keep last N keeps the backup it has just made.** A backup dated in the future (the PC's clock was ahead once, or
  an index from another PC) could make Keep last 1 delete the new zip. A date after now now counts as now.
- **Update recovers from a first link that was stopped part way.** A copy unpacked from the zip whose first Update now
  was cut short (the office closed, the PC turned off) is linked again. A `.git` folder that could be your own is never
  removed: Update says how to go on.
- **Free port says when Windows does not answer.** On a busy PC, Windows can be slow to say which program holds a
  port. The office asks again, and if it still does not know, it says so and stops nothing.

## 0.1.19

- **Saved passwords in Claude Code's settings files are now found.** When you pick "Yes, and don't ask again", Claude
  Code keeps that command word for word in `.claude/settings.local.json`, a password you typed into it included, and
  that file is often committed or zipped. The audit now reads `.claude/settings.json`, `.claude/settings.local.json`
  and `.mcp.json` for a saved password, key or token (**AGENT-023**, High), so the publish guard stops a push that
  would carry one. It knows `PGPASSWORD=`, `sshpass -p`, `mysql -p`, `curl -u`, tokens in addresses and headers, and
  more. A variable (`$DB_URL`), a placeholder and a wildcard rule are left alone, and the value is never shown.
- **Is the file kept out of git? (SEC-024, Medium).** `.claude/settings.local.json` holds saved approvals and git
  tracks it, or the project's own `.gitignore` does not cover it. Claude Code adds the file to your *global* git ignore
  list, but that never travels with the project, so it does not count.
- **Backups warn too.** A backup of a project that holds such a secret says, in its note and its `.txt`, that the zip
  is not encrypted. What is zipped is unchanged.
- Rotate any password or key that was ever saved in one of these files: git history, forks and older zips keep copies.

## 0.1.18

- **Prompts:** two new starter groups. **Coming soon** has a prompt for a one-page coming-soon site, and **Safety rules**
  has a never-delete-files rule and a list of twelve standing rules, worded for Claude (memory), Claude Code
  (`rules.md`) and ChatGPT. A prompt can carry an optional **credit** (who thought of it), shown as "Thanks to ...". A
  starter group added in a new version comes once to a library made earlier, and one you delete does not come back.
- **A stronger scanner.** New rules SEC-021, SEC-022, INJ-020 and AUTH-017; SEC-020 now finds filled-in secrets in a
  `.env`. Very long lines are read in slices, password and secret names are checked with a minimum length, the High
  secret rules also run in test folders, and slow patterns are bounded.
- **Open review faults no longer read as a pass.** A project with a Review with AI fault open says the scanner found
  nothing, not that it passed; the import window shows why a line was refused; the audit window notes that the guard
  checks git history.
- **Damaged files never wedge the office.** A data file or transcript that is the right kind but wrong inside is set
  aside and read again, never written over. Network paths, short-name (8.3) folders and `\\?\` paths are refused,
  long names are capped and hidden characters are stripped from names and prompts.
- **Update** skips a stray unsigned tag in favour of the newest signed release, says when a restart is blocked, and
  names the tags it skipped. The live-site checker is bounded on hostile pages, and git reads are capped.
- **The page** has its own confirm window in place of every browser one, a result for **Check all**, tab arrow keys,
  focus that returns where it was, a confirm before a bulk report-back of more than ten rows, and a throttled save.
- **Smaller:** long text wraps; To Do refuses a bad size; Check a skill catches a `.env` in an image address; a set-up
  remote is not "no remote"; the first-run window says the yes covers the command, not the project's files.
- **Release zips** are built from the committed files and only after a full test pass on the same tree.
- **Review with AI is sturdier.** Listing the files to review stops at its limit even inside one huge folder, and the
  search for forms reads at most 300 files. A reported fault whose place is longer than 300 characters is refused, and
  the "Findings" heading is matched more strictly. A fault list that cannot be read is moved aside as a ".damaged" copy
  and never written over.

## 0.1.17

- **A stronger audit.** SQL files are scanned; new rules for request data written into
  roles or user records, a decoded token taken as the user, row-level security switched off and `WITH CHECK (true)`
  policies; Supabase service keys in git history; secrets written in as a fallback. A rule that can only guess from a
  pattern says **a pattern guess: check this by hand**.
- **Honest wording.** A clean audit says "No known faults in the checks that ran", and that a pass is not proof the
  app is safe. An audit older than the project's last change says **changed since: scan again**. Live says one answered
  request does not show that logins, data or alerts work. Backups say a zip is not encrypted.
- **Publish guard:** an open Critical or High fault from Review with AI is named before a push (it does not stop the
  push: it is unverified). A pre-push hook of your own that only mentions the guard is never removed, and the line to
  add by hand keeps `$`, backticks and quotes in a folder name as they are.
- **Run asks again** when any part of an npm script changes, or its pre or post script (`prestart`, `postdev`), and
  shows them. Two projects moved to a clean port at once get two ports.
- **Backups:** a file made after the plan goes in; a second Start while one starts is refused; a zip deleted from the
  drive no longer counts as a backup (✕ Backup zip gone, in Needs attention too); Keep last N never deletes the newest
  complete backup for newer ones that left files out; a folder that is really a junction into a project is refused.
- **Your data is never wiped unseen.** A data file that cannot be read is copied aside first; if even that copy cannot
  be made, the file is not written over at all (settings, prompts, To Do, the office ledger, the shop) and the window
  says why. A change refused for one part (To Do settings, office settings) changes nothing.
- **To Do:** an impossible date (31 February) is not a date; a damaged quick check is mended and comes up now.
- **Smaller:** an edit deep in a project's folders counts as a change; working days count Monday after a clock change; a
  Codex session that crosses into a new month counts there only what was used there; Check a skill finds "read the
  key, then send it to an address" said the other way round.
