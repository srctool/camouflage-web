// First: it installs the server DOM shim and defines the elements, which must happen before `lit` loads anywhere else.
import { render } from "./render.ts";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import {
  chartsPage,
  desktopPage,
  dialogPage,
  feedbackPage,
  inputsPage,
  laterPage,
  spikePage,
  structurePage,
} from "./page.ts";
import { documentShell } from "./document.ts";
import { galleryPage } from "./gallery.ts";

const port = Number(process.env["PORT"] ?? 4173);

createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${port}`);
  if (url.pathname.startsWith("/gallery/")) {
    try {
      const chunk = url.pathname.slice("/gallery/".length).replace(/[^\w.-]/g, "");
      response.writeHead(200, { "content-type": "text/javascript" });
      response.end(await readFile(new URL(`./gallery/${chunk}`, import.meta.url)));
    } catch {
      response.writeHead(404).end("Run `pnpm build` first.");
    }
    return;
  }
  // `?nojs` leaves the script out: the page must look right without it.
  const script = !url.searchParams.has("nojs");
  let title = "Camouflage spike";
  let page;
  // One client for every page: the gallery registers the demo icons on the server, so the browser must too.
  const client = "/gallery/gallery-client.js";
  if (url.pathname === "/") page = spikePage();
  else if (url.pathname === "/scenario") {
    title = "Camouflage gallery";
    page = galleryPage(
      url.searchParams.get("name") ?? "",
      url.searchParams.get("skin") ?? "minimal",
      url.searchParams.get("scheme") ?? "light",
    );
    if (page === null) {
      response.writeHead(404).end("No such scenario");
      return;
    }
  } else if (url.pathname === "/desktop") {
    title = "Camouflage desktop";
    page = desktopPage(
      url.searchParams.get("skin") ?? "minimal",
      url.searchParams.get("scheme") ?? "light",
    );
  } else if (url.pathname === "/charts") {
    title = "Camouflage charts";
    page = chartsPage(
      url.searchParams.get("skin") ?? "minimal",
      url.searchParams.get("scheme") ?? "light",
    );
  } else if (url.pathname === "/later") {
    title = "Camouflage later components";
    page = laterPage(
      url.searchParams.get("skin") ?? "minimal",
      url.searchParams.get("scheme") ?? "light",
    );
  } else if (url.pathname === "/feedback") {
    title = "Camouflage feedback and navigation";
    page = feedbackPage(
      url.searchParams.get("skin") ?? "minimal",
      url.searchParams.get("scheme") ?? "light",
    );
  } else if (url.pathname === "/structure") {
    title = "Camouflage structure";
    page = structurePage(
      url.searchParams.get("skin") ?? "minimal",
      url.searchParams.get("scheme") ?? "light",
    );
  } else if (url.pathname === "/inputs") {
    title = "Camouflage inputs";
    page = inputsPage(
      url.searchParams.get("skin") ?? "minimal",
      url.searchParams.get("scheme") ?? "light",
    );
  } else if (url.pathname === "/dialog") {
    title = "Camouflage dialog";
    page = dialogPage(
      url.searchParams.get("skin") ?? "minimal",
      url.searchParams.get("scheme") ?? "light",
    );
  } else {
    response.writeHead(404).end("Not found");
    return;
  }
  const shell = documentShell(title, script, client);
  response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  response.write(shell.head);
  // Streamed: the server rendering is an iterable of chunks.
  for (const chunk of render(page)) response.write(chunk);
  response.end(shell.tail);
}).listen(port, () => {
  console.warn(
    `Camouflage SSR sample on http://localhost:${port} (also /dialog?skin=cupertino&scheme=dark, add &nojs)`,
  );
});
