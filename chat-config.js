// Live chat settings (chat.js reads them).
// api: address of chat-server/server.py. Empty string turns the chat off: the panel then offers Telegram.
//      If server.py also serves the site (SITE_DIR), you can write: api: location.origin
// telegram: the team's Telegram username without @, for the "Message us on Telegram" button.
// On this Mac the chat talks to the local server; on the published copy (GitHub Pages) there is no server yet, so the chat is off there.
const RAP_LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
window.RAP_CHAT = { api: RAP_LOCAL_HOST ? "http://localhost:8787" : "", telegram: "rapcatering" };
