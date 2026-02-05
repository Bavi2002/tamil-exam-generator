// Tell TypeScript to ignore CSS module type checking
declare module '*.css' {
  const content: string
  export default content
}

// Support for Tailwind CSS IntelliSense
declare module '@tailwindcss/*' {
  const content: string
  export default content
}
