// What the seven boards in Memory lane say. This is the only file to edit when adding the story.
//
// title    a few words
// story    up to about 120 words; leave an empty line between paragraphs (longer stories scroll)
// picture  optional: a picture file next to this one, such as 'kitchen.jpg'
// alt      what the picture shows, for anyone who can't see it
// link     optional: a web address, and `linkText` for its button
//
// A board with no title yet shows "Your title goes here".
export const MEMORIES = [
  { corner: 'La Source', title: '', story: ``, picture: '', alt: '', link: '', linkText: '' },
  { corner: 'Raidillon', title: '', story: ``, picture: '', alt: '', link: '', linkText: '' },
  { corner: 'Les Combes', title: '', story: ``, picture: '', alt: '', link: '', linkText: '' },
  { corner: 'Bruxelles', title: '', story: ``, picture: '', alt: '', link: '', linkText: '' },
  { corner: 'Pouhon', title: '', story: ``, picture: '', alt: '', link: '', linkText: '' },
  { corner: 'Stavelot', title: '', story: ``, picture: '', alt: '', link: '', linkText: '' },
  { corner: 'Bus Stop', title: '', story: ``, picture: '', alt: '', link: '', linkText: '' },
];

// Fills an element with one memory. Text is always added as text, never as HTML.
export function fill(el, m) {
  const add = (tag, text, set = {}) => { const n = Object.assign(document.createElement(tag), set); if (text) n.textContent = text; el.append(n); return n; };
  el.replaceChildren();
  add('h2', m.title || 'Your title goes here', { tabIndex: -1 });
  const story = m.story.trim() || (m.title ? '' : 'Your story goes here. There is room for about 120 words, so it can be a real moment and not a caption. Longer stories scroll inside the board.');
  for (const p of story.split(/\n\s*\n/)) if (p.trim()) add('p', p.trim());
  if (m.picture) add('img', '', { src: m.picture, alt: m.alt });
  else if (!m.title) add('div', 'A photo or screenshot, if you want one', { className: 'photo' });
  if (/^https:\/\//.test(m.link)) add('a', m.linkText || 'Open the link', { className: 'go main', href: m.link, target: '_blank', rel: 'noopener' });
}
