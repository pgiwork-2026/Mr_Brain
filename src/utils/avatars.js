import defaultAvatar from '../assets/avatars/default.png';
import lionAvatar from '../assets/avatars/lion.png';
import pandaAvatar from '../assets/avatars/panda.png';
import bunnyAvatar from '../assets/avatars/bunny.png';
import foxAvatar from '../assets/avatars/fox.png';
import koalaAvatar from '../assets/avatars/koala.png';
import owlAvatar from '../assets/avatars/owl.png';
import penguinAvatar from '../assets/avatars/penguin.png';
import elephantAvatar from '../assets/avatars/elephant.png';

const AVATAR_MAP = {
  default: defaultAvatar,
  lion: lionAvatar,
  panda: pandaAvatar,
  bunny: bunnyAvatar,
  fox: foxAvatar,
  koala: koalaAvatar,
  owl: owlAvatar,
  penguin: penguinAvatar,
  elephant: elephantAvatar,
};

export function getAvatarUrl(avatarId) {
  return AVATAR_MAP[avatarId] || defaultAvatar;
}
