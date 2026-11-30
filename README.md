# CampusGear

A multi-vendor marketplace for renting media and creator equipment (cameras, lenses, microphones, speakers, cables, lighting and more) across campuses and creator hubs in Nigeria.

Innovation and New Technologies, CA project by Ethan Onimisi Ogogo (matric number 24120111071).

## Live demo
URL: (add your Render link here)

The free host sleeps after 15 minutes of no traffic, so the first load can take about a minute. Data resets when it restarts, and the app re-creates the sample data on its own.

## Demo logins
| Role | Email | Password |
| --- | --- | --- |
| Customer | student@campusgear.ng | student123 |
| Vendor staff (Frame Lab, PAU) | v1@campusgear.ng | staff123 |
| Admin (all vendors) | admin@campusgear.ng | admin123 |

Vendors 1 to 30 (`v1@` to `v30@campusgear.ng`) all use `staff123`. Anyone can also sign up as a customer or become a vendor.

## What to try
1. Browse the catalogue, filter by location, category, type and dates.
2. Open an item, choose units, days and a start date, and check the calendar.
3. Log in as the customer and request the gear.
4. Log in as the vendor, approve the request, mark it collected and returned, and restock items.

## Tech
- Front end: one HTML page (`public/index.html`), plain JavaScript.
- Back end: Node.js and Express (`server.js`).
- Database: SQLite via better-sqlite3, in `campusgear2.db`, created and filled on first start (set `DB_PATH` to change where it is stored).

## Run locally
```
npm install
npm start
```
Then open http://localhost:3000

## Limits
Sample data only. Payments are assumed to happen at pickup. Item pictures are drawings. Vendor identity is not verified.
