/** Browsers ask for /favicon.ico on their own; Blimp's icon is the one in app/icon.svg. */
export function GET(request: Request) {
  return Response.redirect(new URL("/icon.svg", request.url), 308);
}
