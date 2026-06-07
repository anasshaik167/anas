export const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('CORS_ALLOW_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-razorpay-signature, stripe-signature',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export function preflight(): Response {
  return new Response('ok', { headers: corsHeaders })
}
