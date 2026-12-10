// edge-functions/api/health.ts
export async function onRequest(context: any) {
  return new Response(
    JSON.stringify({
      status: "okk",
      timestamp: new Date().toISOString(),
      service: "fate-relief-api"
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*"
      }
    }
  );
}