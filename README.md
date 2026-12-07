# Discoteca

**Your record collection, your way.** Discoteca is a small web app that sits on top of your [Discogs](https://www.discogs.com) collection. Discogs stays the catalog of *what* each record is. Discoteca keeps everything Discogs doesn't track: *where* the record lives on your shelves, when you last played it, what you paid, when you cleaned it, your tags and notes. It also helps you decide what to spin tonight.

[Leia em português](README.pt-BR.md)

![The collection as a wall of covers](docs/screenshots/collection.jpg)

## Why

Discogs is great for cataloging, but it isn't built for living with a collection day to day. I wanted something faster to browse, nicer to look at, and able to answer questions like "where is that record?", "what haven't I played in six months?" or "how much have I spent on jazz?". So Discoteca imports your collection from Discogs and adds a layer that is all yours.

Syncing **only reads** from Discogs. Nothing is ever changed on your account.

## What it does

### Browse the collection

- A wall of covers, or a compact list.
- Instant search across artist, title, **track names**, label, catalog number, tags and notes. Search for a song and the card says which track matched. Press `/` to jump to the search box.
- **Do I have this one?** At a record store or fair, scan the barcode with your phone camera (or type its numbers) and see right away whether the record is already in your collection.
- Filters by genre, style, decade, format, shelf, tag, country and Discogs folder, plus quick toggles for favorites, never played and records without a shelf.
- Sort by recently added, artist, title, year, most played, longest since played, shelf or Discogs rating.
- Every filter lives in the URL, so a filtered view can be bookmarked.

### Everything about a record

![Record detail with tracks, credits and your own notes](docs/screenshots/record.jpg)

- Tracklist grouped by side, credits, barcode and matrix/runout, release notes and videos.
- How many people have it, want it or are selling it on Discogs.
- **My copy**: shelf and position, price paid, where and when you bought it, last cleaning, favorite, tags and free notes. It saves as you type.
- **Plays**: tap "Playing it now", or log an older play with its date. The history stays with the record, and a deleted play can be undone.
- Walk to the previous or next record with the arrows, the keyboard or a swipe on the phone, in the order of the screen you came from. **Share** sends the record's link.

### Your Discogs folders become shelves

If you already use Discogs folders for physical places ("Shelf 1", "Crate", "Living room"), Discoteca uses them as the shelf automatically. Move a record to another folder on Discogs and the shelf updates on the next sync. Type a shelf in the app and it wins over the folder.

The **Shelves** screen shows each shelf as a row of covers in position order, to find a record in the furniture.

### What should I play today?

![Random pick showing where the record is](docs/screenshots/random.jpg)

Let the collection choose, optionally narrowed by genre, style, decade, shelf, tag, or "not played for 3+ months". It tells you which shelf to pull it from, and logs the play with one tap.

Mark records to **play later** and they wait in a queue on this screen; the draw can come from the queue only. Playing a record takes it off the queue.

### Stats

![Collection stats](docs/screenshots/stats.jpg)

Records by decade, genre, style, artist, label, country, format and shelf. You also get the most played records, plays by month, recently played, total spent, the estimated Discogs value of the collection, and how much of it already has a shelf. Click any bar to see those records.

Listening numbers too: your listening streak, plays by weekday, the genres you actually play (by plays, not by records owned) and the records you haven't played for the longest. Everything that is yours can be exported as CSV or JSON from the Sync screen.

### On your phone

<img src="docs/screenshots/mobile.jpg" alt="Discoteca on a phone" width="300">

The layout works on phones too, and it can be added to the home screen like an app. Your notes live on the server, so phone and computer always show the same thing. The app keeps the last collection it saw on the device, so it opens instantly, even offline, and then fetches only what changed.

### On the TV

Open the site with `?tv=1` (or from a TV browser) and it switches to a remote-control mode: arrows move between records, OK opens one, Back closes it. For Samsung TVs, `tv/` holds a small Tizen app with its own icon: `python tv/build.py https://your-site` builds the package.

### English and Portuguese

The app follows your browser language (English or Brazilian Portuguese) and can be switched in Sync → Settings. The currency for prices is also a setting. Translations are welcome: they all live in [`public/js/i18n.js`](public/js/i18n.js).

## How syncing works

1. You create a personal token on Discogs and give it to your Discoteca server.
2. Your **browser** fetches your collection from the Discogs API, within the Discogs rate limit, and the server stores it. The list of records arrives in seconds. Tracks and credits for each record follow at about 50 records per minute the first time; you can use the app meanwhile.
3. Later syncs only fetch what changed. The app also syncs by itself when you open it and the last sync is more than a day old.

Records you remove from Discogs disappear from Discoteca on the next sync. Your notes about them are kept.

## Running your own

Discoteca is meant to be self-hosted: each person runs their own copy, protected by a password they choose. It is built for **Cloudflare Workers** with a **D1** database, and it fits the free plan. It has no build step and no runtime dependencies; [Wrangler](https://developers.cloudflare.com/workers/wrangler/) is the only dev dependency.

<details>
<summary>The short version, if you know your way around Wrangler</summary>

```bash
npm install
npx wrangler d1 create discoteca        # put the printed database_id in wrangler.jsonc
npm run db:remote                       # create the tables
npm run deploy
npx wrangler secret put DISCOGS_TOKEN   # from discogs.com/settings/developers
npx wrangler secret put APP_PASSWORD    # the password to sign in to the app
```

To run it locally, copy `.dev.vars.example` to `.dev.vars`, fill it in, then run `npm run db:local` and `npm run dev`.

</details>

Hosting it somewhere else means adapting the `worker/` folder. The interface in `public/` is plain HTML, CSS and JavaScript.

## Show your collection to friends (optional)

By default the whole site asks for the password. Set `PUBLIC_CATALOG` to `"true"` in `wrangler.jsonc` and anyone with the link can browse your collection and use the random picker. They see shelves, tags and how many times each record was played, read-only.

Stats, sync and all editing stay behind the password, for you (and whoever you share it with). Anything about money is never sent to visitors, and neither are purchase details or personal notes: price paid, total spent, Discogs value, where and when you bought it, your notes and free-text Discogs fields. A **Sign in** button sits at the top for the owners.

`SITE_TITLE` sets the name at the top, for example `"Jazz's records"`. The site asks search engines not to index it, so only people with the link find it.

## Privacy

- Each copy of Discoteca is yours, behind its own password. There is no shared server and no account to create.
- Your Discogs token is stored as a server secret. It is only handed to devices that signed in with the password, because the browser is what talks to Discogs.
- Nothing is sent anywhere except your own server and the Discogs API.

## License

[GPL-3.0](LICENSE). You can use, study, change and share it. If you distribute a modified version, share its source under the same license.

Discoteca is not affiliated with, endorsed by or sponsored by Discogs. It uses the Discogs API, and record data is provided by Discogs. "Discogs" is a trademark of Zink Media, LLC.
