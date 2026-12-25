const worlds = [['sunny', 'Sunny Start', 'A bright start for every day', '#2856bd', '#174296', '#e2edff', '#f3f7ff', '#ffd75f'], ['speed', 'Speed Circuit', 'Golden rings and a racing loop', '#174bbb', '#15368d', '#dce9ff', '#edf4ff', '#ffda53'], ['mushroom', 'Mushroom Quest', 'Floating blocks and a platform trail', '#9b3b13', '#7e2e12', '#fff1d6', '#fff8eb', '#ffb45c'], ['dragon', 'Dragon Realm', 'Castles, mountain peaks and dragon fire', '#246246', '#17472f', '#dff2dd', '#f0f8eb', '#fac76e'], ['space', 'Space Station', 'Planets, rockets and a starry sky', '#43379f', '#312776', '#e3e4ff', '#eff0ff', '#aab7ff'], ['ocean', 'Ocean Odyssey', 'Coral, bubbles and deep-sea colours', '#086079', '#064657', '#dcf4fa', '#ecfbff', '#7bd9dd'], ['dino', 'Dino Valley', 'Volcanoes, footprints and leafy trails', '#526514', '#3a4c13', '#edf3cf', '#f7f9e9', '#d1d67a'], ['candy', 'Candy Carnival', 'Lollipops, sprinkles and pastel clouds', '#922b70', '#742057', '#fce1f2', '#fff1f9', '#f3a8cc'], ['ninja', 'Ninja Night', 'A moonlit skyline and lanterns', '#453872', '#342857', '#e9e4f7', '#f4f1fc', '#c4a0e4'], ['forest', 'Enchanted Woods', 'Mushrooms, tall trees and fireflies', '#365e3b', '#284832', '#e3f0d9', '#f1f8ed', '#c9de9f'], ['arcade', 'Pixel Arcade', 'Pixel hearts and an arcade skyline', '#53369e', '#40287d', '#ede4ff', '#f7f1ff', '#c5a8f4']];
export const worldChoices = worlds.map(([id, name, description, accent, deep, tint, canvas, spark]) => ({
  id,
  name,
  description,
  accent,
  deep,
  tint,
  canvas,
  spark
}));
export const learnerWorld = id => worldChoices.find(world => world.id === id) || worldChoices[0];
export function worldArtwork(id, loading = 'lazy') {
  const world = learnerWorld(id);
  return `<img class="world-art-image" src="art/worlds/${world.id}.webp" alt="" width="640" height="440" loading="${loading}" ${loading === 'eager' ? 'fetchpriority="high" decoding="sync"' : 'decoding="async"'}>`;
}
