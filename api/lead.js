import intake from '../lib/intake.cjs';
const {throttle,deliver} = intake;
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  const origin = `https://${req.headers.host}`;
  if (req.headers.origin !== origin) return res.status(403).json({ error: 'Submit from the Nature’s Bazaar website.' });
  const blocked = throttle(req,res);
  if (blocked) return res.status(blocked).json({error:'Please try again later.'});
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) return res.status(415).json({ error: 'Invalid submission.' });
  const body = req.body;
  if (body?.website || !body || typeof body !== 'object' || Array.isArray(body)) return res.status(400).json({ error: 'Invalid submission.' });
  if (Buffer.byteLength(JSON.stringify(body)) > 16384) return res.status(413).json({ error: 'Inquiry is too large.' });
  for (const [key,max] of Object.entries({name:120,email:254,phone:40,interest:80,message:1500,link:300,page_url:500})) {
    if (body[key] != null && (typeof body[key] !== 'string' || body[key].length > max)) return res.status(400).json({error:'Invalid field.'});
  }
  const field = (key, max) => typeof body?.[key] === 'string' ? body[key].trim().slice(0, max) : '';
  const name = field('name', 120), email = field('email', 254), phone = field('phone', 40);
  const interest = field('interest', 80), message = field('message', 1500), link = field('link', 300);
  if ((phone && !/^\+?[0-9 ().-]{7,40}$/.test(phone)) || !name || !/^\S+@\S+\.\S+$/.test(email) || !['Product / brand request', 'Opening updates', 'Supplier inquiry', 'Team opportunity', 'Other inquiry'].includes(interest))
    return res.status(400).json({ error: 'Check the required fields.' });
  if (link) { try { if (new URL(link).username || new URL(link).password || !['http:', 'https:'].includes(new URL(link).protocol)) throw new Error(); } catch { return res.status(400).json({ error: 'Enter a valid website link.' }); } }
  const routes = {
  "Product / brand request": "assortment",
  "Supplier inquiry": "sourcing",
  "Opening updates": "opening_updates",
  "Team opportunity": "hiring",
  "Other inquiry": "general"
};
  const route = routes[interest];
  let page;
  try { page = new URL(field('page_url', 500)); } catch { return res.status(400).json({ error: 'Invalid page.' }); }
  if (page.origin !== origin) return res.status(400).json({ error: 'Invalid page.' });
  const [firstName, ...lastNameParts] = name.split(/\s+/);
  return deliver(req,res,'market',{
        name, first_name: firstName, last_name: lastNameParts.join(' '),
        email, phone, interest, inquiry_route: route, message, details: message, link,
        brand: 'Nature’s Bazaar', form_name: 'Website inquiry', email_consent: interest === 'Opening updates' ? 'yes' : 'no', sms_consent: 'no', page_url: page.origin + '/',
      },route);
}
