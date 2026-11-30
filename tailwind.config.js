/** Design tokens taken from the Figma file "Wedding Ticket Cover — Mobile 390". */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        burgundy: '#4A0E10',      // ticket main, buttons, headings
        stub: '#4A0E10',          // ticket stub (same burgundy as the main ticket so phone edges show one tone)
        wine: '#8C2A2E',          // slider progress fill
        rose: '#9C6B6D',          // sending button, unselected radio ring
        ink: '#231C1D',           // body text
        muted: '#8A8585',         // helper / placeholder text
        line: '#D6D1D0',          // input borders
        cream: '#F6EDEA',         // ticket headline, barcode
        blush: '#CDB8B8',         // ticket small text
        card: '#F7F6F5',          // form card
        panel: '#EEECEA',         // guest details, selected radio, confirmation
        banner: '#ECEBEA',        // error summary
        slider: '#0E0E0E',        // slider track
      },
      fontFamily: {
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        sans: ['Urbanist', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"Space Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      maxWidth: { app: '430px' },
    },
  },
  plugins: [],
};
