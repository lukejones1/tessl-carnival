import { theme } from '../carnival';

const { colors } = theme;

/**
 * The midway map's palette: a carnival in the jungle. Tent reds, creams and
 * golds come from the carnival theme; the steamy sky, jungle greens, dirt
 * paths, animals and other scenery shades only the map uses live here.
 */
export const palette = {
  sky: '#8fd3c4',
  skyHigh: '#4aa88f',
  cloud: '#e8f6ee',
  cloudShade: '#c6e6d6',
  haze: '#2f7d4a',

  grass: '#4c9a38',
  grassDark: '#3a7f2a',
  grassEdge: '#2f6c23',
  grassLight: '#5cae44',
  path: '#d8b77c',
  pathShade: '#c29e60',
  hedge: '#2d7a2e',
  hedgeDark: '#1d5c24',
  hedgeLight: '#46983a',
  shadow: 'rgba(15, 50, 10, 0.3)',

  // The jungle outside the hedge.
  bark: '#5e3d22',
  barkLight: '#7c5432',
  vine: '#3f7a1f',
  frond: '#2f8a2a',
  frondDark: '#1f6a22',
  monkey: '#6b3f1f',
  monkeyFace: '#d9a873',
  jaguar: '#e2a33a',
  jaguarSpots: '#3a2414',
  capybara: '#9a6a3c',
  capybaraShade: '#7a5029',
  tapir: '#3b3640',
  tapirShade: '#2a262e',
  anteater: '#8f8676',
  anteaterShade: '#6e6658',
  anteaterStripe: '#1f1b18',

  red: colors.stripeA,
  redShade: '#b8283a',
  cream: colors.stripeB,
  creamShade: '#e3d9c2',
  gold: colors.accent,
  goldShade: '#e0a91c',
  blue: '#2b8ccc',
  blueShade: '#1f6aa0',
  sky2: colors.water,
  pink: '#f59ac0',
  pinkShade: '#e076a4',
  purple: '#c084fc',
  wood: colors.wood,
  woodDark: '#6b4429',
  woodLight: '#b7834f',
  board: '#c8955b',
  metal: '#e9e4f2',
  metalShade: '#b9b0cc',
  ink: colors.background,
  opening: '#4a2a28',
  closed: '#a99cc4',
  closedShade: '#8a7daa',
  white: '#ffffff',

  /** The face of someone who has just heard the ticket price. */
  angry: '#e8323c',
  skins: ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#ffdbac'],
  hairs: ['#3b2219', '#1b1035', '#a55728', '#e6c35c', '#6b4429'],
  shirts: [colors.water, '#7bd389', '#b48ee0', colors.danger, '#2b8ccc', colors.stripeB],
  pants: ['#2d3a6b', '#3b2a4f', '#5a4a3a'],
  bunting: [colors.stripeA, colors.accent, '#2b8ccc', colors.stripeB],
  balloons: [colors.stripeA, colors.accent, '#2b8ccc', colors.water, '#f59ac0'],
} as const;
