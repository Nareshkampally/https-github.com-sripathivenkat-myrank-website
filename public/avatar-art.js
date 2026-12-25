export const avatarChoices = [['fox', 'Finn the fox'], ['owl', 'Olive the owl'], ['bear', 'Bramble bear'], ['cat', 'Mochi the cat'], ['rocket', 'Zip the rocket'], ['star', 'Nova the star'], ['dragon', 'Ember the dragon'], ['hedgehog', 'Dash the hedgehog'], ['penguin', 'Pip the penguin'], ['panda', 'Bao the panda'], ['robot', 'Bolt the robot'], ['astronaut', 'Orbit the astronaut'], ['wizard', 'Wisp the wizard'], ['unicorn', 'Poppy the unicorn'], ['frog', 'Sprout the frog'], ['turtle', 'Tumble the turtle'], ['octopus', 'Inky the octopus'], ['axolotl', 'Bubbles the axolotl'], ['dinosaur', 'Rex the dinosaur'], ['bee', 'Sunny the bee'], ['bat', 'Luna the bat'], ['yeti', 'Snowy the yeti'], ['jellyfish', 'Glowy the jellyfish'], ['capybara', 'Coco the capybara']].map(([id, name]) => ({
  id,
  name
}));
export function avatarDrawing(id) {
  const choice = avatarChoices.find(item => item.id === id) || avatarChoices[0];
  return `<img class="avatar-image" src="art/avatars/${choice.id}.webp" alt="" width="220" height="220" decoding="async">`;
}
