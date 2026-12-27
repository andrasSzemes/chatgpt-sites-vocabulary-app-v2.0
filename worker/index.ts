import html from "../dist/client/index.html?raw";

export default {
  fetch(request: Request) {
    if (new URL(request.url).pathname !== "/") {
      return new Response(null, { status: 404 });
    }

    return new Response(html, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  },
};
