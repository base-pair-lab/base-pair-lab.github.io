# Base Pair Lab

A 3D web game that teaches DNA replication and transcription to Class 11-12
biology students. Players build strands of the human insulin gene, one base at
a time.

- **Replicate:** DNA → DNA
- **Transcribe:** DNA → mRNA
- **Learn:** no timer, and a reason after every wrong key
- **Speed:** against the clock; a wrong key costs 3 seconds

It is a static site. There is no login, no server, and no data is collected.
Best scores and settings stay in the player's own browser.

## Run it on your computer

**Windows:** double-click `serve.cmd`. The game opens in your browser. Close the
black window to stop it. Nothing needs to be installed.

**Mac or Linux:** open a terminal in this folder and run `python3 -m http.server`,
then open <http://localhost:8000>.

Opening `index.html` directly does not work, because browsers block the game's
script files when there is no web server.

## Run the tests

Start the game as above, then open `tests.html` at the same address, for example
<http://localhost:8080/tests.html>. The page shows whether every test passed.

## Put it online with GitHub Pages

You need a free GitHub account. You do not need to install Git.

1. On GitHub, choose **New repository**. Name it, for example, `base-pair-lab`,
   set it to **Public**, and create it.
2. On the new repository's page, click **uploading an existing file**.
3. Open this folder, select everything **inside** it, and drag it onto the page.
   `index.html` must end up at the top level of the repository, not in a subfolder.
4. Wait until all files are listed, then click **Commit changes**.
5. Open **Settings**, then **Pages**. Under **Build and deployment**, set
   **Source** to **Deploy from a branch**, choose **main** and **/ (root)**, and
   click **Save**.
6. After a minute or two, the same page shows the address, such as
   `https://YOUR-NAME.github.io/base-pair-lab/`.

Then open that address on a phone, and open `tests.html` there too.

To update the site later, use **Add file**, then **Upload files**, and upload the
changed files into the same folders.

If you use Git instead:

```
git init -b main
git add .
git commit -m "Base Pair Lab"
git remote add origin https://github.com/YOUR-NAME/base-pair-lab.git
git push -u origin main
```

Then do step 5.

## Controls

| Action | Key |
| --- | --- |
| A, T, G, C, U | `A` `T` `G` `C` `U`, or `1` `2` `3` `4` `5` |
| Pause or resume | `Esc` or `P` |
| Sound on or off | `M` |
| Move through the primer | `←` and `→` |

The on-screen buttons do the same on phones and tablets.

## Graphics

**Settings** on the first page offers full 3D, low graphics and flat 2D.

- If 3D runs slowly, the game switches to low graphics by itself and says so.
- If the device has no WebGL 2, or the graphics fail during a level, the 2D view
  takes over.
- Adding `?view=2d` to the address always uses 2D.

The game needs a browser from about 2022 or later.

## What the game simplifies

- Only the coding part of the insulin gene is used (333 bases), not the whole gene
  or the full mRNA. Introns are left out.
- In Replicate, the player makes only the strand that is made continuously. The
  other new strand is made in fragments.
- The primer that starts DNA polymerase, and other enzymes, are not shown.
- The bases lie flat near the enzyme only so that the letters can be read.
- Real enzymes are much faster and rarely make mistakes.

Translation, splicing, accounts and leaderboards are not part of version 1.

## Where the sequence comes from

The insulin sequence was downloaded on 28 December 2026 and is not typed by hand.
The original files are in `data/source`:

- `NM_000207.gb` and `INS_cds.fasta`: NCBI RefSeq NM_000207.3, bases 60 to 392
- `P01308.txt`: UniProt P01308

The tests check that the game's sequence equals the NCBI files, that it translates
to the 110 amino acids of P01308, and that each level covers the right part. The
template strand is worked out from the coding strand in code.

## Files

```
index.html, css/      the page and its look
js/logic/             rules, timer, scoring, levels, saved scores (no graphics)
js/content/           primer and explanations
js/view/              3D view, 2D view and the helix shape
js/ui/                screens, buttons, pictures, sound, settings
data/                 insulin sequence and its original files
tests/, tests.html    tests
vendor/three/         Three.js 0.185.0
serve.cmd, serve.ps1  local web server for Windows
.nojekyll             tells GitHub Pages to publish the files as they are
```

To change the wording, edit `js/content`. To change levels or time limits, edit
`js/logic/levels.js`. Then run the tests again.

## Credits

- Insulin gene: NCBI Reference Sequence Database, NM_000207.3
- Insulin protein: UniProt Consortium, P01308, licensed under
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- 3D library: [Three.js](https://threejs.org), MIT licence, see `vendor/three/LICENSE`
- Terms follow NCERT Class 12 Biology, Chapters 5 and 10
