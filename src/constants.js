// SwishFish: The Plane Game (Modern HTML5 Edition)
// Exact constants, upgrades, characters, utilities, coin patterns, and achievements
// faithfully recreated from SwishFish v3.2.1 (iOS Cocos2d)

export const WORLD_W = 360;
export const WORLD_H = 640;

// Scale ratio from original 320x480 logical points to modern 360x640 (9:16)
export const SCALE_X = WORLD_W / 320;
export const SCALE_Y = WORLD_H / 480;
export const TROPHY_REWARD_TOKENS = 100;
export const SPACE_WORLD_SCORE = 15000;
export const PORTAL_FIRST_SCORE = 10000;
export const PORTAL_REPEAT_STEP = 15000;
export const PORTAL_DURATION = 14.5;
export const CHRISTMAS_THEME_PRICE = 1000;
export const RETRO_THEME_PRICE = 1000;

export const THEMES = [
  {
    id: 'christmas',
    name: 'Christmas Wonderland',
    price: CHRISTMAS_THEME_PRICE,
    previewChar: 'Sleigh',
    tagline: 'Snowy World • Holiday Clouds • Unlocks Santa’s Sleigh',
    description:
      'Transform the entire game into a comic-book Winter Wonderland! Unlocks Santa’s Sleigh & Reindeer in your Fleet, adds snowy North Pole islands, Holiday Outer Space, festive cloud hats & Blizzard Clouds, snowy coins, Jingle Bells music, and holiday trim on every vehicle. Switch themes anytime in The Hangar!',
    tags: [
      "Unlocks Santa's Sleigh",
      'Festive Fleet Trim',
      '6 Snowy Islands',
      'Holiday Outer Space',
      '360° Blizzard Clouds',
      'Jingle Bells Music',
    ],
  },
  {
    id: 'retro',
    name: '8-Bit Retro Arcade',
    price: RETRO_THEME_PRICE,
    previewChar: 'Dragon',
    tagline: 'Pixel Dragon • 8-Bit World & Space • Chiptune Music',
    description:
      'Warp the entire game into a genuine 1980s 8-bit arcade cabinet! Unlocks the flapping 8-Bit Pixel Dragon in your Fleet, turns every island, cloud, coin, space invader, and vehicle into crisp pixel art, and plays pure NES chiptune music & retro SFX. Switch themes anytime in The Hangar!',
    tags: [
      'Unlocks Pixel Dragon',
      '8-Bit Pixel Fleet',
      '6 Pixel Islands',
      'Arcade Outer Space',
      'Pixel Clouds & Coins',
      '8-Bit Chiptune Music',
    ],
  },
];

export const SPEED_MODES = {
  FAST: 0,
  SUPER_FAST: 1,
};

export const CONTROL_MODES = {
  AUTO: 0,   // Tilt on mobile / Mouse-follow on desktop + Tap/Space to Jump
  MANUAL: 1, // Drag to steer + Release/Click/Space to Jump
};

export const CHARACTERS = [
  {
    id: 'Plane',
    name: 'Wishe Plane',
    subtitle: 'Classic Red Biplane',
    price: 0,
    free: true,
    yRatio: 0.78,
    width: 82,
    height: 86,
    accent: '#ef4444',
    description: 'The iconic red WISHE biplane piloted by SwishFish.',
  },
  {
    id: 'Balloon',
    name: 'Balloon',
    subtitle: 'Hot Air Explorer',
    price: 1000,
    free: false,
    yRatio: 0.76,
    width: 76,
    height: 94,
    accent: '#eab308',
    description: 'Float across the archipelago in a colorful chevron hot air balloon.',
  },
  {
    id: 'Unidentified',
    name: 'Unidentified',
    subtitle: 'Alien UFO • Reverse Map (Space → Planet!)',
    price: 1000,
    free: false,
    yRatio: 0.79,
    width: 86,
    height: 74,
    accent: '#8b5cf6',
    description: 'High-tech comic flying saucer with a green alien pilot. Launches in Outer Space and descends over the planet at 15,000 pts!',
  },
  {
    id: 'Pinkie',
    name: 'Pretty In Pink',
    subtitle: 'Signature Pink Biplane',
    price: 1000,
    free: false,
    yRatio: 0.78,
    width: 82,
    height: 86,
    accent: '#ec4899',
    description: 'The beloved pink WISHE biplane — now with custom pink power-up finishes.',
  },
  {
    id: 'Sleigh',
    name: "Santa's Sleigh",
    subtitle: 'Reindeer Express • Christmas Fleet',
    price: CHRISTMAS_THEME_PRICE,
    free: false,
    themeUnlock: 'christmas',
    yRatio: 0.78,
    width: 84,
    height: 92,
    accent: '#dc2626',
    description: 'Soar in Santa’s comic sleigh led by Rudolph & reindeer! Unlocked with the Christmas Theme — fly it in Winter Wonderland or classic tropical skies.',
  },
  {
    id: 'Dragon',
    name: 'Pixel Dragon',
    subtitle: '8-Bit Flying Dino • Retro Fleet',
    price: RETRO_THEME_PRICE,
    free: false,
    themeUnlock: 'retro',
    yRatio: 0.78,
    width: 88,
    height: 88,
    accent: '#22c55e',
    description: 'Soar on an authentic 8-bit emerald flying dinosaur dragon with flapping pixel wings & fiery breath! Unlocked with the 8-Bit Retro Theme — fly it in any world.',
  },
];

// All 5 Power-Up Upgrades x 5 Tiers (25 upgrades total, 10,925 tokens to max)
// Note: Power Pack Lv1 fixed from original 2.5s typo to 5.0s so every level gives +2.5s!
export const POWERUP_UPGRADES = [
  {
    id: 'jetJump',
    name: 'Jet Jump',
    shortDesc: 'Hyper-speed flight duration',
    unit: 's',
    baseValue: 2,
    levels: [
      { level: 1, cost: 100, value: 3 },
      { level: 2, cost: 200, value: 6 },
      { level: 3, cost: 300, value: 9 },
      { level: 4, cost: 600, value: 12 },
      { level: 5, cost: 1000, value: 15 },
    ],
  },
  {
    id: 'smallPlane',
    name: 'Small Plane',
    shortDesc: 'Super Shrink duration',
    unit: 's',
    baseValue: 5,
    levels: [
      { level: 1, cost: 75, value: 8 },
      { level: 2, cost: 150, value: 11 },
      { level: 3, cost: 250, value: 15 },
      { level: 4, cost: 400, value: 20 },
      { level: 5, cost: 650, value: 25 },
    ],
  },
  {
    id: 'windControl',
    name: 'Wind Control',
    shortDesc: 'Max wind gust cartridges',
    unit: '',
    baseValue: 0,
    levels: [
      { level: 1, cost: 100, value: 1 },
      { level: 2, cost: 250, value: 2 },
      { level: 3, cost: 500, value: 3 },
      { level: 4, cost: 800, value: 4 },
      { level: 5, cost: 1000, value: 5 },
    ],
  },
  {
    id: 'powerPack',
    name: 'Power Pack',
    shortDesc: 'Invincible aura duration',
    unit: 's',
    baseValue: 2.5,
    levels: [
      { level: 1, cost: 100, value: 5.0 },
      { level: 2, cost: 250, value: 7.5 },
      { level: 3, cost: 500, value: 10.0 },
      { level: 4, cost: 800, value: 12.5 },
      { level: 5, cost: 1000, value: 15.0 },
    ],
  },
  {
    id: 'coolDown',
    name: 'Cool Down',
    shortDesc: 'Power Pack recharge time',
    unit: 's',
    baseValue: 45,
    levels: [
      { level: 1, cost: 150, value: 40 },
      { level: 2, cost: 250, value: 35 },
      { level: 3, cost: 350, value: 30 },
      { level: 4, cost: 500, value: 25 },
      { level: 5, cost: 650, value: 20 },
    ],
  },
];

export const UTILITIES = [
  {
    id: 'largerTank',
    name: 'Larger Tank',
    price: 125,
    tagline: '+2 extra fuel capacity (8 units)',
    description:
      'Gives your fuel tank an extra token capacity (8 units instead of 6) to fly further and jump more clouds. Single-run consumable.',
  },
  {
    id: 'longerJump',
    name: 'Longer Jump',
    price: 75,
    tagline: 'Double jump hangtime (4.0s)',
    description:
      'Want more hangtime? Doubles your cloud-jumping duration from 2.0s to 4.0s so you can soar over dense cloud clusters. Single-run consumable.',
  },
  {
    id: 'doubleTokens',
    name: 'Double Tokens',
    price: 150,
    tagline: '2x tokens & 2x token points',
    description:
      'Invest in yourself! Every yellow token collected counts double toward your token balance and doubles its score bonus. Single-run consumable.',
  },
  {
    id: 'fastForward',
    name: 'Fast Forward',
    price: 100,
    requiresSpace: true,
    tagline: 'Start directly in Outer Space',
    description:
      'Launch straight into the Outer Space level right from takeoff! All score, fuel, and speed progression stay the same. Single-run consumable.',
  },
];

// Free ★ Pilot Starter Tasks — first one is always free, others unlock via quick easy tasks
export const BONUS_OFFERS = [
  {
    id: 'welcomeBonus',
    icon: '🎁',
    name: 'Welcome Flight Pack',
    desc: 'Free starter gift — claim right away for your first upgrade!',
    tokens: 250,
    action: null,
    actionLabel: null,
  },
  {
    id: 'tutorialBonus',
    icon: '🎓',
    name: 'Flight School Graduate',
    desc: 'Complete the quick Flight School tutorial.',
    tokens: 300,
    action: 'replayTutorial',
    actionLabel: 'Start →',
  },
  {
    id: 'hangarAutoBonus',
    icon: '📱',
    name: 'Tilt Pilot License',
    desc: 'Switch controls from Manual to Auto (Tilt) in The Hangar.',
    tokens: 300,
    action: 'hangar',
    actionLabel: 'Hangar →',
  },
  {
    id: 'firstUpgradeBonus',
    icon: '⚡',
    name: 'First Upgrade',
    desc: 'Upgrade any Power-Up in the Store to Level 1.',
    tokens: 250,
    action: 'storeTab',
    actionParam: 'powerups',
    actionLabel: 'Upgrades →',
  },
  {
    id: 'cloudPinBonus',
    icon: '☁️',
    name: 'Lock In Your Pilot',
    desc: 'Set your Username & 4-digit PIN in Cloud Save.',
    tokens: 350,
    action: 'account',
    actionLabel: 'Set PIN →',
  },
  {
    id: 'skyRegularBonus',
    icon: '✈️',
    name: 'Sky Regular',
    desc: 'Reach 2,500+ points in a flight (or complete 5 flights).',
    tokens: 500,
    action: 'play',
    actionLabel: 'Fly →',
  },
];

// Exact 5 Coin Formations from Coin1.m - Coin16.m (mapped to top-down canvas coords where y=0 is top)
// Returns array of { x, y } relative to baseX and spawnTopY (negative, above viewport)
export function getCoinPatternCoords(patternId, baseX) {
  const sx = SCALE_X;
  const sy = 1.05;
  switch (patternId) {
    case 1: {
      // Upward Arrow / Chevron (9 coins)
      const cx = Math.max(105, Math.min(WORLD_W - 105, baseX));
      return [
        { x: cx, y: -90 * sy },
        { x: cx - 26 * sx, y: -72 * sy },
        { x: cx + 26 * sx, y: -72 * sy },
        { x: cx - 52 * sx, y: -54 * sy },
        { x: cx + 52 * sx, y: -54 * sy },
        { x: cx - 78 * sx, y: -36 * sy },
        { x: cx + 78 * sx, y: -36 * sy },
        { x: cx - 104 * sx, y: -18 * sy },
        { x: cx + 104 * sx, y: -18 * sy },
      ];
    }
    case 2: {
      // Diamond (8 coins)
      const cx = Math.max(75, Math.min(WORLD_W - 75, baseX));
      return [
        { x: cx, y: -130 * sy },
        { x: cx - 28 * sx, y: -102 * sy },
        { x: cx + 28 * sx, y: -102 * sy },
        { x: cx - 56 * sx, y: -74 * sy },
        { x: cx + 56 * sx, y: -74 * sy },
        { x: cx - 28 * sx, y: -46 * sy },
        { x: cx + 28 * sx, y: -46 * sy },
        { x: cx, y: -18 * sy },
      ];
    }
    case 3: {
      // Heart with Inner Triangle (15 coins)
      const cx = Math.max(85, Math.min(WORLD_W - 85, baseX));
      return [
        { x: cx, y: -150 * sy },
        { x: cx - 32 * sx, y: -172 * sy },
        { x: cx + 32 * sx, y: -172 * sy },
        { x: cx - 64 * sx, y: -155 * sy },
        { x: cx + 64 * sx, y: -155 * sy },
        { x: cx - 70 * sx, y: -116 * sy },
        { x: cx + 70 * sx, y: -116 * sy },
        { x: cx - 54 * sx, y: -82 * sy },
        { x: cx + 54 * sx, y: -82 * sy },
        { x: cx - 22 * sx, y: -48 * sy },
        { x: cx + 22 * sx, y: -48 * sy },
        { x: cx, y: -18 * sy },
        // Inner triangle
        { x: cx - 26 * sx, y: -116 * sy },
        { x: cx + 26 * sx, y: -116 * sy },
        { x: cx, y: -88 * sy },
      ];
    }
    case 4: {
      // Twin Vertical Columns (10 coins)
      const leftX = Math.max(36, Math.min(WORLD_W - 110, baseX));
      const rightX = leftX + 68 * sx;
      const pts = [];
      for (let i = 0; i < 5; i++) {
        const y = -(20 + i * 44) * sy;
        pts.push({ x: leftX, y });
        pts.push({ x: rightX, y });
      }
      return pts;
    }
    case 5:
    default: {
      // Circle / Ring centered at WORLD_W / 2 (10 coins)
      const cx = WORLD_W / 2;
      const rx = 128;
      const ry = 148;
      const cy = -170;
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
        pts.push({
          x: cx + Math.cos(angle) * rx,
          y: cy + Math.sin(angle) * ry,
        });
      }
      return pts;
    }
  }
}

// All original Game Center achievements (+ the 4 classic score milestones restored!)
export const ACHIEVEMENTS = [
  // Cloud Jumping
  { id: 'tripleJump', title: 'Triple Hop', desc: 'Jump 3 clouds in a single jump', category: 'Clouds' },
  { id: 'quadJump', title: 'Quadruple Hop', desc: 'Jump 4 clouds in a single jump', category: 'Clouds' },
  { id: 'jump5Once', title: 'Cloud Vaulter', desc: 'Jump 5 clouds in a single jump', category: 'Clouds' },
  { id: 'jump10Once', title: 'Sky Acrobat', desc: 'Jump 10 clouds in a single jump', category: 'Clouds' },
  { id: 'jump25Round', title: '25 Cloud Cruiser', desc: 'Jump 25 clouds in a single round', category: 'Clouds' },
  { id: 'jump50Round', title: '50 Cloud Ace', desc: 'Jump 50 clouds in a single round', category: 'Clouds' },
  { id: 'jump75Round', title: '75 Cloud Legend', desc: 'Jump 75 clouds in a single round', category: 'Clouds' },

  // Score Milestones
  { id: 'noJump2500', title: 'Low Flyer', desc: 'Reach 2,500 points without jumping a cloud', category: 'Score' },
  { id: 'score5k', title: 'High Flyer', desc: 'Score 5,000 points in one round', category: 'Score' },
  { id: 'score10k', title: 'Stratosphere', desc: 'Score 10,000 points in one round', category: 'Score' },
  { id: 'score20k', title: 'Jetstream Master', desc: 'Score 20,000 points in one round', category: 'Score' },
  { id: 'score35k', title: 'SwishFish Grandmaster', desc: 'Score 35,000 points in one round', category: 'Score' },

  // Single-Round Tokens
  { id: 'roundTokens75', title: 'Token Harvester', desc: 'Collect 75 tokens in a single round', category: 'Tokens' },
  { id: 'roundTokens150', title: 'Golden Run', desc: 'Collect 150 tokens in a single round', category: 'Tokens' },
  { id: 'roundTokens300', title: 'Treasure Flight', desc: 'Collect 300 tokens in a single round', category: 'Tokens' },

  // Lifetime Tokens
  { id: 'lifeTokens100', title: 'First Hundred', desc: 'Collect 100 lifetime tokens', category: 'Tokens' },
  { id: 'lifeTokens500', title: 'Token Collector', desc: 'Collect 500 lifetime tokens', category: 'Tokens' },
  { id: 'lifeTokens2000', title: 'Sky Tycoon', desc: 'Collect 2,000 lifetime tokens', category: 'Tokens' },
  { id: 'lifeTokens5000', title: 'Vault Keeper', desc: 'Collect 5,000 lifetime tokens', category: 'Tokens' },
  { id: 'lifeTokens10000', title: 'Token Baron', desc: 'Collect 10,000 lifetime tokens', category: 'Tokens' },
  { id: 'lifeTokens15000', title: 'Golden Archipelago', desc: 'Collect 15,000 lifetime tokens', category: 'Tokens' },

  // Power-Ups & Hazards
  { id: 'wind10', title: 'Hurricane Pilot', desc: 'Use Wind Control 10 times in one round', category: 'Power-Ups' },
  { id: 'powerPack5', title: 'Cloud Buster', desc: 'Smash 5 clouds with Power Pack in one round', category: 'Power-Ups' },
  { id: 'powerPack10', title: 'Storm Breaker', desc: 'Smash 10 clouds with Power Pack in one round', category: 'Power-Ups' },
  { id: 'powerPack20', title: 'Unstoppable Aura', desc: 'Smash 20 clouds with Power Pack in one round', category: 'Power-Ups' },
  { id: 'lightning5', title: 'Lightning Rod', desc: 'Get jolted by lightning 5 times in one round', category: 'Power-Ups' },
  { id: 'shield3', title: 'Armored Wings', desc: 'Use Shield 3 times in one round', category: 'Power-Ups' },
  { id: 'jet5', title: 'Afterburner', desc: 'Use Jet Jump 5 times in one round', category: 'Power-Ups' },
  { id: 'shrink5', title: 'Micro Aviator', desc: 'Use Small Plane 5 times in one round', category: 'Power-Ups' },
  { id: 'allPowerUps', title: 'Full Arsenal', desc: 'Use all 5 power-ups in a single round', category: 'Power-Ups' },
  { id: 'magnetCombo', title: 'Storm Alchemist', desc: 'Smash a Storm Cloud with Power Pack to trigger Coin Magnet', category: 'Power-Ups' },

  // Store & Collection
  { id: 'buy1', title: 'First Upgrade', desc: 'Make your first purchase in the Store', category: 'Store' },
  { id: 'buy5', title: 'Frequent Flyer', desc: 'Make 5 purchases in the Store', category: 'Store' },
  { id: 'buy15', title: 'Hangar Regular', desc: 'Make 15 purchases in the Store', category: 'Store' },
  { id: 'max25', title: 'Fully Loaded', desc: 'Max out all 25 Power-Up upgrade levels', category: 'Store' },
  { id: 'allChars', title: 'Full Fleet', desc: 'Unlock Balloon, Unidentified, and Pretty In Pink', category: 'Store' },
  { id: 'allUtils', title: 'Prepared For Takeoff', desc: 'Start a flight with all 3 Utilities active at once', category: 'Store' },

  // Modes & Tutorial
  { id: 'finishTutorial', title: 'Flight School Grad', desc: 'Complete the interactive tutorial without skipping', category: 'Flight' },
  { id: 'bothModes', title: 'Ambidextrous Pilot', desc: 'Fly in both Manual and Auto control modes', category: 'Flight' },
  { id: 'allOffers', title: 'Bonus Hunter', desc: 'Claim all 5 Bonus Token offers', category: 'Flight' },
];
