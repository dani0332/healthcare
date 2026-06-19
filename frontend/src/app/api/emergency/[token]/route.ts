export async function GET(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const target = new URL(`/emergency/${encodeURIComponent(token)}`, request.url);
  return Response.redirect(target, 307);
}
