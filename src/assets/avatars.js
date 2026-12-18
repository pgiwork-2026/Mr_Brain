// Local bundled avatar assets (no external network requests)
import defaultAvatar from './avatars/default.png';
import lionAvatar from './avatars/lion.png';
import owlAvatar from './avatars/owl.png';
import pandaAvatar from './avatars/panda.png';
import foxAvatar from './avatars/fox.png';
import bunnyAvatar from './avatars/bunny.png';
import elephantAvatar from './avatars/elephant.png';
import penguinAvatar from './avatars/penguin.png';
import koalaAvatar from './avatars/koala.png';

export const AVATARS = [
  { id: 'lion', name: 'Lion', src: lionAvatar },
  { id: 'owl', name: 'Owl', src: owlAvatar },
  { id: 'panda', name: 'Panda', src: pandaAvatar },
  { id: 'fox', name: 'Fox', src: foxAvatar },
  { id: 'bunny', name: 'Bunny', src: bunnyAvatar },
  { id: 'elephant', name: 'Elephant', src: elephantAvatar },
  { id: 'penguin', name: 'Penguin', src: penguinAvatar },
  { id: 'koala', name: 'Koala', src: koalaAvatar },
];

const AVATAR_MAP = new Map([
  ['default', defaultAvatar],
  ...AVATARS.map((item) => [item.id, item.src]),
]);

export function resolveAvatarUrl(avatarIdOrUrl) {
  if (!avatarIdOrUrl) return defaultAvatar;
  if (AVATAR_MAP.has(avatarIdOrUrl)) {
    return AVATAR_MAP.get(avatarIdOrUrl);
  }
  const normalized = String(avatarIdOrUrl).trim().toLowerCase();
  if (AVATAR_MAP.has(normalized)) {
    return AVATAR_MAP.get(normalized);
  }
  return defaultAvatar;
}
