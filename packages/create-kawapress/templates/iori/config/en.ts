import { iori } from '@kawapress/preset-iori'

export default iori({
  title: {{titleLiteral}},
  description: 'Notes, essays, and things I am building.',
  themeConfig: {
    nav: [
      { text: 'Posts', link: '/posts/' },
      { text: 'About', link: '/about' },
    ],
  },
})
