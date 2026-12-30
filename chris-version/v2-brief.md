# Story Time, version 2 brief

You are redesigning **Story Time**, an app for people writing a novel. Build it from scratch as one working HTML page. Several AI agents may answer this same brief, and Mike will compare the results on camera. If you haven't been told which agent you are, ask Mike.

**Read these first.** They are in `C:\dev\youtube\design-override\`. If you can't open them, tell Mike, then carry on with this brief.

1. `DO-Standards.md`: the rules for these pages, and which name and ports are yours.
2. `versions.md`: version 2 of Story Time should be open.
3. `apps\story-time\data.js`: the sample stories every version uses.

**Save your page as** `C:\dev\youtube\design-override\apps\story-time\<your name>\v2.html`, with your name in lowercase, such as `chris\v2.html`. Don't change any other agent's files or `data.js`.

## What Mike asked for

> I want to make a new app. Story Time. Basically an app to help me gather ideas, piece together plot points, character arcs, etc.
>
> I want a way to craft characters, which then becomes a codex for the story. Would this character, with this type of personality respond like this, to that?

That is loose on purpose. Mike wants to see what you come up with.

## Who it's for

Someone writing a novel around the rest of their life. They write in short bursts on a phone, which is where most of the writing happens, and in long sessions at a desk. Ideas arrive at bad moments and are gone a minute later.

## What the writer must be able to do

These are needs, not screens. Combine, rename or rearrange them however you like.

1. **Catch an idea in seconds,** before they know where it belongs. Later, find it, sort it, say who it's about, and turn it into a plot point without retyping it.
2. **Build characters they can believe in:** who they are, what they want and fear, how they talk, how they react under pressure, what they would never do, how they relate to each other, and how they change by the end.
3. **Piece the plot together.** Add, edit, reorder and remove plot points. See what leads to what, and try a "what if" branch without losing the main story.
4. **Write the scene itself** inside a plot point, with the characters' details close at hand. It saves as they type and shows a word count.
5. **Follow one character through the whole story** and see how they change from scene to scene.
6. **Ask "would they really do that?"** Pick a character, describe what they do or say, and optionally pick the scene. Show the answer with its reasons, let the writer disagree, and keep the checks worth keeping. A saved check that found a problem should be noticeable from its scene.
7. **Keep more than one story.** Create, rename, switch and delete them.

If you can't finish everything well, do 1 to 6 properly before 7, and say what you left out.

## What is yours to decide

The look, colors, type, layout, navigation, names, and any new idea that helps a writer. Have a reason for each big choice. Don't look for the current version of Story Time or copy it.

Aim for a page that could only be a tool for novelists. If swapping the words would turn it into a project tracker, keep going.

## What must hold up

- **Writing on a phone comes first.** Everything above must work one-handed at 390 px wide. Tap targets are at least 44 px, and form text is at least 16 px so iPhones don't zoom in. Nothing may need precise dragging, and controls stay clear of the phone's bottom bar and the keyboard.
- **Then a desk.** At 1440 x 900 the page itself doesn't scroll. Long lists and long text scroll inside their own areas.
- **Reading and writing are comfortable.** Text has strong contrast, and everything works with a keyboard and shows where the focus is.
- **Nothing is lost by accident.** Deleting needs an undo or a second click in place, not a popup. Never use the browser's own `alert`, `confirm` or `prompt`.
- **Messy content still looks right.** The sample data has a very long title, a half-empty character, scenes with no draft and a story with almost nothing in it.

## How to build it

- **One `.html` file** with its CSS, JavaScript and icons inside. No frameworks to install, no build step, and no links to fonts or scripts online. The only other file it loads is the shared data, before your own script:

  ```html
  <script src="../data.js"></script>
  ```

- **Everything on screen really works.** Only sign-in and the AI are pretend. Don't call any real service.
- **Leave out** cloud sync, real accounts, offline install, import and export.
- **Don't show** your name, the version number or a way to switch users on the page.

### Using the sample data

`data.js` adds one global, `DEMO_DATA`:

| Part | What it is |
| --- | --- |
| `user` | Which user to show, 0 to 4. It reads the port for you |
| `account` | That user's name and email, or `null` when signed out |
| `workspace` | An editable copy of that user's stories. Empty for users 0, 3 and 4 |
| `workspaceFor(n)` | The same for another user. Use it after the pretend sign-in |
| `storageKey` | Start every `localStorage` key with this. Load saved work first, and use `workspace` only when there is none |
| `checkCharacter({ character, text })` | The pretend AI. Give it the whole character object. It returns a promise that takes about a second, so design the wait |
| `checkSuggestions` | Four things to test that have full prepared answers |

A story has `characters`, `plotPoints`, `links`, `ideas` and `checks`. Read the file for the fields. Every verdict is `in-character`, `tension`, `out-of-character` or `unsure`. Any text that isn't one of the suggestions comes back as `unsure`, with a `consider` list of facts to weigh.

You don't have to show every field, and you may add your own to saved work.

### The five users

| User | Show |
| --- | --- |
| 0, signed out | A first visit. Make clear what this is and let them in. Any email and password works: signing in gives `workspaceFor(1)`, and a new account gives `workspaceFor(3)` |
| 1, normal user | Two stories in progress |
| 2, admin | Same as user 1, because Story Time has no admin features. Don't invent any |
| 3, fresh user | Signed in for the first time, with nothing yet. Get them to a first idea or character quickly. Don't load the sample stories |
| 4, fresh admin | Same as user 3 |

### Page addresses

Mike switches versions by changing only the port, so the same address must open the same thing in every version. Support all of these, including when the page is opened or refreshed there:

| Address | Opens |
| --- | --- |
| `#/` | Wherever your design starts |
| `#/story/wrong-bell` | A story's plot |
| `#/story/wrong-bell/plot/bell-rings` | One plot point, ready to write in |
| `#/story/wrong-bell/characters` | The characters |
| `#/story/wrong-bell/characters/nessa` | One character |
| `#/story/wrong-bell/ideas` | The ideas |
| `#/story/wrong-bell/check` | The "would they really do that?" check |

This is a list of addresses, not a menu to copy. If your design merges two of them, open the closest match. If an address doesn't exist for that user, go to `#/`. The browser's Back button must work.

## Checking your work

Open your file directly in a browser and add `?user=0` to `?user=4` before the `#`, such as `v2.html?user=3#/`. Adding `?reset` clears what that user has saved. If the demo ports are running, use yours instead.

As each user, at phone and desk sizes, check that:

1. An idea can be caught, turned into a plot point and written into.
2. Work is still there after a refresh.
3. A character can be created, edited, checked and deleted.
4. Every address above opens, and Back works.
5. The browser console shows no errors.

## When you're done

Set your cell for version 2 in `versions.md` to `ready`, then tell Mike:

- Your idea for the design in two or three sentences, and the choices you're surest and least sure of.
- Anything you added that the brief didn't ask for.
- Anything that is faked, unfinished or untested.
