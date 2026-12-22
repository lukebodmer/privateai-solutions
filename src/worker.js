/**
 * The only server-side code on the site: the contact, booking and blog
 * subscribe forms.
 *
 * Every page is a static asset served straight out of dist. This Worker runs
 * for /api/* only (assets.run_worker_first in wrangler.jsonc), and a
 * submission is sent through the Resend API to info@privateai.solutions, with
 * the visitor's address in Reply-To so that replying goes back to them.
 *
 * The Worker stores nothing: the message or subscriber goes straight to
 * Resend, which delivers it to the inbox. Resend retains its own delivery
 * logs on its plan's schedule.
 */

const DESTINATION = 'info@privateai.solutions';
const FROM = 'Private AI Solutions <noreply@send.privateai.solutions>';
const MAX_BODY = 20_000;

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/contact') {
      if (request.method !== 'POST') return methodNotAllowed();
      return submit(request, env);
    }
    if (pathname === '/api/subscribe') {
      if (request.method !== 'POST') return methodNotAllowed();
      return subscribe(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};

function methodNotAllowed() {
  return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
}

/**
 * Send a notification through Resend over HTTPS. Workers cannot open SMTP
 * connections, and Proton does not offer a transactional sending API, so form
 * delivery uses Resend on the send.privateai.solutions subdomain.
 */
async function sendMail(env, { replyTo, subject, text, html }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: FROM,
      to: [DESTINATION],
      reply_to: replyTo,
      subject,
      text,
      html,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Resend ${res.status}: ${detail.slice(0, 300)}`);
  }
}

async function submit(request, env) {
  if (!(request.headers.get('content-type') ?? '').includes('application/x-www-form-urlencoded')) {
    return fail('Unsupported request body.', 415);
  }
  const body = await request.text();
  if (body.length > MAX_BODY) return fail('That message is too long.', 413);

  const form = new URLSearchParams(body);
  const booking = form.get('form') === 'book';
  // A field no visitor sees. A bot that fills it gets the same answer a person
  // does, so it learns nothing about why it failed.
  if (form.get('website')) return back(booking);

  const name = line(form.get('name'));
  const email = line(form.get('email'));
  const firm = line(form.get('firm'));
  const phone = line(form.get('phone'));
  const team = line(form.get('team'));
  const message = (form.get('body') ?? '').trim();
  const times = (form.get('times') ?? '').trim();

  if (!email || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return fail('Please give a valid email address and a message.', 400, booking);
  }
  if (booking && !times) {
    return fail('Please suggest a few times that work for you.', 400, booking);
  }

  const subject = booking
    ? `Consultation request — ${name || email}`
    : `Contact form — ${name || email}`;

  const text = booking
    ? [
        name ? `Name:  ${name}` : null,
        `Email: ${email}`,
        firm ? `Firm:  ${firm}` : null,
        phone ? `Phone: ${phone}` : null,
        team ? `People: ${team}` : null,
        '',
        'Preferred times:',
        times,
        '',
        'What they want to run:',
        message,
      ].filter(v => v !== null).join('\n')
    : [name ? `Name:  ${name}` : null, `Email: ${email}`, '', message].filter(Boolean).join('\n');

  const html = booking
    ? [
        name ? `<p><strong>Name:</strong> ${escape(name)}</p>` : '',
        `<p><strong>Email:</strong> ${escape(email)}</p>`,
        firm ? `<p><strong>Firm:</strong> ${escape(firm)}</p>` : '',
        phone ? `<p><strong>Phone:</strong> ${escape(phone)}</p>` : '',
        team ? `<p><strong>People:</strong> ${escape(team)}</p>` : '',
        `<p><strong>Preferred times:</strong></p><p style="white-space:pre-wrap">${escape(times)}</p>`,
        `<p><strong>What they want to run:</strong></p><p style="white-space:pre-wrap">${escape(message)}</p>`,
      ].join('')
    : [
        name ? `<p><strong>Name:</strong> ${escape(name)}</p>` : '',
        `<p><strong>Email:</strong> ${escape(email)}</p>`,
        `<p style="white-space:pre-wrap">${escape(message)}</p>`,
      ].join('');

  try {
    await sendMail(env, { replyTo: email, subject, text, html });
  } catch (err) {
    console.error('form send failed', err?.message ?? err);
    return fail('The message could not be sent. Please email info@privateai.solutions directly.', 500, booking);
  }
  return back(booking);
}

async function subscribe(request, env) {
  const wantsJson = (request.headers.get('accept') ?? '').includes('application/json');
  if (!(request.headers.get('content-type') ?? '').includes('application/x-www-form-urlencoded')) {
    return subFail('Unsupported request body.', 415, wantsJson);
  }
  const body = await request.text();
  if (body.length > MAX_BODY) return subFail('That request is too long.', 413, wantsJson);

  const form = new URLSearchParams(body);
  // The same hidden field as the contact form: a bot gets the same answer a
  // person does, without an email being sent.
  if (form.get('website')) return subOk(wantsJson, '/blog/');

  const email = line(form.get('email'));
  const page = line(form.get('page'));
  const source = page.startsWith('/blog/') ? page : '/blog/';
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return subFail('Please give a valid email address.', 400, wantsJson);
  }

  try {
    await sendMail(env, {
      replyTo: email,
      subject: `Blog subscriber — ${email}`,
      text: `New subscriber to blog posts:\n\nEmail: ${email}\nPage:   ${source}`,
      html: `<p><strong>Email:</strong> ${escape(email)}</p><p><strong>Page:</strong> ${escape(source)}</p>`,
    });
  } catch (err) {
    console.error('subscribe send failed', err?.message ?? err);
    return subFail('The subscription could not be saved. Please email info@privateai.solutions directly.', 500, wantsJson);
  }
  return subOk(wantsJson, source);
}

function subOk(wantsJson, source) {
  if (wantsJson) {
    return new Response(JSON.stringify({ ok: true }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }
  const href = source.startsWith('/blog/') ? source : '/blog/';
  return new Response(
    `<!doctype html><meta charset="utf-8"><title>Subscribed</title>` +
    `<body style="font:16px/1.5 system-ui;max-width:36rem;margin:4rem auto;padding:0 1rem">` +
    `<h1 style="font-size:1.5rem">Subscribed</h1>` +
    `<p>Thanks. You will get an email when a new post is published.</p>` +
    `<p><a href="${escape(href)}">Back to the article</a></p>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}

function subFail(message, status, wantsJson) {
  if (wantsJson) {
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return new Response(
    `<!doctype html><meta charset="utf-8"><title>Subscription not saved</title>` +
    `<body style="font:16px/1.5 system-ui;max-width:36rem;margin:4rem auto;padding:0 1rem">` +
    `<h1 style="font-size:1.5rem">Subscription not saved</h1>` +
    `<p>${escape(message)}</p><p><a href="/blog/">Back to the blog</a></p>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}

/** One line of user input: trimmed, with anything that would split a header removed. */
function line(value) {
  return (value ?? '').replace(/[\r\n]+/g, ' ').trim();
}

function escape(s) {
  return s.replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function back(booking) {
  return new Response(null, {
    status: 303,
    headers: { Location: booking ? '/book/thanks/' : '/contact/thanks/' },
  });
}

function fail(message, status, booking = false) {
  const [href, label] = booking ? ['/book/', 'Back to booking'] : ['/contact/', 'Back to contact'];
  return new Response(
    `<!doctype html><meta charset="utf-8"><title>Message not sent</title>` +
    `<body style="font:16px/1.5 system-ui;max-width:36rem;margin:4rem auto;padding:0 1rem">` +
    `<h1 style="font-size:1.5rem">Message not sent</h1>` +
    `<p>${escape(message)}</p><p><a href="${href}">${label}</a></p>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}
