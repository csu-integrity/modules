# CSU Academic Integrity Learning Modules

Interactive branching-scenario modules for students. This folder is the whole website: one shared player, plus one file per module.

**What's here**

| File or folder | What it is | Do you edit it? |
|---|---|---|
| `modules/` | One `.yaml` file per module. Each file holds all of that module's words and choices. | Yes, this is where module content lives |
| `config.yaml` | Site-wide settings: program name, footer, Trail Map text, and the Microsoft Form link | Yes, occasionally |
| `catalog.yaml` | The list of modules shown on the site's home page | Yes, when you add a module |
| `index.html`, `player.js`, `fonts/` | The player itself | No |

No student information is stored here. Student responses go only to the Microsoft Form linked in `config.yaml`, inside CSU's Microsoft environment.

---

## Part 1: Put the site on GitHub (one time, about 15 minutes)

### 1. Create a GitHub account
1. Go to **github.com/signup** and create a free account with your CSU email.

### 2. Create an organization for the program
An organization lets more than one person own the site, so it never depends on a single account.
1. Signed in to GitHub, click your profile picture (top right), then **Your organizations**, then **New organization**.
2. Choose the **Free** plan.
3. Name it something like `csu-integrity`. This name becomes part of the web address. Use your CSU email as the contact email and choose **"My personal account"** when asked who it belongs to.
4. Later, add a colleague: on the organization's page, go to **People**, then **Invite member**, and give them the **Owner** role.

### 3. Create the repository (the folder that holds the site)
1. On the organization's page, click **Repositories**, then **New repository**.
2. Name it `modules`. Set it to **Public**. Leave every other box unchecked.
3. Click **Create repository**.

### 4. Upload the files
1. On the new, empty repository page, click the link that says **uploading an existing file**.
2. Open the unzipped folder on your computer. Select **everything inside it** (the `fonts` and `modules` folders and all the files) and drag it onto the GitHub page. Drag the contents, not the folder itself.
3. Wait for the upload list to finish, then click **Commit changes** at the bottom.
4. Check that you now see `index.html`, `player.js`, `config.yaml`, `catalog.yaml`, and the `fonts` and `modules` folders at the top level of the repository.

### 5. Turn on GitHub Pages
1. In the repository, click **Settings** (top bar), then **Pages** (left menu).
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Set **Branch** to **main** and the folder to **/ (root)**. Click **Save**.
4. Wait one or two minutes, then refresh the page. GitHub shows your site's address, for example:
   `https://csu-integrity.github.io/modules/`

### 6. Test it
- Home page: `https://csu-integrity.github.io/modules/`
- Module 4: `https://csu-integrity.github.io/modules/?m=ai-lab-report`

(Swap in your organization's name.) Until Part 2 is done, the last screen of the module says the completion form isn't connected yet. That's expected.

---

## Part 2: Create the completion form and connect it (about 20 minutes)

### 1. Create the form
Create it in **Microsoft Forms while signed in with your CSU account** (a personal Microsoft account limits a form to 200 responses). To make it easier to share later, create it as a group form in a Team or Microsoft 365 group that your program controls.

Add these questions **first, in this order**. Students won't need to touch them, because the module fills them in.

| # | Question title | Type | Required |
|---|---|---|---|
| 1 | Module | Text | Yes |
| 2 | Endings reached | Text, **Long answer** on | Yes |
| 3 | Paths taken | Text, **Long answer** on | Yes |
| 4 | Minutes spent | Text | No |
| 5 | Paths completed | Text | No |

Then add the questions the student answers:

| # | Question title | Type | Required |
|---|---|---|---|
| 6 | CSU ID number | Text, with **Restrictions** set to **Number** | Yes |
| 7 | Course (for example, CHEM 101) | Text | Yes |
| 8 | Instructor name | Text | Yes |

Then add your assessment and reflection questions.

Tip: give questions 1 to 5 a subtitle such as "Filled in automatically. Please leave as is."

### 2. Form settings
Open **…** (top right), then **Settings**:
- **Only people in my organization can respond**: on
- **Record name**: on
- **One response per person**: **off** (students may complete more than one module)
- **Allow receipt of responses after submission**: on

### 3. Make the pre-filled link
1. Open **…**, then **Get pre-filled URL**, and turn on **Enable pre-filled answers**.
2. Type these placeholder words **exactly** (capital letters, underscores) as the answers to questions 1 to 5:

   | Question | Type exactly |
   |---|---|
   | Module | `MODULE_NAME` |
   | Endings reached | `ENDINGS_REACHED` |
   | Paths taken | `PATHS_TAKEN` |
   | Minutes spent | `MINUTES_SPENT` |
   | Paths completed | `PATHS_COMPLETED` |

3. Leave every other question blank. Click **Get pre-filled link**, then **Copy**.

### 4. Paste the link into the site
1. On GitHub, open the `modules` repository and click **config.yaml**.
2. Click the **pencil icon** (Edit this file).
3. Find the line `default: ""` under `forms:`. Paste the link **between the quotation marks**, so it looks like
   `default: "https://forms.office.com/Pages/ResponsePage.aspx?id=...&r...=MODULE_NAME&..."`
4. Click **Commit changes** (twice, if asked).
5. Wait a minute or two, play the module to the end, and click **Open the completion form**. Questions 1 to 5 should arrive filled in with your results. Submit a test response and check that it shows up in the form's results.

The player replaces those five placeholder words with each student's actual results.

---

## Part 3: Everyday tasks

**Share a module.** Use its link (`.../modules/?m=ai-lab-report`) as a button on the TILT WordPress page, as an External URL item in Canvas (set to open in a new tab), or in an email.

**Fix a typo or edit a module.** Open the module's file in `modules/`, click the pencil icon, edit the words, and commit. Changes go live in a minute or two for everyone using the link.

**Check a module after editing.** Add `&check` to its link, for example `.../modules/?m=ai-lab-report&check`. The page lists any problems, such as a choice that leads to a scene that doesn't exist.

**Add a new module.**
1. Upload the new `.yaml` file into the `modules` folder (open the folder, then **Add file**, then **Upload files**).
2. Optionally, add it to `catalog.yaml` so it shows on the home page.
3. Its link is `.../modules/?m=` followed by the file name without `.yaml`.

**If something looks broken after an edit,** the most common cause is indentation in a `.yaml` file. The error page shows the line number. You can also open the file's **History** on GitHub and restore the previous version.

**Instructors' Canvas assignment.** Suggested wording: *"Complete the module at [link]. At the end, submit the completion form, then upload your receipt (PDF or screenshot) here."*
