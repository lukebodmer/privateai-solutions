/**
 * The only server-side code on the site: the contact and booking forms.
 *
 * Every page is a static asset served straight out of dist. This Worker runs
 * for /api/* only (assets.run_worker_first in wrangler.jsonc), and a
 * submission is emailed to the address the send_email binding names, with the
 * visitor's address in Reply-To so that replying goes back to them.
 *
 * Nothing is stored: the message exists in the inbox and nowhere else.
 */

const DESTINATION = 'lukejbodmer@gmail.com';
const FROM = 'noreply@privateai.solutions';
const MAX_BODY = 20_000;

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname !== '/api/contact') return env.ASSETS.fetch(request);
    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
    }
    return submit(request, env);
  },
};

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
    await env.CONTACT.send({
      to: DESTINATION,
      from: { email: FROM, name: 'Private AI Solutions' },
      replyTo: email,
      subject,
      text,
      html,
    });
  } catch (err) {
    console.error('form send failed', err?.code ?? '', err?.message ?? err);
    return fail('The message could not be sent. Please email info@privateai.solutions directly.', 500, booking);
  }
  return back(booking);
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
