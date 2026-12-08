# StayFinder (example app)

**Great stays under your budget.** Search 5,500 real Airbnb listings by city or neighborhood, set a max price, save favorites to a trip list, and book a night. The database guarantees that two guests can never book the same night.

- **User:** a budget traveler
- **Features:** price filter and sorting; a saved trip list (writes to the database)
- **Database challenge:** no double booking. A unique index on (listing, night) makes MongoDB refuse the second booking, even when two people click at the same instant. Try the "Two guests click Book at the same moment" button.
- **Built with:** GitHub Copilot (Agent mode), Node + Express, MongoDB Atlas

This is the example for INFO 430 Milestone 5. The starter you build from is on the `final-app` branch. The rest of this README is the starter's.

---

# Your app on real data

Build a working web app on 5,500 real Airbnb listings (photos, prices, reviews, neighborhoods).
You bring the idea. An AI agent writes the code. Everything runs in your browser: nothing to install, no VPN.

## What you turn in

| | Who | Due | What |
|---|---|---|---|
| **Check-in: First win** (1 pt) | each student | Tuesday, December 8, 11:59 pm | a screenshot at Checkpoint 4: your page showing real listings |
| **Milestone 5** (10 pts) | one per team | Wednesday, December 16, 11:59 pm | a 3 to 5 minute video (every member speaks) + your public repository link |

The video shows: the base app (2 pts), your user and two features (3 pts), your database challenge (3 pts), and building with AI: one prompt that worked, one thing the AI got wrong, how you caught it (2 pts). Full rubric on Canvas.

## Step 1 (today, on your own): the base app, in four checkpoints

### Checkpoint 1: your own copy, open in a Codespace

**What's happening.** This repository is a starter: AI rules, a connection check, and no app yet. *Use this template* (green button, upper right of this page) makes your own copy on GitHub, which becomes your team's project and your portfolio piece. Make it Public and add teammates as collaborators (Settings > Collaborators). A *Codespace* is a computer that GitHub runs for you in the cloud; GitHub shows it to you as VS Code inside a browser tab. Node, the MongoDB driver and Copilot are already installed there, so nothing gets installed on your laptop. On your copy, open one with **Code > Codespaces > Create codespace**. (Prefer your own desktop VS Code? Clone your copy and run `npm install`; you need Node installed.)

**You should see:** a browser tab that looks like VS Code, with this project's files on the left and a terminal at the bottom that has finished `npm install`.

### Checkpoint 2: connected to the database

**What's happening.** Your app needs an address and a password to reach the class MongoDB, which holds the Airbnb listings. The address is already in `.env.example`; the password is not, because this repository is public. You copy `.env.example` to a new file named `.env` and put the password in it (Canvas, Course Schedule page). `.env` never goes to GitHub (`.gitignore` blocks it). Also set `TEAM` (for example `team07`): anything your app saves goes into collections with that prefix. Then `npm run check` in the terminal tries the connection and lists what it finds.

**You should see:** green **Connected to MongoDB database "sample_airbnb"** and `listingsAndReviews: 5555 documents`.

### Checkpoint 3: the AI is building your app

**What's happening.** Copilot's chat (in VS Code's side panel) can act as an *agent*: it reads your files, writes new ones and runs commands. It follows the rules in `AGENTS.md`: a small Node server that runs the database queries, a plain web page that asks the server for data, never passwords in code. Paste this prompt and accept what it asks to do. If it only answers in text, ask it to make the changes itself.

> Look at a few real documents in sample_airbnb.listingsAndReviews first. Then build my app's first page: a search box for city or neighborhood, and the matching listings as cards with photo, name, price per night and rating. Start the server and tell me how to open it.

**You should see:** new files appearing in the file list (for example `server.js` and `public/index.html`).

### Checkpoint 4: your app shows real listings

**What's happening.** The agent starts your server inside the Codespace. Your browser loads the page, the page asks your server for listings, your server asks MongoDB, and the results come back as cards. That is the whole three-part architecture: page, server, database.

**You should see:** your own search page in a browser tab; search "Porto" and real listings appear. **Screenshot it: that's today's Check-in.**

**After your screenshot (today, on your own):** scout ideas for your team. Pick a user for an app on these listings, write 3 rules for that user in plain English (what counts as "cheap", "popular", "available"?), and ask the agent to build one feature for them on your copy. Bring the best ideas to your team.

Stuck anywhere? Paste exactly what you see (the error, or a description of the screen) into the chat and ask what to do.

## Step 2: pick your user, add two features

Decide who your app is for, then ask the agent for two features that person would want. At least one must **save** something.
Ideas: a budget traveler (price filters, a saved trip list), a host (compare my price to similar places), a reporter (which neighborhoods have the most listings), a group trip planner (vote on places).

## Step 3: one database challenge

Pick one and show it working:
- **Fast search.** Add an index that your search uses. Show documents examined before and after (Atlas or `explain()`).
- **No double booking.** Let users book nights. Two people booking the same night at the same time must not both succeed.
- **A dashboard.** A chart page fed by an aggregation pipeline the database runs (not a loop in JavaScript).

## Tips

- One feature at a time. When something breaks, paste the error into the chat.
- When a number looks wrong, ask the agent which query produced it, then check it yourself.
- Commit and sync often, so teammates get your work and you get theirs. Split work by feature.
- Replace this README's top with your app's name, a one-line pitch, a screenshot, and your video link. That's your portfolio page.
