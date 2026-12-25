# Opslag voor Aan tafel!

Hiermee kan een kind op elk toestel verder spelen. De app versleutelt de voortgang op het toestel zelf, met een sleutel uit naam en code. Hier komt alleen een onleesbaar pakketje binnen.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/bbbrecht/monster-math/tree/main/opslag)

- `src/index.js`: de hele opslag, een Cloudflare Worker met een D1-database
- `test/test.mjs`: `npm run dev -- --port 8787`, daarna `npm test`
