// Preload only in the dev server subprocess so tests never reach GitHub or mlab.
import { fixture } from "./release-fixture.mjs";

const { fetchUrl, requests } = fixture();
globalThis.fetch = async (url, options) => {
  if (process.env.TEST_OFFLINE === "1") throw new Error("offline");
  if (!requests.length && !url.endsWith("/releases/latest")) throw new Error("Expected latest release");
  if (requests.includes(url)) throw new Error("Repeated release lookup");
  return fetchUrl(url, options);
};
