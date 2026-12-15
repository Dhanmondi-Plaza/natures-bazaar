export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  const origin = `https://${req.headers.host}`;
  if (req.headers.origin !== origin) return res.status(403).json({ error: 'Submit from the Nature’s Bazaar website.' });
  if (!req.headers['content-type']?.startsWith('application/json')) return res.status(415).json({ error: 'Invalid submission.' });
  const webhook = process.env.VERCEL_ENV === 'preview' ? process.env.PREVIEW_GHL_WEBHOOK_URL : process.env.GHL_WEBHOOK_URL;
  if (!webhook) return res.status(503).json({ error: 'Inquiries are temporarily unavailable.' });
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) return res.status(400).json({ error: 'Invalid submission.' });
  if (Buffer.byteLength(JSON.stringify(body)) > 16384) return res.status(413).json({ error: 'Inquiry is too large.' });
  const field = (key, max) => typeof body?.[key] === 'string' ? body[key].trim().slice(0, max) : '';
  const name = field('name', 120), email = field('email', 254), phone = field('phone', 40);
  const interest = field('interest', 80), message = field('message', 1500), link = field('link', 300);
  if (!name || !/^\S+@\S+\.\S+$/.test(email) || !['Product / brand request', 'Opening updates', 'Supplier inquiry', 'Team opportunity', 'Other inquiry'].includes(interest))
    return res.status(400).json({ error: 'Check the required fields.' });
  if (link) { try { if (!['http:', 'https:'].includes(new URL(link).protocol)) throw new Error(); } catch { return res.status(400).json({ error: 'Enter a valid website link.' }); } }
  try {
    const destination = new URL(webhook);
    if (destination.protocol !== 'https:' || destination.username || destination.password) throw new Error();
  } catch { return res.status(503).json({ error: 'Inquiries are temporarily unavailable.' }); }
  const utm=Object.fromEntries(['utm_source','utm_medium','utm_campaign','utm_content','utm_term'].filter(k=>typeof body[k]==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(body[k])).map(k=>[k,body[k]]));
  let page;
  try { page = new URL(field('page_url', 500)); } catch { return res.status(400).json({ error: 'Invalid page.' }); }
  if (page.origin !== origin) return res.status(400).json({ error: 'Invalid page.' });
  const [firstName, ...lastNameParts] = name.split(/\s+/);
  try {
    const response = await fetch(webhook, {
      redirect: 'error',
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name, first_name: firstName, last_name: lastNameParts.join(' '),
        email, phone, interest, message, details: message, link,
        ...utm, brand: 'Nature’s Bazaar', form_name: 'Website inquiry', email_consent: interest === 'Opening updates' ? 'yes' : 'no', sms_consent: 'no', page_url: page.origin + '/',
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error('Delivery failed');
    if(process.env.BIO_RECEIPT_KEY && utm.utm_source && utm.utm_campaign && utm.utm_term){
      try{
        const result=await fetch('https://www.dhanmondiplaza.com/api/bio',{
          method:'POST',redirect:'error',signal:AbortSignal.timeout(2200),
          headers:{'Content-Type':'application/json',Authorization:'Bearer '+process.env.BIO_RECEIPT_KEY},
          body:JSON.stringify({brand:'natures-bazaar',platform:utm.utm_source,campaign:utm.utm_campaign,action:utm.utm_term})
        });
        if(!result.ok)console.warn('Bio reporting unavailable');
      }catch{console.warn('Bio reporting unavailable')}
    }
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({ error: 'Could not send your inquiry. Please try again.' });
  }
}

