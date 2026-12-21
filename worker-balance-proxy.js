// Cloudflare Worker tùy chọn để đồng bộ số dư thật từ CKEY.VN (không CORS)
// Triển khai miễn phí trên tài khoản Cloudflare cá nhân của bạn:
// 1. Vào Workers & Pages -> Create Worker -> dán code này -> Deploy.
// 2. Copy URL Worker (vd: https://ckey-balance.tenban.workers.dev) dán vào
//    phần "Đồng bộ trực tiếp" trong cửa sổ Số dư & Chi phí CKEY trên web chat.
//
// Bảo mật: Nên đặt biến môi trường ALLOWED_ORIGIN = https://kyrishaki.github.io
// (hoặc domain web của bạn) trong Settings -> Variables của Worker.

export default {
  async fetch(request, env) {
    const allowedOrigin = env.ALLOWED_ORIGIN || '*';
    const corsHeaders = {
      'Access-Control-Allow-Origin': allowedOrigin,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-CKEY-Key',
      'Access-Control-Max-Age': '86400',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    if (request.method !== 'GET') {
      return new Response(JSON.stringify({ success: false, message: 'Method not allowed' }), {
        status: 405,
        headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    const url = new URL(request.url);
    const key = request.headers.get('X-CKEY-Key') || url.searchParams.get('key') || '';
    if (!key) {
      return new Response(JSON.stringify({ success: false, message: 'Thiếu API key' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    const upstream = await fetch(`https://ckey.vn/api/profile?key=${encodeURIComponent(key)}`, {
      headers: { Accept: 'application/json' },
    });
    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  },
};
