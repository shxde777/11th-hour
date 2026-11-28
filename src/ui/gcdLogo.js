// The game's name, "11th hour", in the block / box-drawing letters of the title logo
// (ui/blockText.js's ANSI Shadow face). Six rows, 64 columns.
//
// The loading screen in index.html draws the SAME rows before any module loads (it cannot import
// this file): change both together.

export const GCD_LOGO = Object.freeze([
  ' ██╗  ██╗  ██╗    ██╗         ██╗                               ',
  '███║ ███║ █████╗  ██║         ██║                               ',
  '╚██║ ╚██║ ╚██╔═╝  ██████╗     ██████╗   █████╗  ██╗  ██╗ ██████╗',
  ' ██║  ██║  ██║    ██╔══██╗    ██╔══██╗ ██╔══██╗ ██║  ██║ ██╔═══╝',
  ' ██║  ██║  ╚███╗  ██║  ██║    ██║  ██║ ╚█████╔╝ ╚██████║ ██║    ',
  ' ╚═╝  ╚═╝   ╚══╝  ╚═╝  ╚═╝    ╚═╝  ╚═╝  ╚════╝   ╚═════╝ ╚═╝    ',
]);
export const GCD_LOGO_W = GCD_LOGO[0].length;
