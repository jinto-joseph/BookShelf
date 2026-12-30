# Inkwood · My home

Run `./start.sh` from this folder with Python 3 installed, then open [Bookshelf](http://localhost:8765/). On Windows use `py -m http.server 8765 --bind 127.0.0.1`. Keep the same address and port to reopen the same library.

For a phone, serve the contents of this folder from a static HTTPS host. Open the HTTPS address on the phone, check **More** for offline readiness, then use the browser's install option or Share → Add to Home Screen. Opening index.html as a file only provides a preview. The launcher serves the computer locally.

## Next read

Unlock the library, choose **Next read** and describe what you want in English. Try “My internship starts in January. I want to improve communication skills and unwind with a novel after work.” Click **Internship + novels** for a ready-made example. You can open a record, follow **Walk to rack** in 3D, or choose **Read e-book** for an imported copy.

The adviser runs locally using topic and keyword matching. It looks for different goals in the same request and takes reading progress, ratings and favorites into account. It only suggests titles in this library and files imported on this device. Include the wishlist with the checkbox. Say “reread” to include finished books. For PDF files, it uses the filename, linked record and any topics you add under **E-books → My e-books → Topics**. For text imports it also checks the first 4 KB. The adviser does not upload prompts or file contents. The app's usual cover lookups may still run.

## Bible table

Choose **Bible** in the unlocked library, or walk to the open book on the table near the entrance. Select a translation, book and chapter, then choose **Go**. Use the arrows, **Prev** and **Next**, or a horizontal swipe. The reader shows one page on small screens and two on wider ones. It reflows text with **A−** and **A+** and respects reduced motion. Your current page is saved automatically. **Bookmark** saves a separate place you can revisit with the reference button.

The 66-book reader opens chapters on demand from [Bible API](https://bible-api.com/), in the [World English Bible](https://bible-api.com/data/web) or [King James Version](https://bible-api.com/data/kjv). A new chapter requires internet access. Previously opened chapters are available offline while the browser retains its cache. Chapter requests include the translation, book and chapter. The reading position, bookmark and text size stay on the device.

## Publish to GitHub Pages

With Git and [GitHub CLI](https://cli.github.com/) installed, open this folder in a terminal and run `sh publish.sh`. Use the owner account for [jinto-joseph/BookShelf](https://github.com/jinto-joseph/BookShelf). If the wrong account is active, use `gh auth switch` or `gh auth login`. The script pushes the committed app to the `jinto` branch and requests Pages from its root. It does not force a push or replace a different Pages configuration. Use the same folder for later updates and commit your changes before publishing again. A new ZIP extraction can also update the c623f92, 082e02d, ac2d98d or 92f8aae release. The script stops if the remote already has a different commit.

Check [Pages settings](https://github.com/jinto-joseph/BookShelf/settings/pages) for build status. If GitHub requires manual setup, select **Deploy from a branch → jinto → / (root)** and save. After the build succeeds, the expected site address is [jinto-joseph.github.io/BookShelf](https://jinto-joseph.github.io/BookShelf/).

**The repository is public.** The starter catalog and app code will be visible. Browser data stays on your device. Before moving from localhost to Pages, export the library from **More** on the old site, then restore that file under **More** on the new one. Keep private files out of the repository.

## Enter the house

Keep the original URL, browser profile and port when updating. Extract the new files over the app folder, then close all open app windows and reopen online. This allows the new offline cache to activate. Do not clear browser storage.

Walk up the garden path to the front door or tap **Enter home**. Walk through the living room, past the sofa and dining table to the kitchen. The library door is on the left, beyond the TV. Music and the family lounge open off the dining area. Turn around to find the return door. Unlocked doors swing toward you as you approach, with a view into the next room. The app swaps scenes as you cross the threshold. The locked library stays hidden until you unlock it. Both floors are visible from the staircase. Walk up the stairs on the right to the upstairs study, or press **Upstairs** to follow a route there. The study has a diary saved to this browser and a telescope with three illustrated star patterns. The study connects to the computer lab, bedroom, memory room and the balcony overlooking the valley. Walk through the door beside the diary to visit the bedroom. Select the bed or the clock to choose a time of day, use the wardrobe to change characters, or turn the lamps on and off. Return to the study and select **Downstairs**.

Choose **House design** in the garden to change the exterior. In any room, **Rooms → Design & lighting** lets you choose oak, walnut or birch floorboards and daylight, sunset or moonlight. Try petting the cat, switching the garden fountain or lounge fireplace on and off, or adjusting the lights and ceiling fans. The app remembers your appearance and camera preferences on this device.

Select a door directly, choose a room from **Rooms**, or click the floor to walk. Switch characters from the top bar or press C. You can also select a seated relative in the family lounge. All characters share one collection.

| Control | Action |
| --- | --- |
| Trackpad or mouse | Click to walk or approach an object, drag to turn the view, scroll to zoom |
| Arrow keys or WASD | Walk relative to your view, interrupt a route or stand up |
| 1 / 2 / 3 / 4 | First person / third person / overview / over the shoulder |
| Mouse look | Look around without dragging, click at the crosshair, press Esc to release the pointer |
| V | Cycle through third person, first person and overview. Use the camera menu for any of the four views. |
| H or ⛶ | Expand the scene and hide the room toolbar. Press H or × again to restore it. |
| I / K and J / L | Look up / down and left / right in perspective views |
| E / F | Interact with the nearby object / cycle through nearby objects |
| R / Q | Use the item in hand / walk back and return it |
| Phone or tablet | Tap the floor or objects, hold the on-screen arrows to walk, drag to rotate, pinch or use + and − to zoom |

Third person follows your character. In tight spaces the camera moves to eye level to avoid passing through walls. Press ◎ to reset the angle and zoom in the current view. The item panel shows what you are carrying. Pick up a book, then choose **Open** to turn through the reading journal with the buttons, a swipe or the left and right keys or **Details** to log progress. Choose **Attach PDF or text** to store a personal copy and read it inside the app. The supplied catalog contains metadata and cover art. Attachments also appear under **My e-books**, where you can delete them. Changing the title or author can require attaching the file again.

Try a cup on the library side table, vinyl records on the music wall, the family album, the study robot, orchids or a potted plant. Tap a lamp or window to change the lighting. Tap an armchair to sit and move to stand up. Picking up a different item, switching rooms or rebuilding the racks returns your previous item automatically.

The house uses WebGL 2. If WebGL is unavailable, a lighter Canvas 2D renderer keeps the 3D rooms, walking and camera controls available at a lower resolution with simplified lighting. If both fail, the app offers [still views](rooms.png) and room buttons. Still mode uses the older room illustrations, with shared images for the new rooms.

- **Library** unlocks with the password you chose. Leaving the library for the living room, another room or the garden locks it again. The library shows up to ten genre racks at a time. The freestanding racks display books on both sides. Select **Find a book** or approach the librarian to search by title, author or genre. Choose a result and follow the guided walk to the gold frame. Press E or tap **Take** to pick it up. Use movement keys to cancel the route. Books beyond the physical rack capacity open in Details. Walk between the stacks and choose a cover to pick up the book. Decorative spines open the corresponding genre shelf. Tap a book, a rack label or a genre in the rack selector. Each 3D rack displays up to 52 titles. The genre shelf includes every title. **All books** opens the complete library and its tools. **Library design** combines Heritage arches, Classic timber or Steel & light construction with Grand stacks, Gallery or Chevron layouts and four finishes. You can change the lighting separately.
- **Reading gallery** takes you to the lift on the right side of the library. Bring a book upstairs and select a chair by a window. Select the desk lamp or tabletop to open the book, time your reading or update your page. On the gallery, choose **Book stacks** to go down or use **Return** to take a carried book back to its rack. **Library design** changes the rack finish, construction, layout, lighting and wood floors.
- Open a book and press **Full screen 3D**. Drag to rotate, pinch or scroll to zoom, or use the buttons. Arrow keys rotate and + or − adjusts zoom. The viewer fills the app even when native browser fullscreen is unavailable.
- **E-books & search** opens the library computer. Import PDF and plain text files under **My e-books**. **Find books & PDFs** searches Open Library and the Internet Archive for catalog entries and openly licensed PDFs. Select a record to add it to the wishlist, or choose **Read in computer** for available editions. PDF viewing depends on the browser, embedding permissions and source availability. Use **Open separately** if the embedded viewer is blocked. Online services receive the search text.
- **Music & art** has a local audio player, playable keys and a sketchbook. Load your own audio files with the record player.
- **Computer lab** has an HTML/CSS editor with a sandboxed preview and a study checklist.
- **Family lounge** has space for notes for Mother, Father, Sister and you. These notes are local and outside the library lock.

## Life at home

[Living room and kitchen](house-preview.png) · [Balcony at sunset](balcony-preview.png) · [Memory room](memory-preview.png)

These previews show the software renderer. The interactive buttons appear inside the running app.

Family members walk between activities on the ground floor. Their routine changes every 40 seconds, with different activities for morning, afternoon, evening and night. Click a family member to join in or switch characters. The TV opens a landscape channel, music or a photo slideshow. Try a recipe in the kitchen, tap the fridge to make a shopping list, or play fetch with Sunny in the garden.

**Rooms → Home controls** shows the current activities and switches for lamps, fans, TV and automatic lighting. Choose **Match light to time** to follow the local clock. Choosing a different light manually overrides the automatic cycle.

**Rooms → Computer** and the computer screens open an in-game desktop with apps, a calculator, local music search, a diary, an editor and a study board. Library tools respect the library lock. The desktop runs in the PWA and has no access to other apps on your device.

Choose **Background music → Add music** to import audio files from your device. Give a track a mood such as “mild” or “study” and search by mood or filename. The library gramophone and music room record player use the same collection. Playback starts at low volume and continues across rooms. Use **♫** to pause, stop or switch recordings. The app includes no recordings or streaming catalog.

**Memory room → Open albums** lets you name an album, add JPEG, PNG or WebP photos, edit captions and start a slideshow. Close the album to see the five most recently added pictures framed in 3D. Select a frame to open the corresponding photo. You can listen to your music during slideshows.

The optional fictional companion story begins on the balcony. Choose **Our story**, give your companion a name and explore the music and memory rooms together. Your choices stay on this device. You can hide the companion under **Home controls**.

Photos, music, the story and home notes are saved outside the library lock in this browser profile. Anyone using the same profile can access them. They are excluded from library exports and the published app. Keep separate copies of your files.

## Register a face

At the library door, type the password and choose **Register a new face**. Enter a name, choose **Start camera & register**, then allow camera access and face the camera in good light. The camera captures four matching samples. Next time choose **Use camera to unlock**. Manage or remove faces under **Face unlock** inside the library, with another password check. Only register consenting people.

This is a client-side privacy screen. The library and profiles are not encrypted. A person with access to browser storage or the site source can bypass the screen. The camera match has no liveness detection, so a photograph or recording could work. Keep sensitive material outside the app.

The app requests camera access only for enrollment and unlock. It uses [face-api.js 0.22.2](https://github.com/justadudewhohacks/face-api.js/releases/tag/0.22.2) in a sandboxed frame. An internet connection is needed to load the recognition library and models from jsDelivr. The app processes frames locally and saves names and numeric face templates on this device, outside library backups. Camera access requires permission and a [secure browser context](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia). Use the password if the camera or models are unavailable.

## Privacy and storage

Diary entries, family notes and appearance settings are outside the library lock. The starter titles and initial shelves are in books.js and model.js. Use private hosting if the list should stay private. Anyone who can access a hosted copy can see the starter collection. Edits, notes, reading sessions and uploaded images stay in your browser's IndexedDB with local storage as a fallback. Each origin and browser profile has a separate library. Keep a backup in **More** before changing devices or clearing data. Restoring a backup replaces the current library. Avoid editing in two tabs at once. Library exports contain the catalog, reading data and uploaded book images. They exclude e-book files, music, face templates, room settings, sketches, code, study tasks and family notes. Keep originals and independent backups of those items.

## Book covers and page counts

After updating the files, open the app online, close all Bookshelf tabs and reopen at the same address. Keep your site data. The app matches existing books by title and author, so you can keep your current library and reading history.

Save a title and author or an ISBN. The book appears immediately. Bookshelf searches for missing details in the background and retries when the device comes back online. You can also choose **More → Find missing details**. Keep the app open for the lookup. A designed jacket shows the title and author while the image is unavailable. The author line reads “Unknown author” if neither the user nor the catalog supplied one.

Page counts appear under the books. The app includes [catalog counts for 32 starter editions](PAGE-SOURCES.md). An ≈ marks a work-level median from Open Library. Counts can vary by edition. Where a reliable number is unavailable, you’ll see “Pages unknown”. Use **Edit book** to change the title, author, ISBN, page count, current position, genres, shelf, finish date and cover. Clear the total and save to look it up again. Correcting your position here does not log a reading session. Choose **Save progress** to log pages.

Bookshelf sends the ISBN or title and author to [Open Library](https://openlibrary.org/dev/docs/api/search) for missing metadata. If you enter a restricted browser key under **More → Google Books**, it checks [Google Books](https://developers.google.com/books/docs/v1/using) first. The key stays in browser storage and is used in requests to Google. Backups exclude the key. No key is needed for Open Library.

Published artwork loads from publisher, bookseller and catalog image servers. Image requests use the artwork URL, ISBN or catalog identifier. The app caches loaded covers when browser storage permits. Backups preserve uploaded images and edition choices. Online artwork downloads again when restoring on another device. Choose **Use designed cover** to keep the generated jacket. The title-only match for *20 Great Indians* may differ from the Prashant edition. *Love Letters & Secret Diaries of Saint Dracula* has no confirmed cover in the starter catalog.

## Reading

- Select a cover, then drag the book or adjust the rotation slider. Use Edit book for details, cover, genres and finish date.
- Record the current page and optionally the minutes read, or start the timer and return using the timer banner. The timer measures elapsed wall time, including time away. Stop and log to record a session.
- Page totals count forward movement. Moving a marker back does not erase earlier sessions. A bookmark saves the entered page and note separately from progress.
- Saving the last page marks the book finished. The annual challenge counts books currently finished with a finish date this year. Set dates for previously finished books in Edit book.
- Four and five star ratings and favorites influence the suggestions in Insights. Reviews are private. There is no external account or synchronization.

## Maintenance

Run `node test.cjs`, `node reading-test.cjs` and `node house-test.cjs` for library, geometry, interaction and access-flow simulations. The house test uses the bundled Three.js 0.183.2 engine with a mock GPU renderer. Run `SOFTWARE_TEST=1 node house-test.cjs` to draw pixels with the software renderer or set `TOUCH_TEST=Android` or `TOUCH_TEST=iPad` to test touch controls. See [Three.js license](THREE-LICENSE.txt). Change the cache version in sw.js with each release to refresh the offline files. Close all open app tabs after an update.
