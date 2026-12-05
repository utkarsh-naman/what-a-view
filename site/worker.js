import { description, guidePath, hostname, title } from "./in/content.js";
import guide from "./in/import-guide/index.html";
import robots from "./in/robots.txt";
import sitemap from "./in/sitemap.xml";

const homepage = `https://${hostname}/`;
const siteName = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "WhatsZip",
  alternateName: "WhatsZip by Utnam",
  url: homepage,
});

const publicFiles = new Map([
  [guidePath, { body: guide, type: "text/html" }],
  ["/robots.txt", { body: robots, type: "text/plain" }],
  ["/sitemap.xml", { body: sitemap, type: "application/xml" }],
]);

async function searchHomepage(request, assets) {
  const assetRequest = new Request(request);
  assetRequest.headers.delete("If-None-Match");
  assetRequest.headers.delete("If-Modified-Since");
  const response = await assets.fetch(assetRequest);
  if (response.status !== 200) return response;

  const homepageResponse = new Response(response.body, response);
  homepageResponse.headers.delete("ETag");
  homepageResponse.headers.delete("Last-Modified");
  return new HTMLRewriter()
    .on("title", { element: (element) => element.setInnerContent(title) })
    .on("head", {
      element(element) {
        element.append(`
          <meta name="description" content="${description}">
          <link rel="canonical" href="${homepage}">
          <script type="application/ld+json">${siteName}</script>`, { html: true });
      },
    })
    .on("#root", {
      element(element) {
        element.setInnerContent(`
          <main>
            <h1>WhatsZip by Utnam</h1>
            <p>${description}</p>
            <p><a href="${guidePath}">How to open exported WhatsApp chats</a></p>
          </main>`, { html: true });
      },
    })
    .transform(homepageResponse);
}

export default {
  async fetch(request, { ASSETS }) {
    const url = new URL(request.url);
    if (url.hostname !== hostname || !["GET", "HEAD"].includes(request.method)) {
      return ASSETS.fetch(request);
    }

    if (url.pathname === "/") return searchHomepage(request, ASSETS);
    if (url.pathname === guidePath.slice(0, -1)) {
      url.pathname = guidePath;
      return Response.redirect(url.toString(), 308);
    }

    const file = publicFiles.get(url.pathname);
    if (!file) return ASSETS.fetch(request);
    return new Response(request.method === "HEAD" ? null : file.body, {
      headers: { "Content-Type": `${file.type}; charset=utf-8` },
    });
  },
};
