# Mayur & Bhumika — Engagement invitation

A personal engagement invitation for Mayur and Bhumika, featuring floral artwork, an opening film, a scratch-to-reveal date, a ceremony video, a countdown and directions.

## Preview locally

With Node.js 20 or newer installed, run `npm run dev` and open http://localhost:4173. No packages or environment variables are required.

## Deploy on Vercel

1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Select **Other** as the framework. The included `vercel.json` sets the build command to `npm run build` and output directory to `dist`.
4. Click **Deploy** and share the resulting URL.

Alternatively, run `npx vercel` in this folder and follow the login prompts, then `npx vercel --prod` for production.

## Personalization

Edit `content.js` for names, date, time, venue and text. The ceremony starts at **10:00 AM IST on Friday, 11 December 2026**. The directions button opens the exact Google Maps location supplied in `event.mapsUrl`.

Background music is included at `media/song.mp3`. It starts when a guest taps to open the invitation and loops, with a floating pause/play button. Change `music.src` in `content.js` to use a different song. The scratch card uses a generated gold cover.

Artwork and videos are local. Google Fonts requires internet; system font fallbacks are provided.

Search indexing is discouraged via robots metadata. The deployed URL remains publicly accessible to anyone who has it.
