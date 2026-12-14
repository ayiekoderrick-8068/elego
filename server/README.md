# Elego server

Fastify + SQLite (node:sqlite, Node 22.5+). Auth only so far: register, login, logout, me, profile, password.

- Run: cd server && npm install && npm run dev (listens on 127.0.0.1:8787; the app proxies /api to it in dev).
- Test: npm test. Typecheck: npm run typecheck.
- Drivers cannot self-register: DRIVER_PASSWORD=... npm run create-driver -- "Full Name" 0712345678
- Env: DATABASE_PATH, PORT, HOST, ALLOWED_ORIGINS (comma list), NODE_ENV=production (Secure cookies; serve behind TLS).
- Not built yet: phone/OTP verification and password reset (need an SMS provider), rides, payments (need provider credentials).
- Passwords: scrypt. Sessions: random token in an httpOnly SameSite=Lax cookie, only its SHA-256 stored. Login is rate-limited and locks after 5 failures.
