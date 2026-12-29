"use strict";
// Online-only shell v2027-02 (registration URL in app.js). Never intercept auth, PostgREST or private content.
self.addEventListener("fetch", event => {
  if (event.request.mode === "navigate" && new URL(event.request.url).origin === self.location.origin) {
    event.respondWith(fetch(event.request, {cache:"no-store"}));
  }
});
