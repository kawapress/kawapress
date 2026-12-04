declare module 'virtual:kawapress-iori-social-icons' {
  export const socialIcons: import('./social-links').IoriSocialIcons
}

declare module 'virtual:kawapress-iori-posts' {
  export const posts: import('./post-entry').IoriPost[]
  export const feedLink: string | null
}
