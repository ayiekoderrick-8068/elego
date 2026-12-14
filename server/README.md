# Elego server

Fastify + SQLite (node:sqlite, Node 22.5+). Auth only so far: register, login, logout, me, profile, password.

- Run: cd server && npm install && npm run dev (listens on 127.0.0.1:8787; the app proxies /api to it in dev).
- Test: npm test. Typecheck: npm run typecheck.
- Drivers cannot self-register: DRIVER_PASSWORD=... npm run create-driver -- "Full Name" 0712345678
- Env: DATABASE_PATH, PORT, HOST, ALLOWED_ORIGINS (comma list), NODE_ENV=production (Secure cookies; serve behind TLS).
- Not built yet: phone/OTP verification and password reset (need an SMS provider), rides, payments (need provider credentials).
- Passwords: scrypt. Sessions: random token in an httpOnly SameSite=Lax cookie, only its SHA-256 stored. Login is rate-limited and locks after 5 failures.

## Rides (passenger + driver)
- Passenger: POST /api/rides, GET /api/rides/current, POST /api/rides/current/cancel.
- Driver: GET /api/driver/requests, GET /api/driver/rides/current, POST /api/driver/rides/:id/accept, POST /api/driver/rides/:id/status (arrived, in_progress, completed in order).
- One active ride per passenger and per driver (enforced by unique indexes). Roles and ownership are checked on every route; drivers never see passenger contact details.
- Fares are not handled yet: pricing needs a distance source and a pricing decision, and the server will never trust a client-sent fare.
- Trips: GET /api/rides/history (passenger: rides booked; driver: rides driven, rider first name only). Finished rides only, newest 50.
- Ratings: POST /api/rides/:id/rating (rider, completed trip, once), GET /api/driver/ratings.
- Messages: GET/POST /api/messages (own active ride only; 500 chars; clientId for safe retries).
- Sync: GET/PUT /api/sync/places and /api/sync/contacts (versioned; stale write returns 409 with the current list).
- Account: POST /api/account/export and /api/account/delete (password required; deletion anonymises, see account.ts).
