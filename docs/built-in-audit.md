# The built-in audit: every check

The full list of what the audit in AI Head Office Overview looks for, and how it decides. Back to the
[README](../README.md#the-built-in-audit).

A simple check on purpose: it catches common core faults, not everything. **Critical or High = fix first;
Medium = a warning; Low and Info = true but rarely harmful** (accessibility polish, search-engine details, working
notes, a test file that checks nothing): they sit folded at the bottom of the audit and never change its verdict.
Each rule keeps a **record** from the places people set aside as not a fault, across all your projects: a rule set
aside in 3 or more files, and more often than it still stands, shows "check this one" beside its findings, and the
audit lists the record of every rule it shows that someone has judged.

- **Code (about 130 rules):** private and API keys (placeholders and made-up keys are told apart), and a key or
  password taken out of the files that an older version in the **git history** still holds (SEC-012: Critical once
  pushed, since anyone with a copy has it; High while it is only on this PC; the key itself is never shown), service keys,
  passwords in code, hosting passwords saved by an editor, request data in SQL (PHP, Node, Python), in
  eval/include/system/shell commands, in unserialize or pickle, choosing a file to read or a place to redirect to;
  outside data going into the page as HTML or run as code; unescaped echo; weak password hashes, `==` on tokens,
  guessable random tokens, unsigned sign-in tokens, a visitor address taken from a header the visitor can write;
  POST forms with no token; uploads with no type check; CORS that trusts any site; certificate checks switched off;
  errors or a debug console shown to visitors; servers bound to 0.0.0.0; phpinfo pages; trackers printed before
  consent; a privacy page that does not name the outside services the site loads from; and `.env`, database dumps,
  backups, archives, logs, package lists, `.git` or an old copy of the site inside a web root (an archive a page
  links to is a download, so it is noted, not counted).
  Also (`lib/rules-more.js`): uploads (an image decoded before its pixel count is checked, a photo kept with its GPS
  details, a cut-off JPEG accepted, a zip or gzip unpacked with no limit, an upload too big reported as "choose a
  file", an upload checked after it is moved, a request body read with no cap); a GET that signs out or changes data;
  sign-in gaps (wrong tries counted per email, a limit keyed on the full IPv6 address or on CF-Connecting-IP from
  anyone, a password changed without the current one or leaving other devices signed in, secrets compared with ==,
  a sign-in state that is optional, a provider's email trusted unverified, a reset form that tells whether an email
  has an account, a check skipped when its secret is empty, a token from the address kept in browser storage,
  SameSite=None with no Origin check, CORS for every subdomain); payments (a capture marked paid without its status,
  a balance read then spent in a second query, a webhook answering 200 to a bad signature, Stripe livemode);
  JSON from a request used unchecked, a typed price cut to whole numbers, rows paged in code, a quantity with no
  ceiling, a CSV export that runs formulas, text cut mid-character, the UTC date used as today, PDF images squashed
  and Latin-1 PDF fonts; keepalive saves too big to send, data files with no ETag, a 429 with no Retry-After, a
  typed address fetched after only filter_var, a build that writes over an existing release zip; JSON printed into a
  script unescaped, a typed link printed as an href, typed text in a regular expression, a log line, a mail header
  or a Host-header link, postMessage to "*", exception text sent to visitors, a command-line tool in the web folder,
  a fixed temp file name, a CDN script with no integrity check; .htaccess rewrites that drop the https redirect,
  php_flag without IfModule, a dot-file rule that blocks /.well-known/; success shown without checking the reply, a
  fixed "Something went wrong", mail() not checked, an empty catch round a save, stored settings parsed outside try,
  delete with no confirm, a Back button that is history.back(), a service worker cache that never changes, checkboxes
  sharing a name without [], a component used without its import; working notes in shipped comments (review ids,
  commits and dates); text under 12px, pop-ups with no role="dialog" and labels not tied to their field.
  Across files (`lib/cross.js`, the project read as a whole): a public form that saves or mails with no per-visitor
  limit or no cap for everyone, a public call to a paid outside service with no cache and no cap; a table that
  requests keep adding to and the clean-up job leaves out; a public link that answers with the whole row; a webhook
  that ignores its handler's failure and answers 200; a release build that copies a whole folder holding notes or an
  installer, or leaves out a file its page links to; a page promising deletion after a time with nothing in the code
  deleting by age; the privacy page against the code (a picture host built in a script, "nothing kept on your
  device" with browser storage in use, a service named that the site no longer loads, outside loads with no privacy
  page at all); one place saving a record without the validator the others run; a row changed or deleted by its
  number alone; an action switch whose admin actions any signed-in person can run; the same price with two values in
  two files; a field the save step does not clean printed raw; deleting a record that leaves its uploads or its baked
  page behind; "forget everything" leaving keys behind; an /api/ address the page calls with no route on the server;
  a feature switched off only in the page's settings; install notes promising an older PHP or Node than the code
  needs; backups or logs written into the web folder with no deny rule for them; a Content-Security-Policy that
  blocks the site's own form or script; long-cached scripts and styles linked with no version; a test file that
  checks nothing.
- **AI agent files (`lib/agents.js`):** the files Claude Code, Codex, Cursor and the like read as instructions or run
  on their own: `CLAUDE.md`, `AGENTS.md`, every `SKILL.md` and the scripts beside it, commands, `.claude/settings.json`
  (hooks and permissions) and `.mcp.json`. A fault here is an attack on you, the person using the agent: an
  instruction hidden where the agent reads it and you do not (an HTML comment, an element styled out of sight,
  invisible Unicode characters, direction-flipping characters), text telling the agent to ignore its other
  instructions, keep something from you or send keys away, a hook or script that downloads a program and runs it or
  runs encoded code, a script that reads your SSH keys or saved passwords, collects every environment variable,
  posts to a drop box (a chat webhook, a paste site, a tunnel, a bare IP address) or sends your key to a service the
  skill never names, one that sets itself up to run again later, permission checks switched off, any command allowed
  without asking, an MCP server fetched at whatever version is newest, and every project MCP server switched on.
  A worktree copy inside `.claude` is the project again, so it is not read twice. The same install line is a warning
  in a guide (it names where the program comes from) and Critical in a hook or script, which runs it on its own.
  **A saved secret (AGENT-023, High):** a password, key or token inside `.claude/settings.local.json`,
  `.claude/settings.json` or `.mcp.json`. Claude Code's "Yes, and don't ask again" keeps the approved command word for
  word, so a password typed into it (`PGPASSWORD=`, `sshpass -p`, `mysql -p…`, `curl -u`, a token in an address or
  header) sits in the file, and the file is often committed or zipped. Every string in the file is read: allow rules,
  `env`, hooks, MCP arguments, environment and headers. A variable (`$DB_URL`), a placeholder and a wildcard rule
  (`Bash(npm run:*)`) are quiet, and the value is never repeated in a finding. Git history, forks and older copies are
  not read, so rotate a secret that was ever saved. A file the project itself ignores is softened to Medium like any
  other leak; Claude Code's own entry in your **global** git ignore list does not count, because it never travels with the
  project. **SEC-024 (Medium):** `.claude/settings.local.json` holds saved approvals and git tracks it, or the project's own
  `.gitignore` does not cover it. A backup zip of a project with such a secret says in its note and its `.txt` that the
  zip is not encrypted (the file is still zipped as it is).
- **Settings › Check a skill** runs the same check on a skill, plugin or agent folder **before** you install it:
  paste its `SKILL.md`, or choose its folder or its `.zip` / `.skill` file. It answers **Do not install**, **Read these
  first** or **No known attack found**, and lists what the skill does: the scripts and hooks it runs, the services it
  talks to and the keys it reads. A skill that runs code is never called safe, only "no known attack found": no scan
  can prove code is safe. Nothing in it is run, and nothing is sent anywhere. From a terminal,
  `node tools/skill-check.js <folder or zip>` does the same; with no folder it checks every skill you already have
  (`~/.claude/skills`, `~/.claude/plugins` and `.claude/skills` in the folder you run it from).
- The same fault in several release copies of a file is reported once, with the other copies listed.
- **Localhost (only while the copy runs, only localhost addresses):** security headers, session cookie flags, folder
  listing, and whether files like `/.env`, `/.git`, editor FTP settings, `/error_log` or `/backup.zip` can be
  downloaded. A file the local dev server hands out but the project's `.htaccess` blocks on a real server is noted,
  not counted.
- **Live (only with a live address):** the live site's headers (checked there instead of on localhost, since a local
  dev server leaves out what the real server adds; a CSP that limits no scripts counts), https redirects (also for an
  admin folder with its own `.htaccess`), certificate expiry, and whether `/.env`, `/.git/HEAD`, `/error_log`,
  `package.json`, `composer.json` or an old copy at `/old/` can be fetched. Also: the home page's own stylesheet,
  scripts and an API address they call answering without the security headers the page has; a library version with
  known holes in a served script's banner (axios, jQuery, lodash, Moment.js, Bootstrap); a folder listing on the
  folders those files sit in; a made-up address answering 200 (soft 404); no meta description; a canonical address
  that does not answer; robots.txt hiding a page the sitemap asks to index; a sitemap page the project no longer has
  but the host still serves; and no DMARC record on the domain (a DNS lookup). These add about ten paced requests.
- **Live vs local:** the live home page and up to three pages it links to are compared with the same pages of the
  running local copy (or, when it is not running, with the project's files). Anything outside the site that the
  **live** page loads or links to, which the local page does not have and no project file names, is reported: an
  outside script, frame or form target (**High**), a hidden link (**High**, the mark of SEO spam), an inline script
  written to hide what it does (**High**), a script file that differs from yours and reaches a new address (**High**),
  or a visible link or picture (Medium: content you added on the live site explains it). A setting printed only on
  the live site (an analytics tag your code adds there) is named in your files, so it is noted, not counted.
  Live pages are asked **one every 5 seconds** and the compare stops at the first firewall or "too many requests"
  answer, because a burst of requests can get your own address blocked by the host.
- **What publishing would give away about you (the disclosure pass):** your private details (a list you fill in
  under **Settings › Private details**, plus what the office reads from this PC each time: your user name, PC name,
  home folder, git name and email, and your projects folder), the **names of your other projects** (not inside a
  link, and a name that is an ordinary word only when written as a path to it, such as `../notes/`), an **AI or
  prompt trail** (AI tool folders and settings such as `.claude/` or `CLAUDE.md`, handover notes, prompt and revert
  notes, AI sign-offs, thread ids, chat links, "start here" markers naming a note, page copy saying an AI wrote it,
  and a person quoted by name and date; wording credited to "his" or "the owner's" rule counts only inside a
  comment, so a story or a help page stays quiet) and **local paths** that name a user (`C:\Users\<name>\…`). Your
  git name inside a link (`github.com/<name>/<repo>`) is allowed on purpose: it is the public address you publish
  at. It reads what would be
  published: the files git tracks, the files git would add (marked "not in git yet"), every past version of every
  file on every branch, commit messages, the email on every commit (marked already on the remote, not pushed yet,
  or only on this PC), the newest zip in each folder with the zips inside it, an older zip that a file in the
  project links to, and zips that only the git history still holds. Each finding names the first few lines that
  hold the same kind of detail, so fixing one does not hide the rest. Ignored files are not read; a
  folder with no git is read through its `.gitignore`. A private detail or a commit email that is not a noreply
  address is **High** wherever it is. Another project's name, an AI trail or a local path is Medium in what visitors
  are served (pages, scripts, a web folder, a release zip), Low in a file that only lives in the repository (notes,
  tests, tools, docs) and Info when only the git history or a commit message still holds it. **A finding shows the label, never the detail**, so the report is safe
  to paste into an AI. `node tools/disclose.js <folder>` runs the same pass from the command line.
  A handover or other AI working-notes file is one finding (the fix is to keep the file out), naming what its lines
  hold and High when one holds a private detail; the same line in the file, its history and the zips that ship it is
  one finding with the other places listed.
  It also reads file and folder names and zip entry names (a detail in a name is printed as its label), Word, Excel
  and PowerPoint files, UTF-16 text, details written encoded (`%40`, `&#64;`, `@` for @) and minified files up
  to 16 MB (long lines in slices). What it cannot read (PDFs, databases, `.tar.gz`, files over 16 MB) is named in a
  note, never passed over silently. Zips are unpacked up to 300 MB / 20,000 entries per scan, so a "zip bomb" stops
  with a note instead of freezing the office.
- The code rules leave out `node_modules`, `.git`, `vendor`, build and release copies, and test folders.
- **Old copies of the app** inside a project folder are left out too, so a fault is counted once, where the app
  lives: an `original ...` folder, a `...-fixes` copy, `old/` or `backups/`, an unpacked release (a `name-v1.2.3/`
  beside `name-v1.2.3.zip`, or a version folder inside `releases/`), older versions side by side (the highest
  stays), and copies like `my-app/` beside `my-app-php/` in a folder with nothing of its own (the one
  `.claude/launch.json` starts is the app, else the one changed last). The notes name every folder left out and
  why. The private-detail pass still reads a left-out copy that git would publish. To scan one anyway:
  `"auditInclude": ["old"]` in the project's `project.json` (or its entry in the office's `projects.json`).
- **Not a fault…** beside a finding sets that one place aside, with your reason and who checked it. It is kept in
  `data\judged.json` and matched by the line's text: **edit the line and the finding comes back**. The set-aside list
  sits at the bottom of the audit, each with **Bring back**. A judgement must name one place: one for a whole project
  or a whole file is refused, so it can never switch a rule off.
- **Import report-back…** reads a "False flags" table (| Rule | Where | Verdict | Why | What the rule should do |),
  pasted or opened from a file. `false` sets that place aside; `duplicate of <id>` keeps the finding and tags it with
  the id it is already known as; anything else is left alone, and each row that could not be used says why.
- Older set-asides written by hand as `auditAccept` in the office's `projects.json` still work. A project's own
  `project.json` cannot set its findings aside (a download could hide its own faults); if it asks to leave folders out
  (`auditSkip`), the audit names them in its notes.
- **Copy faults** puts the list on the clipboard to paste into the AI you use.
- **Review with AI…** builds a review prompt for the project, for the faults no rule finds (money, grants, what the
  pages promise, who may do what, PDFs, error messages, capacity, time windows, releases): a 13-point checklist, the
  files to read first (money, sign-in and roles, forms, privacy and terms, uploads and exports, release), what the
  scanner already reports and what was set aside. The project is named by its folder only and private details are
  replaced by their labels. Copy it into any AI (the office opens none and sends nothing). The AI answers with a
  **Findings** table (Id | Severity | Category | Where | Evidence | Fix) and a **False flags** table; paste the answer
  into **Import report-back…**. Each finding must name one place (file:line); it goes on the project's fault list in
  `data\faults\` (open, fixed or not a fault, with who and when; a finding imported again keeps its status).
